const key='pontal_som_dos_botoes';
export function somAtivo(){
 try{return localStorage.getItem(key)!=='não';}catch{return true;}
}
let audio;
function tocar(){
 const Engine=globalThis.AudioContext||globalThis.webkitAudioContext;
 if(!Engine)return;
 try{
  audio??=new Engine();
  if(audio.state!=='running')audio.resume().catch(()=>{});
  const at=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
  osc.type='sine';osc.frequency.setValueAtTime(430,at);osc.frequency.exponentialRampToValueAtTime(210,at+0.035);
  gain.gain.setValueAtTime(0.025,at);gain.gain.exponentialRampToValueAtTime(0.0001,at+0.04);
  osc.connect(gain);gain.connect(audio.destination);osc.onended=()=>{osc.disconnect();gain.disconnect();};
  osc.start(at);osc.stop(at+0.045);
 }catch{}
}
if(typeof document!=='undefined')document.addEventListener('change',event=>{
 if(!event.target.matches('[data-button-sound]'))return;
 try{localStorage.setItem(key,event.target.checked?'sim':'não');}catch{}
 if(event.target.checked)tocar();
});
if(typeof document!=='undefined')document.addEventListener('click',event=>{
 if(!event.isTrusted||!event.target.closest('button:not(:disabled),a.btn[href]')||!somAtivo())return;
 tocar();
},true);
