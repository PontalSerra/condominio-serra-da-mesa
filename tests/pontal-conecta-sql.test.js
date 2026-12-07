import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const A='00000000-0000-4000-8000-000000000001', B='00000000-0000-4000-8000-000000000002', C='00000000-0000-4000-8000-000000000003', M='00000000-0000-4000-8000-000000000004', X='00000000-0000-4000-8000-000000000005';
test('Conecta: SQL real em PostgreSQL isolado, sem dados de produção',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 const exec=s=>db.exec(s), val=async(s,p=[])=>Object.values((await db.query(s,p)).rows[0])[0];
 await exec(`
 create role anon;create role authenticated;
 create schema auth;create schema pontal_private;create schema storage;
 create table auth.users(id uuid primary key,active boolean,adult boolean,admin boolean);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function public.pontal_can_refer_professionals() returns boolean language sql stable security definer as $$select coalesce((select active from auth.users where id=auth.uid()),false)$$;
 create function public.is_admin() returns boolean language sql stable security definer as $$select coalesce((select admin from auth.users where id=auth.uid()),false)$$;
 create function pontal_private.resident_directory_can_publish(uuid) returns boolean language sql stable as $$select coalesce((select active and adult from auth.users where id=$1),false)$$;
 create function pontal_private.resident_directory_lots(uuid) returns jsonb language sql stable as $$select '["1"]'::jsonb$$;
 create table pontal_private.resident_directory(user_id uuid primary key,display_name text,share_whatsapp boolean);
 create table public.pontal_personal_profiles(user_id uuid primary key,phone text);
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
 alter table storage.objects enable row level security;
 grant usage on schema storage to authenticated,anon;
 grant select,insert,delete on storage.objects to authenticated,anon;
 insert into auth.users values ('${A}',true,true,false),('${B}',true,true,false),('${C}',true,false,false),('${M}',true,true,true),('${X}',false,true,false);
 insert into pontal_private.resident_directory values ('${A}','A',true),('${B}','B',false),('${C}','C',false),('${M}','M',false),('${X}','X',false);
 insert into public.pontal_personal_profiles values ('${A}','61999999999'),('${B}','61888888888'),('${C}','61777777777'),('${M}','61666666666');
 `);
 for(const f of ['20261207120000_pontal_conecta.sql','20261207121000_pontal_conecta_media.sql','20261207122000_pontal_conecta_polls.sql']){try{await exec(await readFile(new URL('../supabase/migrations/'+f,import.meta.url),'utf8'));}catch(e){throw new Error('Migration '+f+': '+e.message+' | position '+e.position+' | where '+e.where+' | query '+e.query,{cause:e});}}
 await exec("insert into pontal_private.conecta_pilot_users values ('"+A+"','Morador A'),('"+B+"','Morador B'),('"+C+"','Morador C'),('"+M+"','Moderador M')");
 const login=async(id,role='authenticated')=>{await exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await exec('set role '+role);};
 const action=(op,id=null,kind=null,body=null)=>val('select public.pontal_conecta_action($1,$2,$3,$4)',[op,id,kind,body]);
 const read=()=>val('select public.pontal_conecta_read()');
 const publish=(k,b,n)=>val('select public.pontal_conecta_publish($1,$2,$3)',[k,b,n]);
 let post, path;
 await t.test('acesso anônimo e conta inativa bloqueados; menor não publica',async()=>{
  await login('','anon');await assert.rejects(read);
  await login(X);await assert.rejects(read,/Acesso restrito/);
  await login(C);assert.equal(await val('select public.pontal_conecta_pilot_enabled()'),true);assert.equal((await read()).can_publish,false);await assert.rejects(publish('mural','x',0));
 });
 await t.test('presença voluntária, telefone autorizado e expiração',async()=>{
  await login(A);await action('presence',null,'here');assert.equal((await read()).mine,'here');
  await login(B);await action('presence',null,'going');const s=await read();assert.equal(s.presence.find(p=>p.name==='A').whatsapp,'61999999999');assert.equal(s.presence.find(p=>p.name==='B').whatsapp,null);
  await exec('reset role');assert.equal(await val("select extract(epoch from expires_at-updated_at)::int from pontal_private.conecta_presence where user_id=$1",[A]),172800);
  assert.equal(await val("select extract(epoch from expires_at-updated_at)::int from pontal_private.conecta_presence where user_id=$1",[B]),28800);
  await exec("update pontal_private.conecta_presence set expires_at=now()-interval '1 minute' where user_id='"+A+"'");await login(B);assert.equal((await read()).presence.some(p=>p.name==='A'),false);await action('presence',null,'none');assert.equal((await read()).mine,null);
 });
 await t.test('publicação, limite de fotos e RLS do Storage',async()=>{
  await login(A);await assert.rejects(publish('mural','x',4));await assert.rejects(publish('classificado','x',5));await assert.rejects(publish('mural',' ',0));
  const result=await publish('classificado','Vendo mesa',1);post=result.id;path=result.paths[0];assert.ok(path.startsWith(A+'/'));
  await db.query("insert into storage.objects values ('pontal-conecta',$1)",[path]);
  await assert.rejects(db.query("insert into storage.objects values ('pontal-conecta','forjado.jpg')"));
  await assert.rejects(db.query('select * from pontal_private.conecta_posts'));
  await login(B);assert.equal(await val("select count(*)::int from storage.objects where name=$1",[path]),1);assert.equal(await val("select public.pontal_conecta_media_allowed($1,'delete')",[path]),false);
  await login(X);assert.equal(await val("select count(*)::int from storage.objects where name=$1",[path]),0);
 });
 await t.test('comentário, curtida idempotente, denúncia e moderação',async()=>{
  await login(B);await action('comment',post,null,'Tenho interesse');await action('like',post);await action('like',post);await action('report',post);
  await action('delete_post',post);const p=(await read()).posts.find(p=>p.id===post);assert.equal(p.likes,1);assert.equal(p.comments.length,1);assert.equal(p.reports,null);assert.equal(p.can_delete,false);
  await login(M);assert.equal((await read()).posts.find(p=>p.id===post).reports,1);
 });
 await t.test('enquete com alternativas distintas e voto único alterável',async()=>{
  await login(A);await assert.rejects(val('select public.pontal_conecta_poll_create($1,$2)',['Pergunta',['Sim','sim']]));
  await val('select public.pontal_conecta_poll_create($1,$2)',['Pergunta',['Sim','Não']]);
  const options=await val('select public.pontal_conecta_poll_read()');assert.equal(options.length,2);
  await login(B);for(const o of options)await val('select public.pontal_conecta_poll_vote($1,$2)',[o.post_id,o.id]);
  const after=await val('select public.pontal_conecta_poll_read()');assert.equal(after.reduce((n,o)=>n+Number(o.votes),0),1);assert.equal(after[1].mine,true);
 });
 await t.test('exclusão moderada e mídia expirada inacessível a vizinhos',async()=>{
  await login(M);await action('delete_post',post);assert.equal((await read()).posts.some(p=>p.id===post),false);
  await login(B);assert.equal(await val("select count(*)::int from storage.objects where name=$1",[path]),0);
  await login(M);await db.query("delete from storage.objects where name=$1",[path]);await exec('reset role');
  await db.query("update pontal_private.conecta_media set created_at=now()-interval '16 minutes' where path=$1",[path]);
  await login(M);await val('select public.pontal_conecta_cleanup($1)',[[path]]);assert.equal((await val('select public.pontal_conecta_media_list()')).used_slots,0);
 });
 await t.test('morador ativo fora da lista não acessa nem publica',async()=>{
  await exec('reset role');await db.query('delete from pontal_private.resident_directory where user_id=$1',[B]);await login(B);assert.equal((await read()).can_publish,true);await exec('reset role');await db.query('delete from pontal_private.conecta_pilot_users where user_id=$1',[B]);
  await login(B);assert.equal(await val('select public.pontal_conecta_pilot_enabled()'),false);await assert.rejects(read);await assert.rejects(publish('mural','x',0));
  await assert.rejects(val('select public.pontal_conecta_poll_read()'));await assert.rejects(val('select public.pontal_conecta_media_list()'));
 });
});
