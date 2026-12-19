alter table public.pontal_council_decisions
 add column if not exists receipt_number bigint generated always as identity;
create unique index if not exists pontal_council_decisions_receipt
 on public.pontal_council_decisions(receipt_number);

create or replace function pontal_private.closing_council()
returns setof public.pontal_management_terms
language sql stable set search_path='' as $$
 select t.* from public.pontal_management_terms t
 where t.kind='council' and t.starts_on<=(current_timestamp at time zone 'America/Sao_Paulo')::date
 and t.ends_on>(current_timestamp at time zone 'America/Sao_Paulo')::date
 and cardinality(t.council_accounts)=3 and cardinality(t.council)=3
 and (select count(distinct account) from unnest(t.council_accounts) account)=3;
$$;

-- A origem aprovada não contém as faturas ou transferências geradas por este fechamento.
create or replace function pontal_private.closing_council_source(p_source jsonb,p_period text)
returns jsonb
language sql immutable set search_path='' as $$
 select p_source||jsonb_build_object(
  'invoices',coalesce((select jsonb_agg(i order by i->>'id') from jsonb_array_elements(p_source->'invoices') i
    where i->>'period_id'<>p_period),'[]'::jsonb),
  'invoice_deferrals',coalesce((select jsonb_agg(d order by d->>'id') from jsonb_array_elements(p_source->'invoice_deferrals') d
    where not exists(select from jsonb_array_elements(p_source->'invoices') i
      where i->>'id'=d->>'id' and i->>'period_id'=p_period)),'[]'::jsonb));
$$;
revoke all on function pontal_private.closing_council(),pontal_private.closing_council_source(jsonb,text) from public,anon,authenticated;

create or replace function public.pontal_submit_council_review(p_period text,p_source jsonb,p_worksheet jsonb)
returns uuid
language plpgsql security definer set search_path='' as $$
declare term public.pontal_management_terms; result uuid; source jsonb; version_hash text;
begin
 if not public.is_admin() then raise exception 'Acesso administrativo necessário'; end if;
 perform pg_advisory_xact_lock(175471,31);
 if not exists(select from public.periods where id=p_period and status='draft') then
  raise exception 'Selecione uma competência em rascunho';
 end if;
 source:=public.pontal_financial_source();
 if p_source is distinct from source then raise exception 'Os dados mudaram. Recarregue e confira'; end if;
 select * into term from pontal_private.closing_council();
 if not found then raise exception 'Vincule as três contas ao mandato vigente do Conselho Fiscal'; end if;
 if p_worksheet is null or jsonb_typeof(p_worksheet)<>'object' or octet_length(p_worksheet::text)>500000 then
  raise exception 'Planilha inválida';
 end if;
 version_hash:=encode(sha256(convert_to(pontal_private.closing_council_source(source,p_period)::text,'UTF8')),'hex');
 select r.id into result from public.pontal_council_reviews r
 where r.id=(select v.id from public.pontal_council_reviews v where v.period_id=p_period and v.term_id=term.id
             order by v.created_at desc,v.id desc limit 1)
   and r.source_hash=version_hash and r.worksheet=p_worksheet and r.required=2 and r.audit_source is not null
   and (not exists(select from public.pontal_council_decisions d where d.review_id=r.id and d.decision='return')
        or (select count(*) from public.pontal_council_decisions d
            where d.review_id=r.id and d.decision='approve' and d.user_id=any(term.council_accounts))>=2);
 if result is not null then return result; end if;
 insert into public.pontal_council_reviews(period_id,term_id,required,source_hash,worksheet,created_by,audit_source)
 values(p_period,term.id,2,version_hash,p_worksheet,auth.uid(),public.pontal_council_audit_source(source,p_period))
 returning id into result;
 return result;
end $$;

create or replace function public.pontal_council_review_decision(p_id uuid,p_decision text,p_note text)
returns void
language plpgsql security definer set search_path='' as $$
declare review public.pontal_council_reviews;
begin
 perform pg_advisory_xact_lock(175471,31);
 select * into review from public.pontal_council_reviews where id=p_id for update;
 if not found or not exists(select from pontal_private.closing_council() t
    where t.id=review.term_id and auth.uid()=any(t.council_accounts)) then
  raise exception 'Conta fora do Conselho Fiscal vigente';
 end if;
 if review.required<>2 or review.source_hash<>encode(sha256(convert_to(
      pontal_private.closing_council_source(public.pontal_financial_source(),review.period_id)::text,'UTF8')),'hex')
 or not exists(select from public.periods p where p.id=review.period_id and p.status='draft')
 or exists(select from public.pontal_council_reviews r where r.period_id=review.period_id
           and (r.created_at,r.id)>(review.created_at,review.id)) then
  raise exception 'Planilha desatualizada';
 end if;
 if p_decision='return' and coalesce(trim(p_note),'')='' then raise exception 'Informe o ajuste necessário'; end if;
 insert into public.pontal_council_decisions(review_id,user_id,decision,note)
 values(p_id,auth.uid(),p_decision,coalesce(trim(p_note),''));
end $$;

create or replace function public.pontal_council_review_list()
returns jsonb
language sql stable security definer set search_path='' as $$
 with snapshot as materialized (
  select public.pontal_financial_source() source where public.is_admin()
    or exists(select from pontal_private.closing_council() c where auth.uid()=any(c.council_accounts))
 ), visible as (
  select r.*,t.council,t.council_accounts,p.status,p.financial_snapshot,
   exists(select from pontal_private.closing_council() c where c.id=t.id) active_term,
   p.status='draft' and not exists(select from public.pontal_council_reviews newer
       where newer.period_id=r.period_id and (newer.created_at,newer.id)>(r.created_at,r.id)) latest
  from public.pontal_council_reviews r join public.pontal_management_terms t on t.id=r.term_id
  join public.periods p on p.id=r.period_id
  where public.is_admin() or (auth.uid()=any(t.council_accounts)
    and t.starts_on<=(current_timestamp at time zone 'America/Sao_Paulo')::date
    and t.ends_on>(current_timestamp at time zone 'America/Sao_Paulo')::date)
 ), versions as (
  select r.*,case when r.latest and r.active_term and r.required=2 then
    r.source_hash=encode(sha256(convert_to(pontal_private.closing_council_source(s.source,r.period_id)::text,'UTF8')),'hex')
    else false end as current_version
  from visible r left join snapshot s on true
 )
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',r.id,'period_id',r.period_id,'required',r.required,'created_at',r.created_at,'worksheet',r.worksheet,
  'current',r.current_version,'closed',r.status='closed' and r.financial_snapshot->>'council_review_id'=r.id::text,
  'can_audit',public.pontal_can_audit_council_review(r.term_id),
  'can_review',coalesce(r.current_version and auth.uid()=any(r.council_accounts),false)
    and not exists(select from public.pontal_council_decisions d where d.review_id=r.id and d.user_id=auth.uid()),
  'decisions',coalesce((
    select jsonb_agg(jsonb_build_object('name',r.council[array_position(r.council_accounts,d.user_id)],
      'seat',array_position(r.council_accounts,d.user_id),'decision',d.decision,'note',d.note,'date',d.decided_at,
      'code','CF-'||r.period_id||'-'||lpad(d.receipt_number::text,greatest(4,length(d.receipt_number::text)),'0'))
      order by d.decided_at,d.receipt_number)
    from public.pontal_council_decisions d where d.review_id=r.id and d.user_id=any(r.council_accounts)
  ),'[]'::jsonb)) order by r.created_at desc,r.id desc),'[]'::jsonb)
 from versions r;
$$;

create or replace function public.pontal_require_council_approval()
returns trigger
language plpgsql security definer set search_path='' as $$
declare term public.pontal_management_terms; review public.pontal_council_reviews;
begin
 perform pg_advisory_xact_lock(175471,31);
 select * into term from pontal_private.closing_council();
 if not found then raise exception 'Vincule as três contas ao mandato vigente do Conselho Fiscal'; end if;
 select r.* into review from public.pontal_council_reviews r
 where r.period_id=new.id and r.term_id=term.id order by r.created_at desc,r.id desc limit 1;
 if not found or review.required<>2 or (select count(*) from public.pontal_council_decisions d
   where d.review_id=review.id and d.decision='approve' and d.user_id=any(term.council_accounts))<2 then
  raise exception 'A planilha precisa da aprovação de dois dos três conselheiros fiscais';
 end if;
 if review.source_hash is distinct from encode(sha256(convert_to(
     pontal_private.closing_council_source(public.pontal_financial_source(),new.id)::text,'UTF8')),'hex') then
  raise exception 'Envie a versão atual da planilha ao Conselho Fiscal';
 end if;
 new.financial_snapshot:=coalesce(new.financial_snapshot,'{}'::jsonb)||jsonb_build_object('council_review_id',review.id);
 return new;
end $$;

-- A transição do período é verificada pelo mesmo gatilho nos fechamentos normal e manual.
create or replace function public.pontal_close_reviewed_month(p_period text,p_invoices jsonb,p_summary jsonb,p_source jsonb)
returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Acesso administrativo necessário'; end if;
 return public.pontal_close_month(p_period,p_invoices,p_summary,p_source);
end $$;
revoke all on function public.pontal_require_council_approval() from public,anon,authenticated;
