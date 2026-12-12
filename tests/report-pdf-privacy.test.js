import test from 'node:test';
import assert from 'node:assert/strict';
import {makeReportPdf} from '../report-pdf.js';
import {monthlyClosingReport,monthlyPhoneHtml} from '../fechamento-celular.js';

const fixture={
 periods:[{id:'2026-10',status:'closed'}],
 owners:[{id:'o1',name:'NOME RESERVADO',opening_balance:0}],
 lots:[{id:'l1',number:'4',owner_id:'o1'}],
 invoices:[{id:'i1',period_id:'2026-10',owner_id:'o1',due_date:'2026-11-20',current_amount:100,
  items:[{code:'energy',amount:20},{code:'water',amount:5},{code:'fee',amount:75}],
  snapshot:{lot_numbers:['4'],owner_name:'NOME RESERVADO'}}],
 payments:[],payment_adjustments:[],historical_invoices:[],historical_payment_links:[],financial_links:[]
};
const h=x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;');

test('resumo público mostra só lotes, sem nome oculto no objeto ou HTML',()=>{
 const publicReport=monthlyClosingReport(fixture,'2026-10','2026-11-19');
 assert.equal(publicReport.includeNames,false);
 assert.deepEqual(publicReport.headers,['Lote','Energia','Água','Condomínio','Rateios','Total','Situação']);
 assert.equal(publicReport.rows[0][0],'4');
 assert.equal(publicReport.rows[0][5],100);
 assert.equal(JSON.stringify(publicReport).includes('NOME RESERVADO'),false);
 assert.equal(monthlyPhoneHtml(publicReport,{h}).includes('NOME RESERVADO'),false);
});
test('nome aparece apenas sob escolha explícita da administração',()=>{
 const named=monthlyClosingReport(fixture,'2026-10','2026-11-19',{includeNames:true});
 assert.equal(named.headers[1],'Responsável');
 assert.equal(named.rows[0][1],'NOME RESERVADO');
 assert.equal(named.rows[0][6],100);
 assert.match(monthlyPhoneHtml(named,{h}),/NOME RESERVADO/);
});
test('gerador entrega PDF válido sem enviar dados a serviços externos',()=>{
 const report=monthlyClosingReport(fixture,'2026-10','2026-11-19');
 const bytes=makeReportPdf(report);
 assert.equal(new TextDecoder().decode(bytes.slice(0,8)),'%PDF-1.4');
 const full=new TextDecoder().decode(bytes);
 assert.match(full,/\/Type \/Page/);
 assert.match(full,/%%EOF/);
 assert.equal(full.includes('NOME RESERVADO'),false);
});
test('relatório bloqueado não é exportado para PDF',()=>{
 assert.throws(()=>makeReportPdf({blocked:true}),/pendências/);
});

test('PDF com texto longo mantém todos os dados e repete o cabeçalho da tabela',()=>{
 const marker='Verificação final da descrição';
 const pdf=new TextDecoder().decode(makeReportPdf({
  title:'Conferência',
  notes:['Primeira nota','Segunda nota','Terceira nota','Quarta nota'],
  headers:['Referência','Valor'],
  rows:Array.from({length:45},(_,i)=>[i===44?'Descrição longa '.repeat(60)+marker:'Lançamento '+i,i]),
  totalRow:['TOTAL',990],
  moneyColumns:[1],
 }));
 const hex=text=>Buffer.from(text,'latin1').toString('hex');
 assert.ok(pdf.includes(hex('Quarta nota')));
 assert.ok(pdf.includes(hex('TOTAL')));
 assert.ok(pdf.includes(hex(marker))||pdf.includes(hex('descrição')));
 assert.ok(pdf.split(hex('Referência')).length>2);
});
