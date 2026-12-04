BEGIN;

CREATE TABLE IF NOT EXISTS public.pontal_official_elections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office text NOT NULL CHECK (office IN ('syndic', 'council')),
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  short_reason text,
  applications_end timestamptz NOT NULL,
  candidates text[] NOT NULL DEFAULT '{}',
  incumbent text,
  minimum_present integer NOT NULL CHECK (minimum_present > 0),
  applications_opened_at timestamptz,
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'open', 'closed')),
  vote_ends_at timestamptz,
  totals integer[] NOT NULL DEFAULT '{}',
  blank integer NOT NULL DEFAULT 0,
  ballots integer NOT NULL DEFAULT 0,
  credentials_count integer,
  issuance_digest text,
  result jsonb,
  CHECK (ends_on >= starts_on AND ends_on < (starts_on + interval '2 years')::date),
  CHECK (ends_on + 1 = (starts_on + interval '2 years')::date OR coalesce(length(btrim(short_reason)),0) >= 10)
);

-- A urna tem credenciais ao portador, sem identificação de votante nem cédulas individuais.
CREATE TABLE IF NOT EXISTS public.pontal_official_election_credentials (
  election_id uuid NOT NULL REFERENCES public.pontal_official_elections(id),
  digest text NOT NULL CHECK (digest ~ '^[0-9a-f]{64}$'),
  PRIMARY KEY (election_id, digest)
);
CREATE TABLE IF NOT EXISTS public.pontal_official_election_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES public.pontal_official_elections(id),
  owner_id uuid NOT NULL REFERENCES public.owners(id),
  name text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
  review_note text,
  UNIQUE (election_id, owner_id)
);
ALTER TABLE public.pontal_official_elections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_official_election_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_official_election_applications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_official_elections, public.pontal_official_election_credentials,
 public.pontal_official_election_applications FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.pontal_official_election_rules_ready()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
 SELECT EXISTS (
   SELECT 1 FROM public.pontal_deliberations d WHERE d.kind='statute'
    AND d.closed_at IS NOT NULL AND d.result->>'status'='approved'
    AND d.effective_on <= (now() AT TIME ZONE 'America/Sao_Paulo')::date
 );
$$;

CREATE OR REPLACE FUNCTION public.pontal_official_elections_read()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
 WITH viewer AS (
   SELECT public.pontal_election_pilot_access() AS manager,
    EXISTS (SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id)) AS resident
 )
 SELECT jsonb_build_object(
   'manager', v.manager,
   'rules_ready', v.manager AND public.pontal_official_election_rules_ready(),
   'elections', coalesce((SELECT jsonb_agg(
     (to_jsonb(e)-'totals'-'blank'-'ballots'-'issuance_digest')||jsonb_build_object(
      'applications',coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'status',a.status,'review_note',a.review_note))
       FROM public.pontal_official_election_applications a WHERE a.election_id=e.id
        AND (v.manager OR EXISTS(SELECT 1 FROM public.owners o WHERE o.id=a.owner_id AND o.login_user_id=auth.uid()))),'[]'::jsonb)
      ) ORDER BY e.applications_end DESC
   ) FROM public.pontal_official_elections e WHERE v.manager OR (v.resident AND
     (e.state='closed' OR (e.state='draft' AND e.applications_opened_at IS NOT NULL)))), '[]'::jsonb)
 ) FROM viewer v;
$$;

CREATE OR REPLACE FUNCTION public.pontal_official_election_apply(p_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE election public.pontal_official_elections; applicant public.owners; application uuid;
BEGIN
 SELECT * INTO election FROM public.pontal_official_elections WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR election.state<>'draft' OR election.applications_opened_at IS NULL
  OR election.applications_end<=clock_timestamp() OR NOT public.pontal_official_election_rules_ready()
 THEN RAISE EXCEPTION 'Inscrições indisponíveis.'; END IF;
 SELECT * INTO applicant FROM public.owners WHERE active AND login_user_id=auth.uid();
 IF NOT FOUND THEN RAISE EXCEPTION 'Use sua conta de titular para enviar a candidatura.' USING ERRCODE='42501'; END IF;
 INSERT INTO public.pontal_official_election_applications(election_id,owner_id,name)
  VALUES(p_id,applicant.id,applicant.name)
  ON CONFLICT (election_id,owner_id) DO NOTHING RETURNING id INTO application;
 IF application IS NULL THEN RAISE EXCEPTION 'Candidatura já enviada.'; END IF;
 RETURN application;
END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_official_election_manage(p_action text, p_id uuid, p_data jsonb DEFAULT '{}'::jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  election public.pontal_official_elections;
  names text[];
  vacancy_count integer;
  is_sole_reelection boolean;
  present integer;
  selected text[];
  summary jsonb;
  codes text[];
  reason text;
  approved_minutes text;
  chair_minutes text;
  end_at timestamptz;
  application public.pontal_official_election_applications;
  ticket_checksum text;
BEGIN
  IF NOT public.pontal_election_pilot_access() THEN
    RAISE EXCEPTION 'Somente a gestão eleitoral pode executar esta ação.' USING ERRCODE='42501';
  END IF;

  IF p_id IS NOT NULL THEN
    SELECT * INTO election FROM public.pontal_official_elections WHERE id=p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Eleição indisponível.'; END IF;
  END IF;

  IF p_action='draft' THEN
   IF p_id IS NOT NULL AND election.state<>'draft' THEN RAISE EXCEPTION 'O período e as candidaturas já foram encerrados.'; END IF;
   IF (p_id IS NOT NULL AND (election.applications_opened_at IS NOT NULL OR election.applications_end<=clock_timestamp()))
     OR (p_data->>'applications_end')::timestamptz<=clock_timestamp()
   THEN RAISE EXCEPTION 'O prazo de inscrição deve estar aberto para alterar as candidaturas.'; END IF;
   SELECT coalesce(array_agg(btrim(name) ORDER BY n), '{}') INTO names
    FROM jsonb_array_elements_text(p_data->'candidates') WITH ORDINALITY AS t(name,n);
   IF cardinality(names)>100 OR EXISTS (SELECT 1 FROM unnest(names) x WHERE length(x) NOT BETWEEN 2 AND 120)
     OR cardinality(names)<>(SELECT count(DISTINCT lower(x)) FROM unnest(names) x)
     OR (cardinality(names)>0 AND p_data->>'current_payments' IS DISTINCT FROM 'yes')
   THEN RAISE EXCEPTION 'Confira os nomes e a situação dos pagamentos de todas as candidaturas.'; END IF;
   reason:=nullif(btrim(p_data->>'short_reason'),'');
   IF (p_data->>'ends_on')::date + 1 < ((p_data->>'starts_on')::date + interval '2 years')::date
    AND coalesce(length(reason),0)<10 THEN RAISE EXCEPTION 'Explique por que o mandato terá prazo menor.'; END IF;
   IF p_id IS NULL THEN
    INSERT INTO public.pontal_official_elections(office, starts_on, ends_on, short_reason, applications_end,
     candidates, minimum_present, incumbent)
    VALUES (p_data->>'office',(p_data->>'starts_on')::date,(p_data->>'ends_on')::date,reason,
     (p_data->>'applications_end')::timestamptz,names,(p_data->>'minimum_present')::integer,
     CASE WHEN p_data->>'office'='syndic' THEN (
       SELECT t.syndic FROM public.pontal_management_terms t WHERE t.kind IN ('syndic','legacy')
        AND t.starts_on <= (now() AT TIME ZONE 'America/Sao_Paulo')::date
        AND t.ends_on > (now() AT TIME ZONE 'America/Sao_Paulo')::date
       ORDER BY t.starts_on DESC LIMIT 1
     ) END)
    RETURNING id INTO p_id;
   ELSE
    UPDATE public.pontal_official_elections SET
     starts_on=(p_data->>'starts_on')::date, ends_on=(p_data->>'ends_on')::date, short_reason=reason,
     applications_end=(p_data->>'applications_end')::timestamptz, candidates=names,
     minimum_present=(p_data->>'minimum_present')::integer
    WHERE id=p_id;
   END IF;
   RETURN p_id;
  END IF;

  IF p_id IS NULL OR election.state='closed' THEN RAISE EXCEPTION 'Eleição indisponível para esta operação.'; END IF;
  IF NOT public.pontal_official_election_rules_ready() THEN RAISE EXCEPTION 'Aguarde a aprovação e a vigência do Estatuto.'; END IF;
  IF p_action='nominations' THEN
   IF election.state<>'draft' OR election.applications_opened_at IS NOT NULL OR election.applications_end<=clock_timestamp()
    OR p_data->>'assembly_confirmed' IS DISTINCT FROM 'yes'
   THEN RAISE EXCEPTION 'Confira o prazo e a publicação do aviso antes de abrir as inscrições.'; END IF;
   UPDATE public.pontal_official_elections SET applications_opened_at=clock_timestamp() WHERE id=p_id;
   RETURN p_id;
  END IF;
  IF p_action='review' THEN
   SELECT * INTO application FROM public.pontal_official_election_applications
    WHERE election_id=p_id AND id=(p_data->>'application')::uuid AND status='pending' FOR UPDATE;
   IF NOT FOUND OR election.state<>'draft' THEN RAISE EXCEPTION 'Candidatura indisponível para análise.'; END IF;
   IF p_data->>'decision'='accepted' AND p_data->>'current_payments'='yes' THEN
    UPDATE public.pontal_official_election_applications SET status='accepted' WHERE id=application.id;
    IF NOT EXISTS(SELECT 1 FROM unnest(election.candidates) n WHERE lower(btrim(n))=lower(btrim(application.name))) THEN
     UPDATE public.pontal_official_elections SET candidates=array_append(candidates,btrim(application.name)) WHERE id=p_id;
    END IF;
   ELSIF p_data->>'decision'='declined' AND coalesce(length(btrim(p_data->>'review_note')),0)>=5 THEN
    UPDATE public.pontal_official_election_applications SET status='declined',review_note=btrim(p_data->>'review_note') WHERE id=application.id;
   ELSE
    RAISE EXCEPTION 'Confirme a quitação para deferir ou registre o motivo para indeferir.';
   END IF;
   RETURN p_id;
  END IF;
  IF election.applications_end > clock_timestamp() THEN RAISE EXCEPTION 'Aguarde o encerramento das candidaturas.'; END IF;
  IF EXISTS (SELECT 1 FROM public.pontal_official_election_applications a WHERE a.election_id=p_id AND a.status='pending')
   THEN RAISE EXCEPTION 'Analise as candidaturas pendentes antes da votação ou aclamação.'; END IF;
  vacancy_count:=CASE WHEN election.office='syndic' THEN 1 ELSE 3 END;
  is_sole_reelection:=election.incumbent IS NOT NULL AND cardinality(election.candidates)=1
   AND lower(election.candidates[1])=lower(btrim(election.incumbent));
  approved_minutes:=nullif(btrim(p_data->>'rules_ref'),'');
  chair_minutes:=nullif(btrim(p_data->>'minutes_ref'),'');
  present:=(p_data->>'present')::integer;

  IF p_action='acclaim' THEN
   IF election.state<>'draft' OR NOT is_sole_reelection OR p_data->>'assembly_confirmed' IS DISTINCT FROM 'yes'
    OR approved_minutes IS NULL OR chair_minutes IS NULL OR present IS NULL OR present<election.minimum_present
   THEN RAISE EXCEPTION 'Confirme a candidatura única à reeleição, a previsão no regulamento e a aclamação em assembleia com quórum.'; END IF;
   UPDATE public.pontal_official_elections SET state='closed',result=jsonb_build_object(
     'method','acclamation','rules_ref',approved_minutes,'minutes_ref',chair_minutes,'present',present,
     'assembly_day',(now() AT TIME ZONE 'America/Sao_Paulo')::date,'winners',election.candidates
   ) WHERE id=p_id;
   RETURN p_id;
  END IF;

  IF p_action='open' THEN
   end_at:=(p_data->>'vote_ends_at')::timestamptz;
   SELECT coalesce(array_agg(value),'{}') INTO codes FROM jsonb_array_elements_text(p_data->'credentials');
   SELECT encode(sha256(convert_to(string_agg(x,',' ORDER BY x),'UTF8')),'hex')
    INTO ticket_checksum FROM unnest(codes) x;
   IF election.state='open' AND election.issuance_digest=ticket_checksum THEN RETURN p_id; END IF;
   IF election.state<>'draft' OR cardinality(election.candidates)<vacancy_count
    OR approved_minutes IS NULL OR p_data->>'assembly_confirmed' IS DISTINCT FROM 'yes' OR end_at IS NULL OR end_at<=clock_timestamp()
    OR present IS NULL OR present<election.minimum_present
    OR cardinality(codes)<>present OR cardinality(codes)>500
    OR EXISTS (SELECT 1 FROM unnest(codes) x WHERE x !~ '^[0-9a-f]{64}$')
    OR cardinality(codes)<>(SELECT count(DISTINCT x) FROM unnest(codes) x)
   THEN RAISE EXCEPTION 'Confira as candidaturas, a assembleia, o quórum e o prazo da urna.'; END IF;
   INSERT INTO public.pontal_official_election_credentials(election_id,digest)
    SELECT p_id, x FROM unnest(codes) x;
   UPDATE public.pontal_official_elections SET state='open',vote_ends_at=end_at,
    credentials_count=cardinality(codes),totals=array_fill(0,ARRAY[cardinality(candidates)]),
    issuance_digest=ticket_checksum,
    result=jsonb_build_object('rules_ref',approved_minutes,'present',present,'assembly_day',(now() AT TIME ZONE 'America/Sao_Paulo')::date)
    WHERE id=p_id;
   RETURN p_id;
  END IF;

  IF p_action='close' THEN
   IF election.state<>'open' OR election.vote_ends_at>clock_timestamp() OR chair_minutes IS NULL
   THEN RAISE EXCEPTION 'Aguarde o fim da votação e informe a referência da ata.'; END IF;
   WITH ranking AS (
    SELECT name, election.totals[n::integer] AS votes, n
     FROM unnest(election.candidates) WITH ORDINALITY AS t(name,n)
   ), ordered AS (
    SELECT *, row_number() OVER (ORDER BY votes DESC,n) AS rank_no FROM ranking
   )
   SELECT coalesce(jsonb_agg(jsonb_build_object('name',name,'votes',votes) ORDER BY rank_no),'[]'::jsonb),
    coalesce(array_agg(name ORDER BY rank_no) FILTER(WHERE rank_no<=vacancy_count),'{}')
   INTO summary,selected FROM ordered;
   -- Empate na última vaga ou vaga sem voto válido precisa ser resolvido pela assembleia.
   IF (summary->(vacancy_count-1)->>'votes')::integer=0
    OR summary->(vacancy_count-1)->>'votes'=summary->vacancy_count->>'votes'
   THEN selected:='{}'; END IF;
   UPDATE public.pontal_official_elections SET state='closed',
    result=result||jsonb_build_object('method','secret','minutes_ref',chair_minutes,
     'tally',summary,'winners',selected,'blank',election.blank,'ballots',election.ballots)
    WHERE id=p_id;
   DELETE FROM public.pontal_official_election_credentials WHERE election_id=p_id;
   RETURN p_id;
  END IF;

  RAISE EXCEPTION 'Ação eleitoral inválida.';
END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_official_election_ballot(p_id uuid, p_code text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
 SELECT coalesce((
   SELECT jsonb_build_object('office',e.office,'candidates',e.candidates)
   FROM public.pontal_official_elections e
   WHERE e.id=p_id AND e.state='open' AND e.vote_ends_at>now()
    AND EXISTS (SELECT 1 FROM public.pontal_official_election_credentials c WHERE c.election_id=e.id
      AND c.digest=encode(sha256(convert_to(lower(p_code),'UTF8')),'hex'))
 ), '{}'::jsonb);
$$;

CREATE OR REPLACE FUNCTION public.pontal_official_election_cast(p_id uuid, p_code text, p_choices integer[])
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE election public.pontal_official_elections; picked integer; choices integer[]:=coalesce(p_choices,'{}');
BEGIN
 SELECT * INTO election FROM public.pontal_official_elections WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR election.state<>'open' OR election.vote_ends_at<=clock_timestamp()
 THEN RAISE EXCEPTION 'Urna encerrada ou indisponível.'; END IF;
 IF coalesce(length(p_code),0)<>32 OR cardinality(choices)>(CASE WHEN election.office='syndic' THEN 1 ELSE 3 END)
  OR cardinality(choices)<>(SELECT count(DISTINCT n) FROM unnest(choices) n)
  OR EXISTS (SELECT 1 FROM unnest(choices) n WHERE n<1 OR n>cardinality(election.candidates))
 THEN RAISE EXCEPTION 'Confira o código e as opções escolhidas.'; END IF;

 DELETE FROM public.pontal_official_election_credentials WHERE election_id=p_id
  AND digest=encode(sha256(convert_to(lower(p_code),'UTF8')),'hex');
 IF NOT FOUND THEN RAISE EXCEPTION 'Código inválido ou já utilizado.'; END IF;
 FOREACH picked IN ARRAY choices LOOP
  election.totals[picked]:=election.totals[picked]+1;
 END LOOP;
 UPDATE public.pontal_official_elections SET totals=election.totals,
  ballots=ballots+1,blank=blank+CASE WHEN cardinality(choices)=0 THEN 1 ELSE 0 END
 WHERE id=p_id;
 RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.pontal_official_election_rules_ready(), public.pontal_official_elections_read(),
 public.pontal_official_election_manage(text,uuid,jsonb), public.pontal_official_election_apply(uuid), public.pontal_official_election_ballot(uuid,text),
 public.pontal_official_election_cast(uuid,text,integer[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pontal_official_elections_read(), public.pontal_official_election_manage(text,uuid,jsonb),
 public.pontal_official_election_apply(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pontal_official_election_ballot(uuid,text),
 public.pontal_official_election_cast(uuid,text,integer[]) TO anon, authenticated;
COMMIT;
