const storageKey='pontal_som_dos_botoes';
const levels={baixo:0.15,'médio':0.32,alto:0.58,desligado:0};
const buttonSelector='button:not(:disabled),a.btn[href]';
let audio;
let levelInMemory;

export function volumeDoToque(){
 let saved=levelInMemory;
 try{saved=localStorage.getItem(storageKey)??saved;}catch{}
 if(saved==='não')return 'desligado';
 if(saved==='sim')return 'baixo';
 return Object.hasOwn(levels,saved)?saved:'médio';
}
export function preferenciasDeToque(){
 const selected=volumeDoToque();
 const options=Object.keys(levels).map(level=>`<option value="${level}" ${level===selected?'selected':''}>${level[0].toUpperCase()+level.slice(1)}</option>`).join('');
 return `<div class="touch-preferences"><label>Som de toque <select data-button-sound>${options}</select></label><button type="button" class="btn outline" data-listen ${selected==='desligado'?'disabled':''}>Ouvir toque</button><span role="status" data-sound-status></span></div>`;
}
async function tocar(){
 const peak=levels[volumeDoToque()];
 if(!peak)return;
 try{
  const Engine=globalThis.AudioContext||globalThis.webkitAudioContext;
  audio??=new Engine();
  if(audio.state!=='running')await audio.resume();
  const start=audio.currentTime;
  const osc=audio.createOscillator(),gain=audio.createGain();
  osc.type='triangle';
  osc.frequency.setValueAtTime(1180,start);
  osc.frequency.exponentialRampToValueAtTime(470,start+0.085);
  gain.gain.setValueAtTime(0.0001,start);
  gain.gain.exponentialRampToValueAtTime(peak,start+0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001,start+0.11);
  osc.connect(gain);gain.connect(audio.destination);
  osc.onended=()=>{osc.disconnect();gain.disconnect();};
  osc.start(start);osc.stop(start+0.12);
 }catch{
  const status=document.querySelector('[data-sound-status]');
  if(status)status.textContent='O aparelho não conseguiu reproduzir o toque.';
 }
}

const presses=new WeakMap();
function press(button){
 clearTimeout(presses.get(button));
 button.classList.add('touch-down');
}
function release(button){
 if(!button)return;
 clearTimeout(presses.get(button));
 presses.set(button,setTimeout(()=>button.classList.remove('touch-down'),100));
}

// A navegação redesenha a tela no mesmo clique. Conserve a face do comando
// por um instante para completar o movimento sem atrasar a ação do usuário.
function faceBeforeNavigation(button){
 const rect=button.getBoundingClientRect(),style=getComputedStyle(button);
 const face=document.createElement('div');
 face.className='touch-face touch-down';
 face.setAttribute('aria-hidden','true');face.inert=true;
 for(const prop of ['background','border','border-radius','color','font','padding','text-align','display','flex-direction','align-items','justify-content','gap','grid-template-columns','line-height','--button-edge']){
  face.style.setProperty(prop,style.getPropertyValue(prop));
 }
 for(const child of button.childNodes)face.append(child.cloneNode(true));
 for(const child of face.querySelectorAll('*')){
  for(const attr of [...child.attributes]){
   if(/^(id$|name$|data-|on|autofocus$)/i.test(attr.name))child.removeAttribute(attr.name);
  }
 }
 const dy=style.transform==='none'?0:new DOMMatrixReadOnly(style.transform).m42;
 Object.assign(face.style,{position:'fixed',left:rect.left+'px',top:(rect.top-dy)+'px',width:rect.width+'px',height:rect.height+'px',margin:'0',boxSizing:'border-box',pointerEvents:'none',zIndex:'2147483646'});
 return face;
}
if(typeof document!=='undefined'){
 let held;
 document.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  held=event.target.closest?.(buttonSelector);
  if(held)press(held);
 },true);
 for(const type of ['pointerup','pointercancel','keyup'])document.addEventListener(type,()=>{release(held);held=null;},true);
 window.addEventListener('blur',()=>{release(held);held=null;});
 document.addEventListener('keydown',event=>{
  if(!event.repeat&&[' ','Enter'].includes(event.key)){
   held=event.target.closest?.(buttonSelector);
   if(held)press(held);
  }
 },true);
 document.addEventListener('change',event=>{
  if(!event.target.matches('[data-button-sound]'))return;
  levelInMemory=event.target.value;
  try{localStorage.setItem(storageKey,levelInMemory);}catch{}
  document.querySelectorAll('[data-button-sound]').forEach(select=>select.value=levelInMemory);
  document.querySelectorAll('[data-listen]').forEach(button=>button.disabled=!levels[levelInMemory]);
  if(event.isTrusted)tocar();
 });
 document.addEventListener('click',event=>{
  const button=event.target.closest?.(buttonSelector);
  if(!event.isTrusted||!button)return;
  tocar();press(button);release(button);
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const face=faceBeforeNavigation(button);
  requestAnimationFrame(()=>{
   if(button.isConnected)return;
   document.body.append(face);
   setTimeout(()=>face.classList.remove('touch-down'),100);
   setTimeout(()=>face.remove(),310);
  });
 },true);
}

const sizes={normal:'Padrão',grande:'Grande',maior:'Extra grande'};
const sizeKey='pontal_tamanho_do_texto';
export function preferenciaDeLetras(){
 const selected=document.documentElement.dataset.texto||'normal';
 return `<label class="touch-preferences">Tamanho das letras <select data-text-size>${Object.entries(sizes).map(([k,name])=>`<option value="${k}" ${k===selected?'selected':''}>${name}</option>`).join('')}</select></label>`;
}
if(typeof document!=='undefined'){
 try{const stored=localStorage.getItem(sizeKey);if(Object.hasOwn(sizes,stored))document.documentElement.dataset.texto=stored;}catch{}
 document.addEventListener('change',event=>{
  if(!event.target.matches('[data-text-size]')||!Object.hasOwn(sizes,event.target.value))return;
  document.documentElement.dataset.texto=event.target.value;
  try{localStorage.setItem(sizeKey,event.target.value);}catch{}
 });
}
