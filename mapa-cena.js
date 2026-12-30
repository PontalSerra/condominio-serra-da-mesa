import {distance,mix} from './mapa-via.js';
import {within} from './mapa-simbolos.js';
const {sin,cos,abs,min,max,PI}=Math;
const TWO=PI*2;
const palette={
 day:{sky:['#70b8db','#f3eac5'],land:'#a5c98b',hill:'#75a79a',grass:['#bedc98','#b4d594'],line:'#819e70',road:'#e4c090',edge:'#bb9466',lake:'#61adbd',tree:['#367853','#689b4d','#85af5e']},
 night:{sky:['#0a1935','#5a7588'],land:'#274c48',hill:'#254559',grass:['#2e5851','#2a534d'],line:'#52816e',road:'#84725f',edge:'#635448',lake:'#246678',tree:['#133e37','#1c5544','#226653']}
};
// A câmera da maquete usa coordenadas locais da planta e altura em metros ilustrativos.
export function drawScene(ctx,plan,lots,cam){
 const {w,h,angle,pitch,eye,walk,selected,night}=cam;
 const c=palette[night?'night':'day'],f=walk?min(w*.74,h*1.1):min(w*1.05,h*1.35);
 const sa=sin(angle),ca=cos(angle),sp=sin(pitch),cp=cos(pitch);
 const horizon=h/2-f*Math.tan(pitch);
 const space=([x,y,z=0])=>{
  const dx=x-eye[0],dy=y-eye[1],dz=z-eye[2],d=sa*dx-ca*dy;
  return [ca*dx+sa*dy,sp*d+cp*dz,cp*d-sp*dz];
 };
 const project=([x,y,z])=>[w*.5+x*f/z,h*.5-y*f/z];
 const pos=p=>{const q=space(p);return q[2]>.32?project(q):null;};
 const sky=ctx.createLinearGradient(0,0,0,max(5,horizon));
 sky.addColorStop(0,c.sky[0]);sky.addColorStop(1,c.sky[1]);
 ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 if(horizon>0){
  if(night){
   for(let n=1;n<109;n++){
    const ang=2*PI*((n*.618034)%1)-angle;
    if(cos(ang)<.22)continue;
    ctx.fillStyle='#faf9caaa';ctx.fillRect(w/2+f*Math.tan(ang),horizon*(.07+.79*((n*.3171)%1)),n%2+1,1.4);
   }
  }
  let a=-.43-angle;a-=Math.round(a/TWO)*TWO;
  const x=w*.5+f*Math.tan(a);
  if(abs(a)<1.42){
   const y=horizon-min(h*.23,108);
   const glow=ctx.createRadialGradient(x,y,1,x,y,58);
   glow.addColorStop(0,night?'#e9fbffbb':'#fff4b2dd');glow.addColorStop(1,'#fff1b600');
   ctx.fillStyle=glow;ctx.fillRect(x-58,y-58,116,116);
   ctx.beginPath();ctx.arc(x,y,12,0,TWO);ctx.fillStyle=night?'#e3f2ff':'#fffbe6';ctx.fill();
  }
  for(let i=0;i<2;i++){
   ctx.beginPath();ctx.moveTo(0,horizon);
   for(let px=0;px<=w+6;px+=6){
    const k=angle+Math.atan2(px-w/2,f);
    ctx.lineTo(px,horizon-(i?14:30)-sin(8*k+i)*10-sin(19*k)*4-cos(37*k)*2);
   }
   ctx.lineTo(w,horizon);ctx.closePath();ctx.fillStyle=i?c.hill:night?'#39516a':'#8fb3ac';ctx.fill();
  }
 }
 ctx.fillStyle=c.land;ctx.fillRect(0,max(0,horizon),w,h);
 function face(vertices,fill,line,thickness=.8){
  const v=vertices.map(space),path=[];
  for(let i=0;i<v.length;i++){
   const p=v[i],q=v[(i+1)%v.length],z=.32;
   if(p[2]>=z)path.push(project(p));
   if((p[2]>=z)!==(q[2]>=z)){
    const t=(z-p[2])/(q[2]-p[2]);
    path.push(project([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,z]));
   }
  }
  if(path.length<3)return;
  ctx.beginPath();ctx.moveTo(...path[0]);
  for(let i=1;i<path.length;i++)ctx.lineTo(...path[i]);
  ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(line){ctx.strokeStyle=line;ctx.lineWidth=thickness;ctx.stroke();}
 }
 const lake=plan.lakeSide;
 face([...lake,[lake.at(-1)[0]+60,-160],[lake[0][0]-60,-160]],c.lake);
 const hot=new Set(lots.filter(a=>a.group===selected).map(a=>a.key));
 const hits=[],labels=[];
 for(const [k,poly] of Object.entries(plan.parcels)){
  face(poly,hot.has(k)?(night?'#774c40':'#f1d6a7'):c.grass[Number(k)%2||0],hot.has(k)?'#dc5244':c.line,hot.has(k)?2.5:1);
 }
 face(plan.road,c.road,c.edge,1.3);
 const objects=[];
 function radial(center,r,color){
  const p=pos(center);
  if(!p||r<=0||!Number.isFinite(r))return;
  const grad=ctx.createRadialGradient(...p,0,...p,r);grad.addColorStop(0,color);grad.addColorStop(1,'#ffbc3500');
  ctx.fillStyle=grad;ctx.fillRect(p[0]-r,p[1]-r,2*r,2*r);
 }
 function tree([x,y],s){
  const d=space([x,y])[2];
  if(d<.7||d>125)return;
  objects.push({d,draw(){
   const p=pos([x,y]),t=pos([x,y,s*2.4]);if(!p||!t)return;
   const r=s*f/d;
   ctx.beginPath();ctx.ellipse(p[0]+r*.38,p[1],r*1.2,r*.31,0,0,TWO);ctx.fillStyle='#0a352635';ctx.fill();
   ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...t);ctx.lineWidth=max(1,r*.27);ctx.strokeStyle=night?'#403939':'#765538';ctx.stroke();
   for(const [a,b,size,i] of [[.2,.24,1,0],[-.47,.13,.71,1],[0,-.37,.79,1],[-.2,-.63,.46,2]]){
    ctx.beginPath();ctx.arc(t[0]+a*r,t[1]+b*r,size*r,0,TWO);ctx.fillStyle=c.tree[i];ctx.fill();
   }
  }});
 }
 for(let index=0;index<lots.length;index++){
  const lot=lots[index],{pos:center,normal,r,status,built}=lot;
  const on=status==='on',off=status==='off',known=typeof built==='boolean'&&(on||off);
  const [x,y]=center,[nx,ny]=normal;
  const at=(a,b,z)=>[x+r*(ny*a+nx*b),y+r*(-nx*a+ny*b),r*z];
  const d=space(center)[2],poly=plan.parcels[lot.key];
  if(r<.15||d<-r*1.5||d>190)continue;
  const pts=poly.filter(p=>distance(p,center)>r*2);
  if(pts.length){
   const p=mix(pts[index%pts.length],center,.30);
   if(within(p,poly)&&distance(p,center)>r*1.45)tree(p,min(1.65,r*.45));
  }
  if(known&&built)face([at(-.9,-.8,0),at(1.35,-.9,0),at(1.12,.56,0),at(-.8,.62,0)],'#0b38252c');
  // Caminho da varanda até o limite da própria parcela.
  if(known&&built){
   let stop=.72;
   const end=distance(center,lot.stop.p)/r;
   for(let t=.83;t<end;t+=.11){
    if(!within(at(.2,t,0),poly)||!within(at(.61,t,0),poly))break;
    stop=t;
   }
   if(stop>.84)face([at(.2,.72,0),at(.61,.72,0),at(.61,stop,0),at(.2,stop,0)],night?'#9c927a':'#f1e3bc');
  }
  const primary=selected===lot.group;
  const roofHeight=known?(built?1.56:1.32):.36;
  const labelPos=pos(at(0,0,roofHeight+.08));
  if(labelPos&&d>1&&d<(walk?62:165))labels.push({lot,p:labelPos,d,primary});
  if(!known||d<.25)continue;
  objects.push({d,draw(){
   const local=(vs,fill,edge)=>face(vs.map(p=>at(...p)),fill,edge);
   const screen=f*r/d;
   const vx=(eye[0]-x)*ny-(eye[1]-y)*nx,vy=(eye[0]-x)*nx+(eye[1]-y)*ny;
   const side=vx>=0?1:-1,front=vy>=0?1:-1;
   if(!built){
    const stem=on?(night?'#123f3d':'#126756'):'#626e73';
    for(const [a,b,s,z,color] of [[0,0,.047,1.22,stem],[0,0,.105,.15,stem]]){
     local([[-s,s*front,0],[s,s*front,0],[s,s*front,z],[-s,s*front,z]],color);
     local([[s*side,-s,0],[s*side,s,0],[s*side,s,z],[s*side,-s,z]],color);
    }
    local([[-.04,0,1.17],[.35,0,1.17],[.35,0,1.25],[-.04,0,1.25]],stem);
    const arm=pos(at(0,0,1.2)),head=pos(at(.34,0,1.2));
    if(arm&&head){ctx.strokeStyle=stem;ctx.lineWidth=max(1.5,screen*.075);ctx.beginPath();ctx.moveTo(...arm);ctx.lineTo(...head);ctx.stroke();}
    const lamp=at(.34,0,1.13),p=pos(lamp);
    if(p){
     if(on)radial(lamp,screen*.55,night?'#ffdb61f5':'#ffde59db');
     ctx.fillStyle=on?'#ffdf59':'#9caaae';ctx.beginPath();ctx.arc(...p,max(2,screen*.10),0,TWO);ctx.fill();
     ctx.fillStyle=stem;ctx.fillRect(p[0]-screen*.16,p[1]-screen*.12,screen*.32,screen*.12);
     if(on&&night)radial(at(.32,0,.02),screen*.62,'#ffe0789c');
    }
    return;
   }
   const wall=on?(night?'#275552':'#fff3d6'):(night?'#273846':'#586974');
   const sideWall=on?(night?'#1a3c3d':'#d6c7a3'):(night?'#1f303c':'#44555d');
   const pane=on?(night?'#ffe06c':'#85c7ce'):'#303f49';
   const roof=on?(night?'#297064':'#12755e'):(night?'#506170':'#77848b');
   const panel=(x1,z1,x2,z2,color,dep=.737)=>local([[x1,dep,z1],[x2,dep,z1],[x2,dep,z2],[x1,dep,z2]],color);
   const a=.86*side,b=.73*front;
   if(abs(vx)>.86*r){
    local([[a,-.73,0],[a,.73,0],[a,.73,.91],[a,-.73,.91]],sideWall);
    for(const u of [-.51,.07])local([[a,u,.32],[a,u+.33,.32],[a,u+.33,.67],[a,u,.67]],pane);
   }
   if(abs(vy)>.73*r){
    local([[-.86,b,0],[.86,b,0],[.86,b,.91],[0,b,1.5],[-.86,b,.91]],wall);
    if(vy>0){
     panel(-.68,.27,-.03,.72,sideWall);panel(-.63,.32,-.08,.67,pane);
     panel(-.37,.32,-.34,.67,wall);panel(-.63,.48,-.08,.51,wall);
     panel(.19,0,.63,.75,on?'#1d4740':'#35434d');
     panel(-.085,.98,.085,1.13,pane);
     if(on&&night)radial(at(-.35,.75,.5),screen*.7,'#ffd16075');
     if(on&&!night){
      panel(-.77,.27,-.68,.72,roof);panel(-.03,.27,.06,.72,roof);
      local([[.63,.74,0],[.77,1.08,0],[.77,1.08,.75],[.63,.74,.75]],'#b86438');
     }else panel(.23,.04,.59,.72,on?'#925737':'#46565c');
    }
   }
   for(const i of [-side,side]){
    const a=i*.99;
    local([[0,-.88,1.56],[a,-.88,.90],[a,.88,.90],[0,.88,1.56]],i>0?roof:(on?(night?'#19544d':'#0d5948'):'#506273'));
    local([[0,.88*front,1.56],[a,.88*front,.90],[a,.88*front,.82],[0,.88*front,1.47]],roof);
   }
  }});
 }
 // Vegetação cenográfica no entorno, sem estimar construções externas.
 const bounds=Object.values(plan.parcels).flat();
 const middle=bounds.reduce((sum,p)=>sum+p[0],0)/bounds.length;
 for(let i=0;i<bounds.length;i+=3){
  const [x,y]=bounds[i],side=x<middle?-1:1;
  if(distance([x,y],eye)>125)continue;
  const outer=[x+side*(6+i%8),y+2];
  if(within(outer,plan.road)||Object.values(plan.parcels).some(poly=>within(outer,poly)))continue;
  if(outer[1]<min(...lake.map(p=>p[1])))continue;
  tree(outer,1.65+i%4*.3);
 }
 objects.sort((a,b)=>b.d-a.d).forEach(o=>o.draw());
 // Números permanecem legíveis mesmo sob perspectiva e não se sobrepõem.
 ctx.font='700 14px system-ui';ctx.textBaseline='middle';ctx.textAlign='center';
 labels.sort((a,b)=>Number(b.primary)-Number(a.primary)||a.d-b.d);
 for(const {lot,p:[x,y],primary} of labels){
  const text=lot.number+(lot.fraction?' · '+lot.fraction:''),r=max(15,ctx.measureText(text).width/2+8);
  if(x<r||x>w-r||y<28||y>h||y<64&&x-r<204||hits.some(k=>abs(k.x-x)<k.r+r+4&&abs(k.y-y+13)<29))continue;
  ctx.fillStyle=primary?'#ac3434':'#113c42ed';
  ctx.beginPath();
  if(ctx.roundRect)ctx.roundRect(x-r,y-26,2*r,25,8);else ctx.rect(x-r,y-26,2*r,25);
  ctx.fill();ctx.fillStyle='#fff';ctx.fillText(text,x,y-13);
  hits.push({x,y:y-13,r,group:lot.group});
 }
 return hits;
}
