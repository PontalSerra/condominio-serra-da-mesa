BEGIN;
CREATE SCHEMA IF NOT EXISTS pontal_alertas;
REVOKE ALL ON SCHEMA pontal_alertas FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS pontal_alertas.items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 author uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 120),
 body text NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 2000),
 mode text NOT NULL CHECK (mode IN ('once','monthly','last','penultimate','popup')),
 starts_on date NOT NULL,
 recipients uuid[] NOT NULL CHECK (cardinality(recipients)>0),
 whatsapp boolean NOT NULL DEFAULT false,
 enabled boolean NOT NULL DEFAULT true,
 preset text,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (author,preset)
);
CREATE TABLE IF NOT EXISTS pontal_alertas.seen (
 account uuid REFERENCES auth.users(id) ON DELETE CASCADE,
 item uuid REFERENCES pontal_alertas.items ON DELETE CASCADE,
 occurrence date,
 PRIMARY KEY (account,item,occurrence)
);
ALTER TABLE pontal_alertas.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_alertas.seen ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS improvement_own_admin ON public.improvement_notes;
CREATE POLICY improvement_own_admin ON public.improvement_notes FOR ALL TO authenticated
 USING (user_id=(SELECT auth.uid()) AND (SELECT public.pontal_minha_conta_tecnica()))
 WITH CHECK (user_id=(SELECT auth.uid()) AND (SELECT public.pontal_minha_conta_tecnica()));

CREATE OR REPLACE FUNCTION pontal_alertas.today() RETURNS date
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date;
$$;
CREATE OR REPLACE FUNCTION pontal_alertas.accounts() RETURNS TABLE(id uuid,label text)
LANGUAGE sql STABLE SET search_path='' AS $$
 WITH ids AS (
  SELECT login_user_id FROM public.owners WHERE active
  UNION SELECT m.user_id FROM public.owner_members m JOIN public.owners o ON o.id=m.owner_id WHERE o.active
  UNION SELECT user_id FROM public.app_admins
  UNION SELECT user_id FROM pontal_ronda.caretaker_accounts WHERE revoked_at IS NULL
 )
 SELECT u.id, coalesce(nullif(trim(p.full_name),''),u.email,u.id::text)
 FROM ids JOIN auth.users u ON u.id=ids.login_user_id
 LEFT JOIN public.pontal_personal_profiles p ON p.user_id=u.id;
$$;

CREATE OR REPLACE FUNCTION pontal_alertas.occurrence(p_mode text,p_start date,p_today date) RETURNS date
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN p_mode IN ('once','popup') THEN CASE WHEN p_start<=p_today THEN p_start END
 ELSE (
  SELECT max(d) FROM (
   SELECT CASE p_mode
    WHEN 'last' THEN (m+interval '1 month')::date-1
    WHEN 'penultimate' THEN (m+interval '1 month')::date-2
    WHEN 'monthly' THEN least(m+(extract(day FROM p_start)::int-1),(m+interval '1 month')::date-1)
   END AS d
   FROM (VALUES(date_trunc('month',p_today::timestamp)::date),
               ((date_trunc('month',p_today::timestamp)-interval '1 month')::date)) AS months(m)
  ) dates WHERE d BETWEEN p_start AND p_today
 ) END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_alertas_painel() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.pontal_minha_conta_tecnica() THEN RAISE EXCEPTION 'Acesso exclusivo do perfil técnico'; END IF;
 RETURN jsonb_build_object(
  'accounts',coalesce((SELECT jsonb_agg(a ORDER BY label,id) FROM pontal_alertas.accounts() a),'[]'::jsonb),
  'items',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'title',title,'mode',mode,'enabled',enabled,
    'whatsapp',whatsapp,'shared',cardinality(recipients)>1,'starts_on',starts_on) ORDER BY created_at DESC)
    FROM pontal_alertas.items WHERE author=auth.uid() AND mode<>'popup'),'[]'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_alertas_criar(
 p_id uuid,p_title text,p_body text,p_mode text,p_date date,p_audience text,p_account uuid DEFAULT NULL,p_whatsapp boolean DEFAULT false
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 target_ids uuid[];
 syndic uuid;
BEGIN
 IF NOT public.pontal_minha_conta_tecnica() THEN RAISE EXCEPTION 'Acesso exclusivo do perfil técnico'; END IF;
 IF p_mode='popup' THEN
  IF p_audience='all' THEN
   SELECT array_agg(id) INTO target_ids FROM pontal_alertas.accounts();
  ELSIF p_audience='account' THEN
   SELECT array_agg(id) INTO target_ids FROM pontal_alertas.accounts() WHERE id=p_account;
  END IF;
  p_date:=pontal_alertas.today();
 ELSE
  IF p_date IS NULL OR p_date<pontal_alertas.today() THEN RAISE EXCEPTION 'Escolha hoje ou uma data futura'; END IF;
  IF p_audience='self' THEN
   target_ids:=ARRAY[auth.uid()];
  ELSIF p_audience='shared' THEN
   SELECT t.syndic_account_id INTO syndic FROM public.pontal_management_terms t
   WHERE kind IN ('syndic','legacy') AND starts_on<=pontal_alertas.today() AND ends_on>pontal_alertas.today()
    AND syndic_account_id IS NOT NULL ORDER BY starts_on DESC,id LIMIT 1;
   IF syndic IS NULL OR syndic=auth.uid() THEN RAISE EXCEPTION 'A conta do síndico precisa estar vinculada ao mandato vigente'; END IF;
   target_ids:=ARRAY[auth.uid(),syndic];
  END IF;
 END IF;
 IF target_ids IS NULL THEN RAISE EXCEPTION 'Selecione um destinatário cadastrado'; END IF;
 INSERT INTO pontal_alertas.items(id,author,title,body,mode,starts_on,recipients,whatsapp)
 VALUES(p_id,auth.uid(),trim(p_title),trim(p_body),p_mode,p_date,target_ids,p_mode<>'popup' AND p_whatsapp)
 ON CONFLICT (id) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_alertas_ativar(p_id uuid,p_enabled boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.pontal_minha_conta_tecnica() THEN RAISE EXCEPTION 'Acesso exclusivo do perfil técnico'; END IF;
 UPDATE pontal_alertas.items SET enabled=p_enabled
 WHERE id=p_id AND author=auth.uid() AND mode<>'popup';
END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_alertas_receber(p_ack uuid DEFAULT NULL,p_occurrence date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF p_ack IS NOT NULL THEN
  INSERT INTO pontal_alertas.seen(account,item,occurrence)
  SELECT auth.uid(),id,p_occurrence FROM pontal_alertas.items
  WHERE id=p_ack AND auth.uid()=ANY(recipients)
    AND pontal_alertas.occurrence(mode,starts_on,p_occurrence)=p_occurrence
    AND p_occurrence<=pontal_alertas.today()
  ON CONFLICT DO NOTHING;
 END IF;
 SELECT coalesce(jsonb_agg(q),'[]'::jsonb) INTO result FROM (
  SELECT i.id,i.title,i.body,i.mode,pontal_alertas.occurrence(i.mode,i.starts_on,pontal_alertas.today()) AS occurrence
  FROM pontal_alertas.items i
  WHERE i.enabled AND auth.uid()=ANY(i.recipients)
 ) q WHERE q.occurrence IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM pontal_alertas.seen s WHERE s.account=auth.uid() AND s.item=q.id AND s.occurrence=q.occurrence
 );
 RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.pontal_alertas_painel(),public.pontal_alertas_criar(uuid,text,text,text,date,text,uuid,boolean),
 public.pontal_alertas_ativar(uuid,boolean),public.pontal_alertas_receber(uuid,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_alertas_painel(),public.pontal_alertas_criar(uuid,text,text,text,date,text,uuid,boolean),
 public.pontal_alertas_ativar(uuid,boolean),public.pontal_alertas_receber(uuid,date) TO authenticated;

INSERT INTO pontal_alertas.items(author,title,body,mode,starts_on,recipients,preset,whatsapp)
SELECT t.user_id,x.title,x.body,x.mode,
 CASE WHEN x.mode='monthly' THEN greatest(
  (date_trunc('month',pontal_alertas.today()::timestamp)::date+17),
  CASE WHEN extract(day FROM pontal_alertas.today())>18
    THEN (date_trunc('month',pontal_alertas.today()::timestamp)+interval '1 month')::date+17
    ELSE pontal_alertas.today() END)
 ELSE pontal_alertas.today() END,
 ARRAY[t.user_id],x.preset,true
FROM public.pontal_technical_admins t CROSS JOIN (VALUES
 ('prepare','Preparar a leitura de amanhã','Separe o necessário para ler os medidores gerais e de todas as unidades, de água e energia.','penultimate'),
 ('read','Fazer as leituras do condomínio','Registre a água e a energia dos medidores gerais e de todas as unidades.','last'),
 ('billing','Revisar pagamentos em aberto','Consulte os pagamentos em aberto e encaminhe um aviso de cobrança aos responsáveis.','monthly')
) x(preset,title,body,mode)
ON CONFLICT (author,preset) DO NOTHING;
-- O canal WhatsApp é pessoal para o criador, inclusive nos lembretes compartilhados no app.
CREATE TABLE IF NOT EXISTS pontal_alertas.whatsapp_delivery(
 item uuid REFERENCES pontal_alertas.items ON DELETE CASCADE, occurrence date NOT NULL,
 state text NOT NULL CHECK(state IN ('claimed','accepted','retry','uncertain','rejected')),
 attempted_at timestamptz NOT NULL DEFAULT now(), provider_id text, PRIMARY KEY(item,occurrence)
);
ALTER TABLE pontal_alertas.whatsapp_delivery ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.pontal_alertas_whatsapp_claim() RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH due AS (
  SELECT i.id,i.title,p.phone,pontal_alertas.today() AS day
  FROM pontal_alertas.items i JOIN public.pontal_technical_admins t ON t.user_id=i.author
  JOIN public.pontal_personal_profiles p ON p.user_id=i.author
  LEFT JOIN pontal_alertas.whatsapp_delivery w ON w.item=i.id AND w.occurrence=pontal_alertas.today()
  WHERE i.enabled AND i.whatsapp AND i.mode<>'popup' AND
   (w.item IS NULL OR (w.state='retry' AND w.attempted_at<=now()-interval '15 minutes'))
   AND (now() AT TIME ZONE 'America/Sao_Paulo')::time>=time '08:00'
   AND pontal_alertas.occurrence(i.mode,i.starts_on,pontal_alertas.today())=pontal_alertas.today()
  ORDER BY i.created_at,i.id LIMIT 10 FOR UPDATE OF i SKIP LOCKED
 ), claimed AS (
  INSERT INTO pontal_alertas.whatsapp_delivery AS w(item,occurrence,state)
  SELECT id,day,'claimed' FROM due ON CONFLICT(item,occurrence) DO UPDATE
  SET state='claimed',attempted_at=now() WHERE w.state='retry' AND w.attempted_at<=now()-interval '15 minutes'
  RETURNING item,occurrence
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',item,'day',occurrence,'title',title,'phone',phone)),'[]'::jsonb)
 FROM claimed JOIN due ON due.id=claimed.item;
$$;
CREATE OR REPLACE FUNCTION public.pontal_alertas_whatsapp_finish(p_id uuid,p_date date,p_state text,p_provider text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 UPDATE pontal_alertas.whatsapp_delivery SET state=p_state,provider_id=p_provider
 WHERE item=p_id AND occurrence=p_date AND state='claimed' AND p_state IN ('accepted','retry','uncertain','rejected');
$$;
REVOKE ALL ON FUNCTION public.pontal_alertas_whatsapp_claim(),public.pontal_alertas_whatsapp_finish(uuid,date,text,text)
 FROM PUBLIC,anon,authenticated;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
 GRANT EXECUTE ON FUNCTION public.pontal_alertas_whatsapp_claim(),public.pontal_alertas_whatsapp_finish(uuid,date,text,text) TO service_role;
END IF; END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
