BEGIN;

-- Apuração e identificação da conta em novas votações do Estatuto.
CREATE OR REPLACE FUNCTION public.pontal_open_deliberation(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry uuid; eligible integer; yes_needed integer; present_needed integer;
 kind_code text:=p_data->>'kind'; deadline timestamptz:=(p_data->>'ends_at')::timestamptz;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF deadline IS NULL OR deadline<=now() THEN RAISE EXCEPTION 'Informe um encerramento futuro'; END IF;
 PERFORM pg_advisory_xact_lock(175471,37);
 LOCK TABLE public.owners,public.lots,public.lot_access,public.financial_links,public.owner_members IN SHARE MODE;
 SELECT count(*) INTO eligible FROM public.owners o WHERE o.active AND (
  EXISTS(SELECT 1 FROM public.lots l WHERE l.owner_id=o.id) OR
  EXISTS(SELECT 1 FROM public.lot_access l WHERE l.owner_id=o.id) OR
  EXISTS(SELECT 1 FROM public.financial_links f WHERE f.owner_id=o.id));
 IF eligible=0 THEN RAISE EXCEPTION 'Cadastre os proprietários antes de abrir a consulta'; END IF;
 IF kind_code='statute' THEN
  IF p_data->>'electorate_checked' IS DISTINCT FROM 'on' THEN
   RAISE EXCEPTION 'Confirme que todos os proprietários estão cadastrados'; END IF;
  IF EXISTS(SELECT 1 FROM public.pontal_deliberations WHERE kind='statute' AND
      (closed_at IS NULL OR result->>'status'='approved')) THEN
   RAISE EXCEPTION 'Já há uma aceitação do Estatuto aberta ou aprovada';
  END IF;
  yes_needed:=ceil(eligible * 2::numeric / 3)::integer;
  present_needed:=yes_needed;
 ELSIF kind_code='poll' THEN
  yes_needed:=1;
  present_needed:=1;
 ELSE
  yes_needed:=(p_data->>'minimum_yes')::integer;
  present_needed:=(p_data->>'minimum_present')::integer;
  IF yes_needed IS NULL OR present_needed IS NULL OR yes_needed NOT BETWEEN 1 AND eligible
    OR present_needed NOT BETWEEN 1 AND eligible THEN RAISE EXCEPTION 'Confira os mínimos e os % titulares cadastrados',eligible; END IF;
 END IF;
 INSERT INTO public.pontal_deliberations(kind,title,body,document_hash,notice,ends_at,minimum_present,minimum_yes,created_by)
 VALUES(kind_code,CASE WHEN kind_code='statute' THEN 'Estatuto do Pontal da Serra' ELSE trim(p_data->>'title') END,
  CASE WHEN kind_code='statute' THEN 'Aceitação do texto integral do Estatuto, revisão de 29/11/2026 com ajuste de custeio solar.' ELSE trim(p_data->>'body') END,
  CASE WHEN kind_code='statute' THEN 'db1efb753544b894538b3325622b5e7d9c9904ac4accaf0cd6ab5ec9f8a073ef' END,
  trim(p_data->>'notice'),deadline,present_needed,yes_needed,auth.uid()) RETURNING id INTO entry;
 -- Uma conta principal vota pelo cadastro compartilhado. Se não houver
 -- principal, só é possível inferir o eleitor quando há um único vínculo.
 WITH seats AS (
  SELECT o.id,o.name,
   CASE WHEN kind_code='statute' THEN coalesce(o.login_user_id,(
    SELECT CASE WHEN count(*)=1 THEN (array_agg(m.user_id))[1] END
    FROM public.owner_members m WHERE m.owner_id=o.id
   )) ELSE o.login_user_id END AS voter
  FROM public.owners o WHERE o.active AND (
   EXISTS(SELECT 1 FROM public.lots l WHERE l.owner_id=o.id) OR
   EXISTS(SELECT 1 FROM public.lot_access l WHERE l.owner_id=o.id) OR
   EXISTS(SELECT 1 FROM public.financial_links f WHERE f.owner_id=o.id))
 ), checked AS (
  SELECT *,count(*) OVER (PARTITION BY voter) AS voter_seats FROM seats
 )
 INSERT INTO public.pontal_electorate(deliberation_id,owner_id,owner_name,voter_id)
 SELECT entry,id,name,CASE WHEN kind_code='statute' AND voter_seats>1 THEN NULL ELSE voter END FROM checked;
 RETURN entry;
END $$;


-- Dados pessoais ficam separados do cadastro financeiro e dos vínculos de lotes.
CREATE TABLE IF NOT EXISTS public.pontal_personal_profiles (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 full_name text NOT NULL CHECK(char_length(full_name) BETWEEN 3 AND 160),
 cpf text NOT NULL UNIQUE CHECK(cpf ~ '^[0-9]{11}$'),
 phone text NOT NULL CHECK(phone ~ '^[0-9]{10,11}$'),
 photo_path text,
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pontal_personal_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_personal_profiles FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_my_profile() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce((SELECT to_jsonb(p)-'user_id' FROM public.pontal_personal_profiles p WHERE p.user_id=auth.uid()),'{}'::jsonb)
$$;

CREATE OR REPLACE FUNCTION public.pontal_save_profile(p_owner uuid,p_name text,p_cpf text,p_phone text,p_photo text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); nome text:=regexp_replace(trim(coalesce(p_name,'')),'[[:space:]]+',' ','g');
 cpf_value text:=regexp_replace(coalesce(p_cpf,''),'[^0-9]','','g');
 phone_value text:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');
 digit_index integer; position_index integer; total integer; profile public.pontal_personal_profiles;
 main_account boolean; photo text;
BEGIN
 IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND o.id=p_owner AND public.can_view_owner(o.id)) THEN
  RAISE EXCEPTION 'Sua conta precisa estar vinculada ao cadastro do condomínio'; END IF;
 SELECT o.login_user_id IS NOT DISTINCT FROM uid INTO main_account FROM public.owners o WHERE o.id=p_owner;
 SELECT p.photo_path INTO photo FROM public.pontal_personal_profiles p WHERE p.user_id=uid;
 IF p_photo IS NOT NULL THEN
  IF NOT main_account OR p_photo !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
     OR split_part(p_photo,'/',1)<>uid::text
     OR NOT EXISTS(SELECT 1 FROM storage.objects z WHERE z.bucket_id='pontal-responsible-portraits' AND z.name=p_photo) THEN
   RAISE EXCEPTION 'Envie uma foto do seu próprio cadastro'; END IF;
  photo:=p_photo;
 END IF;
 IF main_account AND photo IS NULL THEN RAISE EXCEPTION 'Tire ou selecione uma foto 3×4'; END IF;
 IF char_length(nome) NOT BETWEEN 3 AND 160 THEN RAISE EXCEPTION 'Informe seu nome completo'; END IF;
 IF cpf_value !~ '^[0-9]{11}$' OR cpf_value=repeat(left(cpf_value,1),11) THEN RAISE EXCEPTION 'Confira o CPF informado'; END IF;
 FOR digit_index IN 10..11 LOOP
  total:=0;
  FOR position_index IN 1..digit_index-1 LOOP
   total:=total+substring(cpf_value from position_index for 1)::integer*(digit_index+1-position_index);
  END LOOP;
  IF (total*10 % 11) % 10 <> substring(cpf_value from digit_index for 1)::integer THEN RAISE EXCEPTION 'Confira o CPF informado'; END IF;
 END LOOP;
 IF char_length(phone_value) IN (12,13) AND left(phone_value,2)='55' THEN phone_value:=substring(phone_value from 3); END IF;
 IF phone_value !~ '^[0-9]{10,11}$' THEN RAISE EXCEPTION 'Informe um telefone com DDD'; END IF;
 BEGIN
  INSERT INTO public.pontal_personal_profiles(user_id,full_name,cpf,phone,photo_path) VALUES(uid,nome,cpf_value,phone_value,photo)
  ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name,cpf=excluded.cpf,phone=excluded.phone,photo_path=excluded.photo_path,updated_at=now()
  RETURNING * INTO profile;
 EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Esse CPF já consta em outro cadastro. Fale com a administração.';
 END;
 -- O cadastro do lote só muda de nome quando a própria conta principal o corrige.
 UPDATE public.owners SET name=nome,whatsapp=phone_value
 WHERE id=p_owner AND login_user_id=uid AND (name IS DISTINCT FROM nome OR whatsapp IS DISTINCT FROM phone_value);
 RETURN to_jsonb(profile)-'user_id';
END $$;

CREATE OR REPLACE FUNCTION public.pontal_owner_profile(p_owner uuid,p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.owners o WHERE o.id=p_owner AND
  (o.login_user_id=p_user OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=p_user))) THEN
  RAISE EXCEPTION 'Conta fora deste cadastro'; END IF;
 RETURN coalesce((SELECT to_jsonb(p)-'user_id' FROM public.pontal_personal_profiles p WHERE p.user_id=p_user),'{}'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.pontal_issue_household_invite(p_owner uuid,p_token_hash text,p_recipient_label text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); result uuid;
BEGIN
 IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM public.owners o WHERE o.id=p_owner AND o.active AND o.login_user_id=uid) THEN
  RAISE EXCEPTION 'A conta principal do lote pode gerar convites'; END IF;
 IF coalesce(p_token_hash,'') !~ '^[a-f0-9]{64}$' OR char_length(trim(coalesce(p_recipient_label,''))) NOT BETWEEN 3 AND 100 THEN
  RAISE EXCEPTION 'Informe o nome completo para gerar o convite'; END IF;
 INSERT INTO public.access_invites(owner_id,token_hash,expires_at,created_by,recipient_label)
 VALUES(p_owner,p_token_hash,now()+interval '7 days',uid,trim(p_recipient_label)) RETURNING id INTO result;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_set_primary_account(p_owner uuid,p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.owner_members m JOIN auth.users u ON u.id=m.user_id
  WHERE m.owner_id=p_owner AND m.user_id=p_user AND u.email_confirmed_at IS NOT NULL) THEN
  RAISE EXCEPTION 'Vincule uma conta confirmada a este cadastro antes de indicá-la'; END IF;
 UPDATE public.owners SET login_user_id=p_user WHERE id=p_owner AND active AND login_user_id IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'O cadastro já possui responsável ou está inativo'; END IF;
END $$;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('pontal-responsible-portraits','pontal-responsible-portraits',false,40960,ARRAY['image/jpeg'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=40960,allowed_mime_types=ARRAY['image/jpeg'];

CREATE OR REPLACE FUNCTION public.pontal_portrait_permission(p_path text,p_action text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND CASE p_action
  WHEN 'read' THEN EXISTS(SELECT 1 FROM public.pontal_personal_profiles p WHERE p.photo_path=p_path
   AND (p.user_id=auth.uid() OR (public.is_admin() AND EXISTS(
    SELECT 1 FROM public.owners o WHERE o.active AND o.login_user_id=p.user_id))))
  WHEN 'upload' THEN split_part(p_path,'/',1)=auth.uid()::text AND p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
   AND EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND o.login_user_id=auth.uid())
  WHEN 'delete' THEN split_part(p_path,'/',1)=auth.uid()::text AND NOT EXISTS(
   SELECT 1 FROM public.pontal_personal_profiles p WHERE p.photo_path=p_path)
  ELSE false END;
$$;
REVOKE ALL ON FUNCTION public.pontal_portrait_permission(text,text),public.pontal_set_primary_account(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_portrait_permission(text,text),public.pontal_set_primary_account(uuid,uuid) TO authenticated;

DROP POLICY IF EXISTS pontal_portrait_read ON storage.objects;
CREATE POLICY pontal_portrait_read ON storage.objects FOR SELECT TO authenticated
USING(bucket_id='pontal-responsible-portraits' AND (
 public.pontal_portrait_permission(name,'read') OR split_part(name,'/',1)=auth.uid()::text));
DROP POLICY IF EXISTS pontal_portrait_upload ON storage.objects;
CREATE POLICY pontal_portrait_upload ON storage.objects FOR INSERT TO authenticated
WITH CHECK(bucket_id='pontal-responsible-portraits' AND public.pontal_portrait_permission(name,'upload'));
DROP POLICY IF EXISTS pontal_portrait_delete ON storage.objects;
CREATE POLICY pontal_portrait_delete ON storage.objects FOR DELETE TO authenticated
USING(bucket_id='pontal-responsible-portraits' AND public.pontal_portrait_permission(name,'delete'));

REVOKE ALL ON FUNCTION public.pontal_my_profile(),public.pontal_save_profile(uuid,text,text,text,text),
 public.pontal_owner_profile(uuid,uuid),public.pontal_issue_household_invite(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_profile(),public.pontal_save_profile(uuid,text,text,text,text),
 public.pontal_owner_profile(uuid,uuid),public.pontal_issue_household_invite(uuid,text,text) TO authenticated;

COMMIT;
