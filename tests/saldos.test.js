import test from 'node:test';import assert from 'node:assert/strict';
import {ledgerHtml,ownerLedger,paymentMovements,paymentNet} from '../saldos.js';import {balance} from '../finance.js';
function data(){return {owners:[{id:'a',opening_balance:0},{id:'b',opening_balance:0}],invoices:[{id:'set',owner_id:'a',period_id:'2026-09',current_amount:100},{id:'out',owner_id:'a',period_id:'2026-10',current_amount:120},{id:'nov',owner_id:'a',period_id:'2026-11',current_amount:130}],payments:[],payment_adjustments:[]};}
test('pagamento quita mais antigo e parte do seguinte, sem repartir nos mais recentes',()=>{const d=data();d.payments=[{id:'p',owner_id:'a',paid_at:'2026-11-10',amount:150}];const l=ownerLedger(d,'a');assert.deepEqual(l.rows.map(r=>r.remaining),[0,70,130]);assert.deepEqual(l.allocations.map(a=>[a.period,a.amount]),[['2026-09',100],['2026-10',50]]);assert.equal(l.balance,balance(d,'a'));});
test('crédito excedente permanece disponível e é aplicado a uma competência posterior',()=>{const d=data();d.payments=[{id:'p',owner_id:'a',paid_at:'2026-11-10',amount:400}];let l=ownerLedger(d,'a');assert.equal(l.credit,50);assert.equal(l.balance,-50);d.invoices.push({id:'dez',owner_id:'a',period_id:'2026-12',current_amount:100});l=ownerLedger(d,'a');assert.equal(l.rows.at(-1).remaining,50);assert.equal(l.credit,0);});
test('devolução parcial preserva depósito e aplica valor líquido ao mês mais antigo',()=>{const d=data();d.payments=[{id:'p',owner_id:'a',paid_at:'2026-11-01',amount:400}];d.payment_adjustments=[{id:'r',payment_id:'p',owner_id:'a',kind:'refund',amount:100,effective_on:'2026-11-20'}];assert.equal(paymentNet(d,d.payments[0]),300);assert.deepEqual(ownerLedger(d,'a').rows.map(r=>r.remaining),[0,0,50]);assert.equal(ownerLedger(d,'a').balance,balance(d,'a'));assert.equal(d.payments[0].amount,400);});
test('cancelamento total restaura saldos, com efeito somente a partir da sua data',()=>{const d=data();d.payments=[{id:'p',owner_id:'a',paid_at:'2026-11-01',amount:150}];d.payment_adjustments=[{id:'c',payment_id:'p',owner_id:'a',kind:'cancel',amount:150,effective_on:'2026-11-20'}];assert.equal(ownerLedger(d,'a','2026-11-19').balance,200);assert.equal(ownerLedger(d,'a','2026-11-20').balance,350);assert.equal(balance(d,'a',null,'2026-11-20'),350);});
test('saldo inicial sem origem mensal não recebe competência inventada',()=>{const d=data();d.owners[0].opening_balance=50;d.payments=[{id:'p',owner_id:'a',paid_at:'2026-11-01',amount:60}];const l=ownerLedger(d,'a');assert.equal(l.rows[0].period,null);assert.equal(l.rows[0].remaining,0);assert.equal(l.rows[1].paid,10);assert.equal(l.pending,true);});
test('composição validada do saldo inicial mostra cada mês sem somar duas vezes',()=>{const d=data();d.owners[0].opening_balance=50;d.owners[0].opening_breakdown=[{period:'2026-07',amount:20},{period:'2026-08',amount:30}];const l=ownerLedger(d,'a');assert.equal(l.original,400);assert.equal(l.pending,false);assert.deepEqual(l.rows.slice(0,2).map(r=>r.period),['2026-07','2026-08']);});
test('saldo inicial zerado fica disponível para preenchimento manual sem dívida fictícia',()=>{const d=data();assert.equal(ownerLedger(d,'a').rows.length,3);d.owners[0].opening_balance=80;assert.equal(ownerLedger(d,'a').balance,430);});
test('crédito inicial e pagamentos de outro titular mantêm isolamento',()=>{const d=data();d.owners[0].opening_balance=-40;d.payments=[{id:'pb',owner_id:'b',paid_at:'2026-11-01',amount:999}];assert.equal(ownerLedger(d,'a').balance,310);assert.equal(ownerLedger(d,'a').rows[0].paid,40);});
test('filtro de meses anteriores preserva a fotografia do saldo antes da nova fatura',()=>{const d=data();d.payments=[{id:'p',owner_id:'a',paid_at:'2026-11-01',amount:150}];const l=ownerLedger(d,'a','2026-11-29','2026-10');assert.equal(l.balance,70);assert.equal(l.rows.length,2);});
test('centavos fecham e ajustes não são duplicados quando os movimentos já foram projetados',()=>{const d=data();d.payments=[{id:'p',owner_id:'a',paid_at:'2026-11-01',amount:100.01}];d.payment_adjustments=[{id:'r',payment_id:'p',owner_id:'a',amount:0.01,effective_on:'2026-11-20'}];d.payments=paymentMovements(d);assert.equal(paymentMovements(d).length,2);assert.equal(balance(d,'a'),250);});
test('fatura emitida na madrugada UTC pertence ao dia de Brasília',()=>{const d=data();d.invoices=[{id:'i',owner_id:'a',period_id:'2026-11',current_amount:10,issued_at:'2026-11-30T01:00:00Z'}];assert.equal(ownerLedger(d,'a','2026-11-29').balance,10);});

test('um recebimento conjunto informa a mesma data em cada fatura quitada e estorno desfaz a última quitação',()=>{
 const d=data();
 d.historical_invoices=[{id:'old',owner_id:'a',period_id:'2026-08',original_amount:15,remaining_amount:15}];
 d.payments=[{id:'p',owner_id:'a',paid_at:'2026-11-25',amount:235,debt_targets:['history:old','set','out']}];
 assert.deepEqual(ownerLedger(d,'a').rows.map(r=>r.paid_date),['2026-11-25','2026-11-25','2026-11-25',null]);
 assert.deepEqual(ownerLedger(d,'a').rows.map(r=>r.settlement_payment_id),['p','p','p',undefined]);
 d.payment_adjustments=[{id:'r',payment_id:'p',owner_id:'a',amount:20,effective_on:'2026-11-26'}];
 assert.deepEqual(ownerLedger(d,'a').rows.map(r=>r.paid_date),['2026-11-25','2026-11-25',null,null]);
 assert.deepEqual(ownerLedger(d,'a').rows.map(r=>r.settlement_payment_id),['p','p',undefined,undefined]);
});

test('histórico com recebimento integral vinculado recupera a data e preserva ausências',()=>{
 const d=data();
 d.historical_invoices=[
  {id:'known',owner_id:'a',period_id:'2026-06',original_amount:15,remaining_amount:0},
  {id:'unknown',owner_id:'a',period_id:'2026-07',original_amount:20,remaining_amount:0},
 ];
 d.payments=[{id:'linked',owner_id:'a',paid_at:'2026-08-01',amount:25}];
 d.historical_payment_links=[{payment_id:'linked',allocations:[{debt_id:'history:known',amount:15},{debt_id:'history:unknown',amount:10}]}];
 assert.deepEqual(ownerLedger(d,'a').rows.slice(0,2).map(r=>r.paid_date),['2026-08-01',null]);
 assert.deepEqual(ownerLedger(d,'a').rows.slice(0,2).map(r=>r.settlement_payment_id),['linked',undefined]);
});

test('histórico usa competência persistida e vencimento do mês seguinte sem inferência pelo nome do arquivo',()=>{const d=data();d.invoices=[];d.historical_invoices=[{id:'old',owner_id:'a',period_id:'2026-09',due_date:'2026-10-20',source_name:'09-PLANILHA SETEMBRO- 2026.xlsx',original_amount:299.39,remaining_amount:0,paid_date:'2026-11-30'}];const row=ownerLedger(d,'a').rows[0];assert.equal(row.period,'2026-09');assert.equal(row.due_date,'2026-10-20');assert.equal(row.original,299.39);assert.equal(row.paid_date,'2026-11-30');d.historical_invoices[0].source_name='10-PLANILHA OUTUBRO- 2026.xlsx';assert.equal(ownerLedger(d,'a').rows[0].period,'2026-09');});

function balancesForResident(d){
 const ledger=ownerLedger(d,'a'),before=JSON.stringify(ledger);
 const html=ledgerHtml(ledger,{h:String,brl:n=>n.toFixed(2),residentData:d});
 assert.equal(JSON.stringify(ledger),before);
 return html.split('<article class="month-balance">').slice(1);
}
test('134 · quitação integral e histórico importado aparecem como Pago',()=>{
 const d=data();
 d.historical_invoices=[{id:'jan',owner_id:'a',period_id:'2026-01',original_amount:269.58,remaining_amount:0,paid_date:'2026-01-21'}];
 d.payments=[{id:'p',owner_id:'a',amount:100,paid_at:'2026-10-10'}];
 const [jan,sep,oct]=balancesForResident(d);
 assert.match(jan,/Pago<\/dt><dd>269.58/);
 assert.match(jan,/21\/01\/2026/);
 assert.match(sep,/Pago<\/dt><dd>100.00/);
 assert.doesNotMatch(jan+sep,/abatido|parcial/i);
 assert.doesNotMatch(oct,/Pago|abatido|parcial/i);
});
test('134 · só o pagamento parcial sem indicação precisa de explicação',()=>{
 const d=data();
 d.payments=[{id:'p',owner_id:'a',amount:30,paid_at:'2026-10-10'}];
 const [auto]=balancesForResident(d);
 assert.match(auto,/Pagamento parcial/);
 assert.match(auto,/abatido automaticamente/);
 d.payments[0].debt_targets=['set'];
 const [chosen]=balancesForResident(d);
 assert.doesNotMatch(chosen,/abatido|sem indicação/);
 assert.match(chosen,/Falta pagar<\/dt><dd>70.00/);
});
test('134 · crédito inicial e excedente direcionado não aparecem como novo pagamento',()=>{
 const d=data();
 d.owners[0].opening_balance=-20;
 d.payments=[{id:'p',owner_id:'a',amount:110,paid_at:'2026-10-10',debt_targets:['set']}];
 const [sep,oct]=balancesForResident(d);
 assert.match(sep,/Crédito usado<\/dt><dd>20.00/);
 assert.match(sep,/Pago<\/dt><dd>80.00/);
 assert.match(oct,/Crédito usado<\/dt><dd>30.00/);
 assert.doesNotMatch(oct,/Pagamento parcial|abatido|Pago/);
});
