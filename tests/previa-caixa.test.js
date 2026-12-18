import test from 'node:test';
import assert from 'node:assert/strict';
import {bankPreview,comparePreview,financialOverview,financialView,openingForm,openingValues} from '../financeiro-admin.js';
const ui={h:String,brl:n=>n.toFixed(2),fmtDate:String};
const today='2026-12-20',until='2026-12-09',jan='2027-01-01';
const data=()=>({
 finance_bank_reference:[{statement_on:'2026-12-01',statement_time:'11:12:00',balance:'100.10'}],
 finance_openings:[],
 payments:[{id:'x',amount:90,paid_at:'2026-11-30'},{id:'a',amount:55.5,paid_at:until},{id:'b',amount:55.5,paid_at:until},{id:'c',amount:11,paid_at:jan}],
 payment_adjustments:[{payment_id:'x',kind:'cancel',amount:90,effective_on:today},{payment_id:'b',kind:'cancel',amount:55.5,effective_on:today},{payment_id:'a',kind:'refund',amount:5,effective_on:today}],
 solar_transactions:[{id:'s',kind:'payment',amount:10,paid_at:until},{kind:'refund',amount:2,paid_at:today},{id:'e',kind:'payment',amount:15,paid_at:until},{kind:'reversal',amount:15,source_key:'cancel:e',paid_at:today}],
 finance_entries:[{id:'p',direction:'payable',amount:429,category:'Manutenção',description:'Despesa',due_on:today,issued_on:today}],
 finance_settlements:[{entry_id:'p',amount:1.01,settled_on:today},{entry_id:'p',amount:100,settled_on:today,reversed_at:today}],
 employee_payouts:[{amount:8,paid_at:today}]
});
test('Prévia exclui cancelamentos, pendências e períodos anteriores. Inclui solar, devoluções e pessoal',()=>{
 const d=data(),p=bankPreview(d,today);
 assert.deepEqual([p.initial,p.incoming,p.outgoing,p.closing],[10010,6550,1601,14959]);
 assert.deepEqual(p.items.map(t=>t.closing),[16560,14959]);
 assert.equal(bankPreview(d,today,until).closing,16560);
 assert.equal(bankPreview(d,jan).closing,14959);
 assert.equal(bankPreview(d,today,'2026-12-30'),null);
 assert.equal(bankPreview({},today),null);
 d.payments.push({paid_at:'2026-12-01',amount:100,id:'z'});
 assert.equal(bankPreview(d,today).ambiguous,true);assert.equal(bankPreview(d,today).closing,14959);
});
test('Comparação é por data, aceita centavos e saldo negativo e não grava ajustes',()=>{
 const d=data(),orig=JSON.stringify(d);
 assert.match(comparePreview(d,today,{statement:'165,60',until},ui.brl),/coincidem/);
 assert.match(comparePreview(d,today,{statement:'-0.01',until:today},ui.brl),/-149.60/);
 assert.throws(()=>comparePreview(d,today,{statement:'',until},ui.brl));
 assert.throws(()=>comparePreview(d,today,{statement:'1',until:jan},ui.brl));
 assert.equal(orig,JSON.stringify(d));
});
test('Resumo e conferência usam as mesmas datas independentemente do filtro de movimentos',()=>{
 const d=data(),o=financialOverview(d,{from:today,to:today},today);
 assert.equal(o.bank,undefined);
 assert.match(financialView(d,'summary',o,ui),/149.59/);
 const html=financialView(d,'bank',o,ui);
 assert.match(html,/bank-preview-form/);assert.match(html,/149.59/);assert.doesNotMatch(html,/data-action="finance-opening"/);
 assert.throws(()=>openingValues({balance:'10'},null,today));
});
test('Abertura exige saldo informado e exclui a prévia do cálculo oficial',()=>{
 const d=data(),p=bankPreview(d,jan);
 assert.match(openingForm(null,ui,p),/149.59/);assert.throws(()=>openingValues({balance:''},null,jan));
 d.finance_openings.push({id:'test',...openingValues({balance:'149.59'},null,jan)});
 assert.equal(bankPreview(d,jan),null);const o=financialOverview(d,{from:jan,to:jan},jan);
 assert.equal(o.bank.closing,16059);assert.doesNotMatch(financialView(d,'bank',o,ui),/bank-preview-form/);
});
