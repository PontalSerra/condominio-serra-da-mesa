-- 152. Sinal de abertura em modo instalado. Sem identificador do aparelho.
ALTER TABLE pontal_private.app_usage_events ADD COLUMN IF NOT EXISTS mobile_app boolean;

CREATE OR REPLACE FUNCTION public.pontal_record_app_usage(p_visit uuid, p_event text, p_period text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 account uuid:=auth.uid();
 mobile boolean:=left(p_event,4)='app:';
BEGIN
 -- Clientes anteriores continuam enviando o evento sem o prefixo.
 IF mobile THEN p_event:=substr(p_event,5); END IF;
 IF p_visit IS NULL OR p_event IS NULL OR (NOT (mobile AND p_event='visit') AND p_event NOT IN (
  'login','logout','invoice','pix','document',
  'inicio','carteirinha','faturas','consumo','explicacao','pagamentos','solar',
  'avisos','estatuto','gestao','projetos','vida'
 )) OR (p_period IS NOT NULL AND (p_event<>'invoice' OR p_period !~ '^[0-9]{4}-(0[1-9]|1[0-2])$')) THEN
  RETURN false;
 END IF;

 IF account IS NULL OR NOT pontal_ronda.navigation_resident(account) THEN RETURN false; END IF;
 PERFORM 1 FROM pontal_private.app_usage_window
 WHERE statement_timestamp()>=started_at AND statement_timestamp()<ends_at FOR SHARE;
 IF NOT FOUND THEN RETURN false; END IF;

 IF p_event='logout' THEN
  IF NOT EXISTS(SELECT 1 FROM pontal_private.app_usage_events
   WHERE user_id=account AND visit_id=p_visit AND event='visit') THEN RETURN false; END IF;
 ELSE
  INSERT INTO pontal_private.app_usage_events AS v(user_id,visit_id,event,mobile_app)
  VALUES(account,p_visit,'visit',mobile)
  ON CONFLICT (user_id,visit_id,event) WHERE event IN ('visit','logout')
  DO UPDATE SET mobile_app=true WHERE excluded.mobile_app AND v.mobile_app IS NOT TRUE;
  IF p_event='visit' THEN RETURN true; END IF;
 END IF;

 INSERT INTO pontal_private.app_usage_events(user_id,visit_id,event,period)
 VALUES(account,p_visit,p_event,p_period) ON CONFLICT DO NOTHING;
 RETURN true;
END $function$;

CREATE OR REPLACE FUNCTION public.pontal_app_usage_report(p_user uuid DEFAULT NULL::uuid, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 settings pontal_private.app_usage_window%ROWTYPE;
 rows jsonb;
 registrations jsonb;
 email_status jsonb;
 technical boolean:=public.pontal_minha_conta_tecnica() IS TRUE;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 SELECT * INTO settings FROM pontal_private.app_usage_window
 WHERE statement_timestamp()<purge_at;

 IF p_user IS NOT NULL THEN
  IF settings.started_at IS NULL THEN RETURN jsonb_build_object('events','[]'::jsonb); END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(history) ORDER BY history.recorded_at DESC,history.id DESC),'[]') INTO rows
  FROM (SELECT event,period,recorded_at,id FROM pontal_private.app_usage_events
   WHERE user_id=p_user AND recorded_at>=settings.started_at AND event<>'registration'
   ORDER BY recorded_at DESC,id DESC OFFSET greatest(0,coalesce(p_offset,0)) LIMIT 51) history;
  RETURN jsonb_build_object('events',rows);
 END IF;

 WITH recorded AS (
  SELECT last_sent.kind,last_sent.sent_at
  FROM auth.users u
  CROSS JOIN LATERAL (VALUES
   ('confirmation',u.confirmation_sent_at),('recovery',u.recovery_sent_at),
   ('invite',u.invited_at),('email_change',u.email_change_sent_at)
  ) last_sent(kind,sent_at)
  WHERE last_sent.sent_at IS NOT NULL
 )
 SELECT jsonb_build_object(
  'last_send',(SELECT max(sent_at) FROM recorded),
  'last_confirmation',(SELECT max(sent_at) FROM recorded WHERE kind='confirmation'),
  'recent_count',(SELECT count(*) FROM recorded WHERE sent_at>statement_timestamp()-interval '1 hour'),
  'hour_after_last_send',(SELECT max(sent_at)+interval '1 hour' FROM recorded),
  'last_account_created',(SELECT max(created_at) FROM auth.users)
 ) INTO email_status;

 IF settings.started_at IS NULL THEN
  RETURN jsonb_build_object('active',false,'accounts','[]'::jsonb,'registrations','[]'::jsonb,'email',email_status);
 END IF;

 -- Uma única linha por conta. Só o painel técnico inclui os moradores sem visita.
 WITH participants AS (
  SELECT id AS user_id FROM auth.users WHERE technical AND pontal_ronda.navigation_resident(id)
  UNION
  SELECT user_id FROM pontal_private.app_usage_events
  WHERE recorded_at>=settings.started_at AND event<>'registration'
 )
 SELECT coalesce(jsonb_agg(to_jsonb(account) ORDER BY account.name,account.user_id),'[]') INTO rows
 FROM (
  SELECT u.user_id,coalesce(p.full_name,'Conta vinculada') AS name,
   count(*) FILTER(WHERE e.event='visit') AS visits,
   count(*) FILTER(WHERE e.event='login') AS logins,
   count(*) FILTER(WHERE e.event='logout') AS logouts,
   max(e.recorded_at) AS last_activity,
   CASE WHEN technical THEN coalesce(bool_or(e.mobile_app),false) END AS used_mobile_app
  FROM participants u
  LEFT JOIN public.pontal_personal_profiles p ON p.user_id=u.user_id
  LEFT JOIN pontal_private.app_usage_events e ON e.user_id=u.user_id
   AND e.recorded_at>=settings.started_at AND e.event<>'registration'
  GROUP BY u.user_id,p.full_name
 ) account;

 SELECT coalesce(jsonb_agg(to_jsonb(registration) ORDER BY registration.recorded_at DESC),'[]') INTO registrations
 FROM (
  SELECT coalesce(p.full_name,'Conta vinculada') AS name,e.recorded_at,
   CASE WHEN i.created_by<>e.user_id AND pontal_ronda.navigation_resident(i.created_by)
    THEN inviter.full_name END AS indicated_by,
   CASE WHEN o.login_user_id IS DISTINCT FROM e.user_id THEN o.name END AS linked_to
  FROM pontal_private.app_usage_events e
  LEFT JOIN public.pontal_personal_profiles p USING(user_id)
  LEFT JOIN LATERAL (
   SELECT owner_id,created_by FROM public.access_invites
   WHERE redeemed_by=e.user_id AND redeemed_at<=e.recorded_at
   ORDER BY redeemed_at DESC,id DESC LIMIT 1
  ) i ON true
  LEFT JOIN public.owners o ON o.id=i.owner_id
  LEFT JOIN public.pontal_personal_profiles inviter ON inviter.user_id=i.created_by
  WHERE e.event='registration' AND e.recorded_at>=settings.started_at
  ORDER BY e.recorded_at DESC,e.id DESC LIMIT 100
 ) registration;

 RETURN jsonb_build_object('active',statement_timestamp()>=settings.started_at AND statement_timestamp()<settings.ends_at,
  'started_at',settings.started_at,'ends_at',settings.ends_at,'purge_at',settings.purge_at,
  'accounts',rows,'registrations',registrations,'email',email_status);
END $function$;

REVOKE ALL ON FUNCTION public.pontal_record_app_usage(uuid,text,text),
 public.pontal_app_usage_report(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_record_app_usage(uuid,text,text),
 public.pontal_app_usage_report(uuid,integer) TO authenticated;
