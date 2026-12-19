// As cenas são opcionais. As credenciais e a sessão não dependem da reprodução.
let playing=false;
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
  box.innerHTML=`<video playsinline webkit-playsinline disablepictureinpicture aria-hidden="true"></video>
   <div class="film-actions"><button type="button" class="film-sound">Ativar som</button>
   <button type="button" class="film-skip" autofocus>Pular</button></div>`;
  video=box.querySelector('video');
  const sound=box.querySelector('.film-sound');
  const done=new Promise(resolve=>{finish=resolve});
  const updateSound=()=>{sound.textContent=video.muted?'Ativar som':'Silenciar';};
  try{video.muted=localStorage.getItem('pontal-filme-silencioso')==='1';}catch{}
  updateSound();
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
   if(error.name!=='NotAllowedError'||video.muted||!box.open){finish();return;}
   video.muted=true;
   updateSound();
   video.play().catch(finish);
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
