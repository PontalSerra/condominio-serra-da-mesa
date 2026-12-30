-- A consulta é executada em nome do morador autenticado e só devolve dados consentidos.
create schema portal_pontal;
revoke all on schema portal_pontal from public, anon, authenticated;
grant usage on schema portal_pontal to authenticated;
create function portal_pontal.aniversarios_autorizados() returns table(nome text,dia int)
language sql stable security definer set search_path='' as $$
 select trim(p.full_name),extract(day from p.birth_date)::int
 from public.portal_web_aniversarios a join public.pontal_personal_profiles p on p.user_id=a.participante
 where (select auth.uid()) is not null and (select public.pontal_has_my_area())
 and extract(month from p.birth_date)=extract(month from now() at time zone 'America/Sao_Paulo')
 and nullif(trim(p.full_name),'') is not null
 and exists(select 1 from public.owners o where o.active and (o.login_user_id=a.participante or
    exists (select 1 from public.owner_members m where m.owner_id=o.id and m.user_id=a.participante)))
 order by 2,1
$$;
revoke all on function portal_pontal.aniversarios_autorizados() from public,anon,authenticated,service_role;
grant execute on function portal_pontal.aniversarios_autorizados() to authenticated;
create or replace function public.portal_web_festas() returns table(nome text,dia int)
language sql stable security invoker set search_path='' as $$
 select nome,dia from portal_pontal.aniversarios_autorizados();
$$;
revoke all on function public.portal_web_festas() from public,anon,authenticated,service_role;
grant execute on function public.portal_web_festas() to authenticated;
notify pgrst,'reload schema';
