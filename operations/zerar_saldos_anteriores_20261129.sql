-- Autorização expressa de Fábio em 29/11/2026:
-- eliminar dívidas anteriores importadas e permitir preenchimento manual pelo síndico.
-- Executar UMA VEZ, após a migração 0.3.12. Não altera pagamentos ou cobranças mensais.
BEGIN;
DO $$DECLARE before_rows jsonb;BEGIN
 PERFORM pg_advisory_xact_lock(175471,31);
 IF EXISTS(SELECT 1 FROM public.pontal_balance_reset_log WHERE id='saldos-manuais-20261129') THEN RETURN;END IF;
 IF EXISTS(SELECT 1 FROM public.invoices) THEN RAISE EXCEPTION 'Há faturas emitidas. Revisar a composição antes de retirar saldos utilizados em emissão';END IF;
 LOCK TABLE public.owners IN SHARE ROW EXCLUSIVE MODE;
 SELECT coalesce(jsonb_agg(jsonb_build_object('owner_id',id,'opening_balance',opening_balance,'opening_balance_source',opening_balance_source,'opening_balance_reviewed',opening_balance_reviewed,'opening_breakdown',opening_breakdown)),'[]') INTO before_rows FROM public.owners WHERE opening_balance>0;
 INSERT INTO public.pontal_balance_reset_log(id,request,previous_values)
 VALUES('saldos-manuais-20261129','Fábio autorizou retirar dívidas anteriores e deixar eventual saldo para preenchimento manual pelo síndico',before_rows);
 UPDATE public.owners SET opening_balance=0,opening_breakdown='[]',opening_breakdown_note=NULL,
 opening_balance_reviewed=true,opening_balance_source='Preenchimento manual pelo síndico; saldo anterior importado retirado por solicitação de Fábio em 29/11/2026'
 WHERE opening_balance>0;
END $$;
COMMIT;
