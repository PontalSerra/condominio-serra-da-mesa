import test from 'node:test';
import assert from 'node:assert/strict';
import {ownerLedger,nextFeeItems,paymentQuote,invoiceHasPaidStamp} from '../saldos.js';
import {paymentAllocationPreview} from '../recebimentos.js';
import {selectedPayment,selectableDebts} from '../cobrancas-individuais.js';

const bill=(period_id='2026-12',due_date='2027-01-20',current_amount=100,items=[])=>({id:period_id,owner_id:'a',period_id,due_date,current_amount,items});
const paid=(amount,paid_at='2027-01-30',debt_targets=['2026-12'],id='p')=>({id,owner_id:'a',paid_at,amount,debt_targets});
const base=(...payments)=>({owners:[{id:'a'}],invoices:[bill()],payments,
 late_fees:{today:'2027-01-30',enabled:true,version:2,rates:[]}});
const ledger=(d,day)=>ownerLedger(d,'a',day);
const pending=(d,m='2027-01')=>nextFeeItems(d,m,'a');
test('191 · orçamento futuro não mexe nos débitos ou no vencimento, sem retroagir na virada',()=>{
 const d=base();d.late_fees={...d.late_fees,today:'2026-12-28',enabled:false,scheduled:true};
 d.invoices.push(bill('2026-09','2026-10-20'));
 const before=structuredClone(d);
 assert.equal(paymentQuote(d,'a','2027-01-20').outstanding,200);
 const quote=paymentQuote(d,'a','2027-01-30');
 assert.equal(selectedPayment(selectableDebts(d,'a',quote),['2026-12','2026-09']).amount,204.66);
 assert.equal(ledger(d).balance,200);
 assert.throws(()=>paymentQuote(d,'a','2027-02-30'));
 assert.throws(()=>paymentQuote(d,'a','2026-12-27'));
 assert.deepEqual(before,d);
});
test('191 · QR novo, QR antigo, Pix direto, sobra e diferença por data efetiva',()=>{
 for(const [amt,date,credit,next] of [[102.33,'2027-01-30',0,0],[100,'2027-01-20',0,0],
   [100,'2027-01-30',0,2.33],[102.33,'2027-01-25',.16,0],[102.33,'2027-01-31',0,.04]]){
  for(const targets of [[],['2026-12']]){
   const d=base(paid(amt,date,targets));d.late_fees.today='2027-02-09';
   const l=ledger(d);
   assert.deepEqual([l.credit,l.outstanding,l.nextFees],[credit,0,next]);
   assert.equal(invoiceHasPaidStamp(l.rows[0]),!next);
   assert.equal(selectableDebts(d,'a',l).length,0);
   assert.equal(pending(d).reduce((n,x)=>n+Math.round(100*x.amount),0),Math.round(100*next));
  }
 }
});
test('191 · R$ 40 reduzem o principal imediatamente e só o saldo de 60 rende novos juros',()=>{
 const d=base(paid(40));const l=ledger(d);
 assert.deepEqual([l.nextFees,l.balance,l.rows[0].late.principal],[2.33,60,60]);
 const later=ledger(d,'2027-02-09');
 assert.equal(later.balance,60.2);assert.equal(later.nextFees,2.33);
 const preview=paymentAllocationPreview(d,paid(60,'2027-02-09',[],'p2'),'2027-02-09');
 assert.equal(preview.rows[0].nextFees,.2);
 d.payments.push(paid(60,'2027-02-09',[],'p2'));
 assert.equal(ledger(d,'2027-02-09').nextFees,2.53);
 d.payments[1].amount=60.2;
 assert.equal(ledger(d,'2027-02-09').nextFees,2.33);
});
test('191 · Pix consolidado preserva os dois principais, mesmo com valores nominais',()=>{
 const d=base(paid(200,'2027-01-30',['2026-11','2026-12']));
 d.invoices.push(bill('2026-11','2026-12-20'));
 assert.deepEqual(ledger(d).rows.map(r=>r.remaining),[0,0]);
 assert.equal(ledger(d).nextFees,4.66);
 d.payments[0].amount=204.66;
 assert.equal(ledger(d).nextFees,0);
});
test('191 · diferença só entra uma vez, sem juros ou multas sobre encargos já faturados',()=>{
 const d=base(paid(100)),items=pending(d);
 assert.deepEqual(items.map(i=>[i.code,i.amount]),[['lateFine',2],['lateInterest',.33]]);
 d.invoices.push(bill('2027-01','2027-02-22',102.33,items));
 assert.deepEqual(pending(d),items);assert.deepEqual(pending(d,'2027-02'),[]);
 const feb=ledger(d,'2027-03-04').rows[1];
 assert.equal(feb.late.principal,100);assert.equal(feb.late.fine,2);
 d.payments.push(paid(100,'2027-02-22',['2027-01'],'p2'));
 const march=ledger(d,'2027-03-04');
 assert.equal(march.balance,2.33);assert.equal(march.rows[1].late,undefined);
 assert.equal(march.nextFees,0);
});
test('191 · estorno antes da emissão desfaz, após emissão compensa sem alterar faturas',()=>{
 const d=base(paid(100)),items=pending(d);
 d.payment_adjustments=[{id:'e',kind:'cancel',amount:100,owner_id:'a',payment_id:'p',effective_on:'2027-01-30'}];
 assert.equal(pending(d).length,0);
 d.invoices.push(bill('2027-01','2027-02-22',102.33,items));
 const credits=pending(d,'2027-02');
 assert.deepEqual(credits.map(i=>i.amount),[-2,-.33]);
 assert.equal(credits[0].sources[0].prior_amount,2);
 d.invoices.push(bill('2027-02','2027-03-22',97.67,credits));
 assert.deepEqual(pending(d,'2027-03'),[]);
});
test('191 · IPCA conhecido na data, proporcional aos dias e ao saldo que restou',()=>{
 const d=base(paid(40));d.late_fees.rates=[{month:'2027-01',bp:31,available_on:'2027-02-10'}];
 d.late_fees.today='2027-02-11';
 assert.equal(ledger(d).rows[0].late.correction,.07);
 d.payments.push(paid(60,'2027-02-11',[],'p2'));
 assert.equal(pending(d).find(x=>x.code==='lateIPCA').amount,.07);
 d.payments=[paid(100)];assert.equal(ledger(d).nextFees,2.33);
});
test('191 · mês já emitido preservado, somente o titular correto recebe o ajuste',()=>{
 const d=base(paid(100));d.invoices.push(bill('2027-01','2027-02-22'));
 assert.deepEqual(pending(d),[]);assert.equal(pending(d,'2027-02').length,2);
 assert.deepEqual(nextFeeItems(d,'2027-02','b'),[]);
});
