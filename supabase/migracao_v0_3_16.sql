BEGIN;

-- As rubricas aprovadas pelo síndico são verificadas na mesma transação da emissão.
CREATE OR REPLACE FUNCTION public.pontal_validate_invoice_rounding(p_owner uuid,p_period text,p_items jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE prior_items jsonb; credit numeric; base numeric; discount numeric; addition numeric; carry numeric; net numeric;
BEGIN
 SELECT i.items INTO prior_items FROM public.invoices i
 WHERE i.owner_id=p_owner AND i.period_id<p_period ORDER BY i.period_id DESC LIMIT 1;
 SELECT coalesce(sum((x->>'amount')::numeric),0) INTO credit
 FROM jsonb_array_elements(coalesce(prior_items,'[]'::jsonb)) x WHERE x->>'code' IN ('rounding','rounding_carry');
 SELECT
  coalesce(sum((x->>'amount')::numeric) FILTER (WHERE coalesce(x->>'code','') NOT IN ('rounding_discount','rounding','rounding_carry')),0),
  coalesce(sum((x->>'amount')::numeric) FILTER (WHERE x->>'code'='rounding_discount'),0),
  coalesce(sum((x->>'amount')::numeric) FILTER (WHERE x->>'code'='rounding'),0),
  coalesce(sum((x->>'amount')::numeric) FILTER (WHERE x->>'code'='rounding_carry'),0)
 INTO base,discount,addition,carry FROM jsonb_array_elements(p_items) x;
 net:=greatest(base-credit,0);
 IF base<0 OR base<>round(base,2) OR discount<>-credit OR addition<>ceil(net)-net OR carry<>greatest(credit-base,0) THEN
  RAISE EXCEPTION 'Confira o desconto anterior e o arredondamento do mês antes de emitir a fatura';
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.pontal_validate_invoice_rounding(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;

DO $$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.pontal_close_month(text,jsonb,jsonb,jsonb)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%PERFORM public.pontal_validate_invoice_rounding%' THEN
  definition:=replace(definition,'  INSERT INTO public.invoices(id,period_id,owner_id,due_date,items,current_amount,previous_balance_at_issue,issued_at,snapshot)',
   E'  PERFORM public.pontal_validate_invoice_rounding((item->>\'owner_id\')::uuid,p_period,item->\'items\');\n  INSERT INTO public.invoices(id,period_id,owner_id,due_date,items,current_amount,previous_balance_at_issue,issued_at,snapshot)');
  IF definition NOT LIKE '%PERFORM public.pontal_validate_invoice_rounding%' THEN RAISE EXCEPTION 'A versão do fechamento não corresponde à migração';END IF;
  EXECUTE definition;
 END IF;
END $$;

-- A regra nova exige nova conferência de rascunhos que já haviam sido enviados ao Conselho.
DO $$
DECLARE definition text; name text;
BEGIN
 FOREACH name IN ARRAY ARRAY['pontal_source_snapshot','pontal_financial_source'] LOOP
  SELECT pg_get_functiondef(('public.'||name||'()')::regprocedure) INTO definition;
  IF definition NOT LIKE '%roundMonthlyInvoices%' THEN
   definition:=replace(definition,'RETURN result;', 'RETURN result||jsonb_build_object(''roundMonthlyInvoices'',true);');
   IF definition NOT LIKE '%roundMonthlyInvoices%' THEN RAISE EXCEPTION 'Fonte financeira incompatível com o arredondamento'; END IF;
   EXECUTE definition;
  END IF;
 END LOOP;
 SELECT pg_get_functiondef('public.pontal_council_audit_source(jsonb,text)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%roundMonthlyInvoices%' THEN
  definition:=replace(definition,'''id'',''owner_id'',''period_id'',''due_date'',''current_amount'']',
   '''id'',''owner_id'',''period_id'',''due_date'',''current_amount'',''items'']');
  definition:=replace(definition,'SELECT jsonb_object_agg(k.name',
   'SELECT jsonb_build_object(''roundMonthlyInvoices'',true)||jsonb_object_agg(k.name');
  IF definition NOT LIKE '%roundMonthlyInvoices%' OR definition NOT LIKE '%''current_amount'',''items''%' THEN
   RAISE EXCEPTION 'Fonte do Conselho incompatível com o arredondamento';
  END IF;
  EXECUTE definition;
 END IF;
END $$;

ALTER TABLE public.improvement_notes ADD COLUMN IF NOT EXISTS resolved_at timestamptz;
ALTER TABLE public.improvement_notes ADD COLUMN IF NOT EXISTS note_number bigint GENERATED ALWAYS AS IDENTITY;
CREATE UNIQUE INDEX IF NOT EXISTS improvement_note_number ON public.improvement_notes(note_number);
CREATE OR REPLACE FUNCTION public.pontal_note_updated() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 NEW.updated_at:=now();
 IF TG_OP='UPDATE' THEN NEW.created_at:=OLD.created_at; END IF;
 IF NEW.status IN ('done','not_possible') THEN
  IF TG_OP='UPDATE' AND NEW.status<>OLD.status AND NEW.resolved_at IS NOT DISTINCT FROM OLD.resolved_at THEN NEW.resolved_at:=NULL; END IF;
  NEW.resolved_at:=coalesce(NEW.resolved_at,now());
 ELSE
  NEW.resolved_at:=NULL;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS improvement_timestamp ON public.improvement_notes;
CREATE TRIGGER improvement_timestamp BEFORE INSERT OR UPDATE ON public.improvement_notes
FOR EACH ROW EXECUTE FUNCTION public.pontal_note_updated();

CREATE TABLE IF NOT EXISTS public.pontal_profile_edit_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 reason text NOT NULL CHECK(length(reason) BETWEEN 3 AND 500),
 requested_at timestamptz NOT NULL DEFAULT now(),
 approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 approved_at timestamptz,
 used_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS pontal_open_profile_edit
 ON public.pontal_profile_edit_requests(owner_id,user_id) WHERE used_at IS NULL;

CREATE TABLE IF NOT EXISTS public.pontal_registration_history (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 source text NOT NULL,
 subject_id uuid NOT NULL,
 changed_by uuid,
 changed_at timestamptz NOT NULL DEFAULT now(),
 before_data jsonb NOT NULL,
 after_data jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS pontal_registration_history_subject
 ON public.pontal_registration_history(source,subject_id,changed_at DESC);
ALTER TABLE public.pontal_profile_edit_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_registration_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_registration_history,public.pontal_profile_edit_requests FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_registration_subject(p_owner uuid,p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS (
  SELECT 1 FROM public.owners o WHERE o.id=p_owner AND o.active
  AND (o.login_user_id=p_user OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=p_user))
 )
$$;
REVOKE ALL ON FUNCTION public.pontal_registration_subject(uuid,uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_profile_edit_info(p_owner uuid,p_user uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE person uuid:=coalesce(p_user,auth.uid()); request public.pontal_profile_edit_requests; history jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta' USING ERRCODE='42501';END IF;
 IF p_owner IS NULL THEN
  IF public.is_admin() THEN
   SELECT coalesce(jsonb_agg(jsonb_build_object('owner_id',r.owner_id,'user_id',r.user_id,
    'owner_name',o.name,'name',coalesce(p.full_name,o.name),'reason',r.reason,'requested_at',r.requested_at) ORDER BY r.requested_at),'[]') INTO history
   FROM public.pontal_profile_edit_requests r JOIN public.owners o ON o.id=r.owner_id
   LEFT JOIN public.pontal_personal_profiles p ON p.user_id=r.user_id
   WHERE r.used_at IS NULL AND r.approved_at IS NULL AND public.pontal_registration_subject(r.owner_id,r.user_id);
  END IF;
  RETURN jsonb_build_object('version','0.3.16','requests',coalesce(history,'[]'));
 END IF;
 IF (person IS DISTINCT FROM auth.uid() AND NOT public.is_admin()) OR NOT public.pontal_registration_subject(p_owner,person) THEN
  RAISE EXCEPTION 'Cadastro não autorizado' USING ERRCODE='42501';
 END IF;
 SELECT * INTO request FROM public.pontal_profile_edit_requests r
 WHERE r.owner_id=p_owner AND r.user_id=person AND r.used_at IS NULL;
 IF p_user IS NOT NULL AND public.is_admin() THEN
  SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY h.changed_at DESC,h.id DESC),'[]') INTO history
  FROM public.pontal_registration_history h
  WHERE (h.source='owners' AND h.subject_id=p_owner) OR (h.source='pontal_personal_profiles' AND h.subject_id=person);
 END IF;
 RETURN jsonb_build_object('status',CASE WHEN request.approved_at IS NOT NULL THEN 'approved' WHEN request.id IS NOT NULL THEN 'requested' ELSE 'locked' END,
  'reason',request.reason,'requested_at',request.requested_at,'approved_at',request.approved_at,'history',coalesce(history,'[]'));
END $$;

CREATE OR REPLACE FUNCTION public.pontal_request_profile_edit(p_owner uuid,p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.pontal_registration_subject(p_owner,auth.uid()) THEN RAISE EXCEPTION 'Cadastro não autorizado' USING ERRCODE='42501'; END IF;
 IF length(trim(coalesce(p_reason,''))) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Informe o que precisa ser alterado'; END IF;
 INSERT INTO public.pontal_profile_edit_requests(owner_id,user_id,reason)
 VALUES(p_owner,auth.uid(),trim(p_reason)) ON CONFLICT(owner_id,user_id) WHERE used_at IS NULL DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_authorize_profile_edit(p_owner uuid,p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() OR NOT public.pontal_registration_subject(p_owner,p_user) THEN
  RAISE EXCEPTION 'A autorização exige uma conta administrativa e um cadastro vinculado' USING ERRCODE='42501';
 END IF;
 PERFORM pg_advisory_xact_lock(175471,34);
 INSERT INTO public.pontal_profile_edit_requests(owner_id,user_id,reason,approved_by,approved_at)
 VALUES(p_owner,p_user,'Correção autorizada pela administração',auth.uid(),now())
 ON CONFLICT(owner_id,user_id) WHERE used_at IS NULL DO UPDATE
 SET approved_by=excluded.approved_by,approved_at=excluded.approved_at;
END $$;

REVOKE ALL ON FUNCTION public.pontal_profile_edit_info(uuid,uuid),public.pontal_request_profile_edit(uuid,text),
 public.pontal_authorize_profile_edit(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_profile_edit_info(uuid,uuid),public.pontal_request_profile_edit(uuid,text),
 public.pontal_authorize_profile_edit(uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_audit_registration() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous jsonb:=to_jsonb(OLD); current_values jsonb:=to_jsonb(NEW); old_fields jsonb; new_fields jsonb; fields text[]; subject uuid;
BEGIN
 IF TG_TABLE_NAME='owners' THEN
  fields:=ARRAY['name','whatsapp','login_user_id','billing_contact_user_id','voting_contact_user_id','has_coowners'];
  subject:=NEW.id;
 ELSE
  fields:=ARRAY['full_name','cpf','phone','birth_date','address'];
  subject:=NEW.user_id;
 END IF;
 SELECT jsonb_object_agg(key,previous->key),jsonb_object_agg(key,current_values->key)
 INTO old_fields,new_fields FROM unnest(fields) key WHERE previous->key IS DISTINCT FROM current_values->key;
 IF old_fields IS NOT NULL THEN
  INSERT INTO public.pontal_registration_history(source,subject_id,changed_by,before_data,after_data)
  VALUES(TG_TABLE_NAME,subject,auth.uid(),old_fields,new_fields);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.pontal_audit_registration() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS pontal_audit_registration ON public.owners;
CREATE TRIGGER pontal_audit_registration AFTER UPDATE ON public.owners FOR EACH ROW EXECUTE FUNCTION public.pontal_audit_registration();
DROP TRIGGER IF EXISTS pontal_audit_registration ON public.pontal_personal_profiles;
CREATE TRIGGER pontal_audit_registration AFTER UPDATE ON public.pontal_personal_profiles FOR EACH ROW EXECUTE FUNCTION public.pontal_audit_registration();

-- Primeiro preenchimento permanece disponível. Depois, uma autorização vale para um único salvamento.
CREATE OR REPLACE FUNCTION public.pontal_profile_is_complete(p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.pontal_personal_profiles p WHERE p.user_id=p_user
  AND p.photo_path IS NOT NULL AND p.birth_date IS NOT NULL AND p.address->>'cep'~'^\d{8}$'
  AND coalesce(p.address->>'street','')<>'' AND coalesce(p.address->>'number','')<>''
  AND coalesce(p.address->>'district','')<>'' AND coalesce(p.address->>'city','')<>'' AND coalesce(p.address->>'uf','')<>'')
$$;
REVOKE ALL ON FUNCTION public.pontal_profile_is_complete(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_consume_profile_approval(p_owner uuid,p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(175471,34);
 IF NOT public.is_admin() AND public.pontal_profile_is_complete(p_user) THEN
  UPDATE public.pontal_profile_edit_requests SET used_at=now()
  WHERE owner_id=p_owner AND user_id=p_user AND approved_at IS NOT NULL AND used_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Solicite ao síndico ou ao técnico autorização para editar o cadastro' USING ERRCODE='42501'; END IF;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.pontal_consume_profile_approval(uuid,uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_apply_owner_roles(p_owner uuid,p_billing uuid,p_voting uuid) RETURNS jsonb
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
REVOKE ALL ON FUNCTION public.pontal_apply_owner_roles(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_set_owner_roles(p_owner uuid,p_billing uuid,p_voting uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Solicite ao síndico ou ao técnico autorização para alterar os representantes' USING ERRCODE='42501'; END IF;
 RETURN public.pontal_apply_owner_roles(p_owner,p_billing,p_voting);
END $$;
REVOKE ALL ON FUNCTION public.pontal_set_owner_roles(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_set_owner_roles(uuid,uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_save_profile_full(p_owner uuid,p_name text,p_cpf text,p_phone text,p_photo text,p_birth_date date,p_address jsonb,p_ownership jsonb DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;a jsonb;primary_account boolean;contact jsonb;phone text;has_co boolean;
BEGIN
 IF NOT public.pontal_registration_subject(p_owner,auth.uid()) THEN
  RAISE EXCEPTION 'Sua conta precisa estar vinculada ao cadastro do condomínio' USING ERRCODE='42501';
 END IF;
 PERFORM public.pontal_consume_profile_approval(p_owner,auth.uid());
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
  PERFORM public.pontal_apply_owner_roles(p_owner,nullif(p_ownership->>'billing_user_id','')::uuid,nullif(p_ownership->>'voting_user_id','')::uuid);
 END IF;
 RETURN result||jsonb_build_object('birth_date',p_birth_date,'address',a);
END $$;
REVOKE ALL ON FUNCTION public.pontal_save_profile_full(uuid,text,text,text,text,date,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_save_profile_full(uuid,text,text,text,text,date,jsonb,jsonb) TO authenticated;

-- O limite é compartilhado pelas contas que podem representar o mesmo cadastro.
CREATE OR REPLACE FUNCTION public.pontal_household_invite_count(p_owner uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (
  (SELECT count(*) FROM public.owner_members m JOIN public.owners o ON o.id=m.owner_id
   WHERE m.owner_id=p_owner AND m.user_id IS DISTINCT FROM o.login_user_id)
  +
  (SELECT count(*) FROM public.access_invites i WHERE i.owner_id=p_owner AND i.recipient_phone IS NOT NULL
   AND NOT i.revoked AND i.redeemed_at IS NULL AND i.expires_at>now())
 )::integer
$$;
REVOKE ALL ON FUNCTION public.pontal_household_invite_count(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_household_invite_slots(p_owner uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.pontal_manage_ownership(p_owner) THEN
  RAISE EXCEPTION 'Somente propriedade ou administração pode consultar as vagas de convite' USING ERRCODE='42501';
 END IF;
 RETURN jsonb_build_object('limit',4,'available',greatest(0,4-public.pontal_household_invite_count(p_owner)));
END $$;
REVOKE ALL ON FUNCTION public.pontal_household_invite_slots(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_household_invite_slots(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_issue_link_invite(p_owner uuid,p_token_hash text,p_recipient_label text,p_phone text,p_relationship text DEFAULT 'authorized') RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE phone text:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');result uuid;
BEGIN
 IF NOT public.pontal_manage_ownership(p_owner) THEN RAISE EXCEPTION 'Somente proprietário ou administração pode gerar convites' USING ERRCODE='42501';END IF;
 -- A mesma trava protege convites emitidos simultaneamente para o cadastro.
 PERFORM pg_advisory_xact_lock(175471,hashtext(p_owner::text));
 IF NOT public.is_admin() AND public.pontal_household_invite_count(p_owner)>=4 THEN
  RAISE EXCEPTION 'Limite de quatro convites atingido. Confira as contas vinculadas e os convites em validade.';
 END IF;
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

NOTIFY pgrst,'reload schema';
COMMIT;
