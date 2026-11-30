BEGIN;
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS historical_notes jsonb NOT NULL DEFAULT '[]';
CREATE OR REPLACE FUNCTION public.pontal_history_input_state() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object(
 'owners',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'opening_balance',opening_balance) ORDER BY id) FROM public.owners),'[]'::jsonb),
 'invoices',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'owner_id',owner_id,'period_id',period_id,'due_date',due_date,'current_amount',current_amount) ORDER BY id) FROM public.invoices),'[]'::jsonb),
 'payments',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'owner_id',owner_id,'paid_at',paid_at,'amount',amount) ORDER BY id) FROM public.payments),'[]'::jsonb),
 'adjustments',coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.id) FROM public.payment_adjustments a),'[]'::jsonb))
$$;
REVOKE ALL ON FUNCTION public.pontal_history_input_state() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_import_historical(p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE batch text:=p_payload->>'batch_id';fingerprint text;prior public.pontal_history_batches;
 item jsonb;record public.historical_invoices;before_owners jsonb;summary jsonb;target_period text;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501';END IF;
 IF coalesce(batch,'')='' OR coalesce(p_payload->>'source_hash','')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Identificação da origem inválida';END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 fingerprint:=encode(sha256(convert_to((p_payload-'expected_state_hash')::text,'UTF8')),'hex');
 SELECT * INTO prior FROM public.pontal_history_batches WHERE id=batch;
 IF FOUND THEN
  IF prior.payload_hash=fingerprint THEN RETURN jsonb_build_object('ok',true,'already_imported',true);END IF;
  RAISE EXCEPTION 'Lote de importação já utilizado com outros dados';
 END IF;
 IF encode(sha256(convert_to(public.pontal_history_input_state()::text,'UTF8')),'hex') IS DISTINCT FROM p_payload->>'expected_state_hash' THEN RAISE EXCEPTION 'Os saldos ou pagamentos mudaram. Atualize a prévia antes de importar';END IF;
 IF jsonb_typeof(p_payload->'invoices') IS DISTINCT FROM 'array' OR jsonb_typeof(p_payload->'owners') IS DISTINCT FROM 'array'
 OR jsonb_typeof(p_payload->'payment_links') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Dados de importação incompletos';END IF;
 IF (SELECT count(DISTINCT x->>'owner_id') FROM jsonb_array_elements(p_payload->'owners') x)<>jsonb_array_length(p_payload->'owners') THEN RAISE EXCEPTION 'Cadastro duplicado na importação';END IF;
 SELECT jsonb_agg(to_jsonb(o) ORDER BY o.id) INTO before_owners FROM public.owners o WHERE o.id::text IN(SELECT x->>'owner_id' FROM jsonb_array_elements(p_payload->'owners') x);
 FOR item IN SELECT * FROM jsonb_array_elements(p_payload->'invoices') LOOP
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'owners') o WHERE o->>'owner_id'=item->>'owner_id') THEN RAISE EXCEPTION 'Fatura sem ajuste correspondente do cadastro';END IF;
  target_period:=item->>'period_id';
  IF target_period!~'^\d{4}-(0[1-9]|1[0-2])$' OR (item->>'due_date')::date<>((target_period||'-01')::date+interval '1 month 19 days')::date
   OR EXISTS(SELECT 1 FROM public.invoices i WHERE i.owner_id=(item->>'owner_id')::uuid AND i.period_id=target_period) THEN RAISE EXCEPTION 'Competência já emitida ou vencimento histórico inconsistente';END IF;
  IF round((item->>'original_amount')::numeric,2)<>(item->>'original_amount')::numeric
   OR round((item->>'remaining_amount')::numeric,2)<>(item->>'remaining_amount')::numeric THEN RAISE EXCEPTION 'Use valores históricos em centavos';END IF;
  INSERT INTO public.historical_invoices(id,owner_id,period_id,due_date,original_amount,remaining_amount,paid_date,source_name,source_key,source_payload,items,batch_id)
  VALUES((item->>'id')::uuid,(item->>'owner_id')::uuid,target_period,(item->>'due_date')::date,(item->>'original_amount')::numeric,(item->>'remaining_amount')::numeric,nullif(item->>'paid_date','')::date,
    item->>'source_name',item->>'source_key',item->'source_payload',coalesce(item->'items','[]'),batch);
 END LOOP;
 FOR item IN SELECT * FROM jsonb_array_elements(p_payload->'payment_links') LOOP
  IF jsonb_typeof(item->'allocations') IS DISTINCT FROM 'array' OR jsonb_array_length(item->'allocations')=0
   OR ARRAY(SELECT x->>'debt_id' FROM jsonb_array_elements(item->'allocations') x) IS DISTINCT FROM ARRAY(SELECT jsonb_array_elements_text(item->'debt_targets'))
   OR (SELECT sum((x->>'amount')::numeric) FROM jsonb_array_elements(item->'allocations') x) IS DISTINCT FROM (item->>'amount')::numeric
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(item->'allocations') x WHERE (x->>'amount')::numeric<=0 OR NOT EXISTS(SELECT 1 FROM public.historical_invoices h WHERE 'history:'||h.id::text=x->>'debt_id' AND h.owner_id=(item->>'owner_id')::uuid AND h.original_amount-h.remaining_amount>=(x->>'amount')::numeric)) THEN RAISE EXCEPTION 'Pagamento não está integralmente reconhecido nas faturas históricas indicadas';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.payments p WHERE p.id=(item->>'payment_id')::uuid AND p.owner_id=(item->>'owner_id')::uuid AND p.amount=(item->>'amount')::numeric AND p.paid_at=(item->>'paid_at')::date) THEN RAISE EXCEPTION 'Pagamento existente não corresponde à origem';END IF;
  IF NOT public.pontal_check_debt_targets((item->>'owner_id')::uuid,ARRAY(SELECT jsonb_array_elements_text(item->'debt_targets'))) THEN RAISE EXCEPTION 'Vínculo de pagamento histórico inválido';END IF;
  INSERT INTO public.historical_payment_links(payment_id,owner_id,debt_targets,source_key,allocations,batch_id)
  VALUES((item->>'payment_id')::uuid,(item->>'owner_id')::uuid,ARRAY(SELECT jsonb_array_elements_text(item->'debt_targets')),item->>'source_key',item->'allocations',batch);
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.historical_payment_links l CROSS JOIN LATERAL jsonb_array_elements(l.allocations) x JOIN public.historical_invoices h ON 'history:'||h.id::text=x->>'debt_id' GROUP BY h.id,h.original_amount,h.remaining_amount HAVING sum((x->>'amount')::numeric)>h.original_amount-h.remaining_amount) THEN RAISE EXCEPTION 'Recebimentos históricos duplicados para a mesma quitação';END IF;
 PERFORM set_config('pontal.history_import',txid_current()::text,true);
 FOR item IN SELECT * FROM jsonb_array_elements(p_payload->'owners') LOOP
  IF (item->>'residual') IS NULL OR round((item->>'residual')::numeric,2)<>(item->>'residual')::numeric THEN RAISE EXCEPTION 'Confira o saldo residual em centavos';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.owners WHERE id=(item->>'owner_id')::uuid) THEN RAISE EXCEPTION 'Cadastro não encontrado';END IF;
  UPDATE public.owners SET opening_balance=(item->>'residual')::numeric,opening_breakdown='[]',opening_breakdown_note='Saldo residual anterior não individualizado; histórico transcrito sem recalcular cobranças',
   opening_balance_source='Histórico consolidado — lote '||batch,opening_balance_reviewed=true,historical_notes=coalesce(item->'notes','[]') WHERE id=(item->>'owner_id')::uuid;
 END LOOP;
 PERFORM set_config('pontal.history_import','',true);
 summary:=jsonb_build_object('invoices',jsonb_array_length(p_payload->'invoices'),'linked_payments',jsonb_array_length(p_payload->'payment_links'),'before_owners',before_owners,'source_policy',p_payload->'policy');
 INSERT INTO public.pontal_history_batches(id,source_hash,payload_hash,summary) VALUES(batch,p_payload->>'source_hash',fingerprint,summary);
 RETURN jsonb_build_object('ok',true,'invoices',jsonb_array_length(p_payload->'invoices'),'linked_payments',jsonb_array_length(p_payload->'payment_links'));
END $$;
REVOKE ALL ON FUNCTION public.pontal_import_historical(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_import_historical(jsonb) TO authenticated;

DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_guard_financial_history()'::regprocedure) INTO definition;
 IF definition NOT LIKE '%pontal.history_import%' THEN
  definition:=replace(definition,'IF NEW.opening_balance IS DISTINCT FROM OLD.opening_balance AND EXISTS(SELECT 1 FROM public.invoices WHERE owner_id=OLD.id) THEN',
   'IF NEW.opening_balance IS DISTINCT FROM OLD.opening_balance AND EXISTS(SELECT 1 FROM public.invoices WHERE owner_id=OLD.id) AND NOT (coalesce(current_setting(''pontal.history_import'',true),'''')=txid_current()::text AND current_user=(SELECT pg_catalog.pg_get_userbyid(p.proowner) FROM pg_catalog.pg_proc p WHERE p.oid=''public.pontal_import_historical(jsonb)''::pg_catalog.regprocedure)) THEN');
  EXECUTE definition;
 END IF;
END $$;
DO $$DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['historical_invoices','historical_payment_links'] LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS preserve_imported_history ON public.%I',t);
  EXECUTE format('CREATE TRIGGER preserve_imported_history BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.pontal_preserve_payment_history()',t);
 END LOOP;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
