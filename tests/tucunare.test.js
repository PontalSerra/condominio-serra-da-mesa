import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {showTucunare,filmPreferences,bindFilmPreferences} from '../tucunare.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const app=read('app.js').toString();

test('171 · entrada autenticada nos perfis atuais e novos',async()=>{
 const code=app.slice(app.indexOf('async function playEntry('),app.indexOf('async function login(e)'));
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
 for(const arg of [{DEMO:true},{remoteUser:null}])assert.ok(!(await flow(arg)).includes('entrada'));
 for(const arg of [{registrationGate:{}},{collectorScreen:true},{signupCallback:true},{location:{hash:'#ronda'}}]){
  assert.deepEqual(await flow(arg),['entrada','login','tela','convite']);
 }
 const load=app.slice(app.indexOf('async function load(onEntry)'),app.indexOf('async function saveRow'));
 assert.equal(load.split('onEntry?.()').length,2);
 assert.ok(load.indexOf('remoteUser=session.user')<load.indexOf('onEntry?.()'));
 assert.ok(load.indexOf('onEntry?.()')<load.indexOf('if(rondaPermissions?.caretaker)'));
 for(const method of ['signup','signupCollector']){
  const start=app.indexOf('async function '+method+'(e)');
  assert.ok(start>0);
  assert.match(app.slice(start,app.indexOf('\n}',start)),/if\(\w+\.session\)[\s\S]*await loadWithEntry\(\)/);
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
  const data=read(scene==='entrada'?'assets/lago/entrada-174.mp4':'assets/lago/saida-168.mp4');
  assert.ok(data.length<1024*1024);
  for(const tag of ['ftyp','avc1','mp4a','moov','mdat'])assert.ok(data.includes(tag));
  assert.ok(data.indexOf('moov')<data.indexOf('mdat'));
 }
});
test('168 · som bloqueado, pular, falha, interrupção e economia de dados',async t=>{
 const storage=new Map(),btn={},skip={},enter={},video={pause(){},removeAttribute(){},load(){},
  async play(){if(!video.muted)throw Object.assign(Error(),{name:'NotAllowedError'});video.onplaying();}};
 let count=0;
 const box={classList:{add(){}},setAttribute(){},showModal(){this.open=true},close(){this.open=false},remove(){},
  querySelector:s=>s==='video'?video:s==='.film-sound'?btn:s==='.film-welcome'?enter:skip};
 const env={window:Object.assign(new EventTarget(),{matchMedia:()=>({matches:false})}),
  document:Object.assign(new EventTarget(),{body:{append(){count++}},createElement:()=>box}),
  navigator:{onLine:true,connection:{saveData:false}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
 for(const [name,value] of Object.entries(env)){
  const old=Object.getOwnPropertyDescriptor(globalThis,name);
  Object.defineProperty(globalThis,name,{configurable:true,value});
  t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name]);
 }
 const first=showTucunare('entrada');
 assert.match(box.innerHTML,/Bem-vindo ao[\s\S]*Pontal da Serra[\s\S]*Toque para entrar/);
 assert.equal(video.muted,false);
 enter.onclick();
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
 assert.equal(count,3);
 const watch={},note={};
 bindFilmPreferences({querySelector:s=>s==='[data-watch-film]'?watch:note});
 const manual=watch.onclick();
 skip.onclick();
 await manual;
 assert.equal(count,4);
 // Quando o navegador admite áudio, a primeira tentativa no iPhone também usa som.
 env.navigator.userAgent='iPhone';
 env.navigator.standalone=true;
 let plays=0;
 video.play=async()=>{plays++;video.onplaying();};
 for(const old of [null,'0','1']){
  storage.clear();
  if(old!==null){
   storage.set('pontal-filme-automatico',old);
   storage.set('pontal-filme-silencioso',old);
  }
  assert.match(filmPreferences(),/data-film-audio checked disabled/);
  assert.match(filmPreferences(),/data-auto-film checked disabled/);
  for(const scene of ['entrada','saida']){
   const before=count,previous=plays;
   enter.hidden=false;
   const auto=showTucunare(scene);
   assert.equal(count,before+1);
   if(scene==='entrada'){
    assert.equal(plays,previous);
    enter.onclick();
    assert.equal(enter.hidden,true);
    enter.onclick();
   }else assert.doesNotMatch(box.innerHTML,/Toque para entrar/);
   assert.equal(plays,previous+1);
   assert.ok(!video.muted&&!video.defaultMuted&&video.playsInline);
   assert.equal(btn.textContent,'Silenciar');
   btn.onclick();
   assert.equal(video.muted,true);
   assert.equal(btn.textContent,'Ativar som');
   assert.equal(storage.get('pontal-filme-silencioso')??null,old);
   assert.equal(video.src,scene==='entrada'?'assets/lago/entrada-174.mp4':'assets/lago/saida-168.mp4');
   skip.onclick();
   await auto;
  }
 }
 assert.equal(count,10);

});

test('169 · sessão lembrada após atualização e retorno pelo ícone sem disparos repetidos',async t=>{
 const boot=app.slice(app.indexOf('async function boot()'),app.indexOf('async function switchMyArea()'));
 assert.ok(boot.includes('directLink?load():loadWithEntry()'));
 assert.ok(!boot.includes("getEntriesByType"));
 assert.ok(boot.includes('!phoneStandalone()||!remoteUser||location.hash||registrationGate||modalOpen||dirtyForm()'));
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

test('173 · só o primeiro toque inicia a entrada com som, sem expirar a espera',async t=>{
 const calls=[],enter={},skip={},sound={},start={};
 const video={currentTime:0,readyState:4,paused:true,pause(){},removeAttribute(){},load(){},
  async play(){calls.push([this.currentTime,this.muted,this.defaultMuted]);this.onplaying();}};
 const controls={'video':video,'.film-welcome':enter,'.film-skip':skip,'.film-start':start,'.film-sound':sound};
 const dialog={classList:{add(){}},setAttribute(){},showModal(){this.open=true},close(){this.open=false},
  remove(){},querySelector:s=>controls[s]};
 const env={window:new EventTarget(),navigator:{onLine:true},
  document:Object.assign(new EventTarget(),{body:{append(){}},createElement:()=>dialog})};
 for(const [name,value] of Object.entries(env)){
  const old=Object.getOwnPropertyDescriptor(globalThis,name);
  Object.defineProperty(globalThis,name,{configurable:true,value});
  t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name]);
 }
 t.mock.timers.enable({apis:['setTimeout']});
 const skipped=showTucunare('entrada');
 skip.onclick();
 await skipped;
 assert.equal(calls.length,0);
 const entry=showTucunare('entrada');
 t.mock.timers.tick(15000);
 await Promise.resolve();
 assert.equal(dialog.open,true);
 assert.equal(calls.length,0);
 // Mesmo se o navegador silenciar a mídia durante a espera, o toque solicita som.
 video.defaultMuted=video.muted=true;
 enter.onclick();
 enter.onclick();
 assert.deepEqual(calls,[[0,false,false]]);
 video.onended();
 await entry;
 assert.equal(dialog.open,false);
 const replay=showTucunare('entrada',{manual:true});
 assert.doesNotMatch(dialog.innerHTML,/film-welcome/);
 assert.equal(calls.length,2);
 skip.onclick();
 await replay;
});

test('174 · transparência no último segundo com a tela pronta e liberação em caso de interrupção',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let reduce=false,box,video,skip,enter,draw;
 const win=Object.assign(new EventTarget(),{matchMedia:()=>({matches:reduce}),
  requestAnimationFrame(fn){draw=fn;return 1;},cancelAnimationFrame(){draw=null;}});
 const doc=Object.assign(new EventTarget(),{body:{append(){}},createElement(){
  const buttons={'.film-welcome':enter={},'.film-skip':skip={},'.film-sound':{},'.film-start':{},'.film-last-frame':{naturalWidth:544}};
  video={videoWidth:544,async play(){this.onplaying();},pause(){},load(){},removeAttribute(){}};
  box={style:{setProperty(k,v){this[k]=v;}},classList:new Set(),setAttribute(){},showModal(){this.open=true;},remove(){},close(){this.open=false;},
   querySelector:s=>s==='video'?video:buttons[s]};
  return box;
 }});
 for(const [key,value] of Object.entries({window:win,document:doc,navigator:{onLine:true}})){
  const previous=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>previous?Object.defineProperty(globalThis,key,previous):delete globalThis[key]);
 }
 const active=()=>box.classList.has('film-reveal');
 let notify;
 const pending=showTucunare('entrada',{menuReady:new Promise(r=>{notify=r;})});
 enter.onclick();video.onended();
 await Promise.resolve();
 assert.ok(box.open&&!active());
 notify(true);await pending;
 assert.ok(box.open&&active());
 assert.ok(box.classList.has('film-ended'));
 draw(0);draw(1500);
 assert.equal(Number(box.style.opacity),0.5);
 draw(3000);
 assert.equal(box.open,false);

 // A cena aparece por cima do menu enquanto o vídeo ainda está em movimento.
 const early=showTucunare('entrada',{menuReady:Promise.resolve(true)});
 enter.onclick();
 Object.assign(video,{duration:4.959,currentTime:3.4});
 video.ontimeupdate();await Promise.resolve();
 assert.ok(box.open&&!active());
 video.currentTime=4.02;
 video.ontimeupdate();await early;
 assert.ok(box.open&&active());
 assert.equal(video.ontimeupdate,null);
 draw(0);draw(1000);
 assert.ok(Number(box.style.opacity)>.7&&Number(box.style.opacity)<.8);
 // O relógio para no primeiro segundo se o vídeo ainda não terminou.
 draw(2000);
 video.onended();
 draw(3000);
 assert.ok(box.open&&Number(box.style.opacity)<.3);
 draw(3999);assert.ok(box.open);
 draw(4000);assert.ok(!box.open);
 assert.equal(draw,null);

 for(const action of ['skip','error','reduce','manual','saida','loginFailed','noFrame','timeout','hidden','tap','lateSkip','lostVideo']){
  reduce=action==='reduce';
  const film=showTucunare(action==='saida'?'saida':'entrada',{
   manual:action==='manual',menuReady:action==='loginFailed'?Promise.resolve(false):undefined
  });
  if(!['saida','manual'].includes(action))enter.onclick();
  if(action==='noFrame'||action==='lostVideo')video.videoWidth=0;
  if(action==='noFrame')box.querySelector('.film-last-frame').naturalWidth=0;
  if(action==='skip')skip.onclick();
  else if(action==='error')video.onerror();
  else if(action!=='loginFailed')video.onended();
  await film;
  if(['reduce','manual','timeout','hidden','tap','lateSkip','lostVideo'].includes(action)){
   assert.ok(active()&&box.open);
   if(action==='hidden')win.dispatchEvent(new Event('pagehide'));
   else if(action==='timeout')t.mock.timers.tick(5100);
   else if(action==='tap')box.onclick({target:box});
   else if(action==='lateSkip')skip.onclick();
   else{
    assert.ok(box.classList.has('film-ended'));
    draw(500);draw(2000);assert.equal(Number(box.style.opacity),0.5);
    draw(3500);
   }
  }else assert.equal(active(),false,action);
  assert.equal(box.open,false,action);
 }
});

test('176 · o quadro final da entrada acompanha a atualização do aplicativo',()=>{
 const src='assets/boas-vindas/tucunare-final.webp';
 const bytes=read(src);
 assert.equal(bytes.toString('ascii',8,12),'WEBP');
 assert.ok(bytes.length<100*1024);
 assert.ok(read('sw.js').toString().includes('./'+src));
 assert.ok(read('tucunare.js').toString().includes(src));
 const css=read('style.css').toString();
 assert.match(css,/\.tucunare-film::backdrop\{background:transparent\}/);
 assert.match(css,/\.film-ended \.film-last-frame\{\s*display:block/);
});
