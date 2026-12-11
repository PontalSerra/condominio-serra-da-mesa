CREATE TABLE IF NOT EXISTS public.pontal_community_records (
 id uuid PRIMARY KEY, author_id uuid NOT NULL REFERENCES auth.users(id), author_name text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('agenda','interrupcao','visita','carona','encomenda','ocorrencia','obra','achado')),
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 120), details text NOT NULL CHECK(length(details)<=1800),
 starts_on date NOT NULL, ends_on date NOT NULL CHECK(ends_on>=starts_on),
 audience text NOT NULL CHECK(audience IN ('moradores','meu_lote','pessoal','administracao')),
 start_time time,end_time time,
 CHECK(kind<>'interrupcao' OR (start_time IS NOT NULL AND end_time IS NOT NULL AND (ends_on>starts_on OR end_time>start_time))),
 category text NOT NULL DEFAULT '' CHECK(length(category)<=40), state text NOT NULL CHECK(state IN ('aberto','andamento','encerrado')),
 cost numeric(12,2) CHECK(cost>=0), version integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pontal_community_kind_date ON public.pontal_community_records(kind,starts_on);
CREATE TABLE IF NOT EXISTS public.pontal_community_images (
 record_id uuid NOT NULL REFERENCES public.pontal_community_records(id), phase text NOT NULL CHECK(phase IN ('antes','depois')),
 jpeg text NOT NULL CHECK(length(jpeg)<=200023 AND jpeg ~ '^data:image/jpeg;base64,/9j/[a-zA-Z0-9+/=]+$'), PRIMARY KEY(record_id,phase)
);
ALTER TABLE public.pontal_community_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_community_images ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_community_records,public.pontal_community_images FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pontal_community_same_household(other_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND
 (o.login_user_id=auth.uid() OR EXISTS(SELECT FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=auth.uid())) AND
 (o.login_user_id=other_user OR EXISTS(SELECT FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=other_user)));
$$;
REVOKE ALL ON FUNCTION public.pontal_community_same_household(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_community_same_household(uuid) TO authenticated;
DROP POLICY IF EXISTS pontal_community_read ON public.pontal_community_records;
CREATE POLICY pontal_community_read ON public.pontal_community_records FOR SELECT TO authenticated USING(
 (public.is_admin() OR public.pontal_has_my_area()) AND
 (author_id=auth.uid() OR audience='moradores' OR (audience='administracao' AND public.is_admin())
 OR (audience='meu_lote' AND public.pontal_community_same_household(author_id))));
DROP POLICY IF EXISTS pontal_community_photos_read ON public.pontal_community_images;
CREATE POLICY pontal_community_photos_read ON public.pontal_community_images FOR SELECT TO authenticated USING(
 EXISTS(SELECT FROM public.pontal_community_records r WHERE r.id=record_id));
GRANT SELECT ON public.pontal_community_records,public.pontal_community_images TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_community_save(p_id uuid,p_version integer,p_data jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); manager boolean:=public.is_admin(); rec public.pontal_community_records;
 k text:=p_data->>'kind'; audience_value text; next_state text:=coalesce(p_data->>'state','aberto');
 label text; phase_key text; next_version integer; meta text:=coalesce(p_data->>'category','');
BEGIN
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
 RETURN next_version;
END $$;
REVOKE ALL ON FUNCTION public.pontal_community_save(uuid,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_community_save(uuid,integer,jsonb) TO authenticated;
CREATE TABLE IF NOT EXISTS public.pontal_community_history(
 record_id uuid NOT NULL REFERENCES public.pontal_community_records(id), version integer NOT NULL,
 state text NOT NULL, details text NOT NULL, changed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(record_id,version)
);
ALTER TABLE public.pontal_community_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_community_history FROM PUBLIC,anon,authenticated;
DROP POLICY IF EXISTS pontal_community_history_read ON public.pontal_community_history;
CREATE POLICY pontal_community_history_read ON public.pontal_community_history FOR SELECT TO authenticated
 USING(EXISTS(SELECT FROM public.pontal_community_records r WHERE r.id=record_id));
GRANT SELECT ON public.pontal_community_history TO authenticated;
CREATE OR REPLACE FUNCTION public.pontal_community_track() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.kind IN ('ocorrencia','obra') THEN
  INSERT INTO public.pontal_community_history(record_id,version,state,details) VALUES(NEW.id,NEW.version,NEW.state,NEW.details);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.pontal_community_track() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS pontal_community_track ON public.pontal_community_records;
CREATE TRIGGER pontal_community_track AFTER INSERT OR UPDATE ON public.pontal_community_records FOR EACH ROW EXECUTE FUNCTION public.pontal_community_track();
