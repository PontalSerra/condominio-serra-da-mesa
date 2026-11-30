BEGIN;
ALTER TABLE public.pontal_personal_profiles ADD COLUMN IF NOT EXISTS birth_date date;
ALTER TABLE public.pontal_personal_profiles ADD COLUMN IF NOT EXISTS address jsonb NOT NULL DEFAULT '{}';
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS has_coowners boolean;
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS billing_contact_user_id uuid REFERENCES auth.users(id);
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS voting_contact_user_id uuid REFERENCES auth.users(id);
ALTER TABLE public.owner_members ADD COLUMN IF NOT EXISTS relationship text NOT NULL DEFAULT 'authorized' CHECK(relationship IN('co_owner','authorized'));
ALTER TABLE public.access_invites ADD COLUMN IF NOT EXISTS relationship text NOT NULL DEFAULT 'authorized' CHECK(relationship IN('co_owner','authorized'));
ALTER TABLE public.access_invites ADD COLUMN IF NOT EXISTS recipient_phone text;
CREATE TABLE IF NOT EXISTS public.pontal_owner_contacts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES public.owners(id),
 full_name text NOT NULL,phone text NOT NULL CHECK(phone ~ '^\d{10,11}$'),
 relationship text NOT NULL CHECK(relationship IN('co_owner','authorized')),linked_user_id uuid REFERENCES auth.users(id),
 created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(owner_id,phone)
);
ALTER TABLE public.pontal_owner_contacts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_owner_contacts FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_manage_ownership(p_owner uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND (public.is_admin() OR EXISTS(SELECT 1 FROM public.owners o WHERE o.id=p_owner AND o.active AND
 (o.login_user_id=auth.uid() OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=auth.uid() AND m.relationship='co_owner'))))
$$;
REVOKE ALL ON FUNCTION public.pontal_manage_ownership(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_my_ownerships() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta' USING ERRCODE='42501';END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('owner_id',o.id,'has_coowners',o.has_coowners,
  'can_manage',public.pontal_manage_ownership(o.id),'billing_user_id',o.billing_contact_user_id,'voting_user_id',o.voting_contact_user_id,
  'contacts',CASE WHEN public.pontal_manage_ownership(o.id) THEN coalesce((SELECT jsonb_agg(jsonb_build_object('full_name',c.full_name,'phone',c.phone,'relationship',c.relationship,'user_id',c.linked_user_id)) FROM public.pontal_owner_contacts c WHERE c.owner_id=o.id),'[]'::jsonb) ELSE '[]'::jsonb END,
  'users',coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',u.id,'full_name',coalesce(p.full_name,u.raw_user_meta_data->>'full_name',u.email),'phone',p.phone,
   'relationship',CASE WHEN EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=u.id AND m.relationship='co_owner') THEN 'co_owner' WHEN u.id=o.login_user_id THEN 'owner' ELSE 'authorized' END))
   FROM auth.users u LEFT JOIN public.pontal_personal_profiles p ON p.user_id=u.id
   WHERE u.email_confirmed_at IS NOT NULL AND (u.id=o.login_user_id OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=u.id))),'[]'::jsonb)) ORDER BY o.name)
  FROM public.owners o WHERE o.active AND (public.is_admin() OR o.login_user_id=auth.uid() OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=auth.uid()))),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.pontal_my_ownerships() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_ownerships() TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_set_owner_roles(p_owner uuid,p_billing uuid,p_voting uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE person uuid;
BEGIN
 IF NOT public.pontal_manage_ownership(p_owner) THEN RAISE EXCEPTION 'Somente proprietário ou administração pode definir representantes' USING ERRCODE='42501';END IF;
 PERFORM pg_advisory_xact_lock(175471,34);
 FOREACH person IN ARRAY ARRAY[p_billing,p_voting] LOOP
  IF person IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users u JOIN public.owners o ON o.id=p_owner
   WHERE u.id=person AND u.email_confirmed_at IS NOT NULL AND (o.login_user_id=person OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=person))) THEN RAISE EXCEPTION 'Escolha contas confirmadas deste cadastro';END IF;
 END LOOP;
 UPDATE public.owners SET billing_contact_user_id=p_billing,voting_contact_user_id=p_voting WHERE id=p_owner;
 RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.pontal_set_owner_roles(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_set_owner_roles(uuid,uuid,uuid) TO authenticated;

DO $$BEGIN
 IF to_regprocedure('public.pontal_save_profile_v0313(uuid,text,text,text,text)') IS NULL THEN ALTER FUNCTION public.pontal_save_profile(uuid,text,text,text,text) RENAME TO pontal_save_profile_v0313;END IF;
END $$;
REVOKE ALL ON FUNCTION public.pontal_save_profile_v0313(uuid,text,text,text,text) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_save_profile_full(p_owner uuid,p_name text,p_cpf text,p_phone text,p_photo text,p_birth_date date,p_address jsonb,p_ownership jsonb DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;a jsonb;primary_account boolean;contact jsonb;phone text;has_co boolean;
BEGIN
 IF p_birth_date IS NULL OR p_birth_date<'1900-01-01' OR p_birth_date>(now() AT TIME ZONE 'America/Sao_Paulo')::date THEN RAISE EXCEPTION 'Informe a data de nascimento';END IF;
 a:=jsonb_build_object('cep',regexp_replace(coalesce(p_address->>'cep',''),'[^0-9]','','g'),
 'street',trim(coalesce(p_address->>'street','')),'number',trim(coalesce(p_address->>'number','')),
 'complement',trim(coalesce(p_address->>'complement','')),'district',trim(coalesce(p_address->>'district','')),
 'city',trim(coalesce(p_address->>'city','')),'uf',upper(trim(coalesce(p_address->>'uf',''))));
 IF a->>'cep'!~'^\d{8}$' OR a->>'uf' NOT IN('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')
 OR EXISTS(SELECT 1 FROM unnest(ARRAY['street','number','district','city']) k WHERE coalesce(length(a->>k),0)=0 OR length(a->>k)>200)
 OR length(a->>'complement')>120 THEN RAISE EXCEPTION 'Complete o endereço residencial, número, bairro, cidade, UF e CEP';END IF;
 SELECT login_user_id=auth.uid() INTO primary_account FROM public.owners WHERE id=p_owner;
 IF primary_account THEN
  IF jsonb_typeof(p_ownership->'has_coowners') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Informe se há coproprietários';END IF;
  has_co:=(p_ownership->>'has_coowners')::boolean;
  IF NOT has_co AND (EXISTS(SELECT 1 FROM public.owner_members WHERE owner_id=p_owner AND relationship='co_owner') OR EXISTS(SELECT 1 FROM public.pontal_owner_contacts WHERE owner_id=p_owner AND relationship='co_owner')) THEN RAISE EXCEPTION 'Há coproprietário vinculado. Confira com a administração antes de alterar essa informação';END IF;
  IF has_co AND NOT EXISTS(SELECT 1 FROM public.pontal_owner_contacts WHERE owner_id=p_owner AND relationship='co_owner') AND NOT EXISTS(SELECT 1 FROM public.owner_members WHERE owner_id=p_owner AND relationship='co_owner') AND jsonb_array_length(coalesce(p_ownership->'coowners','[]'))=0 THEN RAISE EXCEPTION 'Informe nome e celular de pelo menos um coproprietário';END IF;
  FOR contact IN SELECT * FROM jsonb_array_elements(coalesce(p_ownership->'coowners','[]')) LOOP
   phone:=regexp_replace(coalesce(contact->>'phone',''),'[^0-9]','','g');IF length(phone) IN(12,13) AND left(phone,2)='55' THEN phone:=substring(phone from 3);END IF;
   IF length(trim(coalesce(contact->>'name',''))) NOT BETWEEN 3 AND 160 OR phone!~'^\d{10,11}$' THEN RAISE EXCEPTION 'Confira nome e celular do coproprietário';END IF;
   INSERT INTO public.pontal_owner_contacts(owner_id,full_name,phone,relationship) VALUES(p_owner,trim(contact->>'name'),phone,'co_owner')
    ON CONFLICT ON CONSTRAINT pontal_owner_contacts_owner_id_phone_key DO UPDATE SET full_name=excluded.full_name,relationship='co_owner';
  END LOOP;
 END IF;
 result:=public.pontal_save_profile_v0313(p_owner,p_name,p_cpf,p_phone,p_photo);
 UPDATE public.pontal_personal_profiles SET birth_date=p_birth_date,address=a WHERE user_id=auth.uid();
 IF primary_account THEN
  UPDATE public.owners SET has_coowners=has_co WHERE id=p_owner;
  PERFORM public.pontal_set_owner_roles(p_owner,nullif(p_ownership->>'billing_user_id','')::uuid,nullif(p_ownership->>'voting_user_id','')::uuid);
 END IF;
 RETURN result||jsonb_build_object('birth_date',p_birth_date,'address',a);
END $$;
REVOKE ALL ON FUNCTION public.pontal_save_profile_full(uuid,text,text,text,text,date,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_save_profile_full(uuid,text,text,text,text,date,jsonb,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.pontal_save_profile(p_owner uuid,p_name text,p_cpf text,p_phone text,p_photo text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.pontal_personal_profiles;
BEGIN
 SELECT * INTO p FROM public.pontal_personal_profiles WHERE user_id=auth.uid();
 IF p.birth_date IS NULL OR p.address='{}'::jsonb THEN RAISE EXCEPTION 'Atualize o aplicativo e complete nascimento e endereço';END IF;
 RETURN public.pontal_save_profile_full(p_owner,p_name,p_cpf,p_phone,p_photo,p.birth_date,p.address,jsonb_build_object('has_coowners',(SELECT coalesce(has_coowners,false) FROM public.owners WHERE id=p_owner),'coowners','[]'::jsonb,'billing_user_id',(SELECT billing_contact_user_id FROM public.owners WHERE id=p_owner),'voting_user_id',(SELECT voting_contact_user_id FROM public.owners WHERE id=p_owner)));
END $$;
REVOKE ALL ON FUNCTION public.pontal_save_profile(uuid,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_save_profile(uuid,text,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_issue_link_invite(p_owner uuid,p_token_hash text,p_recipient_label text,p_phone text,p_relationship text DEFAULT 'authorized') RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE phone text:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');result uuid;
BEGIN
 IF NOT public.pontal_manage_ownership(p_owner) THEN RAISE EXCEPTION 'Somente proprietário ou administração pode gerar convites' USING ERRCODE='42501';END IF;
 IF length(phone) IN(12,13) AND left(phone,2)='55' THEN phone:=substring(phone from 3);END IF;
 IF phone!~'^\d{10,11}$' OR length(trim(p_recipient_label)) NOT BETWEEN 3 AND 100 OR p_token_hash!~'^[a-f0-9]{64}$' OR p_relationship NOT IN('co_owner','authorized') THEN RAISE EXCEPTION 'Confira nome, celular e vínculo';END IF;
 INSERT INTO public.pontal_owner_contacts(owner_id,full_name,phone,relationship) VALUES(p_owner,trim(p_recipient_label),phone,p_relationship)
 ON CONFLICT ON CONSTRAINT pontal_owner_contacts_owner_id_phone_key DO UPDATE SET full_name=excluded.full_name,relationship=excluded.relationship;
 INSERT INTO public.access_invites(owner_id,token_hash,expires_at,created_by,recipient_label,recipient_phone,relationship)
 VALUES(p_owner,p_token_hash,now()+interval '30 days',auth.uid(),trim(p_recipient_label),phone,p_relationship) RETURNING id INTO result;
 IF p_relationship='co_owner' THEN UPDATE public.owners SET has_coowners=true WHERE id=p_owner;END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pontal_issue_link_invite(uuid,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_issue_link_invite(uuid,text,text,text,text) TO authenticated;

DO $$BEGIN
 IF to_regprocedure('public.pontal_redeem_invite_v0313(text)') IS NULL THEN ALTER FUNCTION public.pontal_redeem_invite(text) RENAME TO pontal_redeem_invite_v0313;END IF;
END $$;
REVOKE ALL ON FUNCTION public.pontal_redeem_invite_v0313(text) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pontal_redeem_invite(p_code text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;i public.access_invites;
BEGIN
 result:=public.pontal_redeem_invite_v0313(p_code);
 IF result->>'ok'='true' THEN
  SELECT * INTO i FROM public.access_invites WHERE token_hash=encode(sha256(convert_to(p_code,'UTF8')),'hex') AND redeemed_by=auth.uid();
  UPDATE public.owner_members SET relationship=i.relationship WHERE owner_id=i.owner_id AND user_id=auth.uid();
  UPDATE public.pontal_owner_contacts SET linked_user_id=auth.uid() WHERE owner_id=i.owner_id AND phone=i.recipient_phone;
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pontal_redeem_invite(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_redeem_invite(text) TO authenticated;

DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_member_card_identity(uuid)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%profile.birth_date%' THEN
  definition:=replace(definition,'IF NOT FOUND OR profile.full_name','IF NOT FOUND OR profile.birth_date IS NULL OR coalesce(profile.address->>''cep'','''') !~ ''^\d{8}$'' OR coalesce(profile.address->>''street'','''')='''' OR coalesce(profile.address->>''number'','''')='''' OR coalesce(profile.address->>''district'','''')='''' OR coalesce(profile.address->>''city'','''')='''' OR coalesce(profile.address->>''uf'','''')='''' OR profile.full_name');
  definition:=replace(definition,'CASE WHEN is_primary THEN ''responsible'' ELSE ''linked'' END','CASE WHEN EXISTS(SELECT 1 FROM public.owner_members m JOIN public.owners o ON o.id=m.owner_id WHERE o.active AND m.user_id=p_user AND m.relationship=''co_owner'') THEN ''co_owner'' WHEN is_primary THEN ''owner'' ELSE ''authorized'' END');
  EXECUTE definition;
 END IF;
 SELECT pg_get_functiondef('public.pontal_open_deliberation(jsonb)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%o.voting_contact_user_id%' THEN
  definition:=replace(definition,'coalesce(o.login_user_id,(','coalesce(o.voting_contact_user_id,o.login_user_id,(');
  definition:=replace(definition,'ELSE o.login_user_id END AS voter','ELSE coalesce(o.voting_contact_user_id,o.login_user_id) END AS voter');
  EXECUTE definition;
 END IF;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
