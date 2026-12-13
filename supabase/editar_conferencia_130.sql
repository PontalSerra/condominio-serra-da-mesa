-- Depois de decisao_cadastro_127.sql. Edita apenas uma ficha em conferência.
create or replace function pontal_atendimento.edit_registration(
 p_account uuid,p_rev text,p_changes jsonb,p_snapshot text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); original public.pontal_personal_profiles; revised public.pontal_personal_profiles;
 notice pontal_alertas.items; expected_value bytea; kind text; target text; current_rev text;
 a jsonb; digits text; total int; idx int; matched boolean:=false; position_idx int; info jsonb;
begin
 if actor is null or public.is_admin() is not true or actor=p_account then
  raise exception 'A edição exige outro administrador.' using errcode='42501';
 end if;
 if jsonb_typeof(p_changes) is distinct from 'object' or p_changes='{}'::jsonb
    or (p_changes-array['full_name','cpf','phone','birth_date','address'])<>'{}'::jsonb
    or exists(select from jsonb_each(p_changes) where jsonb_typeof(value)<>case when key='address' then 'object' else 'string' end)
 then raise exception 'Confira os campos da alteração.';end if;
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
create or replace function public.pontal_editar_conferencia(p_account uuid,p_rev text,p_changes jsonb,p_snapshot text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select pontal_atendimento.edit_registration(p_account,p_rev,p_changes,p_snapshot)
$$;
revoke all on function pontal_atendimento.edit_registration(uuid,text,jsonb,text),public.pontal_editar_conferencia(uuid,text,jsonb,text) from public,anon,authenticated;
grant execute on function pontal_atendimento.edit_registration(uuid,text,jsonb,text),public.pontal_editar_conferencia(uuid,text,jsonb,text) to authenticated;
