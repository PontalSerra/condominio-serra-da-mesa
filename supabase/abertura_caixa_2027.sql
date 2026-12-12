-- Conta única. Abertura e retificações são versões do mesmo saldo, nunca receitas.
create table if not exists public.finance_openings (
 id uuid primary key default gen_random_uuid(),
 previous_id uuid references public.finance_openings(id),
 constraint finance_openings_one_successor unique nulls not distinct (previous_id),
 constraint finance_openings_no_self check (previous_id is distinct from id),
 starts_on date not null default date '2027-01-01' check (starts_on = date '2027-01-01'),
 balance numeric(14,2) not null,
 solar numeric(14,2) not null check (solar >= 0),
 thirteenth numeric(14,2) not null check (thirteenth >= 0),
 vacation numeric(14,2) not null check (vacation >= 0),
 other numeric(14,2) not null check (other >= 0),
 reason text not null default '' check (length(reason)<=500 and (previous_id is null or length(trim(reason))>=10)),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 constraint finance_openings_funded check (solar + thirteenth + vacation + other <= greatest(balance,0))
);
alter table public.finance_openings enable row level security;
revoke all on public.finance_openings from public, anon, authenticated;
grant select on public.finance_openings to authenticated;
grant insert (previous_id,balance,solar,thirteenth,vacation,other,reason) on public.finance_openings to authenticated;
drop policy if exists opening_read on public.finance_openings;
create policy opening_read on public.finance_openings for select to authenticated using ((select public.is_admin()));
drop policy if exists opening_record on public.finance_openings;
create policy opening_record on public.finance_openings for insert to authenticated
 with check ((select public.is_admin()) and created_by=(select auth.uid())
  and (now() at time zone 'America/Sao_Paulo')::date>=starts_on);
