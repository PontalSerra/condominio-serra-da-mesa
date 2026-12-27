import test from 'node:test';
import assert from 'node:assert/strict';
import * as xlsx from 'xlsx';
import {readMonthlyBook,planReadings,readingsPreview,importState,commitReadings} from '../importacao-leituras.js';

const period='2026-11';
const state=()=>({
 periods:[{id:period,status:'draft'}],
 owners:[{id:'o',name:'Ana',active:true}],
 lots:[{id:'a',number:'9-A',owner_id:'o'},{id:'b',number:'9-B',owner_id:'o'}],
 financial_links:[],allocation_rules:[],
 meter_readings:[{id:'m',period_id:period,owner_id:'o',energy_prev:10,energy_curr:20,water_prev:0,water_curr:null}]
});
const monthRow=['Ana','9A / 9B'];
const baseRow=(energyPrev=null,energyCurr=null,waterPrev=null,waterCurr=null,name='Ana',lot='9-B/9-A')=>
 [name,lot,energyPrev,energyCurr,...Array(8).fill(null),waterPrev,waterCurr];
const input=(base=[baseRow(null,21)],monthly=[monthRow])=>({
 period,sheet:'PLANILHA NOV',base:[[],[],[],...base],monthly:[[],[],...monthly]
});
function preview(rows=input(),data=state()){
 let id=0;
 return planReadings(rows,data,'teste.xlsx',()=>String(++id));
}
function book(name='PLANILHA NOV',header='Competência 11/2026'){
 const {base,monthly}=input();
 monthly[0]=[header];
 return {Sheets:{[name]:xlsx.utils.aoa_to_sheet(monthly),'PLANILHA BASE':xlsx.utils.aoa_to_sheet(base)}};
}
const noWrites=plan=>{
 for(const key of ['insert','updates','owners','lots','rules'])assert.deepEqual(plan[key],[]);
};
test('reconhece o modelo mensal, conserva nº de linha da base e rejeita outra competência',()=>{
 const rows=readMonthlyBook(book('PLANILHA NOVEMBRO 2026'),xlsx,period);
 const item=preview(rows).items[0];
 assert.equal(item.no,3);assert.equal(item.baseNo,4);assert.equal(item.status,'replace');
 for(const source of [book('PLANILHA DEZ'),book('PLANILHA NOV 2025'),book('PLANILHA NOV','Competência 2026-12'),book('PLANILHA NOV','Competência OUTUBRO'),book('PLANILHA NOV','Referência novembro de 2025')])
  assert.throws(()=>readMonthlyBook(source,xlsx,period),/11\/2026/);
 const data=state();data.periods[0].status='closed';
 assert.throws(()=>preview(rows,data),/rascunho/);
});
test('seleciona a aba correspondente entre vários meses e exige conferência da base para o mesmo mês e ano',()=>{
 const source=book();
 source.Sheets['PLANILHA OUT']=book('PLANILHA OUT','Outubro 2026').Sheets['PLANILHA OUT'];
 const plan=preview(readMonthlyBook(source,xlsx,period));
 assert.equal(plan.sheet,'PLANILHA NOV');
 assert.match(readingsPreview(plan,String),/PLANILHA NOV e PLANILHA BASE correspondem a 11\/2026/);
 source.Sheets['PLANILHA BASE'].A1={t:'s',v:'PLANILHA BASE OUTUBRO 2026'};
 source.Sheets['PLANILHA BASE']['!ref']='A1:N4';
 assert.throws(()=>readMonthlyBook(source,xlsx,period),/PLANILHA BASE diverge/);
 delete source.Sheets['PLANILHA BASE'].A1;
 source.Sheets['PLANILHA NOV 2026']=source.Sheets['PLANILHA NOV'];
 assert.throws(()=>readMonthlyBook(source,xlsx,period),/única aba/);
});
test('prévia distingue substituição, inclusão, zero, vazio e repetição sem alterar os dados',()=>{
 const data=state(),rows=input([baseRow('  ','21,5',0,0)]),plan=preview(rows,data);
 assert.deepEqual(data,state());
 assert.deepEqual(plan.items[0].changes.map(c=>c.status),['skip','replace','skip','include']);
 assert.deepEqual(plan.updates[0].patch,{energy_curr:21.5,water_curr:0});
 const html=readingsPreview(plan,String);
 for(const part of ['Mensal 3 · Base 4','em branco, manter 10','substituir 20 → 21,5','11/2026','name="periodChecked" required','name="replaceChecked" required'])assert.ok(html.includes(part),part);
 Object.assign(data.meter_readings[0],plan.updates[0].patch);
 const again=preview(rows,data);noWrites(again);
 assert.equal(again.items[0].status,'skip');
 assert.doesNotMatch(readingsPreview(again,String),/type="submit"/);
});
test('importação parcial e vazios preservam as leituras de todos os medidores',()=>{
 const plan=preview(input([baseRow(null,null,null,1)]));
 assert.deepEqual(plan.updates[0].patch,{water_curr:1});
 assert.equal(plan.items[0].status,'include');
 assert.doesNotMatch(readingsPreview(plan,String),/replaceChecked/);
 noWrites(preview(input([baseRow()])));
 const data=state();data.meter_readings=[];
 noWrites(preview(input([baseRow()]),data));
 assert.equal(preview(input([baseRow(0,0)]),data).insert[0].energy_curr,0);
});
test('rejeita toda a linha se a leitura é inválida ou menor que a anterior salva, inclusive erro do Excel',()=>{
 for(const value of [-1,2,30.0001,1e12,'x',true]){
  const plan=preview(input([baseRow(null,value,0,10)]));
  noWrites(plan);assert.equal(plan.items[0].status,'reject');assert.ok(plan.items[0].reason);
 }
 const source=book();
 source.Sheets['PLANILHA BASE'].C4={t:'e',v:7};
 noWrites(preview(readMonthlyBook(source,xlsx,period)));
});
test('rejeita lotes, responsáveis e lançamentos ambíguos sem criar ou reatribuir cadastros',()=>{
 for(const rows of [
  input([baseRow(10,22,null,null,'Outro')]),
  input([baseRow(10,22,null,null,'Outro')],[['Outro','9A/9B']]),
  input([baseRow(10,22,null,null,'Ana','9A')],[['Ana','9A']]),
  input([baseRow(10,22),baseRow(10,23)]),
  input([baseRow(10,22),baseRow(10,23,null,null,'Ana','50')]),
  input([baseRow(10,22)],[monthRow,['Outro','9A']]),
  input([baseRow(10,22)],[monthRow,['Ana','10']]),
  input([])
 ]){
  const plan=preview(rows);noWrites(plan);assert.equal(plan.items[0].status,'reject');
 }
 for(const change of [
  data=>data.owners.push({id:'outro',name:' ANA '}),
  data=>data.owners[0].active=false,
  data=>data.financial_links.push({lot_id:'a',owner_id:'outro'}),
  data=>data.meter_readings.push({...data.meter_readings[0],id:'outro'})
 ]){
  const data=state();change(data);noWrites(preview(input(),data));
 }
});
test('novos cadastros mantêm regra da planilha e débito inicial, regras vigentes são preservadas',()=>{
 const rows=input([baseRow(0,5,null,null,'<Clara>','10'),baseRow(10,20)],
  [['<Clara>',10,null,null,1/3,0,null,75,null,5.501],[...monthRow,null,null,0,1,null,30,null,10]]);
 const data=state();
 data.allocation_rules.push({id:'r',owner_id:'o',start_period:'2026-01',end_period:null});
 const plan=preview(rows,data);
 assert.equal(plan.owners.length,1);assert.equal(plan.owners[0].opening_balance,5.5);
 assert.equal(plan.lots.length,1);assert.ok(plan.lots[0].built);
 assert.equal(plan.rules.length,1);assert.equal(plan.rules[0].fee_override,75);
 assert.equal(plan.rules[0].settings.caretaker.mode,'include');
 assert.equal(plan.rules[0].settings.provision.mode,'auto');
 assert.equal(plan.insert.length,1);assert.equal(plan.insert[0].period_id,period);
 assert.equal(plan.insert[0].owner_id,plan.owners[0].id);
 assert.doesNotMatch(readingsPreview(plan,s=>s.replaceAll('<','&lt;')),/<Clara>/);
});

// Cliente de teste sem rede. Distingue alterações condicionais de inclusões.
function client(data=state(),matched=true){
 const writes=[];
 return {data,writes,from(table){
  let update;
  const query={
   select(){return update?{data:matched?[{id:'m'}]:[]}:query;},
   eq(k,v){if(update)update.conditions[k]=v;return query;},
   is(k,v){update.conditions[k]=v;return query;},
   order(){return query;},
   range(a,b){return {data:structuredClone(data[table].slice(a,b+1))};},
   insert(rows){writes.push({table,rows});return {};},
   update(patch){update={table,patch,conditions:{}};writes.push(update);return query;}
  };
  return query;
 }};
}
test('grava somente campos alterados e exige que todos os valores anteriores coincidam',async()=>{
 const db=client(),original=await importState(db,period);
 await commitReadings(db,preview(),original,()=>{});
 assert.deepEqual(db.writes,[{table:'meter_readings',patch:{energy_curr:21},conditions:state().meter_readings[0]}]);
 await assert.rejects(commitReadings(client(state(),false),preview(),original,()=>{}),/confirmar uma leitura/);
});
test('interrompe sem gravar se a competência, o usuário, o cadastro ou a leitura mudou durante a conferência',async()=>{
 for(const change of [
  d=>d.periods[0].status='closed',
  d=>d.lots[0].owner_id='outro',
  d=>d.owners[0].name='Outra',
  d=>d.meter_readings[0].energy_curr=34
 ]){
  const db=client(),original=await importState(db,period);
  change(db.data);
  await assert.rejects(commitReadings(db,preview(),original,()=>{}),/nova prévia/);
  assert.deepEqual(db.writes,[]);
 }
 const db=client();
 await assert.rejects(commitReadings(db,preview(),state(),()=>{throw Error('perfil alterado');}),/perfil/);
 assert.deepEqual(db.writes,[]);
});
