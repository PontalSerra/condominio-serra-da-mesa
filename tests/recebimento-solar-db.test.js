import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('196 · recebimento conjunto, concorrência, permissões, cancelamento e integridade',async()=>{
 const db=new PGlite();
 const query=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
 const admin='00000000-0000-4000-8000-000000000001',owner='10000000-0000-4000-8000-000000000001';
 const invoice='20000000-0000-4000-8000-000000000001',paid='30000000-0000-4000-8000-000000000001';
 try{
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb NOT NULL DEFAULT '{}');CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;GRANT USAGE ON SCHEMA auth TO authenticated;GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text);ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;`);
 const installer=(await fs.readFile(new URL('../supabase/INSTALAR_OU_ATUALIZAR.sql',import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','');
 await db.exec(installer);
 await db.exec(await fs.readFile(new URL('../supabase/migrations/20261230134500_recebimento_solar_196.sql',import.meta.url),'utf8'));
 await db.query('insert into auth.users(id) values($1)',[admin]);
 await db.query('insert into app_admins(user_id) values($1) on conflict do nothing',[admin]);
 await db.query("insert into owners(id,name)values($1,'Exemplo')",[owner]);
 await db.query('insert into solar_participants(id,owner_id,quota)values($1,$2,120.55)',[invoice,owner]);
 const split=(id,part,expected,who=invoice)=>query("select public.pontal_record_split_payment($1,$2,'2026-01-05',258.19,'pix',null,'{}',null,$3,null,$4,$5,$6)",[id,owner,'E'+'0'.repeat(31),who,part,expected]);
 await db.exec('set role authenticated');
 await assert.rejects(split(paid,10,120.55),/administrativo/);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[admin]);
 await assert.rejects(query("select pontal_private.allocate_solar_receipt(null,null,0,0,null)"),/permission denied/);
 await assert.rejects(split(paid,10,120.55,admin),/titular/);
 await assert.rejects(split(paid,10,110.55),/saldo solar/);
 await assert.rejects(split(paid,121,120.55),/saldo solar/);
 await assert.rejects(split(paid,10.005,120.55),/parcela/);
 assert.equal(await query('select count(*)::int from payments'),0);
 const result=await split(paid,20.55,120.55);
 assert.equal(result.solar_balance_after,100);assert.equal(result.ordinary,237.64);
 assert.equal((await split(paid,20.55,120.55)).already_recorded,true);
 await assert.rejects(split(paid,90,120.55),/registrado/);
 await assert.rejects(split(admin,90,100),/Pix|transação/);
 assert.equal(await query('select count(*)::int from payments'),1);
 assert.equal(await query('select count(*)::int from solar_transactions'),1);
 await db.exec("reset role");
 await assert.rejects(db.exec("delete from solar_transactions"),/Caixa/);
 await assert.rejects(db.exec("insert into solar_transactions(participant_id,kind,amount,paid_at,reference,source_key) select participant_id,'reversal',amount,paid_at,'isolado','cancel:'||id from solar_transactions"),/Caixa/);
 await db.exec('set role authenticated');
 await query("select public.pontal_adjust_payment(gen_random_uuid(),$1,'cancel',237.64,'2026-01-06','teste',null)",[paid]);
 assert.equal(await query("select sum(case kind when 'payment' then amount else -amount end)::int from solar_transactions"),0);
 await assert.rejects(split(paid,20.55,120.55),/registrado/);
 const full=await query("select public.pontal_record_split_payment(gen_random_uuid(),$1,'2026-01-07',188,'pix',null,'{}',null,null,null,$2,120.55,120.55)",[owner,invoice]);
 assert.equal(full.solar_balance_after,0);
 assert.equal(full.ordinary,67.45);
 }finally{await db.close();}
});
