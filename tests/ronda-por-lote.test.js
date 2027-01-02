import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldPicker,sortTargets,collectorHome,mountRondaAdmin,missingSpeech} from '../ronda.js';
const pending=(number,kind)=>({meter_id:'slot-'+number+kind,lot_number:number,kind,label:number+' '+kind,pending_slot:true});
const items=[pending('18-B','energy'),pending('1','energy'),pending('18-A','water'),pending('1','water'),
 {kind:'general',meter_id:'geral',label:'Relógio geral'},
 {kind:'caretaker_energy',meter_id:'e',label:'Energia da casa do caseiro'},
 {kind:'caretaker_water',meter_id:'a',label:'Água da casa do caseiro'}];
test('201 · a casa do caseiro vem antes do primeiro lote e cada local aponta para os próprios medidores',()=>{
 const sorted=sortTargets(items);
 assert.deepEqual(sorted.map(t=>t.meter_id),['a','e','slot-1water','slot-1energy','slot-18-Awater','slot-18-Benergy','geral']);
 const html=fieldPicker(sorted,'');
 assert.match(html,/selected value="Casa do caseiro"/);
 assert.match(html,/data-id="a".*Fotografar água/s);
 assert.doesNotMatch(html,/data-ronda="absent"/);
 const lot=fieldPicker(sorted,'Lote 18-B');
 assert.match(lot,/selected value="Lote 18-B"/);
 assert.match(lot,/data-id="slot-18-Benergy".*Fotografar energia/s);
 assert.doesNotMatch(lot,/Fotografar água/);
 assert.match(lot,/Não há medidor de energia/);
 assert.doesNotMatch(fieldPicker([pending('<x>','water')],''),/<x>/);
});
test('204 · a bomba vem depois de toda a parada do lote 1, antes do lote 2, na tela e na voz',()=>{
 const pump={kind:'pump',meter_id:'bomba',label:'Relógio da bomba'};
 const route=[pending('10','water'),pending('2','energy'),...items,pump,pending('4/5','energy')];
 const sorted=sortTargets(route);
 assert.deepEqual(sorted.map(t=>t.meter_id),['a','e','slot-1water','slot-1energy','bomba','slot-2energy','slot-4/5energy','slot-10water','slot-18-Awater','slot-18-Benergy','geral']);
 assert.match(fieldPicker(sorted,''),/Casa do caseiro.*Lote 1<.*Relógio da bomba<.*Lote 2<.*Lotes 4\/5<.*Lote 10</s);
 assert.match(missingSpeech(route),/Água da casa do caseiro.*Lote 1\. Faltam água e energia\. Falta Relógio da bomba\. Lote 2\..*Lote 10\..*Relógio geral/);
 assert.equal(sortTargets([pending('2','water'),pump])[0],pump);
 assert.equal(sortTargets([pending('10','water'),pump])[0],pump);
 assert.deepEqual(sortTargets([pending('2','water'),pending('1','energy')]).map(t=>t.lot_number),['1','2']);
});
test('201 · coleta do caseiro permite escolher lote sem cadastro completo e preserva o limite de autorização',()=>{
 const d=globalThis.document;globalThis.document={documentElement:{dataset:{}}};
 try{
  const props={route:{period:'2026-12',field:true,targets:items},todo:sortTargets(items),selected:'Lote 1',online:false};
  assert.match(collectorHome({...props,ready:true}),/data-field-place[\s\S]*Fotografar água[\s\S]*Fotografar energia/);
  assert.doesNotMatch(collectorHome({...props,ready:false}),/data-field-place|Lote 1/);
 }finally{if(!d)delete globalThis.document;else globalThis.document=d;}
});
test('201 · gestão inicia ronda sem declarar os lotes vazios e sem aplicar leituras pendentes',async()=>{
 const feed={period:'2026-12',lots:[{id:'l',number:'4'}],meters:['general','pump','caretaker_water','caretaker_energy'].map(kind=>({kind,status:'active'})),targets:[]};
 const host={isConnected:true};
 const sb={rpc:async name=>{assert.equal(name,'pontal_ronda_feed');return {data:feed};}};
 await mountRondaAdmin(host,{sb,period:feed.period});
 assert.match(host.innerHTML,/Iniciar ronda por lote/);assert.doesNotMatch(host.innerHTML,/data-ronda="preview"/);
 feed.round={};await mountRondaAdmin(host,{sb,period:feed.period});
 assert.match(host.innerHTML,/Fazer leituras/);assert.doesNotMatch(host.innerHTML,/data-ronda="preview"/);
});
