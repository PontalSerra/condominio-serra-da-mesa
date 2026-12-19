import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {fundOperation,fundSummary,bankParts,bankDivision} from '../caixinhas.js';
import {checkBankDivision,annualCashReport,financialOverview,bankPreview,financialView} from '../financeiro-admin.js';
import {reserveRows,reportWorkbook} from '../relatorios.js';
import {makeReportPdf} from '../report-pdf.js';
import * as XLSX from 'xlsx';
const today='2027-03-20';
const data=()=>({finance_openings:[{id:'o',balance:1000,solar:200,thirteenth:50,vacation:50}],
 solar_transactions:[{id:'c',kind:'payment',amount:300,paid_at:'2027-01-10'},{kind:'refund',amount:40,paid_at:'2027-01-15'}],
 periods:[{id:'2026-12',status:'closed',financial_snapshot:{provisions:{thirteenth:50,vacation:70}}}],
 owners:[],invoices:[],finance_fund_movements:[]});
const ui={fmtDate:String,h:s=>String(s).replaceAll('<','&lt;'),brl:v=>Number(v).toFixed(2)};
function add(d,fund,kind,amount,moved_on=today,reference=''){
 const id=String(d.finance_fund_movements.length);
 const {row}=fundOperation(d,{fund,kind,amount,moved_on,reference},d.finance_openings?today:'2026-12-25',id);
 d.finance_fund_movements.push(row);return row;
}
test('167 · saldos independentes, virada anual, rendimento líquido e prestação de contas sem duplicar cotas',()=>{
 const d=data(),range={from:'2027-03-01',to:today};
 const report=()=>financialOverview(d,range,today);
 const prev=report(),reserves=reserveRows(d,'2027-03',today),solar=structuredClone(d.solar_transactions);
 assert.deepEqual(fundSummary(d,today).map(f=>f.closing),[10000,20000]);
 assert.throws(()=>add(d,'labor','deposit',100,'2026-12-15'),/anterior/);
 add(d,'solar','deposit',230,'2027-02-10');
 add(d,'labor','withdrawal',10);
 add(d,'solar','deposit',50);
 assert.deepEqual(report().bank,prev.bank);
 add(d,'labor','interest','1,67','2027-02-20');
 add(d,'solar','interest','2.05',today,'<privado>');
 add(d,'solar','loss',0.15);
 const o=report();
 assert.deepEqual(o.bank,{initial:126167,incoming:205,outgoing:15,closing:126357});
 assert.deepEqual(o.funds.map(f=>[f.initial,f.closing]),[[10167,9167],[43000,48190]]);
 assert.deepEqual(reserves,reserveRows(d,'2027-03',today));
 assert.deepEqual(solar,d.solar_transactions);
 const html=bankDivision(d,today,o.bank.closing,ui);
 assert.match(html,/481.90/);assert.doesNotMatch(html,/<privado>/);
 assert.match(financialView(d,'bank',o,ui),/690.00/);
 const annual=annualCashReport(d,'2027',today);
 assert.equal(annual.sections.find(s=>s.sheetName==='Banco').rows.at(-1)[1],1263.57);
 assert.equal(reportWorkbook(annual,XLSX).SheetNames.includes('Divisão do saldo'),true);
 assert.ok(makeReportPdf(annual).length>1200);
 assert.ok(!JSON.stringify(annual).includes('privado'));
});
test('167 · movimentações internas não alteram a prévia e não viram receitas na abertura',()=>{
 const d={finance_bank_reference:[{statement_on:'2026-12-03',balance:150}],finance_fund_movements:[]};
 add(d,'labor','deposit',70,'2026-12-06');
 add(d,'labor','interest','0,23','2026-12-12');
 assert.equal(bankPreview(d,'2026-12-25').closing,15023);
 d.finance_openings=[{id:'o',balance:150.23,thirteenth:70.23}];
 const o=financialOverview(d,{from:'2027-01-01',to:today},today);
 assert.equal(o.incoming,0);assert.equal(o.bank.closing,15023);
 assert.equal(o.funds[0].closing,7023);
});
test('167 · estorno, repetição e saldo por dia',()=>{
 const d=data();
 d.finance_openings=[{id:'o',balance:120}];
 const a=add(d,'solar','deposit',50,'2027-02-01');
 assert.throws(()=>add(d,'solar','deposit',50,'2027-02-01'),/registrado/);
 assert.throws(()=>add(d,'labor','withdrawal',1),/negativa/);
 assert.throws(()=>add(d,'solar','withdrawal',1,'2027-01-15'),/negativa/);
 assert.throws(()=>add(d,'solar','interest','0.001'));
 assert.throws(()=>add(d,'solar','deposit',10,'2027-03-21'));
 const b=add(d,'solar','withdrawal',40);
 const undo=id=>fundOperation(d,{fund:'solar',kind:'reverse',reference:'Correção'},today,id).row;
 assert.throws(()=>undo(a.id),/negativa/);
 d.finance_fund_movements[1]=undo(b.id);
 assert.equal(fundSummary(d,today)[1].closing,5000);
 assert.throws(()=>undo(b.id),/indisponível/);
});
test('167 · somente administração, repetição idempotente, bloqueio de negativos e auditoria',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create table public.finance_openings(id uuid,previous_id uuid,starts_on date,solar numeric,thirteenth numeric,vacation numeric);
   create table public.finance_bank_reference(statement_on date);
   insert into public.finance_bank_reference values('2026-01-01');
   create role anon;create role authenticated;create schema auth;
   create function auth.uid() returns uuid language sql as $$select '00000000-0000-4000-8000-000000000001'::uuid$$;
   create function public.is_admin() returns boolean language sql as $$select coalesce(current_setting('app.admin',true)='yes',false)$$;`);
  const migration=await readFile(new URL('../supabase/migrations/20261219172000_caixinhas_167.sql',import.meta.url),'utf8');
  await db.exec(migration);await db.exec(migration);
  const read=async()=> (await db.query('select * from public.finance_fund_movements')).rows;
  let revision=0;
  const call=(i,kind='deposit',v=100,date='2026-02-05',fund='solar',ref='')=>db.query(
   'select public.pontal_fund_record($1,$2,$3,$4,$5,$6,$7,null)',['00000000-0000-4000-8000-00000000000'+i,fund,kind,date,v,ref,revision]);
  await db.exec('set role anon');
  await assert.rejects(call(1),/permission denied/);await assert.rejects(read(),/permission denied/);
  await db.exec('set role authenticated');
  await assert.rejects(call(1),/administrativo/);
  await db.exec("set app.admin='yes'");
  await call(1);await call(1);await assert.rejects(call(2,'deposit',75),/mudou/);revision=1;
  assert.equal((await read()).length,1);
  await assert.rejects(call(2),/repetido/);
  await assert.rejects(call(2,'interest',1.001),/Confira/);
  await assert.rejects(call(2,'withdrawal',1,'2026-02-04'),/negativa/);
  await assert.rejects(call(2,'withdrawal',1,'2026-02-06','labor'),/negativa/);
  await call(2,'withdrawal',55,'2026-02-06');revision=2;
  const undo=i=>call(i,'reverse',null,null,'solar','Correção de teste');
  await assert.rejects(undo(1),/negativa/);
  await undo(2);await undo(2);revision=3;await undo(1);
  assert.equal((await read()).filter(r=>r.reversed_by&&r.created_by&&r.reversed_at).length,2);
  await assert.rejects(db.exec('delete from finance_fund_movements'),/permission denied/);
  await db.exec("set app.admin='no'");
  assert.equal((await read()).length,0);
 }finally{await db.close()}
});

test('167 · conta única, três parcelas e bloqueio de reserva superior ao saldo comum',()=>{
 const d={finance_openings:[{id:'sample',balance:5000,solar:2000,thirteenth:400,vacation:600}],finance_fund_movements:[]};
 const total=financialOverview(d,rangeForTest(),today).bank.closing;
 const {funds,common}=bankParts(d,today,total);
 assert.deepEqual([total,...funds.map(f=>f.closing),common],[500000,100000,200000,200000]);
 const op=amount=>fundOperation(d,{fund:'solar',kind:'deposit',amount,moved_on:today},today,'id').row;
 assert.throws(()=>checkBankDivision(d,op(2000.01),today),/insuficiente/);
 checkBankDivision(d,op(2000),today);
 const html=financialView(d,'bank',financialOverview(d,rangeForTest(),today),ui);
 assert.match(html,/Saldo comum/);assert.doesNotMatch(html,/data-id="funds"/);
 function rangeForTest(){return {from:'2027-01-01',to:today}}
});
