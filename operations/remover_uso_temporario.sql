-- Encerrar a coleta e apagar o histórico. Depois, retirar a tela na próxima versão do aplicativo.
BEGIN;
DELETE FROM pontal_private.app_usage_window;
DELETE FROM pontal_private.app_usage_events;
-- A janela removida desativa as APIs de coleta sem afetar a saída da conta.
DO $$
BEGIN
 IF to_regclass('cron.job') IS NOT NULL THEN
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname='pontal-apagar-uso-temporario';
 END IF;
END $$;
COMMIT;
