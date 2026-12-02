-- Executar depois de instalar a migração, publicar a Edge Function e cadastrar os segredos.
-- Vault: ronda_cron_secret (mesmo valor do segredo RONDA_CRON_SECRET da função)
-- Vault: ronda_cron_url (URL HTTPS do projeto + /functions/v1/ronda-expirar)
BEGIN;
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
DO $$BEGIN
 IF NOT EXISTS(SELECT 1 FROM vault.decrypted_secrets WHERE name='ronda_cron_secret' AND length(decrypted_secret)>=32)
   OR NOT EXISTS(SELECT 1 FROM vault.decrypted_secrets WHERE name='ronda_cron_url'
     AND decrypted_secret ~ '^https://[a-z0-9.-]+/functions/v1/ronda-expirar$')
 THEN RAISE EXCEPTION 'Configure a URL e o segredo da expiração da ronda no Vault.'; END IF;
END $$;
SELECT cron.schedule('pontal-expirar-fotos-ronda','7 * * * *',$cron$
 SELECT net.http_post(
  url:=(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='ronda_cron_url'),
  headers:=jsonb_build_object('Content-Type','application/json','x-ronda-secret',
   (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='ronda_cron_secret')),
  body:='{}'::jsonb,timeout_milliseconds:=60000
 );
$cron$);
COMMIT;
