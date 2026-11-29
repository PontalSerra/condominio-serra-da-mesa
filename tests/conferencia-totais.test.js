import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {calculate,cents} from '../finance.js';
import {monthlyReport} from '../transparencia.js';
import {adminReport,adminReportHtml,reportCSV,reportWorkbook} from '../relatorios.js';

function fixture() {
 const p={id:'2026-11',status:'draft',energy_rate:1,general_prev:0,general_curr:180,general_invoice:180,pump_prev:0,pump_curr:30,pump_invoice:0,pump_inside_general:true,caretaker:900,caretaker_salary_in_fee:true,caretaker_energy_prev:0,caretaker_energy_curr:10,caretaker_water_prev:0,caretaker_water_curr:1,water_divisor:1,water_unit_confirmed:true,solar_per_lot:0,extra_amount:0,lighting:0,provision:0};
 return {owners:[{id:'a',name:'A'},{id:'b',name:'B'}],lots:[{id:'1',number:'1',owner_id:'a',built:true},{id:'2',number:'2',owner_id:'b',built:true}],periods:[p],meter_readings:[{period_id:p.id,owner_id:'a',energy_prev:0,energy_curr:60,water_prev:0,water_curr:2},{period_id:p.id,owner_id:'b',energy_prev:0,energy_curr:40,water_prev:0,water_curr:3}],allocation_rules:[],invoices:[],payments:[],expenses:[]};
}
const report=(data,kind)=>adminReport(data,kind,'2026-11','2026-11-29');
const sum=(rows,col)=>rows.reduce((n,r)=>n+cents(r[col]),0);

test('água inclui caseiro no denominador e demonstra repasse sem duplicar bomba',()=>{
 const d=fixture(),before=JSON.stringify(d),r=report(d,'watercheck');
 const first=r.sections[0],second=r.sections[1];
 assert.deepEqual(first.rows.map(row=>row[6]),[10,15,5]);
 assert.equal(first.totalRow[6],30);
 assert.deepEqual(second.rows.map(row=>row[3]),[2.5,2.5]);
 assert.deepEqual(second.rows.map(row=>row[4]),[5,5]);
 assert.deepEqual(second.rows.map(row=>row[6]),[7.5,7.5]);
 assert.equal(second.totalRow[3],5);assert.equal(second.totalRow[5],0);
 assert.deepEqual(r.totalRow.slice(1,4),[30,30,0]);
 assert.equal(JSON.stringify(d),before);
});
test('mesma escala de leituras mantém proporção, inclusive com divisor comum',()=>{
 const a=fixture(),b=fixture();b.periods[0].water_divisor=1000;
 const x=report(a,'watercheck').sections[0],y=report(b,'watercheck').sections[0];
 assert.deepEqual(x.rows.map(r=>r[6]),y.rows.map(r=>r[6]));
 assert.deepEqual(x.rows.map(r=>r[5]),y.rows.map(r=>r[5]));
});
test('consolidado não soma o custo da bomba ou água do caseiro duas vezes',()=>{
 const r=report(fixture(),'reconciliation');
 assert.equal(r.totalRow[1],505);assert.equal(r.totalRow[2],505);assert.equal(r.totalRow[3],0);
 assert.equal(sum(r.rows,2),50500);
 assert.equal(r.rows.find(r=>r[0].includes('Água dos ranchos'))[2],25);
 assert.equal(r.rows.find(r=>r[0].includes('repasse conjunto'))[2],15);
});
test('energia mostra medidores, residual, parcelas e total da conta geral',()=>{
 const r=report(fixture(),'energycheck');
 assert.deepEqual(r.totalRow.slice(1,4),[180,180,0]);
 assert.equal(r.sections[0].totalRow[4],100);
 assert.equal(r.sections[0].totalRow[5],100);
 assert.deepEqual(r.sections[1].rows.at(-1),['RESIDUAL ATRIBUÍDO À ILUMINAÇÃO',40,40]);
 assert.equal(r.sections[2].totalRow[3],40);
});
test('leitura ausente e cálculo pendente não são apresentados como fechamento validado',()=>{
 const d=fixture();d.meter_readings[0].water_curr=null;
 const r=report(d,'watercheck');
 assert.ok(r.notes.some(n=>n.includes('PENDÊNCIAS')));
 assert.equal(r.sections[0].rows[0][4],null);
 assert.equal(r.sections[0].rows[0][5],null);
 assert.match(r.notes[1],/não confirma a correção/);
});
test('fechamento preserva memória e denuncia alteração em rubrica emitida',()=>{
 const d=fixture(),p=d.periods[0],c=calculate(d,p);
 p.status='closed';p.financial_snapshot={transparency:monthlyReport(p,c)};
 d.invoices=c.result.map(r=>({owner_id:r.owner.id,period_id:p.id,current_amount:r.total,items:structuredClone(r.items),snapshot:{owner_name:r.owner.name,lot_numbers:r.lots.map(l=>l.number),readings:structuredClone(r.row),allocation_rules:Object.fromEntries(Object.entries(c.allocationGroups).map(([key,g])=>[key,{weight:g.weights[r.owner.id]}]))}}));
 d.meter_readings[0].energy_curr=99999;d.owners[0].name='ALTERADO';
 let r=report(d,'energycheck');assert.equal(r.sections[0].rows[0][0],'A');assert.equal(r.sections[0].rows[0][4],60);assert.equal(r.totalRow[3],0);
 d.invoices[0].items.find(i=>i.code==='water').amount+=1;
 r=report(d,'watercheck');assert.equal(r.totalRow[3],1);assert.match(r.totalRow[4],/DIVERGÊNCIA/);
});
test('fatura antiga sem cotas não inventa decomposição por participante',()=>{
 const d=fixture(),p=d.periods[0],c=calculate(d,p);
 p.status='closed';p.financial_snapshot={transparency:monthlyReport(p,c)};
 d.invoices=c.result.map(r=>({owner_id:r.owner.id,period_id:p.id,current_amount:r.total,items:r.items,snapshot:{}}));
 const r=report(d,'caretakercheck'),split=r.sections[1];
 assert.equal(split.rows[0][3],null);assert.equal(split.totalRow[3],null);
 assert.ok(split.notes.some(n=>n.includes('não pode ser confirmada')));
 assert.equal(split.rows[0][5],null);
});
test('centavos da memória mantêm o total conjunto e ficam explícitos',()=>{
 for(let amount=1;amount<70;amount++) {
  const d=fixture();d.periods[0].pump_invoice=amount/100;
  const r=report(d,'watercheck'),split=r.sections[1];
  for(const row of split.rows)assert.equal(cents(row[3])+cents(row[4])+cents(row[5]),cents(row[6]));
  assert.equal(split.totalRow[5],0);
 }
});
test('PDF/HTML, CSV e Excel incluem todas as tabelas e totais',()=>{
 const r=report(fixture(),'watercheck');
 const html=adminReportHtml(r,{h:v=>String(v??''),brl:v=>String(v)});
 assert.equal((html.match(/data-action="reportxlsx"/g)||[]).length,1);
 for(const s of r.sections){assert.ok(html.includes(s.title));assert.ok(reportCSV(r).includes(s.title));}
 const book=reportWorkbook(r,XLSX);assert.equal(book.SheetNames.length,4);
 const bytes=XLSX.write(book,{bookType:'xlsx',type:'buffer'}),loaded=XLSX.read(bytes,{type:'buffer'});
 const values=XLSX.utils.sheet_to_json(loaded.Sheets['Conferencia 1'],{header:1});
 assert.equal(values.at(-1)[6],30);
});
