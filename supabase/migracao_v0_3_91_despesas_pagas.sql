-- Consulta de saídas efetivas. O Caixa permanece restrito à administração.
create table pontal_private.outgoing_files(
 id uuid primary key default gen_random_uuid(),
 payment uuid not null, source text not null check(source in ('caixa','pessoal')),
 kind text not null check(kind in ('Nota fiscal','Comprovante','Recibo','Contrato','Outro documento')),
 path text unique, community_id uuid references public.community_items(id) on delete cascade,
 created_at timestamptz not null default now(), created_by uuid default auth.uid(),
 withdrawn_at timestamptz, withdrawn_by uuid,
 check(num_nonnulls(path,community_id)=1),unique(source,payment,community_id)
);
alter table pontal_private.outgoing_files enable row level security;
revoke all on pontal_private.outgoing_files from public,anon,authenticated;
create view pontal_private.outgoing_paid as
 select 'caixa'::text source,s.id payment,s.settled_on paid_on,s.amount,e.description,e.category,
 case when s.receipt_path like 'comprovantes/%' then s.receipt_path end as proof
 from public.finance_entries e join public.finance_settlements s on s.entry_id=e.id
 where e.direction='payable' and e.cancelled_at is null and s.reversed_at is null
 union all
 select 'pessoal',p.id,p.paid_at,p.amount,case when p.type='13' then '13º do caseiro' else 'Férias do caseiro' end,'Pessoal',null
 from public.employee_payouts p where p.paid_at<=(now() at time zone 'America/Sao_Paulo')::date;
revoke all on pontal_private.outgoing_paid from public,anon,authenticated;

create function pontal_private.outgoing_access(object_name text) returns boolean
 language sql stable security definer set search_path='' as $$
 select pontal_ronda.navigation_resident(auth.uid()) and exists(
 select 1 from pontal_private.outgoing_paid p
 where p.proof=object_name or exists(
 select 1 from pontal_private.outgoing_files f where f.source=p.source and f.payment=p.payment
 and f.path=object_name and f.withdrawn_at is null))
$$;
revoke all on function pontal_private.outgoing_access(text) from public,anon;
grant execute on function pontal_private.outgoing_access(text) to authenticated;
create policy pontal_active_outgoing on storage.objects for select to authenticated
 using(bucket_id='expense-receipts' and pontal_private.outgoing_access(name));

create function public.pontal_outgoing_history() returns jsonb
 language plpgsql stable security definer set search_path='' as $$
begin
 if not (public.is_admin() is true or pontal_ronda.navigation_resident(auth.uid()) is true)
 then raise exception 'Acesso restrito.' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('files',coalesce((
  select jsonb_agg(jsonb_build_object('kind',f.kind,'path',f.path,'community',f.community_id,'id',f.id) order by f.created_at,f.id)
  from pontal_private.outgoing_files f left join public.community_items c on c.id=f.community_id
  where f.payment=p.payment and f.source=p.source and f.withdrawn_at is null
   and (f.path is not null or (c.published and c.document_path is not null))
 ),'[]'::jsonb)) order by p.paid_on desc,p.payment) from pontal_private.outgoing_paid p),'[]'::jsonb);
end $$;
revoke all on function public.pontal_outgoing_history() from public,anon;
grant execute on function public.pontal_outgoing_history() to authenticated;

create function public.pontal_outgoing_attach(p_source text,p_payment uuid,p_kind text,p_path text) returns void
 language plpgsql security definer set search_path='' as $$
begin
 if public.is_admin() is not true then raise exception 'Acesso administrativo necessário.' using errcode='42501'; end if;
 if not exists(select from pontal_private.outgoing_paid where source=p_source and payment=p_payment)
 then raise exception 'Pagamento indisponível.';end if;
 if p_path !~ '^despesas/[0-9a-f-]{36}[.](jpg|png|webp|pdf)$' or not exists(
 select from storage.objects where bucket_id='expense-receipts' and name=p_path)
 then raise exception 'Documento indisponível.';end if;
 insert into pontal_private.outgoing_files(source,payment,kind,path) values(p_source,p_payment,p_kind,p_path);
end $$;
create function public.pontal_outgoing_withdraw(p_file uuid) returns void
 language plpgsql security definer set search_path='' as $$
begin
 if public.is_admin() is not true then raise exception 'Acesso administrativo necessário.' using errcode='42501';end if;
 update pontal_private.outgoing_files set withdrawn_at=now(),withdrawn_by=auth.uid() where id=p_file and withdrawn_at is null;
 if not found then raise exception 'Documento indisponível.';end if;
end $$;
revoke all on function public.pontal_outgoing_attach(text,uuid,text,text),public.pontal_outgoing_withdraw(uuid) from public,anon;
grant execute on function public.pontal_outgoing_attach(text,uuid,text,text),public.pontal_outgoing_withdraw(uuid) to authenticated;
