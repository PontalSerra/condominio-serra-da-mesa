export const backArrow = '<button class="pontal-arrow" type="button" data-pontal-back aria-label="Voltar ou abrir opções de saída" title="Voltar ou fechar"><span aria-hidden="true"></span></button>';
const navStyle=`
.pontal-navigation{position:absolute;z-index:25;top:max(2px,env(safe-area-inset-top));left:max(2px,env(safe-area-inset-left));margin:0;padding:0}
body :is(.pontal-navigation,.modal) .pontal-arrow:not(:disabled){display:inline-grid;place-items:center;width:44px;height:44px;min-width:44px;padding:0;border:0;background:transparent;box-shadow:none;border-radius:50%;color:var(--dark,#123d49);cursor:pointer;line-height:1}
body :is(.pontal-navigation,.modal) .pontal-arrow:not(:disabled):is(:active,.touch-down){transform:translateY(2px);box-shadow:none}
.pontal-arrow span{position:relative;display:block;width:27px;height:27px;border-radius:50%;background:var(--bg,#f5f7f7);color:var(--ink,#183c44);border:1px solid var(--line,#d1dcdf);font:600 18px/1 Arial,sans-serif}
.pontal-arrow span::before,.pontal-arrow span::after{content:"";position:absolute;top:50%;left:50%;box-sizing:border-box}
.pontal-arrow span::before{width:12px;border-top:2px solid currentColor;transform:translate(-50%,-50%)}
.pontal-arrow span::after{width:8px;height:8px;border-left:2px solid currentColor;border-bottom:2px solid currentColor;transform:translate(-65%,-50%) rotate(45deg)}
.pontal-arrow:hover span,.pontal-arrow:focus-visible span{border-color:var(--gold,#caa16b)}
body:has(#modal-root .modal)>.pontal-navigation{display:none}
@media(min-width:761px){.shell .sidebar .brand{padding-left:32px}}
@media(max-width:760px){.shell .main>.top,.resident-cover>div:first-child{padding-inline-start:36px}}
body:has(>.pontal-navigation)>main>header:first-child{padding-inline-start:max(44px,4vw)}
.pontal-exit button{min-height:44px;border:1px solid #416773;border-radius:10px;padding:6px 13px;cursor:pointer;font:inherit;font-weight:650;background:#fff;color:#133e45}
.pontal-exit{max-width:min(420px,90vw);padding:20px;border:1px solid #9db2af;border-radius:16px;color:#193c42;background:#fff;box-shadow:0 8px 36px #0004}
.pontal-exit::backdrop{background:#102d36b3}
.pontal-exit h2{margin:0 0 12px;font-size:1.35rem}
.pontal-exit button{display:block;margin:12px 0;width:100%}
.pontal-exit [hidden]{display:none!important}.pontal-exit p{line-height:1.45}
.pontal-close-instructions{margin:0}
@media print{.pontal-navigation,.pontal-exit{display:none!important}}
`;

export function installNavigation({back,signOut,signedIn,confirmLeave,stopCamera}){
 if(document.querySelector('.pontal-navigation'))return;
 const style=document.createElement('style');style.textContent=navStyle;document.head.append(style);
 const bar=document.createElement('nav');bar.setAttribute('aria-label','Navegação');bar.className='pontal-navigation no-print';
 bar.innerHTML=backArrow;
 document.body.prepend(bar);
 let menu=null;
 function dismiss(){if(menu){const dialog=menu;menu=null;dialog.close();dialog.remove();}}
 async function exitMenu(){
  if(menu?.open)return;
  menu=document.createElement('dialog');menu.className='pontal-exit';menu.setAttribute('aria-label','Sair do Pontal');
  menu.innerHTML='<h2>Sair do Pontal</h2><button type="button" value="stay" autofocus>Continuar no aplicativo</button><button type="button" value="close">Fechar o aplicativo</button>'+'<button type="button" value="logout" hidden>Sair da minha conta</button>'+'<p role="status"></p>';
  document.body.append(menu);menu.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
  menu.onclick=async e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.value==='stay'){dismiss();return;}
   if(!confirmLeave())return;
   if(b.value==='logout'){
    b.disabled=true;
    try{await signOut();dismiss();}catch(error){if(menu)menu.querySelector('[role=status]').textContent=error.message;b.disabled=false;}
    return;
   }
   stopCamera?.();
   try{window.close();}catch{}
   if(!menu)return;
   const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
   const phone=matchMedia('(pointer: coarse)').matches;
   const how=standalone&&phone?'Volte à tela inicial do celular. Para encerrar o aplicativo, abra os apps recentes e deslize o Pontal para fora.':standalone?'Use o botão de fechar a janela do Pontal.':'Use o botão de fechar esta aba do navegador.';
   menu.innerHTML='<h2>Fechar o aplicativo</h2><p class="pontal-close-instructions">'+how+'</p><p>Sua conta continua conectada se você já entrou.</p><button type="button" value="stay">Voltar ao Pontal</button>';
   menu.querySelector('button').focus();
  };
  menu.showModal();
  const logout=menu.querySelector('[value=logout]');
  try{logout.hidden=!await signedIn();}catch{logout.hidden=true;}

 }
 document.addEventListener('click',async e=>{
  if(!e.target.closest('[data-pontal-back]')||!confirmLeave())return;
  if(!await back())exitMenu();
 });
}
export function dirtyForm(scope=document){
 return !!scope.querySelector('form[data-pontal-edited="true"],form[data-dirty="true"]');
}
export function watchEdits(){
 for(const event of ['input','change'])document.addEventListener(event,e=>{
  if(e.isTrusted&&e.target.form&&e.target.matches('input,select,textarea'))e.target.form.dataset.pontalEdited='true';
 },true);
}
