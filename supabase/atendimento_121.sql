-- Instalar após a base atualizada 117. Funções privadas com acesso por sessão.
begin;
create schema if not exists pontal_atendimento;
revoke all on schema pontal_atendimento from public,anon,authenticated;
grant usage on schema pontal_atendimento to authenticated;

create or replace function pontal_atendimento.record_proof(p_event text,p_id uuid,p_owner uuid,p_date date,
 p_amount numeric,p_method text,p_reference text,p_targets text[],p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item pontal_wa.inbox; result jsonb;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Acesso restrito'; end if;
 select * into item from pontal_wa.inbox where event_id=p_event for update;
 if not found or item.handled_at is not null or item.media_id is null or item.received_at<=now()-interval '7 days'
 then raise exception 'Anexo indisponível. Atualize o painel.'; end if;
 if item.payment_id is not null and item.payment_id<>p_id then
  raise exception 'Este anexo já tem recebimento. Atualize o painel.'; end if;
 perform pg_advisory_xact_lock(175471,31);
 if item.payment_id is null and exists(select from public.payments where id=p_id) then
  raise exception 'Recebimento já existente. Consulte o histórico.'; end if;
 result:=public.pontal_record_payment(p_id,p_owner,p_date,p_amount,p_method,p_reference,p_targets,p_request);
 if (result->>'ok') is distinct from 'true' then raise exception 'Pagamento não confirmado'; end if;
 update pontal_wa.inbox set payment_id=p_id where event_id=p_event;
 return result;
end $$;
create or replace function public.pontal_record_wa_payment(p_event text,p_id uuid,p_owner uuid,p_date date,
 p_amount numeric,p_method text,p_reference text,p_targets text[],p_request uuid)
returns jsonb language sql security invoker set search_path='' as $$
 select pontal_atendimento.record_proof(p_event,p_id,p_owner,p_date,p_amount,p_method,p_reference,p_targets,p_request)
$$;
revoke all on function pontal_atendimento.record_proof(text,uuid,uuid,date,numeric,text,text,text[],uuid),public.pontal_record_wa_payment(text,uuid,uuid,date,numeric,text,text,text[],uuid) from public,anon,authenticated;
grant execute on function pontal_atendimento.record_proof(text,uuid,uuid,date,numeric,text,text,text[],uuid),public.pontal_record_wa_payment(text,uuid,uuid,date,numeric,text,text,text[],uuid) to authenticated;

-- Janela individual de correção. A autorização é só para a data, uma vez, no próprio cadastro.
create or replace function pontal_atendimento.birth(p_item uuid,p_date date)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); note pontal_alertas.items;
begin
 if u is null then raise exception 'Sessão necessária';end if;
 perform pg_advisory_xact_lock(175471,34);
 select * into note from pontal_alertas.items i where id=p_item and i.enabled and mode='popup'
 and preset='corrigir_nascimento:'||u::text and recipients=array[u] and starts_on<=pontal_alertas.today()
 and exists(select from public.pontal_technical_admins a where a.user_id=i.author) for update;
 if not found or exists(select from pontal_alertas.seen where item=p_item and account=u)
 then raise exception 'Correção indisponível ou concluída';end if;
 if p_date is null or p_date<date '1900-01-01' or p_date>pontal_alertas.today() then raise exception 'Confira a data de nascimento'; end if;
 update public.pontal_personal_profiles set birth_date=p_date,updated_at=now()
 where user_id=u and birth_date is distinct from p_date and not exists(
  select from public.pontal_registration_history where source='pontal_personal_profiles'
   and subject_id=u and changed_at>note.created_at and after_data?'birth_date');
 if not found then raise exception 'Verifique a data. Se o cadastro já mudou, procure a administração.'; end if;
 insert into pontal_alertas.seen(account,item,occurrence) values(u,p_item,note.starts_on);
 update pontal_alertas.items set enabled=false where id=p_item;
end $$;
create or replace function public.pontal_corrigir_nascimento(p_item uuid,p_date date)
returns void language sql security invoker set search_path='' as $$
 select pontal_atendimento.birth(p_item,p_date)
$$;
revoke all on function pontal_atendimento.birth(uuid,date),public.pontal_corrigir_nascimento(uuid,date) from public,anon,authenticated;
grant execute on function pontal_atendimento.birth(uuid,date),public.pontal_corrigir_nascimento(uuid,date) to authenticated;

CREATE OR REPLACE FUNCTION public.pontal_alertas_receber(p_ack uuid DEFAULT NULL,p_occurrence date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF p_ack IS NOT NULL THEN
  INSERT INTO pontal_alertas.seen(account,item,occurrence)
  SELECT auth.uid(),id,p_occurrence FROM pontal_alertas.items
  WHERE id=p_ack AND auth.uid()=ANY(recipients)
    AND coalesce(preset,'') NOT LIKE 'corrigir_nascimento:%'
    AND pontal_alertas.occurrence(mode,starts_on,p_occurrence)=p_occurrence
    AND p_occurrence<=pontal_alertas.today()
  ON CONFLICT DO NOTHING;
 END IF;
 SELECT coalesce(jsonb_agg(q ORDER BY q.action NULLS LAST),'[]'::jsonb) INTO result FROM (
  SELECT i.id,i.title,i.body,i.mode,pontal_alertas.occurrence(i.mode,i.starts_on,pontal_alertas.today()) AS occurrence,
    CASE WHEN i.mode='popup' AND i.preset='corrigir_nascimento:'||auth.uid()::text AND i.recipients=array[auth.uid()] THEN 'birth' END AS action
  FROM pontal_alertas.items i
  WHERE i.enabled AND auth.uid()=ANY(i.recipients)
 ) q WHERE q.occurrence IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM pontal_alertas.seen s WHERE s.account=auth.uid() AND s.item=q.id AND s.occurrence=q.occurrence
 );
 RETURN result;
END;
$$;
revoke all on function public.pontal_alertas_receber(uuid,date) from public,anon;
grant execute on function public.pontal_alertas_receber(uuid,date) to authenticated;
-- 123. Fila compartilhada. Não replica imagens nem dados pessoais na tabela de conferências.
create table if not exists pontal_atendimento.reviews(
 account uuid not null references auth.users(id) on delete cascade,
 revision text not null, checked_by uuid references auth.users(id) on delete set null,
 checked_at timestamptz not null default now(), primary key(account,revision)
);
alter table pontal_atendimento.reviews enable row level security;
revoke all on pontal_atendimento.reviews from public,anon,authenticated;

create or replace view pontal_atendimento.pending with(security_invoker=true) as
select v.* from (
 select p.user_id, md5(jsonb_build_array(p.full_name,p.birth_date,p.cpf,p.phone,p.address,p.photo_path,
    p.updated_at at time zone 'UTC',d.batch)::text) rev,d.batch is not null ready,p.updated_at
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
    where q.user_id=p_done and q.rev=p_rev and q.ready on conflict do nothing;
  if not found then raise exception 'Cadastro incompleto ou atualizado. Reabra a conferência.';end if;
 end if;
 select jsonb_build_object('total',count(*),'missing',count(*) filter(where not ready))
  into info from pontal_atendimento.pending;
 if p_index is null or p_index<0 then return info;end if;
 select jsonb_build_object('id',q.user_id,'revision',q.rev,'full_name',p.full_name,
 'birth_date',p.birth_date,'cpf',p.cpf,'phone',p.phone,'address',p.address,
 'portrait',p.photo_path,'document',public.pontal_identity_documents(q.user_id),
 'ranch',(select case when r.no_name then 'Sem nome específico' else r.ranch_name end from pontal_private.ranch_names r where r.user_id=q.user_id))
 into card from pontal_atendimento.pending q join public.pontal_personal_profiles p using(user_id)
 order by q.ready desc,q.updated_at,q.user_id limit 1 offset p_index;
 return info||jsonb_build_object('card',card);
end $$;
create or replace function public.pontal_conferir_cadastros(p_index int default null,p_done uuid default null,p_rev text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select pontal_atendimento.review(p_index,p_done,p_rev)
$$;
revoke all on function pontal_atendimento.review(int,uuid,text),public.pontal_conferir_cadastros(int,uuid,text) from public,anon,authenticated;
grant execute on function pontal_atendimento.review(int,uuid,text),public.pontal_conferir_cadastros(int,uuid,text) to authenticated;
-- 124. Frente e verso juntos em uma imagem, com confirmação expressa no envio.
alter table pontal_private.identity_documents add column if not exists combined boolean not null default false;
CREATE OR REPLACE FUNCTION public.pontal_identity_documents(p_user uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); target uuid:=coalesce(p_user,uid); result jsonb;
BEGIN
 IF uid IS NULL OR (target<>uid AND NOT public.is_admin()) THEN
  RAISE EXCEPTION 'Acesso restrito ao cadastro autorizado' USING ERRCODE='42501';
 END IF;
 SELECT jsonb_build_object('front',target::text||'/'||batch::text||'-frente.jpg',
  'back',target::text||'/'||batch::text||case when combined then '-frente.jpg' else '-verso.jpg' end,
  'combined',combined) INTO result
 FROM pontal_private.identity_documents WHERE user_id=target;
 RETURN result;
END $$;
create or replace function pontal_atendimento.combined(p_batch uuid,p_both boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or p_both is not true or not pontal_ronda.navigation_resident(u)
 or not exists(select from public.pontal_personal_profiles p where p.user_id=u and p.photo_path is not null)
 or not exists(select from storage.objects where bucket_id='pontal-identity-documents'
   and name=u::text||'/'||p_batch::text||'-frente.jpg') then
  raise exception 'Confira seus dados e as duas faces do documento'; end if;
 insert into pontal_private.identity_documents(user_id,batch,combined) values(u,p_batch,true)
 on conflict(user_id) do nothing;
 return public.pontal_identity_documents();
end $$;
create or replace function public.pontal_identity_combined(p_batch uuid,p_both boolean) returns jsonb
language sql security invoker set search_path='' as $$
 select pontal_atendimento.combined(p_batch,p_both)
$$;
revoke all on function pontal_atendimento.combined(uuid,boolean),public.pontal_identity_combined(uuid,boolean) from public,anon,authenticated;
grant execute on function pontal_atendimento.combined(uuid,boolean),public.pontal_identity_combined(uuid,boolean) to authenticated;
commit;
