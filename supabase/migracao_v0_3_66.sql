-- Transição a partir de dezembro de 2026. Sem alterar faturas ou pagamentos emitidos.
create table if not exists public.invoice_deferrals(
 id uuid primary key references public.invoices(id) on delete restrict,
 amount numeric(3,2) not null check(amount between 0.01 and 0.99),
 effective_on date not null,
 created_at timestamptz not null default now()
);
alter table public.invoice_deferrals enable row level security;
revoke all on public.invoice_deferrals from public,anon,authenticated;
grant select on public.invoice_deferrals to authenticated;
drop policy if exists read_invoice_deferrals on public.invoice_deferrals;
create policy read_invoice_deferrals on public.invoice_deferrals for select to authenticated
 using (exists(select from public.invoices i where i.id=invoice_deferrals.id and (public.is_admin() or public.can_view_owner(i.owner_id))));

create or replace function public.pontal_validate_invoice_rounding(p_owner uuid,p_period text,p_items jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare prev public.invoices; previous_adjustment numeric; moved numeric; base numeric; net numeric;
 discount numeric; carry numeric; addition numeric; previous_due numeric; deferred numeric;
begin
 select i.* into prev from public.invoices i where i.owner_id=p_owner and i.period_id<p_period order by i.period_id desc limit 1;
 select coalesce(sum((x->>'amount')::numeric),0) into previous_adjustment from jsonb_array_elements(prev.items) x
  where x->>'code' in ('rounding','rounding_carry','rounding_deferred');
 select coalesce(sum(amount),0) into moved from public.invoice_deferrals where id=prev.id;
 if jsonb_typeof(p_items) is distinct from 'array' or exists(
  select from jsonb_array_elements(p_items) x where jsonb_typeof(x->'amount') is distinct from 'number'
   or (x->>'amount')::numeric<>round((x->>'amount')::numeric,2)
 ) or exists(select from jsonb_array_elements(p_items) x where x->>'code' like 'rounding%'
  group by x->>'code' having count(*)>1 or x->>'code' not in ('rounding','rounding_carry','rounding_discount','rounding_previous','rounding_deferred'))
 then raise exception 'Confira as rubricas de arredondamento da fatura';end if;
 select
  coalesce(sum((x->>'amount')::numeric) filter(where coalesce(x->>'code','') not like 'rounding%'),0),
  coalesce(sum((x->>'amount')::numeric) filter(where x->>'code'='rounding_discount'),0),
  coalesce(sum((x->>'amount')::numeric) filter(where x->>'code'='rounding_carry'),0),
  coalesce(sum((x->>'amount')::numeric) filter(where x->>'code'='rounding'),0),
  coalesce(sum((x->>'amount')::numeric) filter(where x->>'code'='rounding_previous'),0),
  coalesce(sum((x->>'amount')::numeric) filter(where x->>'code'='rounding_deferred'),0)
 into base,discount,carry,addition,previous_due,deferred from jsonb_array_elements(p_items) x;
 net:=greatest(base-previous_adjustment+moved,0);
 if base<0 or discount<>-greatest(previous_adjustment,0) or carry<>greatest(previous_adjustment-base-moved,0)
   or (p_period<'2026-12' and (addition<>ceil(net)-net or deferred<>0 or previous_due<>0))
   or (p_period>='2026-12' and (addition<>0 or previous_due<>greatest(-previous_adjustment,0)+moved or deferred<>floor(net)-net))
 then raise exception 'Confira o arredondamento e os centavos da última fatura do titular';end if;
end $$;
revoke all on function public.pontal_validate_invoice_rounding(uuid,text,jsonb) from public,anon,authenticated;

-- Preservar permissões e verificações já instaladas nas fontes do Conselho e do fechamento.
do $update$
declare f regprocedure; original text; updated text;
begin
 foreach f in array array['public.pontal_source_snapshot()'::regprocedure,'public.pontal_financial_source()'::regprocedure,
  'public.pontal_council_audit_source(jsonb,text)'::regprocedure,
  to_regprocedure('pontal_private.pontal_monthly_closing_source()'),to_regprocedure('public.pontal_monthly_closing_source()'),
  to_regprocedure('pontal_wa.source(text)')] loop
  if f is null then continue;end if;
  original:=pg_get_functiondef(f);
  if original like '%invoice_deferrals%' then continue;end if;
  if original like '%pontal_council_audit_source(%' then
   updated:=replace(original,$s$('invoices', ARRAY[$s$,$s$('invoice_deferrals', ARRAY['id','amount','effective_on']),('invoices', ARRAY[$s$);
  elsif original like '%pontal_monthly_closing_source(%' then
   if original not like '%public.invoices%' then continue;end if;
   updated:=replace(original,$s$'invoices', (SELECT$s$,$s$'invoice_deferrals', (SELECT coalesce(jsonb_agg(d),'[]'::jsonb) FROM (SELECT id,amount,effective_on FROM public.invoice_deferrals) d),
    'invoices', (SELECT$s$);
  elsif original like '%pontal_wa.source(%' then
   -- O serviço de mensagens usa apenas o valor líquido exigível do documento de origem.
   updated:=replace(original,'i.due_date,i.current_amount,',
    'i.due_date,i.current_amount-coalesce((select amount from public.invoice_deferrals d where d.id=i.id),0) as current_amount,');
  else
   updated:=replace(original,$s$'invoices','payments'$s$,$s$'invoices','invoice_deferrals','payments'$s$);
  end if;
  if original=updated then raise exception 'Confira a versão da fonte %',f;end if;
  execute updated;
 end loop;
end $update$;

CREATE OR REPLACE FUNCTION public.pontal_close_manual_month(p_period text,p_invoices jsonb,p_summary jsonb,p_source jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.periods; plan jsonb; item jsonb; bill jsonb; entries jsonb; owner uuid; total numeric; prior_credit numeric;
 issued timestamptz:=now(); expected integer; author jsonb; base_total numeric;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 LOCK TABLE public.owners,public.lots,public.meter_readings,public.payments,public.financial_links,public.fee_rules,public.allocation_rules,public.expenses IN SHARE MODE;
 SELECT * INTO p FROM public.periods WHERE id=p_period FOR UPDATE;
 IF NOT FOUND OR p.status<>'draft' OR p.manual_billing IS NULL THEN RAISE EXCEPTION 'Salve a planilha manual do mês primeiro'; END IF;
 IF p_source IS DISTINCT FROM public.pontal_source_snapshot() THEN RAISE EXCEPTION 'Os dados mudaram. Confira novamente'; END IF;
 IF EXISTS(SELECT 1 FROM public.invoices WHERE period_id>p_period OR (period_id=p_period AND NOT p.revision_open))
   OR EXISTS(SELECT 1 FROM public.periods WHERE id>p_period AND status='closed') THEN RAISE EXCEPTION 'Há uma competência emitida incompatível'; END IF;
 IF EXISTS(SELECT 1 FROM public.owners o WHERE o.id IN(SELECT public.pontal_manual_owners(p_period)) AND NOT o.opening_balance_reviewed)
 THEN RAISE EXCEPTION 'Confira os saldos de abertura'; END IF;
 plan:=p.manual_billing->'rows';
 PERFORM public.pontal_validate_manual_rows(p_period,plan);
 SELECT count(*) INTO expected FROM jsonb_object_keys(plan);
 IF jsonb_typeof(p_invoices) IS DISTINCT FROM 'array' OR jsonb_array_length(p_invoices)<>expected
  OR (SELECT count(DISTINCT x->>'owner_id') FROM jsonb_array_elements(p_invoices) x)<>expected THEN RAISE EXCEPTION 'Confira todos os responsáveis'; END IF;
 author:=p.manual_billing-'rows';
 PERFORM set_config('pontal.manual_close',p_period,true);
 FOR bill IN SELECT * FROM jsonb_array_elements(p_invoices) LOOP
  owner:=(bill->>'owner_id')::uuid;
  item:=plan->owner::text;
  IF item IS NULL OR jsonb_typeof(bill->'items') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Fatura fora da planilha manual'; END IF;
  entries:=bill->'items';
  IF EXISTS(SELECT 1 FROM jsonb_each(item) x WHERE
     (SELECT count(*) FROM jsonb_array_elements(entries) e WHERE e->>'code'=x.key AND (e->>'amount')::numeric=(x.value::text)::numeric)<>1)
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(entries) e WHERE NOT (coalesce(e->>'code','')=ANY(ARRAY['energy','water','fee','salary','caretakerUtilities','lighting','provision13','vacation','legacyExtra','solar','sheetRounding','rounding_discount','rounding_carry','rounding_previous','rounding_deferred'])))
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(entries) e WHERE e->>'code'='sheetRounding' AND NOT(item ? 'sheetRounding'))
   OR (SELECT count(*) FROM jsonb_array_elements(entries))<>(SELECT count(DISTINCT e->>'code') FROM jsonb_array_elements(entries) e)
  THEN RAISE EXCEPTION 'Rubricas diferentes dos valores manuais salvos'; END IF;
  IF p_period>='2026-12' THEN
   PERFORM public.pontal_validate_invoice_rounding(owner,p_period,entries);
   SELECT sum((e->>'amount')::numeric) INTO total FROM jsonb_array_elements(entries) e;
   IF total IS DISTINCT FROM (bill->>'current_amount')::numeric THEN RAISE EXCEPTION 'Total da fatura manual incompatível'; END IF;
  ELSE
   IF EXISTS(SELECT FROM jsonb_array_elements(entries) e WHERE e->>'code' IN ('rounding_previous','rounding_deferred')) THEN RAISE EXCEPTION 'Competência anterior ao novo arredondamento'; END IF;
  SELECT coalesce(sum((e->>'amount')::numeric),0) INTO prior_credit FROM
   (SELECT i.items FROM public.invoices i WHERE i.owner_id=owner AND i.period_id<p_period ORDER BY i.period_id DESC LIMIT 1) prev
   CROSS JOIN LATERAL jsonb_array_elements(prev.items) e WHERE e->>'code' IN ('rounding','rounding_carry');
  SELECT sum((x.value::text)::numeric) INTO base_total FROM jsonb_each(item) x;
  SELECT sum((e->>'amount')::numeric) INTO total FROM jsonb_array_elements(entries) e;
  IF total IS DISTINCT FROM greatest(base_total-prior_credit,0) OR total IS DISTINCT FROM (bill->>'current_amount')::numeric
   OR (SELECT coalesce(sum((e->>'amount')::numeric),0) FROM jsonb_array_elements(entries) e WHERE e->>'code'='rounding_discount')<>-prior_credit
   OR (SELECT coalesce(sum((e->>'amount')::numeric),0) FROM jsonb_array_elements(entries) e WHERE e->>'code'='rounding_carry')<>greatest(prior_credit-base_total,0)
  THEN RAISE EXCEPTION 'Total da fatura manual incompatível'; END IF;
  END IF;
  IF p.revision_open THEN
   UPDATE public.invoices i SET items=entries,current_amount=total,snapshot=coalesce(bill->'snapshot','{}')||jsonb_build_object('manual_billing',author,'revised_at',issued,'revised_by',auth.uid())||jsonb_strip_nulls(jsonb_build_object('imported_debt_id',i.snapshot->'imported_debt_id'))
    WHERE i.period_id=p_period AND i.owner_id=owner;
   IF NOT FOUND THEN RAISE EXCEPTION 'Fatura original da retificação não localizada'; END IF;
  ELSE
   INSERT INTO public.invoices(id,period_id,owner_id,due_date,items,current_amount,previous_balance_at_issue,issued_at,snapshot)
   VALUES((bill->>'id')::uuid,p_period,owner,p.due_date,entries,total,0,issued,coalesce(bill->'snapshot','{}')||jsonb_build_object('manual_billing',author));
  END IF;
 END LOOP;
 UPDATE public.periods SET status='closed',closed_at=issued,revision_open=false,
  financial_snapshot=coalesce(p_summary,'{}')||jsonb_build_object('manual_billing',author) WHERE id=p_period;
 PERFORM set_config('pontal.manual_close','',true);
 RETURN jsonb_build_object('ok',true,'invoices',expected);
END $$;
