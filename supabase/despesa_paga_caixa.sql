-- A conta e sua baixa são gravadas na mesma transação.
create or replace function public.pontal_finance_paid_expense(
 p_id uuid, p_description text, p_category text, p_date date, p_amount numeric,
 p_receipt_path text default null, p_receipt_name text default null
) returns void language plpgsql security invoker set search_path='' as $$
declare
 description_value text := btrim(p_description);
 category_value text := btrim(p_category);
begin
 if not public.is_admin() then
  raise exception 'Acesso administrativo necessário' using errcode='42501';
 end if;
 if p_id is null or coalesce(length(description_value),0) not between 3 and 200
    or coalesce(length(category_value),0) not between 2 and 80 then
  raise exception 'Confira a descrição e a categoria da despesa';
 end if;
 insert into public.finance_entries(id,direction,description,category,issued_on,due_on,amount)
 values(p_id,'payable',description_value,category_value,p_date,p_date,p_amount)
 on conflict(id) do nothing;
 if not found then
  if exists (
   select 1 from public.finance_entries e join public.finance_settlements s on s.entry_id=e.id
   where e.id=p_id and s.id=p_id and e.created_by=auth.uid() and e.direction='payable'
     and e.description=description_value and e.category=category_value and e.issued_on=p_date
     and s.amount=p_amount and s.settled_on=p_date
     and s.receipt_path is not distinct from p_receipt_path
     and s.receipt_name is not distinct from p_receipt_name
  ) then return;
  end if;
  raise exception 'Este lançamento já foi usado. Confira o histórico do Caixa.';
 end if;
 perform public.pontal_finance_settle(p_id,p_id,p_date,p_amount,'',p_receipt_path,p_receipt_name);
end;
$$;
revoke all on function public.pontal_finance_paid_expense(uuid,text,text,date,numeric,text,text) from public, anon;
grant execute on function public.pontal_finance_paid_expense(uuid,text,text,date,numeric,text,text) to authenticated;
