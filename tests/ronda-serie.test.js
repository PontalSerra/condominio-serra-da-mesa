import test from 'node:test';
import assert from 'node:assert/strict';
import {canEnterSerial,matchEnteredSerial,firstMeterChoices,individualMeter,joinMeterIds,validSerial,validateNewSerial,matchMeter} from '../ronda-serie.js';
import {collectorHome} from '../ronda.js';

const water={meter_id:'agua',kind:'water',lot_number:'9-A',code:'CA-1001',label:'Água'};
const energy={meter_id:'energia',kind:'energy',lot_number:'9-B',code:'CE-1002',label:'Energia'};
const general={meter_id:'geral',kind:'general',code:'COMUM-10',label:'Geral'};
const ids=[{meter_id:'agua',serial_number:''},{meter_id:'energia',serial_number:'EN-2045'}];
const route=joinMeterIds([water,energy,general],ids);

test('série exata com 5 a 40 caracteres preserva zeros à esquerda e pontuação',()=>{
 for(const value of ['00001',' ab.0-2_1/x ','1'.repeat(40)])assert.equal(validSerial(value),value.trim().toUpperCase());
 for(const value of ['a0','-0000','1234','A 0001','ZZZZZ','12345?','1'.repeat(41),'Nº 123456',12345,undefined])assert.equal(validSerial(value),'');
});

test('a rota só habilita cadastro em medidor individual devolvido explicitamente sem série',()=>{
 assert.equal(route[0].serial_number,'');assert.equal(route[1].serial_number,'EN-2045');assert.ok(!('serial_number' in route[2]));
 for(const t of [general,{...water,kind:'caretaker_water'},{...water,lot_number:''}])assert.equal(individualMeter(t),false);
 for(const target of [
   joinMeterIds([water],[])[0],joinMeterIds([water],[ids[0],ids[0]])[0],joinMeterIds([{...water,absence_reason:'ausente'}],ids)[0],
   route[1],route[2],{...route[0],photo:{received_at:'ontem'}}
 ])assert.throws(()=>validateNewSerial('12345',target,route));
 assert.equal(validateNewSerial(' h-021 ',route[0],route),'H-021');
 for(const value of ['EN-2045','ce-1002','comum-10','local-01'])assert.throws(()=>validateNewSerial(value,route[0],[...route,{meter_id:'x',pendingSerial:'LOCAL-01'}]));
});

test('leitura isolada reconhece só série cadastrada, sem inferir lote pela posição ou por partes',()=>{
 assert.equal(matchMeter(route,route,[' en-2045 ','EN-2045']).target.meter_id,'energia');
 for(const input of [[],null,['EN-204'],['EN-2046'],['EN-2045','EXT-333'],['CE-1002']])assert.deepEqual(matchMeter(route,route,input),{manual:true});
 assert.ok(matchMeter(route,[route[0]],['EN-2045']).blocked);
 assert.ok(matchMeter(route,route,['EN-2045'],'agua').blocked);
 assert.ok(matchMeter(route,route,['OUTRA-01'],'energia').blocked);
 assert.ok(matchMeter(route,route,['CE-1002'],'agua').blocked);
 assert.ok(matchMeter(route,route,[],'fora-da-rota').blocked);
 assert.equal(matchMeter(route,route,[],'energia').offer,false);
 assert.deepEqual(matchMeter(route,route,[],'geral'),{target:general});
});

test('a série duplicada continua ambígua mesmo se uma foto já foi recebida',()=>{
 const targets=[...route,{...water,meter_id:'outro',code:'X-1234',serial_number:'EN-2045',photo:{received_at:'ontem'}}];
 assert.ok(matchMeter(targets,route,['EN-2045']).blocked);
 assert.ok(matchMeter(targets,route,['EN-2045'],'energia').blocked);
});

test('primeiro vínculo fica sujeito a confirmação e não confunde QR próprio com a série',()=>{
 const first=matchMeter(route,route,['CA-1001','1234500'],'agua');
 assert.equal(first.target.meter_id,'agua');assert.equal(first.offer,true);assert.equal(first.suggestion,'1234500');
 for(const values of [[],['CA-1001'],['ABC12','67890'],['ilegível']])assert.equal(matchMeter(route,route,values,'agua').suggestion,'');
 assert.equal(matchMeter([water],[water],['ABCDE1'],'agua').offer,false);
});

test('falha ao salvar a série mantém a foto recebida separada da fila local',()=>{
 const old=globalThis.document;
 try{
  globalThis.document={documentElement:{dataset:{}}};
  const html=collectorHome({route:{period:'2027-02',targets:[{...route[0],photo:{received_at:'hoje'}}]},ready:true,todo:[],queued:[{learnOnly:true,meter:'agua'}],online:true});
  assert.match(html,/Foto recebida/);assert.match(html,/Tentar salvar a série/);
  assert.match(html,/No celular<\/dt><dd>0/);
  assert.doesNotMatch(html,/Enviar fotos|Ronda enviada/);
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});

test('primeiro vínculo sem etiqueta mostra só medidores individuais pendentes sem série e sem conflitos',()=>{
 const targets=[...route,{...water,meter_id:'sem-id',lot_number:'99'},
   {...water,meter_id:'ausente',serial_number:'',lot_number:'98',absence_reason:'ausente'},
   {...water,meter_id:'recebido',serial_number:'',lot_number:'97',photo:{received_at:'hoje'}},
   {...water,meter_id:'na-fila',serial_number:'',lot_number:'96',pendingSerial:'SN001'}];
 const choices=firstMeterChoices(targets,targets,['XY-221']);
 assert.deepEqual(choices.map(c=>[c.label,c.suggestion]),[['Lote 9-A · Água','XY-221']]);
 assert.deepEqual(firstMeterChoices(targets,[],[]),[]);
 for(const detected of [['EN-2045'],['COMUM-10'],['CE-1002'],['SN001'],['nova-123','nova-124']])
  assert.deepEqual(firstMeterChoices(targets,targets,detected),[]);
 const ambiguous=[route[0],{...route[0],meter_id:'igual',code:'H-002'}];
 assert.deepEqual(firstMeterChoices(ambiguous,ambiguous,[]),[]);
});

test('digitação só confirma a série completa de um medidor já cadastrado e pendente',()=>{
 const known={...route[1],serial_number:'EN-00045'};
 const all=[route[0],known,general];
 const verify=(text,detected=[],tag=null)=>matchEnteredSerial(all,all,detected,tag,text);
 assert.ok(canEnterSerial(all,[],null));
 assert.deepEqual(verify(' en-00045 '),{target:known});
 for(const text of ['','EN-0004','EN-0045','EN00045','EN-000456','CE-1002','CA-1001','COMUM-10','EN-00045x'])
  assert.ok(verify(text).blocked,text);
 for(const detected of [['EN-00045'],['CA-1001'],['EX-0123'],['EN-00045','EX-0123'],['ilegível'],null])
  assert.ok(verify('EN-00045',detected).blocked);
 for(const tag of ['agua','energia','fora'])assert.ok(verify('EN-00045',[],tag).blocked);
 assert.equal(known.serial_number,'EN-00045');
});

test('digitar a série não recupera medidor indisponível, comum, ambíguo ou com identificadores conflitantes',()=>{
 const verify=(targets,available)=>matchEnteredSerial(targets,available,[],null,'EN-2045');
 assert.ok(verify(route,[route[0]]).blocked);
 for(const t of [route[0],{...route[1],absence_reason:'retirado'},{...route[1],photo:{received_at:'hoje'}},
  {...general,serial_number:'EN-2045'},{...route[1],pendingSerial:'PEND-55'},energy]){
  assert.equal(canEnterSerial([t],[],null),false);
  assert.ok(verify([t],[t]).blocked);
 }
 for(const conflict of [{serial_number:'EN-2045'},{pendingSerial:'EN-2045'},{code:'en-2045'}]){
  const t={...water,meter_id:'outro',photo:{received_at:'hoje'},...conflict};
  assert.ok(verify([...route,t],route).blocked);
 }
});
