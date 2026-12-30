import {within} from './mapa-simbolos.js';
import {distance,mix} from './mapa-via.js';
import {solarTimes} from './temas.js';

const {sin,cos,PI,hypot,min,max,abs}=Math;
export const clamp=(v,l,h)=>max(l,min(v,h));
const add=([x,y],[u,v],s)=>[x+u*s,y+v*s];
const average=points=>points.reduce(([x,y],p)=>[x+p[0]/points.length,y+p[1]/points.length],[0,0]);
const normal=([x,y],[u,v])=>{const len=hypot(y-v,u-x)||1;return [(v-y)/len,(x-u)/len];};
export const noise=i=>{const x=sin(i*17.131+78.233)*43758.5453;return x-Math.floor(x);};
// A linha da planta é a referência local do lado do lago, sem datum geodésico.
// A extensão visual da água, o horizonte e os barcos são cenográficos.
export function lakeside(plan){
 const line=plan.lakeSide||[],first=line[0],last=line.at(-1);
 const interior=average(Object.values(plan.parcels).flat());
 const pts=line.map((p,i)=>[p,line[i+1]]).slice(0,-1).filter(([a,b])=>distance(a,b)>.001);
 if(!pts.length)return null;
 const total=pts.reduce((v,[a,b])=>v+distance(a,b),0);
 let outward=normal(first,last);
 if(distance(first,last)<.001)outward=normal(...pts[0]);
 const side=distance(add(first,outward,2),interior)>distance(first,interior)?1:-1;
 outward=outward.map(v=>v*side);
 function shore(fraction){
  let left=clamp(fraction,0,1)*total;
  for(const [a,b] of pts){
   const size=distance(a,b);
   if(left<=size)return mix(a,b,left/size);
   left-=size;
  }
  return last;
 }
 const across=[-outward[1]*side,outward[0]*side];
 const at=(u,v)=>add(shore(u),outward,v);
 const center=shore(.45);
 const axis=normal(shore(.32),shore(.57)).map(v=>v*side);
 const bearing=Math.atan2(axis[0],-axis[1]);
 // A água se estende para fora da curva original.
 const span=max(7000,total*6);
 const water=[...line,add(add(last,across,span),outward,span),add(add(first,across,-span),outward,span)];
 const shoreLots=Object.entries(plan.parcels).filter(([,poly])=>poly.some(p=>line.some(q=>distance(p,q)<.01))).map(([k])=>k);
 return {line,water,total,center,outward,bearing,shoreLots,shore,at,axis};
}
export function season(mode,lighting,now,automatic=true){
 if(['day','dusk','night'].includes(mode))return mode;
 if(lighting==='night')return 'night';
 const {sunset}=solarTimes(now);
 return automatic&&now>=sunset-45*60000&&now<sunset?'dusk':'day';
}
// A vegetação só precisa ser distribuída uma vez. O vento movimenta as copas.
export function garden(plan,lots,lake){
 const trees=[],plants=[],pebbles=[],edges=[];
 const parcels=Object.values(plan.parcels);
 const land=p=>!within(p,plan.road)&&!within(p,lake?.water||[]);
 const bounds=parcels.flat(),center=average(bounds);
 const tree=(p,s,type,seed)=>{
  if(trees.some(t=>distance(t.p,p)<(t.s+s)*.85))return;
  trees.push({p,s,type,seed});
 };
 for(const [index,l] of lots.entries()){
  const poly=plan.parcels[l.key],p=l.pos,r=l.r;
  if(!poly||!r)continue;
  const seed=Number(l.key)*101||index+100;
  const near=q=>lots.some(other=>other.key===l.key&&distance(q,other.pos)<other.r*1.7);
  const free=q=>within(q,poly)&&!near(q)&&land(q);
  const candidates=poly.map((v,i)=>mix(v,p,.24+.08*noise(seed+i))).filter(free);
  // Manter livre a vista da porta a partir da via.
  const view=q=>((q[0]-p[0])*l.normal[0]+(q[1]-p[1])*l.normal[1])/distance(q,p);
  let planted=0;
  for(const q of candidates.sort((a,b)=>view(a)-view(b))){
   if(view(q)>.52||planted>=2)continue;
   const f=noise(seed+planted);
   tree(q,1.15+f*.89,planted===0&&f>.56?'palm':f<.25?'cypress':'tree',seed+planted);
   planted++;
  }
  if(l.built){
   // Jardineiras baixas, nas laterais da varanda de cada casa.
   const [u,v]=l.normal;
   for(const [a,b] of [[-.81,1.02],[-.53,1.05],[-.23,1.01],[.93,.85]]){
    const q=[p[0]+r*(a*v+b*u),p[1]+r*(-a*u+b*v)];
    if(within(q,poly)&&land(q))plants.push({p:q,s:r*(.13+noise(seed+b*32)*.06),seed:seed+Math.floor(300*b),type:a<-.7?2:a<-.25?1:0});
   }
  }
  for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length];
   const q=mix(mix(a,b,.16+.58*noise(seed+28+i)),p,.14);
   if(free(q)&&view(q)<.92)plants.push({p:q,s:.44+noise(seed+i+3)*.58,seed:seed+i,type:i%3});
   if(!l.built||!free(q))continue;
   // Trechos de cerca no jardim se mantêm dentro do terreno.
   const s=mix(mix(a,b,.18),p,.055),e=mix(mix(a,b,.49),p,.055);
   if(i===0&&distance(s,e)>3&&distance(s,e)<10&&free(s)&&free(e)&&free(mix(s,e,.5))&&view(q)<.45)edges.push({s,e});
  }
 }
 const outside=p=>land(p)&&parcels.every(poly=>!within(p,poly));
 for(let i=0;i<bounds.length;i+=2){
  const [x,y]=bounds[i],seed=211+i;
  for(let j=0;j<3;j++){
   const out=[x+Math.sign(x-center[0])*(4+j*8+8*noise(seed+j)),y-5+noise(seed-j+8)*11];
   if(outside(out)&&!plan.road.some(v=>distance(v,out)<3))tree(out,1.5+noise(i+j*32)*2.1,noise(seed+j+2)<.18?'cypress':'tree',seed+j);
  }
 }
 if(lake)for(let i=1;i<17;i++){
  const p=lake.at((i+.25)/18,-1.4);
  if(!land(p)||lots.some(l=>distance(l.pos,p)<l.r*1.7))continue;
  if(i%5===2)tree(p,1.65,'palm',808+i);
  else plants.push({p,s:.58+noise(127+i)*.32,seed:i+1710,type:1});
 }
 // Grãos de cascalho no polígono da via, sem acrescentar atalhos.
 const xx=plan.road.map(p=>p[0]),yy=plan.road.map(p=>p[1]);
 const xmin=min(...xx),ymin=min(...yy),w=max(...xx)-xmin,h=max(...yy)-ymin;
 for(let i=0;i<3900;i++){
  const p=[xmin+w*noise(i+811),ymin+h*noise(i+5287)];
  if(within(p,plan.road))pebbles.push({p,s:.038+noise(8321+i)*.11});
 }
 return {trees,plants,pebbles,edges};
}
export const colors={
 day:{sky:['#488ed6','#89d8f3','#fff1c5'],cloud:'#fffbeb',hill:['#76abc2','#559c9d','#397f72'],land:'#a8cb77',grass:['#bdda86','#acd37b'],line:'#6b9c62',road:'#e9bd85',edge:'#c39462',water:['#81ced9','#2b94b7','#33bdc5','#86dfcf'],glint:'#fffbe2',sun:'#fff6b9',tree:['#165e4b','#318152','#69a742','#aacb51'],flower:['#ff6a53','#fff4ba','#d15c9e']},
 dusk:{sky:['#705a9a','#ff9392','#ffdb8a'],cloud:'#ffcb9c',hill:['#ab6c87','#775878','#4f5163'],land:'#a5a65f',grass:['#c7b769','#b4ab5d'],line:'#8b8053',road:'#e4a269',edge:'#ab7050',water:['#ffc489','#ae7894','#697fa8','#66b9b2'],glint:'#ffeba5',sun:'#fff9c8',tree:['#254344','#376450','#748345','#c1af4e'],flower:['#ff6652','#ffebb1','#ec7da3']},
 night:{sky:['#111936','#263d73','#7ca5bc'],cloud:'#a0c1d6',hill:['#426282','#254269','#183858'],land:'#1e4444',grass:['#2d5950','#25514d'],line:'#507572',road:'#876e65',edge:'#534744',water:['#517caa','#244467','#1e5271','#297281'],glint:'#c0e7ff',sun:'#ffeed1',tree:['#0d2933','#134443','#235956','#3e7e63'],flower:['#f57d7d','#fedf8d','#da85af']}
};
