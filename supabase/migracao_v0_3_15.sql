-- Carteira digital: dados pessoais da própria conta e parentesco informado pelo titular.
BEGIN;
ALTER TABLE public.owner_members ADD COLUMN IF NOT EXISTS kinship text NOT NULL DEFAULT '' CHECK(length(kinship)<=50);
ALTER TABLE public.access_invites ADD COLUMN IF NOT EXISTS kinship text NOT NULL DEFAULT '' CHECK(length(kinship)<=50);
ALTER TABLE public.pontal_owner_contacts ADD COLUMN IF NOT EXISTS kinship text NOT NULL DEFAULT '' CHECK(length(kinship)<=50);

CREATE OR REPLACE FUNCTION public.pontal_issue_member_invite(p_owner uuid,p_token_hash text,p_recipient_label text,p_phone text,p_relationship text,p_kinship text DEFAULT '') RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result uuid;k text:=initcap(trim(coalesce(p_kinship,'')));v_phone text:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');
BEGIN
 IF length(k)>50 OR (k<>'' AND k!~'^[[:alpha:]][[:alpha:] /-]*$') THEN RAISE EXCEPTION 'Informe um parentesco válido, como sobrinha, filho ou esposa';END IF;
 IF p_relationship='co_owner' THEN k:='';END IF;
 result:=public.pontal_issue_link_invite(p_owner,p_token_hash,p_recipient_label,p_phone,p_relationship);
 IF length(v_phone) IN(12,13) AND left(v_phone,2)='55' THEN v_phone:=substring(v_phone from 3);END IF;
 UPDATE public.access_invites SET kinship=k WHERE id=result;
 UPDATE public.pontal_owner_contacts SET kinship=k WHERE owner_id=p_owner AND pontal_owner_contacts.phone=v_phone;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pontal_issue_member_invite(uuid,text,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_issue_member_invite(uuid,text,text,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_set_member_kinship(p_owner uuid,p_user uuid,p_kinship text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE k text:=initcap(trim(coalesce(p_kinship,'')));person public.owner_members;
BEGIN
 IF NOT public.pontal_manage_ownership(p_owner) THEN RAISE EXCEPTION 'Somente titular ou administração pode indicar parentesco' USING ERRCODE='42501';END IF;
 IF length(k)>50 OR (k<>'' AND k!~'^[[:alpha:]][[:alpha:] /-]*$') THEN RAISE EXCEPTION 'Informe um parentesco válido';END IF;
 SELECT * INTO person FROM public.owner_members WHERE owner_id=p_owner AND user_id=p_user;
 IF NOT FOUND OR person.relationship='co_owner' OR EXISTS(SELECT 1 FROM public.owners WHERE id=p_owner AND login_user_id=p_user) THEN RAISE EXCEPTION 'O titular é identificado pelo vínculo de propriedade';END IF;
 UPDATE public.owner_members SET kinship=k WHERE owner_id=p_owner AND user_id=p_user;
 UPDATE public.pontal_owner_contacts SET kinship=k WHERE owner_id=p_owner AND linked_user_id=p_user;
 RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.pontal_set_member_kinship(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_set_member_kinship(uuid,uuid,text) TO authenticated;

DO $$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_redeem_invite(text)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%kinship=i.kinship%' THEN
  definition:=replace(definition,'SET relationship=i.relationship','SET relationship=i.relationship,kinship=i.kinship');EXECUTE definition;
 END IF;
 SELECT pg_get_functiondef('public.pontal_my_ownerships()'::regprocedure) INTO definition;
 IF definition NOT LIKE '%''kinship''%' THEN
  definition:=replace(definition,'''relationship'',c.relationship,','''relationship'',c.relationship,''kinship'',c.kinship,');
  definition:=replace(definition,'''phone'',p.phone,','''phone'',p.phone,''kinship'',coalesce((SELECT m.kinship FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=u.id),''''),');EXECUTE definition;
 END IF;
 SELECT pg_get_functiondef('public.pontal_member_card_identity(uuid)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%''birth_date'',profile.birth_date%' THEN
  definition:=replace(definition,'''photo_path'',profile.photo_path,','''photo_path'',profile.photo_path,''birth_date'',profile.birth_date,''address'',profile.address,''phone'',profile.phone,');
 END IF;
 IF definition NOT LIKE '%''kinship''%' THEN
  definition:=replace(definition,'''lots'',lots,','''kinship'',coalesce((SELECT CASE WHEN count(DISTINCT m.kinship)=1 THEN min(m.kinship) ELSE ''Familiar'' END FROM public.owner_members m JOIN public.owners o ON o.id=m.owner_id WHERE o.active AND m.user_id=p_user AND m.relationship=''authorized'' AND m.kinship<>'''' HAVING count(*)>0),''''),''lots'',lots,');
 END IF;
 IF definition NOT LIKE '%''birth_date'',profile.birth_date%' OR definition NOT LIKE '%''kinship''%' THEN RAISE EXCEPTION 'Confira as migrações anteriores da carteirinha';END IF;
 EXECUTE definition;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
