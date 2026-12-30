import test from 'node:test';
import assert from 'node:assert/strict';
import {registryStatus,countRegistry,totals} from '../mapa-cadastro.js';
import {household,personList} from '../pessoas.js';
import {lotGroups,lotDetails,findMapGroups} from '../mapa-lotes.js';
import {mapItems,parcelArt,within,fitSymbol} from '../mapa-simbolos.js';
import {street,layoutVillage} from '../mapa-via.js';
import {point,routes,visit,routePanel} from '../rota-pontal.js';

const enabled={mapRegistry:{ready:true,profiles:new Set(['id1'])}};
const registered={id:'id1',name:'Exemplo',registration:'on',account:{confirmed:true}};
const nobody={key:'other',name:'Teste',registration:'off'};
const h=v=>String(v).replaceAll('<','&lt;');
const plan={road:[[13,0],[18,0],[18,48],[13,48]],parcels:{
 4:[[0,0],[13,0],[13,16],[2,16]],5:[[2,16],[13,16],[13,32],[1,32]],
 9:[[18,20],[36,20],[36,36],[18,36]],18:[[18,36],[36,36],[36,48],[18,48]]}};
const lots=[{number:'4',built:true,map_group:'unique',people:[registered]},
 {number:'5',built:false,map_group:'unique',people:[registered]},
 {number:'9-A',built:false,people:[nobody]},{number:'9-B',built:true,people:[registered,nobody]}];
const groups=lotGroups(lots,plan.parcels);
const items=mapItems(groups,plan,l=>l.people);
test('Luz exige conta confirmada, vínculo e ficha existente, sem depender do ícone ou da aprovação',()=>{
 const info={overview:{}};
 assert.equal(registryStatus(registered,info,enabled),'on');
 assert.equal(registryStatus({...registered,account:{confirmed:false}},info,enabled),'pending');
 assert.equal(registryStatus({...registered,id:'id2'},info,enabled),'pending');
 assert.equal(registryStatus(nobody,info,enabled),'off');
 assert.equal(registryStatus(registered,info,{}),'');
 assert.equal(registryStatus(registered,{},enabled),'unknown');
 assert.equal(registryStatus({id:'id1'},info,enabled),'unknown');
 assert.equal(registryStatus(registered,info,{mapRegistry:{ready:false}}),'unknown');
});
test('Cadastro em Pessoas distingue titular, coproprietário e familiar, sem mudar a lista comum',()=>{
 const o={id:'owner1',name:'Principal',login_user_id:'id1'};
 const members=['id2','id3'].map((user_id,i)=>({user_id,owner_id:o.id,active:true,relationship:i?'family':'co_owner'}));
 const ctx={...enabled,store:{owner_members:members,lots,owners:[o]},ownerships:[],
  accessOverview:[{owner_id:o.id,users:[registered,...members].map(p=>({user_id:p.id||p.user_id,confirmed:true}))}],
  portraitProfiles:[],ownLots:()=>lots.slice(0,2),h};
 const g=household(o,ctx);
 assert.equal(g.owners.length,2);assert.equal(g.linked.length,1);
 const html=personList([g],ctx);
 assert.match(html,/1 de 3 com cadastro/);assert.match(html,/Cadastro pendente/);
 const other={...ctx,mapRegistry:null};
 assert.doesNotMatch(personList([household(o,other)],other),/lot-registration|com cadastro/i);
});
test('Lotes agrupados mantêm a construção própria e contam a mesma pessoa uma vez',()=>{
 const four=items.get('4'),five=items.get('5');
 assert.equal(four[0].group,five[0].group);
 assert.match(parcelArt(plan.parcels[4],four,h),/#pontal-home/);
 const lamp=parcelArt(plan.parcels[5],five,h);
 assert.match(lamp,/#pontal-lamp/);assert.doesNotMatch(lamp,/#pontal-home/);
 assert.equal(countRegistry(lots.flatMap(l=>l.people)).total,2);
 assert.match(totals([registered,registered,nobody]),/1 de 2 com cadastro/);
 assert.equal(countRegistry([registered,{registration:'unknown'}]).fraction,'');
 const publicHtml=lotDetails(groups[0],l=>l.people,()=>'',h,null,false);
 assert.doesNotMatch(publicHtml,/lot-registration|Com cadastro/);
});
test('Subdivisões preservam número, luz e fração, sem supor construção ou cadastro ausentes',()=>{
 const split=items.get('9');
 assert.deepEqual(split.map(l=>l.number),['9-A','9-B']);
 assert.equal(split[1].fraction,'1/2');
 const art=parcelArt(plan.parcels[9],split,h);
 assert.match(art,/mh-off.+pontal-lamp/);assert.match(art,/mh-on.+pontal-home/);
 assert.match(art,/1\/2/);
 assert.equal(findMapGroups(groups,l=>l.people,'9B')[0].key,'9');
 assert.doesNotMatch(parcelArt(plan.parcels[18],items.get('18'),h),/<use/);
 const unknown=mapItems(groups,plan,()=>[]);
 assert.doesNotMatch(parcelArt(plan.parcels[9],unknown.get('9'),h),/<use/);
});
test('Retângulos de arte cabem no contorno, inclusive em planta irregular',()=>{
 for(const poly of [...Object.values(plan.parcels),[[0,0],[10,2],[12,14],[7,8],[2,12]]]){
  for(const ratio of [1,1.72,2]){
   const {x,y,size}=fitSymbol(poly,ratio);
   assert.ok(size>2);
   for(const i of [-1,0,1])for(const j of [-1,0,1])assert.ok(within([x+i*size*ratio*.499,y+j*size*.499],poly));
  }
 }
});
test('Câmera segue a via e pontos de visita ficam dentro da via em vez de invadir os lotes',()=>{
 const {lots:parts,way}=layoutVillage(plan,items);
 assert.equal(parts.length,5);
 for(const part of parts){
  assert.ok(within(part.pos,plan.parcels[part.key]));
  assert.ok(within(part.stop.p,plan.road));
  assert.equal(way.route(part.stop).length,way.route().length);
  assert.ok(way.route(part.stop).every(p=>within(p,plan.road)));
 }
 const bend={road:[[12,0],[30,0],[30,5],[17,5],[17,48],[12,48]]};
 assert.ok(street(bend).route().every(p=>within(p,bend.road)));
 assert.throws(()=>street({road:[[1,1],[1,1],[1,1]]}),/sem extensão/);
});
test('Navegadores recebem só o destino comum e instruções de rota',()=>{
 assert.deepEqual(routes.map(([,url])=>new URL(url).hostname),['www.waze.com','www.google.com','maps.apple.com']);
 for(const [,url] of routes){
  const u=new URL(url);
  assert.equal(u.protocol,'https:');
  assert.equal(u.searchParams.get('destination')||u.searchParams.get('ll'),point);
  assert.equal(u.searchParams.has('origin'),false);
 }
 assert.match(visit,/Fazenda Jambo/);assert.ok(visit.includes(routes[1][1]));
 assert.doesNotMatch(visit,/owner_id|user_id|exemplo|lote/i);
 assert.match(routePanel(),/Radarbot/);assert.match(routePanel(),/noopener noreferrer/);
});

import {garden,lakeside,season} from '../mapa-paisagem.js';
import {solarTimes} from '../temas.js';

test('Cenário mantém a curva da planta e deixa livres a via e a água',()=>{
 const model={...plan,lakeSide:[[0,0],[10,-1],[15,-1],[36,0]]};
 const before=structuredClone(model);
 const lake=lakeside(model),{lots:parts}=layoutVillage(model,items);
 assert.deepEqual(lake.water.slice(0,model.lakeSide.length),model.lakeSide);
 assert.deepEqual(lake.shore(0),model.lakeSide[0]);
 assert.ok(within(lake.at(.4,8),lake.water));
 assert.ok(!within(lake.at(.4,-8),lake.water));
 const scene=garden(model,parts,lake);
 assert.ok(scene.trees.length&&scene.plants.length&&scene.pebbles.length);
 for(const {p} of [...scene.trees,...scene.plants]){
  assert.ok(!within(p,model.road));assert.ok(!within(p,lake.water));
 }
 for(const {p} of scene.pebbles)assert.ok(within(p,model.road));
 assert.deepEqual(model,before);
 assert.equal(lakeside(plan),null);
 assert.equal(lakeside({...model,lakeSide:[[0,0],[0,0]]}),null);
});
test('O entardecer automático respeita a luz escolhida e os horários do Pontal',()=>{
 const {sunset}=solarTimes(Date.UTC(2026,11,30));
 assert.equal(season('auto','day',sunset-46*60000),'day');
 assert.equal(season('auto','day',sunset-45*60000),'dusk');
 assert.equal(season('auto','day',sunset-1,false),'day');
 assert.equal(season('auto','night',sunset),'night');
 for(const sky of ['day','night','dusk'])assert.equal(season(sky,'night',sunset),sky);
});
test('Cenário do morador só utiliza o tipo de construção, sem ler a situação cadastral',()=>{
 const data=mapItems(groups,plan,()=>assert.fail('cadastro privado'),true);
 assert.equal(data.get('4')[0].built,true);assert.equal(data.get('5')[0].built,false);
 for(const row of Array.from(data.values()).flat()){
  assert.equal(row.community,true);assert.equal(row.fraction,'');assert.equal(row.status,'unknown');
 }
});
