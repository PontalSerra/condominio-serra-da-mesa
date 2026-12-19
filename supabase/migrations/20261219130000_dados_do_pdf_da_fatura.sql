create table if not exists pontal_private.invoice_signatures (
  user_id uuid primary key references auth.users(id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  ink text not null check (ink in ('red', 'blue'))
);
alter table pontal_private.invoice_signatures enable row level security;
revoke all on pontal_private.invoice_signatures from public, anon, authenticated;

-- Return document fields only. Audit records and account IDs stay private.
create or replace function pontal_private.invoice_document_details(p_owner uuid, p_payment uuid)
returns table(ranch text, signer text, ink text, receipt_id uuid, issued_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select nullif(btrim(r.ranch_name), ''), signature.label, signature.ink, p.id, statement_timestamp()
  from public.owners o
  left join pontal_private.ranch_names r on r.user_id = o.login_user_id and r.no_name is false
  left join public.payments p on p.id = p_payment and p.owner_id = o.id
  left join lateral (
    select a.actor from public.audit_log a
    where a.table_name = 'payments' and a.operation = 'INSERT' and a.record_id = p.id::text
    order by a.id limit 1
  ) registration on true
  left join pontal_private.invoice_signatures signature on signature.user_id = registration.actor
  where o.id = p_owner and (select auth.uid()) is not null
    and ((select public.is_admin()) or public.can_view_owner(o.id));
$$;
revoke all on function pontal_private.invoice_document_details(uuid, uuid) from public, anon, authenticated;

create or replace function public.pontal_invoice_document_details(p_owner uuid, p_payment uuid default null)
returns table(ranch text, signer text, ink text, receipt_id uuid, issued_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select * from pontal_private.invoice_document_details(p_owner, p_payment);
$$;
revoke all on function public.pontal_invoice_document_details(uuid, uuid) from public, anon;
grant execute on function public.pontal_invoice_document_details(uuid, uuid) to authenticated;
