-- 0.3.116 / melhoria 177: fotografias, exclusão e comentários da Vida no Pontal.
-- Os avisos antigos e as políticas de leitura existentes são preservados.
ALTER TABLE public.pontal_community_images DROP CONSTRAINT pontal_community_images_phase_check;
ALTER TABLE public.pontal_community_images ADD CONSTRAINT pontal_community_images_phase_check CHECK(phase IN ('antes','depois','objeto'));
ALTER TABLE public.pontal_community_images DROP CONSTRAINT pontal_community_images_record_id_fkey;
ALTER TABLE public.pontal_community_images ADD CONSTRAINT pontal_community_images_record_id_fkey FOREIGN KEY(record_id) REFERENCES public.pontal_community_records(id) ON DELETE CASCADE;
GRANT DELETE ON public.pontal_community_records TO authenticated;
CREATE POLICY pontal_lost_remove ON public.pontal_community_records FOR DELETE TO authenticated USING (
 kind='achado' AND (public.is_admin() OR public.pontal_has_my_area()) AND (author_id=(SELECT auth.uid()) OR public.is_admin())
);
CREATE OR REPLACE FUNCTION public.pontal_community_save(p_id uuid, p_version integer, p_data jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE uid uuid:=auth.uid(); manager boolean:=public.is_admin(); rec public.pontal_community_records;
 k text:=p_data->>'kind'; audience_value text; next_state text:=coalesce(p_data->>'state','aberto');
 label text; phase_key text; next_version integer; meta text:=coalesce(p_data->>'category','');
BEGIN /*pontal_guard_067*/ IF coalesce(p_data->>'kind','') NOT IN ('achado','ocorrencia') AND NOT public.pontal_minha_conta_tecnica() THEN RAISE EXCEPTION 'Recurso guardado pela administração técnica.' USING ERRCODE='42501'; END IF;

 IF uid IS NULL OR NOT(manager OR public.pontal_has_my_area()) THEN RAISE EXCEPTION 'Conta sem acesso à comunidade.'; END IF;
 SELECT * INTO rec FROM public.pontal_community_records WHERE id=p_id FOR UPDATE;
 IF FOUND THEN
  IF NOT (rec.author_id=uid OR (manager AND rec.kind IN ('ocorrencia','agenda','interrupcao','obra','achado'))) THEN RAISE EXCEPTION 'Edição indisponível.'; END IF;
  IF rec.version IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'O registro mudou. Reabra para editar.'; END IF;
  IF k IS DISTINCT FROM rec.kind THEN RAISE EXCEPTION 'Tipo de registro inválido.'; END IF;
 ELSE
  IF p_version IS DISTINCT FROM 0 OR next_state<>'aberto' THEN RAISE EXCEPTION 'Reabra a lista para continuar.'; END IF;
 END IF;
 IF k IN ('obra','interrupcao','agenda') AND NOT manager THEN RAISE EXCEPTION 'Publicação reservada à administração.'; END IF;
 IF k='ocorrencia' AND NOT manager AND next_state<>coalesce(rec.state,'aberto') THEN RAISE EXCEPTION 'A administração acompanha a situação da ocorrência.'; END IF;
 IF k IN ('carona','encomenda') AND meta NOT IN ('Ofereço','Preciso') THEN RAISE EXCEPTION 'Escolha oferecer ou pedir.'; END IF;
 IF k='interrupcao' AND meta NOT IN ('Água','Energia','Acesso','Outro serviço') THEN RAISE EXCEPTION 'Selecione o serviço.'; END IF;
 audience_value:=CASE k WHEN 'ocorrencia' THEN 'administracao' WHEN 'visita' THEN coalesce(p_data->>'audience','pessoal') ELSE 'moradores' END;
 IF k='visita' AND audience_value NOT IN ('pessoal','meu_lote','moradores') THEN RAISE EXCEPTION 'Escolha quem pode ver a visita.'; END IF;
 SELECT coalesce(nullif(trim(p.full_name),''),nullif(trim(u.raw_user_meta_data->>'full_name'),''),'Morador') INTO label
 FROM auth.users u LEFT JOIN public.pontal_personal_profiles p ON p.user_id=u.id WHERE u.id=uid;
 IF rec.id IS NULL THEN
  INSERT INTO public.pontal_community_records(id,author_id,author_name,kind,title,details,starts_on,ends_on,start_time,end_time,audience,category,state,cost)
  VALUES(p_id,uid,label,k,btrim(p_data->>'title'),coalesce(p_data->>'details',''),(p_data->>'starts_on')::date,(p_data->>'ends_on')::date,nullif(p_data->>'start_time','')::time,nullif(p_data->>'end_time','')::time,audience_value,meta,next_state,
   CASE WHEN k='obra' THEN nullif(p_data->>'cost','')::numeric END) RETURNING version INTO next_version;
 ELSE
  UPDATE public.pontal_community_records SET title=btrim(p_data->>'title'),details=coalesce(p_data->>'details',''),starts_on=(p_data->>'starts_on')::date,
   ends_on=(p_data->>'ends_on')::date,start_time=nullif(p_data->>'start_time','')::time,end_time=nullif(p_data->>'end_time','')::time,audience=audience_value,category=meta,state=next_state,cost=CASE WHEN k='obra' THEN nullif(p_data->>'cost','')::numeric END,
   updated_at=now(),version=version+1 WHERE id=p_id RETURNING version INTO next_version;
 END IF;
 IF k='obra' THEN
  FOREACH phase_key IN ARRAY ARRAY['antes','depois'] LOOP
   IF nullif(p_data->>phase_key,'') IS NOT NULL THEN
    INSERT INTO public.pontal_community_images(record_id,phase,jpeg) VALUES(p_id,phase_key,p_data->>phase_key)
     ON CONFLICT(record_id,phase) DO UPDATE SET jpeg=excluded.jpeg;
   END IF;
  END LOOP;
 END IF;
 IF k='achado' THEN
  IF nullif(p_data->>'objeto','') IS NOT NULL THEN
   INSERT INTO public.pontal_community_images(record_id,phase,jpeg) VALUES(p_id,'objeto',p_data->>'objeto')
    ON CONFLICT(record_id,phase) DO UPDATE SET jpeg=excluded.jpeg;
  ELSIF p_data->>'remove_photo'='true' THEN
   DELETE FROM public.pontal_community_images WHERE record_id=p_id AND phase='objeto';
  END IF;
 END IF;
 RETURN next_version;
END $function$;
-- RPC mantém autorização, controle de versão e gravação atômica da foto com o aviso.
REVOKE ALL ON FUNCTION public.pontal_community_save(uuid,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_community_save(uuid,integer,jsonb) TO authenticated;

CREATE TABLE public.pontal_vida_comments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 record_id uuid REFERENCES public.pontal_community_records(id) ON DELETE CASCADE,
 referral_id uuid REFERENCES public.pontal_professional_referrals(id) ON DELETE CASCADE,
 author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 author_name text NOT NULL DEFAULT 'Morador',
 body text NOT NULL CHECK(length(btrim(body)) BETWEEN 1 AND 500 AND length(body)<=500),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((record_id IS NOT NULL) <> (referral_id IS NOT NULL))
);
CREATE INDEX pontal_vida_comments_record_idx ON public.pontal_vida_comments(record_id,created_at,id);
CREATE INDEX pontal_vida_comments_referral_idx ON public.pontal_vida_comments(referral_id,created_at,id);
CREATE INDEX pontal_vida_comments_author_idx ON public.pontal_vida_comments(author_id);
ALTER TABLE public.pontal_vida_comments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_vida_comments FROM PUBLIC,anon,authenticated;
GRANT SELECT,DELETE ON public.pontal_vida_comments TO authenticated;
GRANT INSERT(record_id,referral_id,body) ON public.pontal_vida_comments TO authenticated;
-- O nome é resolvido no banco, não recebido do navegador. Não é uma RPC.
CREATE FUNCTION public.pontal_vida_comment_author() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL OR NEW.author_id IS DISTINCT FROM auth.uid() THEN
  RAISE EXCEPTION 'Autoria inválida' USING ERRCODE='42501';
 END IF;
 SELECT coalesce(nullif(trim(p.full_name),''),nullif(trim(u.raw_user_meta_data->>'full_name'),''),'Morador') INTO NEW.author_name
 FROM auth.users u LEFT JOIN public.pontal_personal_profiles p ON p.user_id=u.id WHERE u.id=auth.uid();
 NEW.body:=btrim(NEW.body);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.pontal_vida_comment_author() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER pontal_vida_comment_set_author BEFORE INSERT ON public.pontal_vida_comments FOR EACH ROW EXECUTE FUNCTION public.pontal_vida_comment_author();

-- Subconsultas respeitam RLS dos registros/pessoas: não comentar nem ler item privado ou guardado não autorizado.
CREATE POLICY pontal_vida_comments_read ON public.pontal_vida_comments FOR SELECT TO authenticated USING (
 EXISTS(SELECT 1 FROM public.pontal_community_records r WHERE r.id=record_id AND r.audience='moradores' AND r.kind IN ('achado','agenda','interrupcao','carona','encomenda','obra'))
 OR EXISTS(SELECT 1 FROM public.pontal_professional_referrals r WHERE r.id=referral_id)
);
CREATE POLICY pontal_vida_comments_create ON public.pontal_vida_comments FOR INSERT TO authenticated WITH CHECK (
 author_id=(SELECT auth.uid()) AND (
 EXISTS(SELECT 1 FROM public.pontal_community_records r WHERE r.id=record_id AND r.audience='moradores' AND r.kind IN ('achado','agenda','interrupcao','carona','encomenda','obra'))
 OR EXISTS(SELECT 1 FROM public.pontal_professional_referrals r WHERE r.id=referral_id)
 )
);
CREATE POLICY pontal_vida_comments_remove ON public.pontal_vida_comments FOR DELETE TO authenticated USING (
 (author_id=(SELECT auth.uid()) OR public.is_admin()) AND (
 EXISTS(SELECT 1 FROM public.pontal_community_records r WHERE r.id=record_id AND r.audience='moradores' AND r.kind IN ('achado','agenda','interrupcao','carona','encomenda','obra'))
 OR EXISTS(SELECT 1 FROM public.pontal_professional_referrals r WHERE r.id=referral_id)
 )
);
