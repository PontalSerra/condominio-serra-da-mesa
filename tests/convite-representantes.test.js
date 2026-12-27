import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {financialLots} from '../finance.js';
import {householdInviteRelationship,inviteSummary,invitationText} from '../gestao-acessos.js';

const owner={id:'casa',name:'Cadastro de exemplo',login_user_id:'principal'};
const group={owner_id:'casa',can_manage:true,billing_user_id:'contato',voting_user_id:null,
 users:[{user_id:'principal',full_name:'Nome principal'},{user_id:'contato',full_name:'Pessoa de cobrança'}]};
const fields={name:'Convidada',owner,group,lots:['9-A','9-B'],label:'Coproprietário'};
test('12.3 · distingue indicação expressa, conta padrão e papel sem definição',()=>{
 const summary=inviteSummary(fields);
 assert.match(summary,/Contato de cobrança · Pessoa de cobrança/);
 assert.match(summary,/Representante para votação · Nome principal \(padrão\)/);
 assert.match(summary,/Lotes 9-A \/ 9-B/);
 const primary=inviteSummary({...fields,owner:{...owner,login_user_id:null}});
 assert.match(primary,/Contato de cobrança · Pessoa de cobrança/);
 assert.match(primary,/Representante para votação · Sem definição/);
 assert.doesNotMatch(primary,/Nome principal/);
 assert.match(primary,/não muda o contato de cobrança nem o representante para votação/);
});

test('12.3 · não presume o titular se faltar permissão, dado, nome ou vínculo com o cadastro',()=>{
 for(const info of [null,{...group,owner_id:'outra'},{...group,can_manage:false},
  {...group,users:[]},{...group,billing_user_id:undefined,voting_user_id:undefined},
  {...group,users:[{user_id:'principal',full_name:' somente@email.invalid '},{user_id:'contato',full_name:'   '}]}]){
  const summary=inviteSummary({...fields,group:info});
  assert.match(summary,/Contato de cobrança · Indisponível/);
  assert.match(summary,/Representante para votação · Indisponível/);
  assert.doesNotMatch(summary,/Pessoa de cobrança|Nome principal|@|Sem definição/);
 }
 const missing=inviteSummary({...fields,group:{...group,voting_user_id:'fora'}});
 assert.match(missing,/Representante para votação · Indisponível/);
 assert.doesNotMatch(missing,/Nome principal/);
});

// Executa as duas rotas com o formulário, a confirmação e o serviço isolados.
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
function section(begin,end){
 const start=app.indexOf(begin),stop=app.indexOf(end,start);
 assert.ok(start>=0&&stop>start);
 return app.slice(start,stop);
}
function setup({admin=true,primary=false,accept=true,profile=null}={}){
 const current={...owner,login_user_id:primary?null:owner.login_user_id};
 const store={owners:[current],lots:[{id:'lote',number:'18-B',owner_id:'outra'}],
  financial_links:[{owner_id:current.id,lot_id:'lote'}]};
 const calls=[],prompts=[],messages=[];
 const ctx={store,DEMO:false,workingProfile:profile,adminAllowed:()=>admin,assertAdmin:()=>assert.ok(admin),
  remoteUser:{id:'sessao'},registrationGate:false,accessOverview:[],profileOwner:()=>current,
  ownerships:[{...group,owner_id:'outra',users:[{user_id:'contato',full_name:'Nome de outra casa'}]},group],
  ownLots:id=>financialLots(store,id),householdInviteRelationship,inviteSummary,invitationText,
  URL,location:{href:'https://example.invalid/'},h:String,getForm:form=>form.values,
  confirm:message=>{prompts.push(message);return accept;},$:()=>({isConnected:true}),
  newInvite:()=>{calls.push('código');return 'ab'.repeat(32);},inviteHash:async()=>'hash de teste',
  sb:{rpc:async(fn,args)=>{calls.push({fn,args});return {};}},
  showModal:(title,body)=>messages.push(decodeURIComponent(body)),reloadAccessData:async()=>{}};
 const routes=vm.runInNewContext(section('function invitationOwner(','async function showHouseholdInvite(')+
  section('async function issueHouseholdInvite(','async function mountRegistrationReview(')+
  section('async function issueAccessInvite(','async function reloadAccessData(')+
  '({issueAccessInvite,issueHouseholdInvite})',ctx);
 const run=(relationship='family')=>primary?routes.issueAccessInvite(current.id,'Convidada'):
  routes.issueHouseholdInvite({isConnected:true,dataset:{adminOwner:admin?current.id:''},
   values:{relationship,kinship:'Sobrinha',phone:'61000000000',full_name:'Convidada'}});
 return {run,calls,prompts,messages};
}

test('12.3 · confirmação precede o código e o cancelamento não emite convite',async()=>{
 for(const primary of [true,false]){
  const {run,calls,prompts,messages}=setup({primary,accept:false});
  await run();
  assert.equal(prompts.length,1);
  assert.deepEqual(calls,[]);assert.deepEqual(messages,[]);
 }
 const restricted=setup({admin:false,profile:'family'});
 await assert.rejects(restricted.run(),/proprietário/);
 assert.deepEqual(restricted.prompts,[]);assert.deepEqual(restricted.calls,[]);
});

test('12.3 · cadastro principal, coproprietário, familiar e autorizado preservam os papéis e o sigilo da confirmação',async()=>{
 for(const [admin,primary,kind] of [[true,true],[true,false,'co_owner'],[false,false,'family'],[false,false,'authorized']]){
  const {run,calls,prompts,messages}=setup({admin,primary});
  await run(kind);
  assert.equal(prompts.length,1);
  assert.match(prompts[0],/Lote 18-B \(casa independente\)/);
  assert.match(prompts[0],/Pessoa de cobrança/);
  assert.match(prompts[0],primary?/votação · Sem definição/:/votação · Nome principal/);
  assert.doesNotMatch(prompts[0],/Nome de outra casa/);
  assert.equal(calls.length,2);assert.equal(calls[0],'código');
  assert.equal(calls[1].fn,primary?'pontal_issue_personal_invite':'pontal_issue_member_invite');
  assert.equal(calls[1].args.p_owner,'casa');
  assert.equal(calls[1].args.p_relationship,primary?undefined:kind==='co_owner'?'co_owner':'authorized');
  assert.doesNotMatch(JSON.stringify(calls[1].args),/billing|voting|Pessoa de cobrança|Nome principal/);
  assert.equal(messages.length,1);assert.match(messages[0],/CONVITE INDIVIDUAL/);
  assert.doesNotMatch(messages[0],/Nome de outra casa|Pessoa de cobrança|Nome principal|Representante para votação/);
 }
});
