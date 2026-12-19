import {makeReportPdf} from '../report-pdf.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveRow,archivePanel,openOriginal,mountArchive,recordsFor,archiveOptions,lotOptions,archiveList,archiveSummary} from '../arquivo-lotes.js';
import {ownerLedger} from '../saldos.js';
import {competenceHtml} from "../cobrancas-individuais.js";
const ui={competenceHtml,h:String,labelMonth:String,fmtDate:String,brl:n=>'R$ '+n};
const row={lots:['90','91'],month:4,amount:2000,total:2500,paid:null,status:'Sem confirmação',detail:'',statement_no:1,strip:'abc',heading:'abc',source_no:1,source_day:'2025-04-30'};
const note='Este documento destina-se exclusivamente à consulta e conferência dos valores apurados na época. Não constitui comprovante de pagamento, reconhecimento de dívida ou instrumento de cobrança.';
test('Todos os meses e estados produzem a mesma consulta neutra, sem linha ou nota da origem',()=>{
 for(let month=1;month<=12;month++){
  const base={...row,month,period_amount:2000};
  for(const status of ['Paga','Em aberto na planilha','Pagamento parcial','Sem confirmação','Com crédito','Em dia na planilha','Compensada por crédito']){
   const sample={...base,status,paid_on:'2025-06-03',receipt_no:2,paid:7654,detail:'Comprovante individual',total:8765432};
   const views=r=>[archiveList([r],ui),archiveList([r],{...ui,table:true}),archiveRow(r,ui),archiveRow(r,{...ui,admin:true}),JSON.stringify(archiveSummary(r,ui))];
   assert.deepEqual(views(base),views(sample));
   for(const html of views(sample)){
    assert.ok(html.includes(note));
    assert.match(html,/Lotes 90\/91/);
    assert.match(html,/R\$ 20/);
    assert.doesNotMatch(html,/invoice-open|invoice-paid|invoice-status|data-original|data-action|<form|checkbox|Pix|crédito anterior|débito anterior|2025-06-03|Comprovante individual|data:image\/webp/i);
   }
  }
 }
});
test('Originais continuam em seções separadas',()=>{
 assert.match(archivePanel(),/data-shared/);assert.match(archivePanel(),/hidden[^>]*><summary[^>]*>Extratos de 2025/);
 assert.doesNotMatch(archivePanel(false),/data-statements|data-shared/);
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
test('Maio usa só o valor de sua competência. Abril preserva o total da época',()=>{
 const may={...row,month:5,period_amount:1580};
 assert.equal(archiveSummary(may,ui).totalRow[1],'R$ 15.8');
 assert.match(archiveList([may],ui),/R\$ 15.8/);
 assert.doesNotMatch(archiveRow(may,ui),/R\$ 20|abril|R\$ 25/i);
 assert.throws(()=>archiveSummary({...may,period_amount:null},ui),/conferida/);
 assert.equal(archiveSummary({...row,period_amount:999},ui).totalRow[1],'R$ 20');
});
test('O PDF de 2025 usa tons de cinza inclusive nas células, sem alterar o relatório comum',()=>{
 const report=archiveSummary(row,ui,[{label:'Água',w:2,h:1,grayHex:'aabb'}]);
 const s=Buffer.from(makeReportPdf(report)).toString();
 assert.match(s,/\/CS \/G /);assert.doesNotMatch(s,/ (rg|RG) /);
 assert.match(s,/\/Count 1 /);
 assert.match(Buffer.from(makeReportPdf({title:'Normal'})).toString(),/ rg /);
 report.grayCells[0].grayHex='BAD!';
 assert.throws(()=>makeReportPdf(report),/inválida/);
});
test('A listagem carrega só metadados, filtra o grupo e descarta respostas de uma tela anterior',async()=>{
 let finish,seen,cols;
 const q={select:v=>{cols=v;return q},overlaps:(k,v)=>{seen=v;return q},order:()=>new Promise(resolve=>{finish=resolve})};
 const sb={from:t=>{assert.equal(t,'lot_archive_2025');return q}};
 const box={},host={isConnected:true,querySelector:k=>k==='[data-records]'?box:null};
 const opts={...ui,lots:['90','91'],valid:()=>true};
 const pending=mountArchive(host,sb,opts);
 assert.deepEqual(seen,opts.lots);assert.doesNotMatch(cols,/strip|heading|paid|detail|status|total|receipt_no|statement_no/);
 host.isConnected=false;finish({data:[row]});await pending;
 assert.equal(box.innerHTML,undefined);
 host.isConnected=true;
 const next=mountArchive(host,sb,opts);
 finish({data:[row,{...row,lots:['92']}]});await next;
 assert.match(box.innerHTML,/Lotes 90\/91/);
 assert.doesNotMatch(box.innerHTML,/Lote 92/);
 assert.equal(box.innerHTML.split('Abrir fatura').length,2);
});

test('157 · Faturas e Pix, histórico, tabela e PDF local com a textura exclusiva de 2025',()=>{
 for(let month=1;month<=12;month++){
  const sample={...row,month,period_amount:1870};
  for(const table of [true,false]){
   assert.match(archiveList([sample],{...ui,table}),/paper-2025/);
   assert.match(archiveRow(sample,{...ui,table}),/bill paper-2025/);
  }
  const count=month<=7?(month===5?8:9):6;
  const report=archiveSummary(sample,ui,Array.from({length:count},()=>({label:'Iluminação pública, luz e água do caseiro',w:2,h:1,grayHex:'ffff'})));
  const pdf=Buffer.from(makeReportPdf(report)).toString();
  assert.match(pdf,/\/Count 1 /);
  assert.match(pdf,/\/F \[\/AHx \/DCT\] ID\nffd8/);
  assert.equal((pdf.match(/\/CS \/G /g)||[]).length,count);
 }
 const regular=Buffer.from(makeReportPdf({title:'Relatório',portrait:true,grayscale:true})).toString();
 assert.doesNotMatch(regular,/\/DCT\b|PaperInk/);
 assert.match(regular,/\/Tucunare Do/);
});
