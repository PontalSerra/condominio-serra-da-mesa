import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
test('vínculo de reserva exige pagamento válido, não se repete e só a administração lê',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   create role anon; create role authenticated;
   create function public.is_admin() returns boolean language sql as $$select current_setting('app.admin',true)='yes'$$;
   create table periods(id text primary key,status text);
   create table finance_entries(id uuid primary key,direction text,cancelled_at timestamptz);
   create table finance_settlements(id uuid primary key,entry_id uuid,amount numeric,reversed_at timestamptz);
   insert into periods values ('2027-11','closed'),('2027-12','open');
   insert into finance_entries values (gen_random_uuid(),'payable',null);
   insert into finance_settlements select gen_random_uuid(),id,500,null from finance_entries;
  `);
  const sql=await readFile(new URL('../supabase/migrations/20261219163000_baixas_de_reservas.sql',import.meta.url),'utf8');
  await db.exec(sql);await db.exec(sql);
  const add=(period,amount)=>db.query("insert into reserve_applications(settlement_id,period_id,type,amount,reason) select id,$1,'13',$2,'Teste' from finance_settlements",[period,amount]);
  await assert.rejects(add('2027-12',120),/encerrada/);
  await assert.rejects(add('2027-11',501),/pagamento/);
  await add('2027-11',150);
  await assert.rejects(add('2027-11',150),/unique/);
  await assert.rejects(db.exec("update periods set status='open' where id='2027-11'"),/reserva/);
  await db.exec("update periods set status='closed' where id='2027-12'");
  await db.exec('set role authenticated');
  const read=async()=> (await db.query('select * from reserve_applications')).rows.length;
  assert.equal(await read(),0);
  await db.exec("set app.admin='yes'");
  assert.equal(await read(),1);
  await assert.rejects(db.exec('delete from reserve_applications'),/permission denied/);
  await db.exec("reset role;update finance_settlements set reversed_at=now();update periods set status='open' where id='2027-11'");
 }finally{await db.close()}
});
