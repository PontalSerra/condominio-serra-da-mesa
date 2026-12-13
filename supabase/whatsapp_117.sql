-- Pontal 117. Cada etapa de ativação exige configuração independente no servidor.
begin;
create schema if not exists pontal_wa;
revoke all on schema pontal_wa from public, anon, authenticated;
grant usage on schema pontal_wa to service_role;

create table if not exists pontal_wa.settings (
 singleton boolean primary key default true check(singleton),
 live_from timestamptz, paused boolean not null default true
);
insert into pontal_wa.settings(singleton) values(true) on conflict do nothing;

-- Autorizações recebidas do próprio telefone, vinculadas ao responsável vigente.
create table if not exists pontal_wa.choices (
 event_id text primary key, phone text not null, owner_id uuid, user_id uuid,
 allowed boolean not null, happened_at timestamptz not null, recorded_at timestamptz default now()
);
create index if not exists wa_choices_by_phone on pontal_wa.choices(phone,happened_at desc);
create table if not exists pontal_wa.dispatch (
 id uuid primary key default gen_random_uuid(), dedup text not null unique,
 kind text not null check(kind in ('invoice','reminder','payment','pilot')),
 owner_id uuid, period_id text, source_id uuid, recipient_id uuid, operator_id uuid,
 phone text not null, created_at timestamptz not null default now(),
 month_key text not null, mills integer not null default 35 check(mills=35),
 state text not null default 'reserved' check(state in
 ('reserved','uncertain','accepted','sent','delivered','read','failed')),
 provider_id text unique, error_code text, updated_at timestamptz not null default now()
);
create index if not exists wa_by_month on pontal_wa.dispatch(month_key);
create table if not exists pontal_wa.events (
 event_id text primary key, dispatch_id uuid references pontal_wa.dispatch(id),
 status text not null, category text, billable boolean, received_at timestamptz default now()
);
create table if not exists pontal_wa.inbox (
 event_id text primary key, body text not null, phone text not null, received_at timestamptz default now(),
 handled_at timestamptz, handled_by uuid
);
alter table pontal_wa.inbox add column if not exists media_id text,
 add column if not exists media_type text;
alter table pontal_wa.inbox add column if not exists review_phone text;
-- 121: um comprovante por recebimento.
alter table pontal_wa.inbox add column if not exists payment_id uuid references public.payments(id);
create unique index if not exists wa_payment_once on pontal_wa.inbox(payment_id) where payment_id is not null;
alter table pontal_wa.dispatch drop constraint if exists dispatch_kind_check;
alter table pontal_wa.dispatch add constraint dispatch_kind_check check(kind in ('invoice','reminder','payment','pilot','personal'));
alter table pontal_wa.choices add column if not exists operator_id uuid;
alter table pontal_wa.dispatch add column if not exists enrollment text;
create index if not exists wa_review_pending on pontal_wa.inbox(review_phone) where handled_at is null;
create index if not exists wa_enrollment on pontal_wa.dispatch(enrollment,state);
do $$ declare t text;
begin
 foreach t in array array['settings','choices','dispatch','events','inbox'] loop
   execute format('alter table pontal_wa.%I enable row level security',t);
   execute format('drop policy if exists wa_sem_acesso_direto on pontal_wa.%I',t);
   execute format('create policy wa_sem_acesso_direto on pontal_wa.%I as restrictive for all to public using(false) with check(false)',t);
   execute format('revoke all on pontal_wa.%I from public, anon, authenticated',t);
   execute format('revoke all on pontal_wa.%I from service_role',t);
 end loop;
end $$;

create or replace function pontal_wa.br_phone(v text) returns text language sql immutable
set search_path='' as $$
 select case when d ~ '^55[1-9][0-9]9[0-9]{8}$' then d
             when d ~ '^[1-9][0-9]9[0-9]{8}$' then '55'||d end
 from (select regexp_replace(v,'[^0-9]','','g') d) n
$$;

-- Contato único, adulto, confirmado e ainda vinculado ao cadastro.
create or replace view pontal_wa.contacts with(security_invoker=true) as
with candidates as (
 select o.id owner_id,p.user_id,p.full_name, pontal_wa.br_phone(p.phone) phone
 from public.owners o
 join public.pontal_personal_profiles p on p.user_id=coalesce(o.billing_contact_user_id,o.login_user_id)
 join auth.users u on u.id=p.user_id
 where o.active and o.opening_balance_reviewed is true and u.email_confirmed_at is not null
 and p.birth_date <= (now() at time zone 'America/Sao_Paulo')::date - interval '18 years'
 and (p.user_id=o.login_user_id or exists(select 1 from public.owner_members m
      where m.user_id=p.user_id and m.owner_id=o.id))
), counted as (select *, count(*) over(partition by phone) n from candidates where phone is not null)
select c.owner_id,c.user_id,c.phone,c.full_name,a.happened_at consent_at,
 coalesce(a.allowed and a.owner_id=c.owner_id and a.user_id=c.user_id,false) authorized
from counted c left join lateral (
 select * from pontal_wa.choices where phone=c.phone order by happened_at desc,allowed asc,recorded_at desc limit 1
) a on true where c.n=1;

-- Eventos financeiros já confirmados, sem disparo retroativo ao ligar o serviço.
create or replace view pontal_wa.candidates with(security_invoker=true) as
with clock as (select live_from, now() at time zone 'America/Sao_Paulo' dt from pontal_wa.settings
 where live_from<=now() and not paused),
subscribed as (
 select c.*,k.dt,greatest(k.live_from,c.consent_at,now()-interval '24 hours') since,
  (select md5(a.event_id) from pontal_wa.choices a where a.phone=c.phone
    and a.user_id=c.user_id and a.owner_id=c.owner_id and a.allowed
    and not exists(select from pontal_wa.choices b where b.phone=a.phone
      and b.happened_at>=a.happened_at and (not b.allowed or b.user_id is distinct from a.user_id
       or b.owner_id is distinct from a.owner_id))
    order by a.happened_at,a.recorded_at,a.event_id limit 1) as enrollment
 from pontal_wa.contacts c cross join clock k where c.authorized
  and not exists(select from pontal_wa.inbox i where i.review_phone=c.phone and i.handled_at is null)
), eligible as (
 select s.*,prior.delivered is not true as first_notice from subscribed s
 cross join lateral (
  select bool_or(d.state in ('delivered','read')) delivered,
         bool_or(d.state in ('reserved','uncertain','accepted','sent')) waiting
  from pontal_wa.dispatch d where d.enrollment=s.enrollment and d.kind<>'pilot'
 ) prior where s.enrollment is not null and (prior.delivered or prior.waiting is not true)
), jobs as (
 select c.owner_id,c.user_id,c.phone,c.full_name,i.id source_id,i.period_id,
   v.kind, v.kind||':'||c.owner_id||':'||i.period_id dedup
 from eligible c join public.invoices i on i.owner_id=c.owner_id
 join public.periods p on p.id=i.period_id
 cross join (values ('invoice'),('reminder')) v(kind)
 where p.status='closed' and not p.revision_open and i.issued_at<=now()
   and p.closed_at<=now() and i.due_date=p.due_date and i.due_date>=c.dt::date
   and ((v.kind='invoice' and p.closed_at>=c.since and i.issued_at>=c.since)
     or (v.kind='reminder' and i.due_date=c.dt::date+1
       and ((extract(day from i.due_date)=20 and (i.due_date<date '2027-01-01' or extract(isodow from i.due_date) between 1 and 5))
         or (i.due_date>=date '2027-01-01' and extract(day from i.due_date) in (21,22) and extract(isodow from i.due_date)=1))
       and extract(hour from c.dt) between 8 and 19 and p.closed_at<c.dt::date at time zone 'America/Sao_Paulo'))
   and not exists(select 1 from public.whatsapp_log l where l.owner_id=i.owner_id
     and l.period_id=i.period_id and l.kind=v.kind)
 union all
 select c.owner_id,c.user_id,c.phone,c.full_name,p.id,null,'payment','payment:'||p.id
 from eligible c join public.payments p on p.owner_id=c.owner_id
 where p.created_at between c.since and now() and p.paid_at<=c.dt::date
   and not exists(select 1 from public.historical_payment_links h where h.payment_id=p.id)
   and not exists(select 1 from public.payment_adjustments a where a.payment_id=p.id)
)
select j.*,c.enrollment,c.first_notice from jobs j join eligible c using(owner_id,user_id,phone)
 where not exists(select 1 from pontal_wa.dispatch d where d.dedup=j.dedup);

-- Apenas as colunas necessárias ao mesmo ownerLedger usado na interface.
-- 103. Somente o próprio técnico recebe o título, inclusive em lembretes compartilhados no app.
create or replace view pontal_wa.personal with(security_invoker=true) as
select i.id source_id,i.author user_id,c.phone,c.owner_id,'personal'::text kind,i.title,
 k.dt::date today,'personal:'||i.id||':'||k.dt::date as dedup
from pontal_alertas.items i join public.pontal_technical_admins t on t.user_id=i.author
join pontal_wa.contacts c on c.user_id=i.author
cross join (select now() at time zone 'America/Sao_Paulo' dt from pontal_wa.settings
 where not paused and live_from<=now()) k
where i.enabled and i.whatsapp and i.mode<>'popup' and i.author=any(i.recipients)
 and extract(hour from k.dt) between 8 and 19
 and pontal_alertas.occurrence(i.mode,i.starts_on,k.dt::date)=k.dt::date
 and (c.consent_at is null or c.authorized)
 and not exists(select from pontal_wa.inbox b where b.review_phone=c.phone and b.handled_at is null)
 and not exists(select from pontal_alertas.whatsapp_delivery w where w.item=i.id and w.occurrence=k.dt::date)
 and not exists(select from pontal_wa.dispatch d where d.dedup='personal:'||i.id||':'||k.dt::date);

-- Identificação indicativa. Vínculos ambíguos exigem seleção manual.
create or replace function pontal_wa.suggest_owner(sender text) returns uuid language sql stable set search_path='' as $$
 select c.owner_id from pontal_wa.contacts c
 where c.phone=case when sender ~ '^55[1-9][0-9][6-9][0-9]{7}$' then left(sender,4)||'9'||substr(sender,5) else pontal_wa.br_phone(sender) end
 and not exists(select from public.pontal_personal_profiles pp where pp.user_id<>c.user_id and
  (pontal_wa.br_phone(pp.phone)=c.phone or regexp_replace(pp.phone,'[^0-9]','','g') in (sender,substr(sender,3))))
 and not exists(select from public.owners o where o.id<>c.owner_id and o.active and pontal_wa.br_phone(o.whatsapp)=c.phone)
$$;
revoke all on function pontal_wa.suggest_owner(text) from public,anon,authenticated,service_role;
revoke all on pontal_wa.personal from public,anon,authenticated,service_role;

create or replace function pontal_wa.source(k text) returns jsonb language sql stable set search_path='' as $$
 select to_jsonb(j)||jsonb_build_object(
 'today', (now() at time zone 'America/Sao_Paulo')::date,
 'data',jsonb_build_object(
 'owners',(select jsonb_agg(to_jsonb(x)) from (select id,opening_balance,opening_breakdown,opening_balance_source from public.owners where id=j.owner_id) x),
 'invoices',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from (
   select i.id,i.owner_id,i.period_id,i.issued_at,i.due_date,i.current_amount,
     (p.revision_open or p.status<>'closed') as under_review,
     jsonb_build_object('imported_debt_id',i.snapshot->'imported_debt_id') snapshot
   from public.invoices i join public.periods p on p.id=i.period_id where i.owner_id=j.owner_id) x),'[]'),
 'payments',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from (
   select id,owner_id,amount,paid_at,debt_targets from public.payments where owner_id=j.owner_id) x),'[]'),
 'payment_adjustments',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from (
   select id,payment_id,owner_id,effective_on,amount from public.payment_adjustments where owner_id=j.owner_id) x),'[]'),
 'historical_invoices',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from (
   select id,owner_id,period_id,original_amount,remaining_amount,due_date,paid_date from public.historical_invoices where owner_id=j.owner_id) x),'[]'),
 'historical_payment_links',coalesce((select jsonb_agg(to_jsonb(x) order by x.payment_id) from (
   select payment_id,allocations from public.historical_payment_links where owner_id=j.owner_id) x),'[]')
 )) from pontal_wa.candidates j where j.dedup=k
 union all select to_jsonb(a) from pontal_wa.personal a where a.dedup=k
$$;
-- O serviço não recebe leitura direta de cadastros, CPF ou tabelas financeiras.
-- A chamada do PostgREST tem SET LOCAL ROLE service_role, sem usuário pessoal.
create or replace function pontal_wa.run(op text, arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 j jsonb; msg pontal_wa.dispatch; c pontal_wa.contacts; f text; label text; key_id text;
 ts timestamptz; price integer; mk text:=to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM');
 who uuid:=(arg->>'actor')::uuid;
 valid_proof boolean:=coalesce((arg->>'media') ~ '^[0-9]{1,32}$' and arg->>'mime' in ('application/pdf','image/png','image/jpeg'),false);
begin
 if current_setting('role',true) is distinct from 'service_role' or auth.uid() is not null then
   raise exception 'Acesso restrito' using errcode='42501';
 end if;
 if op='roles' then
  return jsonb_build_object('admin',exists(select from public.app_admins where user_id=who),
   'technical',exists(select from public.pontal_technical_admins where user_id=who));
 elsif op='summary' then
  if coalesce(arg->>'month','') ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then mk:=arg->>'month'; end if;
  return jsonb_build_object('month',mk,'paused',(select paused from pontal_wa.settings),
    'enabled',(select coalesce(live_from<=now(),false) and not paused from pontal_wa.settings),
    'authorized',(select count(*) from pontal_wa.contacts where authorized),
    'pilot',(select state from pontal_wa.dispatch where kind='pilot' and dedup='pilot:1'),
    'stats',coalesce((select jsonb_agg(to_jsonb(z)) from (select kind,state,count(*) qty,sum(mills) mills,
       count(*) filter(where free_delivery) free_qty,coalesce(sum(mills) filter(where not free_delivery),0) estimated_mills
     from (select d.*,coalesce((select not bool_or(e.billable) from pontal_wa.events e
        where e.dispatch_id=d.id and e.status in ('sent','delivered','read')),false)
        and d.state in ('delivered','read') as free_delivery from pontal_wa.dispatch d where month_key=mk) x
     group by kind,state) z),'[]'),
    'inbox',coalesce((select jsonb_agg(to_jsonb(z)) from (select event_id,phone,body,received_at,review_phone is not null as review,
      payment_id,pontal_wa.suggest_owner(phone) as suggested_owner,
      case when media_id is not null and received_at>now()-interval '7 days' then media_type end as attachment
      from pontal_wa.inbox where handled_at is null order by (review_phone is not null) desc,received_at limit 30) z),'[]'));
 elsif op='media' then
  return (select jsonb_build_object('media',media_id,'mime',media_type) from pontal_wa.inbox
   where event_id=arg->>'id' and handled_at is null and media_id is not null
     and received_at>now()-interval '7 days' and exists(select from public.app_admins where user_id=who));
 elsif op='stop' then
  if not exists(select from public.app_admins where user_id=who) then return 'false'; end if;
  perform 1 from pontal_wa.settings where singleton for update;
  if arg->>'id' is not null then
   select review_phone into f from pontal_wa.inbox where event_id=arg->>'id' and handled_at is null for update;
  else
   f:=pontal_wa.br_phone(arg->>'phone');
  end if;
  if f is null then return 'false'; end if;
  select * into c from pontal_wa.contacts where phone=f;
  if not exists(select from pontal_wa.choices where phone=f and allowed)
     and not exists(select from pontal_wa.dispatch where phone=f and kind='personal') then return 'false'; end if;
  insert into pontal_wa.choices(event_id,phone,owner_id,user_id,allowed,happened_at,operator_id)
   values('admin:'||gen_random_uuid(),f,c.owner_id,c.user_id,false,clock_timestamp(),who);
  update pontal_wa.inbox set review_phone=null where review_phone=f and handled_at is null;
  return 'true';
 elsif op='ack' then
  update pontal_wa.inbox set handled_at=now(),handled_by=who,media_id=null,media_type=null where event_id=arg->>'id'
    and (review_phone is null or arg->>'decision'='not_opt_out')
    and (payment_id is null or exists(select from storage.objects s where s.bucket_id='payment-proofs' and s.name=payment_id::text||'/banco'))
    and handled_at is null and exists(select from public.app_admins where user_id=who);
  return to_jsonb(found);
 elsif op='jobs' then
  return coalesce((select jsonb_agg(dedup order by dedup) from (select dedup from pontal_wa.candidates union all select dedup from pontal_wa.personal) z),'[]'::jsonb);
 elsif op='source' then
  j:=pontal_wa.source(arg->>'key');
  return case when j is null then null else j||jsonb_build_object('version',md5(j::text)) end;
 elsif op='reserve' then
  -- Uma única trava serializa o orçamento e a deduplicação entre execuções simultâneas.
  perform 1 from pontal_wa.settings where singleton and not paused for update;
  if not found then return '{"skip":"paused"}'; end if;
  key_id:=arg->>'key';
  if key_id='pilot:1' then
    select pontal_wa.br_phone(p.phone) into f from public.pontal_technical_admins t
    join public.pontal_personal_profiles p using(user_id) where t.user_id=who;
    if f is null or f is distinct from (arg->>'phone') then return '{"skip":"recipient"}'; end if;
    j:=jsonb_build_object('kind','pilot','phone',f,'user_id',who);
  else
    j:=pontal_wa.source(key_id);
    if j is null or md5(j::text) is distinct from (arg->>'version') then return '{"skip":"changed"}'; end if;
  end if;
  select coalesce(sum(mills),0) into price from pontal_wa.dispatch where month_key=mk;
  if price+35>10000 then return '{"skip":"budget"}'; end if;
  insert into pontal_wa.dispatch(dedup,kind,owner_id,period_id,source_id,recipient_id,operator_id,phone,month_key,enrollment)
  values(key_id,j->>'kind',(j->>'owner_id')::uuid,j->>'period_id',(j->>'source_id')::uuid,
    (j->>'user_id')::uuid,who,j->>'phone',mk,j->>'enrollment') on conflict(dedup) do nothing returning * into msg;
  if not found then return '{"skip":"duplicate"}'; end if;
  return jsonb_build_object('id',msg.id,'phone',msg.phone,'warn',price+35>=7000);
 elsif op='inbound' then
  perform 1 from pontal_wa.settings where singleton for update;
  f:=pontal_wa.br_phone(arg->>'phone');
  label:=upper(btrim(arg->>'body',E' \t\r\n'));
  if arg->>'stop'='true' then label:='SAIR'; end if;
  -- O número curto só pode interromper avisos. Nunca concede autorização.
  if f is null and label in ('SAIR','STOP','CANCELAR')
     and (arg->>'phone') ~ '^55[1-9][0-9][6-9][0-9]{7}$' then
   f:=left(arg->>'phone',4)||'9'||substr(arg->>'phone',5);
   if not exists(select from pontal_wa.contacts where phone=f)
      and not exists(select from pontal_wa.choices where phone=f and allowed)
   then return 'false'; end if;
  end if;
  if label in ('SAIR','STOP','CANCELAR','AUTORIZO PONTAL') then
   if f is null then return 'false'; end if;
   ts:=to_timestamp((arg->>'time')::bigint);
   if ts is null or ts>now()+interval '5 minutes' then return 'false'; end if;
   select * into c from pontal_wa.contacts where phone=f;
   if label='AUTORIZO PONTAL' and ((select paused from pontal_wa.settings) or c.user_id is null or ts<now()-interval '15 minutes') then return 'false'; end if;
   insert into pontal_wa.choices(event_id,phone,owner_id,user_id,allowed,happened_at)
   values(arg->>'id',f,c.owner_id,c.user_id,label='AUTORIZO PONTAL',ts) on conflict do nothing;
   if found and label<>'AUTORIZO PONTAL' and (c.consent_at is null or ts>=c.consent_at) then
    update pontal_wa.inbox set review_phone=null where review_phone=f and handled_at is null;
   end if;
  else
   if f is null then
    -- Apenas para a caixa de entrada. Preservar o remetente literal, sem inferir identidade.
    f:=arg->>'phone';
    if f is null or f !~ '^55[1-9][0-9][6-9][0-9]{7}$'
       or (not exists (select 1 from pontal_wa.contacts ct where ct.phone=left(f,4)||'9'||substr(f,5)) and not valid_proof)
       or exists (select 1 from public.pontal_personal_profiles pp
                  where regexp_replace(pp.phone,'[^0-9]','','g') in (f,substr(f,3)))
    then return 'false'; end if;
   elsif not valid_proof and not exists (select 1 from pontal_wa.contacts where phone=f)
      and not exists (select 1 from pontal_wa.dispatch where phone=f) then return 'false'; end if;
   select * into c from pontal_wa.contacts ct where (ct.authorized or (ct.consent_at is null and
    exists(select from pontal_wa.dispatch d where d.kind='personal' and d.phone=ct.phone and d.recipient_id=ct.user_id))) and phone=
    case when length(f)=12 then left(f,4)||'9'||substr(f,5) else f end;
   if valid_proof then
    insert into pontal_wa.inbox(event_id,phone,body,media_id,media_type,review_phone)
    values(arg->>'id',f,left('Anexo recebido. '||coalesce(arg->>'caption',''),2000),arg->>'media',arg->>'mime',c.phone)
    on conflict do nothing;
   else
    insert into pontal_wa.inbox(event_id,phone,body,review_phone)
    values(arg->>'id',f,left(coalesce(arg->>'body','Anexo ou mensagem sem texto'),2000),c.phone) on conflict do nothing;
   end if;
  end if;
  return 'true';
 elsif op='status' then
  label:=arg->>'state';
  if label is null or label not in ('accepted','uncertain','sent','delivered','read','failed') then return 'false'; end if;
  select * into msg from pontal_wa.dispatch where
    (id::text=arg->>'id' or provider_id=arg->>'provider')
    and (provider_id is null or arg->>'provider' is null or provider_id=arg->>'provider')
    and (arg->>'phone' is null or phone=arg->>'phone') for update;
  if not found then return 'false'; end if;
  insert into pontal_wa.events(event_id,dispatch_id,status,category,billable)
   values(msg.id||':'||label,msg.id,label,arg->>'category',(arg->>'billable')::boolean) on conflict do nothing;
  if lower(arg->>'category') in ('marketing','authentication','authentication_international') then
    update pontal_wa.settings set paused=true;
  end if;
  update pontal_wa.dispatch set provider_id=coalesce(provider_id,arg->>'provider'),
   state=case when array_position(array['reserved','uncertain','accepted','sent','failed','delivered','read'],label)
      >array_position(array['reserved','uncertain','accepted','sent','failed','delivered','read'],state)
     then label else state end,
   error_code=coalesce(error_code,left(arg->>'code',30)),updated_at=now()
  where id=msg.id returning * into msg;
  if msg.kind in ('invoice','reminder') and msg.state in ('accepted','sent','delivered','read') and msg.provider_id is not null then
    insert into public.whatsapp_log(owner_id,period_id,kind,provider_message_id)
     values(msg.owner_id,msg.period_id,msg.kind,msg.provider_id) on conflict do nothing;
  end if;
  return 'true';
 end if;
 raise exception 'Operação inválida';
end $$;
revoke all on all functions in schema pontal_wa from public,anon,authenticated,service_role;
grant execute on function pontal_wa.run(text,jsonb) to service_role;
create or replace function public.pontal_wa_run(op text, arg jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select pontal_wa.run(op,arg)
$$;
revoke all on function public.pontal_wa_run(text,jsonb) from public,anon,authenticated;
grant execute on function public.pontal_wa_run(text,jsonb) to service_role;
commit;
