import test from 'node:test';import assert from 'node:assert/strict';import {receiptSummary} from '../recebimentos.js';import {paymentMovements} from '../saldos.js';import {adminReport} from '../relatorios.js';
const data=()=>({owners:[{id:'a',name:'Pessoa Exemplo'}],payments:[{id:'old',owner_id:'a',paid_at:'2026-10-17',amount:350,method:'pix'},{id:'new',owner_id:'a',paid_at:'2026-11-30',amount:640.32,method:'pix'}],payment_adjustments:[{id:'cancel',owner_id:'a',payment_id:'old',kind:'cancel',effective_on:'2026-11-30',amount:350,reason:'Registro equivocado'}]});
test('mês do recebimento é independente da competência quitada',()=>{const d=data();d.payments[1].debt_targets=['fatura-de-outubro','fatura-antiga'];assert.equal(receiptSummary(d,'2026-11','2026-11-30').received,640.32);assert.equal(receiptSummary(d,'2026-11','2026-11-30').count,1);});
test('cancelamento corrige o depósito original, sem simular saída no mês seguinte',()=>{const d=data();assert.equal(receiptSummary(d,'2026-10','2026-11-29').received,350);assert.equal(receiptSummary(d,'2026-10','2026-11-30').received,0);const current=receiptSummary(d,'2026-11','2026-11-30');assert.equal(current.received,640.32);assert.equal(current.priorCorrections,350);assert.equal(current.refunds,0);});
test('devolução efetiva é descontada na data em que o dinheiro saiu',()=>{const d=data();d.payment_adjustments=[{id:'refund',owner_id:'a',payment_id:'old',kind:'refund',effective_on:'2026-11-30',amount:50,reason:'Devolução efetiva'}];assert.equal(receiptSummary(d,'2026-10','2026-11-30').received,350);const r=receiptSummary(d,'2026-11','2026-11-30');assert.equal(r.received,590.32);assert.equal(r.refunds,50);assert.equal(r.rows.find(p=>p.adjustment_id==='refund').amount,-50);});
test('projeção do razão não duplica ajustes e registros futuros não entram',()=>{const d=data();d.payments=paymentMovements(d);d.payments.push({id:'future',owner_id:'a',paid_at:'2026-12-01',amount:999});assert.equal(receiptSummary(d,'2026-11','2026-11-30').received,640.32);assert.equal(receiptSummary(d,'2026-12','2026-11-30').received,0);assert.throws(()=>receiptSummary(d,'2026-99','2026-11-30'));});
test('relatório e resumo de recebimentos conciliam sem lançar baixas históricas como depósitos',()=>{const d=data();d.historical_invoices=[{owner_id:'a',original_amount:9999,remaining_amount:0,paid_date:'2026-11-30'}];const report=adminReport(d,'receipts','2026-11','2026-11-30'),summary=receiptSummary(d,'2026-11','2026-11-30');assert.equal(report.totalRow[4],summary.received);assert.equal(report.rows.length,1);assert.equal(adminReport(d,'receipts','2026-10','2026-11-30').rows.length,0);
 assert.ok(!report.notes.some(n=>n.includes('350')));});

test('119 · anexo sem nome ou telefone do pagador, sem substituir o original e sem nova baixa',async()=>{
 const {proofField,saveBankProof,validateProof}=await import('../recebimentos.js');
 assert.doesNotMatch(proofField(),/required|name=|telefone/i);
 const file=new Blob(['%PDF-1.7\n'],{type:'application/pdf'});
 assert.equal(await validateProof(file),'pdf');
 for(const [type,header] of [['image/jpeg',[255,216,255]],['image/png',[137,80,78,71,13,10,26,10]],['image/webp',[82,73,70,70,0,0,0,0,87,69,66,80]]]){
  await validateProof(new Blob([Uint8Array.from(header)],{type}));
 }
 await assert.rejects(()=>validateProof(new Blob(['falso'],{type:'image/jpeg'})),/formato/);
 await assert.rejects(()=>validateProof(new Blob(['oi'],{type:'text/plain'})),/foto/);
 await assert.rejects(()=>validateProof(new Blob([new Uint8Array(5242881)],{type:'application/pdf'})),/limite/);
 let stored=false;
 const sb={storage:{from:name=>{assert.equal(name,'payment-proofs');return {upload:async(path,blob,options)=>{
  assert.equal(path,'pagamento/banco');assert.equal(blob,file);assert.equal(options.upsert,false);
  if(stored)return {error:'conflito'};stored=true;return {error:null};
 }}}}};
 await saveBankProof(sb,'pagamento',file);
 await assert.rejects(()=>saveBankProof(sb,'pagamento',file),/confirmar o anexo/);
});
