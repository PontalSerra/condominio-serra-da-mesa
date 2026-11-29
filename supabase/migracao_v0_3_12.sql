BEGIN;
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS opening_breakdown jsonb NOT NULL DEFAULT '[]';
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS opening_breakdown_note text;

CREATE TABLE IF NOT EXISTS public.pontal_balance_reset_log (
 id text PRIMARY KEY, request text NOT NULL, previous_values jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pontal_balance_reset_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_balance_reset_log FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.pontal_balance_reset_log TO authenticated;
DROP POLICY IF EXISTS balance_reset_admin ON public.pontal_balance_reset_log;
CREATE POLICY balance_reset_admin ON public.pontal_balance_reset_log FOR SELECT TO authenticated USING(public.is_admin());

CREATE TABLE IF NOT EXISTS public.payment_adjustments (
 id uuid PRIMARY KEY,
 payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
 owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
 kind text NOT NULL CHECK(kind IN('cancel','refund')),
 amount numeric(13,2) NOT NULL CHECK(amount>0),
 effective_on date NOT NULL,
 reason text NOT NULL CHECK(length(trim(reason))>0),
 reference text,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_adjustments_payment ON public.payment_adjustments(payment_id);
CREATE INDEX IF NOT EXISTS payment_adjustments_owner ON public.payment_adjustments(owner_id);
ALTER TABLE public.payment_adjustments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payment_adjustments FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.payment_adjustments TO authenticated;
DROP POLICY IF EXISTS payment_adjustments_read ON public.payment_adjustments;
CREATE POLICY payment_adjustments_read ON public.payment_adjustments FOR SELECT TO authenticated
 USING(public.is_admin() OR public.can_view_owner(owner_id));

CREATE OR REPLACE FUNCTION public.pontal_preserve_payment_history() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Histórico preservado: registre cancelamento ou devolução com justificativa'; END $$;
DROP TRIGGER IF EXISTS pontal_payment_immutable ON public.payments;
CREATE TRIGGER pontal_payment_immutable BEFORE UPDATE OR DELETE ON public.payments
 FOR EACH ROW EXECUTE FUNCTION public.pontal_preserve_payment_history();
DROP TRIGGER IF EXISTS pontal_adjustment_immutable ON public.payment_adjustments;
CREATE TRIGGER pontal_adjustment_immutable BEFORE UPDATE OR DELETE ON public.payment_adjustments
 FOR EACH ROW EXECUTE FUNCTION public.pontal_preserve_payment_history();
DROP TRIGGER IF EXISTS pontal_audit_change ON public.payment_adjustments;
CREATE TRIGGER pontal_audit_change AFTER INSERT ON public.payment_adjustments
 FOR EACH ROW EXECUTE FUNCTION public.pontal_audit();
DROP TRIGGER IF EXISTS pontal_clear_explanations ON public.payment_adjustments;
CREATE TRIGGER pontal_clear_explanations AFTER INSERT ON public.payment_adjustments
 FOR EACH STATEMENT EXECUTE FUNCTION public.pontal_clear_explanations();

CREATE OR REPLACE FUNCTION public.pontal_adjust_payment(p_id uuid,p_payment uuid,p_kind text,p_amount numeric,p_date date,p_reason text,p_reference text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE original public.payments; prior public.payment_adjustments; remaining numeric;today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 SELECT * INTO prior FROM public.payment_adjustments WHERE id=p_id;
 IF FOUND THEN
  IF prior.payment_id=p_payment AND prior.kind=p_kind AND prior.amount=p_amount AND prior.effective_on=p_date
   AND prior.reason=trim(p_reason) AND coalesce(prior.reference,'')=coalesce(trim(p_reference),'') THEN RETURN to_jsonb(prior); END IF;
  RAISE EXCEPTION 'Identificador já utilizado em outro ajuste';
 END IF;
 SELECT * INTO original FROM public.payments WHERE id=p_payment FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pagamento não encontrado';END IF;
 IF p_id IS NULL OR p_kind IS NULL OR p_kind NOT IN('cancel','refund') OR p_amount IS NULL OR p_amount<=0 OR round(p_amount,2)<>p_amount
  OR coalesce(length(trim(p_reason)),0)=0 THEN RAISE EXCEPTION 'Informe natureza, valor e justificativa obrigatória';END IF;
 IF p_date IS NULL OR p_date<original.paid_at OR p_date>today THEN RAISE EXCEPTION 'Data deve estar entre o pagamento e hoje';END IF;
 IF p_kind='refund' AND coalesce(length(trim(p_reference)),0)=0 THEN RAISE EXCEPTION 'Informe a referência ou comprovante da devolução efetiva';END IF;
 SELECT original.amount-coalesce(sum(amount),0) INTO remaining FROM public.payment_adjustments WHERE payment_id=p_payment;
 IF p_amount>remaining THEN RAISE EXCEPTION 'Ajuste excede o valor líquido do pagamento';END IF;
 IF p_kind='cancel' AND p_amount<>remaining THEN RAISE EXCEPTION 'Cancelamento deve estornar todo o saldo deste pagamento';END IF;
 IF EXISTS(SELECT 1 FROM public.payment_adjustments WHERE payment_id=p_payment AND effective_on>p_date) THEN RAISE EXCEPTION 'Existe ajuste posterior: confira a ordem das datas';END IF;
 INSERT INTO public.payment_adjustments(id,payment_id,owner_id,kind,amount,effective_on,reason,reference,created_by)
 VALUES(p_id,p_payment,original.owner_id,p_kind,p_amount,p_date,trim(p_reason),nullif(trim(p_reference),''),auth.uid()) RETURNING * INTO prior;
 RETURN to_jsonb(prior);
END $$;
REVOKE ALL ON FUNCTION public.pontal_adjust_payment(uuid,uuid,text,numeric,date,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_adjust_payment(uuid,uuid,text,numeric,date,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_set_opening_breakdown(p_owner uuid,p_parts jsonb,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.owners;part jsonb;value numeric:=0;periods text[]:='{}';first_period text;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 SELECT * INTO o FROM public.owners WHERE id=p_owner FOR UPDATE;
 IF NOT FOUND OR o.opening_balance<=0 THEN RAISE EXCEPTION 'Saldo inicial positivo não encontrado';END IF;
 IF jsonb_typeof(p_parts) IS DISTINCT FROM 'array' OR jsonb_array_length(p_parts)=0 OR coalesce(length(trim(p_reason)),0)=0 THEN RAISE EXCEPTION 'Informe as competências e a origem da conferência';END IF;
 SELECT min(period_id) INTO first_period FROM public.invoices WHERE owner_id=p_owner;
 FOR part IN SELECT * FROM jsonb_array_elements(p_parts) LOOP
  IF coalesce(part->>'period','')!~'^\d{4}-(0[1-9]|1[0-2])$' OR (part->>'period')=ANY(periods)
   OR (first_period IS NOT NULL AND part->>'period'>=first_period) OR coalesce((part->>'amount')::numeric,0)<=0
   OR round((part->>'amount')::numeric,2)<>(part->>'amount')::numeric THEN RAISE EXCEPTION 'Confira mês, valor e duplicidades do saldo inicial';END IF;
  value:=value+(part->>'amount')::numeric;periods:=array_append(periods,part->>'period');
 END LOOP;
 IF value<>o.opening_balance THEN RAISE EXCEPTION 'A composição deve somar exatamente o saldo inicial (%)',o.opening_balance;END IF;
 UPDATE public.owners SET opening_breakdown=(SELECT jsonb_agg(x ORDER BY x->>'period') FROM jsonb_array_elements(p_parts) x),opening_breakdown_note=trim(p_reason) WHERE id=p_owner;
 RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.pontal_set_opening_breakdown(uuid,jsonb,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_set_opening_breakdown(uuid,jsonb,text) TO authenticated;

-- Inclui os ajustes na fotografia usada para impedir emissão com fontes desatualizadas.
DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_source_snapshot()'::regprocedure) INTO definition;
 IF definition NOT LIKE '%payment_adjustments%' THEN
  definition:=replace(definition,'''payments'',''expenses''','''payments'',''payment_adjustments'',''expenses''');
  EXECUTE definition;
 END IF;
END $$;
-- Mantém idêntica a fotografia interna usada nas aprovações do Conselho.
DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_financial_source()'::regprocedure) INTO definition;
 IF definition NOT LIKE '%payment_adjustments%' THEN
  definition:=replace(definition,'''payments'',''expenses''','''payments'',''payment_adjustments'',''expenses''');
  EXECUTE definition;
 END IF;
END $$;
-- A mesma conta administrativa recebe somente os ajustes de seus vínculos pessoais.
DO $$BEGIN
 IF to_regprocedure('public.pontal_my_area_v0311()') IS NULL THEN ALTER FUNCTION public.pontal_my_area() RENAME TO pontal_my_area_v0311;END IF;
END $$;
REVOKE ALL ON FUNCTION public.pontal_my_area_v0311() FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pontal_my_area() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE payload jsonb;BEGIN
 payload:=public.pontal_my_area_v0311();
 RETURN payload||jsonb_build_object('payment_adjustments',coalesce((SELECT jsonb_agg(to_jsonb(a)) FROM public.payment_adjustments a
  WHERE EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(payload->'owners','[]')) o WHERE o->>'id'=a.owner_id::text)),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.pontal_my_area() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_area() TO authenticated;

-- Novas consultas utilizam o texto revisado. Votos e hashes anteriores permanecem intactos.
DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_open_deliberation(jsonb)'::regprocedure) INTO definition;
 IF position('db1efb753544b894538b3325622b5e7d9c9904ac4accaf0cd6ab5ec9f8a073ef' in definition)=0 AND position('267b68a70db4dba2c04983d680f9a32569e171cf1c1bd9dbf1b8f3a01588af4a' in definition)=0 THEN RAISE EXCEPTION 'Revisão do Estatuto não reconhecida: preservar a consulta existente';END IF;
 definition:=replace(definition,'db1efb753544b894538b3325622b5e7d9c9904ac4accaf0cd6ab5ec9f8a073ef','267b68a70db4dba2c04983d680f9a32569e171cf1c1bd9dbf1b8f3a01588af4a');
 definition:=replace(definition,'revisão de 29/11/2026 com ajuste de custeio solar','revisão de 29/11/2026 com quitação dos lotes vazios');
 EXECUTE definition;
END $$;
-- O Conselho recebe os ajustes financeiros necessários à conciliação, sem contatos.
DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_council_audit_source(jsonb,text)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%payment_adjustments%' THEN
  definition:=replace(definition,'(''payments'', ARRAY[''owner_id'',''paid_at'',''amount''])',
   '(''payments'', ARRAY[''id'',''owner_id'',''paid_at'',''amount'']),(''payment_adjustments'', ARRAY[''id'',''payment_id'',''owner_id'',''kind'',''amount'',''effective_on''])');
  EXECUTE definition;
 END IF;
END $$;
NOTIFY pgrst, 'reload schema';
COMMIT;
