-- Um anexo bancário privado por recebimento existente. Nenhum arquivo nos dados da fatura.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('payment-proofs','payment-proofs',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;
do $$ begin
 if not exists(select 1 from pg_class where oid='storage.objects'::regclass and relrowsecurity)
 or not exists(select 1 from storage.buckets where id='payment-proofs' and not public and file_size_limit=5242880
   and allowed_mime_types=array['image/jpeg','image/png','image/webp','application/pdf'])
 then raise exception 'Revisar configuração do armazenamento privado'; end if;
end $$;

-- O nome fixo e a unicidade de (bucket_id,name) impedem substituir o original.
drop policy if exists payment_proof_read_119 on storage.objects;
create policy payment_proof_read_119 on storage.objects for select to authenticated
 using (bucket_id='payment-proofs' and (select public.is_admin())
  and exists(select 1 from public.payments p where storage.objects.name=p.id::text||'/banco'));
drop policy if exists payment_proof_add_119 on storage.objects;
create policy payment_proof_add_119 on storage.objects for insert to authenticated
 with check (bucket_id='payment-proofs' and (select public.is_admin())
  and exists(select 1 from public.payments p where storage.objects.name=p.id::text||'/banco'));
commit;
