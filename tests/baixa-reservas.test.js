import test from 'node:test';
import assert from 'node:assert/strict';
import {financialOverview} from '../financeiro-admin.js';
import {adminReport,reserveRows} from '../relatorios.js';
import {reopeningBlockers} from '../fechamento.js';
const closed=(id,thirteenth,vacation)=>({id,status:'closed',closed_at:id+'-28T15:00:00Z',financial_snapshot:{provisions:{thirteenth,vacation}}});
const today='2027-12-08';
function example(){
 return {
  owners:[],invoices:[],payments:[],employee_payouts:[],whatsapp_log:[],
  periods:[closed('2027-10',60,80),closed('2027-11',90,120),{id:'2027-12',status:'open'}],
  finance_entries:['a','b'].map(id=>({id,description:id,category:'Pessoal',direction:'payable',amount:500,issued_on:today,due_on:today})),
  finance_settlements:['a','b'].map(id=>({id,entry_id:id,amount:500,settled_on:today})),
  reserve_applications:['a','b'].map((id,i)=>({settlement_id:id,period_id:'2027-11',type:i?'vacation':'13',amount:i?200:150,reason:'Observação da administração.'}))
 };
}
test('baixa só o saldo parcial até novembro, sem outra saída ou alteração no histórico',()=>{
 const d=example(),before=structuredClone(d);
 const cash=data=>financialOverview(data,{from:'2027-12-01',to:today},today);
 assert.deepEqual(cash(d),cash({...d,reserve_applications:[]}));
 assert.equal(cash(d).outgoing,100000);
 assert.deepEqual(reserveRows(d,'2027-10',today).at(-1).slice(5),[60,80]);
 assert.deepEqual(reserveRows(d,'2027-11','2027-12-07').at(-1).slice(5),[150,200]);
 const report=adminReport(d,'provisions','2027-12',today);
 assert.deepEqual(report.rows.at(-1),['2027-11',90,120,150,200,0,0]);
 assert.equal(report.notes.filter(n=>n.includes('Observação da administração.')).length,1);
 assert.match(report.notes.at(-1),/08\/12\/2027/);
 assert.match(reopeningBlockers(d,d.periods[1]).join(),/reservas/);
 assert.deepEqual(d,before);
 d.periods[2]=closed('2027-12',99,132);
 assert.deepEqual(reserveRows(d,'2027-12','2027-12-31').at(-1),['2027-12',99,132,0,0,99,132]);
 d.periods.push(closed('2028-01',99,132));
 assert.deepEqual(reserveRows(d,'2028-01','2028-01-31').at(-1).slice(5),[198,264]);
});
test('estorno, cancelamento ou vínculo inválido desconsideram somente a baixa afetada',()=>{
 for(const change of [d=>d.finance_settlements[0].reversed_at=today,d=>d.finance_entries[0].cancelled_at=today,
  d=>d.finance_entries[0].direction='receivable',d=>d.reserve_applications[0].amount=501,d=>d.finance_settlements.shift()]){
  const d=example();change(d);
  assert.deepEqual(reserveRows(d,'2027-11',today).at(-1).slice(5),[150,0]);
 }
});
