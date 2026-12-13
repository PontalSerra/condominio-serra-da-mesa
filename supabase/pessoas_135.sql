-- A ficha usa as contas reais. Acesso ao painel não é cargo na gestão.
begin;
create schema if not exists pontal_people;
revoke all on schema pontal_people from public,anon,authenticated;
grant usage on schema pontal_people to authenticated;

-- Mandatos são preservados por competência e postos têm pontal_board_history.
-- A composição inicial também precisa preservar a conta substituída.
create table if not exists pontal_people.seat_changes(
 id bigint generated always as identity primary key,
 seat integer not null, account_id uuid not null, recorded_at timestamptz,
 changed_at timestamptz not null default now()
);
alter table pontal_people.seat_changes enable row level security;
revoke all on pontal_people.seat_changes from public,anon,authenticated;
create or replace function pontal_people.remember_seat() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if old.account_id is not null and (tg_op='DELETE' or old.account_id is distinct from new.account_id) then
  insert into pontal_people.seat_changes(seat,account_id,recorded_at)
   values(old.seat,old.account_id,coalesce(old.updated_at,old.registered_at));
 end if;
 return null;
end $$;
revoke all on function pontal_people.remember_seat() from public,anon,authenticated;
create or replace trigger people_seat_history after update of account_id or delete on public.pontal_initial_council_members
 for each row execute function pontal_people.remember_seat();

create or replace function pontal_people.directory() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d date:=(now() at time zone 'America/Sao_Paulo')::date; positions jsonb; choices jsonb;
begin
 if auth.uid() is null or public.is_admin() is not true then
  raise exception 'Área administrativa' using errcode='42501';
 end if;
 with terms as (
  select t.syndic_account_id uid,'Síndico' as title,t.starts_on,t.ends_on from public.pontal_management_terms t where t.kind<>'council'
  union all
  select unnest(t.council_accounts),'Conselho Fiscal',t.starts_on,t.ends_on from public.pontal_management_terms t where t.kind<>'syndic'
 ), records(uid,title,state,started,ended) as (
  select uid,title,case when starts_on>d then 'future' when ends_on<=d then 'past' else 'current' end,starts_on,ends_on-1 from terms
  union all
  select account_id,title,'post',(updated_at at time zone 'America/Sao_Paulo')::date,null from public.pontal_board_posts
  union all
  select account_id,'Conselho Fiscal · composição inicial',
    case when exists(select 1 from public.pontal_management_terms where kind<>'syndic' and starts_on<=d) then 'initial' else 'post' end,
    (coalesce(updated_at,registered_at) at time zone 'America/Sao_Paulo')::date,null from public.pontal_initial_council_members
  union all
  select (previous_entry->>'account_id')::uuid,coalesce(previous_entry->>'title','Conselho Fiscal · composição inicial'),'changed',
   null,(changed_at at time zone 'America/Sao_Paulo')::date from public.pontal_board_history
   where previous_entry->>'account_id' is not null and (previous_entry->>'account_id' is distinct from new_entry->>'account_id'
     or previous_entry->>'title' is distinct from new_entry->>'title')
  union all
  select account_id,'Conselho Fiscal · composição inicial','changed',null,(changed_at at time zone 'America/Sao_Paulo')::date from pontal_people.seat_changes
 )
 select coalesce(jsonb_agg(jsonb_build_object('user_id',r.uid,'name',p.full_name,'title',r.title,'state',r.state,
  'start',r.started,'end',r.ended) order by coalesce(r.ended,r.started) desc),'[]'::jsonb) into positions
 from records r left join public.pontal_personal_profiles p on p.user_id=r.uid where r.uid is not null;
 select coalesce(jsonb_agg(jsonb_build_object('owner',c.owner_id,'user',c.user_id,'state',
  case when c.authorized then 'yes' when c.consent_at is null then 'ask' else 'no' end,
  'review',exists(select 1 from pontal_wa.inbox i where i.review_phone=c.phone and i.handled_at is null))),'[]'::jsonb)
 into choices from pontal_wa.contacts c;
 return jsonb_build_object('positions',positions,'choices',choices,'paused',
  not exists(select 1 from pontal_wa.settings where singleton and paused is false and live_from<=now()));
end $$;
revoke all on function pontal_people.directory() from public,anon,authenticated;
grant execute on function pontal_people.directory() to authenticated;
create or replace function public.pontal_people_directory() returns jsonb
language sql stable security invoker set search_path='' as $$select pontal_people.directory()$$;
revoke all on function public.pontal_people_directory() from public,anon,authenticated;
grant execute on function public.pontal_people_directory() to authenticated;
commit;
