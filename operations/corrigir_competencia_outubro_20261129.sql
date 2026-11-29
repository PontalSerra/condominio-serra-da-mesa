-- Correção pontual solicitada por Fábio: a planilha apresentada em novembro
-- corresponde ao consumo de OUTUBRO/2026, com vencimento 20/11/2026.
-- Aplicar após as migrações 0.3.12. Não é parte do instalador de estrutura.
BEGIN;
CREATE TABLE IF NOT EXISTS public.pontal_period_corrections (
 id text PRIMARY KEY,reason text NOT NULL,before_state jsonb NOT NULL,after_state jsonb,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pontal_period_corrections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_period_corrections FROM PUBLIC,anon,authenticated;
DO $$DECLARE old_period public.periods;new_period public.periods;before_rows jsonb;after_rows jsonb;
 readings_before jsonb;readings_after jsonb;rules_before jsonb;rules_after jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(175471,31);
 IF EXISTS(SELECT 1 FROM public.pontal_period_corrections WHERE id='outubro-20261129') THEN RETURN;END IF;
 LOCK TABLE public.periods,public.meter_readings,public.allocation_rules,public.fee_rules,public.expenses IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO old_period FROM public.periods WHERE id='2026-11' FOR UPDATE;
 IF NOT FOUND OR old_period.status<>'draft' THEN RAISE EXCEPTION 'A planilha de origem deve existir em rascunho';END IF;
 IF EXISTS(SELECT 1 FROM public.periods WHERE id='2026-10') THEN RAISE EXCEPTION 'Já existe outubro: conferir antes de combinar competências';END IF;
 IF EXISTS(SELECT 1 FROM public.periods WHERE id>'2026-11') OR EXISTS(SELECT 1 FROM public.invoices)
  OR EXISTS(SELECT 1 FROM public.payments) OR EXISTS(SELECT 1 FROM public.pontal_council_reviews)
  OR EXISTS(SELECT 1 FROM public.pontal_cash_reports) OR EXISTS(SELECT 1 FROM public.employee_payouts)
  OR EXISTS(SELECT 1 FROM public.whatsapp_log) OR EXISTS(SELECT 1 FROM public.month_reopen_events) THEN
  RAISE EXCEPTION 'Há fatos posteriores ou documentos emitidos: exige retificação acompanhada';END IF;
 IF EXISTS(SELECT 1 FROM public.expenses) OR EXISTS(SELECT 1 FROM public.fee_rules) THEN
  RAISE EXCEPTION 'Há despesas ou taxas com vigência: conferir a competência de cada lançamento';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(r)-'period_id' ORDER BY r.id),'[]') INTO readings_before FROM public.meter_readings r WHERE period_id='2026-11';
 SELECT coalesce(jsonb_agg(to_jsonb(r)-'start_period'-'updated_at' ORDER BY r.id),'[]') INTO rules_before FROM public.allocation_rules r WHERE start_period='2026-11';
 before_rows:=jsonb_build_object('period',to_jsonb(old_period),'readings',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.id) FROM public.meter_readings r WHERE period_id='2026-11'),'[]'),
  'rules',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.id) FROM public.allocation_rules r WHERE start_period='2026-11'),'[]'),
  'attachments',coalesce((SELECT jsonb_agg(to_jsonb(c)) FROM public.community_items c WHERE period_id='2026-11'),'[]'),
  'previews',coalesce((SELECT jsonb_agg(to_jsonb(e)) FROM public.month_explanations e),'[]'));
 INSERT INTO public.pontal_period_corrections(id,reason,before_state) VALUES('outubro-20261129',
 'Planilha apresentada em novembro corresponde aos consumos de outubro. Vencimento 20/11/2026. Autorização de Fábio em 29/11/2026.',before_rows);
 new_period:=old_period;new_period.id:='2026-10';new_period.due_date:='2026-11-20';
 INSERT INTO public.periods SELECT (jsonb_populate_record(NULL::public.periods,to_jsonb(new_period))).*;
 UPDATE public.meter_readings SET period_id='2026-10' WHERE period_id='2026-11';
 UPDATE public.community_items SET period_id='2026-10' WHERE period_id='2026-11';
 UPDATE public.allocation_rules SET start_period='2026-10' WHERE start_period='2026-11';
 -- Prévias são invalidadas pelos gatilhos existentes. Nenhuma fatura é criada.
 DELETE FROM public.month_explanations WHERE period_id='2026-11';
 DELETE FROM public.periods WHERE id='2026-11';
 SELECT coalesce(jsonb_agg(to_jsonb(r)-'period_id' ORDER BY r.id),'[]') INTO readings_after FROM public.meter_readings r WHERE period_id='2026-10';
 SELECT coalesce(jsonb_agg(to_jsonb(r)-'start_period'-'updated_at' ORDER BY r.id),'[]') INTO rules_after FROM public.allocation_rules r WHERE start_period='2026-10';
 IF readings_before IS DISTINCT FROM readings_after OR rules_before IS DISTINCT FROM rules_after THEN
  RAISE EXCEPTION 'A conferência detectou alteração dos valores: operação cancelada';END IF;
 IF (to_jsonb(old_period)-'id'-'due_date') IS DISTINCT FROM
  (SELECT to_jsonb(p)-'id'-'due_date' FROM public.periods p WHERE id='2026-10') THEN
  RAISE EXCEPTION 'Campos da planilha alterados além da competência e vencimento';END IF;
 UPDATE public.pontal_period_corrections SET after_state=jsonb_build_object('period',to_jsonb(new_period),'readings',readings_after,'rules',rules_after)
 WHERE id='outubro-20261129';
END $$;
COMMIT;
