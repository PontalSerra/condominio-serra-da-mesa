import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {paymentNet,receiptNet,ownerLedger,paymentReceiptInvoices} from '../saldos.js';
import {singleReceipt,receiptSummary,receiptLedger} from '../recebimentos.js';
import {financialOverview,financialAccountabilityReport,annualCashReport} from '../financeiro-admin.js';
import {adminReport,adminReportHtml,reportCSV,reportWorkbook,REPORTS} from '../relatorios.js';
import {queryReport} from '../consultas-caixa.js';
import {solarBalance} from '../finance.js';
const day='2026-11-24',ym=day.slice(0,7);
const ui={h:String,brl:n=>'R$ '+Number(n).toFixed(2),labelMonth:String,fmtDate:String,today:day,lots:['1','2'],address:'Exemplo'};
const fixture=()=>({
 owners:[{id:'a',name:'Exemplo Alfa',opening_balance:0,opening_balance_reviewed:true},{id:'b',name:'Exemplo Beta',opening_balance:-7.01,opening_balance_reviewed:true}],
 lots:[{id:'l1',owner_id:'a',number:'1',built:true},{id:'l2',owner_id:'a',number:'2',built:false}],
 meter_readings:[],expenses:[],periods:[{id:ym,status:'closed',due_date:day,energy_rate:1,general_prev:0,general_curr:0,general_invoice:0,pump_prev:0,pump_curr:0,pump_invoice:0,water_divisor:1,lighting:0,caretaker:0,provision:0,extra_amount:0}],
 invoices:[{id:'i',owner_id:'a',period_id:ym,due_date:day,issued_at:'2026-11-18T13:00:00Z',current_amount:90.19,previous_balance_at_issue:0,items:[{code:'fee',amount:90.19}],snapshot:{lot_numbers:['1','2']}}],
 historical_invoices:[{id:'h',owner_id:'a',period_id:'2026-10',due_date:'2026-10-20',original_amount:100,remaining_amount:71.82}],
 payments:[{id:'p',owner_id:'a',paid_at:day,amount:300,method:'pix',created_at:'2026-11-24T11:45:00Z'}],
 payment_adjustments:[{id:'s',payment_id:'p',owner_id:'a',kind:'solar',amount:40.15,effective_on:day,solar_balance_after:0,solar_quota:140.15}],
 solar_participants:[{id:'solar',owner_id:'a',quota:140.15,lot_ids:['l1','l2']}],
 solar_transactions:[{id:'old',participant_id:'solar',kind:'payment',paid_at:'2026-08-05',amount:100},{id:'s',participant_id:'solar',kind:'payment',paid_at:day,amount:40.15,source_key:'recebimento:p'}]
});
function receipt(data,today=day){
 const payment=data.payments[0],ledger=receiptLedger(data,payment,today);
 return singleReceipt({payment,ledger,data},{...ui,today,rows:paymentReceiptInvoices(ledger,payment.id)});
}
test('196 · o depósito entra uma vez, cobre o restante do histórico e fecha a cota',()=>{
 const data=fixture(),p=data.payments[0],ledger=ownerLedger(data,'a',day);
 assert.equal(ledger.credit,97.84);assert.equal(ledger.outstanding,0);
 assert.equal(paymentNet(data,p,day),259.85);assert.equal(receiptNet(data,p,day),300);
 assert.equal(receiptSummary(data,ym,day).received,259.85);
 const cash=financialOverview(data,{from:day,to:day},day);
 assert.equal(cash.incoming+cash.solar[0].incoming,30000);
 assert.equal(solarBalance(data.solar_participants[0],data.solar_transactions).balance,0);
 const doc=receipt(data);
 assert.deepEqual(doc.items.map(item=>item.amount),['R$ 71.82','R$ 90.19','R$ 40.15']);
 assert.match(doc.items[2].label,/quitada/);assert.match(doc.items[2].detail,/100.00/);
 assert.equal(doc.totals.at(-1).amount,'R$ 202.16');assert.equal(doc.credit,'R$ 97.84');assert.equal(doc.received,'R$ 300.00');
 data.invoices.push({id:'new',owner_id:'a',period_id:'2026-12',current_amount:45,issued_at:'2026-12-02T16:30:00Z'});
 const later=receipt(data,'2026-12-03');
 assert.equal(later.credit,doc.credit);assert.match(later.history[0],/52.84/);
});
test('196 · parcela solar, devolução e cancelamento distinguem valor disponível, saldo e quitação',()=>{
 const data=fixture(),p=data.payments[0];
 data.payment_adjustments[0].solar_balance_after=17.15;
 assert.match(receipt(data).items[2].label,/parcial/);
 data.payment_adjustments.push({id:'r',owner_id:'a',payment_id:'p',kind:'refund',amount:11,effective_on:day});
 assert.equal(receipt(data).credit,'R$ 86.84');
 data.payment_adjustments[1]={id:'c',owner_id:'a',payment_id:'p',kind:'cancel',amount:259.85,effective_on:day};
 data.solar_transactions.push({id:'c',participant_id:'solar',paid_at:day,amount:40.15,kind:'reversal',source_key:'cancel:s'});
 assert.equal(receiptNet(data,p,day),0);
 assert.equal(receiptSummary(data,ym,day).received,0);
 assert.equal(ownerLedger(data,'a',day).credit,0);
 const cash=financialOverview(data,{from:day,to:day},day);
 assert.equal(cash.incoming,0);assert.equal(cash.solar.length,0);
});
test('196 · créditos em todos os relatórios ativos, totais coletivos e escopo individual',()=>{
 const d=fixture();
 for(const kind of Object.keys(REPORTS)){
  const r=adminReport(d,kind,ym,day,'a');
  if(r.blocked)continue;
  assert.match(r.notes.join(' '),/Créditos? disponíve/,kind);
  const csv=reportCSV(r);
  assert.match(csv,kind==='statement'?/97,84/:/104,85/,kind);
  if(kind==='statement')assert.doesNotMatch(csv,/Exemplo Beta/);
  if(['collective','worksheetMobile'].includes(kind))assert.doesNotMatch(csv,/Exemplo Alfa|Exemplo Beta|97,84/);
 }
 const r=adminReport(d,'receipts',ym,day);
 assert.equal(r.rows[0][7],300);assert.equal(r.rows[0][6],40.15);
 assert.match(adminReportHtml(r,ui),/97,84/);
 assert.ok(reportWorkbook(r,XLSX).SheetNames.length>1);
 const overview=financialOverview(d,{from:day,to:day},day);
 assert.match(reportCSV(financialAccountabilityReport(overview)),/104,85/);
 assert.match(reportCSV(annualCashReport(d,'2026',day)),/97,84/);
 const query=queryReport(d,overview,{owner:'a',from:'2026-08',to:'2026-08'});
 assert.match(reportCSV(query.report),/97,84/);assert.doesNotMatch(reportCSV(query.report),/Exemplo Beta/);
});
