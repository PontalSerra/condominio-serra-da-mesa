-- Preparação. Não habilita a mora, não grava cobranças e não altera vencimentos.
begin;
create schema if not exists pontal_mora;
revoke all on schema pontal_mora from public,anon,authenticated;
create table if not exists pontal_mora.regra(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 approved_on date, approval_ref text,
 check(not enabled or (approved_on is not null and approved_on<=date '2027-01-20'
   and nullif(btrim(approval_ref),'') is not null))
);
insert into pontal_mora.regra(singleton) values(true) on conflict do nothing;
create table if not exists pontal_mora.ipca(
 month date primary key check(extract(day from month)=1 and month>=date '2027-01-01'),
 bp integer not null check(bp between -2000 and 2000),
 captured_at timestamptz not null default now(),
 available_on date not null check(available_on>=(month+interval '1 month')::date)
);
create table if not exists pontal_mora.sync(
 singleton boolean primary key default true check(singleton),
 request_id bigint, requested_at timestamptz, target date,
 status text not null default 'waiting' check(status in ('waiting','pending','ok','failed'))
);
insert into pontal_mora.sync(singleton) values(true) on conflict do nothing;
revoke all on all tables in schema pontal_mora from public,anon,authenticated;
alter table pontal_mora.regra enable row level security;
alter table pontal_mora.ipca enable row level security;
alter table pontal_mora.sync enable row level security;

-- A aplicação recebe apenas a regra, a data de Brasília e a série pública disponível.
create or replace function public.pontal_late_terms() returns jsonb
 language sql security definer stable set search_path='' as $$
 with d as (select (now() at time zone 'America/Sao_Paulo')::date as today)
 select jsonb_build_object('version',1,'today',d.today,'enabled',r.enabled,
  'sync',s.status,'rates',coalesce((
   select jsonb_agg(jsonb_build_object('month',to_char(i.month,'YYYY-MM'),'bp',i.bp,
    'available_on',i.available_on) order by i.month)
   from pontal_mora.ipca i where i.available_on<=d.today
  ),'[]'::jsonb))
 from pontal_mora.regra r cross join d cross join pontal_mora.sync s
$$;
revoke all on function public.pontal_late_terms() from public,anon;
grant execute on function public.pontal_late_terms() to authenticated;
do $$ begin
 if exists(select from pg_roles where rolname='service_role') then
  grant execute on function public.pontal_late_terms() to service_role;
 end if;
end $$;

-- IBGE, agregado 1737, variável 63, Brasil. Um mês por vez, sem saltar lacunas.
-- Não envia ao IBGE identificadores, saldos ou dados de pessoas.
create or replace function pontal_mora.accept_index(doc jsonb, target date, observed date)
 returns boolean language plpgsql set search_path='' as $$
declare serie jsonb; raw text; rate integer; prev date;
begin
 if target is null or observed is null or target<date '2027-01-01' or extract(day from target)<>1
   or observed<(target+interval '1 month')::date then return false; end if;
 if jsonb_typeof(doc) is distinct from 'array' or jsonb_array_length(doc)<>1
   or doc#>>'{0,id}' is distinct from '63' or doc#>>'{0,unidade}' is distinct from '%'
   or jsonb_array_length(doc#>'{0,resultados}') is distinct from 1
   or jsonb_array_length(doc#>'{0,resultados,0,series}') is distinct from 1 then return false; end if;
 serie:=doc#>'{0,resultados,0,series,0}';
 if serie#>>'{localidade,id}' is distinct from '1' or serie#>>'{localidade,nivel,id}' is distinct from 'N1'
   then return false; end if;
 raw:=serie->'serie'->>to_char(target,'YYYYMM');
 if raw is null or raw!~'^[+-]?[0-9]{1,2}([.][0-9]{1,2})?$' then return false; end if;
 rate:=(raw::numeric*100)::integer;
 if abs(rate)>2000 then return false; end if;
 if exists(select from pontal_mora.ipca where month=target) then
  return exists(select from pontal_mora.ipca where month=target and bp=rate);
 end if;
 select available_on into prev from pontal_mora.ipca where month=(target-interval '1 month')::date;
 if target>date '2027-01-01' and (prev is null or prev>observed+1) then return false; end if;
 -- O primeiro dia civil completo após a coleta evita mudança de valores no meio do dia.
 insert into pontal_mora.ipca(month,bp,available_on) values(target,rate,observed+1);
 return true;
end $$;

create or replace function pontal_mora.sync_ibge() returns void
 language plpgsql security definer set search_path='' as $$
declare s pontal_mora.sync; d date:=(now() at time zone 'America/Sao_Paulo')::date;
 m date; res record; ok boolean:=false; req bigint;
begin
 if d<date '2027-02-01' or not (select enabled from pontal_mora.regra) then return; end if;
 select * into s from pontal_mora.sync where singleton for update;
 if s.request_id is not null then
  select status_code,content into res from net._http_response where id=s.request_id;
  if not found and now()-s.requested_at<interval '10 minutes' then return; end if;
  if res.status_code=200 then
   begin
    ok:=pontal_mora.accept_index(res.content::jsonb,s.target,d);
   exception when data_exception then ok:=false;
   end;
  end if;
  update pontal_mora.sync set request_id=null,status=case when ok then 'ok'
    when res.status_code=200 and d<s.target+interval '1 month 16 days' then 'waiting' else 'failed' end;
  if not ok and now()-s.requested_at<interval '12 hours' then return; end if;
 end if;
 select coalesce((max(month)+interval '1 month')::date,date '2027-01-01') into m from pontal_mora.ipca;
 if m>=date_trunc('month',d)::date or (s.requested_at is not null and s.target=m
   and now()-s.requested_at<interval '12 hours') then return; end if;
 select net.http_get(url:='https://servicodados.ibge.gov.br/api/v3/agregados/1737/periodos/'||
  to_char(m,'YYYYMM')||'/variaveis/63?localidades=N1%5Ball%5D',timeout_milliseconds:=15000) into req;
 update pontal_mora.sync set request_id=req,requested_at=now(),target=m,status='pending';
end $$;
revoke all on all functions in schema pontal_mora from public,anon,authenticated;

-- Uma versão antiga não pode registrar um Pix sem a data da composição vigente.
create or replace function pontal_mora.validate_request() returns trigger
 language plpgsql security definer set search_path='' as $$
declare d date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 if d>date '2027-01-20' and (select enabled from pontal_mora.regra) and
  exists(select from jsonb_array_elements(new.lines) item where item->>'as_of' is distinct from d::text
    or item->>'terms_version' is distinct from '1')
 then raise exception 'Atualize as faturas e confira o saldo de hoje antes de gerar o Pix.'; end if;
 return new;
end $$;
revoke all on function pontal_mora.validate_request() from public,anon,authenticated;
drop trigger if exists check_late_request on public.payment_requests;
create trigger check_late_request before insert on public.payment_requests for each row execute function pontal_mora.validate_request();

-- Coleta e leitura assíncrona, às 10h10 e 10h15 de Brasília, com reconsulta diária.
do $$
begin
 if to_regnamespace('cron') is not null and to_regnamespace('net') is not null then
  perform cron.schedule('pontal-ipca-190','10,15 13 * * *','select pontal_mora.sync_ibge()');
 else
  raise notice 'A atualização automática do IPCA requer pg_cron e pg_net antes da ativação.';
 end if;
end $$;
commit;
