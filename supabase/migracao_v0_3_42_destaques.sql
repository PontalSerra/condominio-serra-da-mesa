CREATE TABLE IF NOT EXISTS public.pontal_home_features(
 id uuid PRIMARY KEY, destination text NOT NULL CHECK(destination IN ('conecta','avisos','vida','solar','consumo','relatorios','faturas','carteirinha','explicacao','pagamentos','estatuto','gestao','projetos','cobrancas','cadastros','financeiro','leituras','mensagens','ajustes','eleicoes')),
 message text NOT NULL CHECK(length(message)<=180), starts_on date NOT NULL, ends_on date NOT NULL CHECK(ends_on>=starts_on),
 stopped boolean NOT NULL DEFAULT false, version integer NOT NULL DEFAULT 1,
 created_by uuid NOT NULL REFERENCES auth.users(id),updated_by uuid NOT NULL REFERENCES auth.users(id),updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pontal_home_features ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_home_features FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pontal_feature_manager() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND (EXISTS(SELECT FROM public.pontal_technical_admins a WHERE a.user_id=auth.uid()) OR EXISTS(
  SELECT FROM public.pontal_management_terms t WHERE t.kind IN ('syndic','legacy') AND t.syndic_account_id=auth.uid()
   AND (now() AT TIME ZONE 'America/Sao_Paulo')::date>=t.starts_on AND (now() AT TIME ZONE 'America/Sao_Paulo')::date<t.ends_on));
$$;
CREATE OR REPLACE FUNCTION public.pontal_features(p_manage boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE manager boolean:=public.pontal_feature_manager(); today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF auth.uid() IS NULL OR NOT (manager OR public.is_admin() OR public.pontal_has_my_area()) THEN RAISE EXCEPTION 'Acesso restrito.'; END IF;
 IF p_manage AND NOT manager THEN RAISE EXCEPTION 'Somente o síndico ou administrador técnico pode gerenciar os destaques.'; END IF;
 RETURN jsonb_build_object('can_manage',manager,'records',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',f.id,'destination',f.destination,
 'message',f.message,'starts_on',f.starts_on,'ends_on',f.ends_on,'stopped',f.stopped,'version',f.version) ORDER BY f.starts_on DESC,f.updated_at DESC),'[]'::jsonb)
 FROM public.pontal_home_features f WHERE p_manage OR (NOT f.stopped AND today BETWEEN f.starts_on AND f.ends_on)));
END $$;
CREATE OR REPLACE FUNCTION public.pontal_feature_save(p_id uuid,p_version integer,p_data jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous public.pontal_home_features; dst text:=p_data->>'destination'; begin_on date:=(p_data->>'starts_on')::date; end_on date:=(p_data->>'ends_on')::date;
BEGIN
 IF NOT public.pontal_feature_manager() THEN RAISE EXCEPTION 'Sem autorização para alterar destaques.'; END IF;
 PERFORM pg_advisory_xact_lock(437991,42);
 SELECT * INTO previous FROM public.pontal_home_features WHERE id=p_id FOR UPDATE;
 IF coalesce(previous.version,0) IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'O destaque mudou. Reabra a lista para editar.'; END IF;
 IF p_data->>'action'='stop' THEN
  IF previous.id IS NULL THEN RAISE EXCEPTION 'Destaque indisponível.'; END IF;
  UPDATE public.pontal_home_features SET stopped=true,version=version+1,updated_by=auth.uid(),updated_at=now() WHERE id=p_id; RETURN;
 END IF;
 IF EXISTS(SELECT FROM public.pontal_home_features f WHERE f.id<>p_id AND NOT f.stopped AND f.destination=dst AND f.starts_on<=end_on AND f.ends_on>=begin_on)
 THEN RAISE EXCEPTION 'Já existe destaque desta funcionalidade nesse período.'; END IF;
 INSERT INTO public.pontal_home_features(id,destination,message,starts_on,ends_on,created_by,updated_by)
 VALUES(p_id,dst,btrim(coalesce(p_data->>'message','')),begin_on,end_on,auth.uid(),auth.uid())
 ON CONFLICT(id) DO UPDATE SET destination=excluded.destination,message=excluded.message,starts_on=excluded.starts_on,ends_on=excluded.ends_on,
 stopped=false,version=pontal_home_features.version+1,updated_by=auth.uid(),updated_at=now();
END $$;
REVOKE ALL ON FUNCTION public.pontal_feature_manager(),public.pontal_features(boolean),public.pontal_feature_save(uuid,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_feature_manager(),public.pontal_features(boolean),public.pontal_feature_save(uuid,integer,jsonb) TO authenticated;
