import jsQR from './vendor/jsqr.js';

function imageFrame(video,maxWidth){
 const canvas=document.createElement('canvas');
 const ratio=Math.min(1,maxWidth/video.videoWidth);
 canvas.width=Math.round(video.videoWidth*ratio);
 canvas.height=Math.round(video.videoHeight*ratio);
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(video,0,0,canvas.width,canvas.height);
 return {canvas,ctx};
}

export function assessFrame(data,width,height){
 let light=0, edges=0, pixels=0, glare=0;
 // Amostra a região do visor, dentro da guia central.
 for(let y=Math.ceil(height*.28);y<height*.72;y+=2){
  for(let x=Math.ceil(width*.19);x<width*.81;x+=2){
   const i=(y*width+x)*4;
   const luminance=data[i]*.299+data[i+1]*.587+data[i+2]*.114;
   const next=data[i+4]*.299+data[i+5]*.587+data[i+6]*.114;
   light+=luminance;edges+=Math.abs(luminance-next);pixels++;
   if(luminance>249)glare++;
  }
 }
 if(!pixels||light/pixels<36)return 'Pouca luz. Se consegue ler o visor, pode fotografar.';
 if(glare/pixels>.42)return 'Confira o reflexo. Se consegue ler, pode fotografar.';
 if(edges/pixels<2.4)return 'Confira o foco. Se consegue ler, pode fotografar.';
 return '';
}

function capturePreview(video){
 const {canvas,ctx}=imageFrame(video,1500);
 const check=ctx.getImageData(0,0,canvas.width,canvas.height);
 return {canvas,warning:assessFrame(check.data,check.width,check.height)};
}

async function compressedFrame(video){
 if(!video.videoWidth||!video.videoHeight||video.readyState<2)throw Error('Aguarde aparecer a imagem da câmera.');
 const {canvas,warning}=capturePreview(video);
 let blob;
 for(const quality of [.88,.79,.69,.62,.50,.40]){
  blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
  if(blob?.size&&(blob.size<=250000||quality<=.62&&blob.size<=450000))break;
 }
 if(!blob?.size)throw Error('Não foi possível criar a foto. Tente fotografar de novo.');
 if(blob.size>450000)throw Error('A foto ficou grande. Aproxime do visor e tente novamente.');
 return {blob,warning};
}

let currentSpeech;
function stopSpeech(){
 if(!currentSpeech)return;
 clearTimeout(currentSpeech.timer);currentSpeech=null;
 try{globalThis.speechSynthesis?.cancel();}catch{}
}
export function speakRonda(text,feedback=()=>{}){
 stopSpeech();
 const request=currentSpeech={};
 const finish=message=>{
  if(currentSpeech!==request)return;
  clearTimeout(request.timer);currentSpeech=null;feedback(message);
 };
 const failed=()=>finish('A voz não iniciou. Confira o volume e tente ouvir de novo. Sem internet, use uma voz em português instalada no celular.');
 try{
  const engine=globalThis.speechSynthesis;
  if(!engine||!globalThis.SpeechSynthesisUtterance){finish('A voz está indisponível neste navegador. Siga a orientação na tela.');return;}
  // A lista pode chegar só depois do primeiro toque. Tente a voz padrão em português mesmo sem rede.
  const voices=engine.getVoices();
  const local=voices.filter(v=>v.localService&&/^pt([-_]|$)/i.test(v.lang));
  const voice=local.find(v=>/^pt[-_]BR$/i.test(v.lang))||local[0]||
    (navigator.onLine&&voices.find(v=>/^pt[-_]BR$/i.test(v.lang)));
  const utterance=request.utterance=new SpeechSynthesisUtterance(text);
  utterance.lang='pt-BR';utterance.rate=.95;utterance.volume=1;
  if(voice)utterance.voice=voice;
  utterance.onstart=()=>{if(currentSpeech===request){clearTimeout(request.timer);feedback('');}};
  utterance.onend=()=>finish('');
  utterance.onerror=failed;
  if(engine.paused)engine.resume();
  request.timer=setTimeout(()=>{if(currentSpeech===request){failed();try{engine.cancel();}catch{}}},4000);
  engine.speak(utterance);
 }catch{failed();}
}
export function offlineVoiceReady(){
 try{
  const voices=globalThis.speechSynthesis?.getVoices();
  return !!voices&&(!voices.length||voices.some(v=>v.localService&&/^pt([-_]|$)/i.test(v.lang)));
 }catch{return false;}
}

export async function runCamera(host,{findMeter,label,capture,cancel,unidentified=false,instruction}){
 if(!navigator.mediaDevices?.getUserMedia)throw Error('Abra o aplicativo em uma conexão segura e permita o uso da câmera.');
 let announced=instruction||(unidentified?'Enquadre o visor e a série. Toque em Fotografar visor.':'Aponte para a etiqueta do medidor.');
 let message='';
 const feedback=text=>{
  message=text;
  const note=host.querySelector('[data-voice-status]');
  if(note){note.hidden=!text;note.textContent=text;}
 };
 // A primeira fala pertence ao toque. Não esperar a permissão da câmera nem o vídeo.
 speakRonda(announced,feedback);
 const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1600},height:{ideal:1200}},audio:false});
 if(!host.isConnected){stream.getTracks().forEach(track=>track.stop());return;}
 host.innerHTML='<div class="ronda-camera"><video playsinline muted autoplay></video><div class="ronda-frame" aria-hidden="true"></div></div><h2 class="ronda-instruction" aria-live="polite">Aponte para a etiqueta do medidor</h2><div class="actions"><button class="btn primary ronda-shot" disabled>📷 Fotografar visor</button><button class="btn outline ronda-repeat">🔊 Ouvir de novo</button><button class="btn light ronda-exit">Pular por agora</button></div>';
 const video=host.querySelector('video'), status=host.querySelector('h2'), shot=host.querySelector('.ronda-shot');
 const note=document.createElement('p');
 note.dataset.voiceStatus='';note.setAttribute('role','status');host.append(note);feedback(message);
 let meter=unidentified?{unknown:true}:null, busy=false, detector, timer, stopped=false;
 const say=(text,automatic=false)=>{
  status.textContent=text;announced=text;
  if(!automatic||!currentSpeech)speakRonda(text,feedback);
 };
 status.textContent=announced;
 const stop=()=>{stopped=true;clearInterval(timer);stream.getTracks().forEach(track=>track.stop());video.srcObject=null;};
 const exit=()=>{stop();cancel();};
 video.srcObject=stream;
 try{await video.play();if(globalThis.BarcodeDetector)detector=new BarcodeDetector();}catch(error){
  if(video.paused){stop();throw error;}
 }
 if(!host.isConnected){stop();return;}
 if(unidentified)shot.disabled=false;
 let working=false, steady=0, lastHint=Date.now();
 timer=setInterval(async()=>{
  if(!host.isConnected){stop();return;}
  if(working||busy||!video.videoWidth)return;
  working=true;
  try{
   const {canvas,ctx}=imageFrame(video,meter?380:720);
   const frame=ctx.getImageData(0,0,canvas.width,canvas.height);
   if(meter){
    let hint=assessFrame(frame.data,frame.width,frame.height);
    steady=hint?0:steady+1;
    // A miniatura estabiliza a orientação. Só liberar o aviso depois de
    // verificar a resolução usada no disparo, sem comprimir a cada quadro.
    if(steady===3&&announced!=='Pode fotografar agora.'){
     hint=capturePreview(video).warning;
     if(!hint)say('Pode fotografar agora.',true);
     else steady=0;
    }
    if(hint&&hint!==announced&&(announced==='Pode fotografar agora.'||Date.now()-lastHint>4500)){
     lastHint=Date.now();say(hint,true);
    }
    return;
   }
   let codes=[];
   if(detector){
    try{codes=(await detector.detect(canvas)).map(code=>code.rawValue);}catch{detector=null;}
   }
   if(!codes.length){const qr=jsQR(frame.data,frame.width,frame.height,{inversionAttempts:'attemptBoth'});if(qr)codes=[qr.data];}
   if(stopped||!host.isConnected)return;
   const matches=[...new Set(codes)].map(findMeter).filter(Boolean);
   if(matches.length===1){meter=matches[0];lastHint=Date.now();say(label(meter));shot.disabled=false;}
   else if(codes.length&&Date.now()-lastHint>6500){lastHint=Date.now();say(matches.length>1?'Mostre apenas uma etiqueta por vez.':'Etiqueta não reconhecida. Confira a etiqueta ou pule por agora.');}
  }finally{working=false;}
 },400);
 host.querySelector('.ronda-repeat').onclick=()=>{feedback('');speakRonda(announced,feedback);};
 host.querySelector('.ronda-exit').onclick=exit;
 shot.onclick=async()=>{
  if(!meter||busy)return;
  busy=true;shot.disabled=true;
  try{
   const capturedAt=new Date();
   const result=await compressedFrame(video);
   if(stopped||!host.isConnected)return;
   await capture(meter.unknown?null:meter,result.blob,capturedAt,result.warning);
   stop();
  }catch(error){say(error.message);}finally{busy=false;shot.disabled=!meter;}
 };
 return stop;
}
