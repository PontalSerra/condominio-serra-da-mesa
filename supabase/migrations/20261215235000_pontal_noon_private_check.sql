create extension if not exists pg_net with schema extensions;
create table pontal_wa.noon_runs (
 id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
 challenge bytea, request_id bigint, preview boolean not null, report jsonb
);
alter table pontal_wa.noon_runs enable row level security;
revoke all on pontal_wa.noon_runs from public,anon,authenticated;
create function pontal_wa.noon_start(preview boolean default true) returns bigint language plpgsql security definer set search_path='' as $$
declare token text:=encode(extensions.gen_random_bytes(32),'hex'); rid uuid; req bigint;
begin
 insert into pontal_wa.noon_runs(challenge,preview) values(sha256(convert_to(token,'UTF8')),preview) returning id into rid;
 select net.http_post(url:='https://lmgikeanjilyatdfelbx.supabase.co/functions/v1/pontal-noon',body:=jsonb_build_object('id',rid,'nonce',token),timeout_milliseconds:=105000) into req;
 update pontal_wa.noon_runs set request_id=req where id=rid;
 return req;
end $$;
revoke all on function pontal_wa.noon_start(boolean) from public,anon,authenticated;
create function public.pontal_noon(op text,arg jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare r pontal_wa.noon_runs;
begin
 if current_setting('role',true) is distinct from 'service_role' or auth.uid() is not null then raise exception 'restricted'; end if;
 if op='begin' then
 update pontal_wa.noon_runs set challenge=null where id=(arg->>'id')::uuid and challenge=sha256(convert_to(arg->>'nonce','UTF8')) and created_at>now()-interval '2 minutes' returning * into r;
 if not found then return null; end if;
 return jsonb_build_object('preview',r.preview);
 elsif op='report' then
 update pontal_wa.noon_runs set report=arg->'report' where id=(arg->>'id')::uuid and challenge is null and report is null;
 return to_jsonb(found);
 end if;
 return null;
end $$;
revoke all on function public.pontal_noon(text,jsonb) from public,anon,authenticated;
grant execute on function public.pontal_noon(text,jsonb) to service_role;