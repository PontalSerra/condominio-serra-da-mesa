create function public.pontal_admin_map_ranches() returns table(user_id uuid, ranch_name text)
language sql stable security definer set search_path='' as $$
 select r.user_id, btrim(r.ranch_name) from pontal_private.ranch_names r
 where (select public.is_admin()) and r.no_name is not true and nullif(btrim(r.ranch_name),'') is not null
 and (exists (select 1 from public.owners o where o.login_user_id=r.user_id)
 or exists (select 1 from public.owner_members m where m.user_id=r.user_id and m.relationship='co_owner'));
$$;
revoke all on function public.pontal_admin_map_ranches() from public, anon;
grant execute on function public.pontal_admin_map_ranches() to authenticated;
