-- Atendimento reativo separado das cobranças. Não alterar consentimentos ou permissões de moradores.
create table pontal_wa.support_config (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 enabled_at timestamptz
);
insert into pontal_wa.support_config default values;
create table pontal_wa.support_replies (
 event_id text primary key references pontal_wa.inbox(event_id) on delete cascade,
 reply_key uuid not null unique default gen_random_uuid(),
 topic text not null,
 created_at timestamptz not null default now(),
 state text not null default 'reserved' check(state in ('reserved','accepted','failed','delivered')),
 provider text
);
create index support_recent on pontal_wa.support_replies(created_at);
alter table pontal_wa.support_config enable row level security;
alter table pontal_wa.support_replies enable row level security;
revoke all on pontal_wa.support_config, pontal_wa.support_replies from public,anon,authenticated;
create function public.pontal_wa_support(op text,arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $func$
declare
 sender text:=arg->>'phone'; topic_name text:=arg->>'topic';
 mid text:=arg->>'id'; received timestamptz; started timestamptz; ticket uuid;
 r pontal_wa.support_replies; original boolean; needs_person boolean;
begin
 if current_setting('role',true) is distinct from 'service_role' or auth.uid() is not null then
   raise exception 'Acesso restrito' using errcode='42501';
 end if;
 if op='support_receive' then
  select enabled_at into started from pontal_wa.support_config where singleton and enabled for update;
  received:=to_timestamp((arg->>'time')::bigint);
  if started is null or received is null or received<date_trunc('second',started)
    or received not between now()-interval '1 hour' and now()+interval '2 minutes'
    or coalesce(sender,'') !~ '^55[1-9][0-9]{9,10}$' or coalesce(length(mid),0) not between 1 and 512
    or coalesce(topic_name,'') not in ('menu','mapa','acesso','senha','recibo','pix','comprovante','comprovante_recibo','obrigado','audio','arquivo','sindico','anexo','pessoal','convite')
    or arg->>'stop'='true' or upper(btrim(coalesce(arg->>'body',''))) in ('SAIR','STOP','CANCELAR','AUTORIZO PONTAL')
  then return pontal_wa.run('inbound',arg); end if;
  if exists(select from pontal_wa.inbox where event_id=mid) or exists(select from pontal_wa.choices where event_id=mid)
    then return 'false'; end if;
  original:=(pontal_wa.run('inbound',arg))::boolean;
  -- Nunca vincular um telefone novo a um lote. Preservar o remetente informado pela Meta.
  if original is not true then
   if topic_name='anexo' then return 'false'; end if;
   insert into pontal_wa.inbox(event_id,phone,body)
   values(mid,sender,left(coalesce(arg->>'body','Mensagem sem texto'),2000))
   on conflict do nothing;
   if not found then return 'false'; end if;
  end if;
  if not exists(select from pontal_wa.inbox where event_id=mid and phone=sender and handled_at is null
    and (topic_name<>'anexo' or media_id is not null)) then return 'false'; end if;
  -- Evitar confirmações repetidas enquanto o morador explica o problema.
  needs_person:=topic_name in ('sindico','pessoal','convite');
  if (needs_person or (arg->>'body') ~ '^[[:space:]]*[1-6][[:space:]]*$') and exists(
    select from pontal_wa.support_replies s join pontal_wa.inbox i using(event_id)
    where i.phone=sender and i.handled_at is null and s.created_at>now()-interval '30 minutes'
     and s.topic in ('sindico','pessoal','convite') and s.state<>'failed'
     and (topic_name='pessoal' or topic_name=s.topic or (arg->>'body') ~ '^[[:space:]]*[1-6][[:space:]]*$')
     and not exists(select from pontal_wa.support_replies m join pontal_wa.inbox mi using(event_id)
       where mi.phone=sender and m.topic='menu' and m.created_at>s.created_at and m.state<>'failed')
  ) then return 'false'; end if;
  if (select count(*) from pontal_wa.support_replies s join pontal_wa.inbox i using(event_id)
      where i.phone=sender and s.created_at>now()-interval '5 minutes')>=12
    or (select count(*) from pontal_wa.support_replies where created_at>now()-interval '5 minutes')>=160
    then return 'false'; end if;
  insert into pontal_wa.support_replies(event_id,topic) values(mid,topic_name)
    on conflict do nothing returning reply_key into ticket;
  if ticket is null then return 'false'; end if;
  return jsonb_build_object('reply',ticket);
 end if;
 if op not in ('support_result','support_status') or coalesce(arg->>'key','') !~ '^[0-9a-f-]{36}$' then return 'false'; end if;
 select * into r from pontal_wa.support_replies where reply_key::text=arg->>'key' for update;
 if not found or (r.provider is not null and r.provider is distinct from arg->>'provider') then return 'false'; end if;
 if op='support_result' then
   update pontal_wa.support_replies set provider=arg->>'provider',
    state=case when arg->>'provider' is null then 'failed' else 'accepted' end
    where event_id=r.event_id and state='reserved';
   return 'true';
 end if;
 if not exists(select from pontal_wa.inbox where event_id=r.event_id and phone=sender)
   or nullif(arg->>'provider','') is null then return 'false'; end if;
 if arg->>'billable'='true' then update pontal_wa.support_config set enabled=false; end if;
 if arg->>'state'='failed' then
  update pontal_wa.support_replies set state='failed' where event_id=r.event_id and state<>'delivered';
 elsif arg->>'state' in ('delivered','read') then
  update pontal_wa.support_replies set state='delivered',provider=arg->>'provider' where event_id=r.event_id;
  -- Só respostas informativas com entrega confirmada saem da fila. Nunca encerrar comprovantes ou pedidos de ajuda.
  if r.topic in ('menu','mapa','acesso','senha','recibo','pix','comprovante','comprovante_recibo','obrigado') then
   update pontal_wa.inbox set handled_at=now(),review_phone=null where event_id=r.event_id
    and handled_at is null and media_id is null and payment_id is null;
  end if;
 end if;
 return 'true';
end
$func$;
revoke all on function public.pontal_wa_support(text,jsonb) from public,anon,authenticated;
grant execute on function public.pontal_wa_support(text,jsonb) to service_role;
