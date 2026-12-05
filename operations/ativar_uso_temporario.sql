-- Usar após a atualização das informações sobre o tratamento de dados no aplicativo.
-- A janela é única. Reexecutar este arquivo não renova o prazo.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('pontal-apagar-uso-temporario','15 * * * *',$job$
 DELETE FROM pontal_private.app_usage_events
 WHERE EXISTS(SELECT 1 FROM pontal_private.app_usage_window WHERE purge_at<=statement_timestamp());
 SELECT cron.unschedule(jobid) FROM cron.job
 WHERE jobname='pontal-apagar-uso-temporario'
 AND EXISTS(SELECT 1 FROM pontal_private.app_usage_window WHERE purge_at<=statement_timestamp());
$job$);
INSERT INTO pontal_private.app_usage_window(started_at,ends_at,purge_at)
VALUES(statement_timestamp(),statement_timestamp()+interval '30 days',statement_timestamp()+interval '37 days')
ON CONFLICT(singleton) DO NOTHING;
COMMIT;
