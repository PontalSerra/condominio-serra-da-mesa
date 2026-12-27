import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {solarTimes} from '../temas.js';
const src=(await readFile(new URL('../temas.js',import.meta.url),'utf8')).replaceAll('export function','function');
const noon=Date.parse('2026-12-23T15:00:00Z');
function setup(value,fail=false){
 const selection={matches:()=>true,value:''},notice={},events={},store={pontal_theme:value};
 const addEventListener=(name,fn)=>{events[name]=fn};
 let now=noon,timer;
 const document={hidden:false,documentElement:{dataset:{}},addEventListener,
  querySelectorAll:s=>s==='[data-theme-select]'?[selection]:[notice]};
 function open(){
  timer=null;
  return vm.runInNewContext(src+'\ninitTheme();themeMenu;',{document,window:{addEventListener},
   Date:class extends Date {static now(){return now;}},
   setTimeout(fn,delay){assert.ok(delay>0);return timer={fn,at:now+delay};},
   clearTimeout(){timer=null;},
   localStorage:{getItem:k=>store[k],setItem:(k,v)=>{if(fail)throw Error();store[k]=v}}});
 }
 const menu=open();
 return {open,menu,events,selection,store,notice,document,ui:document.documentElement.dataset,
  next:()=>timer?.at,at(time){now=time;if(timer&&timer.at<=time)timer.fn();},
  choose(v){selection.value=v;events.input({target:selection});events.change({target:selection});}};
}
test('Sol e Escuro mudam no instante previsto, inclusive no dia seguinte, sem gravar tema fixo',()=>{
 const {sunrise,sunset}=solarTimes(noon);
 const tomorrow=solarTimes(noon+86400000);
 const d=setup(null);
 assert.equal(d.ui.theme,'sun');
 assert.equal(d.selection.value,'auto');
 assert.match(d.menu(),/value="auto" selected/);
 assert.equal(d.next(),sunset);
 for(const [time,theme] of [[sunset-1,'sun'],[sunset,'dark'],[tomorrow.sunrise-1,'dark'],[tomorrow.sunrise,'sun']]){
  d.at(time);assert.equal(d.ui.theme,theme);assert.equal(d.selection.value,'auto');
 }
 assert.equal(d.next(),tomorrow.sunset);
 assert.equal(d.store.pontal_theme,null);
 assert.ok(sunrise<noon);
});
test('Referência do Pontal em UTC no verão, no inverno e em 29/02',()=>{
 for(const [date,rise,set] of [['2026-12-23','08:43','21:41'],['2026-06-21','09:36','20:53'],['2028-02-29','09:14','21:38']]){
  const {sunrise,sunset}=solarTimes(Date.parse(date));
  assert.ok(Math.abs(sunrise-Date.parse(date+'T'+rise+'Z'))<120000);
  assert.ok(Math.abs(sunset-Date.parse(date+'T'+set+'Z'))<120000);
 }
});
test('Respeita preferências antigas e novas até voltar ao automático',()=>{
 for(const value of ['light','garden','retro','sun','dark']){
  const d=setup(value);
  assert.equal(d.ui.theme,value);
  assert.equal(d.next(),undefined);
  d.choose('auto');assert.equal(d.ui.theme,'sun');
  d.at(solarTimes(noon).sunset);
  assert.equal(d.ui.theme,'dark');
  d.choose(value);assert.equal(d.next(),undefined);
  d.open();assert.equal(d.ui.theme,value);
  assert.equal(d.store.pontal_theme,value);assert.equal(d.notice.hidden,true);
  d.choose('auto');d.open();assert.equal(d.selection.value,'auto');assert.equal(d.ui.theme,'dark');
 }
});
test('Retoma após suspensão e reage à troca em outra aba e à limpeza da preferência',()=>{
 const d=setup('inválido');
 d.document.hidden=true;d.events.visibilitychange();assert.equal(d.next(),undefined);
 d.at(solarTimes(noon+86400000).sunset);d.document.hidden=false;d.events.visibilitychange();
 assert.equal(d.ui.theme,'dark');assert.ok(d.next());
 d.store.pontal_theme='sun';d.events.pageshow();assert.equal(d.selection.value,'sun');
 d.store.pontal_theme='light';d.events.storage({key:'pontal_theme'});assert.equal(d.ui.theme,'light');
 delete d.store.pontal_theme;d.events.storage({key:null});assert.equal(d.ui.theme,'dark');
});
test('Quando a gravação está bloqueada, avisa e mantém a escolha na sessão',()=>{
 const d=setup('light',true);
 d.choose('garden');d.events.pageshow();
 assert.equal(d.ui.theme,'garden');assert.equal(d.notice.hidden,false);
 assert.match(d.notice.textContent,/salvar/);
});

test('Retrô tem a mesma folha de estilo de tela no aplicativo e na demonstração',async()=>{
 for(const page of ['index.html','demonstracao.html']){
  const html=await readFile(new URL('../'+page,import.meta.url),'utf8');
  assert.match(html,/<link rel="stylesheet" href="retro\.css" media="screen">/);
  assert.ok(html.indexOf('href="retro.css"')>html.indexOf('href="style.css"'));
 }
});
