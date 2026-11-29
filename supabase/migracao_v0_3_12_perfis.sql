BEGIN;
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
  IF p_photo !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
     OR split_part(p_photo,'/',1)<>uid::text
     OR NOT EXISTS(SELECT 1 FROM storage.objects z WHERE z.bucket_id='pontal-responsible-portraits' AND z.name=p_photo) THEN
   RAISE EXCEPTION 'Envie uma foto do seu próprio cadastro'; END IF;
  photo:=p_photo;
 END IF;
 IF photo IS NULL THEN RAISE EXCEPTION 'Tire ou selecione uma foto 3×4'; END IF;
 IF char_length(nome) NOT BETWEEN 3 AND 160 OR nome !~ '[[:alpha:]].*[[:space:]]+[[:alpha:]]' THEN RAISE EXCEPTION 'Informe seu nome completo'; END IF;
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


CREATE OR REPLACE FUNCTION public.pontal_admin_portraits() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501';END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',p.user_id,'full_name',p.full_name,'photo_path',p.photo_path))
 FROM public.pontal_personal_profiles p WHERE EXISTS(SELECT 1 FROM public.owners o WHERE o.active
  AND (o.login_user_id=p.user_id OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=p.user_id)))),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.pontal_admin_portraits() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_admin_portraits() TO authenticated;
CREATE OR REPLACE FUNCTION public.pontal_portrait_permission(p_path text,p_action text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND CASE p_action
 WHEN 'read' THEN EXISTS(SELECT 1 FROM public.pontal_personal_profiles p WHERE p.photo_path=p_path
  AND (p.user_id=auth.uid() OR (public.is_admin() AND EXISTS(SELECT 1 FROM public.owners o WHERE o.active
   AND (o.login_user_id=p.user_id OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=p.user_id))))))
 WHEN 'upload' THEN split_part(p_path,'/',1)=auth.uid()::text AND p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
  AND EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id))
 WHEN 'delete' THEN split_part(p_path,'/',1)=auth.uid()::text AND NOT EXISTS(SELECT 1 FROM public.pontal_personal_profiles p WHERE p.photo_path=p_path)
 ELSE false END;
$$;
COMMIT;
