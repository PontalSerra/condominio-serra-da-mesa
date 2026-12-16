-- Called at 15:00 UTC (12:00 Brasília). No batch outside the reminder date.
create function pontal_wa.noon_tick() returns void language plpgsql security definer set search_path='' as $$
declare t timestamp:=clock_timestamp() at time zone 'America/Sao_Paulo';
begin
 if t::time not between time '12:00' and time '12:09:59' or not pontal_wa.noon_workday(t::date) then return; end if;
 if not exists(select from pontal_wa.noon_control where enabled) then return; end if;
 if not pg_try_advisory_xact_lock(hashtext('pontal-wa-noon')) then return; end if;
 if exists(select from pontal_wa.noon_runs where not preview and created_at>now()-interval '2 minutes') then return; end if;
 if exists(select from pontal_wa.noon_list(t::date)) then perform pontal_wa.noon_start(false); end if;
end $$;
revoke all on function pontal_wa.noon_tick() from public,anon,authenticated;
do $$
begin
 if not exists(select from pontal_wa.noon_calendar(date '2026-12-20') where notify_on='2026-12-18' and deadline='2026-12-21')
 or not exists(select from pontal_wa.noon_calendar(date '2027-01-20') where notify_on='2027-01-19')
 or exists(select from pontal_wa.noon_list('2026-12-20'))
 or has_function_privilege('anon','public.pontal_noon(text,jsonb)','execute')
 or has_function_privilege('authenticated','public.pontal_noon(text,jsonb)','execute')
 or not exists(select from pontal_wa.noon_runs where preview and report->>'currency'='BRL' and (report->>'eligible')::int>0 and not report?'incomplete')
 then raise exception 'Invalid check'; end if;
end $$;
select cron.schedule('pontal-lembrete-dia-util','0 15 * * 1-5','select pontal_wa.noon_tick()');
update pontal_wa.noon_control set enabled=true where singleton;