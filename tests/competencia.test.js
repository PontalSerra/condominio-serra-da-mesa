import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
test('correção de competência preserva as 31 leituras e regras, é repetível e bloqueia destino existente',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb NOT NULL DEFAULT '{}');CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;GRANT USAGE ON SCHEMA auth TO authenticated;GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text);ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;`);
 const installer=(await fs.readFile(new URL('../supabase/INSTALAR_OU_ATUALIZAR.sql',import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','');
 await db.exec(installer);
 await db.exec("INSERT INTO public.periods(id,due_date,general_prev,general_curr,notes) VALUES('2026-11','2026-12-10',100,130,'Planilha original'),('2026-10','2026-11-10',0,0,'Destino existente')");
 for(let n=1;n<=31;n++){
  const owner='10000000-0000-4000-8000-'+String(n).padStart(12,'0');
  await db.query('INSERT INTO public.owners(id,name)VALUES($1,$2)',[owner,'Titular fictício '+n]);
  await db.query("INSERT INTO public.meter_readings(owner_id,period_id,energy_prev,energy_curr,water_prev,water_curr) VALUES($1,'2026-11',100,200,1000,1300)",[owner]);
  await db.query("INSERT INTO public.allocation_rules(owner_id,start_period,settings,reason)VALUES($1,'2026-11',$2,'Regra de teste')",[owner,JSON.stringify(Object.fromEntries(['caretaker','lighting','provision','extra'].map(k=>[k,{mode:'include',shares:1}])))]);
 }
 const sql=await fs.readFile(new URL('../operations/corrigir_competencia_outubro_20261129.sql',import.meta.url),'utf8');
 await assert.rejects(()=>db.exec(sql),/Já existe outubro/);await db.exec('ROLLBACK');
 assert.equal((await db.query("SELECT count(*)::integer AS n FROM meter_readings WHERE period_id='2026-11'")).rows[0].n,31);
 await db.exec("DELETE FROM public.periods WHERE id='2026-10'");
 const before=(await db.query("SELECT to_jsonb(p)-'id'-'due_date' AS p FROM public.periods p WHERE id='2026-11'")).rows[0].p;
 await db.exec(sql);await db.exec(sql);
 const after=(await db.query("SELECT to_jsonb(p)-'id'-'due_date' AS p FROM public.periods p WHERE id='2026-10'")).rows[0].p;
 assert.deepEqual(after,before);
 assert.equal((await db.query("SELECT due_date::text AS d FROM periods WHERE id='2026-10'")).rows[0].d,'2026-11-20');
 assert.equal((await db.query("SELECT count(*)::integer AS n FROM meter_readings WHERE period_id='2026-10'")).rows[0].n,31);
 assert.equal((await db.query("SELECT count(*)::integer AS n FROM allocation_rules WHERE start_period='2026-10'")).rows[0].n,31);
 assert.equal((await db.query("SELECT count(*)::integer AS n FROM periods WHERE id='2026-11'")).rows[0].n,0);
 assert.equal((await db.query('SELECT count(*)::integer AS n FROM invoices')).rows[0].n,0);
 assert.equal((await db.query('SELECT count(*)::integer AS n FROM pontal_period_corrections')).rows[0].n,1);
 await db.exec(installer); // Reinstalação estrutural não reverte os dados corrigidos.
 assert.equal((await db.query("SELECT count(*)::integer AS n FROM meter_readings WHERE period_id='2026-10'")).rows[0].n,31);
 }finally{await db.close();}
});
