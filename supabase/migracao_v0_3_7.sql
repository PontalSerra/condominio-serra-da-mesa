BEGIN;

-- Os votos e as permissões de gestão são acessados somente pelas funções abaixo.
CREATE TABLE IF NOT EXISTS public.pontal_deliberations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind text NOT NULL CHECK (kind IN ('statute','project','poll')),
 title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
 body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 12000),
 document_hash text,
 notice text NOT NULL CHECK (char_length(trim(notice)) BETWEEN 1 AND 4000),
 ends_at timestamptz NOT NULL,
 minimum_present integer NOT NULL CHECK (minimum_present > 0),
 minimum_yes integer NOT NULL CHECK (minimum_yes > 0),
 created_by uuid NOT NULL,
 opened_at timestamptz NOT NULL DEFAULT now(),
 closed_at timestamptz,
 closed_by uuid,
 minutes_ref text,
 effective_on date,
 result jsonb,
 CHECK ((kind='statute')=(document_hash IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS public.pontal_electorate (
 deliberation_id uuid NOT NULL REFERENCES public.pontal_deliberations(id),
 owner_id uuid NOT NULL,
 owner_name text NOT NULL,
 voter_id uuid,
 PRIMARY KEY(deliberation_id,owner_id)
);

CREATE TABLE IF NOT EXISTS public.pontal_ballots (
 receipt uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 deliberation_id uuid NOT NULL,
 owner_id uuid NOT NULL,
 vote text NOT NULL CHECK (vote IN ('yes','no','abstain')),
 reason text CHECK (char_length(reason) <= 2000),
 evidence text CHECK (char_length(evidence) <= 500),
 recorded_by uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(deliberation_id,owner_id),
 FOREIGN KEY(deliberation_id,owner_id) REFERENCES public.pontal_electorate(deliberation_id,owner_id)
);

CREATE TABLE IF NOT EXISTS public.pontal_management_terms (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 starts_on date NOT NULL,
 ends_on date NOT NULL,
 syndic text NOT NULL CHECK (char_length(trim(syndic)) BETWEEN 1 AND 160),
 council text[] NOT NULL CHECK (cardinality(council)=3),
 council_accounts uuid[] NOT NULL CHECK (cardinality(council_accounts)=3),
 approval_required integer CHECK (approval_required BETWEEN 1 AND 3),
 minutes_ref text NOT NULL CHECK (char_length(trim(minutes_ref)) BETWEEN 1 AND 500),
 created_by uuid NOT NULL,
 CHECK (ends_on > starts_on AND ends_on <= (starts_on + interval '2 years')::date)
);

ALTER TABLE public.pontal_deliberations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_electorate ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_ballots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_management_terms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_deliberations, public.pontal_electorate, public.pontal_ballots, public.pontal_management_terms FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.pontal_cash_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 period_id text NOT NULL REFERENCES public.periods(id),
 opening numeric(14,2) NOT NULL,
 receipts numeric(14,2) NOT NULL CHECK(receipts>=0),
 paid numeric(14,2) NOT NULL CHECK(paid>=0),
 notes text NOT NULL CHECK(char_length(notes)<=1500),
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS pontal_cash_reports_month ON public.pontal_cash_reports(period_id,created_at DESC);
ALTER TABLE public.pontal_cash_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_cash_reports FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_publish_cash_report(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result uuid;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 INSERT INTO public.pontal_cash_reports(period_id,opening,receipts,paid,notes,created_by)
 VALUES(p_data->>'period_id',(p_data->>'opening')::numeric,(p_data->>'receipts')::numeric,
  (p_data->>'paid')::numeric,coalesce(trim(p_data->>'notes'),''),auth.uid()) RETURNING id INTO result;
 RETURN result;
END $$;

CREATE TABLE IF NOT EXISTS public.pontal_council_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 period_id text NOT NULL REFERENCES public.periods(id),
 term_id uuid NOT NULL REFERENCES public.pontal_management_terms(id),
 required integer NOT NULL CHECK(required BETWEEN 1 AND 3),
 source_hash text NOT NULL,
 worksheet jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 created_by uuid NOT NULL
);
CREATE TABLE IF NOT EXISTS public.pontal_council_decisions (
 review_id uuid NOT NULL REFERENCES public.pontal_council_reviews(id),
 user_id uuid NOT NULL,
 decision text NOT NULL CHECK(decision IN ('approve','return')),
 note text NOT NULL CHECK(char_length(note)<=1500),
 decided_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(review_id,user_id)
);
ALTER TABLE public.pontal_council_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_council_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_council_reviews,public.pontal_council_decisions FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_financial_source() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t text; value jsonb; result jsonb:='{}';
BEGIN
 FOREACH t IN ARRAY ARRAY['owners','lots','periods','meter_readings','invoices','payments','expenses','financial_links','fee_rules','solar_participants','allocation_rules'] LOOP
  EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(r)-''created_at''-''closed_at''-''issued_at''-''updated_at'' ORDER BY r.id),''[]''::jsonb) FROM public.%I r',t) INTO value;
  result:=jsonb_set(result,ARRAY[t],value);
 END LOOP;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pontal_financial_source() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_submit_council_review(p_period text,p_source jsonb,p_worksheet jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE term public.pontal_management_terms; result uuid; v_hash text;
 today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 IF NOT EXISTS(SELECT 1 FROM public.periods WHERE id=p_period AND status='draft') THEN
  RAISE EXCEPTION 'Selecione uma competência em rascunho'; END IF;
 IF p_source IS DISTINCT FROM public.pontal_financial_source() THEN
  RAISE EXCEPTION 'Os dados mudaram. Recarregue e confira'; END IF;
 SELECT * INTO term FROM public.pontal_management_terms WHERE starts_on<=today AND ends_on>today;
 IF NOT FOUND OR term.approval_required IS NULL OR
     (SELECT count(u) FROM unnest(term.council_accounts) AS x(u))<term.approval_required THEN
  RAISE EXCEPTION 'Cadastre o mandato vigente com contas dos conselheiros e mínimo de aprovações definido'; END IF;
 IF p_worksheet IS NULL OR jsonb_typeof(p_worksheet)<>'object' OR octet_length(p_worksheet::text)>500000 THEN
  RAISE EXCEPTION 'Planilha inválida'; END IF;
 v_hash:=encode(sha256(convert_to(public.pontal_financial_source()::text,'UTF8')),'hex');
 SELECT r.id INTO result FROM public.pontal_council_reviews r WHERE r.id=(SELECT v.id FROM public.pontal_council_reviews v WHERE v.period_id=p_period AND v.term_id=term.id
   ORDER BY v.created_at DESC LIMIT 1) AND r.source_hash=v_hash AND r.worksheet=p_worksheet
   AND NOT EXISTS(SELECT 1 FROM public.pontal_council_decisions d WHERE d.review_id=r.id AND d.decision='return');
 IF result IS NOT NULL THEN RETURN result; END IF;
 INSERT INTO public.pontal_council_reviews(period_id,term_id,required,source_hash,worksheet,created_by)
 VALUES(p_period,term.id,term.approval_required,v_hash,p_worksheet,auth.uid()) RETURNING id INTO result;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_council_review_decision(p_id uuid,p_decision text,p_note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE review public.pontal_council_reviews; today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 PERFORM pg_advisory_xact_lock(175471,31);
 SELECT * INTO review FROM public.pontal_council_reviews WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.pontal_management_terms t WHERE t.id=review.term_id
    AND t.starts_on<=today AND t.ends_on>today AND auth.uid()=ANY(t.council_accounts)) THEN
  RAISE EXCEPTION 'Conta fora do Conselho Fiscal vigente'; END IF;
 IF review.source_hash<>encode(sha256(convert_to(public.pontal_financial_source()::text,'UTF8')),'hex')
 OR NOT EXISTS(SELECT 1 FROM public.periods p WHERE p.id=review.period_id AND p.status='draft')
 OR EXISTS(SELECT 1 FROM public.pontal_council_reviews r WHERE r.period_id=review.period_id AND r.created_at>review.created_at)
 THEN RAISE EXCEPTION 'Planilha desatualizada'; END IF;
 IF p_decision='return' AND coalesce(trim(p_note),'')='' THEN RAISE EXCEPTION 'Informe o ajuste necessário'; END IF;
 INSERT INTO public.pontal_council_decisions(review_id,user_id,decision,note)
 VALUES(p_id,auth.uid(),p_decision,coalesce(trim(p_note),''));
END $$;

CREATE OR REPLACE FUNCTION public.pontal_council_review_list() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'period_id',r.period_id,'required',r.required,
  'created_at',r.created_at,'worksheet',r.worksheet,'can_review',coalesce(auth.uid()=ANY(t.council_accounts),false)
    AND t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date
    AND NOT EXISTS(SELECT 1 FROM public.pontal_council_decisions d WHERE d.review_id=r.id AND d.user_id=auth.uid()),
  'decisions',coalesce((SELECT jsonb_agg(jsonb_build_object('name',t.council[array_position(t.council_accounts,d.user_id)],
      'decision',d.decision,'note',d.note,'date',d.decided_at) ORDER BY d.decided_at)
    FROM public.pontal_council_decisions d WHERE d.review_id=r.id),'[]'::jsonb)) ORDER BY r.created_at DESC),'[]'::jsonb)
 FROM public.pontal_council_reviews r JOIN public.pontal_management_terms t ON t.id=r.term_id
 WHERE public.is_admin() OR (auth.uid()=ANY(t.council_accounts) AND
 t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date);
$$;

CREATE OR REPLACE FUNCTION public.pontal_require_council_approval() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE review public.pontal_council_reviews; today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF EXISTS(SELECT 1 FROM public.pontal_deliberations d WHERE d.kind='statute' AND d.result->>'status'='approved' AND d.effective_on<=today) THEN
  SELECT r.* INTO review FROM public.pontal_council_reviews r JOIN public.pontal_management_terms t ON t.id=r.term_id
   WHERE r.period_id=NEW.id AND t.starts_on<=today AND t.ends_on>today
   ORDER BY r.created_at DESC LIMIT 1;
  -- A função de fechamento insere as faturas antes de alterar o período. A origem
  -- original é verificada pelo RPC abaixo antes de chamar o fechamento existente.
  IF NOT FOUND OR (SELECT count(*) FROM public.pontal_council_decisions WHERE review_id=review.id AND decision='approve')<review.required
    OR EXISTS(SELECT 1 FROM public.pontal_council_decisions WHERE review_id=review.id AND decision='return') THEN
    RAISE EXCEPTION 'A planilha precisa da aprovação do Conselho Fiscal'; END IF;
  IF (
   SELECT encode(sha256(convert_to((src || jsonb_build_object('invoices',
    coalesce((SELECT jsonb_agg(i ORDER BY i->>'id') FROM jsonb_array_elements(src->'invoices') i
      WHERE i->>'period_id'<>NEW.id),'[]'::jsonb)))::text,'UTF8')),'hex')
   FROM (SELECT public.pontal_financial_source() AS src) snapshot
  ) IS DISTINCT FROM review.source_hash THEN RAISE EXCEPTION 'Envie a versão atual da planilha ao Conselho Fiscal'; END IF;
 END IF;
 RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS pontal_council_close ON public.periods;
CREATE TRIGGER pontal_council_close BEFORE UPDATE OF status ON public.periods
FOR EACH ROW WHEN (OLD.status='draft' AND NEW.status='closed') EXECUTE FUNCTION public.pontal_require_council_approval();

CREATE OR REPLACE FUNCTION public.pontal_close_reviewed_month(p_period text,p_invoices jsonb,p_summary jsonb,p_source jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb; today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 IF EXISTS(SELECT 1 FROM public.pontal_deliberations d WHERE d.kind='statute' AND d.result->>'status'='approved' AND d.effective_on<=today)
  AND (SELECT r.source_hash FROM public.pontal_council_reviews r JOIN public.pontal_management_terms t ON t.id=r.term_id
   WHERE r.period_id=p_period AND t.starts_on<=today AND t.ends_on>today ORDER BY r.created_at DESC LIMIT 1)
   IS DISTINCT FROM encode(sha256(convert_to(public.pontal_financial_source()::text,'UTF8')),'hex') THEN RAISE EXCEPTION 'Envie a versão atual da planilha ao Conselho Fiscal'; END IF;
 result:=public.pontal_close_month(p_period,p_invoices,p_summary,p_source);
 RETURN result;
END $$;

REVOKE ALL ON FUNCTION public.pontal_require_council_approval(),public.pontal_publish_cash_report(jsonb),
 public.pontal_submit_council_review(text,jsonb,jsonb),public.pontal_council_review_list(),
 public.pontal_council_review_decision(uuid,text,text),public.pontal_close_reviewed_month(text,jsonb,jsonb,jsonb)
 FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_publish_cash_report(jsonb),public.pontal_submit_council_review(text,jsonb,jsonb),
 public.pontal_council_review_list(),public.pontal_council_review_decision(uuid,text,text),
 public.pontal_close_reviewed_month(text,jsonb,jsonb,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_governance_read() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); admin boolean:=public.is_admin();
BEGIN
 IF uid IS NULL OR NOT (admin OR EXISTS(
  SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id)
 ) OR EXISTS(
  SELECT 1 FROM public.pontal_electorate e WHERE e.voter_id=uid
 )) THEN RETURN '{}'::jsonb; END IF;

 RETURN jsonb_build_object(
  'cash_reports',coalesce((SELECT jsonb_agg(to_jsonb(r)-'created_by' ORDER BY r.period_id DESC,r.created_at DESC)
   FROM (SELECT DISTINCT ON (period_id) * FROM public.pontal_cash_reports ORDER BY period_id,created_at DESC) r),'[]'::jsonb),
  'terms',coalesce((SELECT jsonb_agg(to_jsonb(t)-'council_accounts'-'created_by' ORDER BY t.starts_on DESC)
   FROM public.pontal_management_terms t),'[]'::jsonb),
  'deliberations',coalesce((
   SELECT jsonb_agg(to_jsonb(d)-'created_by'-'closed_by' || jsonb_build_object(
    'eligible',(SELECT count(*) FROM public.pontal_electorate e WHERE e.deliberation_id=d.id),
    'my_seats',coalesce((SELECT jsonb_agg(jsonb_build_object('owner_id',e.owner_id,'name',e.owner_name,
      'receipt',b.receipt,'vote',b.vote,'recorded_at',b.recorded_at))
      FROM public.pontal_electorate e LEFT JOIN public.pontal_ballots b USING(deliberation_id,owner_id)
      WHERE e.deliberation_id=d.id AND e.voter_id=uid),'[]'::jsonb),
    'statute_objections',CASE WHEN admin AND d.kind='statute' THEN coalesce((
       SELECT jsonb_agg(jsonb_build_object('name',e.owner_name,'reason',b.reason,'date',b.recorded_at))
       FROM public.pontal_electorate e JOIN public.pontal_ballots b USING(deliberation_id,owner_id)
       WHERE e.deliberation_id=d.id AND b.vote='no'
      ),'[]'::jsonb) ELSE '[]'::jsonb END,
    'assisted_seats',CASE WHEN admin AND d.closed_at IS NULL THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object('owner_id',e.owner_id,'name',e.owner_name) ORDER BY e.owner_name)
      FROM public.pontal_electorate e WHERE e.deliberation_id=d.id AND NOT EXISTS(
       SELECT 1 FROM public.pontal_ballots b WHERE b.deliberation_id=d.id AND b.owner_id=e.owner_id)
     ),'[]'::jsonb) ELSE '[]'::jsonb END
   ) ORDER BY d.opened_at DESC) FROM public.pontal_deliberations d
  ),'[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.pontal_open_deliberation(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry uuid; eligible integer; yes_needed integer; present_needed integer;
 kind_code text:=p_data->>'kind'; deadline timestamptz:=(p_data->>'ends_at')::timestamptz;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF deadline IS NULL OR deadline<=now() THEN RAISE EXCEPTION 'Informe um encerramento futuro'; END IF;
 PERFORM pg_advisory_xact_lock(175471,37);
 LOCK TABLE public.owners,public.lots,public.lot_access,public.financial_links IN SHARE MODE;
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
  yes_needed:=eligible;
  present_needed:=eligible;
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
 INSERT INTO public.pontal_electorate(deliberation_id,owner_id,owner_name,voter_id)
 SELECT entry,o.id,o.name,o.login_user_id FROM public.owners o WHERE o.active AND (
  EXISTS(SELECT 1 FROM public.lots l WHERE l.owner_id=o.id) OR
  EXISTS(SELECT 1 FROM public.lot_access l WHERE l.owner_id=o.id) OR
  EXISTS(SELECT 1 FROM public.financial_links f WHERE f.owner_id=o.id));
 RETURN entry;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_record_ballot(p_entry uuid,p_owner uuid,p_vote text,p_reason text,p_evidence text DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.pontal_deliberations; uid uuid:=auth.uid(); receipt_id uuid; designated uuid;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta'; END IF;
 SELECT * INTO d FROM public.pontal_deliberations WHERE id=p_entry FOR UPDATE;
 IF NOT FOUND OR d.closed_at IS NOT NULL OR d.ends_at<=clock_timestamp() THEN RAISE EXCEPTION 'Consulta encerrada ou indisponível'; END IF;
 SELECT voter_id INTO designated FROM public.pontal_electorate WHERE deliberation_id=p_entry AND owner_id=p_owner;
 IF NOT FOUND THEN RAISE EXCEPTION 'Titular fora da lista desta deliberação'; END IF;
 IF p_evidence IS NOT NULL THEN
  IF NOT public.is_admin() OR trim(p_evidence)='' THEN RAISE EXCEPTION 'Informe a referência ao registro alternativo'; END IF;
 ELSIF designated IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Conta sem direito a registrar esta manifestação';
 END IF;
 IF d.kind='statute' AND p_vote='abstain' THEN RAISE EXCEPTION 'Escolha aceitar ou não aceitar o Estatuto'; END IF;
 IF d.kind='statute' AND p_vote='no' AND coalesce(trim(p_reason),'')='' THEN
  RAISE EXCEPTION 'Escreva a justificativa para não aceitar o Estatuto'; END IF;
 INSERT INTO public.pontal_ballots(deliberation_id,owner_id,vote,reason,evidence,recorded_by)
 VALUES(p_entry,p_owner,p_vote,nullif(trim(p_reason),''),nullif(trim(p_evidence),''),uid)
 ON CONFLICT(deliberation_id,owner_id) DO NOTHING RETURNING receipt INTO receipt_id;
 IF receipt_id IS NULL THEN RAISE EXCEPTION 'Já existe manifestação deste titular'; END IF;
 RETURN receipt_id;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_close_deliberation(p_entry uuid,p_minutes text,p_effective date DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.pontal_deliberations; votes jsonb; yes_count integer; no_count integer;
 abstentions integer; eligible integer; decision text; present_count integer;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 SELECT * INTO d FROM public.pontal_deliberations WHERE id=p_entry FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Deliberação não localizada'; END IF;
 IF d.closed_at IS NOT NULL THEN RETURN d.result; END IF;
 SELECT count(*) FILTER(WHERE vote='yes'),count(*) FILTER(WHERE vote='no'),count(*) FILTER(WHERE vote='abstain')
 INTO yes_count,no_count,abstentions FROM public.pontal_ballots WHERE deliberation_id=p_entry;
 SELECT count(*) INTO eligible FROM public.pontal_electorate WHERE deliberation_id=p_entry;
 present_count:=yes_count+no_count+abstentions;
 IF d.ends_at>clock_timestamp() AND present_count<eligible THEN RAISE EXCEPTION 'Aguarde o prazo ou a manifestação de todos'; END IF;
 decision:=CASE
  WHEN d.kind='poll' THEN 'consulted'
  WHEN present_count<d.minimum_present THEN 'no_quorum'
  WHEN yes_count<d.minimum_yes OR yes_count<=no_count THEN 'rejected'
  ELSE 'approved' END;
 IF d.kind<>'poll' AND (coalesce(trim(p_minutes),'')='' OR char_length(p_minutes)>500) THEN
  RAISE EXCEPTION 'Informe a referência à ata'; END IF;
 IF d.kind='statute' AND decision='approved' AND p_effective IS NULL THEN RAISE EXCEPTION 'Informe a vigência registrada na ata'; END IF;
 votes:=jsonb_build_object('status',decision,'yes',yes_count,'no',no_count,'abstain',abstentions,
   'present',present_count,'eligible',eligible);
 UPDATE public.pontal_deliberations SET closed_at=now(),closed_by=auth.uid(),minutes_ref=nullif(trim(p_minutes),''),
  effective_on=CASE WHEN decision='approved' THEN p_effective END,result=votes WHERE id=p_entry;
 RETURN votes;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_record_term(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry uuid; starts date:=(p_data->>'starts_on')::date; ends date:=(p_data->>'ends_on')::date;
 names text[]:=ARRAY[trim(p_data->>'member_1'),trim(p_data->>'member_2'),trim(p_data->>'member_3')];
 accounts uuid[]:=ARRAY[nullif(p_data->>'account_1','')::uuid,nullif(p_data->>'account_2','')::uuid,nullif(p_data->>'account_3','')::uuid];
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF (SELECT count(DISTINCT lower(n)) FROM unnest(names) n WHERE char_length(n) BETWEEN 1 AND 160)<>3 THEN
  RAISE EXCEPTION 'Informe três conselheiros distintos'; END IF;
 IF (SELECT count(u)-count(DISTINCT u) FROM unnest(accounts) u)<>0 OR EXISTS(
  SELECT 1 FROM unnest(accounts) u WHERE u IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users a WHERE a.id=u)
 ) THEN RAISE EXCEPTION 'Confira as contas dos conselheiros'; END IF;
 PERFORM pg_advisory_xact_lock(175471,38);
 IF EXISTS(SELECT 1 FROM public.pontal_management_terms WHERE starts_on<ends AND ends_on>starts) THEN
  RAISE EXCEPTION 'Já existe mandato nesse intervalo'; END IF;
 INSERT INTO public.pontal_management_terms(starts_on,ends_on,syndic,council,council_accounts,approval_required,minutes_ref,created_by)
 VALUES(starts,ends,trim(p_data->>'syndic'),names,accounts,nullif(p_data->>'approval_required','')::integer,trim(p_data->>'minutes_ref'),auth.uid()) RETURNING id INTO entry;
 RETURN entry;
END $$;

-- A mesma conta administrativa consulta somente os seus vínculos na área individual.
CREATE OR REPLACE FUNCTION public.pontal_has_my_area() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id));
$$;
REVOKE ALL ON FUNCTION public.pontal_has_my_area() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_has_my_area() TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_my_area() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE ids uuid[];
BEGIN
 SELECT coalesce(array_agg(o.id),'{}') INTO ids FROM public.owners o WHERE o.active AND public.can_view_owner(o.id);
 IF cardinality(ids)=0 THEN RETURN '{}'::jsonb; END IF;
 RETURN jsonb_build_object(
  'owners',(SELECT coalesce(jsonb_agg(to_jsonb(o)),'[]') FROM public.owners o WHERE o.id=ANY(ids)),
  'lots',(SELECT coalesce(jsonb_agg(to_jsonb(l)),'[]') FROM public.lots l WHERE l.owner_id=ANY(ids)
    OR EXISTS(SELECT 1 FROM public.lot_access a WHERE a.lot_id=l.id AND a.owner_id=ANY(ids))
    OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=ANY(ids))),
  'lot_access',(SELECT coalesce(jsonb_agg(to_jsonb(a)),'[]') FROM public.lot_access a WHERE a.owner_id=ANY(ids)),
  'owner_members',(SELECT coalesce(jsonb_agg(to_jsonb(m)),'[]') FROM public.owner_members m WHERE m.owner_id=ANY(ids) AND m.user_id=auth.uid()),
  'financial_links',(SELECT coalesce(jsonb_agg(to_jsonb(f)),'[]') FROM public.financial_links f WHERE f.owner_id=ANY(ids)),
  'meter_readings',(SELECT coalesce(jsonb_agg(to_jsonb(m)),'[]') FROM public.meter_readings m WHERE m.owner_id=ANY(ids)),
  'invoices',(SELECT coalesce(jsonb_agg(to_jsonb(i)),'[]') FROM public.invoices i WHERE i.owner_id=ANY(ids)),
  'payments',(SELECT coalesce(jsonb_agg(to_jsonb(p)),'[]') FROM public.payments p WHERE p.owner_id=ANY(ids)),
  'announcements',(SELECT coalesce(jsonb_agg(to_jsonb(a)),'[]') FROM public.announcements a WHERE a.audience='all' OR EXISTS(SELECT 1 FROM unnest(ids) x WHERE x::text=ANY(a.target_owner_ids))),
  'payment_config',(SELECT coalesce(jsonb_agg(to_jsonb(p)),'[]') FROM public.payment_config p),
  'solar_participants',(SELECT coalesce(jsonb_agg(to_jsonb(s)),'[]') FROM public.solar_participants s WHERE s.owner_id=ANY(ids)),
  'solar_transactions',(SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') FROM public.solar_transactions t
    JOIN public.solar_participants s ON s.id=t.participant_id WHERE s.owner_id=ANY(ids)),
  'community_items',(SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]') FROM public.community_items c WHERE c.published),
  'month_explanations',(SELECT coalesce(jsonb_agg(to_jsonb(m)),'[]') FROM public.month_explanations m WHERE m.owner_id=ANY(ids))
 );
END $$;

REVOKE ALL ON FUNCTION public.pontal_my_area() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_area() TO authenticated;

REVOKE ALL ON FUNCTION public.pontal_governance_read(), public.pontal_open_deliberation(jsonb),
 public.pontal_record_ballot(uuid,uuid,text,text,text), public.pontal_close_deliberation(uuid,text,date),
 public.pontal_record_term(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_governance_read(), public.pontal_open_deliberation(jsonb),
 public.pontal_record_ballot(uuid,uuid,text,text,text), public.pontal_close_deliberation(uuid,text,date),
 public.pontal_record_term(jsonb) TO authenticated;

COMMIT;
