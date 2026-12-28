import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {selectedPayment,selectableDebts,competenceHtml} from '../cobrancas-individuais.js';
import {ownerLedger,invoiceStatus} from '../saldos.js';
import {validMonth} from '../finance.js';
import {consolidatedInvoiceData,makeInvoicePdf} from '../invoice-export.js';

const brl=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n).replace(/\s/g,' ');
const fmtDate=d=>d.split('-').reverse().join('/');
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const source=app.slice(app.indexOf('function dateChoice('),app.indexOf('function openAdminBills('))+app.slice(app.indexOf('function openAssistedInvoices('),app.indexOf('function dashboard('));
const todayISO=()=>'2026-12-28';

test('189 · a impressão usa os saldos conferidos e preserva a ordem original do Pix',()=>{
 const rows=[
  {id:'d',period:'2027-02',due_date:'2027-03-22',remaining:10.11},
  {id:'b',period:'2026-12',due_date:'2027-01-20',remaining:500.39},
  {id:'a',period:'2026-09',due_date:null,remaining:18.33},
  {id:'c',period:'2027-01',remaining:905}
 ];
 const selection=selectedPayment(rows,['d','b','a']);
 const before=structuredClone(selection);
 const pix={code:'ExemploPix'};
 const data=consolidatedInvoiceData(selection,{owner:'Exemplo',lots:['9-A','9-B'],pix},{brl,fmtDate});
 assert.equal(data.period,'Set/2026, Dez/2026 e Fev/2027');
 assert.deepEqual(data.competences,[
  {month:'Setembro de 2026',due:'Não informado',balance:'R$ 18,33'},
  {month:'Dezembro de 2026',due:'20/01/2027',balance:'R$ 500,39'},
  {month:'Fevereiro de 2027',due:'22/03/2027',balance:'R$ 10,11'}
 ]);
 assert.equal(data.total,'R$ 528,83');
 assert.deepEqual(selection,before);
 const pdf=Buffer.from(makeInvoicePdf(data,{matrix:{size:21,get:()=>false}})).toString('ascii');
 assert.match(pdf,/\/Count 1 /);
 for(const text of [data.period,data.total,pix.code,'Total a pagar']){
  assert.equal(pdf.split('<'+Buffer.from(text,'latin1').toString('hex')+'>').length-1,1,text);
 }
});

test('189 · quitada antes de preparar, baixa parcial ou retificação durante a consulta interrompem os três formatos',async()=>{
 for(const mode of ['invoice','pix','both'])for(const change of ['paid','partial','revision','alreadyPaid']){
  const store={owners:[{id:'owner'}],invoices:[{id:'x',period_id:'2026-10',owner_id:'owner',current_amount:100}],payments:[]};
  const payment={id:'p',owner_id:'owner',paid_at:todayISO(),amount:change==='partial'?30:100,debt_targets:['x']};
  if(change==='alreadyPaid')store.payments.push(payment);
  let revising=false;
  const host={isConnected:true,querySelectorAll:()=>[{value:'x'}]},owner={value:'owner'};
  const context={assertAdmin:()=>{},adminAllowed:()=>true,registrationGate:false,collectorScreen:false,remoteUser:{id:'test'},
   DEMO:false,navigator:{onLine:true},store,todayISO,validMonth,invoiceStatus,competenceHtml,h:String,brl,fmtDate,
   $:s=>({'#assist-bills':host,'#assist-owner':owner,'#assist-format':{value:mode}})[s],
   invoiceRecord:()=>store.invoices[0],selectedPayment,ownerLedger,selectableDebts,revising:()=>revising,
   openDebts:id=>revising?[]:selectableDebts(store,id,ownerLedger(store,id,todayISO())),
   load:async()=>{if(change==='revision')revising=true;else store.payments.push(payment);return true;},
   requestPix:()=>assert.fail('Pix indevido'),billForExport:()=>assert.fail('PDF indevido')};
  const prepare=vm.runInNewContext(source+';prepareAssistedBills',context);
  await assert.rejects(prepare({isConnected:true}),change==='partial'?/saldo mudou/:/alterada ou já está quitada/);
  if(change==='partial')assert.match(host.innerHTML,/70,00/);
  else assert.doesNotMatch(host.innerHTML,/assist-id|assist-prepare/);
  assert.equal(owner.disabled,false);assert.equal(host.inert,false);
 }
});
