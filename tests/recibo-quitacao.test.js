import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {ownerLedger,invoiceHasPaidStamp,paymentReceiptInvoices,paymentNet} from '../saldos.js';
import {makeInvoiceBundle,invoicePdfFilename} from '../invoice-export.js';
import {receiptNet,solarPortion,creditBadge} from '../saldos.js';
import {singleReceipt,receiptLedger,fetchReceiptContext} from '../recebimentos.js';

const today='2026-12-22';
const invoice=(id,period,amount=100,owner_id='owner')=>({id,owner_id,period_id:period,current_amount:amount,due_date:period+'-10'});
const payment=(id,amount,targets=[],owner_id='owner')=>({id,owner_id,amount,debt_targets:targets,paid_at:today});
const db=(invoices,payments,extra={})=>({owners:[{id:'owner',opening_balance:0},{id:'other',opening_balance:0}],invoices,payments,...extra});
const rows=(data,id,revision)=>paymentReceiptInvoices(ownerLedger(data,'owner',today),id,revision).map(r=>r.id);
test('quitação integral vinculada ao pagamento',()=>assert.deepEqual(rows(db([invoice('a','2026-11')],[payment('p',100)]),'p'),['a']));
test('parcial, crédito sem fatura e valor zero não geram quitação',()=>{
 assert.deepEqual(rows(db([invoice('a','2026-11')],[payment('p',50)]),'p'),[]);
 assert.deepEqual(rows(db([],[payment('p',100)]),'p'),[]);
 assert.deepEqual(rows(db([invoice('a','2026-11',0)],[payment('p',100)]),'p'),[]);
});
test('duas faturas quitadas, terceira parcial e conta de outro titular',()=>{
 const data=db([invoice('a','2026-09'),invoice('b','2026-10'),invoice('c','2026-11'),invoice('d','2026-09',100,'other')],[payment('p',250)]);
 assert.deepEqual(rows(data,'p'),['a','b']);
});
test('a quitação pertence ao último recebimento e não ao depósito parcial anterior',()=>{
 const data=db([invoice('a','2026-11')],[payment('p1',40),payment('p2',60)]);
 assert.deepEqual(rows(data,'p1'),[]);assert.deepEqual(rows(data,'p2'),['a']);
});
test('estorno parcial ou integral reabre a fatura',()=>{
 for(const amount of [10,100]){
  const data=db([invoice('a','2026-11')],[payment('p',100)],{payment_adjustments:[{payment_id:'p',amount,effective_on:today}]});
  assert.deepEqual(rows(data,'p'),[]);
 }
});
test('retificação, transferência de centavos, saldo inicial e data ausente impedem carimbo',()=>{
 assert.deepEqual(rows(db([invoice('a','2026-11')],[payment('p',100)]),'p',()=>true),[]);
 assert.deepEqual(rows(db([invoice('a','2026-11')],[payment('p',99.99)],{invoice_deferrals:[{id:'a',amount:0.01,effective_on:today}]}),'p'),[]);
 const data=db([],[payment('p',100)]);data.owners[0].opening_balance=100;
 assert.deepEqual(rows(data,'p'),[]);
 assert.equal(invoiceHasPaidStamp({remaining:0,original:100}),false);
});
test('fatura histórica vinculada pode ser quitada mesmo se competência estiver em revisão',()=>{
 const data=db([],[payment('p',100)],{historical_invoices:[{id:'h',owner_id:'owner',period_id:'2026-08',original_amount:100,remaining_amount:100}]});
 assert.deepEqual(rows(data,'p',()=>true),['history:h']);
});
const source=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const prepareSrc=source.slice(source.indexOf('async function preparePaymentReceipt('),source.indexOf('function receiptShell('));
const mountSrc=source.slice(source.indexOf('async function mountPaymentReceipt('),source.indexOf('function showPaymentReceipt('));
const showSrc=source.slice(source.indexOf('function showPaymentReceipt('),source.indexOf('function readinessView('));
const arrKeys=['owners','invoices','payments','payment_adjustments','historical_invoices','historical_payment_links','invoice_deferrals','periods'];
function fakeClient(data,opts={}){
 const calls=[];
 return {calls,from(table){
  calls.push(table);if(!arrKeys.includes(table))throw Error('Módulo alheio ao recibo: '+table);
  let rows=[...(data[table]||[])];
  return {select(){return this},eq(k,v){rows=rows.filter(r=>r[k]===v);return this},in(k,values){rows=rows.filter(r=>values.includes(r[k]));return this},order(){return this},
   async range(start,end){return opts.fail===table?{error:{message:'Load failed'}}:{data:rows.slice(start,end+1)}},
   async maybeSingle(){return {data:rows[0]||null}}};
 },rpc:async(name)=>{calls.push(name);assert.equal(name,'pontal_my_revisions');return {data:[]}}};
}
function fixture({data=db([invoice('a','2026-11')],[payment('p',100)]),role='admin',actor='owner',signer='Assinatura de Teste',afterPdf,failTable,disconnected=false}={}){
 const calls=[],documents=[],host={isConnected:!disconnected,innerHTML:'',children:[],append(el){this.children.push(el)},querySelector(){return this.button??={}}};
 const sb=fakeClient(data,{fail:failTable});
 const ctx={document:{createElement(){return {open:false,innerHTML:'',append(){},addEventListener(){}}}},remoteUser:{id:'actor'},currentOwnerId:actor,collectorScreen:false,registrationGate:null,DEMO:false,role,
  adminAllowed:()=>role==='admin',store:data,ownerLedger,receiptNet,solarPortion,creditBadge,singleReceipt,receiptLedger,paymentReceiptInvoices,paymentNet,invoiceHasPaidStamp,todayISO:()=>today,revising:()=>false,navigator:{onLine:true},sb,fetchReceiptContext,
  // Uma consulta geral seria o erro de regressão apresentado no iPhone.
  load:async()=>{throw Error('finance_entries: TypeError: Load failed')},applyReceiptSnapshot:()=>{},hideModal:()=>{},render:()=>{},receiptShell:()=>host,
  invoiceRecord:(id,d)=>id.startsWith('history:')?d.historical_invoices.find(i=>'history:'+i.id===id):d.invoices.find(i=>i.id===id),
  billForExport:(invoice,historical,context)=>({invoice,historical,context}),ownLots:()=>[{number:'4'},{number:'5'}],labelMonth:x=>x,fmtDate:()=> '22/12/2026',brl:x=>'R$ '+Number(x).toFixed(2),h:String,PONTAL_ADDRESS:'Condomínio Exemplo',
  pdfInvoiceData:async(bill,invoice,pix,context)=>{calls.push(['pdf',invoice.id,pix]);afterPdf?.(ctx);
    assert.equal(context.ledger.rows.find(r=>r.id===invoice.id)?.remaining,0);
    return {address:'Condomínio Exemplo',month:'Novembro',year:'2026',owner:'Morador de Teste',lots:'Lotes 4 e 5',items:[{label:'Taxa',amount:'R$ 100,00'}],totals:[{label:'Saldo desta fatura',amount:'R$ 0,00'}],settlement:{date:'22/12/2026',signer,ink:'blue',receiptId:'p'}};},
  invoicePdfFilename,makeInvoiceBundle,pdfFilename:()=>'Recibo_Pontal.pdf',pdfActions:(bytes,filename,opts)=>{const receipt={filename,opts,content:bytes()};documents.push(receipt);return receipt;}};
 const run=vm.runInNewContext(prepareSrc+'\n'+mountSrc+'\n mountPaymentReceipt',ctx);
 return {host,calls,documents,sb,run:(justRecorded)=>run(host,'p',justRecorded,false)};
}
test('consulta do recibo lê só titular, faturas, pagamentos e retificações; nunca contas a pagar',async()=>{
 const f=fakeClient(db([invoice('a','2026-11'),invoice('b','2026-11',100,'other')],[payment('p',100),payment('q',1,[],'other')],{invoice_deferrals:[{id:'b',amount:1}]}));
 const result=await fetchReceiptContext(f,'p',{ownerId:'owner',admin:false});
 assert.deepEqual(result.data.invoices.map(r=>r.id),['a']);assert.deepEqual(result.data.payments.map(r=>r.id),['p']);assert.equal(result.data.invoice_deferrals.length,0);
 assert(!f.calls.includes('finance_entries'));assert(f.calls.includes('pontal_my_revisions'));
 await assert.rejects(fetchReceiptContext(f,'p',{ownerId:'other',admin:false}),/localizar/);
});
test('baixa imediata e histórico produzem um único PDF carimbado; nenhuma consulta geral',async()=>{
 for(const justRecorded of [true,false]){
  const f=fixture();await f.run(justRecorded);
  assert.equal(f.documents.length,1);assert.equal(f.documents[0].filename,'Recibo_Nov_26_Lote_4_e_5.pdf');
  const pdf=Buffer.from(f.documents[0].content).toString('latin1');
  assert.ok(pdf.startsWith('%PDF'));assert.match(pdf,/<5041474f> Tj/);assert.ok(pdf.includes('<'+Buffer.from('Assinatura de Teste').toString('hex')+'> Tj'));assert.match(pdf,/\/Count 1/);
  assert.deepEqual(f.calls,[['pdf','a',null]]);assert.equal(f.documents[0].opts.shareLabel,'Enviar recibo pelo WhatsApp');assert(!f.sb.calls.includes('finance_entries'));
  assert(!f.host.innerHTML.includes('Comprovante do lançamento'));
 }
});
test('pagamento com centavos a mais continua sendo um único documento carimbado',async()=>{
 const f=fixture({data:db([invoice('a','2026-11',100)],[payment('p',100.06)])});await f.run(false);
 assert.equal(f.documents.length,1);const pdf=Buffer.from(f.documents[0].content).toString('latin1');
 assert.match(pdf,/\/Count 1/);assert.match(pdf,/<5041474f> Tj/);assert.ok(pdf.includes(Buffer.from('R$ 100.06').toString('hex')));
});
test('duas faturas quitadas em uma baixa geram um recibo único discriminado em uma página',async()=>{
 const f=fixture({data:db([invoice('a','2026-10'),invoice('b','2026-11')],[payment('p',200)])});await f.run(false);
 assert.equal(f.documents.length,1);const pdf=Buffer.from(f.documents[0].content).toString('latin1');
 assert.match(pdf,/\/Count 1/);assert.equal([...pdf.matchAll(/<5041474f> Tj/g)].length,1);
 for(const month of ['2026-10','2026-11'])assert.ok(pdf.includes(Buffer.from(month).toString('hex')));
});
test('parcial e crédito geram um único recibo no mesmo modelo, sem carimbo de quitação',async()=>{
 for(const data of [db([invoice('a','2026-11')],[payment('p',50)]),db([],[payment('p',25)])]){
  const f=fixture({data});await f.run(false);assert.equal(f.documents.length,1);
  assert.doesNotMatch(Buffer.from(f.documents[0].content).toString('latin1'),/<5041474f> Tj/);
  assert.match(f.host.innerHTML,/sem quitação integral/);assert.equal(f.calls.length,0);
 }
});
test('cancelamento integral sem documento de quitação; assinatura ausente não é inventada',async()=>{
 const f=fixture({data:db([invoice('a','2026-11')],[payment('p',100)],{payment_adjustments:[{id:'x',owner_id:'owner',payment_id:'p',amount:100,effective_on:today}]})});
 await f.run(false);assert.equal(f.documents.length,0);assert.match(f.host.innerHTML,/integralmente cancelado/);
 const g=fixture({signer:null});await g.run(true);assert.equal(g.documents.length,1);assert.match(g.host.innerHTML,/Assinatura não cadastrada/);
 assert.ok(!Buffer.from(g.documents[0].content).toString('latin1').includes('<'+Buffer.from('Assinatura de Teste').toString('hex')+'> Tj'));
});
test('titular incorreto, logout durante PDF e falha de consulta não emitem documento indevido',async()=>{
 const f=fixture({role:'owner',actor:'other'});await f.run(true);assert.equal(f.documents.length,0);
 const g=fixture({afterPdf:ctx=>ctx.remoteUser={id:'changed'}});await g.run(true);assert.equal(g.documents.length,0);
 const err=fixture({failTable:'invoices'});await err.run(false);assert.equal(err.documents.length,0);assert.match(err.host.innerHTML,/Tentar novamente/);assert.doesNotMatch(err.host.innerHTML,/TypeError|Load failed/);
});
test('não existe mais o comprovante genérico antigo nem carregamento completo na rota pós-baixa',()=>{
 assert.doesNotMatch(showSrc+mountSrc,/Comprovante do lançamento|reportFromElement|documentBytes|data-receipt-pdf-actions|await load\(/);
 assert.match(source,/showPaymentReceipt\(d.id,true,proofFailed\)/);
});
