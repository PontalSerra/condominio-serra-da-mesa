import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('fechamento por lote confere titularidade e liberação na tela e na fonte restrita',async t=>{
 const db=new PGlite();
 t.after(()=>db.close());
 const uid=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
 await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth; create schema pontal_private; create schema pontal_ronda;
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
  $$;
  create table public.owners(id int primary key,active boolean,login_user_id uuid);
  create table public.owner_members(owner_id int,user_id uuid,relationship text);
  create table pontal_ronda.caretaker_accounts(user_id uuid,revoked_at timestamptz);
  create table pontal_private.monthly_closing_release(singleton boolean,released boolean);
  insert into pontal_private.monthly_closing_release values(true,false);
  create function pontal_private.pontal_monthly_closing_source() returns jsonb language sql as $$ select '{"ok":true}'::jsonb $$;
  create function public.pontal_monthly_closing_source() returns jsonb language sql as $$ select null::jsonb $$;
  grant execute on function public.pontal_monthly_closing_source() to service_role;
  insert into public.owners values(1,true,'${uid(1)}'),(2,false,'${uid(4)}'),(3,true,'${uid(5)}');
  insert into public.owner_members values(1,'${uid(2)}','co_owner'),(1,'${uid(3)}','authorized'),(2,'${uid(7)}','co_owner');
  insert into pontal_ronda.caretaker_accounts values('${uid(5)}',null),('${uid(1)}',now());
 `);
 const migration=await readFile(new URL('../supabase/migrations/20261227041001_pontal_fechamento_condominos.sql',import.meta.url),'utf8');
 await db.exec(migration);
 const scalar=async (q,args=[])=>Object.values((await db.query(q,args)).rows[0])[0];
 async function verify(n,allowed){
  const id=n?uid(n):null;
  await scalar("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);
  await db.exec('set role authenticated');
  assert.equal(await scalar('select public.pontal_monthly_closing_is_released()'),allowed);
  await db.exec('reset role; set role service_role');
  assert.deepEqual(await scalar('select public.pontal_monthly_closing_source($1::uuid)',[id]),allowed?{ok:true}:null);
  await db.exec('reset role');
 }
 await verify(1,false);
 await db.exec('update pontal_private.monthly_closing_release set released=true');
 await db.exec(migration);
 for(const n of [0,1,2,3,4,5,6,7])await verify(n,n===1||n===2);
 await db.exec('delete from public.owner_members where owner_id=1');
 await verify(2,false);
 for(const role of ['anon','authenticated','service_role']){
  for(const sig of ['public.pontal_monthly_closing_source()','pontal_private.monthly_closing_allowed(uuid)'])
   assert.equal(await scalar("select has_function_privilege($1,$2,'EXECUTE')",[role,sig]),false);
  assert.equal(await scalar("select has_function_privilege($1,'public.pontal_monthly_closing_source(uuid)','EXECUTE')",[role]),role==='service_role');
  assert.equal(await scalar("select has_function_privilege($1,'public.pontal_monthly_closing_is_released()','EXECUTE')",[role]),role==='authenticated');
 }
});
