import {colors,noise} from './mapa-paisagem.js';
import {gradient,ellipse,skyAndWater} from './mapa-lago.js';
import {foliage} from './mapa-jardim.js';
import {distance} from './mapa-via.js';
import {within} from './mapa-simbolos.js';
const {sin,cos,abs,min,max,PI}=Math;
const TWO=PI*2;
// A câmera da maquete usa coordenadas locais da planta e altura em metros ilustrativos.
export function drawScene(ctx,plan,lots,cam){
 const {w,h,angle,pitch,eye,walk,selected,light,lake,garden,time}=cam;
 const night=light==='night',dusk=light==='dusk',warm=night||dusk;
 const c=colors[light],f=cam.focal;
 const sa=sin(angle),ca=cos(angle),sp=sin(pitch),cp=cos(pitch);
 const horizon=h/2-f*Math.tan(pitch);
 const space=([x,y,z=0])=>{
  const dx=x-eye[0],dy=y-eye[1],dz=z-eye[2],d=sa*dx-ca*dy;
  return [ca*dx+sa*dy,sp*d+cp*dz,cp*d-sp*dz];
 };
 const project=([x,y,z])=>[w*.5+x*f/z,h*.5-y*f/z];
 const pos=p=>{const q=space(p);return q[2]>.32?project(q):null;};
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
  if(path.length<3||path.every(p=>p[0]<-3)||path.every(p=>p[0]>w+3)||path.every(p=>p[1]<-3)||path.every(p=>p[1]>h+3))return false;
  ctx.beginPath();ctx.moveTo(...path[0]);
  for(let i=1;i<path.length;i++)ctx.lineTo(...path[i]);
  ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(line){ctx.strokeStyle=line;ctx.lineWidth=thickness;ctx.stroke();}
  return true;
 }
 const view={ctx,w,h,f,angle,horizon,lake,c,time,night,dusk,face,pos,space};
 skyAndWater(view);
 if(lake)for(let i=1;i<lake.line.length;i++){
  const a=lake.line[i-1],b=lake.line[i],bank=p=>p.map((n,i)=>n+lake.outward[i]*.65);
  face([a,b,bank(b),bank(a)],night?'#8e9082':'#f4d39a');
 }
 const hot=new Set(lots.filter(a=>a.group===selected).map(a=>a.key));
 const hits=[],labels=[];
 for(const [k,poly] of Object.entries(plan.parcels)){
  const active=hot.has(k);
  const base=c.grass[Number(k)%2||0],tone=active?(night?'#744637':dusk?'#e9b773':'#e9cf91'):base;
  const ground=gradient(ctx,max(0,horizon),h,[tone,active?(night?'#483a32':'#f6dfad'):c.land]);
  face(poly,ground,active?'#dc5244':c.line,active?2.5:1);
 }
 face(plan.road,gradient(ctx,max(0,horizon),h,[night?'#5d575b':dusk?'#f8c087':'#f2d59f',c.road]),c.edge,1.3);
 for(const {p,s} of garden.pebbles){
  const d=space(p)[2];
  if(d<.85||d>75)continue;
  const point=pos(p);
  if(point&&point[0]>0&&point[0]<w&&point[1]<h){
   const r=s*f/d;
   ellipse(ctx,...point,r,.37*r,s>.1?'#fff5d175':'#73381e38');
  }
 }
 const objects=[];
 function radial(center,r,color){
  const p=pos(center);
  if(!p||r<=0||!Number.isFinite(r))return;
  const grad=ctx.createRadialGradient(...p,0,...p,r);grad.addColorStop(0,color);grad.addColorStop(1,'#ffbc3500');
  ctx.fillStyle=grad;ctx.fillRect(p[0]-r,p[1]-r,2*r,2*r);
 }
 foliage(view,garden,objects);
 for(let index=0;index<lots.length;index++){
  const lot=lots[index],{pos:center,normal,r,status,built}=lot;
  // Na vista comunitária, só a hora muda a iluminação de todas as fachadas.
  const neutral=lot.community===true,on=neutral||status==='on',lit=neutral?warm:on;
  const known=typeof built==='boolean'&&(neutral||status!=='unknown');
  const [x,y]=center,[nx,ny]=normal;
  const at=(a,b,z)=>[x+r*(ny*a+nx*b),y+r*(-nx*a+ny*b),r*z];
  const d=space(center)[2],poly=plan.parcels[lot.key];
  if(r<.15||d<-r*1.5||d>190)continue;
  const base=pos(center);
  if(base&&(base[0]<-f*r*2.6/d||base[0]>w+f*r*2.6/d||base[1]<-f*r*1.6/d||base[1]>h+f*r*3/d))continue;
  if(known&&built)face([at(-.9,-.8,0),at(1.10,-.9,0),at(1.12,.56,0),at(-.8,.62,0)],'#0b382544');
  // Caminho da varanda até o limite da própria parcela.
  if(known&&built){
   let stop=.72;
   const end=distance(center,lot.stop.p)/r;
   for(let t=.83;t<end;t+=.11){
    if(!within(at(.2,t,0),poly)||!within(at(.61,t,0),poly))break;
    stop=t;
   }
   if(stop>.84){
    face([at(.13,.72,0),at(.7,.72,0),at(.7,stop,0),at(.13,stop,0)],night?'#a3937e':dusk?'#ffda99':'#f1e3bc');
    if(d<55)for(let j=1;j<stop-.24;j+=.28){
     face([at(.21,j,.002),at(.62,j,.002),at(.62,j+.21,.002),at(.21,j+.21,.002)],night?'#b4aa9a':'#fff2d3');
    }
   }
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
     if(lit)radial(lamp,screen*.55,night?'#ffdb61f5':'#ffde59db');
     ctx.fillStyle=lit?'#ffdf59':'#9caaae';ctx.beginPath();ctx.arc(...p,max(2,screen*.10),0,TWO);ctx.fill();
     ctx.fillStyle=stem;ctx.fillRect(p[0]-screen*.16,p[1]-screen*.12,screen*.32,screen*.12);
     if(lit&&warm){
      radial(at(.32,0,.02),screen*.64,'#ffe07899');
      const floor=pos(at(.34,0,0));
      if(floor){
       const light=gradient(ctx,p[1],floor[1],['#fff19180','#ffd5530a']);
       ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(p[0],p[1]);
       ctx.lineTo(floor[0]-screen*.5,floor[1]);ctx.lineTo(floor[0]+screen*.5,floor[1]);ctx.fill();
      }
     }
    }
    return;
   }
   const wall=on?(night?'#275552':dusk?'#ffe1ae':'#fff3d6'):(night?'#273846':'#586974');
   const sideWall=on?(night?'#1a3c3d':'#d6c7a3'):(night?'#1f303c':'#44555d');
   const pane=on?(warm?'#ffe079':'#85c7ce'):'#303f49';
   const variant=Number(lot.key)%3;
   const roof=on?(night?'#297064':dusk?'#246955':['#21816b','#12755e','#1f706c'][variant]||'#12755e'):(night?'#506170':'#77848b');
   const panel=(x1,z1,x2,z2,color,dep=.737)=>local([[x1,dep,z1],[x2,dep,z1],[x2,dep,z2],[x1,dep,z2]],color);
   const a=.86*side,b=.73*front;
   if(abs(vx)>.86*r){
    local([[a,-.73,0],[a,.73,0],[a,.73,.91],[a,-.73,.91]],sideWall);
    const strip=(u,v,z,t,col)=>local([[a,u,z],[a,v,z],[a,v,t],[a,u,t]],col);
    for(const u of [-.51,.07]){
     strip(u,u+.33,.32,.67,pane);
     strip(u+.145,u+.174,.32,.67,sideWall);
     strip(u,u+.33,.483,.508,sideWall);
     strip(u-.04,u+.37,.27,.32,wall);
    }
    strip(-.73,.73,.74,.91,'#33290e38');
    strip(-.73,.73,.01,.08,'#41332242');
   }
   if(abs(vy)>.73*r){
    local([[-.86,b,0],[.86,b,0],[.86,b,.91],[0,b,1.5],[-.86,b,.91]],wall);
    if(vy>0){
     panel(-.68,.27,-.03,.72,sideWall);panel(-.63,.32,-.08,.67,pane);
     panel(-.37,.32,-.34,.67,wall);panel(-.63,.48,-.08,.51,wall);
     panel(.19,0,.63,.75,on?'#1d4740':'#35434d');
     panel(-.085,.98,.085,1.13,pane);
     if(on&&warm)radial(at(-.35,.75,.5),screen*.7,'#ffd16075');
     if(on&&!warm){
      panel(-.77,.27,-.68,.72,roof);panel(-.03,.27,.06,.72,roof);
      local([[.63,.74,0],[.77,1.08,0],[.77,1.08,.75],[.63,.74,.75]],'#b86438');
     }else panel(.23,.04,.59,.72,on?'#925737':'#46565c');
     // Soleira, degrau, floreira e lampião preservam a silhueta da casa.
     const wood=night?'#774d39':'#ad653a';
     panel(-.86,.775,.86,.9,'#36231230');
     panel(-.86,0,.16,.073,sideWall);
     panel(.66,0,.86,.073,sideWall);
     panel(-.74,.21,.02,.27,wood,.78);
     panel(.125,.75,.694,.795,wood);
     panel(.13,0,.19,.77,wood);panel(.63,0,.692,.77,wood);
     const ledge=(x,z,y,u,v,col)=>local([[x,y,z],[u,y,z],[u,v,z],[x,v,z]],col);
     ledge(.09,.055,.73,.73,1.06,night?'#aa9074':'#f9d795');
     panel(.09,.01,.73,.055,wood,1.06);
     if(!(on&&!warm))panel(.49,.36,.54,.406,'#eabd66');
     if(variant!==0){
      const left=variant===1?-.855:.09;
      for(const u of [left,.814])panel(u,.02,u+.046,.764,wood,1.10);
      local([[left-.06,.74,.88],[.94,.74,.88],[.94,1.20,.75],[left-.06,1.20,.75]],roof);
      panel(left-.06,.698,.94,.75,on?(night?'#164943':'#0b5d50'):'#485255',1.20);
      if(variant===1){
       panel(-.85,.255,.02,.304,wood,1.1);
       for(let j=0;j<7;j++)panel(-.798+j*.128,.02,-.766+j*.128,.27,sideWall,1.1);
      }
     }
     if(screen>13){
      for(let j=0;j<13;j++){
       const blossom=pos(at(-.707+j*.054,.808,.283+.037*noise(j*3+index)));
       if(!blossom)continue;
       const s=screen*.042;
       ellipse(ctx,...blossom,s*1.1,s,c.tree[2]);
       if(j%2)ellipse(ctx,blossom[0],blossom[1]-s*.55,s*.66,s*.63,c.flower[j%3]);
      }
      if(on&&warm){
       radial(at(.77,.79,.62),screen*.28,'#ffbd3ea1');
       panel(.735,.565,.805,.686,'#ffde86');
       radial(at(.37,1.03,.07),screen*.28,'#ffcf6169');
      }
     }
    }else{
     for(const u of [-.63,.19]){
      const rect=(x,z,x2,z2,color)=>local([[x,b,z],[x2,b,z],[x2,b,z2],[x,b,z2]],color);
      rect(u,.26,u+.45,.7,pane);rect(u+.21,.26,u+.24,.7,wall);rect(u,.44,u+.45,.48,wall);
      rect(u-.04,.23,u+.49,.27,sideWall);
     }
    }
   }
   for(const i of [-side,side]){
    const a=i*.99;
    local([[0,-.88,1.56],[a,-.88,.90],[a,.88,.90],[0,.88,1.56]],i>0?roof:(on?(night?'#19544d':'#0d5948'):'#506273'));
    if(screen>14){
     const z=u=>1.56-.66*u;
     for(let j=1;j<7;j++){
      const u=j/7,v=u+.018;
      local([[a*u,-.88,z(u)],[a*u,.88,z(u)],[a*v,.88,z(v)],[a*v,-.88,z(v)]],'#042b3240');
     }
     for(let j=0;j<8;j++){
      const u=-.87+j*.22;
      local([[0,u,1.56],[a,u,.9],[a,u+.012,.9],[0,u+.012,1.56]],'#fff8bb36');
     }
    }
    local([[0,.88*front,1.56],[a,.88*front,.90],[a,.88*front,.82],[0,.88*front,1.47]],roof);
   }
  }});
 }
 objects.sort((a,b)=>b.d-a.d).forEach(o=>o.draw());
 // Números permanecem legíveis mesmo sob perspectiva e não se sobrepõem.
 ctx.font='700 14px system-ui';ctx.textBaseline='middle';ctx.textAlign='center';
 labels.sort((a,b)=>Number(b.primary)-Number(a.primary)||a.d-b.d);
 for(const {lot,p:[x,y],primary} of labels){
  const text=lot.number+(lot.fraction?' · '+lot.fraction:''),r=max(15,ctx.measureText(text).width/2+8);
  if(x<r||x>w-r||y<78||y>h||hits.some(k=>abs(k.x-x)<k.r+r+4&&abs(k.y-y+13)<29))continue;
  ctx.fillStyle=primary?'#ac3434':'#113c42ed';
  ctx.beginPath();
  if(ctx.roundRect)ctx.roundRect(x-r,y-26,2*r,25,8);else ctx.rect(x-r,y-26,2*r,25);
  ctx.fill();ctx.fillStyle='#fff';ctx.fillText(text,x,y-13);
  hits.push({x,y:y-13,r,group:lot.group});
 }
 return hits;
}
