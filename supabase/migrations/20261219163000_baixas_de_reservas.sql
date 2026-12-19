-- A baixa gerencial só referencia uma saída já existente. Não gera pagamento.
create table if not exists public.reserve_applications (
 id uuid primary key default gen_random_uuid(),
 settlement_id uuid not null unique references public.finance_settlements(id),
 period_id text not null references public.periods(id),
 type text not null check (type in ('13','vacation')),
 amount numeric(14,2) not null check (amount > 0 and amount <> 'NaN'::numeric),
 reason text not null check (length(btrim(reason)) between 1 and 600),
 created_at timestamptz not null default now()
);
create index if not exists reserve_applications_period on public.reserve_applications(period_id);
alter table public.reserve_applications enable row level security;
revoke all on public.reserve_applications from public, anon, authenticated;
grant select on public.reserve_applications to authenticated;
drop policy if exists reserve_application_admin on public.reserve_applications;
create policy reserve_application_admin on public.reserve_applications for select to authenticated
 using ((select public.is_admin()));

create or replace function public.check_reserve_application() returns trigger
language plpgsql set search_path = '' as $$
begin
 perform 1 from public.periods where id=new.period_id and status='closed' for share;
 if not found then raise exception 'A reserva exige competência encerrada.'; end if;
 perform 1 from public.finance_settlements s join public.finance_entries e on e.id=s.entry_id
 where s.id=new.settlement_id and s.reversed_at is null and e.cancelled_at is null
 and e.direction='payable' and s.amount>=new.amount for share of s,e;
 if not found then raise exception 'Confira o pagamento de origem e o valor da baixa.'; end if;
 return new;
end $$;
revoke all on function public.check_reserve_application() from public,anon,authenticated;
drop trigger if exists validate_reserve_application on public.reserve_applications;
create trigger validate_reserve_application before insert or update on public.reserve_applications
 for each row execute function public.check_reserve_application();

-- Protege a base da reserva também em reaberturas pelo servidor.
create or replace function public.protect_applied_reserve() returns trigger
language plpgsql set search_path = '' as $$
begin
 if exists(select 1 from public.reserve_applications a
   join public.finance_settlements s on s.id=a.settlement_id
   join public.finance_entries e on e.id=s.entry_id
   where a.period_id>=old.id and s.reversed_at is null and e.cancelled_at is null)
 then raise exception 'Há baixa de reserva vinculada a despesa neste mês ou depois dele.'; end if;
 return new;
end $$;
revoke all on function public.protect_applied_reserve() from public,anon,authenticated;
drop trigger if exists protect_applied_reserve on public.periods;
create trigger protect_applied_reserve before update of status on public.periods
 for each row when (old.status='closed' and new.status is distinct from old.status)
 execute function public.protect_applied_reserve();
