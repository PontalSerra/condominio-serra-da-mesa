import {archiveOptions,lotOptions} from '../arquivo-lotes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {solarRows,drawSolar} from '../solar-celular.js';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('Cotas por lote, crédito separado, sem nomes e em uma tela',()=>{
 const rows=solarRows(Array.from({length:31},(_,i)=>({lots:[String(i+1)],name:'Privado',due:'10.10',paid:[11,4,10.1][i]||0})));
 const texts=[],ctx={canvas:{},fillRect(){},fillText(t){texts.push(t)}};
 assert.deepEqual(drawSolar(ctx,rows,'Hoje'),{paid:2510,due:31310,credit:90,pending:28890,settled:2,partial:1});
 assert.deepEqual(ctx.canvas,{width:1080,height:1920});
 assert.ok(!texts.join('').includes('Privado'));
 assert.ok(texts.includes('Crédito 0,90'));
 assert.ok(texts.includes('31'));
});
test('Dados incompletos não viram pagamentos zerados',()=>{
 for(const v of [null,[],[{lots:['1'],due:null,paid:0}],[{lots:['Nome'],due:1,paid:0}]])assert.throws(()=>solarRows(v));
});
test('Central aberta com os 18 relatórios e seletores',()=>{
 const fn=app.slice(app.indexOf('function solarPhoneButton()'),app.indexOf('function settingsView()',app.indexOf('function reportsView()')));
 const ui={DEMO:false,todayISO:()=>'2026-12-26',archiveOptions,lotOptions,labelMonth:String,adminAllowed:()=>true,collectorScreen:false,reportIncludeNames:false,receiptMonthControl:()=>'',REPORTS:{},h:String,orderedOwners:()=>[],periodId:'1',archivePeriodId:null,invoiceExportMonths:()=>[],invoiceDefaultMonth:()=>'',invoiceExportRows:()=>'',store:{payments:[]},readinessView:()=>'preparacao-operacional'};
 const html=new Function(...Object.keys(ui),fn+';return reportsView()')(...Object.values(ui));
 assert.equal(new Set([...html.matchAll(/data-action="adminreport" data-id="([^"]+)"/g)].map(m=>m[1])).size,18);
 for(const key of ['report-owner','report-identification','monthlyreport','solar-phone','finance-report','invoice-export-month','invoice-export-group','2025-12'])assert.ok(html.includes(key));
 assert.ok(!html.includes('<details'));
 ui.archivePeriodId='2025-08';
 const archived=new Function(...Object.keys(ui),fn+';return reportsView()')(...Object.values(ui));
 assert.match(html,/preparacao-operacional/);
 assert.doesNotMatch(archived,/data-action="monthlyreport"|preparacao-operacional/);
});
test('Consulta atual, sem exibição após troca de perfil ou falha de rede',async()=>{
 const fn=app.slice(app.indexOf('async function openSolarPhone()'),app.indexOf('function reportsView()'));
 let calls=0,shown=0;
 const ui={adminAllowed:()=>true,collectorScreen:false,remoteUser:{id:'a'},active:'relatorios',DEMO:false,sb:{rpc:async()=>{calls++;return {data:[]}}},solarPicture:async()=>({}),showModal:()=>shown++,$:()=>null,mountSolarPicture:()=>{}};
 const run=()=>new Function(...Object.keys(ui),fn+';return openSolarPhone()')(...Object.values(ui));
 await run();await run();assert.equal(calls,2);assert.equal(shown,2);
 ui.sb.rpc=async()=>({error:true});await assert.rejects(run);
 ui.sb.rpc=async()=>{ui.remoteUser.id='b';return {data:[]}};await run();
 ui.collectorScreen=true;await assert.rejects(run);
 assert.equal(shown,2);
});
