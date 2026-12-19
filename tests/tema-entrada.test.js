import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const src=(await readFile(new URL('../temas.js',import.meta.url),'utf8')).replaceAll('export function','function');
function setup(value,fail=false){
 const selection={matches:()=>true,value:''},notice={},events={},store={pontal_theme:value};
 const addEventListener=(name,fn)=>{events[name]=fn};
 function open(){
  const document={hidden:false,documentElement:{dataset:{}},addEventListener,querySelectorAll:()=>[selection],querySelector:()=>notice};
  vm.runInNewContext(src+'\ninitTheme();',{document,window:{addEventListener},matchMedia:()=>({matches:true}),
   localStorage:{getItem:k=>store[k],setItem:(k,v)=>{if(fail)throw Error();store[k]=v}}});
  return document.documentElement.dataset;
 }
 return {open,events,selection,store,notice};
}
test('O modo do aparelho não substitui o tema escolhido ao sair, voltar ou reabrir',()=>{
 const d=setup(null);
 const ui=d.open();
 assert.equal(ui.theme,'dark');
 assert.equal(d.store.pontal_theme,null);
 for(const value of ['light','garden','sun','dark','light']){
  d.selection.value=value;
  d.events.input({target:d.selection});
  assert.equal(d.store.pontal_theme,value);
  assert.equal(d.open().theme,value);
  d.events.change({target:d.selection});
  assert.equal(d.notice.hidden,true);
 }
 d.store.pontal_theme='sun';
 d.events.pageshow();
 assert.equal(d.selection.value,'sun');
 d.store.pontal_theme='light';
 d.events.visibilitychange();
 assert.equal(d.selection.value,'light');
});
test('Quando a gravação está bloqueada, o aplicativo avisa e aplica o tema na sessão',()=>{
 const d=setup(null,true),ui=d.open();
 d.selection.value='garden';d.events.change({target:d.selection});
 assert.equal(ui.theme,'garden');
 assert.equal(d.notice.hidden,false);
 assert.match(d.notice.textContent,/salvar/);
});
