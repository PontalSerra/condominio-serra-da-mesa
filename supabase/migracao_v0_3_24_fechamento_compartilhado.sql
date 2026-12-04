-- Insumos exclusivos do serviço que monta o fechamento sem nomes.
CREATE OR REPLACE FUNCTION public.pontal_monthly_closing_source() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT jsonb_build_object(
    'periods', (SELECT coalesce(jsonb_agg(row), '[]'::jsonb)
      FROM (SELECT id, status FROM public.periods ORDER BY id) row),
    'owners', (SELECT coalesce(jsonb_agg(row), '[]'::jsonb)
      FROM (SELECT id, opening_balance, opening_breakdown, opening_balance_source FROM public.owners ORDER BY id) row),
    'lots', (SELECT coalesce(jsonb_agg(row), '[]'::jsonb)
      FROM (SELECT id, owner_id, number FROM public.lots ORDER BY id) row),
    'financial_links', (SELECT coalesce(jsonb_agg(row), '[]'::jsonb)
      FROM (SELECT id, owner_id, lot_id FROM public.financial_links ORDER BY id) row),
    'invoices', (SELECT coalesce(jsonb_agg(row), '[]'::jsonb)
      FROM (SELECT id, owner_id, period_id, issued_at, due_date, current_amount, items,
        jsonb_build_object('lot_numbers', snapshot->'lot_numbers', 'imported_debt_id', snapshot->>'imported_debt_id') AS snapshot
        FROM public.invoices ORDER BY id) row),
    'historical_invoices', (SELECT coalesce(jsonb_agg(row), '[]'::jsonb)
      FROM (SELECT id, owner_id, period_id, due_date, original_amount, remaining_amount, source_name, paid_date, items,
        jsonb_build_object('B', source_payload->>'B') AS source_payload
        FROM public.historical_invoices ORDER BY id) row),
    'payments', (SELECT coalesce(jsonb_agg(row), '[]'::jsonb)
      FROM (SELECT id, owner_id, paid_at, amount, debt_targets FROM public.payments ORDER BY id) row),
    'payment_adjustments', (SELECT coalesce(jsonb_agg(row), '[]'::jsonb)
      FROM (SELECT id, payment_id, amount, effective_on FROM public.payment_adjustments ORDER BY id) row),
    'historical_payment_links', (SELECT coalesce(jsonb_agg(row), '[]'::jsonb)
      FROM (SELECT id, payment_id, allocations FROM public.historical_payment_links ORDER BY id) row)
  );
$$;

REVOKE ALL ON FUNCTION public.pontal_monthly_closing_source() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pontal_monthly_closing_source() TO service_role;
