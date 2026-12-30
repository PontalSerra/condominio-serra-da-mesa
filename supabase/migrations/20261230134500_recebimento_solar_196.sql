-- 196. O comprovante continua apontando para o depósito original, que é imutável.
-- A parcela destinada ao investimento sai do razão ordinário na mesma transação.
alter table public.payment_adjustments
 add column if not exists solar_balance_after numeric(14,2),
 add column if not exists solar_quota numeric(14,2);
alter table public.payment_adjustments drop constraint if exists payment_adjustments_kind_check;
alter table public.payment_adjustments add constraint payment_adjustments_kind_check check (
 (kind in ('cancel','refund') and solar_balance_after is null and solar_quota is null) or
 (kind='solar' and solar_balance_after is not null and solar_balance_after>=0 and solar_quota is not null)
);
create unique index if not exists pontal_one_solar_portion
 on public.payment_adjustments(payment_id) where kind='solar';

-- Somente a rotina de recebimento pode criar a parcela vinculada. Não aceitar
-- edições ou estornos avulsos que desfaçam o vínculo entre os dois controles.
create or replace function pontal_private.guard_solar_receipt()
returns trigger language plpgsql security definer set search_path='' as $$
declare a public.payment_adjustments;
begin
 if tg_op<>'INSERT' then
  if old.source_key like 'recebimento:%' or exists(
    select 1 from public.payment_adjustments x where x.kind='solar'
     and (x.id=old.id or 'cancel:'||x.id::text=old.source_key)
  ) then raise exception 'Corrija o recebimento conjunto no Caixa'; end if;
  if tg_op='DELETE' then return old; end if;
 end if;
 if new.source_key like 'recebimento:%' then
  if tg_op<>'INSERT' or new.kind<>'payment' or not exists(
   select 1 from public.payment_adjustments x join public.solar_participants s on s.owner_id=x.owner_id
    where x.kind='solar' and x.id=new.id and x.amount=new.amount and x.effective_on=new.paid_at
     and s.id=new.participant_id and new.source_key='recebimento:'||x.payment_id::text
  ) then raise exception 'Parcela solar sem recebimento correspondente';end if;
 elsif new.source_key like 'cancel:%' then
  select * into a from public.payment_adjustments x where x.kind='solar' and new.source_key='cancel:'||x.id::text;
  if found and (tg_op<>'INSERT' or new.kind<>'reversal' or new.amount<>a.amount or not exists(
    select 1 from public.payment_adjustments c join public.solar_transactions t on t.id=a.id
     where c.payment_id=a.payment_id and c.kind='cancel' and c.id=new.id and t.participant_id=new.participant_id
      and c.effective_on=new.paid_at
  )) then raise exception 'Cancele o recebimento conjunto no Caixa';end if;
 end if;
 return new;
end$$;
revoke all on function pontal_private.guard_solar_receipt() from public,anon,authenticated;
drop trigger if exists pontal_linked_solar_guard on public.solar_transactions;
create trigger pontal_linked_solar_guard before insert or update or delete on public.solar_transactions
 for each row execute function pontal_private.guard_solar_receipt();

-- O cancelamento integral do lançamento corrige as duas partes. Devoluções
-- parciais continuam incidindo apenas sobre a parcela ordinária.
create or replace function pontal_private.reverse_linked_solar()
returns trigger language plpgsql security definer set search_path='' as $$
declare link public.payment_adjustments;who uuid;
begin
 select * into link from public.payment_adjustments where payment_id=new.payment_id and kind='solar';
 if not found then return new;end if;
 if exists(select 1 from public.payment_adjustments where payment_id=new.payment_id and kind='refund')
  then raise exception 'Há devolução anterior. Confira o histórico antes de cancelar.';end if;
 select participant_id into strict who from public.solar_transactions where id=link.id;
 insert into public.solar_transactions(id,participant_id,kind,amount,paid_at,reference,source_key)
 values(new.id,who,'reversal',link.amount,new.effective_on,'Cancelamento do recebimento conjunto','cancel:'||link.id::text);
 return new;
end$$;
revoke all on function pontal_private.reverse_linked_solar() from public,anon,authenticated;
drop trigger if exists pontal_reverse_linked_solar on public.payment_adjustments;
create trigger pontal_reverse_linked_solar after insert on public.payment_adjustments
 for each row when (new.kind='cancel') execute function pontal_private.reverse_linked_solar();

-- Uso interno. Não é exposta ao cliente. A regularização de um depósito anterior
-- exige conferência dos saldos e da origem antes da chamada pelo administrador.
create or replace function pontal_private.allocate_solar_receipt(
 p_id uuid,p_participant uuid,p_solar numeric,p_expected numeric,p_actor uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare dep public.payments; solar public.solar_participants; portion uuid:=gen_random_uuid();
 quota numeric; owed numeric; balance_after numeric;
begin
 perform pg_advisory_xact_lock(175471,31);
 select * into strict dep from public.payments where id=p_id for update;
 if p_actor is null or not exists(select from public.app_admins where user_id=p_actor)
  then raise exception 'Acesso administrativo necessário' using errcode='42501';end if;
 if p_solar is null or p_solar<=0 or p_solar>=dep.amount or p_solar<>round(p_solar,2)
    or p_expected is null or dep.paid_at>(now() at time zone 'America/Sao_Paulo')::date
  then raise exception 'Confira o total recebido e a parcela de energia solar';end if;
 if exists(select from public.payment_adjustments where payment_id=p_id)
   or exists(select from public.historical_payment_links where payment_id=p_id)
  then raise exception 'Recebimento já destinado ou ajustado';end if;
 select * into solar from public.solar_participants where id=p_participant and owner_id=dep.owner_id for update;
 if not found then raise exception 'A cota não pertence a este titular';end if;
 lock table public.solar_transactions in share row exclusive mode;
 select solar.quota+coalesce(sum(t.amount) filter(where t.kind='adjustment'),0),
  solar.quota+coalesce(sum(case when t.kind='payment' then -t.amount else t.amount end),0)
 into quota,owed from public.solar_transactions t where t.participant_id=solar.id;
 if owed is distinct from p_expected or owed<p_solar then
  raise exception 'O saldo solar mudou. Atualize e confira o recebimento.';end if;
 balance_after:=owed-p_solar;
 insert into public.payment_adjustments(id,payment_id,owner_id,kind,amount,effective_on,reason,reference,created_by,solar_balance_after,solar_quota)
 values(portion,p_id,dep.owner_id,'solar',p_solar,dep.paid_at,'Destinação à cota de energia solar','Recebimento conjunto',p_actor,balance_after,quota);
 insert into public.solar_transactions(id,participant_id,kind,amount,paid_at,reference,source_key)
 values(portion,solar.id,'payment',p_solar,dep.paid_at,'Parcela do recebimento conjunto','recebimento:'||p_id::text);
 return jsonb_build_object('ok',true,'solar',p_solar,'solar_balance_after',balance_after,'ordinary',dep.amount-p_solar);
end$$;
revoke all on function pontal_private.allocate_solar_receipt(uuid,uuid,numeric,numeric,uuid) from public,anon,authenticated;

-- O registro administrativo reutiliza os controles de referência bancária,
-- comprovante, solicitação de Pix, duplicidade, titular e faturas.
create or replace function public.pontal_record_split_payment(
 p_id uuid,p_owner uuid,p_date date,p_amount numeric,p_method text,p_reference text,
 p_targets text[],p_request uuid,p_bank_id text,p_event text,
 p_participant uuid,p_solar numeric,p_expected numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare was_recorded boolean; prior public.payment_adjustments; actor uuid:=auth.uid();
begin
 if actor is null or not public.is_admin() then raise exception 'Acesso administrativo necessário' using errcode='42501';end if;
 perform pg_advisory_xact_lock(175471,31);
 select exists(select from public.payments where id=p_id) into was_recorded;
 if was_recorded then
  select * into prior from public.payment_adjustments where payment_id=p_id and kind='solar';
  if not found or prior.amount is distinct from p_solar or prior.owner_id is distinct from p_owner or
    not exists(select from public.solar_transactions where id=prior.id and participant_id=p_participant)
    or exists(select from public.payment_adjustments where payment_id=p_id and kind='cancel')
   then raise exception 'Este recebimento já foi registrado. Confira o histórico.';end if;
 end if;
 if p_bank_id is not null then
  perform public.pontal_payment_with_id(p_bank_id,p_event,p_id,p_owner,p_date,p_amount,p_method,p_reference,p_targets,p_request);
 elsif p_event is not null then
  perform public.pontal_record_wa_payment(p_event,p_id,p_owner,p_date,p_amount,p_method,p_reference,p_targets,p_request);
 else
  perform public.pontal_record_payment(p_id,p_owner,p_date,p_amount,p_method,p_reference,p_targets,p_request);
 end if;
 if was_recorded then return jsonb_build_object('ok',true,'already_recorded',true);end if;
 return pontal_private.allocate_solar_receipt(p_id,p_participant,p_solar,p_expected,actor);
end$$;
revoke all on function public.pontal_record_split_payment(uuid,uuid,date,numeric,text,text,text[],uuid,text,text,uuid,numeric,numeric) from public,anon,authenticated;
grant execute on function public.pontal_record_split_payment(uuid,uuid,date,numeric,text,text,text[],uuid,text,text,uuid,numeric,numeric) to authenticated;
