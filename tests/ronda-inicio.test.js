import test from 'node:test';
import assert from 'node:assert/strict';
import {collectorHome} from '../ronda.js';

const meter={meter_id:'a',label:'Lote 9-A · Água',kind:'water',lot_number:'9-A',spoken_name:'do <teste>'};
const received={meter_id:'b',label:'Bomba',kind:'pump',photo:{received_at:'2026-12-25'}};
function render(opts={}){
 const previous=globalThis.document;
 globalThis.document={documentElement:{dataset:{}}};
 try{
  return collectorHome({route:{period:'2026-12',targets:[meter,received]},ready:true,todo:[meter],online:true,...opts});
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
}

test('ronda começa pelo próximo medidor e separa ajustes, lista e saída',()=>{
 const html=render({onBack:true,onLogout:true});
 assert.match(html,/Dezembro de 2026/);
 assert.match(html,/Falta 1 medidor[\s\S]+Próximo medidor[\s\S]+Lote 9-A · Água[\s\S]+do &lt;teste&gt;/);
 assert.equal((html.match(/data-ronda="camera"/g)||[]).length,1);
 for(const action of ['camera','unidentified','back','logout','prepare','pending'])assert.ok(html.includes('data-ronda="'+action+'"'));
 assert.match(html,/Letras, som e tema/);
 assert.doesNotMatch(html,/data-ronda="sync"|Ronda enviada/);
});

test('ronda sem internet mostra o que permanece local e não repete a coleta',()=>{
 const html=render({online:false,todo:[],queued:[{id:'q',meter:'a'}],voiceReady:false});
 assert.match(html,/Sem internet/);
 assert.match(html,/Envio pendente/);
 assert.match(html,/No celular<\/dt><dd>1/);
 assert.match(html,/Recebidas pela administração<\/dt><dd>1/);
 assert.match(html,/internet voltar/);
 assert.doesNotMatch(html,/Ronda enviada|data-ronda="(?:camera|sync|prepare|pending)"/);
 const retry=render({todo:[],queued:[{id:'q',meter:'a'}],error:'Sem <rede>'});
 assert.match(retry,/Sem &lt;rede&gt;/);assert.match(retry,/Tentar enviar de novo/);
 assert.match(render({todo:[],route:{period:'2026-12',targets:[received]}}),/Ronda enviada/);
});

test('fotos sem etiqueta pedem identificação distinta, sem indicar conclusão',()=>{
 const html=render({online:false,queued:[{id:'q',unknown:true},{id:'outro',unknown:true}]});
 assert.match(html,/Identificar foto 1/);assert.match(html,/Identificar foto 2/);
 assert.match(html,/No celular<\/dt><dd>2/);
 assert.doesNotMatch(html,/Ronda enviada|data-ronda="sync"/);
 assert.ok(html.indexOf('data-ronda="identify"')<html.indexOf('data-ronda="camera"'));
});

test('ronda sem acesso válido não expõe medidores nem ações de coleta',()=>{
 for(const state of [{ready:false},{ready:false,route:null,online:false},{ready:false,route:null}]){
  assert.doesNotMatch(render(state),/Lote 9-A|data-ronda="(?:camera|identify|unidentified|sync)"/);
 }
 assert.match(render({ready:false}),/Autorização vencida/);
 assert.match(render({ready:false,route:null}),/Preparar ronda/);
 assert.doesNotMatch(render({todo:[],route:{period:'2026-12',targets:[]}}),/Ronda enviada/);
});
