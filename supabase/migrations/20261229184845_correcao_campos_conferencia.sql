-- Melhoria 193. Requer cadastro_unificado_133.sql e as rotinas de conferência 125, 127 e 130.
-- A sessão, a fila, as análises e o histórico continuam os mesmos. Nenhum dado de morador nesta migração.
begin;
alter table pontal_atendimento.requests add column if not exists fields text[];
alter table pontal_atendimento.requests add column if not exists response text;

-- Mesma revisão da fila anterior. Um pedido aberto torna a ficha visível mesmo depois da conferência.
create or replace view pontal_atendimento.versions with(security_invoker=true) as
select p.user_id, md5(jsonb_build_array(p.full_name,p.birth_date,p.cpf,p.phone,p.address,p.photo_path,
    p.updated_at at time zone 'UTC',d.batch)::text||coalesce((select max(finished) at time zone 'UTC' from pontal_atendimento.requests where account=p.user_id)::text,'')) rev,d.batch is not null ready,p.updated_at
 from public.pontal_personal_profiles p left join pontal_private.identity_documents d using(user_id)
;
revoke all on pontal_atendimento.versions from public,anon,authenticated;
create or replace view pontal_atendimento.pending with(security_invoker=true) as
 select v.* from pontal_atendimento.versions v
 where not exists(select from pontal_atendimento.reviews r where r.account=v.user_id and r.revision=v.rev)
 or exists(select from pontal_atendimento.requests r where r.account=v.user_id and r.finished is null);


create or replace function pontal_atendimento.ficha_conferencia(p_owner uuid,p_user uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or public.is_admin() is not true or actor=p_user then
  raise exception 'A conferência exige outro administrador.' using errcode='42501';
 end if;
 -- A função existente rejeita contas fora do cadastro, mesmo para a administração.
 perform public.pontal_owner_profile(p_owner,p_user);
 return (
  select jsonb_build_object(
   'revision',q.rev,
   'request_revision',coalesce(q.rev,'ok:'||v.rev),
   'waiting',exists(select 1 from pontal_atendimento.requests r where r.account=p_user and r.finished is null),
   'updated_at',v.updated_at)
  from pontal_atendimento.versions v left join pontal_atendimento.pending q using(user_id) where v.user_id=p_user
 );
end $$;

create or replace function pontal_atendimento.review(p_index int,p_done uuid,p_rev text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare info jsonb; card jsonb; actor uuid:=auth.uid();
begin
 if actor is null or public.is_admin() is not true then raise exception 'Acesso administrativo necessário';end if;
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
 'requested',req.fields,'response',req.response,
 'guidance',(select i.body from pontal_alertas.items i where i.id=req.item and req.fields is not null),
 'portrait',p.photo_path,'document',public.pontal_identity_documents(q.user_id),
 'ranch',(select case when r.no_name then 'Sem nome específico' else r.ranch_name end from pontal_private.ranch_names r where r.user_id=q.user_id))
 into card from pontal_atendimento.pending q join public.pontal_personal_profiles p using(user_id)
 left join lateral (select item,finished,fields,response from pontal_atendimento.requests where account=q.user_id order by finished desc nulls first limit 1) req on true
 order by req.finished desc nulls last,(req.item is not null),q.ready desc,q.updated_at,q.user_id limit 1 offset p_index;
 return info||jsonb_build_object('card',card);
end $$;

create or replace function pontal_atendimento.decide_registration(
 p_account uuid,p_rev text,p_action text,p_snapshot text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); notice pontal_alertas.items; kind text; revision text;
 stamp timestamptz; snapshot text; complete boolean; has_ranch boolean;
begin
 if actor is null or public.is_admin() is not true or actor=p_account then
  raise exception 'Somente outro administrador pode analisar este cadastro.' using errcode='42501';
 end if;
 if p_action is null or p_action not in ('consultar','aprovar','manter') then raise exception 'Decisão inválida.'; end if;
 -- A correção pelo morador e a decisão sobre o mesmo pedido se excluem.
 select i.* into notice from pontal_alertas.items i join pontal_atendimento.requests r on r.item=i.id
 where r.account=p_account and r.finished is null and i.enabled and i.mode='popup' and not i.whatsapp
 and i.recipients=array[p_account] and (i.preset=split_part(i.preset,':',1)||':'||p_account::text
      or i.preset='corrigir_ficha:'||p_account::text||':'||r.item::text)
 for update of i,r;
 kind:=split_part(notice.preset,':',1);
 if notice.id is null or kind not in ('corrigir_nome','corrigir_nascimento','corrigir_documento','corrigir_verso','completar_cadastro','corrigir_ficha')
 then raise exception 'Pedido encerrado ou alterado. Reabra a lista.';end if;
 perform 1 from public.pontal_personal_profiles where user_id=p_account for update;
 perform 1 from pontal_private.identity_documents where user_id=p_account for update;
 perform 1 from pontal_private.ranch_names where user_id=p_account for update;
 has_ranch:=found;
 select q.rev,q.ready and has_ranch into revision,complete from pontal_atendimento.pending q where q.user_id=p_account;
 if revision is null or revision is distinct from p_rev then raise exception 'Cadastro atualizado. Reabra a lista.';end if;
 snapshot:=md5(jsonb_build_array(notice.id,notice.preset,notice.body,revision,complete)::text);
 if p_action='consultar' then
  return jsonb_build_object('reason',notice.body,'snapshot',snapshot,'can_approve',complete);
 end if;
 if snapshot is distinct from p_snapshot then raise exception 'Pedido alterado. Reabra a lista.';end if;
 stamp:=clock_timestamp();
 if p_action='aprovar' then
  if complete is not true then raise exception 'Falta concluir o cadastro obrigatório.';end if;
  -- Encerrar apenas o pedido analisado. A revisão inclui a nova data de término.
  update pontal_atendimento.requests set finished=stamp,expected=null
    where item=notice.id and account=p_account and finished is null;
  if not found then raise exception 'Pedido já encerrado.';end if;
  update pontal_alertas.items set enabled=false where id=notice.id and enabled;
  if not found then raise exception 'Aviso indisponível.';end if;
  insert into pontal_atendimento.reviews(account,revision,checked_by,checked_at)
   select q.user_id,q.rev,actor,stamp from pontal_atendimento.pending q
   where q.user_id=p_account and q.ready and not exists(
     select from pontal_atendimento.requests where account=p_account and finished is null);
  if not found then raise exception 'Cadastro alterado. Reabra a lista.';end if;
 end if;
 insert into public.pontal_registration_history(source,subject_id,changed_by,changed_at,before_data,after_data)
 values('pontal_atendimento.requests',p_account,actor,stamp,
   jsonb_build_object('item',notice.id,'motivo',kind,'revisao',revision),
   jsonb_build_object('decisao',case when p_action='aprovar' then 'aprovado' else 'mantido' end,'origem','Painel administrativo'));
 return pontal_atendimento.review(null,null,null);
end $$;

create or replace function pontal_atendimento.request_check() returns void
language plpgsql stable security definer set search_path='' as $$
declare endpoint text:=ltrim(current_setting('request.path',true),'/'); kind text;
begin
 if current_setting('role',true) is distinct from 'authenticated' or auth.uid() is null then return;end if;
 select split_part(i.preset,':',1) into kind from pontal_atendimento.requests r
 join pontal_alertas.items i on i.id=r.item where r.account=auth.uid() and r.finished is null;
 if not found then return;end if;
 if endpoint in ('rpc/pontal_pendencia_cadastro','rpc/pontal_alertas_receber') then return;end if;
 if kind='corrigir_ficha' and endpoint='rpc/pontal_enviar_correcao' then return;end if;
 if kind='completar_cadastro' and endpoint in ('rpc/pontal_save_identity_documents','rpc/pontal_identity_combined','rpc/pontal_save_ranch') then return;end if;
 if kind='corrigir_nascimento' and endpoint='rpc/pontal_corrigir_nascimento' then return;end if;
 if kind in ('corrigir_nome','corrigir_verso','corrigir_documento') and endpoint='rpc/pontal_corrigir_cadastro' then return;end if;
 raise exception 'Atualize o Pontal e conclua a correção do seu cadastro para continuar.' using errcode='42501';
end $$;

create or replace function public.pontal_alertas_receber(p_ack uuid default null,p_occurrence date default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; u uuid:=auth.uid();
begin
 if p_ack is not null then
  insert into pontal_alertas.seen(account,item,occurrence)
  select u,id,p_occurrence from pontal_alertas.items where id=p_ack and u=any(recipients)
    and split_part(coalesce(preset,''),':',1) not in ('corrigir_ficha','corrigir_nascimento','corrigir_nome','corrigir_documento','corrigir_verso','completar_cadastro')
    and pontal_alertas.occurrence(mode,starts_on,p_occurrence)=p_occurrence
    and p_occurrence<=pontal_alertas.today() on conflict do nothing;
 end if;
 select coalesce(jsonb_agg(q order by q.action nulls last),'[]'::jsonb) into result from (
  select i.id,i.title,case when split_part(i.preset,':',1)='corrigir_ficha'
    then 'Atualize o aplicativo e abra o Pontal de novo para corrigir seu cadastro.' else i.body end as body,i.mode,pontal_alertas.occurrence(i.mode,i.starts_on,pontal_alertas.today()) as occurrence,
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

create or replace function pontal_atendimento.validated_fields(
 original public.pontal_personal_profiles,p_changes jsonb
) returns public.pontal_personal_profiles language plpgsql stable security invoker set search_path='' as $$
declare revised public.pontal_personal_profiles; a jsonb; digits text; total int; idx int;
begin
 if jsonb_typeof(p_changes) is distinct from 'object' or p_changes='{}'::jsonb
    or (p_changes-array['full_name','cpf','phone','birth_date','address'])<>'{}'::jsonb
    or exists(select from jsonb_each(p_changes) where jsonb_typeof(value)<>case when key='address' then 'object' else 'string' end)
 then raise exception 'Confira os campos da alteração.';end if;
 revised:=original;
 if p_changes?'full_name' then
  revised.full_name:=upper(btrim(regexp_replace(p_changes->>'full_name','[[:space:]]+',' ','g')));
  if length(revised.full_name) not between 3 and 160 or position(' ' in revised.full_name)=0 or revised.full_name~'[0-9<>]'
    then raise exception 'Informe o nome completo com sobrenome.';end if;
 end if;
 if p_changes?'birth_date' then
  if p_changes->>'birth_date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Confira o nascimento.';end if;
  revised.birth_date:=(p_changes->>'birth_date')::date;
  if revised.birth_date<date '1900-01-01' or revised.birth_date>pontal_alertas.today() then raise exception 'Confira o nascimento.';end if;
 end if;
 if p_changes?'cpf' then
  digits:=p_changes->>'cpf';
  if digits !~ '^[0-9]{11}$' or digits=repeat(left(digits,1),11) then raise exception 'Confira o CPF.';end if;
  for idx in 10..11 loop
   total:=0;
   for j in 1..idx-1 loop total:=total+substr(digits,j,1)::int*(idx+1-j);end loop;
   if (total*10%11)%10<>substr(digits,idx,1)::int then raise exception 'Confira o CPF.';end if;
  end loop;
  revised.cpf:=digits;
 end if;
 if p_changes?'phone' then
  revised.phone:=p_changes->>'phone';
  if revised.phone !~ '^[0-9]{10,11}$' then raise exception 'Confira o telefone com DDD.';end if;
 end if;
 if p_changes?'address' then
  a:=p_changes->'address';
  if (a-array['cep','street','number','complement','district','city','uf'])<>'{}'::jsonb
    or exists(select from jsonb_each(a) where jsonb_typeof(value)<>'string' or value#>>'{}' ~ '[<>[:cntrl:]]')
    or coalesce(a->>'cep','') !~ '^[0-9]{8}$'
    or coalesce(a->>'uf','') not in ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')
    or exists(select from unnest(array['street','number','district','city']) k where length(btrim(coalesce(a->>k,''))) not between 1 and 200)
    or length(a->>'complement')>120 or length(a->>'number')>30 or length(a->>'district')>100 or length(a->>'city')>100
   then raise exception 'Confira o endereço, CEP, número, bairro, cidade e UF.';end if;
  revised.address:=a;
 end if;
 return revised;
end $$;
revoke all on function pontal_atendimento.validated_fields(public.pontal_personal_profiles,jsonb) from public,anon,authenticated;

create or replace function pontal_atendimento.edit_registration(
 p_account uuid,p_rev text,p_changes jsonb,p_snapshot text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); original public.pontal_personal_profiles; revised public.pontal_personal_profiles;
 notice pontal_alertas.items; expected_value bytea; kind text; target text; current_rev text;
 matched boolean:=false; position_idx int; info jsonb;
begin
 if actor is null or public.is_admin() is not true or actor=p_account then
  raise exception 'A edição exige outro administrador.' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(175471,34);
 select i.* into notice from pontal_atendimento.requests r join pontal_alertas.items i on i.id=r.item
 where r.account=p_account and r.finished is null for update of i,r;
 select * into original from public.pontal_personal_profiles where user_id=p_account for update;
 perform 1 from pontal_private.identity_documents where user_id=p_account for update;
 select rev into current_rev from pontal_atendimento.pending where user_id=p_account;
 if current_rev is null or current_rev is distinct from p_rev then raise exception 'Cadastro atualizado. Reabra a conferência.';end if;
 if notice.id is not null then
  if p_snapshot is null or (pontal_atendimento.decide_registration(p_account,p_rev,'consultar',null)->>'snapshot') is distinct from p_snapshot
   then raise exception 'Pedido alterado. Reabra a conferência.';end if;
  kind:=split_part(notice.preset,':',1);
 elsif p_snapshot is not null then raise exception 'Pedido encerrado. Reabra a conferência.';
 end if;
 if kind='corrigir_ficha' and exists(select from pontal_atendimento.requests r
   where r.item=notice.id and p_changes ?| r.fields) then
  raise exception 'Este campo já foi devolvido ao morador. Aguarde o reenvio ou confira o pedido em aberto.';
 end if;
 revised:=pontal_atendimento.validated_fields(original,p_changes);
 if revised is not distinct from original then raise exception 'Nenhum dado foi alterado.';end if;
 -- Só concluir a exigência específica se a correção coincidir com a informação conferida.
 if kind='corrigir_nome' and revised.full_name is distinct from original.full_name then target:=revised.full_name;
 elsif kind='corrigir_nascimento' and revised.birth_date is distinct from original.birth_date then target:=to_char(revised.birth_date,'YYYY-MM-DD');end if;
 if target is not null then
  select expected into expected_value from pontal_atendimento.requests where item=notice.id;
  if expected_value is null or expected_value is distinct from pontal_atendimento.fingerprint(notice.id,target)
   then raise exception 'O dado difere da correção solicitada. Confira o documento.';end if;
  matched:=true;
 end if;
 begin
  update public.pontal_personal_profiles set full_name=revised.full_name,birth_date=revised.birth_date,
    cpf=revised.cpf,phone=revised.phone,address=revised.address,updated_at=clock_timestamp() where user_id=p_account;
 exception when unique_violation then raise exception 'CPF já utilizado em outro cadastro.';end;
 -- O gatilho pontal_audit_registration grava somente os campos alterados e o administrador.
 if matched then
  update pontal_atendimento.requests set finished=clock_timestamp(),expected=null where item=notice.id and finished is null;
  if not found then raise exception 'Pedido já encerrado.';end if;
  update pontal_alertas.items set enabled=false where id=notice.id and enabled;
  if not found then raise exception 'Pedido indisponível.';end if;
  insert into public.pontal_registration_history(source,subject_id,changed_by,before_data,after_data)
   values('pontal_atendimento.requests',p_account,actor,jsonb_build_object('item',notice.id,'motivo',kind),
     jsonb_build_object('decisao','corrigido pela administração','aprovacao','pendente'));
 end if;
 -- Localizar a mesma pessoa na ordem da conferência após a mudança da revisão.
 select pos into position_idx from (
  select q.user_id,row_number() over(order by req.finished desc nulls last,(req.item is not null),q.ready desc,q.updated_at,q.user_id)-1 pos
  from pontal_atendimento.pending q left join lateral (
   select item,finished from pontal_atendimento.requests where account=q.user_id order by finished desc nulls first limit 1
  ) req on true
 ) ordered where user_id=p_account;
 if position_idx is null then raise exception 'A ficha mudou. Reabra a conferência.';end if;
 info:=pontal_atendimento.review(position_idx,null,null);
 if info#>>'{card,id}' is distinct from p_account::text then raise exception 'A fila mudou. Reabra a conferência.';end if;
 return info||jsonb_build_object('position',position_idx,'resolved',matched);
end $$;

-- A criação exige o mesmo perfil administrativo da conferência.
-- O auxiliar não tem permissão de execução para clientes. A entrada da API sempre usa auth.uid().
create or replace function pontal_atendimento.issue_fields(
 p_actor uuid,p_account uuid,p_rev text,p_fields text[],p_reason text,p_origin text
) returns uuid language plpgsql security invoker set search_path='' as $$
declare
 k uuid:=gen_random_uuid(); current_rev text; doc pontal_private.identity_documents;
 note text:=btrim(coalesce(p_reason,'')); selected text[]; labels text;
begin
 if p_actor is null or p_actor=p_account or not exists(select from public.app_admins where user_id=p_actor)
  or pontal_ronda.navigation_resident(p_account) is not true then
  raise exception 'Confira o morador e o acesso de conferência.' using errcode='42501';
 end if;
 if coalesce(cardinality(p_fields),0) not between 1 and 10 or array_ndims(p_fields)<>1
  or (select count(distinct s) from unnest(p_fields) s)<>cardinality(p_fields)
  or not (p_fields <@ array['full_name','birth_date','cpf','phone','address','ranch','selfie','front','back','other'])
 then raise exception 'Marque os itens a corrigir.';end if;
 if length(note)>500 or note~'[<>]' or ('other'=any(p_fields) and length(btrim(regexp_replace(note,'[[:space:]]+',' ','g')))<5)
 then raise exception 'Explique o que precisa ser corrigido em até 500 caracteres.';end if;
 perform pg_advisory_xact_lock(175471,34);
 perform 1 from public.pontal_personal_profiles where user_id=p_account for update;
 if not found then raise exception 'Ficha ainda não preenchida.';end if;
 select * into doc from pontal_private.identity_documents where user_id=p_account for update;
 perform 1 from pontal_private.ranch_names where user_id=p_account for update;
 if exists(select from pontal_atendimento.requests where account=p_account and finished is null)
 then raise exception 'Já existe um pedido em aberto. Consulte Aguardando correção.';end if;
 select coalesce(q.rev,'ok:'||v.rev) into current_rev from pontal_atendimento.versions v
 left join pontal_atendimento.pending q using(user_id) where v.user_id=p_account;
 if current_rev is null or p_rev is distinct from current_rev then raise exception 'Ficha atualizada. Reabra a conferência.';end if;
 -- Uma imagem única não tem um lado separado que possa ser mantido.
 if (doc.user_id is null or doc.combined) and p_fields && array['front','back'] and not p_fields @> array['front','back']
 then raise exception 'Solicite frente e verso separadamente neste documento.';end if;
 select array_agg(key order by pos),string_agg(label,', ' order by pos) into selected,labels from
 (values (1,'selfie','selfie do rosto'),(2,'front','frente da identidade'),(3,'back','verso da identidade'),
  (4,'full_name','nome completo'),(5,'birth_date','data de nascimento'),(6,'cpf','CPF'),(7,'phone','telefone com DDD'),
  (8,'address','endereço'),(9,'ranch','nome do rancho'),(10,'other','esclarecimento')) f(pos,key,label)
 where key=any(p_fields);
 insert into pontal_alertas.items(id,author,title,body,mode,starts_on,recipients,preset,whatsapp,created_at)
 values(k,p_actor,'Correção do cadastro','Revise os seguintes itens da sua ficha — '||labels||'.'||
  case when note='' then '' else E'\n'||note end,'popup',pontal_alertas.today(),array[p_account],
  'corrigir_ficha:'||p_account::text||':'||k::text,false,clock_timestamp());
 insert into pontal_atendimento.requests(item,account,fields) values(k,p_account,selected);
 insert into public.pontal_registration_history(source,subject_id,changed_by,before_data,after_data)
 values('pontal_atendimento.requests',p_account,p_actor,jsonb_build_object('revisao',current_rev),
  jsonb_build_object('item',k,'decisao','devolvido','campos',selected,'origem',p_origin));
 return k;
end $$;
revoke all on function pontal_atendimento.issue_fields(uuid,uuid,text,text[],text,text) from public,anon,authenticated;

create or replace function pontal_atendimento.ask_fields(p_account uuid,p_rev text,p_fields text[],p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.is_admin() is not true then
  raise exception 'Acesso administrativo necessário.' using errcode='42501';
 end if;
 perform pontal_atendimento.issue_fields(auth.uid(),p_account,p_rev,p_fields,p_reason,'Conferência');
 return pontal_atendimento.review(null,null,null);
end $$;
create or replace function public.pontal_pedir_correcao(p_account uuid,p_rev text,p_fields text[],p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$
 select pontal_atendimento.ask_fields(p_account,p_rev,p_fields,p_reason)
$$;
revoke all on function pontal_atendimento.ask_fields(uuid,text,text[],text),public.pontal_pedir_correcao(uuid,text,text[],text) from public,anon,authenticated;
grant execute on function pontal_atendimento.ask_fields(uuid,text,text[],text),public.pontal_pedir_correcao(uuid,text,text[],text) to authenticated;

-- Somente o destinatário obtém os valores a corrigir. Nunca incluir imagens, caminhos ou dados de terceiros.
create or replace function pontal_atendimento.gate() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('item',q.item,'identity',d.user_id is null,'ranch',r.user_id is null)
 || case when q.fields is null then '{}'::jsonb else jsonb_build_object(
  'fields',q.fields,'reason',i.body,'values',coalesce((
    select jsonb_object_agg(k,v) from jsonb_each(jsonb_build_object('full_name',p.full_name,
     'birth_date',p.birth_date,'phone',p.phone,'cpf',p.cpf,'address',p.address,
     'ranch',case when r.no_name then '' else r.ranch_name end)) as a(k,v)
    where k=any(q.fields)
  ),'{}'::jsonb)) end
 from pontal_atendimento.requests q join pontal_alertas.items i on i.id=q.item
 left join public.pontal_personal_profiles p on p.user_id=q.account
 left join pontal_private.identity_documents d on d.user_id=q.account
 left join pontal_private.ranch_names r on r.user_id=q.account
 where q.account=auth.uid() and q.finished is null
$$;

-- Complementa a política existente exclusivamente nos lados solicitados ao próprio morador.
create or replace function pontal_atendimento.requested_side(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and split_part(p_path,'/',1)=auth.uid()::text
  and p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}-(frente|verso)[.]jpg$'
  and pontal_ronda.navigation_resident(auth.uid()) and exists (
    select 1 from pontal_atendimento.requests q join pontal_alertas.items i on i.id=q.item
    where q.account=auth.uid() and q.finished is null and i.enabled and i.recipients=array[auth.uid()]
    and (case when p_path like '%-frente.jpg' then 'front' else 'back' end)=any(q.fields))
$$;
revoke all on function pontal_atendimento.requested_side(text) from public,anon,authenticated;
grant execute on function pontal_atendimento.requested_side(text) to authenticated;
drop policy if exists pontal_identity_requested_side on storage.objects;
create policy pontal_identity_requested_side on storage.objects for insert to authenticated
 with check(bucket_id='pontal-identity-documents' and pontal_atendimento.requested_side(name));

-- O lote de envio é novo. Não basta reenviar o endereço de uma imagem antiga.
create or replace function pontal_atendimento.submit_fields(p_item uuid,p_data jsonb,p_batch uuid)
returns void language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); req pontal_atendimento.requests; note pontal_alertas.items;
 original public.pontal_personal_profiles; revised public.pontal_personal_profiles;
 doc pontal_private.identity_documents; changes jsonb; needed text[]; field text;
 images text[]:=array['selfie','front','back']; bucket text; path text; old_path text;
 tag text; tags text[]:='{}'; ranch text; reply text;
begin
 if u is null or pontal_ronda.navigation_resident(u) is not true then
  raise exception 'Entre com a conta vinculada à ficha.' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(175471,34);
 select * into note from pontal_alertas.items where id=p_item and recipients=array[u] and enabled
  and mode='popup' and not whatsapp and starts_on<=pontal_alertas.today()
  and preset='corrigir_ficha:'||u::text||':'||p_item::text for update;
 select * into req from pontal_atendimento.requests where account=u and item=p_item and finished is null for update;
 if note.id is null or req.fields is null then raise exception 'Pedido indisponível. Reabra o Pontal.';end if;
 needed:=array(select unnest(req.fields) except select unnest(images));
 if jsonb_typeof(p_data) is distinct from 'object' or p_data-needed<>'{}'::jsonb or not p_data ?& needed
  or (req.fields && images) is distinct from (p_batch is not null)
  or exists(select from jsonb_each(p_data) where jsonb_typeof(value)<>case when key='address' then 'object' else 'string' end)
 then raise exception 'Preencha exatamente os itens solicitados.';end if;
 select * into original from public.pontal_personal_profiles where user_id=u for update;
 if not found then raise exception 'Cadastro indisponível.';end if;
 select * into doc from pontal_private.identity_documents where user_id=u for update;
 changes:=p_data-array['other','ranch'];
 revised:=original;
 if changes<>'{}'::jsonb then
  revised:=pontal_atendimento.validated_fields(original,changes);
  for field in select jsonb_object_keys(changes) loop
   if (to_jsonb(revised)->field) is not distinct from (to_jsonb(original)->field)
    then raise exception 'Altere os dados indicados antes de enviar.';end if;
  end loop;
 end if;
 if p_data?'other' then
  reply:=btrim(p_data->>'other');
  if length(btrim(regexp_replace(reply,'[[:space:]]+',' ','g'))) not between 3 and 500 or length(reply)>500 or reply~'[<>]'
   then raise exception 'Responda à orientação da administração em até 500 caracteres.';end if;
 end if;
 if p_data?'ranch' then
  ranch:=btrim(p_data->>'ranch');
  if ranch~'[<>[:cntrl:]]' or length(ranch)>100 or exists(select from pontal_private.ranch_names r
   where r.user_id=u and coalesce(r.ranch_name,'')=ranch)
   then raise exception 'Confira a alteração no nome do rancho.';end if;
 end if;
 foreach field in array images loop
  if not field=any(req.fields) then continue;end if;
  bucket:=case when field='selfie' then 'pontal-responsible-portraits' else 'pontal-identity-documents' end;
  path:=u::text||'/'||p_batch::text||case field when 'selfie' then '.jpg' when 'front' then '-frente.jpg' else '-verso.jpg' end;
  old_path:=case field when 'selfie' then original.photo_path when 'front' then u::text||'/'||coalesce(doc.front_batch,doc.batch)::text||'-frente.jpg'
   else u::text||'/'||doc.batch::text||case when doc.combined then '-frente.jpg' else '-verso.jpg' end end;
  select o.metadata->>'eTag' into tag from storage.objects o where o.bucket_id=bucket and o.name=path
   and o.created_at>=note.created_at and o.metadata->>'mimetype'='image/jpeg' and (o.metadata->>'size')::bigint>0 for share;
  if not found or path=old_path or tag=any(tags) or exists(select from storage.objects o where o.bucket_id=bucket
    and o.name=old_path and o.metadata->>'eTag'=tag)
   then raise exception 'Use novas fotos, diferentes entre si, nos itens solicitados.';end if;
  if tag is not null then tags:=array_append(tags,tag);end if;
  if field='selfie' then revised.photo_path:=path;end if;
 end loop;
 if revised is distinct from original then
  begin
   update public.pontal_personal_profiles set full_name=revised.full_name,cpf=revised.cpf,phone=revised.phone,
    birth_date=revised.birth_date,address=revised.address,photo_path=revised.photo_path,updated_at=clock_timestamp() where user_id=u;
  exception when unique_violation then raise exception 'Confira o CPF com a administração.';end;
 end if;
 if req.fields && array['front','back'] then
  if req.fields @> array['front','back'] then
   insert into pontal_private.identity_documents(user_id,batch,front_batch,combined,submitted_at)
   values(u,p_batch,null,false,clock_timestamp()) on conflict(user_id) do update
    set batch=excluded.batch,front_batch=null,combined=false,submitted_at=excluded.submitted_at;
  elsif doc.user_id is null or doc.combined then raise exception 'A identidade mudou. Procure a administração.';
  elsif 'front'=any(req.fields) then
   update pontal_private.identity_documents set front_batch=p_batch,submitted_at=clock_timestamp() where user_id=u;
  else
   update pontal_private.identity_documents set front_batch=coalesce(front_batch,batch),batch=p_batch,submitted_at=clock_timestamp() where user_id=u;
  end if;
 end if;
 if p_data?'ranch' then perform public.pontal_save_ranch(nullif(ranch,''),ranch='');end if;
 if reply is not null then update pontal_atendimento.requests set response=reply where item=p_item;end if;
 insert into pontal_alertas.seen(account,item,occurrence) values(u,p_item,note.starts_on);
 update pontal_alertas.items set enabled=false where id=p_item;
 if not exists(select from pontal_atendimento.requests where item=p_item and finished is not null)
 then raise exception 'O reenvio não foi concluído.';end if;
 insert into public.pontal_registration_history(source,subject_id,changed_by,before_data,after_data)
 values('pontal_atendimento.requests',u,u,jsonb_build_object('item',p_item),
 jsonb_build_object('decisao','reenviado','campos',req.fields,'aprovacao','pendente'));
end $$;
create or replace function public.pontal_enviar_correcao(p_item uuid,p_data jsonb,p_batch uuid default null)
returns void language sql security invoker set search_path='' as $$
 select pontal_atendimento.submit_fields(p_item,p_data,p_batch)
$$;
revoke all on function pontal_atendimento.submit_fields(uuid,jsonb,uuid),public.pontal_enviar_correcao(uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function pontal_atendimento.submit_fields(uuid,jsonb,uuid),public.pontal_enviar_correcao(uuid,jsonb,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
