// As cenas são comuns a todas as contas. A reprodução não condiciona a autenticação.
const overlapMs=1000,tailMs=2000;
const fadeMs=overlapMs+tailMs;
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
// A escolha individual usada até a versão 0.3.109 não controla mais as cenas.
let lastReason='';
function savingData(){return navigator.connection?.saveData===true;}
export function filmPreferences(){
 return `<div class="touch-preferences film-preferences">
  <label><input type="checkbox" data-auto-film checked disabled> Vídeo na entrada e na saída</label>
  <label><input type="checkbox" data-film-audio checked disabled> Som do vídeo</label>
  <button type="button" class="btn outline" data-watch-film>Assistir</button>
  <small role="status" data-film-status></small></div>`;
}
export function bindFilmPreferences(root){
 const watch=root.querySelector('[data-watch-film]'),note=root.querySelector('[data-film-status]');
 if(!watch||!note)return;
 const update=()=>{note.textContent=savingData()?'A economia de dados está ativa. Use Assistir para ver o vídeo.':lastReason;};
 update();
 watch.onclick=async()=>{await showTucunare('entrada',{manual:true});update();};
}
export async function showTucunare(scene,{manual=false,menuReady}={}){
 if(playing||!['entrada','saida'].includes(scene))return;
 if(document.hidden||(!manual&&savingData()))return;
 if(navigator.onLine===false){lastReason='Sem conexão para carregar o vídeo.';return;}
 let box,video,startup,deadline,finish,offerTimer,frame,nearEnd;
 let revealing=false,released=false;
 const dismiss=()=>revealing?release():finish();
 const hide=()=>{if(document.hidden)dismiss();};
 function release(){
  if(released)return;
  released=true;
  playing=false;
  if(frame!==undefined)window.cancelAnimationFrame(frame);
  clearTimeout(nearEnd);
  clearTimeout(deadline);
  document.removeEventListener('visibilitychange',hide);
  window.removeEventListener('pagehide',dismiss);
  if(box){
   box.onclick=box.onclose=box.oncancel=null;
   if(box.open)box.close();
   box.remove();
  }
  if(video){
   video.ontimeupdate=video.onvolumechange=video.onerror=video.onended=video.onplaying=null;
   video.pause();video.removeAttribute('src');video.load();
  }
 }
 try{
  box=document.createElement('dialog');
  if(typeof box.showModal!=='function')return;
  playing=true;
  const entry=scene==='entrada',welcome=entry&&!manual;
  box.className='tucunare-film';
  box.setAttribute('aria-label',scene==='entrada'?'Tucunaré ao pôr do sol':'Tucunaré voltando ao lago');
  box.innerHTML=`<video playsinline webkit-playsinline disablepictureinpicture preload="auto" aria-hidden="true"></video>
   ${entry?'<img class="film-last-frame" src="assets/boas-vindas/tucunare-final.webp" alt="" aria-hidden="true">':''}
   <span class="film-loading" role="status">Carregando vídeo…</span>
   <button type="button" class="film-start" hidden>Reproduzir com som</button>
   ${welcome?`<button type="button" class="film-welcome" autofocus aria-describedby="film-audio-note">
    <span class="film-greeting">Bem-vindo ao</span>
    <strong>Pontal da Serra</strong>
    <span class="film-enter">Toque para entrar</span>
   </button><span id="film-audio-note" hidden>Inicia o vídeo com som.</span>`:''}
   <div class="film-actions"><button type="button" class="film-sound">Silenciar</button>
   <button type="button" class="film-skip" ${welcome?'':'autofocus'}>Pular</button></div>`;
  video=box.querySelector('video');
  video.playsInline=true;
  const still=entry?box.querySelector('.film-last-frame'):null;
  function showLastFrame(){
   // O reprodutor pode apagar a imagem ao acabar o MP4.
   if(box.open&&still?.naturalWidth)box.classList.add('film-ended');
  }
  if(still)still.onload=()=>{if(ended)showLastFrame();};
  const start=box.querySelector('.film-start');
  const enter=welcome?box.querySelector('.film-welcome'):null;
  const sound=box.querySelector('.film-sound');
  const done=new Promise(resolve=>{finish=resolve});
  const updateSound=()=>{sound.textContent=video.muted?'Ativar som':'Silenciar';};
  // Cada cena começa com áudio. Silenciar vale apenas para esta reprodução.
  video.defaultMuted=video.muted=false;
  video.onvolumechange=updateSound;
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
  function fail(){
   if(!box.open)return;
   lastReason='Não foi possível reproduzir o vídeo. Tente assistir de novo.';
   dismiss();
  }
  start.onclick=()=>{
   clearTimeout(offerTimer);
   start.hidden=true;
   box.classList.remove('film-wait');
   video.defaultMuted=video.muted=false;
   updateSound();
   play();
  };
  sound.onclick=()=>{
   if(video.ended)return dismiss();
   video.defaultMuted=video.muted=!video.muted;
   updateSound();
   if(!revealing)play();
  };
  box.querySelector('.film-skip').onclick=()=>{
   if(welcome)lastEntry=Date.now();
   dismiss();
  };
  box.oncancel=box.onclose=dismiss;
  // A entrada e o botão Assistir compartilham a mesma dissolução.
  // O menu é montado sob o diálogo somente depois da confirmação da sessão.
  let started=false,ended=false,ready=!menuReady;
  function revealIfReady(){
   clearTimeout(nearEnd);
   if(!entry||!started||!ready||!box.open||revealing)return;
   if(!ended){
    if(!(video.duration>0&&Number.isFinite(video.duration)))return;
    const wait=(video.duration-video.currentTime)*1000-overlapMs;
    if(wait>0){
     if(!video.paused)nearEnd=setTimeout(revealIfReady,Math.max(40,wait/(video.playbackRate||1)));
     return;
    }
   }
   if(!video.videoWidth&&!still?.naturalWidth){
    if(ended)finish();
    return;
   }
   finish('reveal');
  }
  menuReady?.then(ok=>{
   if(!ok)return finish();
   ready=true;
   revealIfReady();
  });
  if(entry)video.ontimeupdate=revealIfReady;
  video.onended=()=>{
   ended=true;
   if(!entry||!started)return finish();
   showLastFrame();
   if(!ready){
    // Um carregamento demorado não deve consumir o tempo da transparência.
    clearTimeout(deadline);
    deadline=setTimeout(finish,12000);
   }
   revealIfReady();
  };
  video.onerror=fail;
  video.onplaying=()=>{
   if(!box.open)return;
   clearTimeout(startup);clearTimeout(offerTimer);
   if(!started){
    started=true;
    lastReason='';
    if(scene==='entrada')lastEntry=Date.now();
    clearTimeout(deadline);deadline=setTimeout(finish,entry?12000:7000);
   }
   start.hidden=true;
   box.classList.add('film-ready');
   revealIfReady();
  };
  document.addEventListener('visibilitychange',hide);
  window.addEventListener('pagehide',dismiss);
  document.body.append(box);
  box.showModal();
  video.src=scene==='entrada'?'assets/lago/entrada-174.mp4':'assets/lago/saida-168.mp4';
  function begin(){
   if(enter){
    if(enter.hidden||!box.open)return;
    enter.hidden=true;
    // Reafirme o áudio no próprio gesto, inclusive depois da espera na foto.
    video.defaultMuted=video.muted=false;
    updateSound();
   }
   startup=setTimeout(()=>{lastReason='O vídeo demorou a carregar. Use Assistir para tentar de novo.';finish();},manual?9000:4000);
   deadline=setTimeout(finish,manual?11000:7300);
   offerTimer=setTimeout(()=>{if(!started&&box.open&&video.readyState>=2&&video.paused)offerPlay({name:'NotAllowedError'});},1200);
   play();
  }
  function play(){
   video.play().catch(error=>{
    if(!box.open)return;
    if(error.name!=='NotAllowedError'||video.muted){offerPlay(error);return;}
    // Se o navegador exigir um gesto para o áudio, manter as imagens e oferecer Ativar som.
    video.defaultMuted=video.muted=true;
    updateSound();
    video.play().catch(offerPlay);
   });
  }
  // O primeiro play deve ocorrer dentro do toque, sem aguardar carregamento ou animação.
  if(enter)enter.onclick=begin;
  else begin();
  const result=await done;
  if(result==='reveal'&&box.open&&!document.hidden){
   clearTimeout(deadline);
   clearTimeout(nearEnd);
   video.ontimeupdate=null;
   box.onclick=event=>{if(event.target!==sound)release();};
   box.classList.add('film-reveal');
   // Só varia a opacidade. Não há deslocamento, nem dependência de
   // animações CSS ou do ritmo de timeupdate. Reservar dois segundos
   // completos após o fim do som, inclusive se o vídeo parar para carregar.
   let previous,elapsed=0;
   function draw(now){
    if(released)return;
    if(previous!==undefined)elapsed+=Math.max(0,now-previous);
    previous=now;
    if(!ended)elapsed=Math.min(overlapMs,elapsed);
    if(elapsed>=fadeMs)return release();
    const t=elapsed/fadeMs;
    box.style.opacity=String(1-t*t*(3-2*t));
    frame=window.requestAnimationFrame(draw);
   }
   frame=window.requestAnimationFrame(draw);
   deadline=setTimeout(release,fadeMs+2000);
   revealing=true;
  }
 }catch{/* Qualquer falha de mídia libera o acesso. */}
 finally{
  clearTimeout(startup);clearTimeout(offerTimer);
  if(!revealing)release();
 }
}
