import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {paidExpenseMatches,paidExpenseReview,financialEntries,financialOverview,validFinancialRange} from '../financeiro-admin.js';

const today='2027-01-12',date='2027-01-10';
const entry={id:'a',direction:'payable',description:'Manutenção da bomba',category:'Serviços',supplier_id:'s',
 issued_on:'2026-12-01',due_on:'2026-12-15',amount:'100.30'};
const payment={id:'p',entry_id:'a',amount:'100.30',settled_on:date};
const draft={description:'MANUTENCAO / BOMBA',amount:100.30,date,category:'Outros'};
const ui={today,fmtDate:String,brl:n=>'R$ '+Number(n).toFixed(2),h:t=>String(t).replaceAll('<','&lt;').replaceAll('>','&gt;')};
const ledger=(entries=[entry],payments=[])=>({finance_entries:entries,finance_settlements:payments,finance_suppliers:[{id:'s',name:'Hidráulica União Ltda.'}]});
const find=(data,fields={})=>paidExpenseMatches(financialEntries(data,today),{...draft,...fields},today);

test('Conta aberta fora do mês pelo texto ou pelo fornecedor, inclusive saldo parcial em centavos',()=>{
 const data=ledger([entry],[{...payment,amount:'70.20',settled_on:'2026-12-02'}]);
 const original=JSON.stringify(data);
 assert.equal(find(data)[0].canSettle,false);
 const [match]=find(data,{description:'Pix HIDRAULICA Uniao',amount:30.10});
 assert.equal(match.entry.balance,3010);assert.equal(match.canSettle,true);
 assert.equal(find(data,{description:'Loja diferente',amount:30.10}).length,0);
 assert.equal(JSON.stringify(data),original);
 const range={from:'2027-01-01',to:today};
 assert.equal(financialOverview(data,range,today).totalPayable,match.entry.balance);
});

test('Data e valor iguais dispensam texto idêntico. Não sugere recebíveis, cancelamentos, estornos ou recorrência antiga',()=>{
 const data=ledger([entry,{...entry,id:'b',direction:'receivable'},{...entry,id:'c',cancelled_at:today},
  {...entry,id:'d',description:'Outro item',due_on:date}],
  [payment,{...payment,id:'e',entry_id:'d',reversed_at:today}]);
 const matches=find(data,{description:'Compra no cartão'});
 assert.deepEqual(matches.map(m=>m.entry.id),['a','d']);
 assert.equal(matches[0].paid.id,'p');assert.equal(matches[0].canSettle,false);
 assert.equal(matches[1].paid,undefined);assert.equal(matches[1].canSettle,true);
 assert.equal(find(ledger([entry],[{...payment,settled_on:'2026-12-10'}])).length,0);
 assert.equal(find(ledger([entry],[payment]),{amount:100.31}).length,0);
 assert.equal(find(ledger([entry],[payment]),{date:'2027-01-08'})[0].paid.id,'p');
});

test('Uma parcela já paga avisa mesmo havendo saldo. Não aceita pagamento antes da emissão ou acima do saldo',()=>{
 const data=ledger([entry],[{...payment,amount:30}]);
 const [partial]=find(data,{amount:30});
 assert.equal(partial.paid.id,'p');assert.equal(partial.canSettle,true);
 assert.match(paidExpenseReview([partial],{...draft,amount:30},ui),/Confirmar outra baixa/);
 const early=ledger([{...entry,issued_on:today,due_on:today}]);
 assert.equal(find(early)[0].canSettle,false);
 assert.equal(find(data)[0].canSettle,false);
 assert.doesNotMatch(paidExpenseReview(find(early),draft,ui),/name="settle"/);
 assert.equal(find(ledger([{...entry,due_on:date}]),{amount:15})[0].canSettle,true);
});

test('Conferência escapa texto, oferece retorno e nova despesa explícita, sem expor caminho do comprovante',()=>{
 const data=ledger([{...entry,description:'<imagem>'}],[{...payment,reference:'<script>',receipt_path:'privado.pdf'}]);
 const html=paidExpenseReview(find(data),{...draft,description:'<injetado>'},ui);
 assert.match(html,/Quitada/);assert.match(html,/Já há um pagamento/);
 assert.match(html,/data-pontal-back/);assert.match(html,/Sair sem registrar/);assert.match(html,/name="newExpense"/);
 assert.doesNotMatch(html,/name="settle"|<script>|<imagem>|<injetado>|privado.pdf/);
});

// Exercita o controlador real com cliente em memória. Nenhuma credencial ou chamada externa.
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const section=(from,to)=>app.slice(app.indexOf('async function '+from+'('),app.indexOf('async function '+to+'('));
const flow=section('prepareReceipt','openReceipt')+section('paidExpenseLedger','saveFinancialEntry')+section('financeReceipt','correctFinancialEntry');
function fixture(data=ledger()){
 const calls=[],uploads=[],messages=[],review={isConnected:true,closest:()=>({})};
 const fields={description:draft.description,category:draft.category,amount:'100.30',settled_on:date};
 const elements=Object.fromEntries(Object.entries(fields).map(([k,value])=>[k,{value}]));
 elements.receipt={files:[{size:110,type:'application/pdf',name:'teste.pdf'}]};
 const form={isConnected:true,dataset:{},elements};
 const sb={
  from(table){return {select(){return this},order(){return this},async range(a,b){return {data:data[table].slice(a,b+1)}}}},
  rpc:async(name,args)=>{calls.push({name,args});return {error:sb.error}},
  storage:{from:()=>({upload:async(path)=>{uploads.push(path);return {error:sb.uploadError}},exists:async(path)=>({data:path===uploads[0]&&sb.exists===true})})}
 };
 let id=0;
 const ctx={...ui,sb,DEMO:false,registrationGate:null,remoteUser:{id:'admin'},uuid:()=>'id'+(++id),
  todayISO:()=>today,asMoney:Number,validFinancialRange,financialEntries,paidExpenseMatches,paidExpenseReview,
  assertAdmin:()=>{if(!ctx.admin)throw Error('Acesso negado')},admin:true,getForm:()=>fields,
  showModal:()=>({querySelector:()=>review}),hideModal(){},refresh:async()=>{},openFinancialAction:async()=>{},
  message:t=>messages.push(t),trapDialog(){},$(){},goBack:async()=>{}
 };
 const save=vm.runInNewContext(flow+'\nsavePaidExpense',ctx);
 return {ctx,form,review,data,calls,uploads,messages,sb,run:()=>save(form),
  confirm:(name='settle',value='a')=>save(review.expenseSource,review,{name,value})};
}
test('Só grava após conferir. Baixa na conta escolhida mantém valor, anexo e identificador após erro',async()=>{
 const f=fixture();
 await f.run();
 assert.equal(f.review.expenseSource,f.form);
 assert.equal(f.calls.length,0);assert.equal(f.uploads.length,0);
 await assert.rejects(f.confirm('settle','outra'),/saldo disponível/);
 f.sb.error={message:'Falha temporária'};
 await assert.rejects(f.confirm(),/Falha temporária/);
 f.sb.error=null;await f.confirm();
 assert.equal(f.calls.length,2);assert.deepEqual(f.calls[1],f.calls[0]);assert.equal(f.uploads.length,1);
 const {name,args}=f.calls[0];
 assert.equal(name,'pontal_finance_settle');assert.equal(args.p_entry,'a');assert.equal(args.p_amount,100.30);
 assert.equal(args.p_date,date);assert.equal(args.p_receipt_path,f.uploads[0]);assert.equal(args.p_receipt_name,'teste.pdf');
});

test('Confirmação explícita para uma nova despesa. Uma resposta perdida não repete a saída',async()=>{
 const f=fixture(ledger([entry],[payment]));
 await f.run();await assert.rejects(f.confirm(),/saldo disponível/);
 await assert.rejects(f.confirm(''),/Escolha/);
 assert.equal(f.uploads.length,0);
 f.sb.error={message:'Resposta perdida'};
 await assert.rejects(f.confirm('newExpense'),/Resposta perdida/);
 const {name,args}=f.calls[0];
 assert.equal(name,'pontal_finance_paid_expense');
 f.data.finance_settlements.push({...payment,id:args.p_id,entry_id:args.p_id});
 await f.confirm('newExpense');
 assert.equal(f.uploads.length,1);assert.equal(f.calls.length,1);
 assert.match(f.messages.at(-1),/tentativa anterior/);
});

test('Mudança entre consulta e confirmação exige nova conferência. Bloqueia conta já quitada e perda de acesso',async()=>{
 const f=fixture();await f.run();
 f.data.finance_settlements.push(payment);
 await f.confirm();
 assert.match(f.review.innerHTML,/Quitada/);
 assert.doesNotMatch(f.review.innerHTML,/name="settle"/);
 await assert.rejects(f.confirm(),/saldo disponível/);
 f.ctx.admin=false;await assert.rejects(f.confirm('newExpense'),/Acesso negado/);
 assert.equal(f.uploads.length,0);assert.equal(f.calls.length,0);
});

test('Sem coincidências segue direto. Falha no upload reutiliza o caminho privado e exige confirmação de existência',async()=>{
 const f=fixture(ledger([]));
 f.sb.uploadError={message:'Sem resposta'};
 await assert.rejects(f.run(),/Sem resposta/);
 assert.equal(f.calls.length,0);
 f.sb.exists=true;
 await f.run();
 assert.equal(f.calls[0].name,'pontal_finance_paid_expense');
 assert.equal(f.uploads.length,1);assert.equal(f.uploads[0],f.calls[0].args.p_receipt_path);
 assert.match(f.uploads[0],/^comprovantes\/id\d+_comprovante\.pdf$/);
});

test('A verificação percorre todas as páginas, falha sem gravar e não aceita troca de usuário entre telas',async()=>{
 const old=Array.from({length:500},(_,i)=>({...entry,id:'r'+i,direction:'receivable'}));
 const f=fixture(ledger([...old,entry]));
 await f.run();assert.match(f.review.expenseSummary,/Dar baixa/);
 f.ctx.remoteUser.id='outro';
 await assert.rejects(f.confirm('newExpense'),/Sessão alterada/);
 f.ctx.remoteUser.id='admin';f.sb.from=()=>({select(){return this},order(){return this},range:async()=>({error:true})});
 await assert.rejects(f.confirm('newExpense'),/conferir as contas/);
 assert.equal(f.uploads.length,0);assert.equal(f.calls.length,0);
});

test('Correções após resposta perdida não são descartadas e a validação do comprovante continua ativa',async()=>{
 const f=fixture(ledger([]));
 const file=f.form.elements.receipt.files[0];file.type='text/html';
 await assert.rejects(f.run(),/JPG/);
 assert.equal(f.uploads.length,0);file.type='application/pdf';file.size=6*1024*1024;
 await assert.rejects(f.run(),/5 MB/);
 file.size=100;f.sb.error={message:'Resposta perdida'};
 await assert.rejects(f.run(),/Resposta perdida/);
 f.data.finance_settlements.push({...payment,id:f.form.dataset.entryId});
 f.form.elements.amount.value=f.ctx.getForm().amount='150';
 await assert.rejects(f.run(),/pagamento anterior/);
 assert.equal(f.uploads.length,1);assert.equal(f.calls.length,1);
});

test('Reconfere o Caixa quando outra pessoa faz a baixa durante o envio do comprovante',async()=>{
 const f=fixture();await f.run();
 f.sb.storage.from=()=>({upload:async path=>{
  f.uploads.push(path);f.data.finance_settlements.push(payment);return {error:null};
 }});
 await f.confirm();
 assert.match(f.review.innerHTML,/Quitada/);
 assert.doesNotMatch(f.review.innerHTML,/name="settle"/);
 assert.equal(f.calls.length,0);assert.equal(f.uploads.length,1);
 await assert.rejects(f.confirm(),/saldo disponível/);
 assert.equal(f.calls.length,0);
});
