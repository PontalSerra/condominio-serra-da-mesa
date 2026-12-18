-- Arquivo documental somente para leitura. Fora do razão e das integrações.
create table public.lot_archive_2025 (
 month smallint not null check(month between 1 and 12),
 lots text[] not null check(cardinality(lots) between 1 and 2),
 lot_ids uuid[] not null check(cardinality(lot_ids)=cardinality(lots)),
 amount integer not null, total integer not null, paid integer, paid_on date,
 status text not null, detail text not null, source_no integer not null, source_day date not null,
 heading text not null, strip text not null, proof text,
 primary key(month,lots)
);
comment on table public.lot_archive_2025 is 'Documentos por lote. Valores em centavos, sem efeito financeiro. Fonte privada e sem identificação pessoal.';
alter table public.lot_archive_2025 enable row level security;
revoke all on public.lot_archive_2025 from public, anon, authenticated, service_role;
create policy lot_archive_read on public.lot_archive_2025 for select to authenticated
using ((select public.is_admin()) or exists(
 select 1 from public.lots l where l.id=any(lot_ids)
 and (public.can_view_owner(l.owner_id) or exists(
  select 1 from public.financial_links f where f.lot_id=l.id and public.can_view_owner(f.owner_id)
 ))
));
grant select on public.lot_archive_2025 to authenticated;

create table pontal_private.archived_originals (
 src text primary key check(src ~ '^docs/[0-9]+[.](jpg|pdf)$'),
 sha text unique not null check(sha=encode(sha256(content),'hex')),
 content bytea not null check(octet_length(content) between 64 and 5242880),
 statement boolean not null
);
alter table pontal_private.archived_originals enable row level security;
revoke all on pontal_private.archived_originals from public,anon,authenticated,service_role;

alter table public.lot_archive_2025 add column receipt_no integer, add column statement_no integer;
update public.lot_archive_2025 set receipt_no=(regexp_match(detail,'Comprovante ([0-9]+) '))[1]::integer,statement_no=(regexp_match(detail,'Extrato ([0-9]+),'))[1]::integer;
alter table public.lot_archive_2025 drop column proof;
create function public.pontal_archive_receipts() returns table(receipt_no integer,lots text[],months smallint[])
 language sql stable security definer set search_path='' as $$
 select a.receipt_no,a.lots,array_agg(a.month order by a.month)
 from public.lot_archive_2025 a where a.receipt_no is not null
 and auth.uid() is not null and (public.is_admin() or pontal_ronda.navigation_resident(auth.uid()) is true)
 group by a.receipt_no,a.lots order by min(a.month)
$$;
revoke all on function public.pontal_archive_receipts() from public,anon;
grant execute on function public.pontal_archive_receipts() to authenticated;
create or replace function public.pontal_archive_original(p_file uuid default null, p_source integer default null)
 returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 staff boolean:=coalesce(public.is_admin(),false);
 doc pontal_private.archived_originals%rowtype;
begin
 if auth.uid() is null or not (staff or pontal_ronda.navigation_resident(auth.uid()) is true)
 then raise exception 'Acesso restrito' using errcode='42501';end if;
 if p_file is not null and p_source is null then
   select o.* into doc from pontal_private.paid_archive a
    join pontal_private.outgoing_files f on f.id=a.id and f.payment=a.payment and f.source='caixa' and f.withdrawn_at is null
    join pontal_private.outgoing_paid p on p.payment=f.payment and p.source=f.source
    join pontal_private.archived_originals o on o.sha=a.sha
    where a.id=p_file and f.path='acervo/'||a.id::text||'.webp';
 elsif p_source is not null and p_file is null then
   select o.* into doc from pontal_private.archived_originals o
    where o.src in ('docs/'||p_source::text||'.jpg','docs/'||p_source::text||'.pdf')
    and exists(select 1 from public.lot_archive_2025 ar where
      (ar.receipt_no=p_source and not o.statement) or (staff and o.statement and ar.statement_no=p_source));
 end if;
 if doc.src is null then raise exception 'Documento indisponível' using errcode='42501';end if;
 if doc.statement and not staff then return jsonb_build_object('excerpt',true);end if;
 return jsonb_build_object('file',replace(encode(doc.content,'base64'),chr(10),''),'sha',doc.sha,
 'mime',case when doc.src like '%.pdf' then 'application/pdf' else 'image/jpeg' end,'statement',doc.statement);
end $$;
revoke all on function public.pontal_archive_original(uuid,integer) from public,anon;
grant execute on function public.pontal_archive_original(uuid,integer) to authenticated;
