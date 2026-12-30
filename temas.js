const themes={light:'Claro',dark:'Escuro',sun:'Sol',garden:'Jardim',retro:'Retrô',future:'Futurístico'};
const lightingModes={auto:'Automática',day:'Diurna',night:'Noturna'};
const themeKey='pontal_theme', lightingKey='pontal_lighting';
const storageWarning='Não foi possível salvar a escolha neste aparelho. Ela vale até fechar a página.';
const unsaved=new Set();
let theme='sun', lighting='auto', applied='day', timer;

// Mesmo ponto do mapa público do Pontal em whatsapp-batch/atendimento.js.
// Aproximação NOAA (https://gml.noaa.gov/grad/solcalc/solareqns.PDF).
// Em Goiás os dois eventos caem no mesmo dia UTC, mesmo nos solstícios.
const day=86400000, radians=Math.PI/180;
const latitude=-14.2993753*radians, longitude=-48.2711598;
export function solarTimes(time){
 const midnight=Math.floor(time/day)*day;
 const year=new Date(midnight).getUTCFullYear();
 const start=Date.UTC(year,0,1);
 const angle=2*Math.PI*(midnight-start)/(Date.UTC(year+1,0,1)-start);
 const {sin,cos,tan,acos}=Math;
 const equation=229.18*(0.000075+0.001868*cos(angle)-0.032077*sin(angle)
   -0.014615*cos(2*angle)-0.040849*sin(2*angle));
 const declination=0.006918-0.399912*cos(angle)+0.070257*sin(angle)
   -0.006758*cos(2*angle)+0.000907*sin(2*angle)-0.002697*cos(3*angle)+0.00148*sin(3*angle);
 const noon=720-4*longitude-equation;
 const halfDay=4*acos(cos(90.833*radians)/(cos(latitude)*cos(declination))
   -tan(latitude)*tan(declination))/radians;
 return {sunrise:midnight+Math.round((noon-halfDay)*60000),sunset:midnight+Math.round((noon+halfDay)*60000)};
}

function saved(key,choices,fallback){
 try{
  const value=localStorage.getItem(key);
  return Object.hasOwn(choices,value)?value:fallback;
 }catch{return fallback;}
}

function save(key,value){
 try{
  localStorage.setItem(key,value);
  unsaved.delete(key);
 }catch{unsaved.add(key);}
}
function cycleText(){
 return 'Agora a iluminação é '+lightingModes[applied].toLowerCase()+'. Muda ao nascer e ao pôr do sol no Pontal.';
}

function displayTheme(){
 clearTimeout(timer);
 applied=lighting;
 if(lighting==='auto'){
  const now=Date.now();
  const {sunrise,sunset}=solarTimes(now);
  applied=now>=sunrise&&now<sunset?'day':'night';
  const next=now<sunrise?sunrise:now<sunset?sunset:solarTimes(now+day).sunrise;
  if(!document.hidden)timer=setTimeout(displayTheme,next-now);
 }
 const root=document.documentElement.dataset;
 root.theme=theme;
 root.lighting=applied;
 root.lightingMode=lighting;
 for(const [selector,value] of [['[data-theme-select]',theme],['[data-lighting-select]',lighting]]){
  for(const menu of document.querySelectorAll(selector))if(menu.value!==value)menu.value=value;
 }
 for(const cycle of document.querySelectorAll('[data-lighting-cycle]')){
  cycle.hidden=lighting!=='auto';
  cycle.textContent=cycleText();
 }
 for(const note of document.querySelectorAll('[data-retro-note]'))note.hidden=theme!=='retro'||unsaved.size>0;
 for(const notice of document.querySelectorAll('[data-theme-notice]')){
  notice.hidden=unsaved.size===0;
  notice.textContent=unsaved.size?storageWarning:'';
 }
}

export function useTheme(value){
 theme=Object.hasOwn(themes,value)?value:'sun';
 save(themeKey,theme);
 displayTheme();
 return theme;
}
export function useLighting(value){
 lighting=Object.hasOwn(lightingModes,value)?value:'auto';
 save(lightingKey,lighting);
 displayTheme();
 return lighting;
}
function options(choices,current){
 return Object.entries(choices).map(([id,label])=>`<option value="${id}"${id===current?' selected':''}>${label}</option>`).join('');
}
export function themeMenu(){
 return `<div class="theme-preferences no-print">
 <label class="theme-menu"><span>Tema</span><select data-theme-select>${options(themes,theme)}</select></label>
 <label class="theme-menu"><span>Iluminação</span><select data-lighting-select>${options(lightingModes,lighting)}</select></label>
 <div class="mini muted theme-cycle" data-lighting-cycle role="status" ${lighting==='auto'?'':'hidden'}>${cycleText()}</div>
 <div data-retro-note ${theme==='retro'&&!unsaved.size?'':'hidden'}>A escolha fica neste aparelho. Para mudar, toque em A+ no Início.</div>
 <span role="status" data-theme-notice ${unsaved.size?'':'hidden'}>${unsaved.size?storageWarning:''}</span></div>`;
}
export function initTheme(){
 function select({target}){
  if(target.matches('[data-theme-select]')&&theme!==target.value)useTheme(target.value);
  else if(target.matches('[data-lighting-select]')&&lighting!==target.value)useLighting(target.value);
 }
 function resume(){
  // O antigo “auto” usava Sol de dia. Conserve a identidade visual nos dois períodos.
  if(!unsaved.has(themeKey))theme=saved(themeKey,themes,'sun');
  if(!unsaved.has(lightingKey))lighting=saved(lightingKey,lightingModes,'auto');
  displayTheme();
 }
 document.addEventListener('input',select);
 document.addEventListener('change',select);
 window.addEventListener('pageshow',resume);
 window.addEventListener('storage',e=>{
  if(e.key===null)unsaved.clear();
  else if(e.key===themeKey||e.key===lightingKey)unsaved.delete(e.key);
  else return;
  resume();
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else resume();});
 resume();
}
