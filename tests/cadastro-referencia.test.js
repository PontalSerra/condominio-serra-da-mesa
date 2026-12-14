import test from 'node:test';
import assert from 'node:assert/strict';
import {household,personList,personFile,referenceName} from '../pessoas.js';
import {financialLots} from '../finance.js';
import {lotDetails} from '../mapa-lotes.js';

function fixture(){
 const owners=[{id:'a',name:'Família A'},{id:'b',name:'Bia',login_user_id:'u'}];
 const lots=['1','2','3'].map(number=>({number,id:number,owner_id:number==='1'?'a':'b'}));
 const store={owners,lots,lot_access:[{lot_id:'1',owner_id:'b'}],owner_members:[]};
 return {store,ownLots:id=>financialLots(store,id),ownerships:[],accessOverview:[],
  portraitProfiles:[{user_id:'u',full_name:'Beatriz Exemplo'}],h:String,brl:String,
  feeDue:()=>0,balance:()=>0,userPortrait:()=>'',registryPhoto:id=>id==='u'?'<img class="registry-photo">':''};
}
test('consulta de outro lote fica na ficha e não integra a cobrança ou a busca por lote',()=>{
 const ctx=fixture(),group=household(ctx.store.owners[1],ctx);
 assert.deepEqual(group.numbers,['2','3']);
 assert.doesNotMatch(personList([group],ctx),/lote 1/);
 assert.match(personFile(group,ctx,''),/Lote 1 · Cobrança na outra ficha/);
 ctx.store.financial_links=[{lot_id:'1',owner_id:'b',built:true}];
 assert.deepEqual(household(ctx.store.owners[1],ctx).numbers,['1','2','3']);
});
test('nome de referência, foto e busca por nome civil coexistem sem trocar o nome de um familiar',()=>{
 const ctx=fixture(),owner=ctx.store.owners[1],group=household(owner,ctx);
 const rows=personList([group],ctx);
 assert.match(rows,/beatriz exemplo/);
 assert.match(rows,/<strong>Bia<\/strong>/);
 assert.match(rows,/registry-photo/);
 assert.match(personFile(group,ctx,''),/Nome completo · Beatriz Exemplo/);
 assert.match(lotDetails({key:'2',lots:[group.lots[0]]},()=>group.owners,()=>'teste',String),/<strong>Bia<\/strong>/);
 assert.equal(referenceName(owner,'familiar','Rita Exemplo'),'Rita Exemplo');
 assert.equal(referenceName({...owner,has_coowners:true},'u','Beatriz Exemplo'),'Beatriz Exemplo');
 assert.doesNotMatch(personList([household(ctx.store.owners[0],ctx)],ctx),/registry-photo/);
});
