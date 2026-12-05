BEGIN;

CREATE TABLE IF NOT EXISTS pontal_private.app_usage_window (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 started_at timestamptz NOT NULL,
 ends_at timestamptz NOT NULL,
 purge_at timestamptz NOT NULL,
 CHECK (ends_at >= started_at AND ends_at <= started_at + interval '30 days'),
 CHECK (purge_at >= ends_at AND purge_at <= ends_at + interval '7 days')
);

CREATE TABLE IF NOT EXISTS pontal_private.app_usage_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 visit_id uuid,
 event text NOT NULL CHECK(event IN (
  'visit','login','logout','registration','invoice','pix','document',
  'inicio','carteirinha','faturas','consumo','explicacao','pagamentos','solar',
  'avisos','estatuto','gestao','projetos','vida')),
 period text CHECK(period IS NULL OR (event='invoice' AND period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')),
 recorded_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX IF NOT EXISTS app_usage_events_account_time
 ON pontal_private.app_usage_events(user_id,recorded_at DESC,id);
CREATE UNIQUE INDEX IF NOT EXISTS app_usage_events_once_per_visit
 ON pontal_private.app_usage_events(user_id,visit_id,event) WHERE event IN ('visit','logout');
CREATE UNIQUE INDEX IF NOT EXISTS app_usage_events_one_registration
 ON pontal_private.app_usage_events(user_id) WHERE event='registration';

ALTER TABLE pontal_private.app_usage_window ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_private.app_usage_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_private.app_usage_window,pontal_private.app_usage_events FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_app_usage_active() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND pontal_ronda.navigation_resident(auth.uid()) AND EXISTS(
  SELECT 1 FROM pontal_private.app_usage_window
  WHERE statement_timestamp()>=started_at AND statement_timestamp()<ends_at
 );
$$;

CREATE OR REPLACE FUNCTION public.pontal_record_app_usage(
 p_visit uuid,p_event text,p_period text DEFAULT NULL
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE account uuid:=auth.uid();
BEGIN
 IF p_visit IS NULL OR p_event IS NULL OR p_event NOT IN (
  'login','logout','invoice','pix','document',
  'inicio','carteirinha','faturas','consumo','explicacao','pagamentos','solar',
  'avisos','estatuto','gestao','projetos','vida'
 ) OR (p_period IS NOT NULL AND (p_event<>'invoice' OR p_period !~ '^[0-9]{4}-(0[1-9]|1[0-2])$')) THEN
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
  INSERT INTO pontal_private.app_usage_events(user_id,visit_id,event)
  VALUES(account,p_visit,'visit') ON CONFLICT DO NOTHING;
 END IF;

 INSERT INTO pontal_private.app_usage_events(user_id,visit_id,event,period)
 VALUES(account,p_visit,p_event,p_period) ON CONFLICT DO NOTHING;
 RETURN true;
END $$;

-- A conclusão ocorre quando a conta vinculada tem os dados pessoais, o documento e a resposta sobre o rancho.
CREATE OR REPLACE FUNCTION pontal_private.collect_app_registration() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM 1 FROM pontal_private.app_usage_window
 WHERE statement_timestamp()>=started_at AND statement_timestamp()<ends_at FOR SHARE;
 IF NOT FOUND OR NOT pontal_ronda.navigation_resident(NEW.user_id) THEN RETURN NEW; END IF;

 IF EXISTS(SELECT 1 FROM public.pontal_personal_profiles
     WHERE user_id=NEW.user_id AND photo_path IS NOT NULL AND birth_date IS NOT NULL AND address IS NOT NULL)
  AND EXISTS(SELECT 1 FROM pontal_private.identity_documents WHERE user_id=NEW.user_id)
  AND EXISTS(SELECT 1 FROM pontal_private.ranch_names WHERE user_id=NEW.user_id) THEN
  INSERT INTO pontal_private.app_usage_events(user_id,event)
  VALUES(NEW.user_id,'registration') ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS pontal_app_usage_registration ON pontal_private.ranch_names;
CREATE TRIGGER pontal_app_usage_registration AFTER INSERT ON pontal_private.ranch_names
 FOR EACH ROW EXECUTE FUNCTION pontal_private.collect_app_registration();
DROP TRIGGER IF EXISTS pontal_app_usage_registration ON pontal_private.identity_documents;
CREATE TRIGGER pontal_app_usage_registration AFTER INSERT ON pontal_private.identity_documents
 FOR EACH ROW EXECUTE FUNCTION pontal_private.collect_app_registration();

-- Nomes e convites são consultados no cadastro existente. O registro de uso só grava a conta e o evento.
CREATE OR REPLACE FUNCTION public.pontal_app_usage_report(
 p_user uuid DEFAULT NULL,p_offset integer DEFAULT 0
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
 settings pontal_private.app_usage_window%ROWTYPE;
 rows jsonb;
 registrations jsonb;
 email_status jsonb;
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

 SELECT coalesce(jsonb_agg(to_jsonb(account) ORDER BY account.name,account.user_id),'[]') INTO rows
 FROM (
  SELECT e.user_id,coalesce(p.full_name,'Conta vinculada') AS name,
   count(*) FILTER(WHERE e.event='visit') AS visits,
   count(*) FILTER(WHERE e.event='login') AS logins,
   count(*) FILTER(WHERE e.event='logout') AS logouts,
   max(e.recorded_at) AS last_activity
  FROM pontal_private.app_usage_events e
  LEFT JOIN public.pontal_personal_profiles p USING(user_id)
  WHERE e.recorded_at>=settings.started_at AND e.event<>'registration'
  GROUP BY e.user_id,p.full_name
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
END $$;

CREATE OR REPLACE FUNCTION public.pontal_stop_app_usage() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 UPDATE pontal_private.app_usage_window
 SET ends_at=statement_timestamp(),purge_at=least(purge_at,statement_timestamp()+interval '7 days')
 WHERE started_at<=statement_timestamp() AND statement_timestamp()<ends_at;
END $$;

REVOKE ALL ON FUNCTION pontal_private.collect_app_registration() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.pontal_app_usage_active(),public.pontal_record_app_usage(uuid,text,text),
 public.pontal_app_usage_report(uuid,integer),public.pontal_stop_app_usage() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pontal_app_usage_active(),public.pontal_record_app_usage(uuid,text,text),
 public.pontal_app_usage_report(uuid,integer),public.pontal_stop_app_usage() TO authenticated;

COMMIT;
