import test from 'node:test';
import assert from 'node:assert/strict';
import {lotGroups,mountLotMap,planView,lotDetails,miniLotPlan,personPortraitView,parcelComponents} from '../mapa-lotes.js';

const rect=[[0,0],[15,0],[15,30],[0,30]];
const plan={parcels:{'4':rect,'18':rect,'40':rect},road:rect,lakeSide:rect.slice(0,3),uses:{'4':{kind:'house',label:'Casa indicada'}}};
test('separa subdivisões no cadastro e mantém um único contorno no desenho',()=>{
 const lots=['18-B','4','18-A','9-A'].map(number=>({number}));
 const groups=lotGroups(lots,plan.parcels);
 assert.deepEqual(groups.map(g=>g.key),['4','9','18','40']);
 assert.deepEqual(groups[2].lots.map(l=>l.number),['18-A','18-B']);
 for(const wide of [false,true]){
  const out=planView(plan,groups,wide,String);
  assert.equal((out.match(/data-map-lot=/g)||[]).length,3);
  assert.doesNotMatch(out,/NaN|<image|<img|plan-parcel house|Casa indicada/);
 }
});
test('somente abre a geometria vinculada ao documento privado',async()=>{
 for(const doc of [{published:true,document_path:'a',lot_map_layout:{path:'a',plan}},{published:false,document_path:'b',lot_map_layout:{path:'a',plan}}]){
  const host={};
  await mountLotMap(host,{doc,renewPhotos:()=>assert.fail()});
  assert.match(host.textContent,/conferência/);
 }
});
test('a ficha preserva foto, nome alternativo e rancho sem descrever terrenos por omissão',()=>{
 const group={key:'4',lots:[{number:'4'}]};
 const person={name:'Nome de exemplo',lotName:'Família de exemplo',ranch:'Rancho do Exemplo'};
 const out=lotDetails(group,()=>[person],()=>null,String);
 assert.match(out,/Família de exemplo/);assert.match(out,/Rancho do Exemplo/);assert.doesNotMatch(out,/Nome de exemplo|vazio|Construção no cadastro/);
 assert.match(lotDetails(group,()=>[person],()=>'foto-teste',String),/Nome de exemplo/);
 const split=lotDetails({key:'18',lots:[{number:'18-A'}]},()=>[],()=>null,String);
 assert.match(split,/divisa entre elas/);
});

test('178 · ficha comunitária mostra nome sem foto, identifica a subdivisão e destaca somente o lote na miniatura',()=>{
 const lot={number:'18-A'},group={key:'18',lots:[lot]},person={name:'Nome de exemplo',ranch:'Rancho Exemplo'};
 assert.match(lotDetails(group,()=>[person],()=>null,String),/Nome de exemplo/);
 const photo=lotDetails(group,()=>[person],()=>'foto-teste',String);
 assert.match(photo,/data-map-photo="0"/);
 const viewer=personPortraitView(plan,group,lot,person,'foto-teste',person.ranch,String);
 assert.match(viewer,/Nome de exemplo/);assert.match(viewer,/Rancho Exemplo/);assert.match(viewer,/Lote 18-A/);
 assert.match(viewer,/Divisa das partes ainda não conferida/);
 const mini=miniLotPlan(plan,'18',String);
 assert.equal((mini.match(/fill="#df3036"/g)||[]).length,1);
 assert.equal((mini.match(/fill="#991b1b"/g)||[]).length,1);
 assert.doesNotMatch(mini,/NaN|<image|Casa indicada/);
});

const adjacentPlan={parcels:{
 '4':[[0,0],[10,0],[10,10],[0,10]],
 '5':[[10,0],[20,0],[20,10],[10,10]],
 '6':[[20,0],[30,0],[30,10],[20,10]],
 '8':[[0,20],[10,20],[10,30],[0,30]],
 '9':[[10,20],[20,20],[20,30],[10,30]]},road:[[0,11],[30,11],[30,19],[0,19]],lakeSide:[[0,0],[30,0],[30,-2]]};
test('181 · titularidade idêntica gera uma seleção, um contorno e um número conjunto',()=>{
 const lots=[{number:'4',map_group:'a',built:true},{number:'5',map_group:'a',built:false},{number:'6',map_group:'b'}];
 const groups=lotGroups(lots,adjacentPlan.parcels);
 const g=groups.find(x=>x.key==='4');
 assert.deepEqual(g.keys,['4','5']);
 assert.deepEqual(g.lots.map(l=>l.number),['4','5']);
 assert.equal(groups.some(x=>x.key==='5'),false);
 const merged=parcelComponents(g.keys,adjacentPlan.parcels);
 assert.equal(merged.length,1);assert.equal(merged[0].polygon.length,6);
 for(const wide of [false,true]){
  const svg=planView(adjacentPlan,groups,wide,String);
  assert.match(svg,/data-map-lot="4" aria-label="Lotes 4 e 5"><polygon[^>]*\/><text[^>]*>4 e 5<\/text><\/g>/);
  assert.doesNotMatch(svg,/data-map-lot="5"|NaN/);
  assert.match(svg,/data-map-lot="6"/);
 }
 const person={name:'Proprietário fictício',ranch:'Rancho fictício'};
 const details=lotDetails(g,()=>[person],()=>null,String);
 assert.equal((details.match(/Proprietário fictício/g)||[]).length,1);
 assert.equal((details.match(/Rancho fictício/g)||[]).length,1);
 assert.match(details,/Lote 4<\/span><b>Sim/);
 assert.match(details,/Lote 5<\/span><b>Não/);
 assert.doesNotMatch(details,/divisa entre elas/);
 const portrait=personPortraitView(adjacentPlan,g,lots[0],person,'foto',person.ranch,String);
 assert.match(portrait,/Lotes 4 e 5/);
 assert.equal((portrait.match(/fill="#df3036"/g)||[]).length,1);
 assert.equal((portrait.match(/fill="#991b1b"/g)||[]).length,1);
});
test('181 · lotes separados conservam geometria e são selecionados no mesmo grupo',()=>{
 const lots=[{number:'4',map_group:'a'},{number:'8',map_group:'a'},{number:'5',map_group:'b'}];
 const groups=lotGroups(lots,adjacentPlan.parcels),g=groups.find(x=>x.key==='4');
 assert.deepEqual(g.keys,['4','8']);
 assert.equal(parcelComponents(g.keys,adjacentPlan.parcels).length,2);
 const svg=planView(adjacentPlan,groups,false,String);
 const groupSvg=svg.match(/data-map-lot="4"[^>]*>(.*?)<\/g>/s)[1];
 assert.equal((groupSvg.match(/<polygon /g)||[]).length,2);
 assert.doesNotMatch(svg,/data-map-lot="8"/);
 const mini=miniLotPlan(adjacentPlan,g.keys,String);
 assert.equal((mini.match(/fill="#df3036"/g)||[]).length,2);
});
test('181 · não mistura homônimos, lotes sem dono nem partes com titularidades distintas',()=>{
 const lots=[{number:'4',map_group:'a'},{number:'5',map_group:'b'},
  {number:'8',map_group:null},{number:'6',map_group:null},{number:'9-A',map_group:'a'},{number:'9-B',map_group:'b'}];
 const groups=lotGroups(lots,adjacentPlan.parcels);
 assert.deepEqual(groups.map(g=>g.key),['4','5','6','8','9']);
 assert.deepEqual(groups.at(-1).lots.map(l=>l.number),['9-A','9-B']);
 assert.ok(groups.every(g=>!g.keys));
});
