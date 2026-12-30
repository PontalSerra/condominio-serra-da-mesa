import {clamp,noise} from './mapa-paisagem.js';
import {within} from './mapa-simbolos.js';
const {PI,sin,cos,abs,min,max}=Math;
const turn=2*PI;
export function gradient(ctx,top,bottom,colors){
 const g=ctx.createLinearGradient(0,top,0,max(top+1,bottom));
 colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
 return g;
}
export function ellipse(ctx,x,y,r,s,color){
 if(!(r>0&&s>0))return;
 ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,r,s,0,0,turn);ctx.fill();
}
function haze(ctx,x,y,r,color){
 const glow=ctx.createRadialGradient(x,y,0,x,y,r);
 glow.addColorStop(0,color);glow.addColorStop(1,color.slice(0,7)+'00');
 ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,2*r,2*r);
}
// A paisagem acompanha a rotação horizontal da câmera. O horizonte não é uma medição de relevo.
export function skyAndWater(view){
 const {ctx,w,h,f,angle,horizon:Y,lake,c,time:t,night,dusk,face,pos,space}=view;
 const scale=clamp(f/400,.6,1.8),slant=(lake?.bearing??0)-angle-.11;
 const lightX=cos(slant)>.28?w*.5+f*Math.tan(slant):-w*2;
 const len=clamp(min(h*.18,f*.21),45,148),lowSun=dusk ? .68 : .96;
 const lightY=Y-len*lowSun,r=clamp(f*(dusk ? .055 : .042),12,38);
 ctx.fillStyle=c.land;ctx.fillRect(0,0,w,h);
 if(Y>0){
  ctx.fillStyle=gradient(ctx,0,Y,c.sky);ctx.fillRect(0,0,w,Y+.5);
  if(night){
   for(let i=0;i<510;i++){
    const a=turn*noise(i*63)-angle;
    if(cos(a)<.30)continue;
    const x=w/2+f*Math.tan(a),y=Y-f*(.03+.76*noise(i*17));
    if(x<0||x>w||y<0||y>Y)continue;
    const b=(.36+.64*noise(i+66))*(1+.2*sin(t*1.4+i));
    ellipse(ctx,x,y,b,b,'#f9fbffe0');
    if(i%12===0){
     haze(ctx,x,y,5,'#bcf5ff8c');
     ctx.fillStyle='#fffbdc';ctx.fillRect(x-.4,y-2.1,.8,4.2);ctx.fillRect(x-1.65,y-.4,3.3,.8);
    }
   }
  }
  if(lightX>-200&&lightX<w+200){
   haze(ctx,lightX,lightY,r*6,night?'#bde3ff77':dusk?'#ffb254ef':'#ffffbeae');
   haze(ctx,lightX,lightY,r*2.8,night?'#e0eefc8d':'#fff6ace5');
   ellipse(ctx,lightX,lightY,r,r,c.sun);
   if(night){
    for(const [u,v,s] of [[-.26,-.28,.24],[.58,.21,.12],[.05,.39,.17]])ellipse(ctx,lightX+u*r,lightY+v*r,s*r,s*r,'#e3ceae78');
   }
  }
  for(let k=0;k<25;k++){
   const a=k*turn/25-angle+t*.002;
   if(cos(a)<.3)continue;
   const x=w/2+f*Math.tan(a),y=Y-(.16+.44*noise(k+65))*f,s=(.05+.09*noise(k*15+33))*f;
   if(y<0||x<-2*s||x>w+2*s)continue;
   ctx.save();ctx.globalAlpha=night ? .09 : dusk ? .32 : .55;
   ctx.beginPath();
   ctx.moveTo(x-s,y);ctx.bezierCurveTo(x-s*.75,y-s*.14,x-s*.49,y-s*.06,x-s*.38,y-s*.13);
   ctx.bezierCurveTo(x-s*.06,y-s*.56,x+s*.23,y-s*.16,x+s*.38,y-s*.15);
   ctx.quadraticCurveTo(x+s*.8,y-s*.15,x+s,y);ctx.closePath();ctx.fillStyle=c.cloud;ctx.fill();ctx.restore();
  }
  for(let i=0;i<3;i++){
   ctx.beginPath();ctx.moveTo(0,Y);
   for(let px=0;px<=w+4;px+=4){
    const a=angle+Math.atan2(px-w/2,f);
    const ridge=sin(a*9+i*3)+.6*sin(15*a+i*1.47)+.25*cos(41*a)+.13*cos(a*88+i);
    ctx.lineTo(px,Y-len*(.37-i*.116+ridge*(.092-.017*i)));
   }
   ctx.lineTo(w,Y+1);ctx.lineTo(0,Y+1);ctx.closePath();
   ctx.fillStyle=gradient(ctx,Y-len*.4,Y,[c.hill[i],c.hill[i+1]||c.hill[2]]);ctx.fill();
  }
  if(!night)for(let i=0;i<5;i++){
   const a=(lake?.bearing??0)-angle+.05+i*.061+.12*sin(.05*t)+.13*sin(t*.11+i*.06);
   if(cos(a)<.35)continue;
   const x=w/2+f*Math.tan(a),y=Y-len*(.84+.08*(i%3)+.11*sin(i*1.72+t*.35));
   const s=(1+noise(i+41)*.75)*scale*3.25,flap=(.33+.48*sin(t*4+i*1.18))*s;
   ctx.lineCap='round';ctx.lineWidth=1.5*scale;ctx.strokeStyle='#203b4be0';ctx.beginPath();
   ctx.moveTo(x-s,y-flap);ctx.quadraticCurveTo(x-s*.4,y-s*.48,x,y);
   ctx.quadraticCurveTo(x+s*.36,y-s*.48,x+s,y-flap);ctx.stroke();
  }
 }
 if(!lake)return;
 const d=space(lake.center)[2];
 if(d<-lake.total&&cos(slant)<-.3)return;
 const y=pos(lake.center)?.[1]||h;
 ctx.save();
 if(!face(lake.water,gradient(ctx,Y,max(Y+50,y+12),c.water))){ctx.restore();return;}
 ctx.clip();
 if(Y>-10){
  haze(ctx,lightX,Y,scale*108,night?'#9abdff75':dusk?'#ffa55bbb':'#a2fcf955');
  ctx.fillStyle=c.glint+'63';ctx.fillRect(0,Y,w,1.5);
 }
 // A cor da água muda com a profundidade aparente e a luz refletida.
 const top=max(0,Y),height=max(0,h-top);
 for(let i=0;i<max(175,w*.65);i++){
  const depth=noise(i+156)**2,yy=top+height*depth,xx=noise(613+i)*w;
  const l=(1+17*depth)*(.8+.6*cos(i+t*1.4));
  ctx.fillStyle=i%3?c.glint+'55':'#10395532';
  ctx.fillRect(xx+2*sin(i+t*.67),yy,l,.4+depth);
 }
 if(lightX>-80&&lightX<w+80)for(let n=0;n<102;n++){
  const a=noise(555+n),y=Y+a*a*min(h,f*.66);
  const x=lightX+(noise(n+326)-.5)*r*(.8+4.8*a)+sin(t+n)*4;
  ctx.fillStyle=c.glint+(n%3?'b2':'56');
  ctx.fillRect(x,y,r*(.38+noise(n+211))*(.61+.33*sin(n+t*1.8)),.8+a);
 }
 for(let i=0;i<3;i++){
  ctx.beginPath();
  let active=false;
  for(let j=0;j<=88;j++){
   const p=pos(lake.at(j/88,(.36+i*.6)+.22*sin(t*1.42+j*.6+i)));
   if(!p){active=false;continue;}
   if(active)ctx.lineTo(...p);else ctx.moveTo(...p);
   active=true;
  }
  ctx.strokeStyle=c.glint+(i?'74':'b4');ctx.lineWidth=i?1:2.5;ctx.stroke();
 }
 // Barquinhos da ilustração. Não são dados de embarcações ou posições reais.
 for(const [i,u,z] of [[2,.49,27],[0,.30,13],[1,.59,8],[3,.77,14]]){
  const spot=lake.at(u+.016*sin(.24*t+i),z+.3*sin(.63*t+i)),p=pos(spot);
  if(!p||!within(spot,lake.water))continue;
  const s=f/space(spot)[2];
  if(s<1||s>65||p[0]<-s*4||p[0]>w+s*4||p[1]>h+s*5)continue;
  const [x,y]=p;
  ctx.save();ctx.translate(x,y);ctx.scale(s*(i%2?1:-1),s);
  ellipse(ctx,0,.16,2.16,.32,'#143a4966');
  ctx.rotate(sin(i+t*.85)*.036);
  const shape=(points,color)=>{
   ctx.fillStyle=color;ctx.beginPath();for(const point of points)ctx.lineTo(...point);ctx.closePath();ctx.fill();
  };
  shape([[-2.29,-.68],[2.24,-.7],[1.4,.05],[-1.56,.05]],night?'#1a3045':'#924e37');
  shape([[-2.28,-.68],[2.24,-.7],[1.99,-.45],[-2.04,-.44]],'#ffedbd');
  if(i===2||i===0){
   ctx.fillStyle='#734235';ctx.fillRect(-.26,-4.8,.12,4.2);
   shape([[-.06,-4.62],[1.86,-.89],[-.06,-.89]],night?'#95b1bf':'#fff2cd');
   shape([[-.36,-3.94],[-1.96,-.87],[-.36,-.87]],i?'#efa859':'#ea7051');
   shape([[-.22,-4.8],[-1.4,-4.52],[-.22,-4.28]],'#db5746');
  }else{
   ctx.fillStyle='#533c31';ctx.fillRect(-1.98,-1.12,.49,.7);ctx.fillRect(-1.3,-.9,1.6,.26);
  }
  if(night){
   haze(ctx,0,-.94,1.4,'#ffbc59d9');ellipse(ctx,0,-.94,.15,.15,'#ffe798');
  }
  ctx.restore();
 }
 ctx.restore();
}
