create table pontal_private.paid_archive (
 id uuid primary key,
 payment uuid not null,
 kind text not null check(kind in ('Comprovante','Outro documento')),
 src text not null,
 sha text not null check(sha ~ '^[0-9a-f]{64}$'),
 note text not null,
 clip bytea not null check(octet_length(clip) between 32 and 250000 and substring(clip from 9 for 4)=decode('57454250','hex')),
 unique(payment,kind,sha)
);
alter table pontal_private.paid_archive enable row level security;
revoke all on pontal_private.paid_archive from public,anon,authenticated;
create function public.pontal_paid_excerpt(p_file uuid) returns jsonb
 language plpgsql security definer stable set search_path='' as $$
begin
 if not (public.is_admin() is true or pontal_ronda.navigation_resident(auth.uid()) is true)
 then raise exception 'Acesso restrito.' using errcode='42501';end if;
 return (select jsonb_build_object('note',a.note,'clip',replace(encode(a.clip,'base64'),chr(10),''))
 from pontal_private.paid_archive a
 join pontal_private.outgoing_files f on f.id=a.id and f.payment=a.payment and f.source='caixa' and f.withdrawn_at is null
 join pontal_private.outgoing_paid p on p.payment=f.payment and p.source=f.source
 where a.id=p_file and f.path='acervo/'||a.id::text||'.webp');
end $$;
revoke all on function public.pontal_paid_excerpt(uuid) from public,anon;
grant execute on function public.pontal_paid_excerpt(uuid) to authenticated;
