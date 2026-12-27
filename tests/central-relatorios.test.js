import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const src=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const view=src.slice(src.indexOf('function reportsView()'),src.indexOf('function settingsView()'));
function render(topic,extra={}){
 const ui={h:value=>String(value).replaceAll('<','&lt;'),DEMO:false,periodId:'2026-11',archivePeriodId:null,
  orderedOwners:()=>[{id:'fake',name:'Pessoa <Teste>'}],ownLots:()=>[],labelMonth:String,REPORTS:{},
  invoiceDefaultMonth:()=>'2026-10',invoiceExportMonths:()=>['2026-10'],invoiceExportRows:m=>'faturas-'+m,
  archiveOptions:()=>'',lotOptions:()=>'',reportIncludeNames:false,receiptButtons:()=>'',receiptMonthControl:()=>'<input id="receipt-month">',
  solarPhoneButton:()=>'imagem solar',debtImageButton:()=>'imagem de atrasos',readinessView:()=>'preparação',
  document:{querySelector:()=>topic?{value:topic}:null},...extra};
 return vm.runInNewContext(view+'\nreportsView()',ui);
}
test('Central inicia com todos os assuntos, títulos acessíveis e o resumo por lote sem nomes',()=>{
 const html=render();
 assert.match(html,/name="report-topic" value="all" checked/);
 assert.match(html,/option value="lot" selected/);
 assert.match(html,/apenas na conferência administrativa/);
 assert.match(html,/Pessoa &lt;Teste>/);
 for(const match of html.matchAll(/aria-labelledby="([^"]+)"/g))assert.ok(html.includes('id="'+match[1]+'"'));
 for(const id of ['report-owner','report-identification','invoice-export-month','invoice-export-group']){
  assert.ok(html.includes('for="'+id+'"'));assert.equal(html.split('id="'+id+'"').length,2);
 }
 assert.equal((html.match(/data-action="adminreport"/g)||[]).length,18);
});
test('Central preserva o assunto na troca de mês e distingue fatura de recebimento',()=>{
 for(const topic of ['cash','debts','closing','solar','files']){
  const html=render(topic);
  assert.ok(html.includes('value="'+topic+'" checked'));
  assert.ok(html.includes('data-topic="'+topic+'"'));
  assert.equal((html.match(/name="report-topic" value="[^"]+" checked/g)||[]).length,1);
 }
 const html=render('files');
 assert.match(html,/2026-11/);assert.match(html,/faturas-2026-10/);
 assert.match(html,/id="receipt-month"[\s\S]*data-id="receipts"[\s\S]*id="invoice-receipts"/);
 assert.match(html,/Não há recibos disponíveis neste mês/);
 const archive=render('closing',{archivePeriodId:'2025-08',reportIncludeNames:true});
 assert.match(archive,/Histórico.*2025-08/);assert.match(archive,/option value="name" selected/);
 assert.doesNotMatch(archive,/monthlyreport|preparação/);
});
