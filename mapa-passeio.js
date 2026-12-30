import {layoutVillage,distance,mix} from './mapa-via.js';
import {drawScene} from './mapa-cena.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function tour(host,plan,items,open){
 const {way,lots}=layoutVillage(plan,items);
 host.innerHTML=`<canvas aria-label="Maquete ilustrativa do Pontal. Arraste para olhar em volta. Selecione o lote pela busca ou pelo número."></canvas>
  <div class="lot-tour-info">Maquete · Arraste para olhar</div>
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
 let hits=[];
 function paint(){
  frame=0;
  if(!visible||!host.isConnected||host.hidden)return;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(w<10||h<10)return;
  const scale=Math.min(2,window.devicePixelRatio||1);
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  }
  ctx.setTransform(scale,0,0,scale,0,0);
  const [x,y]=location(index),angle=heading(index)+yaw+(walk?0:.24),pitch=(walk ? .10 : .83)+tilt;
  const dist=walk?0:Math.min(115,Math.max(58,78*w/h));
  const shift=dist*Math.cos(pitch);
  const [cx,cy]=!walk&&anchor?anchor:[x,y];
  const eye=[cx-Math.sin(angle)*shift,cy+Math.cos(angle)*shift,walk?1.82:dist*Math.sin(pitch)];
  const night=document.documentElement.dataset.lighting==='night';
  hits=drawScene(ctx,plan,lots,{w,h,angle,pitch,eye,selected,walk,night});
  host.querySelector('[data-move="-1"]').disabled=index<=0;
  host.querySelector('[data-move="1"]').disabled=index>=path.length-1;
 }
 function redraw(){if(visible&&!frame)frame=requestAnimationFrame(paint);}
 function focus(key,term=''){
  selected=key;
  const target=find(key,term);
  anchor=target?.pos;
  if(target&&visible){
   cancelAnimationFrame(animation);
   path=way.route(target.stop);
   index=path.reduce((best,p,i)=>distance(p,target.stop.p)<distance(path[best],target.stop.p)?i:best,0);
   const [x,y]=location(index);
   yaw=walk?Math.atan2(target.pos[0]-x,y-target.pos[1])-heading(index):0;
   tilt=walk?-.16:0;
  }
  redraw();
 }
 function move(step){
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
 for(const button of host.querySelectorAll('button'))button.onclick=()=>{
  if(button.dataset.move){move(Number(button.dataset.move));return;}
  if(button.dataset.turn)yaw+=Number(button.dataset.turn)*Math.PI/4;
  else yaw=tilt=0;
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
  drag.moved=true;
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
 const size=new ResizeObserver(()=>{
  if(!host.isConnected){pause();return;}redraw();
 });
 const light=new MutationObserver(redraw);
 function pause(){
  visible=false;size.disconnect();light.disconnect();cancelAnimationFrame(animation);
  cancelAnimationFrame(frame);frame=0;
 }
 return {pause,focus,capture:()=>({yaw,tilt,index,selected,anchor}),show(mode,key,saved,term){
  cancelAnimationFrame(animation);
  visible=true;walk=mode==='walk';yaw=tilt=0;
  size.observe(canvas);light.observe(document.documentElement,{attributes:true,attributeFilter:['data-lighting']});
  if(key)focus(key,term);else if(walk&&index===Math.floor(route.length*.38))index=Math.max(0,route.findIndex(p=>distance(p,lots[0]?.stop.p||route[0])<10));
  if(saved&&saved.selected===key){anchor=saved.anchor;index=clamp(saved.index,0,path.length-1);yaw=saved.yaw;tilt=saved.tilt;}
  redraw();
 }};
}
