// Cenário inventado. Somente o motor gráfico é compartilhado com o app.
import {tour} from '../mapa-passeio.js';
export function passeio(host){
 const plan={road:[[-6,5],[6,5],[6,210],[-6,210]],lakeSide:[[-115,3],[-37,1],[0,5],[38,2],[125,3]],parcels:{}};
 const items=new Map(),names=['Ipê','Buriti','Pequi','Jatobá','Caju','Angico','Baru','Arara','Sabiá','Tucano','Garça','Bem-te-vi'];
 names.forEach((name,i)=>{
  const id=String(i+1),x=i%2?6:-46,y=Math.floor(i/2)*35+5;
  plan.parcels[id]=[[x,y],[x+40,y],[x+40,y+35],[x,y+35]];
  items.set(id,[{key:id,group:id,number:name,built:true,community:true}]);
 });
 const cam=tour(host,plan,items,id=>cam.focus(id));
 const canvas=host.querySelector('canvas'),sky=host.querySelector('select');
 canvas.setAttribute('aria-label','Cenário fictício. Arraste para olhar ao redor ou use os controles abaixo.');
 sky.options[0].remove();sky.value='dusk';
 const mode=document.createElement('button');mode.textContent='Caminhar';
 const show=walk=>{
  mode.textContent=walk?'Vista aérea':'Caminhar';
  cam.show(walk?'walk':'aerial','');
 };
 mode.onclick=()=>show(mode.textContent==='Caminhar');
 host.querySelector('.lot-tour-tools').append(mode);
 return {show:()=>show(false),pause:cam.pause};
}
