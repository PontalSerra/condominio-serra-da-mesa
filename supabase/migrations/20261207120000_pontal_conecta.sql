-- Pontal Conecta, primeira etapa: dados sociais isolados, sem anexos.
begin;
-- Pilot is closed by default; only a private allowlist can enable it.
create table pontal_private.conecta_pilot_users (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(char_length(btrim(display_name)) between 2 and 100)
);
alter table pontal_private.conecta_pilot_users enable row level security;
revoke all on pontal_private.conecta_pilot_users from public,anon,authenticated;
create function pontal_private.conecta_access() returns boolean
language sql stable set search_path='' as $$
 select auth.uid() is not null and public.pontal_can_refer_professionals() is true
 and exists(select 1 from pontal_private.conecta_pilot_users p where p.user_id=auth.uid());
$$;
revoke all on function pontal_private.conecta_access() from public,anon,authenticated;
create function public.pontal_conecta_pilot_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select pontal_private.conecta_access();
$$;
revoke all on function public.pontal_conecta_pilot_enabled() from public,anon;
grant execute on function public.pontal_conecta_pilot_enabled() to authenticated;
create view pontal_private.conecta_identity with (security_invoker=true) as
 select p.user_id,coalesce(d.display_name,p.display_name) display_name,coalesce(d.share_whatsapp,false) share_whatsapp
 from pontal_private.conecta_pilot_users p left join pontal_private.resident_directory d on d.user_id=p.user_id;
revoke all on pontal_private.conecta_identity from public,anon,authenticated;
create table pontal_private.conecta_presence (
 user_id uuid primary key references auth.users(id) on delete cascade,
 status text not null check(status in ('here','going','returning')),
 updated_at timestamptz not null default now(),
 expires_at timestamptz not null
);
create table pontal_private.conecta_posts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('mural','ajuda','oferta','classificado','evento','perdido')),
 body text not null check(char_length(btrim(body)) between 1 and 1500),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '30 days')
);
create table pontal_private.conecta_comments (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references pontal_private.conecta_posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(btrim(body)) between 1 and 500),
 created_at timestamptz not null default now()
);
create table pontal_private.conecta_likes (
 post_id uuid not null references pontal_private.conecta_posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 primary key(post_id,user_id)
);
create table pontal_private.conecta_reports (
 post_id uuid not null references pontal_private.conecta_posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(post_id,user_id)
);
create index conecta_posts_recent on pontal_private.conecta_posts(created_at desc);
create index conecta_comments_post on pontal_private.conecta_comments(post_id,created_at);
alter table pontal_private.conecta_presence enable row level security;
alter table pontal_private.conecta_posts enable row level security;
alter table pontal_private.conecta_comments enable row level security;
alter table pontal_private.conecta_likes enable row level security;
alter table pontal_private.conecta_reports enable row level security;
revoke all on pontal_private.conecta_presence,pontal_private.conecta_posts,pontal_private.conecta_comments,pontal_private.conecta_likes,pontal_private.conecta_reports from public,anon,authenticated;

create function public.pontal_conecta_read() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); manager boolean;
begin
 if uid is null or pontal_private.conecta_access() is not true then raise exception 'Acesso restrito.' using errcode='42501'; end if;
 manager:=public.is_admin();
 return jsonb_build_object(
 'can_publish',pontal_private.resident_directory_can_publish(uid) and exists(select 1 from pontal_private.conecta_identity d where d.user_id=uid),
 'mine',(select s.status from pontal_private.conecta_presence s where s.user_id=uid and s.expires_at>now()),
 'presence',coalesce((select jsonb_agg(jsonb_build_object('name',d.display_name,'status',s.status,'updated_at',s.updated_at,'whatsapp',case when d.share_whatsapp and p.phone ~ '^[0-9]{10,11}$' then p.phone end,'lots',pontal_private.resident_directory_lots(s.user_id)) order by s.updated_at desc)
 from pontal_private.conecta_presence s join pontal_private.conecta_identity d on d.user_id=s.user_id join public.pontal_personal_profiles p on p.user_id=s.user_id
 where s.expires_at>now() and pontal_private.resident_directory_can_publish(s.user_id)), '[]'::jsonb),
 'posts',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',d.display_name,'kind',p.kind,'body',p.body,'created_at',p.created_at,'can_delete',p.user_id=uid or manager,'likes',(select count(*) from pontal_private.conecta_likes l where l.post_id=p.id),'liked',exists(select 1 from pontal_private.conecta_likes l where l.post_id=p.id and l.user_id=uid),'reported',exists(select 1 from pontal_private.conecta_reports r where r.post_id=p.id and r.user_id=uid),'reports',case when manager then (select count(*) from pontal_private.conecta_reports r where r.post_id=p.id) end,'comments',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',cd.display_name,'body',c.body,'can_delete',c.user_id=uid or manager) order by c.created_at) from pontal_private.conecta_comments c join pontal_private.conecta_identity cd on cd.user_id=c.user_id where c.post_id=p.id and pontal_private.resident_directory_can_publish(c.user_id)), '[]'::jsonb)) order by p.created_at desc)
 from (select * from pontal_private.conecta_posts where expires_at>now() order by created_at desc limit 50) p join pontal_private.conecta_identity d on d.user_id=p.user_id where pontal_private.resident_directory_can_publish(p.user_id)), '[]'::jsonb)
 );
end; $$;

create function public.pontal_conecta_action(p_op text,p_id uuid default null,p_kind text default null,p_text text default null) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); manager boolean; allowed boolean;
begin
 if uid is null or pontal_private.conecta_access() is not true then raise exception 'Acesso restrito.' using errcode='42501'; end if;
 manager:=public.is_admin();
 allowed:=pontal_private.resident_directory_can_publish(uid) and exists(select 1 from pontal_private.conecta_identity d where d.user_id=uid);
 -- Exclusão e retirada de presença permanecem possíveis mesmo sem cartão publicado.
 if p_op='presence' and p_kind='none' then delete from pontal_private.conecta_presence where user_id=uid; return; end if;
 if p_op='delete_post' then delete from pontal_private.conecta_posts where id=p_id and (user_id=uid or manager); return; end if;
 if p_op='delete_comment' then delete from pontal_private.conecta_comments where id=p_id and (user_id=uid or manager); return; end if;
 if allowed is not true then raise exception 'Publique seu cartão de morador adulto no diretório antes de participar.' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
 if p_op='presence' then
  if p_kind is null or p_kind not in ('here','going','returning') then raise exception 'Situação inválida.'; end if;
  insert into pontal_private.conecta_presence(user_id,status,updated_at,expires_at) values(uid,p_kind,now(),now()+case when p_kind='here' then interval '48 hours' else interval '8 hours' end)
  on conflict(user_id) do update set status=excluded.status,updated_at=excluded.updated_at,expires_at=excluded.expires_at;
 elsif p_op='post' then
  if (select count(*) from pontal_private.conecta_posts where user_id=uid and created_at>now()-interval '1 day')>=5 then raise exception 'Limite diário de cinco publicações.'; end if;
  insert into pontal_private.conecta_posts(user_id,kind,body,expires_at) values(uid,p_kind,btrim(p_text),now()+case when p_kind in ('ajuda','oferta') then interval '2 days' when p_kind='mural' then interval '90 days' else interval '30 days' end);
 elsif p_op in ('comment','like','unlike','report') then
  if not exists(select 1 from pontal_private.conecta_posts p join pontal_private.conecta_identity d on d.user_id=p.user_id where p.id=p_id and p.expires_at>now() and pontal_private.resident_directory_can_publish(p.user_id)) then raise exception 'Publicação indisponível.'; end if;
  if p_op='comment' then
   if (select count(*) from pontal_private.conecta_comments where user_id=uid and created_at>now()-interval '1 day')>=20 then raise exception 'Limite diário de vinte comentários.'; end if;
   if (select count(*) from pontal_private.conecta_comments where post_id=p_id)>=100 then raise exception 'Limite de comentários desta publicação.'; end if;
   insert into pontal_private.conecta_comments(post_id,user_id,body) values(p_id,uid,btrim(p_text));
  elsif p_op='like' then insert into pontal_private.conecta_likes values(p_id,uid) on conflict do nothing;
  elsif p_op='unlike' then delete from pontal_private.conecta_likes where post_id=p_id and user_id=uid;
  else insert into pontal_private.conecta_reports(post_id,user_id) values(p_id,uid) on conflict do nothing; end if;
 else raise exception 'Operação inválida.'; end if;
end; $$;
revoke all on function public.pontal_conecta_read() from public,anon;
revoke all on function public.pontal_conecta_action(text,uuid,text,text) from public,anon;
grant execute on function public.pontal_conecta_read() to authenticated;
grant execute on function public.pontal_conecta_action(text,uuid,text,text) to authenticated;
commit;
