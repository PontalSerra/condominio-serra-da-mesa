import test from 'node:test';
import assert from 'node:assert/strict';
import {household,matchesPerson,personList,personFile,mountPersonFields} from '../pessoas.js';
import {financialLots,fee} from '../finance.js';

function fixture(){
 const owner={id:'g1',login_user_id:'p1',name:'Nome de referência'};
 const extra={id:'g2',login_user_id:'p2',name:'Outra ficha'};
 const store={
  owners:[owner,extra],
  lots:[
   {id:'n4',owner_id:owner.id,number:'4',built:true},
   {id:'n5',owner_id:owner.id,number:'5',built:false},
   {id:'n14',owner_id:extra.id,number:'14',built:true}
  ],
  owner_members:[
   {owner_id:owner.id,user_id:'p3',relationship:'co_owner'},
   {owner_id:owner.id,user_id:'p4',relationship:'authorized',kinship:'Sobrinha'}
  ],
  lot_access:[],financial_links:[]
 };
 const ctx={store,ownLots:id=>financialLots(store,id),
  ownerships:[{owner_id:owner.id,can_manage:true,users:[
   {user_id:'p1',full_name:'Álvaro do Teste'},
   {user_id:'p3',full_name:'Segunda Pessoa'},
   {user_id:'p4',full_name:'Joana Exemplo'}
  ]}],
  directory:{positions:[{user_id:'p3',title:'Síndico',state:'current'}]},
  accessOverview:[],portraitProfiles:[],userPortrait:()=>'',ready:true,
  h:x=>String(x??'').replaceAll('<','&lt;').replaceAll('"','&quot;'),
  fmtDate:String,brl:String,feeDue:o=>fee(store,o,'2027-01'),balance:()=>0};
 return {owner,extra,store,ctx};
}
const finder=html=>{
 const [,finder,lots]=html.match(/data-finder="([^"]*)" data-lots="([^"]*)"/);
 return {finder,lots};
};

test('Pessoas · localizar pelo nome de referência, nome completo, familiar, cargo ou lote exato',()=>{
 const {owner,extra,ctx}=fixture();
 const a=finder(personList([household(owner,ctx)],ctx));
 const b=finder(personList([household(extra,ctx)],ctx));
 for(const query of ['álvaro','ALVARO do teste','nome de referencia','JOANA','Sobrinha','sindico','4','  lote   5  ']){
  assert.equal(matchesPerson(a,query),true,query);
  assert.equal(matchesPerson(b,query),false,query);
 }
 assert.equal(matchesPerson(a,'14'),false);
 assert.equal(matchesPerson(b,'14'),true);
 assert.equal(matchesPerson(b,''),true);
 assert.equal(matchesPerson({finder:'pessoa 4'},'4'),false);
});

test('Pessoas · distinção de lotes desmembrados e consulta pelo número base',()=>{
 const a={finder:'teste',lots:'9-A|18-B'};
 for(const term of ['9','lote 9a','9 A','9-A','18','18b','Lote 18-B'])assert.ok(matchesPerson(a,term),term);
 for(const term of ['9B','9-B','18-A','8','1','19'])assert.ok(!matchesPerson(a,term),term);
});

test('Ficha · dois lotes, uma cobrança, coproprietários equivalentes e familiar separado',()=>{
 const {owner,ctx,store}=fixture();
 const before=structuredClone(store);
 const html=personFile(household(owner,ctx),ctx,'');
 assert.equal((html.match(/data-action="cadastro-lote"/g)||[]).length,2);
 assert.match(html,/data-action="cadastro-lote" data-id="n4"[^>]*>\s*<span><strong>Lote 4<\/strong><small>Construído/);
 assert.match(html,/data-action="cadastro-lote" data-id="n5"[^>]*>\s*<span><strong>Lote 5<\/strong><small>Vazio/);
 assert.equal((html.match(/data-action="cadastro-extrato" data-id="g1"/g)||[]).length,1);
 assert.match(html,/Taxa mensal<\/dt><dd>110</);
 assert.match(html,/NOME DE REFERÊNCIA<\/strong><small>Coproprietário/);
 assert.match(html,/SEGUNDA PESSOA<\/strong><small>Coproprietário · Síndico/);
 assert.match(html,/Nome completo · ÁLVARO DO TESTE/);
 assert.match(html,/JOANA EXEMPLO<\/strong><small>Familiar · Sobrinha/);
 for(const id of ['p1','p3','p4'])assert.ok(html.includes('data-action="profiledata" data-id="'+id+'" data-owner="g1"'));
 for(const act of ['accessinvite','owneredit','allocationrule','lotaccess','lotedit','financiallink','ownroles'])assert.ok(html.includes('data-action="'+act+'"'));
 assert.deepEqual(store,before);
});

test('Ficha · acesso ao lote identificado sem transferir cobrança nem oferecer edição direta da outra ficha',()=>{
 const {extra,store,ctx}=fixture();
 store.lot_access.push({owner_id:extra.id,lot_id:'n4'});
 const group=household(extra,ctx);
 const html=personFile(group,ctx,'');
 assert.equal(matchesPerson(finder(personList([group],ctx)),'4'),false);
 assert.equal(matchesPerson(finder(personList([group],ctx)),'lote 4'),false);
 assert.equal(matchesPerson(finder(personList([group],ctx)),'14'),true);
 assert.deepEqual(group.numbers,['14']);
 assert.match(html,/data-action="cadastro-lote" data-id="n4"/);
 assert.match(html,/Acesso · cobrança em outra ficha/);
 assert.doesNotMatch(html,/data-action="lotedit" data-id="n4"/);
 assert.match(html,/Taxa mensal<\/dt><dd>75</);
 assert.doesNotMatch(html,/data-action="cadastro-extrato" data-id="g1"/);
});

test('Ficha · casa independente preserva a regra específica e a identificação do lote físico',()=>{
 const {extra,store,ctx}=fixture();
 store.financial_links.push({lot_id:'n4',owner_id:extra.id,built:true,monthly_fee:41});
 const html=personFile(household(extra,ctx),ctx,'');
 assert.match(html,/data-action="cadastro-lote" data-id="n4"/);
 assert.match(html,/Casa independente · Construído/);
 assert.doesNotMatch(html,/data-action="lotedit" data-id="n4"/);
 assert.match(html,/Taxa mensal<\/dt><dd>116</);
});

test('Ficha · atalhos entre vínculos exigem a mesma conta, sem associação por homônimo',()=>{
 const {store,owner,extra,ctx}=fixture();
 extra.name=owner.name;
 const render=()=>personFile(household(owner,ctx),ctx,'');
 assert.doesNotMatch(render(),/Outros vínculos/);
 store.owner_members.push({owner_id:extra.id,user_id:'p4',relationship:'authorized'});
 assert.match(render(),/Outros vínculos desta pessoa[\s\S]*data-action="members" data-id="g2"/);
});

test('Ficha · dados pessoais sob demanda, sem carregamento na demonstração ou para contato sem conta',()=>{
 const {ctx,owner}=fixture();
 ctx.ownerships[0].contacts=[{full_name:'<Contato>',relationship:'authorized',kinship:'<Parente>'}];
 const group=household(owner,ctx);
 const html=personFile(group,ctx,'');
 assert.ok(html.includes('&lt;CONTATO>')&&html.includes('&lt;Parente>'));
 assert.equal((html.match(/data-action="profiledata"/g)||[]).length,3);
 assert.doesNotMatch(personFile(group,{...ctx,demo:true},''),/data-account=|data-action="profiledata"/);
});

test('Ficha · ao fechar um nome ou perder autorização, descarta resposta pendente',async()=>{
 const {ctx}=fixture();
 const host={replaceChildren(){this.innerHTML='';}};
 const panel={dataset:{account:'p1'},querySelector:()=>host,open:false};
 const file={dataset:{owner:'g1'},querySelectorAll:()=>[panel]};
 let valid=true,finish;
 mountPersonFields(file,{...ctx,valid:()=>valid,load:(owner,user)=>{
  assert.deepEqual([owner,user],['g1','p1']);
  return new Promise(resolve=>{finish=resolve});
 }});
 assert.equal(finish,undefined);
 panel.open=true;
 const first=panel.ontoggle();
 panel.open=false;
 await panel.ontoggle();
 finish({full_name:'Pessoa',address:'Endereço pessoal'});
 await first;
 assert.equal(host.innerHTML,'');
 panel.open=true;
 const second=panel.ontoggle();valid=false;
 finish({full_name:'Pessoa',address:'Endereço pessoal'});
 await second;
 assert.equal(host.innerHTML,'');
});

test('Uso pelo ícone só aparece quando há confirmação de estado na consulta técnica da pessoa',()=>{
 const {owner,ctx}=fixture(),group=household(owner,ctx);
 ctx.store.appUsage={accounts:[{user_id:'p1',used_mobile_app:true}]};
 assert.doesNotMatch(personFile(group,ctx,''),/Uso pelo ícone/);
 ctx.iconStatus=id=>id==='p1'?true:id==='p4'?false:null;
 const html=personFile(group,ctx,'');
 assert.equal((html.match(/Uso pelo ícone confirmado/g)||[]).length,1);
 assert.equal((html.match(/Uso pelo ícone ainda não confirmado/g)||[]).length,1);
});
