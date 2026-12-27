import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {solarTimes} from '../temas.js';
const src=(await readFile(new URL('../temas.js',import.meta.url),'utf8')).replaceAll('export function','function');
const noon=Date.parse('2026-12-23T15:00:00Z');
function setup(value,fail=false,mode){
 const selection={matches:s=>s==='[data-theme-select]',value:''};
 const lighting={matches:s=>s==='[data-lighting-select]',value:''};
 const notice={},cycle={},events={},store={pontal_theme:value,pontal_lighting:mode};
 const addEventListener=(name,fn)=>{events[name]=fn};
 let now=noon,timer;
 const document={hidden:false,documentElement:{dataset:{}},addEventListener,
  querySelectorAll:s=>({'[data-theme-select]':[selection],'[data-lighting-select]':[lighting],'[data-theme-notice]':[notice],'[data-lighting-cycle]':[cycle]})[s]||[]};
 function open(){
  timer=null;
  return vm.runInNewContext(src+'\ninitTheme();themeMenu;',{document,window:{addEventListener},
   Date:class extends Date {static now(){return now;}},
   setTimeout(fn,delay){assert.ok(delay>0);return timer={fn,at:now+delay};},
   clearTimeout(){timer=null;},
   localStorage:{getItem:k=>store[k],setItem:(k,v)=>{if(fail===true||fail===k)throw Error();store[k]=v}}});
 }
 const menu=open();
 return {open,menu,events,selection,lighting,cycle,store,notice,document,ui:document.documentElement.dataset,
  next:()=>timer?.at,at(time){now=time;if(timer&&timer.at<=time)timer.fn();},
  mode(v){lighting.value=v;events.input({target:lighting});events.change({target:lighting});},
  choose(v){selection.value=v;events.input({target:selection});events.change({target:selection});}};
}
const themes=['light','dark','sun','garden','retro','future'];
test('Futurístico aparece após Retrô e tem iluminação automática por padrão',()=>{
 const d=setup('future');
 const menu=d.menu().match(/<select data-theme-select[^>]*>(.*?)<\/select>/s)[1];
 assert.deepEqual(Array.from(menu.matchAll(/<option value="([^"]+)"/g),item=>item[1]),themes);
 assert.match(menu,/<option value="future" selected>Futurístico<\/option>/);
 assert.equal(d.lighting.value,'auto');
});
test('Cada tema conserva a identidade ao anoitecer e amanhecer, com a página aberta',()=>{
 const {sunset}=solarTimes(noon),tomorrow=solarTimes(noon+86400000);
 for(const value of [...themes,null,'auto','inválido']){
  const d=setup(value);
  const theme=themes.includes(value)?value:'sun';
  assert.equal(d.next(),sunset);
  assert.match(d.menu(),/value="auto" selected/);
  assert.equal(d.menu().match(/value="auto"/g).length,1);
  for(const [time,mode] of [[sunset-1,'day'],[sunset,'night'],[tomorrow.sunrise-1,'night'],[tomorrow.sunrise,'day']]){
   d.at(time);
   assert.equal(d.ui.theme,theme);
   assert.equal(d.ui.lighting,mode);
   assert.equal(d.selection.value,theme);
   assert.equal(d.lighting.value,'auto');
   assert.match(d.cycle.textContent,mode==='day'?/diurna/:/noturna/);
  }
  assert.equal(d.next(),tomorrow.sunset);
  assert.equal(d.store.pontal_theme,value);
  assert.equal(d.store.pontal_lighting,undefined);
 }
});
test('Referência do Pontal em UTC no verão, no inverno e em 29/02',()=>{
 for(const [date,rise,set] of [['2026-12-23','08:43','21:41'],['2026-06-21','09:36','20:53'],['2028-02-29','09:14','21:38']]){
  const {sunrise,sunset}=solarTimes(Date.parse(date));
  assert.ok(Math.abs(sunrise-Date.parse(date+'T'+rise+'Z'))<120000);
  assert.ok(Math.abs(sunset-Date.parse(date+'T'+set+'Z'))<120000);
 }
});
test('Iluminação fixa sobrevive à mudança de tema e à reabertura no dia seguinte',()=>{
 for(const mode of ['day','night'])for(const value of themes){
  const d=setup(null);
  d.mode(mode);d.choose(value);
  assert.equal(d.cycle.hidden,true);
  assert.equal(d.next(),undefined);
  d.at(solarTimes(noon+86400000).sunset);
  d.open();
  assert.equal(d.ui.theme,value);assert.equal(d.ui.lighting,mode);
  assert.equal(d.next(),undefined);
  d.mode('auto');d.open();
  assert.equal(d.ui.lighting,'night');assert.equal(d.ui.theme,value);
  assert.equal(d.store.pontal_lighting,'auto');assert.equal(d.cycle.hidden,false);
  assert.ok(d.next());
 }
});
test('Retoma após suspensão e reage à troca em outra aba e à limpeza da preferência',()=>{
 const d=setup('retro',false,'inválida');
 d.document.hidden=true;d.events.visibilitychange();assert.equal(d.next(),undefined);
 d.at(solarTimes(noon+86400000).sunset);d.document.hidden=false;d.events.visibilitychange();
 assert.equal(d.ui.theme,'retro');assert.equal(d.ui.lighting,'night');assert.ok(d.next());
 d.store.pontal_lighting='day';d.events.storage({key:'pontal_lighting'});
 assert.equal(d.ui.lighting,'day');assert.equal(d.next(),undefined);
 d.store.pontal_theme='light';d.events.storage({key:'pontal_theme'});assert.equal(d.ui.theme,'light');
 delete d.store.pontal_theme;delete d.store.pontal_lighting;d.events.storage({key:null});
 assert.equal(d.ui.theme,'sun');assert.equal(d.ui.lighting,'night');
});
test('A falha de gravação de uma preferência não invalida a outra',()=>{
 for(const key of ['pontal_theme','pontal_lighting',true]){
  const d=setup('light',key);
  d.mode('night');d.choose('garden');d.events.pageshow();
  assert.equal(d.ui.theme,'garden');assert.equal(d.ui.lighting,'night');
  assert.equal(d.notice.hidden,false);assert.match(d.notice.textContent,/salvar/);
  assert.match(d.menu(),/salvar/);
  d.open();assert.equal(d.ui.theme,key==='pontal_lighting'?'garden':'light');
  assert.equal(d.ui.lighting,key==='pontal_theme'?'night':'day');
 }
});

test('A capa diurna e noturna da pescaria entra uma única vez no pacote sem rede',async()=>{
 const sw=await readFile(new URL('../sw.js',import.meta.url),'utf8');
 const files=JSON.parse(sw.match(/const STATIC=(\[[^\]]+\])/)[1].replaceAll("'",'"'));
 const css=await readFile(new URL('../futuro.css',import.meta.url),'utf8');
 const vista='assets/futuro/pontal-2150.webp';
 assert.ok(files.includes('./futuro.css'));
 assert.deepEqual(files.filter(file=>file.startsWith('./assets/futuro/')),['./'+vista]);
 assert.ok(css.includes(vista));
 assert.doesNotMatch(css,/assets\/futuro\/.*\.svg/);
 const image=await readFile(new URL('../'+vista,import.meta.url));
 assert.equal(image.toString('ascii',0,4),'RIFF');
 assert.equal(image.toString('ascii',8,12),'WEBP');
});

test('Retrô, iluminação e Futurístico usam as mesmas folhas de tela no aplicativo e na demonstração',async()=>{
 for(const page of ['index.html','demonstracao.html']){
  const html=await readFile(new URL('../'+page,import.meta.url),'utf8');
  assert.match(html,/<link rel="stylesheet" href="retro\.css" media="screen">/);
  assert.ok(html.indexOf('href="retro.css"')>html.indexOf('href="style.css"'));
  assert.match(html,/<link rel="stylesheet" href="iluminacao\.css" media="screen">/);
  assert.ok(html.indexOf('href="iluminacao.css"')>html.indexOf('href="retro.css"'));
  assert.match(html,/<link rel="stylesheet" href="futuro\.css" media="screen">/);
  assert.ok(html.indexOf('href="futuro.css"')>html.indexOf('href="iluminacao.css"'));
 }
});
