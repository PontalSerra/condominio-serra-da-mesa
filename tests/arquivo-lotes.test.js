import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveRow,archivePanel,openOriginal,mountArchive,recordsFor,archiveOptions,lotOptions,archiveList,archiveSummary} from '../arquivo-lotes.js';
import {ownerLedger} from '../saldos.js';
import {competenceHtml} from "../cobrancas-individuais.js";
const ui={competenceHtml,h:String,labelMonth:String,fmtDate:String,brl:n=>'R$ '+n};
const row={lots:['90','91'],month:4,amount:2000,total:2500,paid:null,status:'Sem confirmação',detail:'',statement_no:1,strip:'abc',heading:'abc',source_no:1,source_day:'2025-04-30'};
test('Consulta do lote preserva a linha conjunta e não gera pagamento, fatura ativa ou Pix',()=>{
 const html=archivePanel()+archiveRow(row,ui);
 assert.match(html,/sem efeito financeiro/);assert.match(html,/Lotes 90\/91/);
 assert.match(html,/Sem confirmação/);assert.match(html,/R\$ 20/);assert.match(html,/R\$ 25/);
 assert.doesNotMatch(html,/data-original|data-action|<form|checkbox|Gerar Pix/);
 assert.match(archiveRow(row,{...ui,admin:true}),/Abrir extrato integral/);
 assert.match(archiveRow({...row,receipt_no:9,statement_no:null},ui),/Abrir comprovante integral/);
});
test('O arquivo externo ao razão não altera débitos, créditos ou baixas',()=>{
 const data={owners:[{id:'a',opening_balance:15}],invoices:[],payments:[]};
 assert.deepEqual(ownerLedger(data,'a','2027-01-01'),ownerLedger({...data,lot_archive_2025:[row]},'a','2027-01-01'));
});
test('Extrato restrito não fornece arquivo e troca de perfil interrompe abertura',async()=>{
 assert.equal(await openOriginal({rpc:async()=>({data:{excerpt:true}})},{},ui,()=>true),false);
 assert.equal(await openOriginal({rpc:async()=>({data:{}})},{},ui,()=>false),true);
 await assert.rejects(openOriginal({rpc:async()=>({data:{mime:'image/jpeg',file:'YWJj',sha:'x'}})},{},ui,()=>true),/verificação/);
});
test('Uma opção e uma fatura por competência para o grupo, com ordenação numérica',()=>{
 const opts=lotOptions([['91','90'],['90','91'],['8-A'],['8-B']],String);
 assert.equal((opts.match(/<option/g)||[]).length,3);
 assert.match(opts,/Lotes 90\/91/);
 assert.doesNotMatch(opts,/value="9[01]"/);
 assert.equal((archiveOptions(ui).match(/<option/g)||[]).length,13);
 const data=[row,{...row,lots:['92']},{...row,month:12}];
 const invoices=recordsFor(data,['90','91']);
 assert.deepEqual(invoices.map(r=>r.month),[12,4]);
 assert.deepEqual(recordsFor(data,['90','91'],'2025-04'),[row]);
 assert.deepEqual(recordsFor(data,['92']).map(r=>r.lots),[['92']]);
 assert.throws(()=>recordsFor([row,{...row,lots:['91','90']}],['91']),/Duplicidade/);
 const cards=archiveList(invoices,ui);
 assert.equal((cards.match(/Abrir fatura/g)||[]).length,2);
 assert.match(cards,/history-invoice/);
 assert.doesNotMatch(cards,/data-action|checkbox|92|atraso|Vence em/);
 assert.match(archiveList([row],{...ui,table:true}),/<table>/);
});
test('Data, pagamento conjunto e crédito não se tornam instruções de pagamento',()=>{
 const sample={...row,total:1700,paid:2000,paid_on:'2025-06-03',receipt_no:2,detail:'Pagamento conjunto'};
 const summary=archiveSummary(sample,ui);
 assert.deepEqual(summary.rows.slice(1,3),[['Crédito anterior','R$ 3'],['Total na planilha','R$ 17']]);
 assert.match(archiveRow(sample,ui),/Pix conjunto/);
 assert.match(archiveRow(sample,ui),/2025-06-03/);
 assert.doesNotMatch(archiveRow(sample,ui),/Abrir extrato|paydebt|Copia e Cola/);
});
test('A listagem carrega só metadados, filtra o grupo e descarta respostas de uma tela anterior',async()=>{
 let finish,seen,cols;
 const q={select:v=>{cols=v;return q},overlaps:(k,v)=>{seen=v;return q},order:()=>new Promise(resolve=>{finish=resolve})};
 const sb={from:t=>{assert.equal(t,'lot_archive_2025');return q}};
 const box={},host={isConnected:true,querySelector:k=>k==='[data-records]'?box:null};
 const opts={...ui,lots:['90','91'],valid:()=>true};
 const pending=mountArchive(host,sb,opts);
 assert.deepEqual(seen,opts.lots);assert.doesNotMatch(cols,/strip|heading/);
 host.isConnected=false;finish({data:[row]});await pending;
 assert.equal(box.innerHTML,undefined);
 host.isConnected=true;
 const next=mountArchive(host,sb,opts);
 finish({data:[row,{...row,lots:['92']}]});await next;
 assert.match(box.innerHTML,/Lotes 90\/91/);
 assert.doesNotMatch(box.innerHTML,/Lote 92/);
 assert.equal(box.innerHTML.split('Abrir fatura').length,2);
});
