import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installPlatform,installedAsApp,canInvite,illustratedSteps,mobileSteps,INSTALL_SKIP_KEY} from '../instalacao-facil.js';
import {usageGroup,usageReportHtml} from '../uso-temporario.js';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const flow=app.slice(app.indexOf('function phonePlatform()'),app.indexOf('function showInstallInstructions()'));
function device(ua,options={}){
 const map=new Map(),modals=[];
 let prompts=0;
 const env={DEMO:false,role:'owner',collectorScreen:false,registrationGate:null,currentOwnerId:1,remoteUser:{id:'exemplo'},myProfile:{full_name:'TESTE EXEMPLO'},profileRequired:false,identityRequired:false,ranchRequired:false,
 navigator:{userAgent:ua},window:{matchMedia:()=>({matches:false})},location:{href:'https://example.test/pontal/?codigo=privado#x'},
 localStorage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)},$:()=>({}),showModal:(t,b)=>modals.push(b),hideModal:()=>{},message:()=>{},h:String,updates:{hasInstallPrompt:()=>false,install:()=>{prompts++}},
 canInvite,installPlatform,installedAsApp,illustratedSteps,mobileSteps,INSTALL_SKIP_KEY,...options};
 const run=()=>new Function(...Object.keys(env),flow+'; return {invitePhone,installAfterSignup,startPhoneInstall,rememberInstall}')(...Object.values(env));
 return {run,modals,map,prompts:()=>prompts};
}
test('Cadastro, senha, chave e sessão retomada usam o mesmo convite',()=>{
 const login=app.slice(app.indexOf('async function login(e)'),app.indexOf('async function login(e)')+1000);
 const key=app.slice(app.indexOf('async function passkeyLogin()'),app.indexOf('async function activatePasskey()'));
 assert.match(login,/signInWithPassword[\s\S]*await afterSignIn\(\)/);
 assert.match(key,/signInPasskey[\s\S]*await afterSignIn\(\)/);
 assert.match(app,/await loadWithEntry\(\);\s*if\(ok===false\)return;\s*void appUsage.record\('login'\);\s*render\(\);\s*invitePhone\(\)/);
 assert.match(app,/showRonda\(\);else invitePhone\(\)/);
 const d=device('iPhone Safari/604');d.run().installAfterSignup();
 assert.match(d.modals[0],/Teste!/);assert.match(d.modals[0],/Instalar agora/);
 assert.match(d.modals[0],/Fazer depois/);assert.doesNotMatch(d.modals[0],/Android/);
 d.run().invitePhone();assert.equal(d.modals.length,1);
 d.map.set(INSTALL_SKIP_KEY+'.shown.exemplo',Date.now()-86400001);
 d.run().invitePhone();assert.equal(d.modals.length,2);
 d.run().rememberInstall();d.map.delete(INSTALL_SKIP_KEY+'.shown.exemplo');
 d.run().invitePhone();assert.equal(d.modals.length,2);
});
test('Sem convite no computador, no app, em cadastros pendentes ou perfis de serviço',()=>{
 for(const opt of [{role:'admin'},{collectorScreen:true},{registrationGate:{}},{profileRequired:true},{identityRequired:true},{ranchRequired:true},{navigator:{userAgent:'Windows'}},{remoteUser:null},{localStorage:{getItem(){return '1'}}}]){
  const d=device('Android',opt);d.run().invitePhone();assert.equal(d.modals.length,0);
 }
});
test('Aplicativo aberto pelo ícone não repete o convite e permite concluir',()=>{
 for(const opt of [{navigator:{userAgent:'iPhone',standalone:true}},{window:{matchMedia:()=>({matches:true})}}]){
  const d=device('Android',opt);d.run().invitePhone();
  assert.equal(d.modals.length,1);assert.match(d.modals[0],/>Concluir</);assert.doesNotMatch(d.modals[0],/Instalar agora/);
 }
});
test('WhatsApp, iPhone e Chrome recebem instruções próprias e endereço sem convite',async()=>{
 for(const [ua,kind] of [['iPhone WhatsApp','ios'],['Android WhatsApp','android'],['iPhone Safari/604','ios'],['Android Chrome/130','android']]){
  const d=device(ua);await d.run().startPhoneInstall(kind);
  const body=d.modals[0];assert.match(body,/<svg/);assert.match(body,kind==='ios'?/Safari/:/Chrome/);
  assert.doesNotMatch(body,/privado|#x/);
  if(ua.includes('WhatsApp'))assert.ok(body.includes('data-text="https://example.test/pontal/"'));
  else assert.doesNotMatch(body,/Copiar endereço/);
 }
});
test('Confirmação Android exige toque e falha abre guia',async()=>{
 let count=0;
 const d=device('Android Chrome/130',{updates:{hasInstallPrompt:()=>true,install:async()=>{count++}}});
 const f=d.run();f.invitePhone();assert.equal(count,0);await f.startPhoneInstall('android');assert.equal(count,1);
 const other=device('Android Chrome/130',{updates:{hasInstallPrompt:()=>true,install:async()=>{throw Error()}}});
 await other.run().startPhoneInstall('android');assert.match(other.modals[0],/Chrome/);
});
test('Painel separa por conta e não expõe o indicador fora do painel técnico',()=>{
 const accounts=[{used_mobile_app:true},{used_mobile_app:false,last_activity:'2026-12-16T03:00:00Z'},{used_mobile_app:false,last_activity:'2026-12-16T02:59:59Z'},{used_mobile_app:false,last_activity:null}];
 assert.deepEqual(accounts.map(usageGroup),['confirmed','access','waiting','waiting']);
 const html=usageReportHtml({accounts},String);
 assert.match(html,/1 de 4 contas/);assert.match(html,/2<\/strong> sem acesso/);assert.match(html,/1<\/strong> com acesso sem confirmação/);
 assert.doesNotMatch(usageReportHtml({accounts:[{used_mobile_app:null}]},String),/uso pelo ícone|Instalação confirmada/i);
});

test('Ações do convite e do tutorial disponíveis sem permissão administrativa',()=>{
 const allowed=app.match(/const readActions=\[([^\]]+)\]/)[1].split(',').map(x=>x.replaceAll("'",""));
 for(const action of ['installapp','phone-already','closemodal','copy'])assert.ok(allowed.includes(action),action);
 assert.ok(allowed.includes('finish-setup'));
 assert.match(app,/case 'phone-already':rememberInstall\(\);if\(pendingSetup\(\)\)finishSetupDialog\(\);else hideModal\(\);break/);
 assert.match(app,/case 'finish-setup':if\(installedHere\|\|phoneStandalone\(\)\)/);
});

test('Android: adiar ou aceitar o pedido sem confirmação ainda não conclui a instalação',async()=>{
 for(const outcome of ['dismissed','accepted']){
  const d=device('Android Chrome/130',{updates:{hasInstallPrompt:()=>true,install:async()=>({outcome})}});
  const f=d.run();f.installAfterSignup();await f.startPhoneInstall('android');
  assert.equal(d.map.get(INSTALL_SKIP_KEY+'.pending.exemplo'),'1');
  assert.equal(d.map.has(INSTALL_SKIP_KEY+'.installed'),false);
  assert.doesNotMatch(d.modals.join(''),/>Concluir</);
 }
});
