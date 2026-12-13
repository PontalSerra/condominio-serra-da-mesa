-- Após atendimento_121.sql. As solicitações são individuais e não liberam o cadastro inteiro.
begin;
alter table pontal_private.identity_documents add column if not exists front_batch uuid;

create or replace function pontal_atendimento.active_request(p_user uuid,p_kind text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from pontal_alertas.items a
  join public.pontal_technical_admins t on t.user_id=a.author
  where a.enabled and a.mode='popup' and not a.whatsapp and a.starts_on<=pontal_alertas.today()
   and a.preset=p_kind||':'||p_user::text and a.recipients=array[p_user]
   and not exists(select from pontal_alertas.seen s where s.item=a.id and s.account=p_user))
$$;
revoke all on function pontal_atendimento.active_request(uuid,text) from public,anon,authenticated;

create or replace function public.pontal_identity_documents(p_user uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); target uuid:=coalesce(p_user,uid); result jsonb;
begin
 if uid is null or (target<>uid and not public.is_admin()) then
  raise exception 'Acesso restrito ao cadastro autorizado' using errcode='42501';
 end if;
 select jsonb_build_object('front',target::text||'/'||coalesce(front_batch,batch)::text||'-frente.jpg',
  'back',target::text||'/'||batch::text||case when combined then '-frente.jpg' else '-verso.jpg' end,
  'combined',combined) into result from pontal_private.identity_documents where user_id=target;
 return result;
end $$;

create or replace function public.pontal_identity_storage_allowed(p_path text,p_action text) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and case p_action
 when 'read' then split_part(p_path,'/',1)=auth.uid()::text or (public.is_admin() and exists(
  select 1 from pontal_private.identity_documents d where
    p_path=d.user_id::text||'/'||coalesce(d.front_batch,d.batch)::text||'-frente.jpg'
    or (not d.combined and p_path=d.user_id::text||'/'||d.batch::text||'-verso.jpg')))
 when 'upload' then split_part(p_path,'/',1)=auth.uid()::text and p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}-(frente|verso)[.]jpg$'
  and pontal_ronda.navigation_resident(auth.uid()) and (
   not exists(select from pontal_private.identity_documents where user_id=auth.uid())
   or pontal_atendimento.active_request(auth.uid(),'corrigir_documento')
   or (p_path like '%-verso.jpg' and pontal_atendimento.active_request(auth.uid(),'corrigir_verso')))
 when 'delete' then split_part(p_path,'/',1)=auth.uid()::text and not exists(
  select from pontal_private.identity_documents d where d.user_id=auth.uid() and
   p_path in (d.user_id::text||'/'||coalesce(d.front_batch,d.batch)::text||'-frente.jpg',
              d.user_id::text||'/'||d.batch::text||'-verso.jpg'))
 else false end
$$;

create or replace function pontal_atendimento.correct(p_item uuid,p_name text,p_batch uuid,p_combined boolean)
returns void language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); note pontal_alertas.items; kind text; path text;
 clean text:=btrim(regexp_replace(p_name,'[[:space:]]+',' ','g'));
 current_doc pontal_private.identity_documents;
begin
 if u is null then raise exception 'Sessão necessária';end if;
 perform pg_advisory_xact_lock(175471,34);
 select * into note from pontal_alertas.items i where id=p_item and recipients=array[u] for update;
 kind:=split_part(note.preset,':',1);
 if note.id is null or kind is null or kind not in ('corrigir_nome','corrigir_documento','corrigir_verso')
  or note.preset<>kind||':'||u::text or not note.enabled or note.mode<>'popup' or note.whatsapp
  or note.starts_on>pontal_alertas.today()
  or not exists(select from public.pontal_technical_admins where user_id=note.author)
  or exists(select from pontal_alertas.seen where item=p_item and account=u)
 then raise exception 'Correção indisponível ou concluída';end if;
 if kind='corrigir_nome' then
  if p_batch is not null or p_combined is not false or clean is null or length(clean) not between 3 and 160
   or position(' ' in clean)=0 or clean ~ '[0-9<>]' then raise exception 'Informe o nome completo conforme o documento';end if;
  update public.pontal_personal_profiles p set full_name=clean,updated_at=now()
   where p.user_id=u and lower(btrim(p.full_name))<>lower(clean)
   and not exists(select from public.pontal_registration_history where source='pontal_personal_profiles'
    and subject_id=u and changed_at>note.created_at and after_data?'full_name');
  if not found then raise exception 'Confira o nome completo. Se já mudou, procure a administração.';end if;
 else
  if p_batch is null or p_name is not null or p_combined is null or (kind='corrigir_verso' and p_combined)
    or not pontal_ronda.navigation_resident(u) then raise exception 'Confira a solicitação do documento';end if;
  select * into current_doc from pontal_private.identity_documents where user_id=u for update;
  if not found or current_doc.submitted_at>note.created_at or current_doc.batch=p_batch
    or current_doc.front_batch=p_batch or (current_doc.combined and kind='corrigir_verso')
   then raise exception 'Documento atualizado ou indisponível';end if;
  path:=u::text||'/'||p_batch::text;
  if (kind='corrigir_documento' and not exists(select from storage.objects where bucket_id='pontal-identity-documents' and name=path||'-frente.jpg'))
   or (not p_combined and not exists(select from storage.objects where bucket_id='pontal-identity-documents' and name=path||'-verso.jpg'))
   then raise exception 'Confira as imagens e tente de novo'; end if;
  update pontal_private.identity_documents set batch=p_batch,combined=p_combined,submitted_at=now(),
    front_batch=case when kind='corrigir_verso' then coalesce(current_doc.front_batch,current_doc.batch) end
   where user_id=u;
 end if;
 insert into pontal_alertas.seen(account,item,occurrence) values(u,p_item,note.starts_on);
 update pontal_alertas.items set enabled=false where id=p_item;
end $$;
create or replace function public.pontal_corrigir_cadastro(p_item uuid,p_name text default null,p_batch uuid default null,p_combined boolean default false)
returns void language sql security invoker set search_path='' as $$
 select pontal_atendimento.correct(p_item,p_name,p_batch,p_combined)
$$;
revoke all on function pontal_atendimento.correct(uuid,text,uuid,boolean),public.pontal_corrigir_cadastro(uuid,text,uuid,boolean) from public,anon,authenticated;
grant execute on function pontal_atendimento.correct(uuid,text,uuid,boolean),public.pontal_corrigir_cadastro(uuid,text,uuid,boolean) to authenticated;

-- A conclusão do cadastro normal encerra o pedido só depois de documento e rancho.
create or replace function pontal_atendimento.complete_request() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select from pontal_private.identity_documents where user_id=new.user_id)
 and exists(select from pontal_private.ranch_names where user_id=new.user_id) then
  with completed as (
   update pontal_alertas.items set enabled=false
   where enabled and mode='popup' and preset='completar_cadastro:'||new.user_id::text and recipients=array[new.user_id]
   returning id,starts_on
  ) insert into pontal_alertas.seen(account,item,occurrence) select new.user_id,id,starts_on from completed on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function pontal_atendimento.complete_request() from public,anon,authenticated;
drop trigger if exists pontal_finish_request on pontal_private.identity_documents;
create trigger pontal_finish_request after insert or update on pontal_private.identity_documents for each row execute function pontal_atendimento.complete_request();
drop trigger if exists pontal_finish_request on pontal_private.ranch_names;
create trigger pontal_finish_request after insert or update on pontal_private.ranch_names for each row execute function pontal_atendimento.complete_request();

create or replace function public.pontal_alertas_receber(p_ack uuid default null,p_occurrence date default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; u uuid:=auth.uid();
begin
 if p_ack is not null then
  insert into pontal_alertas.seen(account,item,occurrence)
  select u,id,p_occurrence from pontal_alertas.items where id=p_ack and u=any(recipients)
    and split_part(coalesce(preset,''),':',1) not in ('corrigir_nascimento','corrigir_nome','corrigir_documento','corrigir_verso','completar_cadastro')
    and pontal_alertas.occurrence(mode,starts_on,p_occurrence)=p_occurrence
    and p_occurrence<=pontal_alertas.today() on conflict do nothing;
 end if;
 select coalesce(jsonb_agg(q order by q.action nulls last),'[]'::jsonb) into result from (
  select i.id,i.title,i.body,i.mode,pontal_alertas.occurrence(i.mode,i.starts_on,pontal_alertas.today()) as occurrence,
   case when i.mode='popup' and i.recipients=array[u] and not i.whatsapp and
    exists(select from public.pontal_technical_admins t where t.user_id=i.author) then
    case i.preset
     when 'corrigir_nascimento:'||u::text then 'birth'
     when 'corrigir_nome:'||u::text then 'name'
     when 'corrigir_documento:'||u::text then 'document'
     when 'corrigir_verso:'||u::text then 'back'
     when 'completar_cadastro:'||u::text then 'finish'
    end
   end as action
   from pontal_alertas.items i where i.enabled and u=any(i.recipients)
 ) q where q.occurrence is not null and not exists(
  select 1 from pontal_alertas.seen s where s.account=u and s.item=q.id and s.occurrence=q.occurrence);
 return result;
end $$;
-- Controle das solicitações obrigatórias. Sem copiar o documento nem gravar seu conteúdo no aviso.
create table if not exists pontal_atendimento.requests(
 item uuid primary key references pontal_alertas.items(id) on delete cascade,
 account uuid not null references auth.users(id) on delete cascade,
 expected bytea, finished timestamptz
);
create unique index if not exists one_open_registration_request on pontal_atendimento.requests(account) where finished is null;
alter table pontal_atendimento.requests enable row level security;
revoke all on pontal_atendimento.requests from public,anon,authenticated;

create or replace function pontal_atendimento.fingerprint(k uuid,v text) returns bytea
language sql immutable strict set search_path='' as $$
 select sha256(convert_to(k::text||':'||translate(upper(btrim(regexp_replace(v,'[[:space:]]+',' ','g'))),
 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ','AAAAAEEEEIIIIOOOOOUUUUC'),'UTF8'))
$$;
revoke all on function pontal_atendimento.fingerprint(uuid,text) from public,anon,authenticated;

create or replace function pontal_atendimento.finish_gate() returns trigger language plpgsql security definer set search_path='' as $$
declare req pontal_atendimento.requests; value text;
begin
 select * into req from pontal_atendimento.requests where item=new.id and finished is null for update;
 if not found then return new;end if;
 if not exists(select from pontal_alertas.seen where item=new.id and account=req.account) then
  raise exception 'A correção continua pendente.';end if;
 if req.expected is not null then
  select case split_part(new.preset,':',1) when 'corrigir_nome' then full_name
   when 'corrigir_nascimento' then to_char(birth_date,'YYYY-MM-DD') end into value
  from public.pontal_personal_profiles where user_id=req.account;
  if pontal_atendimento.fingerprint(req.item,value) is distinct from req.expected then
   raise exception 'O dado ainda difere do documento. Confira a informação ou procure a administração.';end if;
 end if;
 update pontal_atendimento.requests set finished=clock_timestamp(),expected=null where item=new.id;
 return new;
end $$;
revoke all on function pontal_atendimento.finish_gate() from public,anon,authenticated;
drop trigger if exists pontal_registration_gate on pontal_alertas.items;
create trigger pontal_registration_gate after update of enabled on pontal_alertas.items
 for each row when (old.enabled and not new.enabled) execute function pontal_atendimento.finish_gate();

create or replace function pontal_atendimento.gate() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('item',q.item,'identity',d.user_id is null,'ranch',r.user_id is null)
 from pontal_atendimento.requests q
 left join pontal_private.identity_documents d on d.user_id=q.account
 left join pontal_private.ranch_names r on r.user_id=q.account
 where q.account=auth.uid() and q.finished is null
$$;
create or replace function public.pontal_pendencia_cadastro() returns jsonb
language sql stable security invoker set search_path='' as $$ select pontal_atendimento.gate() $$;
revoke all on function pontal_atendimento.gate(),public.pontal_pendencia_cadastro() from public,anon,authenticated;
grant execute on function pontal_atendimento.gate(),public.pontal_pendencia_cadastro() to authenticated;

-- O filtro da API só se aplica às contas com solicitação obrigatória em aberto.
create or replace function pontal_atendimento.request_check() returns void
language plpgsql stable security definer set search_path='' as $$
declare endpoint text:=ltrim(current_setting('request.path',true),'/'); kind text;
begin
 if current_setting('role',true) is distinct from 'authenticated' or auth.uid() is null then return;end if;
 select split_part(i.preset,':',1) into kind from pontal_atendimento.requests r
 join pontal_alertas.items i on i.id=r.item where r.account=auth.uid() and r.finished is null;
 if not found then return;end if;
 if endpoint in ('rpc/pontal_pendencia_cadastro','rpc/pontal_alertas_receber') then return;end if;
 if kind='completar_cadastro' and endpoint in ('rpc/pontal_save_identity_documents','rpc/pontal_identity_combined','rpc/pontal_save_ranch') then return;end if;
 if kind='corrigir_nascimento' and endpoint='rpc/pontal_corrigir_nascimento' then return;end if;
 if kind in ('corrigir_nome','corrigir_verso','corrigir_documento') and endpoint='rpc/pontal_corrigir_cadastro' then return;end if;
 raise exception 'Atualize o Pontal e conclua a correção do seu cadastro para continuar.' using errcode='42501';
end $$;
revoke all on function pontal_atendimento.request_check() from public;
grant execute on function pontal_atendimento.request_check() to authenticated,anon,service_role;
grant usage on schema pontal_atendimento to anon,service_role;
create or replace view pontal_atendimento.pending with(security_invoker=true) as
select v.* from (
 select p.user_id, md5(jsonb_build_array(p.full_name,p.birth_date,p.cpf,p.phone,p.address,p.photo_path,
    p.updated_at at time zone 'UTC',d.batch)::text||coalesce((select max(finished) at time zone 'UTC' from pontal_atendimento.requests where account=p.user_id)::text,'')) rev,d.batch is not null ready,p.updated_at
 from public.pontal_personal_profiles p left join pontal_private.identity_documents d using(user_id)
) v where not exists(select from pontal_atendimento.reviews r where r.account=v.user_id and r.revision=v.rev);
revoke all on pontal_atendimento.pending from public,anon,authenticated;

create or replace function pontal_atendimento.review(p_index int,p_done uuid,p_rev text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare info jsonb; card jsonb; actor uuid:=auth.uid();
begin
 if actor is null or not public.is_admin() then raise exception 'Acesso administrativo necessário';end if;
 if p_done is not null then
  perform 1 from public.pontal_personal_profiles where user_id=p_done for update;
  insert into pontal_atendimento.reviews(account,revision,checked_by)
   select q.user_id,q.rev,actor from pontal_atendimento.pending q
    where q.user_id=p_done and q.rev=p_rev and q.ready
    and not exists(select from pontal_atendimento.requests where account=q.user_id and finished is null) on conflict do nothing;
  if not found then raise exception 'Cadastro incompleto ou atualizado. Reabra a conferência.';end if;
 end if;
 select jsonb_build_object('total',count(*),'missing',count(*) filter(where not ready),
  'corrected',count(*) filter(where req.finished is not null),'waiting',count(*) filter(where req.item is not null and req.finished is null))
  into info from pontal_atendimento.pending q left join lateral (
   select item,finished from pontal_atendimento.requests where account=q.user_id order by finished desc nulls first limit 1
  ) req on true;
 if p_index is null or p_index<0 then return info;end if;
 select jsonb_build_object('id',q.user_id,'revision',q.rev,'waiting',req.item is not null and req.finished is null,'corrected',req.finished is not null,'full_name',p.full_name,
 'birth_date',p.birth_date,'cpf',p.cpf,'phone',p.phone,'address',p.address,
 'portrait',p.photo_path,'document',public.pontal_identity_documents(q.user_id),
 'ranch',(select case when r.no_name then 'Sem nome específico' else r.ranch_name end from pontal_private.ranch_names r where r.user_id=q.user_id))
 into card from pontal_atendimento.pending q join public.pontal_personal_profiles p using(user_id)
 left join lateral (select item,finished from pontal_atendimento.requests where account=q.user_id order by finished desc nulls first limit 1) req on true
 order by req.finished desc nulls last,(req.item is not null),q.ready desc,q.updated_at,q.user_id limit 1 offset p_index;
 return info||jsonb_build_object('card',card);
end $$;
commit;
