BEGIN;

-- Mantém no instalador a correção já aplicada à invalidação de prévias.
CREATE OR REPLACE FUNCTION public.pontal_clear_explanations() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  DELETE FROM public.month_explanations AS explanation
  USING public.periods AS period
  WHERE explanation.period_id = period.id;
  RETURN NULL;
END;
$$;

-- Somente manutenção do banco pode atribuir esse perfil a uma conta administrativa.
CREATE TABLE IF NOT EXISTS public.pontal_technical_admins (
  user_id uuid PRIMARY KEY REFERENCES public.app_admins(user_id) ON DELETE CASCADE
);
ALTER TABLE public.pontal_technical_admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_technical_admins FROM PUBLIC, anon, authenticated;

ALTER TABLE public.pontal_council_reviews ADD COLUMN IF NOT EXISTS audit_source jsonb;

CREATE OR REPLACE FUNCTION public.pontal_can_audit_council_review(p_term uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND (
    EXISTS(SELECT 1 FROM public.pontal_technical_admins a WHERE a.user_id=(SELECT auth.uid()))
    OR EXISTS(
      SELECT 1 FROM public.pontal_management_terms t
      WHERE t.id=p_term
        AND t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date
        AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date
        AND (SELECT auth.uid())=ANY(t.council_accounts)
        AND (SELECT auth.uid())::text IS DISTINCT FROM to_jsonb(t)->>'syndic_account_id'
    )
  );
$$;

-- Captura os campos necessarios no momento do envio, sem contatos, documentos,
-- dados de autenticacao ou referencias bancarias.
CREATE OR REPLACE FUNCTION public.pontal_council_audit_source(p_source jsonb,p_period text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 WITH keys AS (
   SELECT * FROM (VALUES
     ('owners', ARRAY['id','name','active','monthly_fee','opening_balance','opening_balance_reviewed']),
     ('lots', ARRAY['id','number','owner_id','built','monthly_fee','solar_opt_in']),
     ('periods', ARRAY[
        'id','status','energy_rate','general_prev','general_curr','general_invoice','pump_prev','pump_curr',
        'pump_invoice','pump_inside_general','water_divisor','water_unit_confirmed','caretaker','lighting',
        'provision','extra_amount','extra_scope','solar_per_lot','caretaker_salary_in_fee',
        'caretaker_energy_prev','caretaker_energy_curr','caretaker_water_prev','caretaker_water_curr','review_flags'
     ]),
     ('meter_readings', ARRAY['owner_id','period_id','energy_prev','energy_curr','water_prev','water_curr']),
     ('invoices', ARRAY['owner_id','period_id','current_amount']),
     ('payments', ARRAY['owner_id','paid_at','amount']),
     ('expenses', ARRAY['id','title','amount','start_period','end_period','mode','scope','target_owner_ids']),
     ('financial_links', ARRAY['lot_id','owner_id','built','monthly_fee']),
     ('fee_rules', ARRAY['owner_id','start_period','end_period','amount','reason']),
     ('allocation_rules', ARRAY['id','owner_id','start_period','end_period','settings','fee_override','reason']),
     ('solar_participants', ARRAY['owner_id','lot_ids','quota'])
   ) AS allowed(name, fields)
 ), periods AS (
   SELECT to_char((p_period||'-01')::date - interval '1 month','YYYY-MM') AS previous
 )
 SELECT jsonb_object_agg(k.name,coalesce((
   SELECT jsonb_agg((SELECT jsonb_object_agg(f.key,f.value) FROM jsonb_each(r.row) f WHERE f.key=ANY(k.fields)) ORDER BY r.ordinality)
   FROM jsonb_array_elements(p_source->k.name) WITH ORDINALITY AS r(row, ordinality)
   WHERE CASE k.name
     WHEN 'periods' THEN r.row->>'id' IN (p_period,pr.previous)
     WHEN 'meter_readings' THEN r.row->>'period_id' IN (p_period,pr.previous)
     WHEN 'expenses' THEN r.row->>'start_period'<=p_period AND p_period<=r.row->>'end_period'
     WHEN 'fee_rules' THEN r.row->>'start_period'<=p_period AND coalesce(r.row->>'end_period',p_period)>=p_period
     WHEN 'allocation_rules' THEN r.row->>'start_period'<=p_period AND coalesce(r.row->>'end_period',p_period)>=p_period
     ELSE true
   END
 ),'[]'::jsonb))
 FROM keys k CROSS JOIN periods pr;
$$;

REVOKE ALL ON FUNCTION public.pontal_can_audit_council_review(uuid),
  public.pontal_council_audit_source(jsonb,text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.pontal_get_council_audit(p_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE review public.pontal_council_reviews;
BEGIN
  SELECT * INTO review FROM public.pontal_council_reviews WHERE id=p_id;
  IF NOT FOUND OR NOT public.pontal_can_audit_council_review(review.term_id) THEN
    RAISE EXCEPTION 'Conferência indisponível para esta conta' USING ERRCODE='42501';
  END IF;
  RETURN jsonb_build_object(
    'period_id',review.period_id,'captured_on',(review.created_at AT TIME ZONE 'America/Sao_Paulo')::date,
    'worksheet',review.worksheet,'source',review.audit_source
  );
END;
$$;
REVOKE ALL ON FUNCTION public.pontal_get_council_audit(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_get_council_audit(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_submit_council_review(p_period text,p_source jsonb,p_worksheet jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE term public.pontal_management_terms; result uuid; v_hash text; db_source jsonb;
 today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 IF NOT EXISTS(SELECT 1 FROM public.periods WHERE id=p_period AND status='draft') THEN
  RAISE EXCEPTION 'Selecione uma competência em rascunho'; END IF;
 db_source:=public.pontal_financial_source();
 IF p_source IS DISTINCT FROM db_source THEN
  RAISE EXCEPTION 'Os dados mudaram. Recarregue e confira'; END IF;
 SELECT * INTO term FROM public.pontal_management_terms WHERE starts_on<=today AND ends_on>today;
 IF NOT FOUND OR term.approval_required IS NULL OR
     (SELECT count(u) FROM unnest(term.council_accounts) AS x(u))<term.approval_required THEN
  RAISE EXCEPTION 'Cadastre o mandato vigente com contas dos conselheiros e mínimo de aprovações definido'; END IF;
 IF p_worksheet IS NULL OR jsonb_typeof(p_worksheet)<>'object' OR octet_length(p_worksheet::text)>500000 THEN
  RAISE EXCEPTION 'Planilha inválida'; END IF;
 v_hash:=encode(sha256(convert_to(db_source::text,'UTF8')),'hex');
 SELECT r.id INTO result FROM public.pontal_council_reviews r WHERE r.id=(SELECT v.id FROM public.pontal_council_reviews v WHERE v.period_id=p_period AND v.term_id=term.id
   ORDER BY v.created_at DESC LIMIT 1) AND r.source_hash=v_hash AND r.worksheet=p_worksheet AND r.audit_source IS NOT NULL
   AND NOT EXISTS(SELECT 1 FROM public.pontal_council_decisions d WHERE d.review_id=r.id AND d.decision='return');
 IF result IS NOT NULL THEN RETURN result; END IF;
 INSERT INTO public.pontal_council_reviews(period_id,term_id,required,source_hash,worksheet,created_by,audit_source)
 VALUES(p_period,term.id,term.approval_required,v_hash,p_worksheet,auth.uid(),public.pontal_council_audit_source(db_source,p_period)) RETURNING id INTO result;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_council_review_list() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'period_id',r.period_id,'required',r.required,
  'created_at',r.created_at,'worksheet',r.worksheet,'can_audit',public.pontal_can_audit_council_review(t.id),
  'can_review',coalesce(auth.uid()=ANY(t.council_accounts),false)
    AND t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date
    AND NOT EXISTS(SELECT 1 FROM public.pontal_council_decisions d WHERE d.review_id=r.id AND d.user_id=auth.uid()),
  'decisions',coalesce((SELECT jsonb_agg(jsonb_build_object('name',t.council[array_position(t.council_accounts,d.user_id)],
      'decision',d.decision,'note',d.note,'date',d.decided_at) ORDER BY d.decided_at)
    FROM public.pontal_council_decisions d WHERE d.review_id=r.id),'[]'::jsonb)) ORDER BY r.created_at DESC),'[]'::jsonb)
 FROM public.pontal_council_reviews r JOIN public.pontal_management_terms t ON t.id=r.term_id
 WHERE public.is_admin() OR (auth.uid()=ANY(t.council_accounts) AND
 t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date);
$$;

COMMIT;
