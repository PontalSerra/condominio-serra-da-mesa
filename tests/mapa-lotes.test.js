import test from 'node:test';
import assert from 'node:assert/strict';
import {lotGroups,mountLotMap,planView,lotDetails} from '../mapa-lotes.js';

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
