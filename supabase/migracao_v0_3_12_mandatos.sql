-- Mandatos independentes. O término interno é exclusivo (1º de janeiro seguinte).
BEGIN;
ALTER TABLE public.pontal_management_terms ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'legacy';
ALTER TABLE public.pontal_management_terms ALTER COLUMN syndic DROP NOT NULL;
DO $$DECLARE c record;BEGIN
 FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='public.pontal_management_terms'::regclass
  AND contype='c' AND (pg_get_constraintdef(oid) LIKE '%cardinality(council)%' OR pg_get_constraintdef(oid) LIKE '%cardinality(council_accounts)%')
 LOOP EXECUTE format('ALTER TABLE public.pontal_management_terms DROP CONSTRAINT %I',c.conname);END LOOP;
END $$;
ALTER TABLE public.pontal_management_terms DROP CONSTRAINT IF EXISTS pontal_term_kind;
ALTER TABLE public.pontal_management_terms ADD CONSTRAINT pontal_term_kind CHECK (
 (kind='legacy' AND cardinality(council)=3 AND cardinality(council_accounts)=3) OR
 (kind='syndic' AND syndic IS NOT NULL AND cardinality(council)=0 AND cardinality(council_accounts)=0) OR
 (kind='council' AND syndic IS NULL AND syndic_lot_id IS NULL AND syndic_account_id IS NULL
  AND cardinality(council)=3 AND cardinality(council_accounts)=3 AND approval_required IS NOT NULL)
);
ALTER TABLE public.pontal_management_terms DROP CONSTRAINT IF EXISTS pontal_term_calendar;
ALTER TABLE public.pontal_management_terms ADD CONSTRAINT pontal_term_calendar CHECK (
 kind='legacy' OR (extract(month FROM starts_on)=1 AND extract(day FROM starts_on)=1
  AND ends_on=(starts_on+interval '2 years')::date)
);
CREATE OR REPLACE FUNCTION public.pontal_record_term(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry uuid; starts date:=(p_data->>'starts_on')::date; ends date:=(p_data->>'ends_on')::date;
 v_kind text:=p_data->>'kind'; names text[]:='{}';accounts uuid[]:='{}';
 lot_id uuid;account_id uuid;lot_number text;syndic_name text;required integer;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 IF v_kind IS NULL OR v_kind NOT IN('syndic','council') THEN RAISE EXCEPTION 'Escolha síndico ou Conselho Fiscal';END IF;
 IF starts IS NULL OR ends IS NULL OR extract(month FROM starts)<>1 OR extract(day FROM starts)<>1
  OR ends<>(starts+interval '2 years')::date THEN RAISE EXCEPTION 'Posse em 1º de janeiro, com mandato de dois anos';END IF;
 IF coalesce(length(trim(p_data->>'minutes_ref')),0) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Informe a ata de eleição';END IF;
 PERFORM pg_advisory_xact_lock(175471,38);
 IF EXISTS(SELECT 1 FROM public.pontal_management_terms t WHERE t.kind=v_kind AND t.starts_on<ends AND t.ends_on>starts) THEN
  RAISE EXCEPTION 'Já existe mandato desse órgão nesse intervalo';END IF;
 IF EXISTS(SELECT 1 FROM public.pontal_management_terms t WHERE t.kind IN('syndic','council')
  AND (mod(extract(year FROM t.starts_on)::integer-extract(year FROM starts)::integer,2)=0)<>(t.kind=v_kind)) THEN
  RAISE EXCEPTION 'Síndico e Conselho Fiscal devem tomar posse em anos alternados';END IF;
 IF v_kind='council' THEN
  names:=ARRAY[trim(p_data->>'member_1'),trim(p_data->>'member_2'),trim(p_data->>'member_3')];
  accounts:=ARRAY[nullif(p_data->>'account_1','')::uuid,nullif(p_data->>'account_2','')::uuid,nullif(p_data->>'account_3','')::uuid];
  required:=nullif(p_data->>'approval_required','')::integer;
  IF required IS NULL OR required NOT BETWEEN 1 AND 3 THEN RAISE EXCEPTION 'Informe o mínimo de aprovações do Conselho';END IF;
  IF (SELECT count(DISTINCT lower(n)) FROM unnest(names) n WHERE char_length(n) BETWEEN 1 AND 160)<>3 THEN RAISE EXCEPTION 'Informe três conselheiros distintos';END IF;
  IF (SELECT count(u)-count(DISTINCT u) FROM unnest(accounts) u)<>0 OR EXISTS(
   SELECT 1 FROM unnest(accounts) u WHERE u IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users a WHERE a.id=u)
  ) THEN RAISE EXCEPTION 'Confira as contas dos conselheiros';END IF;
 ELSE
  lot_id:=nullif(p_data->>'syndic_lot_id','')::uuid;account_id:=nullif(p_data->>'syndic_account_id','')::uuid;
  syndic_name:=trim(p_data->>'syndic');
  IF coalesce(length(syndic_name),0) NOT BETWEEN 1 AND 160 THEN RAISE EXCEPTION 'Informe o nome do síndico';END IF;
  LOCK TABLE public.owners,public.lots,public.lot_access,public.financial_links,public.owner_members IN SHARE MODE;
  SELECT l.number INTO lot_number FROM public.lots l WHERE l.id=lot_id AND EXISTS(
   SELECT 1 FROM auth.users u WHERE u.id=account_id AND u.email_confirmed_at IS NOT NULL AND EXISTS(
    SELECT 1 FROM public.owners o WHERE o.active
     AND(o.login_user_id=u.id OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=u.id))
     AND(l.owner_id=o.id OR EXISTS(SELECT 1 FROM public.lot_access a WHERE a.lot_id=l.id AND a.owner_id=o.id)
      OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=o.id))));
  IF NOT FOUND THEN RAISE EXCEPTION 'Selecione uma conta confirmada vinculada ao lote do síndico';END IF;
 END IF;
 INSERT INTO public.pontal_management_terms(kind,starts_on,ends_on,syndic,syndic_lot_id,syndic_account_id,syndic_lot_number,
  council,council_accounts,approval_required,minutes_ref,created_by)
 VALUES(v_kind,starts,ends,syndic_name,lot_id,account_id,lot_number,names,accounts,required,trim(p_data->>'minutes_ref'),auth.uid()) RETURNING id INTO entry;
 RETURN entry;
END $$;

-- Os registros legados permanecem intactos; novas decisões usam somente o Conselho independente.
DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_submit_council_review(text,jsonb,jsonb)'::regprocedure) INTO definition;
 definition:=replace(definition,'WHERE starts_on<=today AND ends_on>today','WHERE kind=''council'' AND starts_on<=today AND ends_on>today');
 EXECUTE definition;
END $$;

-- Impede que o síndico ganhe a ferramenta de conferência por ser também conselheiro.
CREATE OR REPLACE FUNCTION public.pontal_can_audit_council_review(p_term uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND (
  EXISTS(SELECT 1 FROM public.pontal_technical_admins a WHERE a.user_id=auth.uid()) OR (
   EXISTS(SELECT 1 FROM public.pontal_management_terms t WHERE t.id=p_term AND t.kind='council'
    AND t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date
    AND auth.uid()=ANY(t.council_accounts))
   AND NOT EXISTS(SELECT 1 FROM public.pontal_management_terms t WHERE t.kind IN('syndic','legacy')
    AND t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date
    AND t.syndic_account_id=auth.uid())
  )
 );
$$;
COMMIT;
