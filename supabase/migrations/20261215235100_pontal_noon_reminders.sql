-- Separate authorization for due reminders only. Keep the general batch paused.
create table pontal_wa.noon_control(singleton boolean primary key default true check(singleton), enabled boolean not null default false);
insert into pontal_wa.noon_control default values;
create table pontal_wa.noon_permission(
 owner_id uuid primary key, phone text not null unique, recorded_at timestamptz not null default clock_timestamp(),
 origin text not null default 'Verbal, informada pela administração. Apenas lembrete de vencimento.',
 revoked_at timestamptz, responsible uuid, owner_label text not null
);
alter table pontal_wa.noon_control enable row level security;
alter table pontal_wa.noon_permission enable row level security;
revoke all on pontal_wa.noon_permission,pontal_wa.noon_control from public,anon,authenticated;
create table pontal_wa.noon_holiday(day date primary key);
alter table pontal_wa.noon_holiday enable row level security;
revoke all on pontal_wa.noon_holiday from public,anon,authenticated;
-- Carnaval, sexta-feira da Paixão e Corpus Christi
insert into pontal_wa.noon_holiday select pascoa+d from (values (date '2026-4-5'),(date '2027-3-28'),(date '2028-4-16'),(date '2029-4-1'),(date '2030-4-21'),(date '2031-4-13'),(date '2032-3-28'),(date '2033-4-17'),(date '2034-4-9'),(date '2035-3-25'),(date '2036-4-13'),(date '2037-4-5'),(date '2038-4-25'),(date '2039-4-10'),(date '2040-4-1'),(date '2041-4-21'),(date '2042-4-6'),(date '2043-3-29'),(date '2044-4-17'),(date '2045-4-9')) p(pascoa) cross join unnest(array[-48,-47,-2,60]) d;
create function pontal_wa.noon_workday(dt date) returns boolean language sql stable set search_path='' as $$
select extract(isodow from dt)<=5 and to_char(dt,'MM-DD') not in ('01-01','04-21','05-01','09-07','10-12','11-02','11-15','11-20','12-25')
 and not exists (select from pontal_wa.noon_holiday where day=dt) $$;
create function pontal_wa.noon_calendar(dt date,out deadline date,out notify_on date) language plpgsql stable set search_path='' as $$
begin
 deadline:=dt;
 while not pontal_wa.noon_workday(deadline) loop deadline:=deadline+1; end loop;
 notify_on:=deadline-1;
 while not pontal_wa.noon_workday(notify_on) loop notify_on:=notify_on-1; end loop;
end $$;
-- No guessed phone numbers. Prefer the designated contact over an old administrative number.
create view pontal_wa.noon_directory as
with d as (
 select o.id owner_id,o.name owner_label,coalesce(o.billing_contact_user_id,o.login_user_id) user_id,
 coalesce(c.phone,case when coalesce(o.billing_contact_user_id,o.login_user_id) is null then pontal_wa.br_phone(o.whatsapp) end) phone,
 split_part(split_part(btrim(coalesce(c.full_name,o.name)),'/',1),' ',1) full_name
 from public.owners o left join pontal_wa.contacts c on c.owner_id=o.id where o.active and o.opening_balance_reviewed
)
select * from d where phone is not null and full_name<>'' and
not exists(select from public.owners o where o.active and o.id<>d.owner_id and pontal_wa.br_phone(o.whatsapp)=d.phone)
and not exists(select from d b where b.owner_id<>d.owner_id and b.phone=d.phone)
and not exists(select from public.pontal_personal_profiles p where pontal_wa.br_phone(p.phone)=d.phone and p.user_id is distinct from d.user_id);
revoke all on pontal_wa.noon_directory from public,anon,authenticated;
-- Freeze the approved owner/phone pairs at enrollment. Later edits never transfer verbal permission.
insert into pontal_wa.noon_permission(owner_id,phone,responsible,owner_label)
 select owner_id,phone,user_id,owner_label from pontal_wa.noon_directory d where not exists(
 select from pontal_wa.choices c where (c.phone=d.phone or c.owner_id=d.owner_id) and not c.allowed);
create function pontal_wa.noon_stop() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not new.allowed then update pontal_wa.noon_permission set revoked_at=clock_timestamp()
 where revoked_at is null and (owner_id=new.owner_id or phone=new.phone); end if;
 return new;
end $$;
create trigger noon_stop after insert on pontal_wa.choices for each row execute function pontal_wa.noon_stop();
-- Include unregistered recipients in the nine-digit opt-out lookup.
do $$
declare src text:=pg_get_functiondef('pontal_wa.run'::regproc);
 needle text:='and not exists(select from pontal_wa.choices where phone=f and allowed)';
begin
 if position(needle in src)=0 then raise exception 'Unexpected stop routine'; end if;
 execute replace(src,needle,needle||' and not exists(select from pontal_wa.noon_permission where phone=f)');
end $$;
create function pontal_wa.noon_list(dt date) returns table(
 owner_id uuid,user_id uuid,phone text,full_name text,source_id uuid,period_id text,kind text,dedup text,
 enrollment text,first_notice boolean,deadline date,notify_on date) language sql stable set search_path='' as $$
with eligible as (
select d.*,md5(concat_ws('|','noon',d.owner_id,d.phone,coalesce(c.consent_at,v.recorded_at))) tag
from pontal_wa.noon_directory d
left join pontal_wa.contacts c on c.owner_id=d.owner_id and c.phone=d.phone
left join pontal_wa.noon_permission v on v.owner_id=d.owner_id and v.phone=d.phone and v.revoked_at is null
 and v.responsible is not distinct from d.user_id and v.owner_label=d.owner_label
where (c.authorized or (v.owner_id is not null and not exists(
 select from pontal_wa.choices ch where ch.phone=d.phone and (not ch.allowed or ch.owner_id is distinct from d.owner_id))))
and not exists(select from pontal_wa.inbox ib where ib.handled_at is null and
 (ib.review_phone=d.phone or (ib.media_id is not null and ib.payment_id is null and ib.phone in (d.phone,left(d.phone,4)||substr(d.phone,6)))))
)
select e.owner_id,e.user_id,e.phone,e.full_name,i.id,i.period_id,'reminder',
 'reminder:'||e.owner_id||':'||i.period_id,e.tag,
 not exists(select from pontal_wa.dispatch x where x.enrollment=e.tag and x.state in ('read','delivered')),
 cal.deadline,cal.notify_on
from eligible e join public.invoices i on i.owner_id=e.owner_id join public.periods p on p.id=i.period_id
cross join lateral pontal_wa.noon_calendar(i.due_date) cal
where p.status='closed' and not p.revision_open and p.closed_at<=now() and i.issued_at<=now()
and i.due_date=p.due_date and i.due_date between dt+1 and dt+10 and cal.notify_on=dt
and not exists(select from public.whatsapp_log l where l.owner_id=e.owner_id and l.period_id=i.period_id and l.kind='reminder')
and not exists(select from pontal_wa.dispatch x where x.dedup='reminder:'||e.owner_id||':'||i.period_id
 or (x.kind='reminder' and x.phone=e.phone and x.period_id=i.period_id))
$$;
create function pontal_wa.noon_source(k text,dt date) returns jsonb language sql stable set search_path='' as $$
 select to_jsonb(j)||jsonb_build_object('today',dt,'data',jsonb_build_object(
 'owners',(select jsonb_agg(to_jsonb(x)) from (select id,opening_balance,opening_breakdown,opening_balance_source from public.owners where id=j.owner_id) x),
 'invoices',coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from (
   select i.id,i.owner_id,i.period_id,i.issued_at,i.due_date,i.current_amount-coalesce((select amount from public.invoice_deferrals d where d.id=i.id),0) as current_amount,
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
 ))
 from pontal_wa.noon_list(dt) j where j.dedup=k
$$;
revoke all on function pontal_wa.noon_source(text,date),pontal_wa.noon_list(date),pontal_wa.noon_stop(),pontal_wa.noon_calendar(date),pontal_wa.noon_workday(date) from public,anon,authenticated;
create or replace function public.pontal_noon(op text,arg jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare r pontal_wa.noon_runs; j jsonb; dt date; t timestamp:=clock_timestamp() at time zone 'America/Sao_Paulo'; slot uuid; mk text:=to_char(t,'YYYY-MM');
begin
 if current_setting('role',true) is distinct from 'service_role' or auth.uid() is not null then raise exception 'restricted'; end if;
 if op='begin' then
 update pontal_wa.noon_runs set challenge=null where id=(arg->>'id')::uuid and challenge=sha256(convert_to(arg->>'nonce','UTF8')) and created_at>now()-interval '2 minutes' returning * into r;
 if not found then return null; end if;
 return jsonb_build_object('preview',r.preview);
 elsif op='report' then
 update pontal_wa.noon_runs set report=arg->'report' where id=(arg->>'id')::uuid and challenge is null and report is null;
 return to_jsonb(found);
 end if;
 select * into r from pontal_wa.noon_runs where id=(arg->>'id')::uuid and challenge is null and report is null and created_at>now()-interval '2 minutes';
 if not found then return null; end if;
 dt:=t::date;
 if r.preview then
  if op='reserve' then return '{"skip":"preview"}'; end if;
  select min(cal.notify_on) into dt from public.periods p cross join lateral pontal_wa.noon_calendar(p.due_date) cal
  where p.status='closed' and not p.revision_open and cal.notify_on>=t::date;
 else
  if op='reserve' then perform 1 from pontal_wa.noon_control where singleton for update; end if;
  if t::time not between time '12:00' and time '12:09:59' or not exists(select from pontal_wa.noon_control where enabled)
    or exists(select from pontal_wa.events e join pontal_wa.dispatch x on x.id=e.dispatch_id where x.kind='reminder' and lower(e.category) in ('marketing','authentication','authentication_international')) then
    if op='jobs' then return '[]'; end if;
    return '{"skip":"paused"}';
  end if;
 end if;
 if op='jobs' then return coalesce((select jsonb_agg(dedup order by dedup) from pontal_wa.noon_list(dt)),'[]'::jsonb); end if;
 if op='reserve' then
  perform 1 from pontal_wa.settings where singleton for update;
  perform 1 from public.owners o where o.id=(select l.owner_id from pontal_wa.noon_list(dt) l where l.dedup=arg->>'key') for update;
 end if;
 j:=pontal_wa.noon_source(arg->>'key',dt);
 if op='source' then return j||jsonb_build_object('version',md5(j::text)); end if;
 if op='reserve' then
  if j is null or md5(j::text) is distinct from arg->>'version' or j->>'kind'<>'reminder' then return '{"skip":"changed"}'; end if;
  if (select coalesce(sum(mills),0) from pontal_wa.dispatch where month_key=mk and kind='reminder')+35>1090 then return '{"skip":"budget"}'; end if;
  insert into pontal_wa.dispatch(dedup,kind,owner_id,period_id,source_id,recipient_id,phone,month_key,enrollment)
  values(j->>'dedup','reminder',(j->>'owner_id')::uuid,j->>'period_id',(j->>'source_id')::uuid,(j->>'user_id')::uuid,j->>'phone',mk,j->>'enrollment')
  on conflict (dedup) do nothing returning id into slot;
  if not found then return '{"skip":"duplicate"}'; end if;
  return jsonb_build_object('id',slot,'phone',j->>'phone');
 end if;
 return null;
end $$;
