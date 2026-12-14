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
 assert.match(rows,/<strong>BIA<\/strong>/);
 assert.match(rows,/registry-photo/);
 assert.match(personFile(group,ctx,''),/Nome completo · BEATRIZ EXEMPLO/);
 assert.match(lotDetails({key:'2',lots:[group.lots[0]]},()=>group.owners,()=>'teste',String),/<strong>BIA<\/strong>/);
 assert.equal(referenceName(owner,'familiar','Rita Exemplo'),'Rita Exemplo');
 assert.equal(referenceName({...owner,has_coowners:true},'u','Beatriz Exemplo'),'Bia');
 assert.doesNotMatch(personList([household(ctx.store.owners[0],ctx)],ctx),/registry-photo/);
});

function coowners(){
 const ctx=fixture(),owner=ctx.store.owners[1];
 owner.has_coowners=true;
 owner.name='Bia e família';
 const account={user_id:'v',full_name:'Ágata Exemplo',relationship:'co_owner',phone:'+55 (00) 90000-0001'};
 ctx.store.owner_members.push({owner_id:'b',user_id:'v',relationship:'co_owner'});
 const contact={full_name:' ÁGATA  EXEMPLO ',phone:'00900000001',relationship:'co_owner'};
 ctx.ownerships.push({owner_id:'b',users:[account],contacts:[contact]});
 ctx.directory={positions:[{user_id:'u',title:'Síndica',state:'current'}]};
 return {ctx,owner,contact,account};
}

test('titular com cargo e coproprietário aparecem uma vez, sem alterar os convites',()=>{
 const {ctx,owner,contact}=coowners();
 ctx.fmtDate=String;
 ctx.accessOverview=[{owner_id:'b',users:[],invites:['Lia','Iara'].map(recipient_label=>({recipient_label,expires_at:'2099-01-01'}))}];
 const g=household(owner,ctx),rows=personList([g],ctx),file=personFile(g,ctx,'');
 assert.deepEqual(g.owners.map(p=>p.name),['BIA E FAMÍLIA','ÁGATA EXEMPLO']);
 assert.match(rows,/<strong>BIA E FAMÍLIA<\/strong><small class="registry-post">Síndica<\/small><strong>ÁGATA EXEMPLO<\/strong>/);
 assert.doesNotMatch(rows,/BEATRIZ EXEMPLO/);
 assert.match(rows,/beatriz exemplo/);
 assert.match(file,/Nome completo · BEATRIZ EXEMPLO/);
 assert.equal(rows.match(/BIA E FAMÍLIA/g).length,1);
 assert.equal(referenceName(owner,'u','Beatriz Exemplo'),'Bia e família');
 assert.equal(referenceName(owner,'v','Ágata Exemplo'),'Ágata Exemplo');
 assert.equal(referenceName({...owner,name:' '},'u','Beatriz Exemplo'),'Beatriz Exemplo');
 assert.equal(ctx.portraitProfiles[0].full_name,'Beatriz Exemplo');
 assert.equal(rows.match(/ÁGATA EXEMPLO/g).length,1);
 assert.match(file,/<strong>Lia<\/strong>/);
 assert.match(file,/<strong>Iara<\/strong>/);
 assert.equal(file.match(/Aguardando vínculo/g).length,2);
 assert.equal(contact.user_id,undefined);
 contact.user_id='v';
 assert.equal(household(owner,ctx).people.length,2);
});

test('preserva homônimos, outro vínculo e contatos sem telefone ou com correspondência ambígua',()=>{
 const {ctx,owner,contact,account}=coowners();
 for(const change of [{phone:''},{phone:'00900000002'},{full_name:'Outra Pessoa'},{relationship:'authorized'},{user_id:'w'}]){
  ctx.ownerships[0].contacts=[{...contact,...change}];
  assert.equal(household(owner,ctx).people.length,3);
 }
 ctx.ownerships[0].contacts=[contact];
 ctx.ownerships[0].users.push({...account,user_id:'z'});
 ctx.store.owner_members.push({owner_id:'b',user_id:'z',relationship:'co_owner'});
 assert.equal(household(owner,ctx).owners.length,4);
});

test('a foto só substitui a seta e não muda as colunas da linha',()=>{
 const ctx=fixture(),group=household(ctx.store.owners[1],ctx);
 const withPhoto=personList([group],ctx);
 const withoutPhoto=personList([group],{...ctx,registryPhoto:()=>''});
 assert.equal(withPhoto.replace('<img class="registry-photo">','<span aria-hidden="true">›</span>'),withoutPhoto);
});
