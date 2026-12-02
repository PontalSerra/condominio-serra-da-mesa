const themes={light:'Claro',dark:'Escuro',sun:'Alegre · Sol',garden:'Alegre · Jardim',fishing:'Pescaria'};
const key='pontal_theme';

export function useTheme(value){
 const theme=Object.hasOwn(themes,value)?value:'light';
 document.documentElement.dataset.theme=theme;
 try{localStorage.setItem(key,theme);}catch{}
 return theme;
}
export function themeMenu(){
 const selected=document.documentElement.dataset.theme;
 return `<label class="theme-menu no-print"><span>Tema</span><select data-theme-select aria-label="Aparência do aplicativo">${Object.entries(themes).map(([id,label])=>`<option value="${id}" ${id===selected?'selected':''}>${label}</option>`).join('')}</select></label>`;
}
export function initTheme(){
 let preference;
 try{preference=localStorage.getItem(key);}catch{}
 useTheme(preference||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
 document.addEventListener('change',e=>{if(e.target.matches('[data-theme-select]'))useTheme(e.target.value);});
}
