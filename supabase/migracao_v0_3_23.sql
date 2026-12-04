-- Preserva os totais de planilhas com parcelas já arredondadas.
BEGIN;

CREATE OR REPLACE FUNCTION public.pontal_validate_manual_rows(p_month text,p_rows jsonb) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE row_entry record; value_entry record; expected integer;
 fields text[]:=ARRAY['energy','water','fee','salary','caretakerUtilities','lighting','provision13','vacation','legacyExtra','solar'];
BEGIN
 IF jsonb_typeof(p_rows) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Planilha manual inválida'; END IF;
 SELECT count(*) INTO expected FROM public.pontal_manual_owners(p_month);
 IF expected=0 OR expected<>(SELECT count(*) FROM jsonb_object_keys(p_rows)) THEN RAISE EXCEPTION 'Preencha todos os responsáveis da competência'; END IF;
 FOR row_entry IN SELECT key,value FROM jsonb_each(p_rows) LOOP
  IF NOT EXISTS(SELECT 1 FROM public.pontal_manual_owners(p_month) u WHERE u::text=row_entry.key)
    OR jsonb_typeof(row_entry.value) IS DISTINCT FROM 'object' OR NOT(row_entry.value ?& fields)
    OR (SELECT count(*) FROM jsonb_object_keys(row_entry.value))<>cardinality(fields)+(CASE WHEN row_entry.value ? 'sheetRounding' THEN 1 ELSE 0 END)
  THEN RAISE EXCEPTION 'Responsável ou rubricas da planilha inválidos'; END IF;
  FOR value_entry IN SELECT key,value FROM jsonb_each(row_entry.value) LOOP
   IF jsonb_typeof(value_entry.value) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Preencha todos os valores, inclusive os zeros'; END IF;
   IF (value_entry.value::text)::numeric NOT BETWEEN (CASE WHEN value_entry.key='sheetRounding' THEN -0.09 ELSE 0 END) AND (CASE WHEN value_entry.key='sheetRounding' THEN 0.09 ELSE 99999999.99 END)
      OR (value_entry.value::text)::numeric<>round((value_entry.value::text)::numeric,2) THEN RAISE EXCEPTION 'Informe valores em reais, com até dois centavos'; END IF;
  END LOOP;
 END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_save_manual_billing(p_month text,p_rows jsonb,p_reason text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE plan jsonb; consolidated boolean;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 PERFORM 1 FROM public.periods WHERE id=p_month AND status='draft' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Selecione uma competência em rascunho'; END IF;
 IF p_rows IS NULL THEN
  IF EXISTS(SELECT 1 FROM public.periods WHERE id=p_month AND revision_open) THEN RAISE EXCEPTION 'A retificação deve usar a planilha manual'; END IF;
  PERFORM set_config('pontal.manual_save',p_month,true);
  UPDATE public.periods SET manual_billing=NULL WHERE id=p_month;
  PERFORM set_config('pontal.manual_save','',true);
  RETURN '{}'::jsonb;
 END IF;
 IF length(trim(coalesce(p_reason,''))) NOT BETWEEN 10 AND 1000 THEN RAISE EXCEPTION 'Informe de onde vieram os valores manuais'; END IF;
 SELECT coalesce((manual_billing->>'consolidated_columns')::boolean,false) INTO consolidated FROM public.periods WHERE id=p_month;
 PERFORM public.pontal_validate_manual_rows(p_month,p_rows);
 plan:=jsonb_build_object('rows',p_rows,'reason',trim(p_reason),'author',auth.uid(),
  'author_label',coalesce((SELECT nullif(btrim(full_name),'') FROM public.pontal_personal_profiles WHERE user_id=auth.uid()),'Administração'),'saved_at',now());
 PERFORM set_config('pontal.manual_save',p_month,true);
 IF consolidated THEN plan:=plan||jsonb_build_object('consolidated_columns',true); END IF;
 UPDATE public.periods SET manual_billing=plan WHERE id=p_month;
 PERFORM set_config('pontal.manual_save','',true);
 RETURN plan;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_close_manual_month(p_period text,p_invoices jsonb,p_summary jsonb,p_source jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.periods; plan jsonb; item jsonb; bill jsonb; entries jsonb; owner uuid; total numeric; prior_credit numeric;
 issued timestamptz:=now(); expected integer; author jsonb; base_total numeric;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 LOCK TABLE public.owners,public.lots,public.meter_readings,public.payments,public.financial_links,public.fee_rules,public.allocation_rules,public.expenses IN SHARE MODE;
 SELECT * INTO p FROM public.periods WHERE id=p_period FOR UPDATE;
 IF NOT FOUND OR p.status<>'draft' OR p.manual_billing IS NULL THEN RAISE EXCEPTION 'Salve a planilha manual do mês primeiro'; END IF;
 IF p_source IS DISTINCT FROM public.pontal_source_snapshot() THEN RAISE EXCEPTION 'Os dados mudaram. Confira novamente'; END IF;
 IF EXISTS(SELECT 1 FROM public.invoices WHERE period_id>p_period OR (period_id=p_period AND NOT p.revision_open))
   OR EXISTS(SELECT 1 FROM public.periods WHERE id>p_period AND status='closed') THEN RAISE EXCEPTION 'Há uma competência emitida incompatível'; END IF;
 IF EXISTS(SELECT 1 FROM public.owners o WHERE o.id IN(SELECT public.pontal_manual_owners(p_period)) AND NOT o.opening_balance_reviewed)
 THEN RAISE EXCEPTION 'Confira os saldos de abertura'; END IF;
 plan:=p.manual_billing->'rows';
 PERFORM public.pontal_validate_manual_rows(p_period,plan);
 SELECT count(*) INTO expected FROM jsonb_object_keys(plan);
 IF jsonb_typeof(p_invoices) IS DISTINCT FROM 'array' OR jsonb_array_length(p_invoices)<>expected
  OR (SELECT count(DISTINCT x->>'owner_id') FROM jsonb_array_elements(p_invoices) x)<>expected THEN RAISE EXCEPTION 'Confira todos os responsáveis'; END IF;
 author:=p.manual_billing-'rows';
 PERFORM set_config('pontal.manual_close',p_period,true);
 FOR bill IN SELECT * FROM jsonb_array_elements(p_invoices) LOOP
  owner:=(bill->>'owner_id')::uuid;
  item:=plan->owner::text;
  IF item IS NULL OR jsonb_typeof(bill->'items') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Fatura fora da planilha manual'; END IF;
  entries:=bill->'items';
  IF EXISTS(SELECT 1 FROM jsonb_each(item) x WHERE
     (SELECT count(*) FROM jsonb_array_elements(entries) e WHERE e->>'code'=x.key AND (e->>'amount')::numeric=(x.value::text)::numeric)<>1)
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(entries) e WHERE NOT (coalesce(e->>'code','')=ANY(ARRAY['energy','water','fee','salary','caretakerUtilities','lighting','provision13','vacation','legacyExtra','solar','sheetRounding','rounding_discount','rounding_carry'])))
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(entries) e WHERE e->>'code'='sheetRounding' AND NOT(item ? 'sheetRounding'))
   OR (SELECT count(*) FROM jsonb_array_elements(entries))<>(SELECT count(DISTINCT e->>'code') FROM jsonb_array_elements(entries) e)
  THEN RAISE EXCEPTION 'Rubricas diferentes dos valores manuais salvos'; END IF;
  SELECT coalesce(sum((e->>'amount')::numeric),0) INTO prior_credit FROM
   (SELECT i.items FROM public.invoices i WHERE i.owner_id=owner AND i.period_id<p_period ORDER BY i.period_id DESC LIMIT 1) prev
   CROSS JOIN LATERAL jsonb_array_elements(prev.items) e WHERE e->>'code' IN ('rounding','rounding_carry');
  SELECT sum((x.value::text)::numeric) INTO base_total FROM jsonb_each(item) x;
  SELECT sum((e->>'amount')::numeric) INTO total FROM jsonb_array_elements(entries) e;
  IF total IS DISTINCT FROM greatest(base_total-prior_credit,0) OR total IS DISTINCT FROM (bill->>'current_amount')::numeric
   OR (SELECT coalesce(sum((e->>'amount')::numeric),0) FROM jsonb_array_elements(entries) e WHERE e->>'code'='rounding_discount')<>-prior_credit
   OR (SELECT coalesce(sum((e->>'amount')::numeric),0) FROM jsonb_array_elements(entries) e WHERE e->>'code'='rounding_carry')<>greatest(prior_credit-base_total,0)
  THEN RAISE EXCEPTION 'Total da fatura manual incompatível'; END IF;
  IF p.revision_open THEN
   UPDATE public.invoices i SET items=entries,current_amount=total,snapshot=coalesce(bill->'snapshot','{}')||jsonb_build_object('manual_billing',author,'revised_at',issued,'revised_by',auth.uid())||jsonb_strip_nulls(jsonb_build_object('imported_debt_id',i.snapshot->'imported_debt_id'))
    WHERE i.period_id=p_period AND i.owner_id=owner;
   IF NOT FOUND THEN RAISE EXCEPTION 'Fatura original da retificação não localizada'; END IF;
  ELSE
   INSERT INTO public.invoices(id,period_id,owner_id,due_date,items,current_amount,previous_balance_at_issue,issued_at,snapshot)
   VALUES((bill->>'id')::uuid,p_period,owner,p.due_date,entries,total,0,issued,coalesce(bill->'snapshot','{}')||jsonb_build_object('manual_billing',author));
  END IF;
 END LOOP;
 UPDATE public.periods SET status='closed',closed_at=issued,revision_open=false,
  financial_snapshot=coalesce(p_summary,'{}')||jsonb_build_object('manual_billing',author) WHERE id=p_period;
 PERFORM set_config('pontal.manual_close','',true);
 RETURN jsonb_build_object('ok',true,'invoices',expected);
END $$;

COMMIT;
