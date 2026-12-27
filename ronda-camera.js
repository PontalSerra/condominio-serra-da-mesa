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
 if(!pixels||light/pixels<36)return 'Está escuro. Ilumine o visor e tente novamente.';
 if(glare/pixels>.42)return 'Pode haver reflexo. Vire um pouco o celular e tente de novo.';
 if(edges/pixels<2.4)return 'Não deu para ver bem os números. Chegue mais perto e firme o celular.';
 return '';
}

function capturePreview(video){
 const {canvas,ctx}=imageFrame(video,1500);
 const check=ctx.getImageData(0,0,canvas.width,canvas.height);
 return {canvas,warning:assessFrame(check.data,check.width,check.height)};
}

async function compressedFrame(video){
 const {canvas,warning}=capturePreview(video);
 if(warning)return {warning};
 let blob;
 for(const quality of [.88,.79,.69,.62]){
  blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
  if(blob&&blob.size<=250000)break;
 }
 if(!blob||blob.size>450000)return {warning:'A foto ficou grande. Aproxime do visor e tente novamente.'};
 return {blob};
}

let voice;
export function speakRonda(text){
 if(!globalThis.speechSynthesis)return;
 const voices=speechSynthesis.getVoices();
 voice=voices.find(v=>v.localService&&/^pt[-_]BR$/i.test(v.lang))||voices.find(v=>v.localService&&/^pt\b/i.test(v.lang))
   ||(navigator.onLine?voices.find(v=>/^pt[-_]BR$/i.test(v.lang)):null);
 if(!voice&&!navigator.onLine)return;
 speechSynthesis.cancel();
 const utterance=new SpeechSynthesisUtterance(text);
 utterance.lang='pt-BR';utterance.rate=.90;
 if(voice)utterance.voice=voice;
 speechSynthesis.speak(utterance);
}
export function offlineVoiceReady(){
 return !!globalThis.speechSynthesis?.getVoices().some(v=>v.localService&&/^pt\b/i.test(v.lang));
}

export async function runCamera(host,{findMeter,label,capture,cancel,unidentified=false}){
 if(!navigator.mediaDevices?.getUserMedia)throw Error('Abra o aplicativo em uma conexão segura e permita o uso da câmera.');
 const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1600},height:{ideal:1200}},audio:false});
 if(!host.isConnected){stream.getTracks().forEach(track=>track.stop());return;}
 host.innerHTML='<div class="ronda-camera"><video playsinline muted autoplay></video><div class="ronda-frame" aria-hidden="true"></div></div><h2 class="ronda-instruction" aria-live="polite">Aponte para a etiqueta do medidor</h2><div class="actions"><button class="btn primary ronda-shot" disabled>📷 Fotografar visor</button><button class="btn outline ronda-repeat">🔊 Ouvir de novo</button><button class="btn light ronda-exit">Pular por agora</button></div>';
 const video=host.querySelector('video'), status=host.querySelector('h2'), shot=host.querySelector('.ronda-shot');
 let meter=unidentified?{unknown:true}:null, busy=false, detector, timer, announced='Aponte para a etiqueta do medidor.';
 const say=text=>{status.textContent=text;announced=text;speakRonda(text);};
 const stop=()=>{clearInterval(timer);stream.getTracks().forEach(track=>track.stop());video.srcObject=null;};
 const exit=()=>{stop();cancel();};
 video.srcObject=stream;
 try{await video.play();if(globalThis.BarcodeDetector)detector=new BarcodeDetector();}catch(error){
  if(video.paused){stop();throw error;}
 }
 if(unidentified){announced='Enquadre a série da placa e o visor. Depois, confira o medidor.';shot.disabled=false;}
 say(announced);
 let working=false, steady=0, lastHint=0;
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
     if(!hint)say('Pode fotografar agora.');
     else steady=0;
    }
    if(hint&&(announced==='Pode fotografar agora.'||Date.now()-lastHint>6500)){
     lastHint=Date.now();say(hint);
    }
    return;
   }
   let codes=[];
   if(detector){
    try{codes=(await detector.detect(canvas)).map(code=>code.rawValue);}catch{detector=null;}
   }
   if(!codes.length){const qr=jsQR(frame.data,frame.width,frame.height,{inversionAttempts:'attemptBoth'});if(qr)codes=[qr.data];}
   const matches=[...new Set(codes)].map(findMeter).filter(Boolean);
   if(matches.length===1){meter=matches[0];lastHint=Date.now();say(label(meter));shot.disabled=false;}
   else if(codes.length&&Date.now()-lastHint>6500){lastHint=Date.now();say(matches.length>1?'Mostre apenas uma etiqueta por vez.':'Etiqueta não reconhecida. Confira a etiqueta ou pule por agora.');}
  }finally{working=false;}
 },400);
 host.querySelector('.ronda-repeat').onclick=()=>speakRonda(announced);
 host.querySelector('.ronda-exit').onclick=exit;
 shot.onclick=async()=>{
  if(!meter||busy)return;
  busy=true;shot.disabled=true;
  try{
   const capturedAt=new Date();
   const result=await compressedFrame(video);
   if(result.warning){steady=0;lastHint=Date.now();say(result.warning);return;}
   await capture(meter.unknown?null:meter,result.blob,capturedAt);
   stop();
  }catch(error){say(error.message);}finally{busy=false;shot.disabled=!meter;}
 };
 return stop;
}
