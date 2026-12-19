// As cenas são opcionais. As credenciais e a sessão não dependem da reprodução.
let playing=false,lastEntry=null;
// Ao retomar pelo ícone o navegador pode manter a página em memória sem executar boot de novo.
export function watchTucunareReturn(onReturn){
 let away=document.hidden;
 function resume(){
  if(!away||document.hidden)return;
  away=false;
  if(playing||(lastEntry!==null&&Date.now()-lastEntry<30000))return;
  onReturn();
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)away=true;else resume();});
 window.addEventListener('pagehide',()=>{away=true;});
 window.addEventListener('pageshow',event=>{if(event.persisted)resume();});
}
const filmKey='pontal-filme-automatico';
let lastReason='';
function filmPreference(){
 try{return localStorage.getItem(filmKey);}catch{return null;}
}
function restriction(){
 const setting=filmPreference();
 if(setting==='0')return 'A reprodução automática está desativada neste aparelho.';
 if(navigator.connection?.saveData)return 'A economia de dados está ativa. Use Assistir para ver o vídeo.';
 if(setting!=='1'&&window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
  return 'Reduzir Movimento está ativo. Você pode habilitar o vídeo só no Pontal.';
 return '';
}
export function filmPreferences(){
 return `<div class="touch-preferences film-preferences">
  <label><input type="checkbox" data-auto-film ${restriction()?'':'checked'} ${navigator.connection?.saveData?'disabled':''}> Vídeo na entrada e na saída</label>
  <button type="button" class="btn outline" data-watch-film>Assistir</button>
  <small role="status" data-film-status></small></div>`;
}
export function bindFilmPreferences(root){
 const enabled=root.querySelector('[data-auto-film]'),watch=root.querySelector('[data-watch-film]'),note=root.querySelector('[data-film-status]');
 if(!enabled||!watch||!note)return;
 const update=()=>{note.textContent=restriction()||lastReason;};
 update();
 enabled.onchange=()=>{
  try{localStorage.setItem(filmKey,enabled.checked?'1':'0');lastReason='';update();}
  catch{enabled.checked=!restriction();note.textContent='Não foi possível guardar a preferência neste aparelho.';}
 };
 watch.onclick=async()=>{await showTucunare('entrada',{manual:true});update();};
}
export async function showTucunare(scene,{manual=false}={}){
 if(playing||!['entrada','saida'].includes(scene))return;
 if(document.hidden||(!manual&&restriction()))return;
 if(navigator.onLine===false){lastReason='Sem conexão para carregar o vídeo.';return;}
 let box,video,startup,deadline,finish,offerTimer;
 const hide=()=>{if(document.hidden)finish();};
 try{
  box=document.createElement('dialog');
  if(typeof box.showModal!=='function')return;
  playing=true;
  box.className='tucunare-film';
  box.setAttribute('aria-label',scene==='entrada'?'Tucunaré ao pôr do sol':'Tucunaré voltando ao lago');
  box.innerHTML=`<video playsinline webkit-playsinline disablepictureinpicture preload="auto" aria-hidden="true"></video>
   <span class="film-loading" role="status">Carregando vídeo…</span>
   <button type="button" class="film-start" hidden>Reproduzir vídeo</button>
   <div class="film-actions"><button type="button" class="film-sound">Ativar som</button>
   <button type="button" class="film-skip" autofocus>Pular</button></div>`;
  video=box.querySelector('video');
  video.playsInline=true;
  const start=box.querySelector('.film-start');
  const sound=box.querySelector('.film-sound');
  const done=new Promise(resolve=>{finish=resolve});
  const updateSound=()=>{sound.textContent=video.muted?'Ativar som':'Silenciar';};
  // No iPhone o vídeo precisa estar sem som desde a primeira tentativa automática.
  const appleMobile=/iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.standalone===true||
   (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  let silent=false;
  try{silent=localStorage.getItem('pontal-filme-silencioso')==='1';}catch{}
  video.defaultMuted=video.muted=silent||(!manual&&appleMobile);
  video.autoplay=!manual&&video.muted;
  updateSound();
  function offerPlay(error){
   if(!box.open)return;
   if(error?.name!=='NotAllowedError'){fail();return;}
   clearTimeout(startup);
   clearTimeout(offerTimer);
   lastReason='O aparelho pediu um toque para iniciar o vídeo.';
   box.classList.add('film-wait');
   start.hidden=false;
  }
  // Em alguns aparelhos até o início sem som exige um toque.
  function fail(){
   if(!box.open)return;
   lastReason='Não foi possível reproduzir o vídeo. Tente assistir de novo.';
   finish();
  }
  start.onclick=()=>{
   clearTimeout(offerTimer);
   start.hidden=true;
   box.classList.remove('film-wait');
   video.muted=silent;
   updateSound();
   video.play().catch(fail);
  };
  sound.onclick=()=>{
   silent=video.muted=!video.muted;
   updateSound();
   try{localStorage.setItem('pontal-filme-silencioso',video.muted?'1':'0');}catch{}
   video.play().catch(finish);
  };
  box.querySelector('.film-skip').onclick=finish;
  box.oncancel=box.onclose=finish;
  video.onended=finish;
  video.onerror=fail;
  let started=false;
  video.onplaying=()=>{
   if(!box.open)return;
   clearTimeout(startup);clearTimeout(offerTimer);
   if(!started){
    started=true;
    lastReason='';
    if(scene==='entrada')lastEntry=Date.now();
    clearTimeout(deadline);deadline=setTimeout(finish,7000);
   }
   start.hidden=true;
   box.classList.add('film-ready');
  };
  document.addEventListener('visibilitychange',hide);
  window.addEventListener('pagehide',finish);
  document.body.append(box);
  box.showModal();
  startup=setTimeout(()=>{lastReason='O vídeo demorou a carregar. Use Assistir para tentar de novo.';finish();},manual?9000:4000);
  deadline=setTimeout(finish,manual?11000:7300);
  offerTimer=setTimeout(()=>{if(!started&&box.open&&video.readyState>=2&&video.paused)offerPlay({name:'NotAllowedError'});},1200);
  video.src='assets/lago/'+scene+'-168.mp4';
  video.play().catch(error=>{
   if(error.name!=='NotAllowedError'||video.muted||!box.open){offerPlay(error);return;}
   video.defaultMuted=video.muted=true;
   updateSound();
   video.play().catch(offerPlay);
  });
  await done;
 }catch{/* Qualquer falha de mídia libera o acesso. */}
 finally{
  playing=false;
  clearTimeout(startup);clearTimeout(deadline);clearTimeout(offerTimer);
  if(finish){
   document.removeEventListener('visibilitychange',hide);
   window.removeEventListener('pagehide',finish);
  }
  if(box?.open)box.close();
  box?.remove();
  if(video){
   video.onerror=video.onended=video.onplaying=null;
   video.pause();video.removeAttribute('src');video.load();
  }
 }
}
