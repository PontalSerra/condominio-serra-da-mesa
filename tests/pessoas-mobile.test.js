import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {registryName} from '../pessoas.js';

const source=await readFile(new URL('../app.js',import.meta.url),'utf8');
const link=source.slice(source.indexOf('function registryLink('),source.indexOf('function showRegistryLot('));
const views=link+source.slice(source.indexOf('function lotRegistry()'),source.indexOf('function paymentHistoryHtml('));
const owners=[{id:'o1',name:'Titular A'},{id:'o2',name:'Titular B'}];
const lots=owners.map((o,i)=>({id:'l'+i,owner_id:o.id,number:String(i+1)}));
const context={store:{owners,lots},h:String,adminAllowed:()=>true,DEMO:true,registryPhoto:()=>'',registryName};
for(const [view,rows,actions,field] of [
 ['lotRegistry',lots,['lotedit','lotaccess','financiallink'],'Responsável financeiro']
]){
 test('133 · '+view+' mantém dados e ações de cada cadastro na mesma ficha',()=>{
  const html=vm.runInNewContext(views+';'+view+'()',context);
  assert.match(html,/class="table-wrap people-table"/);
  const cards=[...html.matchAll(/<tbody>(.*?)<\/tbody>/gs)].map(match=>match[1]);
  assert.equal(cards.length,rows.length);
  cards.forEach((card,i)=>{
   assert.ok(card.includes('data-field="'+field+'"'));
   assert.ok(card.includes('class="people-tools'));
   assert.ok(card.includes(owners[i].name.toUpperCase()));
   assert.deepEqual([...card.matchAll(/data-action="([\w-]+)" data-id="(\w+)"/g)].map(m=>m.slice(1)),
    [['cadastro-lote',rows[i].id],['members',owners[i].id],...actions.map(a=>[a,rows[i].id])]);
  });
 });
}

import {household,personList,personFile,searchable} from '../pessoas.js';
function family(){
 const o={id:'o',name:'Conta de cobrança',login_user_id:'a'};
 const users=[{user_id:'a',full_name:'Ana'},{user_id:'b',full_name:'João',relationship:'co_owner'},{user_id:'c',full_name:'Cláudia',kinship:'Filha'}];
 const ctx={store:{owners:[o],lots:[],owner_members:users.map(u=>({...u,owner_id:o.id}))},
  h:String,userPortrait:()=>'',ownerships:[{owner_id:'o',users,billing_user_id:'b',voting_user_id:'a',can_manage:true}],
  accessOverview:[{owner_id:'o',users:users.map(u=>({...u,confirmed:true,is_admin:u.user_id==='a'}))}],
  portraitProfiles:[],ownLots:()=>[{id:'L',number:'9-A'}],directory:{positions:[{user_id:'b',title:'Subsíndico',state:'post',start:'2026-10-12'}],choices:[{owner:'o',user:'b',state:'yes'}],paused:true},
  feeDue:()=>10,balance:()=>12,brl:String,ready:true,fmtDate:String};
 return {o,ctx};
}
test('135 · cadastro compacto, duas pessoas proprietárias do mesmo nível e familiar pesquisável',()=>{
 const {o,ctx}=family(),g=household(o,ctx);
 assert.deepEqual(g.owners.map(p=>p.id),['a','b']);
 assert.deepEqual(g.linked.map(p=>p.id),['c']);
 const list=personList([g],ctx);
 assert.equal((list.match(/data-action="members"/g)||[]).length,1);
 assert.ok(list.includes(searchable('Cláudia'))&&list.includes('lote 9-a')&&list.includes('subsindico'));
 assert.doesNotMatch(list,/allocationrule|owneredit|profiledata|Saldo histórico|accessinvite/);
 const body=personFile(g,ctx,'');
 assert.equal((body.match(/<small>Coproprietário/g)||[]).length,2);
 assert.ok(body.includes('JOÃO')&&body.indexOf('JOÃO')<body.indexOf('Familiares e pessoas autorizadas'));
 assert.match(body,/Contato de cobrança<\/dt><dd>JOÃO/);
 assert.match(body,/Representante para votação<\/dt><dd>CONTA DE COBRANÇA/);
 assert.match(body,/Recebimento autorizado/);
 assert.doesNotMatch(body,/data-choice|data-action="removemember" data-id="a"/);
 assert.match(body,/Cargo atual · registro de 12\/10\/2026/);
 assert.equal((body.match(/data-action="profiledata"/g)||[]).length,3);
 for(const action of ['allocationrule','owneredit','accessinvite','ownroles'])assert.ok(body.includes('data-action="'+action+'" data-id="o"'));
});
test('135 · separar copropriedade de acesso à cobrança, contato sem conta e histórico',()=>{
 const {o,ctx}=family();
 ctx.store.owners.push({id:'other',name:'Outra conta'});
 ctx.store.lots=[{id:'L',number:'9-A',owner_id:o.id}];
 ctx.store.lot_access=[{lot_id:'L',owner_id:'other'}];
 ctx.ownerships[0].contacts=[{relationship:'co_owner',full_name:'Sem login'}];
 ctx.directory.positions[0].state='past';ctx.directory.positions[0].end='2026-11-01';
 ctx.directory.choices[0].user='c';
 const g=household(o,ctx),body=personFile(g,ctx,'');
 assert.equal(g.offices.length,0);
 assert.match(body,/Mandato encerrado/);
 assert.match(body,/SEM LOGIN/);
 assert.doesNotMatch(body,/Recebimento autorizado|data-action="profiledata" data-id="other"/);
 assert.match(body,/data-action="members" data-id="other"/);
 assert.equal(g.people.filter(p=>p.id).length,3);
 assert.doesNotMatch(personList([g],ctx),/Subsíndico/);
});
test('135 · Configurações não repete a lista, os convites ou o painel de rateios',()=>{
 const settings=source.slice(source.indexOf('function settingsView()'),source.indexOf('async function loadMemberCard()'));
 assert.doesNotMatch(settings,/allocationRulesView|accessSettingsView|accessinvite/);
});

import {personalFields,mountPersonFields,phoneText} from '../pessoas.js';

test('136 · dados individuais formatados, com endereço completo e campos ausentes',()=>{
 const helpers={h:value=>String(value).replaceAll('<','&lt;'),fmtDate:value=>value.split('-').reverse().join('/')};
 const html=personalFields({cpf:'00000000000',birth_date:'1990-07-22',phone:'+5500900000000',
  address:{street:'Rua <Exemplo>',number:'12',complement:'Apto 1',district:'Bairro A',city:'Cidade',uf:'GO',cep:'00000000'}},helpers);
 for(const value of ['000.000.000-00','22/07/1990','(00) 90000-0000','Rua &lt;Exemplo>, 12, Apto 1','Bairro A · Cidade / GO','CEP 00000-000'])assert.ok(html.includes(value));
 assert.doesNotMatch(html,/<Exemplo>/);
 assert.equal(phoneText('0033334444'),'(00) 3333-4444');
 assert.equal(personalFields({},helpers).match(/Não informado/g).length,4);
});
test('136 · apenas a conta aberta é consultada e uma resposta atrasada não volta a exibir o CPF',async()=>{
 const host={replaceChildren(){this.innerHTML='';this.textContent=''}};
 const panel={dataset:{account:'pessoa'},open:false,querySelector:()=>host};
 let finish;const calls=[];
 mountPersonFields({dataset:{owner:'cadastro'},querySelectorAll:()=>[panel]},{
  load:(...args)=>{calls.push(args);return new Promise(resolve=>{finish=resolve})},
  valid:()=>true,h:String,fmtDate:String});
 assert.equal(calls.length,0);
 panel.open=true;const pending=panel.ontoggle();
 assert.deepEqual(calls,[['cadastro','pessoa']]);
 panel.open=false;await panel.ontoggle();
 finish({cpf:'00000000000'});await pending;
 assert.equal(host.innerHTML,'');
});
test('136 · convite pendente não recebe os dados do titular e a lista não traz o CPF',()=>{
 const {o,ctx}=family();o.whatsapp='00911112222';
 ctx.ownerships[0].contacts=[{full_name:'Pessoa sem acesso',relationship:'authorized',phone:'00999998888'}];
 const g=household(o,ctx),list=personList([g],ctx),body=personFile(g,ctx,'');
 assert.doesNotMatch(list,/CPF|00911112222|00999998888/);
 const pending=body.split('PESSOA SEM ACESSO')[1].split('</details>')[0];
 assert.match(pending,/99999-8888/);
 assert.doesNotMatch(pending,/91111-2222|profiledata|data-account/);
 assert.equal((body.match(/class="person-fields-host"/g)||[]).length,3);
});
