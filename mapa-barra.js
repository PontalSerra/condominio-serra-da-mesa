import {showDirections} from './rota-pontal.js';
// A rota permanece utilizável durante a leitura da planta e em caso de falha.
export function mapBar(host,showModal){
 if(!host.parentElement)return;
 let bar=host.parentElement.querySelector('.lot-modes');
 if(!bar){
  bar=document.createElement('div');
  bar.className='lot-modes';bar.setAttribute('role','group');bar.setAttribute('aria-label','Vistas e acesso ao Pontal');
  bar.innerHTML=`<button type="button" data-view="flat" aria-pressed="true">Mapa</button>
   <button type="button" data-view="model" aria-pressed="false" disabled>3D</button>
   <button type="button" data-view="walk" aria-pressed="false" disabled>Passear</button>
   <button type="button" data-directions>Como chegar</button>`;
  host.before(bar);
 }
 bar.querySelector('[data-directions]').onclick=()=>showDirections(showModal);
 return bar;
}
export function bindViews(host,bar,{plan,items,open,current}){
 if(!bar)return;
 const flat=host.querySelector('.plan-frame'),scene=host.querySelector('.lot-scene');
 let mode='flat',viewer=null,ticket=0;
 const mark=(key,term)=>viewer?.focus(key,term);
 function layout(name){
  mode=name;
  for(const button of bar.querySelectorAll('[data-view]'))button.setAttribute('aria-pressed',String(button.dataset.view===name));
  host.dataset.view=name;scene.hidden=name==='flat';flat.hidden=name!=='flat';
 }
 async function choose(name,state){
  const turn=++ticket;
  if(name==='flat'){
   viewer?.pause();layout(name);
   if(current())host.querySelector('.selected')?.scrollIntoView({block:'center',inline:'center'});
   return;
  }
  layout(name);
  try{
   if(!viewer){
    const {tour}=await import('./mapa-passeio.js');
    if(turn!==ticket||!host.isConnected)return;
    viewer=tour(scene,plan,items,open);
   }
   viewer.show(name,current(),state,host.querySelector('[data-map-find]').value);
  }catch{
   if(turn!==ticket||!host.isConnected)return;
   scene.textContent='Vista indisponível neste aparelho. Toque em Mapa para voltar à planta.';
   viewer=null;
  }
 }
 for(const b of bar.querySelectorAll('[data-view]')){
  b.disabled=false;b.onclick=()=>{if(mode!==b.dataset.view)choose(b.dataset.view);};
 }
 layout('flat');
 return {mark,capture:()=>({mode,view:viewer?.capture()}),restore:s=>choose(s?.mode||'flat',s?.view)};
}
