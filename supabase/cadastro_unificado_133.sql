-- Aplicar depois de editar_conferencia_130.sql. Nenhuma carga ou alteração cadastral.
begin;

-- Mesma auditoria de owners, inclusive na edição fora da ficha.
do $$
begin
 if not exists (
  select 1 from pg_catalog.pg_trigger
   where tgrelid='public.lots'::regclass and tgname='pontal_audit_change' and not tgisinternal
 ) then
  create trigger pontal_audit_change after insert or update or delete on public.lots
   for each row execute function public.pontal_audit();
 end if;
end $$;

-- A lista de pendências continua privada. A ficha só recebe o estado da
-- conferência do vínculo escolhido. A gravação permanece na rotina da 130.
create or replace function pontal_atendimento.ficha_conferencia(p_owner uuid,p_user uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or public.is_admin() is not true or actor=p_user then
  raise exception 'A conferência exige outro administrador.' using errcode='42501';
 end if;
 -- A função existente rejeita contas fora do cadastro, mesmo para a administração.
 perform public.pontal_owner_profile(p_owner,p_user);
 return (
  select jsonb_build_object(
   'revision',q.rev,
   'waiting',exists(select 1 from pontal_atendimento.requests r where r.account=p_user and r.finished is null),
   'updated_at',q.updated_at)
  from pontal_atendimento.pending q where q.user_id=p_user
 );
end $$;

create or replace function public.pontal_ficha_conferencia(p_owner uuid,p_user uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select pontal_atendimento.ficha_conferencia(p_owner,p_user)
$$;
revoke all on function pontal_atendimento.ficha_conferencia(uuid,uuid),
 public.pontal_ficha_conferencia(uuid,uuid) from public,anon,authenticated;
grant execute on function pontal_atendimento.ficha_conferencia(uuid,uuid),
 public.pontal_ficha_conferencia(uuid,uuid) to authenticated;
commit;
