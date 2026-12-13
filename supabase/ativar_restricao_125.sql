-- Aplicar depois de correcoes_125.sql. Não substituir uma verificação preexistente.
do $guard$
begin
 if exists(select from pg_db_role_setting s cross join lateral unnest(s.setconfig) v
  where s.setrole in (0,'authenticator'::regrole) and v like 'pgrst.db_pre_request=%'
  and v<>'pgrst.db_pre_request=pontal_atendimento.request_check')
 then raise exception 'Já existe um filtro de API. Integre as verificações antes de continuar.';end if;
 if to_regprocedure('pontal_atendimento.request_check()') is null then raise exception 'Instale as correções primeiro.';end if;
end $guard$;
alter role authenticator set pgrst.db_pre_request='pontal_atendimento.request_check';
notify pgrst,'reload config';
