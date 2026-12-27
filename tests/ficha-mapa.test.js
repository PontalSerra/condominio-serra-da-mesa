import test from 'node:test';
import assert from 'node:assert/strict';
import {lotGroups,lotDetails,mountLotMap} from '../mapa-lotes.js';

const h=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const people=()=>[{name:'Mesmo nome de exibição'}], photo=()=>'';
const lots=[{number:'5',map_group:'comum',id:'privado-b',built:false},
 {number:'4',map_group:'comum',id:'privado-a',built:true}];
const [joined]=lotGroups(lots,{});

test('Mapa · titularidade conjunta identifica a pessoa uma vez e cada lote separadamente',()=>{
 const html=lotDetails(joined,people,photo,h,()=>'Abrir ficha');
 assert.equal(html.match(/Mesmo nome de exibição/g).length,1);
 assert.match(html,/data-map-file="0">Abrir ficha · Lote 4</);
 assert.match(html,/data-map-file="1">Abrir ficha · Lote 5</);
 assert.doesNotMatch(html,/privado-/);
 const own=lotDetails(joined,people,photo,h,l=>l===lots[0]?'Meu cadastro':'');
 assert.doesNotMatch(own,/data-map-file="0"/);
 assert.match(own,/data-map-file="1">Meu cadastro · Lote 5</);
});

test('Mapa · partes de um lote têm permissão individual, apesar de nomes iguais',()=>{
 const [split]=lotGroups([{number:'9-A'},{number:'9-B'}],{});
 const html=lotDetails(split,people,photo,h,l=>l.number==='9-B'?'Meu cadastro':'');
 const [a,b]=html.split('</section>');
 assert.match(a,/Lote 9-A/);
 assert.doesNotMatch(a,/data-map-file/);
 assert.match(b,/data-map-file="1">Meu cadastro · Lote 9-B</);
});

test('Mapa · consulta comum permanece igual sem permissão ou se a autorização falhar',()=>{
 const base=lotDetails(joined,people,photo,h);
 assert.doesNotMatch(base,/data-map-file/);
 for(const label of [()=>'',()=>false,()=>null,()=>{throw Error('indisponível');}]){
  assert.equal(lotDetails(joined,people,photo,h,label),base);
 }
 assert.match(lotDetails(joined,people,photo,h,()=>'<Ficha>'),/&lt;Ficha&gt;/);
 assert.doesNotMatch(lotDetails({key:'30',lots:[]},people,photo,h,()=>'Abrir ficha'),/data-map-file/);
});

test('Mapa · abrir a segunda ficha, voltar e revalidar o acesso sem perder a seleção',async t=>{
 const polygon=[[0,0],[1,0],[1,1]],plan={parcels:{4:polygon,5:polygon},road:polygon,lakeSide:polygon};
 const fields=new Map();
 const host={isConnected:true,querySelector(selector){
  if(!fields.has(selector))fields.set(selector,{querySelectorAll:()=>[],replaceChildren(){},querySelector:()=>null});
  return fields.get(selector);
 }};
 const error={},button={isConnected:true,dataset:{mapFile:'1'},closest:()=>({querySelector:()=>error})};
 const panel={querySelectorAll:()=>[button],addEventListener(){}};
 const {Option,getComputedStyle}=globalThis;
 t.after(()=>{
  for(const [key,value] of Object.entries({Option,getComputedStyle})){
   if(value===undefined)delete globalThis[key];else globalThis[key]=value;
  }
 });
 globalThis.Option=class {};
 globalThis.getComputedStyle=()=>({getPropertyValue:()=>''});
 let opened=[],allowed=true,html;
 const options={plan,lots,people,photo,h,renewPhotos:async()=>{},target:'5',
  showModal:(title,body)=>{html=body;return panel;},
  lotAction:lot=>allowed&&lot===lots[0]?'O meu lote':''};
 async function select(){
  await mountLotMap(host,options);
  host.querySelector('[data-lot-pick]').onchange();
  await Promise.resolve();
 }
 await select();
 assert.doesNotMatch(html,/data-map-file/);
 options.openLot=async lot=>{opened.push(lot);};
 await select();
 assert.match(html,/O meu lote · Lote 5/);
 await Promise.all([button.onclick(),button.onclick()]);
 assert.equal(opened.length,1);
 assert.equal(opened[0],lots[0]);
 assert.equal(button.disabled,false);
 assert.equal(host.querySelector('[data-map-find]').value,'5');
 assert.equal(host.querySelector('[data-lot-pick]').value,'4');
 allowed=false;
 await button.onclick();
 assert.equal(opened.length,1);
 assert.equal(error.hidden,false);
 allowed=true;host.isConnected=false;
 await button.onclick();
 assert.equal(opened.length,1);
});
