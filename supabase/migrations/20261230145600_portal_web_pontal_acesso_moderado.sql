-- Portal Pontal da Serra | implantação única via migração Supabase.
-- As tabelas guardam somente dados do portal. O aplicativo mantém seus próprios acessos.
create table public.portal_web_publicacoes (
 id uuid primary key,
 criado timestamptz not null default now(),
 autor_id uuid references auth.users(id) on delete set null,
 assinatura text not null check (length(trim(assinatura)) between 2 and 48),
 relato text not null check(length(trim(relato)) between 3 and 2500),
 categoria text not null check (categoria in ('visita','memoria','receita')),
 epoca text not null default '' check(length(epoca)<=40),
 publico text not null check (publico in ('moradores','todos')),
 arquivo text unique,
 capa boolean not null default false,
 consentimento text not null check(consentimento='portal-v1'),
 estado text not null default 'pendente' check (estado in ('pendente','aprovado','arquivado')),
 revisao_em timestamptz, revisado_por uuid references auth.users(id) on delete set null,
 publicar_em timestamptz,
 check(arquivo is null or arquivo in (id::text||'.jpg',id::text||'.mp4')),
 check(not capa or (publico='todos' and arquivo is not null and arquivo=id::text||'.jpg')),
 check(estado<>'aprovado' or publicar_em is not null)
);
create index portal_web_fila on public.portal_web_publicacoes(estado,publicar_em desc,criado desc);
create index portal_web_autor on public.portal_web_publicacoes(autor_id);
create index portal_web_revisor on public.portal_web_publicacoes(revisado_por);
create table public.portal_web_votos (
 eleitor uuid not null references auth.users(id) on delete cascade,
 periodo date not null, foto uuid not null references public.portal_web_publicacoes(id) on delete cascade,
 alterado timestamptz not null default now(), primary key(eleitor,periodo)
);
create index portal_web_apuracao on public.portal_web_votos(periodo,foto);
create index portal_web_foto on public.portal_web_votos(foto);
create table public.portal_web_aniversarios (
 participante uuid primary key references auth.users(id) on delete cascade,
 aceito_em timestamptz not null default now()
);
create table public.portal_web_dados (
 nome text primary key check (nome in ('tempo','lua','lago','chuva')),
 dados jsonb, coletado timestamptz, tentar_apos timestamptz not null default now(), falha boolean not null default false
);
insert into public.portal_web_dados(nome) values('tempo'),('lua'),('lago'),('chuva');
create table public.portal_web_limites (
 chave text primary key, ate timestamptz not null, total integer not null
);
do $$
declare tabela text;
begin
 foreach tabela in array array['portal_web_publicacoes','portal_web_votos','portal_web_aniversarios','portal_web_dados','portal_web_limites'] loop
  execute format('alter table public.%I enable row level security',tabela);
  execute format('revoke all privileges on table public.%I from public,anon,authenticated,service_role',tabela);
  execute format('grant select,insert,update,delete on public.%I to service_role',tabela);
 end loop;
end $$;
-- A API de navegador não tem acesso direto às tabelas, nem à pasta de arquivos.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('pontal-portal','pontal-portal',false,8388608,array['image/jpeg','video/mp4']);

-- Consulta feita com o token do próprio usuário. Não recebe IDs do solicitante.
create function public.portal_web_perfil() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',auth.uid(),'admin',public.pontal_minha_conta_tecnica(),
   'morador',public.pontal_has_my_area()) where auth.uid() is not null;
$$;
revoke all on function public.portal_web_perfil() from public,anon,authenticated;
grant execute on function public.portal_web_perfil() to authenticated;

-- Só o servidor pode consultar aniversários. Requer adesão e vínculo ativo.
create function public.portal_web_festas() returns table(nome text,dia int)
language sql stable security invoker set search_path='' as $$
 select trim(p.full_name),extract(day from p.birth_date)::int
 from public.portal_web_aniversarios a join public.pontal_personal_profiles p on p.user_id=a.participante
 where extract(month from p.birth_date)=extract(month from now() at time zone 'America/Sao_Paulo')
 and nullif(trim(p.full_name),'') is not null
 and exists(select 1 from public.owners o where o.active and (o.login_user_id=a.participante or
    exists (select 1 from public.owner_members m where m.owner_id=o.id and m.user_id=a.participante)))
 order by 2,1
$$;

create function public.portal_web_limitar(origem text) returns boolean
language plpgsql volatile security invoker set search_path='' as $$
declare k text; qtd integer;
begin
 delete from public.portal_web_limites where ate < now();
 foreach k in array array[origem,'total'] loop
  insert into public.portal_web_limites(chave,ate,total) values(k,now()+interval '1 hour',1)
  on conflict(chave) do update set total=public.portal_web_limites.total+1 returning total into qtd;
  if qtd>(case when k='total' then 45 else 6 end) then return false; end if;
 end loop;
 return true;
end $$;

create function public.portal_web_destaque() returns uuid
language sql stable security invoker set search_path='' as $$
 select v.foto from public.portal_web_votos v join public.portal_web_publicacoes p on p.id=v.foto
 where v.periodo=(date_trunc('month',now() at time zone 'America/Sao_Paulo')-interval '1 month')::date
 and p.capa and p.publico='todos' and p.estado='aprovado' and p.publicar_em<=now()
 group by v.foto order by count(*) desc, max(v.alterado),v.foto limit 1;
$$;
revoke all on function public.portal_web_festas(),public.portal_web_limitar(text),public.portal_web_destaque() from public,anon,authenticated;
grant execute on function public.portal_web_festas(),public.portal_web_limitar(text),public.portal_web_destaque() to service_role;
notify pgrst,'reload schema';
