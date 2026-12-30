-- Datas aproximadas continuam com a redação que a pessoa escolheu.
alter table public.portal_web_publicacoes add column ano_memoria smallint
 generated always as (substring(epoca from '(?:^|[^0-9])((?:18|19|20)[0-9]{2})(?:[^0-9]|$)')::smallint) stored;
create index portal_web_tempo on public.portal_web_publicacoes(ano_memoria,publicar_em,id)
 where estado='aprovado' and categoria='memoria';
-- Manter a previsão e a série do lago prontas mesmo sem visitas.
-- A função só busca cada fonte quando o intervalo de atualização vence.
select cron.schedule('portal-web-atualizar-197','12 * * * *',
 $job$select net.http_get(url:='https://lmgikeanjilyatdfelbx.supabase.co/functions/v1/portal-pontal?acao=hoje',timeout_milliseconds:=45000);$job$);
notify pgrst,'reload schema';
