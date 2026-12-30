import {fitSymbol,within} from './mapa-simbolos.js';

export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const clamp=(n,l,h)=>Math.max(l,Math.min(n,h));
function nearest([x,y],[a,b],[c,d]){
 const u=c-a,v=d-b;
 const t=clamp(((x-a)*u+(y-b)*v)/(u*u+v*v||1),0,1);
 return [a+t*u,b+t*v];
}
// Grade restrita ao croqui da pista. Favorece o centro, sem atalhos sobre os lotes.
// Estas distâncias são da maquete, sem relação com roteamento de GPS.
export function street(plan){
 const road=plan.road,xx=road.map(p=>p[0]),yy=road.map(p=>p[1]);
 const x=Math.min(...xx),y=Math.min(...yy),w=Math.max(...xx)-x,h=Math.max(...yy)-y;
 const gap=Math.max(w,h)/340;
 if(!(gap>0))throw Error('Via sem extensão');
 const nodes=[],grid=new Map(),stride=345;
 for(let r=0;r*gap<h;r++)for(let c=0;c*gap<w;c++){
  const p=[x+(c+.5)*gap,y+(r+.5)*gap];
  if(!within(p,road))continue;
  let clear=Infinity;
  for(let i=0;i<road.length;i++)clear=Math.min(clear,distance(p,nearest(p,road[i],road[(i+1)%road.length])));
  if(clear<gap*.28)continue;
  const key=r*stride+c,node={key,p,clear,links:[],cost:Infinity};
  for(const dk of [-1,-stride-1,-stride,1-stride]){
   const q=grid.get(key+dk);
   if(!q||!within(mix(p,q.p,.5),road))continue;
   node.links.push(q);q.links.push(node);
  }
  grid.set(key,node);nodes.push(node);
 }
 if(nodes.length<3)throw Error('Via sem percurso');
 const start=nodes.reduce((best,n)=>n.p[1]+n.clear*.95>best.p[1]+best.clear*.95?n:best);
 start.cost=0;
 const todo=new Set([start]);
 while(todo.size){
  let v;
  for(const q of todo)if(!v||v.cost>q.cost)v=q;
  todo.delete(v);
  for(const q of v.links){
   const cost=v.cost+distance(v.p,q.p)*(1+2*(gap/(q.clear+.2*gap))**2);
   if(cost<q.cost){q.cost=cost;q.prev=v;todo.add(q);}
  }
 }
 const ok=nodes.filter(q=>Number.isFinite(q.cost));
 const last=ok.reduce((a,n)=>n.cost>a.cost?n:a);
 function near(p){
  const score=n=>distance(p,n.p)+gap*7/(.3+n.clear/gap);
  return ok.reduce((a,n)=>score(n)<score(a)?n:a);
 }
 function route(toward){
  let end=last;
  if(toward){
   // Inclui ramais laterais quando a visita começa em um lote fora do eixo.
   const covers=n=>distance(n.p,toward.p)<=Math.max(gap*4,n.clear*1.2);
   let v=last;
   while(v&&!covers(v))v=v.prev;
   if(!v){
    // Prosseguir até o fim do ramal em vez de encerrar na frente do lote.
    const queue=ok.filter(covers),seen=new Set(queue);
    end=toward;
    for(const node of queue){
     if(node.cost>end.cost)end=node;
     for(const next of node.links)if(next.prev===node&&!seen.has(next)){
      seen.add(next);queue.push(next);
     }
    }
   }
  }
  const path=[];
  while(end){path.push(end.p);end=end.prev;}
  path.reverse();
  const smooth=path.map((p,i)=>{
   if(!i||i===path.length-1)return p;
   const q=mix(p,mix(path[i-1],path[i+1],.5),.62);
   return within(q,road)?q:p;
  });
  return smooth;
 }
 return {route,near,gap};
}
export function layoutVillage(plan,items){
 const way=street(plan),lots=[];
 for(const [key,parts] of items){
  const poly=plan.parcels[key],n=parts.length;
  const {x,y,size}=fitSymbol(poly,n);
  for(const [i,item] of parts.entries()){
   const pos=[x+(i-(n-1)/2)*size,y],stop=way.near(pos);
   const length=distance(pos,stop.p)||1;
   const normal=[(stop.p[0]-pos[0])/length,(stop.p[1]-pos[1])/length];
   lots.push({...item,pos,stop,normal,r:Math.min(size*.32,4.25)});
  }
 }
 return {way,lots};
}
