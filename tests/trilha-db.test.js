import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('199 · somente destinatários ativos, relógio do servidor, revogação, reenvio e limpeza',async()=>{
 const db=new PGlite();
 const one=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
 const [owner,contact,other,admin,source]=Array.from({length:5},(_,i)=>'70000000-0000-4000-8000-00000000000'+i);
 const as=async uid=>{await db.exec('reset role;set role authenticated');await one("select set_config('request.jwt.claim.sub',$1,false)",[uid]);};
 const depart=(recipients=[contact])=>one("select public.pontal_navigation_depart('Barco','Lago',1,now()+interval '1 hour',$1)",[recipients]);
 const read=(cursor={})=>one('select public.pontal_navigation_tracks($1)',[JSON.stringify(cursor)]);
 const send=(id,mode,offset,batch,src=source)=>one('select public.pontal_navigation_track_sync($1,$2,$3,$4,$5)',[id,mode,src,offset,JSON.stringify(batch)]);
 const finish=id=>one('select public.pontal_navigation_return($1)',[id]);
 try{
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb NOT NULL DEFAULT '{}');CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;GRANT USAGE ON SCHEMA auth TO authenticated;GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text);ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;`);
  await db.exec((await fs.readFile(new URL('../supabase/INSTALAR_OU_ATUALIZAR.sql',import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;',''));
  await db.exec(await fs.readFile(new URL('../supabase/migrations/20261231214000_trilha_navegacao_199.sql',import.meta.url),'utf8'));
  for(const uid of [owner,contact,other,admin]){
   await db.query('insert into auth.users(id) values($1)',[uid]);
   await db.query("insert into public.owners(login_user_id,name) values($1,'Teste')",[uid]);
  }
  await db.query('insert into public.app_admins(user_id) values($1) on conflict do nothing',[admin]);
  await db.exec('set role anon');
  await assert.rejects(read(),/permission denied/);
  await as(owner);
  await assert.rejects(one('select count(*) from pontal_ronda.navigation_track_chunks'),/permission denied/);
  const privateId=await depart([]);
  const first=[Date.now(),0,0,4,0],next=[first[0]+1000,0,0.0001,4,0];
  await assert.rejects(send(privateId,'live',0,[first]),/indisponível/);
  await finish(privateId);
  const id=await depart();
  for(const point of [[...first,'nome'],[first[0],91,0,3,1],[first[0],0,0,80,0],[first[0]+200000,0,0,2,0],['n',0,0,3,0]])
   await assert.rejects(send(id,'late',0,[point]),/inválid/);
  assert.equal(await send(id,'late',0,[first]),1);
  assert.equal(await send(id,'late',0,[first]),1);
  await assert.rejects(send(id,'live',1,[next]),/encerrado/);
  await assert.rejects(send(id,'late',1,[next],other),/encerrado/);
  await assert.rejects(send(id,'late',1,[first]),/inválida/);
  await as(contact);
  assert.deepEqual(await read(),[]);
  await assert.rejects(send(id,'off',0,[]),/indisponível/);
  await db.exec("reset role;update pontal_ronda.navigation_plans set departed_at=now()-interval '1 hour',expected_at=now()-interval '1 minute' where returned_at is null");
  await as(contact);
  assert.deepEqual((await read())[0].chunks,[[first]]);
  await as(owner);
  assert.equal(await send(id,'late',1,[next]),2);
  await as(contact);
  assert.deepEqual((await read({[id]:1}))[0].chunks,[[next]]);
  for(const uid of [admin,other]){await as(uid);assert.deepEqual(await read(),[]);}
  await as(owner);
  await send(id,'off',0,[]);
  await assert.rejects(send(id,'late',0,[first]),/encerrado/);
  await as(contact);assert.deepEqual(await read(),[]);
  await as(owner);await finish(id);
  const live=await depart();
  await send(live,'live',0,[first]);
  await as(contact);assert.equal((await read())[0].id,live);
  await db.exec('reset role');
  await db.query('update public.owners set active=false where login_user_id=$1',[contact]);
  await as(contact);assert.deepEqual(await read(),[]);
  await db.exec('reset role');
  await db.query('update public.owners set active=true where login_user_id=$1',[contact]);
  await db.exec("update pontal_ronda.navigation_plans set departed_at=now()-interval '26 hours',expected_at=now()-interval '25 hours' where returned_at is null");
  await as(contact);assert.deepEqual(await read(),[]);
  await as(owner);await finish(live);
  await assert.rejects(send(live,'live',1,[next]),/indisponível/);
  await db.exec('reset role');
  for(const table of ['navigation_tracks','navigation_track_chunks'])assert.equal(Number(await one('select count(*) from pontal_ronda.'+table)),0);
 }finally{await db.close();}
});
