import {creditBadge} from '../saldos.js';
import {archivePanel,groupKey} from '../arquivo-lotes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../app.js',import.meta.url),'utf8');
const portal=source.slice(source.indexOf('function dateChoice('),source.indexOf('function readPayOn('))+source.slice(source.indexOf('function portalInvoices()'),source.indexOf('function divisorAgua'));
function render(debts=[],credit=0,outstanding=0){
 const context={creditBadge,archivePanel,groupKey,ownLots:()=>[{number:'90'},{number:'91'}],currentOwnerId:'teste',store:{},DEMO:false,todayISO:()=>'',ownerLedger:()=>({rows:[],credit,outstanding}),
  openDebts:()=>debts,brl:n=>'R$ '+n.toFixed(2),h:String,competenceHtml:()=>'Mês',ledgerHtml:()=>'Extrato',
  allOwnerInvoices:()=>[{id:'f1'}],invoiceCardAmount:()=>({amount:10}),invoiceBadge:()=>''};
 return vm.runInNewContext(portal+';portalInvoices()',context);
}
test('129 · título sem faturas abertas, com e sem crédito, preserva histórico e dispensa o Pix',()=>{
 for(const credit of [0,15]){
  const html=render([],credit);
  assert.match(html,/<h2 class="invoice-clear">.*Nenhuma fatura em aberto.*<\/h2>/);
  assert.match(html,/Lotes 90\/91/);assert.match(html,/data-archive/);
  assert.doesNotMatch(html,/Faturas em aberto|select-payment-form|Pix|Cada fatura é independente/);
  assert.equal(html.includes('Crédito disponível'),credit>0);
  assert.match(html,/Histórico de faturas.*Abrir fatura.*Saldos por mês.*Extrato/s);
 }
});
test('129 · com pendências mantém a seleção, o botão do Pix e o título habitual',()=>{
 for(const count of [1,2]){
  const html=render(Array.from({length:count},(_,i)=>({id:String(i),remaining:5})),0,count*5);
  assert.match(html,/<h2>Faturas em aberto<\/h2>.*select-payment-form.*Gerar Pix/);
  assert.equal(html.match(/name="debt_id"/g).length,count);
  assert.equal(html.includes('checked'),count===1);
  assert.doesNotMatch(html,/invoice-clear/);
 }
});
test('129 · saldo em retificação não recebe a confirmação verde',()=>{
 const html=render([],0,5);
 assert.match(html,/Faturas em retificação/);
 assert.doesNotMatch(html,/invoice-clear|select-payment-form/);
});
