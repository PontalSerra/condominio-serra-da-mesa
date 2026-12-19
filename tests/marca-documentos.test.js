import test from 'node:test';
import assert from 'node:assert/strict';
import XLSX from 'xlsx';
import {makeInvoiceBundle,makeInvoicePdf} from '../invoice-export.js';
import {makeReportPdf} from '../report-pdf.js';
import {reportWorkbook} from '../relatorios.js';
import {writePontalWorkbook} from '../marca-planilhas.js';
import {archiveRow} from '../arquivo-lotes.js';
import {competenceHtml} from '../cobrancas-individuais.js';

function check(bytes,gray=false){
 const pdf=Buffer.from(bytes).toString('latin1');
 const pages=pdf.match(/\/Type \/Page\b/g).length;
 assert.equal(pdf.match(/\/Tucunare Do/g).length,pages);
 assert.equal(pdf.match(/\/Tucunare \d+ 0 R/g).length,pages);
 assert.equal(pdf.match(/\/Subtype \/Image/g).length,1);
 assert.ok(pdf.includes('/ColorSpace /'+(gray?'DeviceGray':'DeviceRGB')));
 return pages;
}
test('Faturas avulsas, reemissões e pacotes usam uma imagem incorporada por arquivo',()=>{
 const data={period:'Abril de 2026',lots:'Lotes 90/91'};
 assert.equal(check(makeInvoicePdf(data)),1);
 assert.equal(check(makeInvoiceBundle([{data},{data}])),2);
});
test('Tucunaré em cada página do relatório, na via de recibo e em cinza no histórico',()=>{
 assert.ok(check(makeReportPdf({title:'Relatório',headers:['Lote'],rows:Array.from({length:170},(_,i)=>[String(i)])}))>1);
 assert.equal(check(makeReportPdf({title:'Recibo',portrait:true,blocks:[{text:'Recibo de teste'}]})),1);
 assert.equal(check(makeReportPdf({period:'Abril de 2025',title:'Histórico',portrait:true,paper2025:true,grayscale:true}),true),1);
 const row=archiveRow({lots:['90'],month:4,period_amount:100},{h:String,brl:String,labelMonth:String,fmtDate:String,competenceHtml});
 assert.match(row,/pontal-document-mark/);
});
test('Excel mantém células e filtros e associa a logomarca a cada aba',()=>{
 const report={title:'Relatório',period:'Exemplo',notes:[],headers:['Lote','Valor'],rows:[['90',12.34]]};
 const book=reportWorkbook({...report,sections:[report]},XLSX);
 const bytes=writePontalWorkbook(book,XLSX);
 const zip=XLSX.CFB.read(bytes,{type:'array'});
 assert.ok(XLSX.CFB.find(zip,'/xl/media/tucunare.jpg').size>1000);
 const copy=XLSX.read(bytes,{type:'array'});
 assert.deepEqual(copy.SheetNames,book.SheetNames);
 copy.SheetNames.forEach((name,i)=>{
  assert.ok(XLSX.CFB.find(zip,'/xl/drawings/drawing'+(i+1)+'.xml'));
  assert.equal(copy.Sheets[name].B5.v,12.34);
  assert.equal(copy.Sheets[name]['!autofilter'].ref,'A4:B5');
 });
});

test('A instalação usa o ícone claro e o histórico mantém a versão inicial',async()=>{
 const {readFile}=await import('node:fs/promises');
 const local=path=>readFile(new URL('../'+path,import.meta.url));
 const manifest=JSON.parse(await local('manifest.webmanifest'));
 assert.ok(manifest.icons.every(item=>item.src.includes('-v0399.')));
 assert.match(String(await local('index.html')),/apple-touch-icon-v0399.png/);
 const app=String(await local('app.js'));
 assert.match(app,/Histórico do ícone/);
 for(const suffix of ['v0314','v0399'])assert.ok(app.includes('icon-192-'+suffix+'.png'));
 assert.notDeepEqual(await local('assets/icon-192-v0314.png'),await local('assets/icon-192-v0399.png'));
 for(const name of ['Manual_Pontal_da_Serra.pdf','Marcas_Pontal_da_Serra.zip']){
  const file='assets/identidade/'+name;
  assert.ok(app.includes(file));
  assert.ok((await local(file)).length>1000);
 }
});
test('O documento usa a marca horizontal e a carteirinha usa o selo',async()=>{
 const {memberCardHtml}=await import('../carteirinha.js');
 assert.match(memberCardHtml({lots:[]},{h:String}),/identidade\/selo.svg/);
 const html=archiveRow({lots:['90'],month:4,period_amount:100},{h:String,brl:String,labelMonth:String,fmtDate:String,competenceHtml});
 assert.match(html,/identidade\/principal.svg/);
 assert.match(Buffer.from(makeInvoicePdf({})).toString(),/\/Width 848 \/Height 204/);
});
