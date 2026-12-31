// [instante em ms, latitude, longitude, precisão em m, número do trecho]
const rad=Math.PI/180,R=6371008.8;
const wrap=deg=>((deg+540)%360)-180;
export function metres(a,b){
 const y=Math.sin((a[1]-b[1])*rad/2),x=Math.sin((a[2]-b[2])*rad/2);
 return 2*R*Math.asin(Math.min(1,Math.sqrt(y*y+x*x*Math.cos(a[1]*rad)*Math.cos(b[1]*rad))));
}
export const lengthLabel=m=>m<1000?Math.round(m)+' m':(m/1000).toLocaleString('pt-BR',{maximumFractionDigits:2})+' km';
export const coordinates=p=>p[1].toFixed(6)+', '+p[2].toFixed(6);
export function acceptFix(position,points,interrupted,now=Date.now()){
 const {latitude,longitude,accuracy,speed}=position.coords,t=Math.round(position.timestamp);
 if(![t,latitude,longitude,accuracy].every(Number.isFinite)||Math.abs(latitude)>90||Math.abs(longitude)>180||
    accuracy>40||accuracy<0||now-t>20000||t>now+3000)return {error:'Sinal do GPS fraco ou posição antiga. Aguardando uma leitura melhor.'};
 const last=points.at(-1),p=[t,+latitude.toFixed(6),+longitude.toFixed(6),Math.ceil(accuracy),last?.[4]||0];
 if(!last)return {point:p,speed:0,delta:0};
 const dt=(t-last[0])/1000,d=metres(last,p);
 if(dt<=0)return {};
 if(d>dt*45+accuracy+last[3]&&dt<45&&!interrupted)return {error:'Posição inconsistente. Aguardando nova leitura.'};
 if(dt>45||interrupted)p[4]++;
 // Reduz oscilação parado, mas guarda uma posição periódica e o começo de cada trecho.
 else if(dt<1||(dt<15&&d<Math.max(3,Math.min(12,accuracy*.7))))return {fix:p};
 const delta=p[4]===last[4]?d:0;
 return {point:p,delta,speed:Number.isFinite(speed)&&speed>=0&&speed<45?speed*3.6:delta/dt*3.6};
}
export function segments(points,reverse=false){
 const lines=[];
 for(const p of points){
  const last=lines.at(-1)?.at(-1);
  if(!last||p[4]!==last[4]||p[0]-last[0]>45000)lines.push([]);
  lines.at(-1).push(p);
 }
 return reverse?lines.reverse().map(line=>line.reverse()):lines;
}
export function trackLength(points){
 return segments(points).reduce((s,line)=>line.reduce((total,p,i)=>total+(i?metres(line[i-1],p):0),s),0);
}
const round=n=>+n.toFixed(1);
const xy=p=>round(p[0])+','+round(p[1]);
function drawLine(line,color,arrows,thin){
 if(!line.length)return '';
 // Retirar apenas pontos subpixel da exibição. A trilha original permanece intacta.
 const dots=[line[0]];
 for(const v of line.slice(1))if(Math.hypot(v[0]-dots.at(-1)[0],v[1]-dots.at(-1)[1])>=1.2||v===line.at(-1))dots.push(v);
 const path=dots.map(xy).join(' ');
 let svg=`<polyline points="${path}" fill="none" stroke="var(--sea)" stroke-width="${thin?5:8}"/>
  <polyline points="${path}" fill="none" stroke="${color}" stroke-width="${thin?2.6:4.5}" ${thin?'stroke-dasharray="3 5"':''}/>`;
 if(dots.length===1)return svg+`<circle cx="${dots[0][0]}" cy="${dots[0][1]}" r="2.5" fill="${color}"/>`;
 if(!arrows)return svg;
 let interval=17;
 for(let i=1;i<dots.length;i++){
  const a=dots[i-1],dx=dots[i][0]-a[0],dy=dots[i][1]-a[1],dist=Math.hypot(dx,dy);
  while(interval<dist){
   const x=a[0]+dx*interval/dist,y=a[1]+dy*interval/dist;
   if(x>3&&x<337&&y>3&&y<257)svg+=`<path d="M-5 -5 3 0 -5 5" transform="translate(${xy([x,y])}) rotate(${round(Math.atan2(dy,dx)/rad)})" fill="none" stroke="${color}" stroke-width="3.5" style="paint-order:stroke;filter:drop-shadow(0 0 1px var(--sea))"/>`;
   interval+=42;
  }
  interval-=dist;
 }
 return svg;
}

// Projeção local, norte acima. Nunca criar um caminho entre trilhas ou através de uma lacuna.
export function chart({points=[],turn=0,reference=[],pin=null,fix=null,zoom=1,stale=false}){
 const start=points[0]||reference[0]||pin||fix;
 if(!start)return '<div class="gps-empty">Aguardando a primeira posição do GPS…</div>';
 const raw=p=>[wrap(p[2]-start[2])*rad*R*Math.cos(start[1]*rad),-(p[1]-start[1])*rad*R];
 let x1=0,x2=0,y1=0,y2=0;
 for(const p of [...points,...reference,pin,fix].filter(Boolean)){
  const [x,y]=raw(p);x1=Math.min(x,x1);x2=Math.max(x,x2);y1=Math.min(y,y1);y2=Math.max(y,y2);
 }
 const centre=zoom>1?raw(fix||pin||points.at(-1)||start):[(x2+x1)/2,(y1+y2)/2];
 const scale=Math.min(3,zoom/Math.max(.55,(x2-x1)/260,(y2-y1)/165));
 const screen=p=>{const [x,y]=raw(p);return [170+(x-centre[0])*scale,130+(y-centre[1])*scale];};
 const plot=(line,color,reverse=false,thin=false)=>segments(line,reverse).map(s=>drawLine(s.map(screen),color,reverse||line===reference,thin)).join('');
 const size=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000,20000,50000,100000,200000,500000,1000000].filter(n=>n*scale<=80).at(-1)||1;
 const mark=(p,shape)=>p?`<g transform="translate(${xy(screen(p))})">${shape}</g>`:'';
 const boat=fix||points.at(-1);
 return `<svg class="gps-chart" viewBox="0 0 340 260" role="img" aria-label="Trilha do GPS com norte para cima. Sem carta náutica." stroke-linejoin="round" stroke-linecap="round">
  <g stroke="currentColor" opacity=".12" stroke-width=".7">${Array.from({length:11},(_,i)=>`<path d="M${i*34} 0v260 M0 ${i*34}h340"/>`).join('')}</g>
  ${plot(reference,'var(--way)')}
  ${turn?plot(points.slice(0,turn),'var(--way)',true)+plot(points.slice(turn-1),'var(--trail)',false,true):plot(points,'var(--trail)')}
  ${mark(points[0]||reference[0],'<circle r="7" fill="var(--sea)" stroke="var(--trail)" stroke-width="3"/><text y="-13" text-anchor="middle">Saída</text>')}
  ${mark(boat,`<circle r="${round(Math.min(45,Math.max(10,(boat?.[3]??0)*scale)))}" fill="var(--trail)" opacity=".16"/><circle r="7" fill="${stale?'#777f88':'#1167d9'}" stroke="white" stroke-width="3"/>`)}
  ${mark(pin,'<path d="M0 0C-2 -5 -10 -11 -10 -18a10 10 0 1 1 20 0C10 -11 2 -5 0 0Z" fill="var(--pin)" stroke="var(--sea)" stroke-width="2"/><circle cy="-18" r="3.3" fill="var(--sea)"/>')}
  <g transform="translate(311 27)" text-anchor="middle"><text y="-6">N</text><path d="M0 0 -7 18 0 14 7 18Z" fill="currentColor"/></g>
  <text x="15" y="235">${lengthLabel(size)}</text><path d="M15 240v5h${round(size*scale)}v-5" stroke="currentColor" fill="none" stroke-width="2"/>
 </svg>`;
}
