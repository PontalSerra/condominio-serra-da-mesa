begin;
alter table pontal_private.conecta_posts drop constraint conecta_posts_kind_check;
alter table pontal_private.conecta_posts add constraint conecta_posts_kind_check check(kind in ('mural','ajuda','oferta','classificado','evento','perdido','enquete'));
create table pontal_private.conecta_poll_options (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references pontal_private.conecta_posts(id) on delete cascade,
 label text not null check(char_length(btrim(label)) between 1 and 100),
 position integer not null check(position between 1 and 5),
 unique(post_id,position),
 unique(post_id,id)
);
create table pontal_private.conecta_poll_votes (
 post_id uuid not null,
 option_id uuid not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 primary key(post_id,user_id),
 foreign key(post_id,option_id) references pontal_private.conecta_poll_options(post_id,id) on delete cascade
);
alter table pontal_private.conecta_poll_options enable row level security;
alter table pontal_private.conecta_poll_votes enable row level security;
revoke all on pontal_private.conecta_poll_options,pontal_private.conecta_poll_votes from public,anon,authenticated;
create function public.pontal_conecta_poll_create(p_text text,p_options text[]) returns void language plpgsql security definer set search_path='' as $$
declare pid uuid; n integer; i integer;
begin
 n:=coalesce(cardinality(p_options),0);
 if n not between 2 and 5 or exists(select 1 from unnest(p_options) x where x is null or char_length(btrim(x)) not between 1 and 100) or (select count(distinct lower(btrim(x))) from unnest(p_options) x)<>n then raise exception 'Informe de duas a cinco alternativas diferentes.'; end if;
 pid:=(public.pontal_conecta_publish('enquete',p_text,0)->>'id')::uuid;
 for i in 1..n loop insert into pontal_private.conecta_poll_options(post_id,label,position) values(pid,btrim(p_options[i]),i);end loop;
end; $$;
create function public.pontal_conecta_poll_vote(p_post uuid,p_option uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or public.pontal_can_refer_professionals() is not true or pontal_private.resident_directory_can_publish(uid) is not true or not exists(select 1 from pontal_private.resident_directory where user_id=uid) then raise exception 'Acesso restrito.' using errcode='42501';end if;
 if not exists(select 1 from pontal_private.conecta_posts p join pontal_private.resident_directory d on d.user_id=p.user_id where p.id=p_post and p.kind='enquete' and p.expires_at>now() and pontal_private.resident_directory_can_publish(p.user_id)) then raise exception 'Enquete indisponível.';end if;
 insert into pontal_private.conecta_poll_votes(post_id,option_id,user_id) values(p_post,p_option,uid) on conflict(post_id,user_id) do update set option_id=excluded.option_id;
end; $$;
create function public.pontal_conecta_poll_read() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or public.pontal_can_refer_professionals() is not true then raise exception 'Acesso restrito.' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('post_id',o.post_id,'id',o.id,'label',o.label,'votes',(select count(*) from pontal_private.conecta_poll_votes v where v.option_id=o.id),'mine',exists(select 1 from pontal_private.conecta_poll_votes v where v.option_id=o.id and v.user_id=auth.uid())) order by o.post_id,o.position)
 from pontal_private.conecta_poll_options o join pontal_private.conecta_posts p on p.id=o.post_id join pontal_private.resident_directory d on d.user_id=p.user_id where p.expires_at>now() and pontal_private.resident_directory_can_publish(p.user_id)), '[]'::jsonb);
end; $$;
revoke all on function public.pontal_conecta_poll_create(text,text[]),public.pontal_conecta_poll_vote(uuid,uuid),public.pontal_conecta_poll_read() from public,anon;
grant execute on function public.pontal_conecta_poll_create(text,text[]),public.pontal_conecta_poll_vote(uuid,uuid),public.pontal_conecta_poll_read() to authenticated;
commit;
