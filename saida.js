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
.pontal-exit p{margin:0 0 14px}
.pontal-exit [value=stay]{background:#16484b;color:white}
.pontal-exit [value=logout]{margin:14px 0 0;border:0;background:transparent;color:#84362e;font-weight:600;box-shadow:none}
.pontal-exit [role=status]:empty{display:none}
@media print{.pontal-navigation,.pontal-exit{display:none!important}}
`;

export function leaveHint(ua, touchPoints, standalone) {
 if(/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&touchPoints>1))
  return 'Deslize o dedo da borda inferior da tela para cima e solte. Se houver botão de Início, pressione-o.';
 if(/Android/i.test(ua))return 'Use o gesto ou o botão de Início do celular.';
 return standalone?'Minimize a janela do Pontal.':'Mude de aba ou minimize o navegador.';
}

export function installNavigation({back,signOut,signedIn,confirmLeave}){
 if(document.querySelector('.pontal-navigation'))return;
 const style=document.createElement('style');style.textContent=navStyle;document.head.append(style);
 const bar=document.createElement('nav');bar.setAttribute('aria-label','Navegação');bar.className='pontal-navigation no-print';
 bar.innerHTML=backArrow;
 document.body.prepend(bar);
 let menu=null;
 function dismiss(){if(menu){const dialog=menu;menu=null;dialog.close();dialog.remove();}}
 // O sistema controla a saída. Ao voltar, o usuário encontra o painel sem a caixa de diálogo.
 document.addEventListener('visibilitychange',()=>{if(document.hidden)dismiss();});
 window.addEventListener('pagehide',dismiss);
 async function exitMenu(){
  if(menu?.open||document.hidden)return;
  const dialog=document.createElement('dialog');
  menu=dialog;
  dialog.className='pontal-exit';
  dialog.setAttribute('aria-labelledby','pontal-exit-heading');
  dialog.innerHTML='<h2 id="pontal-exit-heading">Sair do Pontal</h2><p></p>'+
   '<button type="button" value="stay" autofocus>Continuar no Pontal</button>'+
   '<button type="button" value="logout" hidden>Desconectar minha conta</button><p role="status"></p>';
  dialog.querySelector('p').textContent=leaveHint(navigator.userAgent,navigator.maxTouchPoints,
   matchMedia('(display-mode: standalone)').matches||navigator.standalone);
  document.body.append(dialog);
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
  dialog.onclick=async e=>{
   const b=e.target.closest('button');
   if(b?.value==='stay'){dismiss();return;}
   if(b?.value!=='logout'||b.hidden||b.disabled)return;
   b.disabled=true;
   try{await signOut();if(menu===dialog)dismiss();}
   catch(error){
    if(menu===dialog)dialog.querySelector('[role=status]').textContent=error.message||'Não foi possível desconectar. Tente novamente.';
    b.disabled=false;
   }
  };
  dialog.showModal();
  try{
   if(await signedIn()&&menu===dialog){
    dialog.querySelector('h2').textContent='Sair sem desconectar';
    dialog.querySelector('[value=logout]').hidden=false;
   }
  }catch{ /* A orientação do aparelho independe da consulta à sessão. */ }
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
