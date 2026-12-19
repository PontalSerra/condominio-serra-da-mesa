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
export async function showTucunare(scene){
 if(playing||!['entrada','saida'].includes(scene))return;
 if(document.hidden||navigator.onLine===false||navigator.connection?.saveData||
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
 let box,video,startup,deadline,finish;
 try{
  box=document.createElement('dialog');
  if(typeof box.showModal!=='function')return;
  playing=true;
  box.className='tucunare-film';
  box.setAttribute('aria-label',scene==='entrada'?'Tucunaré ao pôr do sol':'Tucunaré voltando ao lago');
  box.innerHTML=`<video playsinline webkit-playsinline disablepictureinpicture poster="assets/identidade/pontal-lago.webp" aria-hidden="true"></video>
   <button type="button" class="film-start" hidden>Reproduzir vídeo</button>
   <div class="film-actions"><button type="button" class="film-sound">Ativar som</button>
   <button type="button" class="film-skip" autofocus>Pular</button></div>`;
  video=box.querySelector('video');
  video.playsInline=true;
  const start=box.querySelector('.film-start');
  const sound=box.querySelector('.film-sound');
  const done=new Promise(resolve=>{finish=resolve});
  const updateSound=()=>{sound.textContent=video.muted?'Ativar som':'Silenciar';};
  try{video.muted=localStorage.getItem('pontal-filme-silencioso')==='1';}catch{}
  updateSound();
  function offerPlay(error){
   if(error?.name!=='NotAllowedError'||!box.open){finish();return;}
   clearTimeout(startup);
   start.hidden=false;
  }
  // Em alguns aparelhos até o início sem som exige um toque.
  start.onclick=()=>{
   start.hidden=true;
   video.play().catch(finish);
  };
  sound.onclick=()=>{
   video.muted=!video.muted;
   updateSound();
   try{localStorage.setItem('pontal-filme-silencioso',video.muted?'1':'0');}catch{}
   video.play().catch(finish);
  };
  box.querySelector('.film-skip').onclick=finish;
  box.oncancel=box.onclose=finish;
  video.onended=video.onerror=finish;
  video.onplaying=()=>{
   clearTimeout(startup);
   if(scene==='entrada')lastEntry=Date.now();
   start.hidden=true;
   box.classList.add('film-ready');
  };
  document.addEventListener('visibilitychange',finish);
  window.addEventListener('pagehide',finish);
  document.body.append(box);
  box.showModal();
  startup=setTimeout(finish,2000);
  deadline=setTimeout(finish,7300);
  video.src='assets/lago/'+scene+'-168.mp4';
  video.play().catch(error=>{
   if(error.name!=='NotAllowedError'||video.muted||!box.open){offerPlay(error);return;}
   video.muted=true;
   updateSound();
   video.play().catch(offerPlay);
  });
  await done;
 }catch{/* Qualquer falha de mídia libera o acesso. */}
 finally{
  playing=false;
  clearTimeout(startup);clearTimeout(deadline);
  if(finish){
   document.removeEventListener('visibilitychange',finish);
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
