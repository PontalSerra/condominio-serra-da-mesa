import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {showTucunare,filmPreferences,bindFilmPreferences} from '../tucunare.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const app=read('app.js').toString();

test('168 · sequência de entrada, sessão ausente e cadastro pendente',async()=>{
 const code=app.slice(app.indexOf('async function playEntry()'),app.indexOf('async function login(e)'));
 async function flow(changes={}){
  const log=[];
  const env={DEMO:false,remoteUser:{},registrationGate:null,collectorScreen:false,signupCallback:false,location:{hash:''},
   load:async onEntry=>{onEntry();return true;},showTucunare:async s=>log.push(s),appUsage:{record:s=>log.push(s)},
   render:()=>log.push('tela'),invitePhone:()=>log.push('convite'),...changes};
  await new Function(...Object.keys(env),code+';return afterSignIn()')(...Object.values(env));
  return log;
 }
 assert.deepEqual(await flow(),['entrada','login','tela','convite']);
 assert.deepEqual(await flow({load:async()=>false}),[]);
 for(const arg of [{DEMO:true},{remoteUser:null},{registrationGate:{}},{collectorScreen:true},{signupCallback:true},{location:{hash:'#ronda'}}]){
  assert.ok(!(await flow(arg)).includes('entrada'));
 }
});
test('168 · a saída vem depois da desconexão e a mídia fica fora da instalação',()=>{
 const out=app.slice(app.indexOf('async function signOutCurrent()'),app.indexOf('function stopActiveCamera()'));
 const steps=['await sb.auth.signOut','if(result.error)throw','remoteUser=null','renderLogin()', "showTucunare('saida')"];
 let pos=-1;
 for(const step of steps){const next=out.indexOf(step);assert.ok(next>pos,step);pos=next;}
 const sw=read('sw.js').toString();
 assert.ok(sw.includes('./tucunare.js'));
 assert.ok(!sw.includes('assets/lago/'));
 for(const scene of ['entrada','saida']){
  const data=read('assets/lago/'+scene+'-168.mp4');
  assert.ok(data.length<1024*1024);
  for(const tag of ['ftyp','avc1','mp4a','moov','mdat'])assert.ok(data.includes(tag));
  assert.ok(data.indexOf('moov')<data.indexOf('mdat'));
 }
});
test('168 · som bloqueado, pular, falha, interrupção e economia de dados',async t=>{
 const storage=new Map(),btn={},skip={},video={pause(){},removeAttribute(){},load(){},
  async play(){if(!video.muted)throw Object.assign(Error(),{name:'NotAllowedError'});video.onplaying();}};
 let count=0;
 const box={classList:{add(){}},setAttribute(){},showModal(){this.open=true},close(){this.open=false},remove(){},
  querySelector:s=>s==='video'?video:s==='.film-sound'?btn:skip};
 const env={window:Object.assign(new EventTarget(),{matchMedia:()=>({matches:false})}),
  document:Object.assign(new EventTarget(),{body:{append(){count++}},createElement:()=>box}),
  navigator:{onLine:true,connection:{saveData:false}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
 for(const [name,value] of Object.entries(env)){
  const old=Object.getOwnPropertyDescriptor(globalThis,name);
  Object.defineProperty(globalThis,name,{configurable:true,value});
  t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name]);
 }
 const first=showTucunare('entrada');
 await Promise.resolve();
 assert.equal(video.muted,true);
 assert.equal(btn.textContent,'Ativar som');
 await showTucunare('saida');
 assert.equal(count,1);
 skip.onclick();
 await first;
 assert.equal(box.open,false);
 const second=showTucunare('saida');
 video.onerror();
 await second;
 assert.equal(box.open,false);
 const third=showTucunare('entrada');
 env.window.dispatchEvent(new Event('pagehide'));
 await third;
 assert.equal(box.open,false);
 env.navigator.connection.saveData=true;
 await showTucunare('entrada');
 env.navigator.connection.saveData=false;
 env.navigator.onLine=false;
 await showTucunare('saida');
 env.navigator.onLine=true;
 env.window.matchMedia=()=>({matches:true});
 await showTucunare('entrada');
 assert.equal(count,3);
 // Movimento reduzido mantém a abertura estática até uma escolha explícita.
 const enabled={checked:false},watch={},note={};
 bindFilmPreferences({querySelector:s=>s==='[data-auto-film]'?enabled:s==='[data-watch-film]'?watch:note});
 assert.match(note.textContent,/Reduzir Movimento/);
 assert.ok(!filmPreferences().includes('checked'));
 env.navigator.userAgent='iPhone';
 const manual=watch.onclick();
 skip.onclick();
 await manual;
 assert.equal(count,4);
 assert.ok(!filmPreferences().includes('checked'));
 enabled.checked=true;
 enabled.onchange();
 assert.match(filmPreferences(),/checked/);
 const auto=showTucunare('entrada');
 assert.ok(video.muted&&video.defaultMuted&&video.autoplay&&video.playsInline);
 skip.onclick();
 await auto;
 assert.equal(count,5);
 enabled.checked=false;
 enabled.onchange();
 await showTucunare('saida');
 assert.equal(count,5);
});

test('169 · sessão lembrada após atualização e retorno pelo ícone sem disparos repetidos',async t=>{
 const boot=app.slice(app.indexOf('async function boot()'),app.indexOf('async function switchMyArea()'));
 assert.ok(boot.includes('location.hash?load():loadWithEntry()'));
 assert.ok(!boot.includes("getEntriesByType"));
 assert.ok(boot.includes('!phoneStandalone()||!remoteUser||location.hash||modalOpen||dirtyForm()'));
 const win=new EventTarget(),doc=Object.assign(new EventTarget(),{hidden:false});
 for(const [key,value] of Object.entries({window:win,document:doc})){
  const old=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key]);
 }
 const {watchTucunareReturn}=await import('../tucunare.js?retorno');
 let n=0;
 watchTucunareReturn(()=>n++);
 const visible=hidden=>{doc.hidden=hidden;doc.dispatchEvent(new Event('visibilitychange'));};
 visible(false);
 assert.equal(n,0);
 visible(true);
 visible(false);
 visible(false);
 assert.equal(n,1);
 win.dispatchEvent(new Event('pagehide'));
 win.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));
 visible(false);
 assert.equal(n,2);
});
