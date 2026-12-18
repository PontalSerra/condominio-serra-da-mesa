-- Referência única para conferência prévia. Não é movimento nem abertura.
create table public.finance_bank_reference(
 id smallint primary key default 1 check(id=1),
 statement_on date not null check(statement_on between date '2026-01-01' and date '2026-12-30'),
 statement_time time(0) not null,
 balance numeric(14,2) not null check(balance <> 'NaN'::numeric),
 created_at timestamptz not null default now()
);
alter table public.finance_bank_reference enable row level security;
revoke all on public.finance_bank_reference from public, anon, authenticated;
grant select on public.finance_bank_reference to authenticated;
create policy bank_reference_admin on public.finance_bank_reference
 for select to authenticated using ((select public.is_admin()));
comment on table public.finance_bank_reference is 'Referência de extrato em horário de Brasília. Consulta administrativa até a abertura oficial.';
notify pgrst, 'reload schema';
