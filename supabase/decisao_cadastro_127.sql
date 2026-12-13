-- Após correcoes_125.sql. A dispensa é uma decisão administrativa, sem recibo em nome do titular.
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
 and i.recipients=array[p_account] and i.preset=split_part(i.preset,':',1)||':'||p_account::text
 for update of i,r;
 kind:=split_part(notice.preset,':',1);
 if notice.id is null or kind not in ('corrigir_nome','corrigir_nascimento','corrigir_documento','corrigir_verso','completar_cadastro')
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
create or replace function public.pontal_decidir_correcao(
 p_account uuid,p_rev text,p_action text,p_snapshot text default null
) returns jsonb language sql security invoker set search_path='' as $$
 select pontal_atendimento.decide_registration(p_account,p_rev,p_action,p_snapshot)
$$;
revoke all on function pontal_atendimento.decide_registration(uuid,text,text,text),public.pontal_decidir_correcao(uuid,text,text,text) from public,anon,authenticated;
grant execute on function pontal_atendimento.decide_registration(uuid,text,text,text),public.pontal_decidir_correcao(uuid,text,text,text) to authenticated;
