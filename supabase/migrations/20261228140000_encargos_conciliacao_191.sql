-- Acerto pelo crédito confirmado. Preserva a vigência, os índices e as faturas existentes.
begin;

CREATE OR REPLACE FUNCTION public.pontal_late_terms()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 with d as (select (now() at time zone 'America/Sao_Paulo')::date as today)
 select jsonb_build_object('version',2,'today',d.today,'enabled',r.enabled and d.today>date '2027-01-20',
  'scheduled',r.enabled and d.today<=date '2027-01-20',
  'sync',s.status,'rates',coalesce((
   select jsonb_agg(jsonb_build_object('month',to_char(i.month,'YYYY-MM'),'bp',i.bp,
    'available_on',i.available_on) order by i.month)
   from pontal_mora.ipca i where i.available_on<=d.today
  ),'[]'::jsonb))
 from pontal_mora.regra r cross join d cross join pontal_mora.sync s
$function$
;

create or replace function pontal_mora.validate_request() returns trigger
language plpgsql security definer set search_path='' as $$
declare d date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 if (select enabled from pontal_mora.regra) and exists(
   select from jsonb_array_elements(new.lines) item
   where (d>date '2027-01-20' or item ? 'pay_on') and (
   item->>'as_of' is distinct from d::text or item->>'terms_version' is distinct from '2'
   or item->>'pay_on' is null or (item->>'pay_on')::date<d
   or item->>'pay_on' is distinct from new.lines->0->>'pay_on'
   or (item?'late' and item->'late'->>'as_of' is distinct from item->>'pay_on')))
 then raise exception 'Atualize as faturas e confira a data prevista do Pix.';end if;
 return new;
end $$;

-- Um mesmo QR pode gerar vários depósitos. O identificador do banco pertence à baixa,
-- fica fora da fatura e é comparado dentro da mesma transação, inclusive no WhatsApp.
create table if not exists pontal_mora.pix_recebido(
 bank_id text primary key check(bank_id ~ '^[A-Za-z0-9]{32}$'),
 payment_id uuid not null unique references public.payments(id)
);
alter table pontal_mora.pix_recebido enable row level security;
revoke all on pontal_mora.pix_recebido from public,anon,authenticated;
create or replace function public.pontal_payment_with_id(p_bank_id text,p_event text,p_id uuid,p_owner uuid,
 p_date date,p_amount numeric,p_method text,p_reference text,p_targets text[],p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Acesso administrativo necessário' using errcode='42501';end if;
 if p_method is distinct from 'pix' or p_bank_id is null or p_bank_id !~ '^[A-Za-z0-9]{32}$'
 then raise exception 'Confira o ID da transação Pix';end if;
 perform pg_advisory_xact_lock(175471,31);
 if exists(select from pontal_mora.pix_recebido where (bank_id=p_bank_id or payment_id=p_id)
           and (bank_id<>p_bank_id or payment_id<>p_id))
 then raise exception 'Pix já registrado. Confira o extrato e o recebimento anterior.';end if;
 if p_event is null then
  result:=public.pontal_record_payment(p_id,p_owner,p_date,p_amount,p_method,p_reference,p_targets,p_request);
 else
  result:=public.pontal_record_wa_payment(p_event,p_id,p_owner,p_date,p_amount,p_method,p_reference,p_targets,p_request);
 end if;
 insert into pontal_mora.pix_recebido(bank_id,payment_id) values(p_bank_id,p_id) on conflict do nothing;
 return result;
end $$;
revoke all on function public.pontal_payment_with_id(text,text,uuid,uuid,date,numeric,text,text,text[],uuid) from public,anon;
grant execute on function public.pontal_payment_with_id(text,text,uuid,uuid,date,numeric,text,text,text[],uuid) to authenticated;

-- As rubricas têm origem rastreável. Antes de gravar, conferir o que já foi faturado
-- para a mesma baixa, inclusive diferenças negativas de estornos posteriores.
create or replace function pontal_mora.check_items() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 codes text[]:=array['lateFine','lateInterest','lateIPCA'];
 item jsonb; src jsonb; prior numeric; lines jsonb; old_lines jsonb;
begin
 select coalesce(jsonb_agg(x order by x->>'code'),'[]') into lines from jsonb_array_elements(new.items) x where x->>'code'=any(codes);
 if tg_op='UPDATE' then
  select coalesce(jsonb_agg(x order by x->>'code'),'[]') into old_lines from jsonb_array_elements(old.items) x where x->>'code'=any(codes);
  if old_lines<>lines then raise exception 'Preserve os encargos da fatura emitida';end if;
  return new;
 end if;
 if lines='[]'::jsonb then return new;end if;
 if new.period_id<'2027-01' or not coalesce((public.pontal_late_terms()->>'enabled')::boolean,false)
    or exists(select from jsonb_array_elements(lines) x group by x->>'code' having count(*)>1)
 then raise exception 'Encargos fora da vigência ou repetidos';end if;
 for item in select * from jsonb_array_elements(lines) loop
  if jsonb_typeof(item->'sources') is distinct from 'array'
    or (select sum((v->>'amount')::numeric) from jsonb_array_elements(item->'sources') v) is distinct from (item->>'amount')::numeric
    or exists(select from jsonb_array_elements(item->'sources') v group by v->>'debt_id',v->>'payment_id' having count(*)>1)
  then raise exception 'Confira a origem dos encargos';end if;
  for src in select * from jsonb_array_elements(item->'sources') loop
   if not exists(select from public.payments p where p.owner_id=new.owner_id and p.id::text=src->>'payment_id'
     and p.paid_at::text=src->>'paid_at' and p.paid_at>date '2027-01-20')
    or not public.pontal_check_debt_targets(new.owner_id,array[src->>'debt_id'])
    or jsonb_typeof(src->'amount') is distinct from 'number'
    or round((src->>'amount')::numeric,2)<>(src->>'amount')::numeric
   then raise exception 'Baixa ou fatura de origem incompatível';end if;
   select coalesce(sum((s->>'amount')::numeric),0) into prior from public.invoices i
    cross join lateral jsonb_array_elements(i.items) x
    cross join lateral jsonb_array_elements(case when x->>'code'=item->>'code' then x->'sources' else '[]'::jsonb end) s
    where i.owner_id=new.owner_id and i.period_id<new.period_id and s->>'debt_id'=src->>'debt_id'
      and s->>'payment_id'=src->>'payment_id';
   if prior is distinct from (src->>'prior_amount')::numeric then raise exception 'Encargos já alterados. Atualize a planilha.';end if;
  end loop;
 end loop;
 return new;
end $$;
revoke all on all functions in schema pontal_mora from public,anon,authenticated;
drop trigger if exists pontal_check_late_items on public.invoices;
create trigger pontal_check_late_items before insert or update of items on public.invoices
for each row execute function pontal_mora.check_items();

do $migration$
declare original text; changed text; f regprocedure;
begin
 original:=pg_get_functiondef('public.pontal_close_manual_month(text,jsonb,jsonb,jsonb)'::regprocedure);
 if position('lateFine' in original)=0 then
  changed:=replace(original,$a$'rounding_previous','rounding_deferred']$a$,$b$'rounding_previous','rounding_deferred','lateFine','lateInterest','lateIPCA']$b$);
  if changed=original then raise exception 'Confira as rubricas do fechamento manual';end if;
  execute changed;
 end if;
 original:=pg_get_functiondef('public.pontal_council_audit_source(jsonb,text)'::regprocedure);
 if position('pontal_late_terms' in original)=0 then
  changed:=replace(original,$a$jsonb_build_object('roundMonthlyInvoices',true)||jsonb_object_agg$a$,
    $b$jsonb_build_object('roundMonthlyInvoices',true,'late_fees',public.pontal_late_terms())||jsonb_object_agg$b$);
  if changed=original then raise exception 'Confira a origem da revisão fiscal';end if;
  execute changed;
 end if;
 -- Instalações sem integração de mensagens não têm as funções abaixo.
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on p.pronamespace=n.oid
    where n.nspname='pontal_wa' and p.proname in ('source','noon_source','dec18_source') loop
  original:=pg_get_functiondef(f);
  if position('lateFine' in original)>0 then continue;end if;
  changed:=replace(original,'i.issued_at,i.due_date,i.current_amount',
   $b$i.issued_at,i.due_date,(select coalesce(jsonb_agg(jsonb_build_object('code',v->>'code','amount',v->'amount')),'[]'::jsonb)
     from jsonb_array_elements(i.items) v where v->>'code' in ('lateFine','lateInterest','lateIPCA','rounding_deferred')) as items,i.current_amount$b$);
  if original=changed then raise exception 'Confira os dados de faturas nos lembretes';end if;
  execute changed;
 end loop;
end $migration$;
commit;
