import {layoutVillage,distance,mix} from './mapa-via.js';
import {lakeside,garden,season} from './mapa-paisagem.js';
import {drawScene} from './mapa-cena.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function tour(host,plan,items,open){
 const {way,lots}=layoutVillage(plan,items);
 const lake=lakeside(plan),gardenScene=garden(plan,lots,lake);
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 host.innerHTML=`<canvas aria-label="Maquete ilustrativa do Pontal. Arraste para olhar em volta. Selecione o lote pela busca ou pelo número."></canvas>
  <div class="lot-tour-info">
   <select data-sky aria-label="Luz da maquete"><option value="auto">Luz do app</option><option value="day">Dia</option><option value="dusk">Pôr do sol</option><option value="night">Noite</option></select>
   <button type="button" data-lake ${lake?'':'hidden'}>Ver lago</button>
  </div>
  <span class="lot-tour-hint">Maquete · Arraste para olhar</span>
  <div class="lot-tour-tools">
  <button type="button" data-move="-1">← Recuar</button>
  <button type="button" data-turn="-1" aria-label="Olhar à esquerda">↶</button>
  <button type="button" data-reset>Frente</button>
  <button type="button" data-turn="1" aria-label="Olhar à direita">↷</button>
  <button type="button" data-move="1">Avançar →</button></div>`;
 const canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('Desenho indisponível');
 const route=way.route(),find=(key,term)=>lots.find(l=>l.group===key&&l.number.replace('-','')===String(term).toUpperCase().replace(/^LOTE|[\s-]/g,''))||lots.find(l=>l.group===key);
 let path=route,index=Math.floor(route.length*.38),yaw=0,tilt=0,walk=false,selected='',visible=false,drag=null,frame=0,animation=0,anchor=null;
 const location=i=>mix(path[Math.floor(i)],path[Math.min(path.length-1,Math.floor(i)+1)],i%1);
 const heading=i=>{
  const a=location(Math.max(0,i-5)),b=location(Math.min(i+5,path.length-1));
  return Math.atan2(b[0]-a[0],a[1]-b[1]);
 };
 const lightSelect=host.querySelector('[data-sky]'),lakeButton=host.querySelector('[data-lake]'),hint=host.querySelector('.lot-tour-hint');
 let onscreen=true,hits=[],clock=0,atLake=false,previous=null,lastSky='',pinch=1;
 const capture=()=>({yaw,tilt,index,selected,anchor,atLake,pinch,sky:lightSelect.value,previous});
 function setLake(value){
  atLake=!!(lake&&value);
  lakeButton.textContent=atLake?(previous?'Voltar':'Ver rua'):'Ver lago';
  lakeButton.setAttribute('aria-pressed',String(atLake));
 }
 function lakeView(){
  if(!lake)return;
  cancelAnimationFrame(animation);
  previous=selected||walk?{...capture(),previous:null}:null;
  path=route;tilt=0;yaw=0;anchor=null;pinch=1;
  const p=lake.shore(walk ? .04 : .43);
  const point=walk?p:[p[0]-lake.axis[0]*36,p[1]-lake.axis[1]*36];
  index=path.reduce((best,v,i)=>distance(v,point)<distance(path[best],point)?i:best,0);
  setLake(true);redraw();
 }
 function clearLake(){
  if(!atLake)return;
  yaw+=lake.bearing-heading(index)-(walk?0:.24);
  setLake(false);previous=null;
 }
 function restore(saved){
  const target=lots.find(l=>l.group===selected&&saved.anchor&&distance(l.pos,saved.anchor)<.001)||find(selected,'');
  path=saved.atLake?route:way.route(target?.stop);
  index=clamp(saved.index,0,path.length-1);yaw=saved.yaw;tilt=saved.tilt;anchor=saved.anchor;
  pinch=saved.pinch||1;previous=saved.previous;setLake(saved.atLake);
 }

 function paint(){
  frame=0;
  if(!host.isConnected){pause();return;}
  if(!visible||!onscreen||host.hidden)return;
  clearTimeout(clock);
  if(document.hidden||host.closest('[inert]')){clock=setTimeout(redraw,900);return;}
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(w<10||h<10)return;
  const scale=Math.min(2,window.devicePixelRatio||1);
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  }
  ctx.setTransform(scale,0,0,scale,0,0);
  const [x,y]=location(index);
  const angle=(atLake?lake.bearing:heading(index)+(walk?0:.24))+yaw;
  const focal=walk?Math.min(w*.74,h*1.1):Math.min(w*.95,h*1.23);
  const initialPitch=walk?(atLake ? .055 : .10):atLake?clamp(Math.atan(h*.265/focal),.18,.50):.75;
  const pitch=clamp(initialPitch+tilt,walk?-.38:.065,walk ? .57 : 1.39);
  const dist=(atLake?clamp(44*w/h+16,45,84):clamp(69*w/h,46,105))/pinch;
  const shift=walk?0:dist*Math.cos(pitch);
  let [cx,cy]=!walk&&anchor?anchor:[x,y];
  if(atLake&&!walk){
   const p=lake.shore(.43);
   cx=p[0]-lake.axis[0]*24;cy=p[1]-lake.axis[1]*24;
  }
  const eye=[cx-Math.sin(angle)*shift,cy+Math.cos(angle)*shift,walk?1.82:dist*Math.sin(pitch)];
  const root=document.documentElement.dataset;
  const sky=season(lightSelect.value,root.lighting,Date.now(),root.lightingMode!=='day');
  if(lastSky!==sky){host.dataset.skyMode=lastSky=sky;}
  hits=drawScene(ctx,plan,lots,{w,h,angle,pitch,eye,selected,walk,light:sky,garden:gardenScene,lake,
   focal:walk?focal*pinch:focal,time:motion.matches?0:performance.now()/1000});
  clock=setTimeout(redraw,motion.matches?30000:120);
  host.querySelector('[data-move="-1"]').disabled=index<=0;
  host.querySelector('[data-move="1"]').disabled=index>=path.length-1;
 }
 function redraw(){if(visible&&!frame)frame=requestAnimationFrame(paint);}
 function focus(key,term=''){
  setLake(false);previous=null;pinch=1;selected=key;
  const target=find(key,term);
  if(!key&&!term&&visible&&!walk&&lake){lakeView();return;}
  anchor=target?.pos;
  if(target&&visible){
   cancelAnimationFrame(animation);
   path=way.route(target.stop);
   index=path.reduce((best,p,i)=>distance(p,target.stop.p)<distance(path[best],target.stop.p)?i:best,0);
   const [x,y]=location(index);
   const facing=Math.atan2(target.pos[0]-x,y-target.pos[1]);
   yaw=facing-heading(index)-(walk?0:.24)+(walk?0:.37);
   tilt=walk?-.13:0;
  }
  redraw();
 }
 function move(step){
  hint.hidden=true;
  if(atLake&&!walk){
   anchor=lake.shore(.43).map((v,i)=>v-lake.axis[i]*24);
   tilt=-.35;
  }
  clearLake();
  const start=index,to=clamp(index+step*(walk?6:22),0,path.length-1);
  if(to===start)return;
  const fromAnchor=anchor;
  const time=performance.now(),short=matchMedia('(prefers-reduced-motion: reduce)').matches;
  cancelAnimationFrame(animation);
  const tick=now=>{
   if(!visible||!host.isConnected)return;
   const t=short?1:clamp((now-time)/360,0,1);
   index=start+(to-start)*t*t*(3-2*t);
   if(fromAnchor)anchor=t===1?null:mix(fromAnchor,location(index),t);
   redraw();
   if(t<1)animation=requestAnimationFrame(tick);
  };
  tick(time);
 }
 lightSelect.onchange=redraw;
 lakeButton.onclick=()=>{
  if(!atLake){lakeView();return;}
  if(previous){restore(previous);previous=null;redraw();return;}
  setLake(false);anchor=null;tilt=0;yaw=0;pinch=1;redraw();
 };
 for(const button of host.querySelectorAll('.lot-tour-tools button'))button.onclick=()=>{
  hint.hidden=true;
  if(button.dataset.move){move(Number(button.dataset.move));return;}
  if(button.dataset.turn)yaw+=Number(button.dataset.turn)*Math.PI/4;
  else{yaw=tilt=0;pinch=1;}
  redraw();
 };
 canvas.onpointerdown=e=>{
  if(!e.isPrimary)return;
  drag={x:e.clientX,y:e.clientY,yaw,tilt,moved:false};
  canvas.setPointerCapture(e.pointerId);
 };
 canvas.onpointermove=e=>{
  if(!drag||!e.isPrimary)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<5)return;
  drag.moved=true;hint.hidden=true;
  yaw=drag.yaw-dx/Math.max(200,canvas.clientWidth)*Math.PI;
  tilt=clamp(drag.tilt-dy/Math.max(200,canvas.clientHeight),walk?-.52:-.31,walk ? .46 : .54);
  redraw();
 };
 canvas.onpointerup=e=>{
  if(!drag||!e.isPrimary)return;
  if(!drag.moved){
   const {left,top}=canvas.getBoundingClientRect(),x=e.clientX-left,y=e.clientY-top;
   const target=hits.filter(p=>Math.abs(x-p.x)<=Math.max(p.r,22)&&Math.abs(y-p.y)<=22)
    .sort((a,b)=>distance([x,y],[a.x,a.y])-distance([x,y],[b.x,b.y]))[0];
   if(target)open(target.group);
  }
  drag=null;
 };
 canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;};
 let zoom=null;
 const spread=touches=>Math.hypot(touches[1].clientX-touches[0].clientX,touches[1].clientY-touches[0].clientY);
 canvas.addEventListener('touchstart',e=>{
  if(e.touches.length!==2)return;
  drag=null;zoom={start:spread(e.touches),value:pinch};e.preventDefault();
 },{passive:false});
 canvas.addEventListener('touchmove',e=>{
  if(!zoom||!zoom.start||e.touches.length!==2)return;
  e.preventDefault();pinch=clamp(zoom.value*spread(e.touches)/zoom.start,.75,2.25);redraw();
 },{passive:false});
 canvas.addEventListener('touchend',()=>{zoom=null;});
 canvas.addEventListener('touchcancel',()=>{zoom=null;});
 const size=new ResizeObserver(()=>{
  if(!host.isConnected){pause();return;}redraw();
 });
 const light=new MutationObserver(redraw);
 const active=new IntersectionObserver(entries=>{
  if(!host.isConnected){pause();return;}
  onscreen=entries.at(-1).isIntersecting;
  if(onscreen)redraw();else clearTimeout(clock);
 });

 function pause(){
  visible=false;clearTimeout(clock);active.disconnect();size.disconnect();light.disconnect();cancelAnimationFrame(animation);
  cancelAnimationFrame(frame);frame=0;
 }
 return {pause,focus,capture,show(mode,key,saved,term){
  cancelAnimationFrame(animation);
  visible=true;onscreen=true;walk=mode==='walk';yaw=tilt=0;
  active.observe(canvas);size.observe(canvas);light.observe(document.documentElement,{attributes:true,attributeFilter:['data-lighting','data-lighting-mode']});
  setLake(false);pinch=1;previous=null;selected=key||'';anchor=null;
  if(key)focus(key,term);
  else if(!walk&&lake)lakeView();
  else{
   path=route;
   index=Math.max(0,route.findIndex(p=>distance(p,lots[0]?.stop.p||route[0])<10));
  }
  if(saved&&saved.selected===key){
   restore(saved);
   if(saved.sky)lightSelect.value=saved.sky;
  }
  redraw();
 }};
}
