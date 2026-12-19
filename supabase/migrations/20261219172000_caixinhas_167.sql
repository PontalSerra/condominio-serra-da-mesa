-- Somente controle administrativo. Não movimenta dinheiro no banco.
create table if not exists public.finance_fund_movements (
 id uuid primary key,
 fund text not null check (fund in ('labor','solar')),
 kind text not null check (kind in ('deposit','withdrawal','interest','loss')),
 moved_on date not null check (isfinite(moved_on)),
 amount numeric(14,2) not null check (amount > 0 and amount <> 'NaN'::numeric),
 reference text not null default '' check(length(reference)<=180),
 created_at timestamptz not null default now(),
 created_by uuid not null,
 reversed_at timestamptz,
 reversed_by uuid,
 reversal_reason text,
 check ((reversed_at is null and reversed_by is null and reversal_reason is null)
 or (reversed_at is not null and reversed_by is not null and reversal_reason is not null and length(btrim(reversal_reason)) between 5 and 250))
);
alter table public.finance_fund_movements enable row level security;
revoke all on public.finance_fund_movements from public,anon,authenticated;
grant select on public.finance_fund_movements to authenticated;
drop policy if exists finance_fund_admin on public.finance_fund_movements;
create policy finance_fund_admin on public.finance_fund_movements for select to authenticated using ((select public.is_admin()));
create unique index if not exists finance_fund_unique on public.finance_fund_movements(fund,moved_on,kind,amount,lower(reference)) where reversed_at is null;

-- Cada operação bloqueia a divisão da conta. Revalida a série inteira após retroativos e estornos.
create or replace function public.pontal_fund_record(p_id uuid,p_fund text,p_kind text,p_date date,p_amount numeric,p_reference text,p_revision bigint,p_opening uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 prior public.finance_fund_movements;
 opening public.finance_openings;
 base numeric:=0;
 first_day date;
 ref_day date;
 ref text:=btrim(coalesce(p_reference,''));
begin
 if actor is null or not public.is_admin() then raise exception 'Acesso administrativo necessário.' using errcode='42501'; end if;
 if p_id is null or p_fund is null or p_fund not in ('labor','solar') or p_kind is null then raise exception 'Confira a reserva e a operação.'; end if;
 perform pg_advisory_xact_lock(167,1);
 select * into opening from public.finance_openings o where not exists
  (select 1 from public.finance_openings n where n.previous_id=o.id);
 select statement_on into ref_day from public.finance_bank_reference limit 1;
 first_day:=coalesce(opening.starts_on,ref_day);
 if opening.id is not null then
  base:=case when p_fund='solar' then opening.solar else opening.thirteenth+opening.vacation end;
 end if;
 select * into prior from public.finance_fund_movements where id=p_id for update;
 if p_kind='reverse' then
  if prior.id is null or prior.fund<>p_fund then raise exception 'Movimento não encontrado.'; end if;
  if prior.reversed_at is not null then
   if prior.reversed_by=actor and prior.reversal_reason=ref then return p_id; end if;
   raise exception 'Movimento já estornado.';
  end if;
  if length(ref) not between 5 and 250 then raise exception 'Explique o motivo do estorno.'; end if;
  update public.finance_fund_movements set reversed_at=now(),reversed_by=actor,reversal_reason=ref where id=p_id;
 else
  if p_kind not in ('deposit','withdrawal','interest','loss') or p_date is null or not isfinite(p_date)
    or p_date>(now() at time zone 'America/Sao_Paulo')::date or p_amount is null or not (p_amount>0 and p_amount<1000000000000)
    or round(p_amount,2)<>p_amount or length(ref)>180 then raise exception 'Confira data, valor e tipo do movimento.'; end if;
  if prior.id is not null then
   if prior.created_by=actor and prior.fund=p_fund and prior.kind=p_kind and prior.moved_on=p_date
     and prior.amount=p_amount and prior.reference=ref and prior.reversed_at is null then return p_id; end if;
   raise exception 'Operação já processada. Atualize o extrato.';
  end if;
  insert into public.finance_fund_movements(id,fund,kind,moved_on,amount,reference,created_by)
  values(p_id,p_fund,p_kind,p_date,p_amount,ref,actor);
 end if;
 -- A alteração provisória é revertida pela transação se outra tela modificou a divisão.
 if opening.id is distinct from p_opening or
   (select count(*)+count(reversed_at) from public.finance_fund_movements) is distinct from (p_revision+1)
 then raise exception 'A divisão mudou. Atualize a conta e confira os valores.'; end if;
 if p_kind='reverse' then p_date:=prior.moved_on; end if;
 if first_day is null or p_date<first_day or
   (opening.id is null and (p_date>=date '2027-01-01' or (p_date=ref_day and p_kind in ('interest','loss'))))
 then raise exception 'Confira a data e a abertura da conta.'; end if;
 if exists(
  select 1 from (
   select sum(sum(case when kind in ('deposit','interest') then amount else -amount end)) over(order by moved_on) as balance
   from public.finance_fund_movements where fund=p_fund and reversed_at is null and moved_on>=first_day group by moved_on
  ) days where balance+base<0
 ) then raise exception 'A operação deixaria a reserva negativa. Confira as datas e os valores.'; end if;
 return p_id;
exception when unique_violation then
 raise exception 'Lançamento repetido. Se houver outra operação igual, informe uma referência diferente.';
end $$;
revoke all on function public.pontal_fund_record(uuid,text,text,date,numeric,text,bigint,uuid) from public,anon,authenticated;
grant execute on function public.pontal_fund_record(uuid,text,text,date,numeric,text,bigint,uuid) to authenticated;
