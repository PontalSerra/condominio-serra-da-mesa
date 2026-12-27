import test from 'node:test';import assert from 'node:assert/strict';import {watchUpdates} from '../atualizacoes.js';
function fixture(controller={}){const callbacks={},events={},elements=new Map();let dirty=false,confirms=0,reloads=0,accepted=false,posted=0,updated=0;const node=()=>({children:[],setAttribute(){},replaceChildren(){this.children=[];},append(...c){this.children.push(...c);}});const doc={body:{appendChild(n){elements.set(n.id,n);}},querySelector:()=>dirty?{}:null,getElementById:id=>elements.get(id),createElement:()=>node(),addEventListener:(k,fn)=>callbacks[k]=fn};const waiting={postMessage:()=>posted++},registration={waiting,update:async()=>updated++,addEventListener:()=>{}};const nav={onLine:true,serviceWorker:{controller,addEventListener:(k,fn)=>events[k]=fn,register:async()=>registration}};const win={location:{protocol:'https:',reload:()=>reloads++},confirm:()=>{confirms++;return accepted;},addEventListener:(k,fn)=>events[k]=fn};const notices=[],updater=watchUpdates({navigator:nav,document:doc,window:win,notify:s=>notices.push(s)});return {updater,events,callbacks,nav,registration,elements,notices,setDirty:v=>dirty=v,accept:v=>accepted=v,stats:()=>({confirms,reloads,posted,updated})};}
test('atualização permite cancelar campos não salvos e aplica só com uma confirmação',async()=>{const f=fixture();await f.updater.start();assert.ok(f.elements.get('app-update'));f.setDirty(true);f.updater.apply();assert.equal(f.stats().posted,0);f.accept(true);f.updater.apply();assert.equal(f.stats().posted,1);f.events.controllerchange();assert.equal(f.stats().reloads,1);assert.equal(f.stats().confirms,2);});
test('atualização externa não descarta formulário aberto',async()=>{const f=fixture();await f.updater.start();f.setDirty(true);f.events.controllerchange();assert.equal(f.stats().reloads,0);assert.match(f.elements.get('app-update').children[0].textContent,/outra janela/);});
test('verificação sem conexão não dispara atualização nem remove dados',async()=>{const f=fixture();await f.updater.start();f.nav.onLine=false;await f.updater.check();assert.equal(f.stats().updated,0);assert.match(f.notices[0],/Conecte-se/);});

test('175 · primeira instalação não repete a entrada e a próxima troca recarrega',async()=>{
 const f=fixture(null);
 f.registration.waiting=null;
 await f.updater.start();
 f.nav.serviceWorker.controller={};
 f.events.controllerchange();
 assert.equal(f.stats().reloads,0);
 assert.equal(f.elements.has('app-update'),false);
 f.nav.serviceWorker.controller={};
 f.events.controllerchange();
 assert.equal(f.stats().reloads,1);
});
test('175 · uma atualização aceita é aplicada até em aba aberta sem controlador',async()=>{
 const f=fixture(null);
 await f.updater.start();
 f.updater.apply();
 f.nav.serviceWorker.controller={};
 f.events.controllerchange();
 assert.equal(f.stats().reloads,1);
});
test('a primeira instalação não oferece uma atualização inexistente enquanto aguarda ativação',async()=>{
 const f=fixture(null);
 f.registration.active=null;
 await f.updater.start();
 assert.equal(f.elements.has('app-update'),false);
 f.registration.active={};
 await f.updater.check();
 assert.equal(f.elements.has('app-update'),true);
});
