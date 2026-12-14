import test from 'node:test';
import assert from 'node:assert/strict';
import {lotGroups,mountLotMap} from '../mapa-lotes.js';

test('agrupa somente as partes cadastradas no ponto original e preserva lotes sem posição',()=>{
 const lots=['18-B','4','18-A','9-A','40'].map(number=>({number}));
 const groups=lotGroups(lots,{'18':[20,30]});
 assert.deepEqual(groups.map(g=>g.key),['4','9','18','40']);
 assert.deepEqual(groups[1].lots.map(l=>l.number),['9-A']);
 assert.deepEqual(groups[2].point,[20,30]);
 assert.deepEqual(groups[2].lots.map(l=>l.number).sort(),['18-A','18-B']);
 assert.equal(groups[3].point,undefined);
});

test('abre somente o documento privado cuja imagem foi conferida',async()=>{
 for(const doc of [{published:true,document_path:'a',lot_map_layout:{path:'a'}},{published:false,document_path:'b',lot_map_layout:{path:'a'}}]){
  const host={};
  await mountLotMap(host,{doc,loadImage:()=>assert.fail('arquivo indevido')});
  assert.match(host.textContent,/conferência/);
 }
});

test('marcador e detalhe usam o nome do lote sem foto e acrescentam o rancho',async()=>{
 const select={},zoom={},host={isConnected:true,querySelector:key=>key==='[data-lot-pick]'?select:zoom,addEventListener(){}};
 const person={id:'pessoa',name:'Nome pessoal',lotName:'Família de exemplo',ranch:'Rancho do Exemplo'};
 let detail='';
 await mountLotMap(host,{doc:{published:false,document_path:'a',lot_map_layout:{path:'a',crop:[0,0,100,100],width:100,height:100,points:{'4':[10,20]}}},
  lots:[{id:'quatro',number:'4'}],people:()=>[person],loadImage:async()=>'imagem-de-teste',renewPhotos:async()=>{},photo:()=>null,h:String,showModal:(_,html)=>{detail=html;}});
 for(const word of ['Família de exemplo','Rancho do Exemplo'])assert.ok(host.innerHTML.includes(word));
 assert.doesNotMatch(host.innerHTML,/Rancho Rancho|Nome pessoal/);
 select.onchange({target:{value:'4'}});
 assert.match(detail,/Família de exemplo/);
 assert.match(detail,/Rancho do Exemplo/);
});
