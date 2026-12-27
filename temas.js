const themes={auto:'Automático',light:'Claro',dark:'Escuro',sun:'Sol',garden:'Jardim',retro:'Retrô'};
const key='pontal_theme';
const storageWarning='O tema foi aplicado, mas este aparelho não conseguiu salvar a escolha.';
let preference='auto', timer, unsaved=false;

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

function savedTheme(){
 try{
  const value=localStorage.getItem(key);
  if(Object.hasOwn(themes,value))return value;
 }catch{}
 return 'auto';
}

function displayTheme(){
 clearTimeout(timer);
 let applied=preference;
 if(preference==='auto'){
  const now=Date.now();
  const {sunrise,sunset}=solarTimes(now);
  applied=now>=sunrise&&now<sunset?'sun':'dark';
  const next=now<sunrise?sunrise:now<sunset?sunset:solarTimes(now+day).sunrise;
  if(!document.hidden)timer=setTimeout(displayTheme,next-now);
 }
 document.documentElement.dataset.theme=applied;
 for(const menu of document.querySelectorAll('[data-theme-select]')){
  if(menu.value!==preference)menu.value=preference;
 }
 for(const note of document.querySelectorAll('[data-retro-note]'))note.hidden=preference!=='retro'||unsaved;
 for(const notice of document.querySelectorAll('[data-theme-notice]')){
  notice.hidden=!unsaved;
  notice.textContent=unsaved?storageWarning:'';
 }
}

export function useTheme(value){
 preference=Object.hasOwn(themes,value)?value:'auto';
 try{
  localStorage.setItem(key,preference);
  unsaved=false;
 }catch{unsaved=true;}
 displayTheme();
 return preference;
}
export function themeMenu(){
 return `<div class="theme-preferences no-print"><label class="theme-menu"><span>Tema</span><select data-theme-select aria-label="Aparência do aplicativo">${Object.entries(themes).map(([id,label])=>`<option value="${id}" ${id===preference?'selected':''}>${label}</option>`).join('')}</select></label>
 <div class="mini muted theme-cycle">O modo automático acompanha o nascer e o pôr do sol no Pontal. Sol de dia e Escuro à noite.</div>
 <div data-retro-note ${preference==='retro'&&!unsaved?'':'hidden'}>A escolha fica neste aparelho. Para mudar, toque em A+ no Início.</div>
 <span role="status" data-theme-notice ${unsaved?'':'hidden'}>${unsaved?storageWarning:''}</span></div>`;
}
export function initTheme(){
 function select(e){
  if(e.target.matches('[data-theme-select]')&&preference!==e.target.value)useTheme(e.target.value);
 }
 function resume(){
  if(!unsaved)preference=savedTheme();
  displayTheme();
 }
 document.addEventListener('input',select);
 document.addEventListener('change',select);
 window.addEventListener('pageshow',resume);
 window.addEventListener('storage',e=>{
  if(e.key===key||e.key===null){unsaved=false;resume();}
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else resume();});
 resume();
}
