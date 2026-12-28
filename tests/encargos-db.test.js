import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const migration=await readFile(new URL('../supabase/migrations/20261228110000_encargos_190.sql',import.meta.url),'utf8');
const payload=rate=>[{V:'Valor'},{NC:'1',MN:'%',D1C:'1',D2C:'63',D3C:'202701',V:rate}];

test('190 · migração repetível e inativa, controle de acesso, coleta do IBGE e Pix na virada do dia',async()=>{
 const db=new PGlite();
 const one=async(q,values=[])=>Object.values((await db.query(q,values)).rows[0])[0];
 const terms=()=>one('select public.pontal_late_terms()');
 // Relógio e rede isolados, sem extensão ou conexão real.
 const sql=migration.replaceAll("now() at time zone 'America/Sao_Paulo'","current_setting('test.day')");
 try{
  await db.exec(`create role anon; create role authenticated; create role service_role;
   create table payment_requests(lines jsonb); create schema net;create schema cron;
   create table net._http_response(id bigint,status_code int,content text);
   create table net.targets(id bigint generated always as identity,url text);
   create function net.http_get(url text,timeout_milliseconds int) returns bigint language sql as $q$
    insert into net.targets(url) values($1) returning id $q$;
   create table cron.jobs(name text primary key,expr text,cmd text);
   create function cron.schedule(text,text,text) returns text language sql as $q$
    insert into cron.jobs values($1,$2,$3) on conflict(name) do update set expr=excluded.expr returning name $q$;
   set test.day='2027-02-10';`);
  await db.exec(sql);await db.exec(sql);
  assert.equal((await terms()).enabled,false);
  assert.equal(await one('select count(*)::int from cron.jobs'),1);
  await db.exec('select pontal_mora.sync_ibge()');
  assert.equal(await one('select count(*)::int from net.targets'),0);
  await db.exec('set role anon');
  await assert.rejects(terms(),/permission denied/);
  await db.exec('reset role; set role authenticated');
  assert.deepEqual((await terms()).rates,[]);
  for(const q of ['update pontal_mora.regra set enabled=true','select * from pontal_mora.ipca','select pontal_mora.sync_ibge()'])
   await assert.rejects(db.exec(q),/permission denied/);
  await db.exec('reset role');
  await assert.rejects(db.exec('update pontal_mora.regra set enabled=true'),/check constraint/);
  await db.exec("update pontal_mora.regra set approved_on='2027-01-15',approval_ref='Simulação local',enabled=true");
  await db.exec(sql);
  await db.exec("set test.day='2027-01-20'");
  assert.equal((await terms()).scheduled,true);assert.equal((await terms()).enabled,false);
  await db.exec("set test.day='2027-01-21'");
  assert.equal((await terms()).scheduled,false);assert.equal((await terms()).enabled,true);
  await db.exec("set test.day='2027-02-10'");
  assert.equal(await acceptEmpty(),false);
  async function acceptEmpty(){return one("select pontal_mora.accept_index('[{}]'::jsonb,'2027-01-01','2027-02-10')");}
  const accept=(doc,date='2027-01-01')=>one("select pontal_mora.accept_index($1::jsonb,$2::date,'2027-02-10')",[JSON.stringify(doc),date]);
  for(const bad of ['...',null,'-','1.006','nulo','900','20.01'])assert.equal(await accept(payload(bad)),false);
  const wrong=payload('0.31');wrong[1].D1C='52';
  assert.equal(await accept(wrong),false);
  assert.equal(await accept(payload('0.31'),'2027-02-01'),false);
  await db.exec('select pontal_mora.sync_ibge();select pontal_mora.sync_ibge()');
  assert.equal(await one('select count(*)::int from net.targets'),1);
  assert.equal(await one('select url from net.targets'),'https://apisidra.ibge.gov.br/values/t/1737/n1/all/v/63/p/202701?formato=json');
  await db.query('insert into net._http_response values(1,200,$1)',[JSON.stringify(payload('0.31'))]);
  await db.exec('select pontal_mora.sync_ibge()');
  assert.equal((await terms()).sync,'ok');assert.deepEqual((await terms()).rates,[]);
  await db.exec("set test.day='2027-02-11'");
  assert.deepEqual((await terms()).rates,[{month:'2027-01',bp:31,available_on:'2027-02-11'}]);
  assert.equal(await accept(payload('0.31')),true);assert.equal(await accept(payload('0.47')),false);
  const pix=lines=>db.query('insert into public.payment_requests values($1::jsonb)',[JSON.stringify(lines)]);
  await assert.rejects(pix([{amount:100}]),/Atualize as faturas/);
  await assert.rejects(pix([{amount:100,terms_version:1,as_of:'2027-02-10'}]),/Atualize as faturas/);
  await pix([{amount:102.84,terms_version:1,as_of:'2027-02-11'}]);
  await db.exec("set test.day='2027-03-21'; select pontal_mora.sync_ibge();insert into net._http_response values(2,503,'erro');select pontal_mora.sync_ibge()");
  assert.equal((await terms()).sync,'failed');assert.equal((await terms()).rates.length,1);
 }finally{await db.close();}
});
