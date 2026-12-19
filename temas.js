const themes={light:'Claro',dark:'Escuro',sun:'Sol',garden:'Jardim'};
const key='pontal_theme';

function savedTheme(){
 try{
  const value=localStorage.getItem(key);
  if(Object.hasOwn(themes,value))return value;
 }catch{}
 return null;
}
function displayTheme(value){
 document.documentElement.dataset.theme=value;
 for(const menu of document.querySelectorAll('[data-theme-select]')){
  if(menu.value!==value)menu.value=value;
 }
}
export function useTheme(value){
 const theme=Object.hasOwn(themes,value)?value:'light';
 displayTheme(theme);
 try{if(savedTheme()!==theme)localStorage.setItem(key,theme);}catch{}
 return theme;
}
export function themeMenu(){
 const selected=document.documentElement.dataset.theme;
 return `<label class="theme-menu no-print"><span>Tema</span><select data-theme-select aria-label="Aparência do aplicativo">${Object.entries(themes).map(([id,label])=>`<option value="${id}" ${id===selected?'selected':''}>${label}</option>`).join('')}</select></label><span role="status" data-theme-notice hidden></span>`;
}
export function initTheme(){
 // A preferência do sistema é apenas o valor inicial. Só uma seleção grava o tema.
 displayTheme(savedTheme()||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
 function select(e){
  if(!e.target.matches('[data-theme-select]'))return;
  const value=useTheme(e.target.value);
  const notice=document.querySelector('[data-theme-notice]');
  if(notice){
   notice.hidden=savedTheme()===value;
   notice.textContent=notice.hidden?'':'O tema foi aplicado, mas este aparelho não conseguiu salvar a escolha.';
  }
 }
 document.addEventListener('input',select);
 document.addEventListener('change',select);
 function resume(){
  const value=savedTheme();
  if(value)displayTheme(value);
 }
 window.addEventListener('pageshow',resume);
 window.addEventListener('storage',e=>{if(e.key===key)resume();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume();});
}
