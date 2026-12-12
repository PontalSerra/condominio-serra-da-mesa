import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {financialOverview,annualCashReport,openingValues} from '../financeiro-admin.js';
import {queryReport} from '../consultas-caixa.js';
import {reportWorkbook} from '../relatorios.js';
import {makeReportPdf} from '../report-pdf.js';
import * as XLSX from 'xlsx';

const today='2027-03-15',range={from:'2027-03-01',to:today};
const data={
 owners:[{id:'a',name:'Exemplo A'},{id:'b',name:'Exemplo B'}],
 invoices:[['jan','a','2026-12','2027-01-20',100],['feb','b','2027-01','2027-02-20',300],['mar','a','2027-02',today,80]]
  .map(([id,owner_id,period_id,due_date,current_amount])=>({id,owner_id,period_id,due_date,current_amount})),
 payments:[{id:'1',owner_id:'a',paid_at:'2027-01-10',amount:40},{id:'2',owner_id:'b',paid_at:'2027-03-03',amount:300}],
 finance_openings:[{id:'first',balance:900},{id:'second',previous_id:'first',balance:1000,solar:200}],
 solar_transactions:[{kind:'payment',amount:200,paid_at:'2026-12-31'},{kind:'payment',amount:20,paid_at:'2027-01-01'},{kind:'refund',amount:4,paid_at:today}],
 employee_payouts:[{type:'13',paid_at:today,amount:30,period_id:'2026-12'}],
 finance_suppliers:[{id:'s',name:'Exemplo C'}],
 finance_entries:[{id:'e',supplier_id:'s',direction:'payable',category:'Serviços',description:'Reparo',issued_on:'2026-11-30',due_on:'2027-01-15',amount:100}],
 finance_settlements:[{entry_id:'e',amount:75,settled_on:'2027-02-15'},{entry_id:'e',amount:10,settled_on:today,reversed_at:today}],
};
test('abertura não é receita. A virada preserva baixas de contas antigas, inclui solar uma vez e transporta o saldo',()=>{
 const o=financialOverview(data,range,today);
 assert.deepEqual(o.bank,{initial:98500,incoming:30000,outgoing:3400,closing:125100});
 assert.equal(o.totalPayable,2500);
 const annual=annualCashReport(data,'2027',today);
 assert.equal(annual.sections.find(s=>s.sheetName==='Banco').rows.at(-1)[1],1251);
 assert.equal(annual.sections[0].totalRow[1],340);
 assert.ok(reportWorkbook(annual,XLSX).SheetNames.includes('Banco'));
 assert.ok(makeReportPdf(annual).length>1000);
 assert.equal(financialOverview(data,{from:'2026-12-01',to:today},today).bank,undefined);
});
test('visão cruza competência, vencimento, pessoa e atrasos. A média inclui o mês já quitado',()=>{
 const o=financialOverview(data,range,today),run=filters=>queryReport(data,o,filters);
 const {report,metrics}=run({});
 assert.equal(report.rows.length,2);
 assert.deepEqual(metrics.map(row=>row[1]),[140,60,80,'30%']);
 assert.equal(run({from:'2027-01',to:'2027-01',basis:'period'}).report.rows.length,0);
 assert.equal(run({from:'2027-01',to:'2027-01',owner:'a',status:'partial',age:'d1'}).report.totalRow[5],60);
 assert.equal(run({status:'week'}).report.totalRow[5],80);
 assert.equal(run({owner:'b'}).report.rows.length,0);
 assert.equal(run({source:'payable',category:'Serviços',supplier:'s'}).report.sections.at(-1).rows[0].join(','),'Exemplo C,100,75,25,1');
 assert.equal(run({source:'receivable'}).report.rows.length,0);
 assert.ok(makeReportPdf(report).length>1000);
 assert.ok(reportWorkbook(report,XLSX).SheetNames.includes('Inadimplência'));
});
test('saldo inicial em centavos, destinações e retificações',()=>{
 assert.throws(()=>openingValues({balance:'1'},null,'2026-12-31'));
 assert.throws(()=>openingValues({balance:'100',solar:'101'},null,today));
 assert.throws(()=>openingValues({balance:'10'},{id:'before'},today));
 assert.equal(openingValues({balance:'12.34'},null,today).balance,12.34);
});
test('abertura privada e somente por inclusão, preserva versão anterior e impede corrida',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon; create role authenticated; create schema auth;
   create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
   create function public.is_admin() returns boolean language sql as $$select current_setting('test.admin',true)='yes'$$;
   grant usage on schema auth to authenticated;`);
  const sql=await readFile(new URL('../supabase/abertura_caixa_2027.sql',import.meta.url),'utf8');
  await db.exec(sql);
  const insert='insert into finance_openings(balance,solar,thirteenth,vacation,other) values(100,10,0,0,0)';
  await db.exec('set role authenticated;set test.admin=\'yes\'');
  if((await db.query("select (now() at time zone 'America/Sao_Paulo')::date < date '2027-01-01' as early")).rows[0].early)
   await assert.rejects(db.exec(insert),/row-level security/);
  await db.exec('reset role');
  await db.exec(sql.replace("now() at time zone 'America/Sao_Paulo'","timestamp '2027-01-02'"));
  await db.exec("set role authenticated;set test.admin='yes'");
  await db.exec(insert);
  await assert.rejects(db.exec(insert),/unique/);
  await db.exec("insert into finance_openings(previous_id,balance,solar,thirteenth,vacation,other,reason) select id,90,0,0,0,0,'Correção de teste' from finance_openings");
  assert.equal((await db.query('select * from finance_openings')).rows.length,2);
  await assert.rejects(db.exec('delete from finance_openings'),/permission denied/);
  await db.exec("set test.admin='no'");
  assert.equal((await db.query('select * from finance_openings')).rows.length,0);
  await assert.rejects(db.exec(insert),/row-level security/);
  await db.exec('reset role;set role anon');
  await assert.rejects(db.query('select * from finance_openings'),/permission denied/);
 }finally{await db.close();}
});
