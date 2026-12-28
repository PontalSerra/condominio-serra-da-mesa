import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('191 · instalação, Pix futuro, ID duplicado, auditoria e vedação de refaturamento',async()=>{
 const db=new PGlite();
 const query=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
 const admin='00000000-0000-4000-8000-000000000001',owner='10000000-0000-4000-8000-000000000001';
 const invoice='20000000-0000-4000-8000-000000000001',paid='30000000-0000-4000-8000-000000000001';
 try{
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb NOT NULL DEFAULT '{}');CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;GRANT USAGE ON SCHEMA auth TO authenticated;GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text);ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;`);
 const installer=(await fs.readFile(new URL('../supabase/INSTALAR_OU_ATUALIZAR.sql',import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','');

 const day=s=>s.replaceAll("now() at time zone 'America/Sao_Paulo'","current_setting('test.day')::timestamp");
 await db.exec("set test.day='2027-01-29'");
 await db.exec(day(installer));
 await db.exec(day(await fs.readFile(new URL('../supabase/migrations/20261228140000_encargos_conciliacao_191.sql',import.meta.url),'utf8')));
 const terms=await query('select public.pontal_late_terms()');
 assert.equal(terms.version,2);assert.equal(terms.enabled,false);
 await db.exec("update pontal_mora.regra set approved_on='2027-01-01',approval_ref='Exemplo local',enabled=true");
 assert.equal((await query("select public.pontal_council_audit_source('{}','2027-01')")).late_fees.enabled,true);
 await db.query('insert into auth.users(id) values($1)',[admin]);
 await db.query('insert into app_admins(user_id) values($1) on conflict do nothing',[admin]);
 await db.query("insert into owners(id,name)values($1,'Exemplo')",[owner]);
 await db.exec("insert into periods(id,due_date) values('2026-12','2027-01-20'),('2027-01','2027-02-22'),('2027-02','2027-03-22')");
 await db.query("insert into invoices(id,period_id,owner_id,due_date,current_amount) values($1,'2026-12',$2,'2027-01-20',100)",[invoice,owner]);
 const record=(id)=>query("select public.pontal_payment_with_id($1,null,$2,$3,'2027-01-29',100,'pix',null,$4,null)",['E'+'0'.repeat(31),id,owner,[invoice]]);
 await db.exec('set role authenticated');
 await assert.rejects(record(paid),/Acesso administrativo/);
 await assert.rejects(db.exec('select * from pontal_mora.pix_recebido'),/permission denied/);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[admin]);
 const pix=pay_on=>query('select public.pontal_create_payment_request($1,$2,102.33,$3)',[owner,[invoice],JSON.stringify([{id:invoice,amount:102.33,terms_version:2,as_of:'2027-01-29',pay_on,late:{as_of:'2027-01-30'}}])]);
 await assert.rejects(pix('2027-01-28'),/data prevista/);
 await assert.rejects(pix('2027-01-31'),/data prevista/);
 assert.equal((await pix('2027-01-30')).lines[0].pay_on,'2027-01-30');
 await db.exec('reset role');
 // Isolar o relógio da RPC de pagamentos para o depósito fictício.
 await db.exec("do $$begin execute replace(pg_get_functiondef('public.pontal_record_payment'::regproc),'now() AT TIME ZONE ''America/Sao_Paulo''','current_setting(''test.day'')::timestamp');end$$");
 await db.exec('set role authenticated');
 assert.equal((await record(paid)).ok,true);assert.equal((await record(paid)).already_recorded,true);
 await assert.rejects(record('30000000-0000-4000-8000-000000000002'),/Pix já registrado/);
 await db.exec('reset role');
 const insert=(period,n)=>db.query("insert into invoices(period_id,owner_id,due_date,current_amount,items) values($1,$2,'2027-02-22',102,$3)",
  [period,owner,JSON.stringify([{code:'lateFine',amount:2,sources:[{debt_id:invoice,payment_id:paid,amount:n,prior_amount:0,paid_at:'2027-01-29'}]}])]);
 await assert.rejects(insert('2027-01',1),/origem dos encargos/);
 await insert('2027-01',2);
 await assert.rejects(insert('2027-02',2),/Encargos já alterados/);
 assert.equal(await query('select count(*)::int from payments'),1);
 }finally{await db.close();}
});
