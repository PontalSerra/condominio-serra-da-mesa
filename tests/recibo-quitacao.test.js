import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {ownerLedger,invoiceHasPaidStamp,paymentReceiptInvoices,paymentNet} from '../saldos.js';
import {makeInvoicePdf,invoicePdfFilename} from '../invoice-export.js';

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
const mountSrc=source.slice(source.indexOf('async function mountPaidReceiptInvoices('),source.indexOf('function showPaymentReceipt('));
const element=(tag='div')=>({tag,isConnected:true,children:[],textContent:'',append(...items){this.children.push(...items);},querySelector(){return this.state??=element('status')}});
function fixture({data=db([invoice('a','2026-11')],[payment('p',100)]),role='admin',actor='owner',signer='Assinatura de Teste',afterLoad,afterPdf,disconnected=false}={}){
 const host=element(),calls=[],proofs=[];
 const ctx={document:{createElement:element},remoteUser:{id:'actor'},currentOwnerId:actor,collectorScreen:false,registrationGate:null,DEMO:false,role,
  adminAllowed:()=>role==='admin',store:data,ownerLedger,paymentReceiptInvoices,paymentNet,invoiceHasPaidStamp,todayISO:()=>today,revising:()=>false,navigator:{onLine:true},
  load:async()=>{calls.push('load');afterLoad?.(ctx);return true;},invoiceRecord:id=>data.invoices.find(i=>i.id===id),billForExport:(invoice,historical)=>({invoice,historical}),ownLots:()=>[{number:'4'},{number:'5'}],labelMonth:x=>x,
  pdfInvoiceData:async(bill,invoice,pix)=>{calls.push(['pdf',invoice.id,pix]);afterPdf?.(ctx);
    return {address:'Condomínio Exemplo',month:'Novembro',year:'2026',owner:'Morador de Teste',lots:'Lotes 4 e 5',items:[{label:'Taxa',amount:'R$ 100,00'}],totals:[{label:'Saldo desta fatura',amount:'R$ 0,00'}],settlement:{date:'22/12/2026',signer,ink:'blue',receiptId:'p'}};},
  invoicePdfFilename,makeInvoicePdf,pdfActions:(bytes,filename,opts)=>{const receipt={filename,opts,content:bytes()};proofs.push(receipt);return receipt;}};
 host.isConnected=!disconnected;
 const run=vm.runInNewContext(mountSrc+'\n mountPaidReceiptInvoices',ctx);
 return {host,calls,proofs,run:(justRecorded)=>run(host,data.payments[0],justRecorded)};
}
test('baixa imediata produz o PDF carimbado sem Pix usando o gerador existente',async()=>{
 const f=fixture();await f.run(true);
 assert.equal(f.proofs.length,1);assert.equal(f.proofs[0].filename,'Recibo_Nov_26_Lote_4_e_5.pdf');
 const pdf=Buffer.from(f.proofs[0].content).toString('latin1');
 assert.ok(pdf.startsWith('%PDF'));assert.match(pdf,/<5041474f> Tj/);assert.ok(pdf.includes('<'+Buffer.from('Assinatura de Teste').toString('hex')+'> Tj'));assert.match(pdf,/\/Count 1/);
 assert.deepEqual(f.calls,[['pdf','a',null]]);assert.equal(f.proofs[0].opts.shareLabel,'Enviar recibo pelo WhatsApp');
});
test('histórico consulta novamente e o morador autorizado recebe o mesmo documento',async()=>{
 const f=fixture({role:'owner'});await f.run(false);
 assert.deepEqual(f.calls,['load',['pdf','a',null]]);assert.equal(f.proofs.length,1);
});
test('titular errado e troca de sessão durante geração bloqueiam o PDF',async()=>{
 const f=fixture({role:'owner',actor:'other'});await f.run(true);assert.equal(f.proofs.length,0);
 const g=fixture({afterPdf:ctx=>ctx.remoteUser={id:'changed'}});await g.run(true);assert.equal(g.proofs.length,0);
});
test('estorno observado na atualização impede carimbo; sem assinatura não inventa uma',async()=>{
 const f=fixture({afterLoad:ctx=>ctx.store.payment_adjustments=[{payment_id:'p',amount:100,effective_on:today}]});await f.run(false);assert.equal(f.proofs.length,0);
 const g=fixture({signer:null});await g.run(true);
 assert.equal(g.proofs.length,1);assert.ok(g.host.children[0].children.some(c=>c.textContent?.includes('sem assinatura')));
 assert.ok(!Buffer.from(g.proofs[0].content).toString('latin1').includes('<'+Buffer.from('Assinatura de Teste').toString('hex')+'> Tj'));
});
