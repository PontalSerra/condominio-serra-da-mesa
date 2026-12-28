import test from 'node:test';
import assert from 'node:assert/strict';
import {lateTerms,readLateTerms} from '../encargos.js';
import {ownerLedger,paymentReceiptInvoices} from '../saldos.js';
import {balance} from '../finance.js';
import {receiptSummary,paymentAllocationPreview} from '../recebimentos.js';
import {selectableDebts,selectedPayment,nextInvoiceDue} from '../cobrancas-individuais.js';
import {consolidatedInvoiceData,makeInvoicePdf} from '../invoice-export.js';
import {adminReport} from '../relatorios.js';
import {debtOverview} from '../visao-debitos.js';

// Índices fictícios para exercitar os dias civis, inclusive deflação e divulgação atrasada.
const jan={month:'2027-01',bp:31,available_on:'2027-02-10'};
const feb={month:'2027-02',bp:50,available_on:'2027-03-11'};
const cfg=(rates=[jan,feb])=>({today:'2027-03-13',version:1,enabled:true,rates});
const bill=(id='d',period_id='2026-12',current_amount=100,due_date=nextInvoiceDue(period_id))=>
 ({id,period_id,current_amount,due_date,owner_id:'x',issued_at:'2027-01-01T12:00:00Z'});
const pay=(id,amount,paid_at,debt_targets=['d'])=>({id,amount,paid_at,debt_targets,owner_id:'x'});
const data=(payments=[],extra={})=>({owners:[{id:'x',name:'Exemplo',opening_balance:0}],lots:[],invoices:[bill()],late_fees:cfg(),payments,...extra});
const row=(d,date)=>ownerLedger(d,'x',date).rows[0];

test('190 · sem liberação nenhum saldo muda. Dias 19 e 20 não têm acréscimo',()=>{
 const d=data(),original=structuredClone(d);
 assert.equal(nextInvoiceDue('2026-12'),'2027-01-20');
 for(const day of ['2027-01-19','2027-01-20'])assert.equal(row(d,day).remaining,100);
 assert.equal(row({...d,late_fees:undefined},'2027-05-01').remaining,100);
 assert.equal(row({...d,late_fees:{enabled:false}},'2027-05-01').late,undefined);
 assert.deepEqual(d,original);
});
test('190 · 21/01 é o primeiro dia, multa única e juro simples, mês de 30 dias',()=>{
 for(const [when,expected,interest] of [['2027-01-21',102.03,0.03],['2027-01-30',102.33,0.33],['2027-02-19',103,1],['2027-03-21',104,2]]){
  const r=row(data([],{late_fees:cfg([])}),when);
  assert.equal(r.remaining,expected);assert.equal(r.late.fine,2);assert.equal(r.late.interest,interest);
 }
 assert.equal(row(data([],{invoices:[bill('d','2026-12',25.25)]}),'2027-01-21').late.fine,0.51);
});
test('190 · prorrogação de fim de semana e data efetivamente emitida são preservadas',()=>{
 const d=data([],{invoices:[bill('d','2027-01')]});
 assert.equal(d.invoices[0].due_date,'2027-02-22');
 assert.equal(row(d,'2027-02-22').remaining,100);
 assert.equal(row(d,'2027-02-23').remaining,102.03);
 d.invoices[0].due_date='2027-02-25';
 assert.equal(row(d,'2027-02-25').remaining,100);
 assert.equal(row(d,'2027-03-11').late.indices[0].days,3);
});
test('190 · débitos anteriores no razão, importados e abertura conferida não retroagem',()=>{
 const d=data([],{invoices:[bill('ant','2026-11')],historical_invoices:[
  {id:'h',owner_id:'x',period_id:'2026-06',due_date:'2026-07-20',original_amount:150,remaining_amount:100},
  {id:'quit',owner_id:'x',period_id:'2025-08',original_amount:40,remaining_amount:0}],
  owners:[{id:'x',opening_balance:100,opening_balance_source:'Histórico consolidado'}]});
 assert.equal(ownerLedger(d,'x','2027-01-20').balance,300);
 const l=ownerLedger(d,'x','2027-01-21');
 assert.equal(l.balance,306.09);
 assert.equal(l.rows.find(r=>r.id==='history:h').due_date,'2026-07-20');
 assert.equal(l.rows.find(r=>r.id==='history:quit').late,undefined);
 assert.equal(l.rows.filter(r=>r.late?.days===1).length,3);
 d.owners[0].opening_balance_source='';
 assert.equal(row(d,'2027-01-21').late,undefined);
});
test('190 · IPCA proporcional de 11/31 de janeiro, fator composto em fevereiro, sem estimativa',()=>{
 const d=data([],{invoices:[bill('d','2026-12',10000)]});
 assert.equal(row(d,'2027-02-09').late.correction,0);
 assert.equal(row(d,'2027-02-10').late.correction,11);
 assert.equal(row(d,'2027-03-10').late.correction,11);
 const r=row(d,'2027-03-11');
 assert.equal(r.late.correction,61.06);
 assert.deepEqual(r.late.indices.map(x=>[x.days,x.daysInMonth]),[[11,31],[28,28]]);
 d.late_fees=cfg([{...jan,bp:-31}]);
 assert.equal(row(d,'2027-02-10').late.correction,-11);
});
test('190 · fevereiro bissexto, zero, dias civis e valor alto',()=>{
 const rates=Array.from({length:14},(_,i)=>({month:new Date(Date.UTC(2027,i,1)).toISOString().slice(0,7),
  available_on:new Date(Date.UTC(2027,i+1,12)).toISOString().slice(0,10),bp:i===13?29:0}));
 const d=data([],{late_fees:cfg(rates),invoices:[bill('a','2028-01',1000000,'2028-02-20')]});
 const r=row(d,'2028-03-12');
 assert.equal(r.late.correction,900);assert.equal(r.late.indices[0].daysInMonth,29);
 assert.equal(row(data([],{invoices:[bill('z','2026-12',0)]}),'2028-03-12').late,undefined);
});
test('190 · pagamento em dia ou nos dias seguintes congela a posição na data do depósito',()=>{
 for(const [paidDay,value] of [['2027-01-20',100],['2027-01-21',102.03],['2027-02-10',102.81]]){
  const d=data([pay('p',value,paidDay)]),l=ownerLedger(d,'x','2027-08-01');
  assert.equal(l.balance,0);assert.equal(l.credit,0);
  assert.equal(l.rows[0].paid_date,paidDay);assert.equal(l.rows[0].charged??100,value);
  assert.equal(paymentReceiptInvoices(l,'p').length,1);
  assert.deepEqual(selectableDebts(d,'x',l),[]);
  assert.equal(receiptSummary(d,paidDay.slice(0,7)).received,value);
 }
});
test('190 · pagamento parcial antes do vencimento reduz multa, juros e correção',()=>{
 const d=data([pay('p',60,'2027-01-20')]);
 const r=row(d,'2027-02-19');
 assert.deepEqual([r.late.fine,r.late.interest,r.late.correction,r.remaining],[0.80,0.40,0.04,41.24]);
 assert.equal(paymentAllocationPreview(d,pay('q',41.24,'2027-02-19'),'2027-03-01').balance,0);
});
test('190 · parcial após o vencimento abate encargos e só o principal residual rende novos juros',()=>{
 const d=data([pay('p',52.33,'2027-01-30')]);
 const r=row(d,'2027-02-20');
 assert.deepEqual([r.late.fine,r.late.interest,r.late.principal,r.late.correction,r.remaining],[2,.68,50,.06,50.41]);
 assert.equal(ownerLedger(d,'x','2027-02-20').allocations[0].fees,2.33);
 d.payments.push(pay('q',50.41,'2027-02-20'));
 assert.equal(row(d,'2027-03-20').remaining,0);
 assert.equal(row(d,'2027-03-20').settlement_payment_id,'q');
 d.payment_adjustments=[{id:'r',payment_id:'q',amount:50.41,effective_on:'2027-02-22',owner_id:'x',kind:'cancel'}];
 assert.equal(row(d,'2027-02-21').remaining,0);assert.equal(row(d,'2027-02-22').late.fine,2);
 // (100 × 10 + 50 × 23) / 3.000 = 0,71666… de juros, mais 0,06 de IPCA e 2 de multa.
 assert.equal(row(d,'2027-02-22').remaining,50.45);
});
test('190 · créditos, transferências e débitos de outro titular ficam separados',()=>{
 const d=data([pay('p',200,'2027-01-21')],{invoices:[bill(),{...bill('other'),owner_id:'y'}],
  invoice_deferrals:[{id:'d',amount:0.10,effective_on:'2027-01-20'}]});
 const l=ownerLedger(d,'x','2027-03-12');
 assert.equal(l.rows.length,1);assert.equal(l.rows[0].remaining,0);assert.equal(l.credit,98.07);
 assert.equal(l.rows[0].late.principal,0);
});
test('190 · saldo, relatórios, seleção, Pix e impressão consolidada usam a mesma soma',()=>{
 const d=data([],{invoices:[bill(),bill('old','2026-11'),bill('jan','2027-01')]});
 const asOf='2027-01-21',l=ownerLedger(d,'x',asOf),debts=selectableDebts(d,'x',l);
 assert.equal(balance(d,'x',null,asOf),304.06);
 assert.equal(debtOverview(d,asOf).delinquency.general.overdue,20406);
 assert.equal(adminReport(d,'debts','2026-12',asOf).totalRow[5],304.06);
 const selection=selectedPayment(debts,['old','d']);
 assert.equal(selection.amount,204.06);
 const pdf=consolidatedInvoiceData(selection,{lots:[],owner:'Exemplo'},{brl:n=>'R$ '+n.toFixed(2),fmtDate:s=>s});
 assert.equal(pdf.total,'R$ 204.06');assert.match(pdf.competences[0].detail,/Encargos pendentes R\$ 2.03/);
 assert.match(Buffer.from(makeInvoicePdf(pdf)).toString('ascii'),/\/Count 1 /);
 d.payments.push(pay('one',204.06,asOf,selection.targets));
 assert.equal(ownerLedger(d,'x',asOf).balance,100);
 assert.equal(paymentReceiptInvoices(ownerLedger(d,'x',asOf),'one').length,2);
});
test('190 · rejeita série truncada, repetida, índice inválido ou erro de conexão',async()=>{
 for(const series of [[feb],[jan,jan],[{...jan,bp:'31'}],[{...jan,available_on:'2027-01-27'}]])
  assert.throws(()=>lateTerms(cfg(series)),/IPCA/);
 await assert.rejects(readLateTerms({rpc:async()=>({error:'offline'})}),/regra de atraso/);
 assert.equal((await readLateTerms({rpc:async()=>({data:cfg()})})).enabled,true);
});
