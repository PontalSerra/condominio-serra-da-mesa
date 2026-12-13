-- Adesão individual. Aplicar após whatsapp_117.sql. Não modifica a pausa nem cria disparos.
begin;
create schema if not exists pontal_wa_app;
revoke all on schema pontal_wa_app from public,anon,authenticated;
grant usage on schema pontal_wa_app to authenticated;

-- A conta autenticada só pode decidir pelo seu contato de cobrança único.
-- Nenhum dado financeiro ou telefone completo volta na resposta.
create or replace function pontal_wa_app.preference(p_owner uuid,p_choice text,p_revision text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); c record; ev text; rev text; state text; pending boolean; enabled boolean;
begin
 if u is null then return null; end if;
 if p_owner is null and p_choice is null then
  select owner_id into p_owner from pontal_wa.contacts where user_id=u;
 end if;
 if p_owner is null then return null; end if;
 if p_choice is not null then
  if p_choice not in ('yes','no') or p_revision is null then raise exception 'Escolha inválida'; end if;
  perform 1 from pontal_wa.settings where singleton for update;
  if not found then raise exception 'Serviço indisponível'; end if;
 end if;
 select * into c from pontal_wa.contacts where user_id=u and owner_id=p_owner;
 if not found then return null; end if;
 select event_id into ev from pontal_wa.choices where phone=c.phone
  order by happened_at desc,allowed asc,recorded_at desc,event_id desc limit 1;
 state:=case when c.authorized then 'yes' when ev is null then 'ask' else 'no' end;
 -- A revisão muda com o telefone, o vínculo e decisões tomadas em outros canais.
 rev:=encode(sha256(convert_to(concat_ws('|','finance-v1',u,p_owner,c.phone,ev),'UTF8')),'hex');
 if p_choice is not null then
  if p_revision is distinct from rev then raise exception 'Preferência alterada. Consulte novamente.'; end if;
  if p_choice<>state then
   insert into pontal_wa.choices(event_id,phone,owner_id,user_id,allowed,happened_at)
   values('app:finance-v1:'||gen_random_uuid(),c.phone,p_owner,u,p_choice='yes',clock_timestamp());
   if p_choice='no' then
    update pontal_wa.inbox set review_phone=null where review_phone=c.phone and handled_at is null;
   end if;
  end if;
  return pontal_wa_app.preference(p_owner,null,null);
 end if;
 select exists(select from pontal_wa.inbox where review_phone=c.phone and handled_at is null) into pending;
 select not paused and live_from<=now() into enabled from pontal_wa.settings where singleton;
 return jsonb_build_object('owner',p_owner,'state',state,'last4',right(c.phone,4),'revision',rev,
                           'review',pending,'paused',enabled is not true);
end $$;
revoke all on function pontal_wa_app.preference(uuid,text,text) from public,anon,authenticated;
grant execute on function pontal_wa_app.preference(uuid,text,text) to authenticated;
create or replace function public.pontal_wa_preference(p_owner uuid,p_choice text default null,p_revision text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select pontal_wa_app.preference(p_owner,p_choice,p_revision)
$$;
revoke all on function public.pontal_wa_preference(uuid,text,text) from public,anon,authenticated;
grant execute on function public.pontal_wa_preference(uuid,text,text) to authenticated;
commit;
