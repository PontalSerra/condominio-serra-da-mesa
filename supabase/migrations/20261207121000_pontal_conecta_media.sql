begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pontal-conecta','pontal-conecta',false,150000,array['image/jpeg']);
create table pontal_private.conecta_media(
 path text primary key,post_id uuid not null,user_id uuid not null,
 created_at timestamptz not null default now()
);
alter table pontal_private.conecta_media enable row level security;
revoke all on pontal_private.conecta_media from public,anon,authenticated;
create index conecta_media_post on pontal_private.conecta_media(post_id);
create function public.pontal_conecta_media_allowed(p_path text,p_op text) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and public.pontal_can_refer_professionals() is true and exists(
 select 1 from pontal_private.conecta_media m left join pontal_private.conecta_posts p on p.id=m.post_id
 where m.path=p_path and case p_op
 when 'read' then p.expires_at>now() and pontal_private.resident_directory_can_publish(p.user_id) and exists(select 1 from pontal_private.resident_directory d where d.user_id=p.user_id)
 when 'insert' then m.user_id=auth.uid() and p.expires_at>now() and m.created_at>now()-interval '15 minutes'
 when 'delete' then m.user_id=auth.uid() or public.is_admin()
 else false end);
$$;
revoke all on function public.pontal_conecta_media_allowed(text,text) from public,anon;
grant execute on function public.pontal_conecta_media_allowed(text,text) to authenticated;
create policy conecta_media_read on storage.objects for select to authenticated using(bucket_id='pontal-conecta' and (public.pontal_conecta_media_allowed(name,'read') or public.pontal_conecta_media_allowed(name,'delete')));
create policy conecta_media_insert on storage.objects for insert to authenticated with check(bucket_id='pontal-conecta' and public.pontal_conecta_media_allowed(name,'insert'));
create policy conecta_media_delete on storage.objects for delete to authenticated using(bucket_id='pontal-conecta' and public.pontal_conecta_media_allowed(name,'delete'));
create function public.pontal_conecta_publish(p_kind text,p_text text,p_count integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); pid uuid; paths text[]:=array[]::text[]; path text; i integer;
begin
 if uid is null or public.pontal_can_refer_professionals() is not true or pontal_private.resident_directory_can_publish(uid) is not true or not exists(select 1 from pontal_private.resident_directory where user_id=uid) then raise exception 'Publique seu cartão de morador antes de participar.' using errcode='42501'; end if;
 if p_count is null or p_count<0 or p_count>(case when p_kind='classificado' then 4 else 3 end) then raise exception 'Quantidade de fotos inválida.'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
 if (select count(*) from pontal_private.conecta_posts where user_id=uid and created_at>now()-interval '1 day')>=5 then raise exception 'Limite diário de cinco publicações.'; end if;
 perform pg_catalog.pg_advisory_xact_lock(7201871);
 if (select count(*) from pontal_private.conecta_media)+p_count>666 then raise exception 'Limite de fotos da área social atingido. Publique sem fotos.'; end if;
 insert into pontal_private.conecta_posts(user_id,kind,body,expires_at) values(uid,p_kind,btrim(p_text),now()+case when p_kind in ('ajuda','oferta') then interval '2 days' when p_kind='mural' then interval '90 days' else interval '30 days' end) returning id into pid;
 for i in 1..p_count loop
  path:=uid::text||'/'||pid::text||'/'||i||'.jpg';
  insert into pontal_private.conecta_media values(path,pid,uid,now()); paths:=array_append(paths,path);
 end loop;
 return jsonb_build_object('id',pid,'paths',paths);
end; $$;
create function public.pontal_conecta_media_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or public.pontal_can_refer_professionals() is not true then raise exception 'Acesso restrito.' using errcode='42501';end if;
 return jsonb_build_object('used_slots',(select count(*) from pontal_private.conecta_media),
 'photos',coalesce((select jsonb_agg(jsonb_build_object('post_id',m.post_id,'path',m.path)) from pontal_private.conecta_media m join storage.objects o on o.bucket_id='pontal-conecta' and o.name=m.path where public.pontal_conecta_media_allowed(m.path,'read')),'[]'::jsonb),
 'expired',coalesce((select jsonb_agg(m.path) from (select x.path from pontal_private.conecta_media x left join pontal_private.conecta_posts p on p.id=x.post_id where (x.user_id=auth.uid() or public.is_admin()) and (p.id is null or p.expires_at<=now()) and x.created_at<now()-interval '15 minutes' limit 100)m),'[]'::jsonb));
end; $$;
create function public.pontal_conecta_cleanup(p_paths text[]) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.pontal_can_refer_professionals() is not true then raise exception 'Acesso restrito.' using errcode='42501';end if;
 delete from pontal_private.conecta_media m where (m.user_id=auth.uid() or public.is_admin()) and m.path=any(p_paths) and m.created_at<now()-interval '15 minutes' and not exists(select 1 from storage.objects o where o.bucket_id='pontal-conecta' and o.name=m.path) and not exists(select 1 from pontal_private.conecta_posts p where p.id=m.post_id and p.expires_at>now());
 -- Delete expired text and dependent comments; media reservations persist until Storage API removal.
 delete from pontal_private.conecta_posts where expires_at<=now();
 delete from pontal_private.conecta_presence where expires_at<=now();
end; $$;
revoke all on function public.pontal_conecta_publish(text,text,integer),public.pontal_conecta_media_list(),public.pontal_conecta_cleanup(text[]) from public,anon;
grant execute on function public.pontal_conecta_publish(text,text,integer),public.pontal_conecta_media_list(),public.pontal_conecta_cleanup(text[]) to authenticated;
commit;
