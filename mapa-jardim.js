import {ellipse,gradient} from './mapa-lago.js';
import {noise} from './mapa-paisagem.js';
import {mix} from './mapa-via.js';
const {sin,cos,min,max}=Math;
export function foliage(view,garden,objects){
 const {ctx,space,pos,f,w,h,night,c,time:t,face}=view;
 const [shade,medium,bright,tip]=c.tree;
 function place({p,s,type,seed},shrub){
  const q=space(p),d=q[2];
  if(d<1.35||d>154)return;
  const base=pos(p),r=f*s/d;
  if(!base||base[0]<-r*2||base[0]>w+r*2||base[1]<-r*2||base[1]>h+r*6)return;
  const palm=type==='palm',cypress=type==='cypress';
  const top=pos([...p,s*(shrub ? .63 : palm?3.57:cypress?2.3:2.04)]);
  if(!top)return;
  const wind=sin(t*1.12+seed*.42)+.46*sin(t*1.9+seed),sway=r*(palm ? .11 : .048)*wind;
  const x=top[0]+sway,y=top[1],k=noise(seed+501);
  ellipse(ctx,base[0]+r*.25,base[1],r*(shrub ? .94 : 1.16),r*.35,night?'#082a325b':'#354d2538');
  objects.push({d,draw(){
   if(!shrub){
    ctx.beginPath();ctx.moveTo(...base);
    ctx.quadraticCurveTo(base[0]+(palm?r*.23:0),base[1]*.42+y*.58,x,y);
    ctx.strokeStyle=night?'#202c34':palm?'#925f40':'#774331';ctx.lineCap='round';
    ctx.lineWidth=max(.9,r*(palm ? .16 : .28));ctx.stroke();
   }
   if(palm){
    for(let j=0;j<10;j++){
     const a=j*2.4+seed,dx=cos(a)*r*(1.05+noise(j+seed)*.61);
     const dy=(sin(a)*.88+.22+.06*wind)*r;
     const lift=r*(.65+noise(seed+j+29)*.6);
     ctx.fillStyle=[shade,medium,bright,tip,medium][j%5];
     ctx.beginPath();ctx.moveTo(x,y);
     ctx.quadraticCurveTo(x+dx*.69,y+dy*.35-lift,x+dx,y+dy);
     ctx.quadraticCurveTo(x+dx*.55,y+dy*.33-lift*.37,x,y);ctx.fill();
    }
    ellipse(ctx,x,y+.11*r,r*.14,r*.18,night?shade:'#ad6a33');
    return;
   }
   if(cypress){
    for(let j=0;j<3;j++){
     const a=j*.14;
     ellipse(ctx,x-a*r,y-a*r,.69*r*(1-a*1.62),r*(1.98-2*a),[shade,medium,bright][j]);
    }
    return;
   }
   const leaves=shrub?[[.16,0,1],[-.42,-.03,.59],[.08,-.21,.58]]:
    [[.16,.24,1.04],[-.52,.1,.75],[.49,-.16,.68],[-.08,-.41,.87],[-.28,-.68,.52]];
   const fill=r>8?gradient(ctx,y-r,y+r,[k>.28?tip:bright,medium,shade]):null;
   for(const [j,[a,b,size]] of leaves.entries()){
    const color=(shrub?[shade,medium,bright]:[shade,medium,medium,fill||bright,bright])[j];
    ellipse(ctx,x+(a+sin(j+t+seed)*.021)*r,y+b*r,size*r,size*r*(shrub ? .67 : .99),color);
   }
   if(r>7){
    for(let i=0;i<(shrub?8:11);i++){
     const a=noise(i+seed)-.55,b=noise(i*109+seed+117)-.6;
     const px=x+(a*1.28-.06)*r,py=y+(shrub?b*.69-.2:b*.96-.63)*r;
     const flower=shrub&&type!==1,fruit=!shrub&&k>.68;
     const rr=r*(flower ? .11 : fruit ? .061 : .077);
     ellipse(ctx,px,py,rr,rr,flower?c.flower[(i%3===0?1:type)]:fruit?(night?'#b27d51':'#ffb74a'):tip+'a6');
    }
   }
  }});
 }
 for(const tree of garden.trees)place(tree,false);
 for(const plant of garden.plants)place(plant,true);
 for(const {s,e} of garden.edges){
  const d=space(mix(s,e,.5))[2];
  if(d<2||d>65)continue;
  const start=pos(s),end=pos(e);
  if(!start||!end||max(start[0],end[0])<-15||min(start[0],end[0])>w+15)continue;
  objects.push({d,draw(){
   for(const z of [.3,.65])face([[...s,z],[...e,z],[...e,z+.09],[...s,z+.09]],night?'#668384':'#dab883');
   for(let i=0;i<=3;i++){
    const p=mix(s,e,i/3),a=pos(p),b=pos([...p,.94]);
    if(a&&b){ctx.strokeStyle=night?'#8da4a0':'#ffedbf';ctx.lineWidth=max(1,f*.15/d);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}
   }
  }});
 }
}
