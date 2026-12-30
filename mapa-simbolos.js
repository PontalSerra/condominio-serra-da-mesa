import {countRegistry} from './mapa-cadastro.js';
export const within=([x,y],poly)=>{
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [a,b]=poly[i],[c,d]=poly[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
 }
 return inside;
};
// Raio máximo de um retângulo centrado, medido nas proporções do desenho.
// A distância até uma aresta é mínima numa ponta ou numa das duas diagonais.
function clearance(poly,x,y,w,h){
 if(!within([x,y],poly))return 0;
 let best=Infinity;
 for(let i=0;i<poly.length;i++){
  const [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length];
  const u=(a-x)/w,v=(b-y)/h,du=(c-a)/w,dv=(d-b)/h;
  best=Math.min(best,Math.max(Math.abs(u),Math.abs(v)));
  for(const s of [-1,1]){
   const t=(s*v-u)/(du-s*dv);
   if(t>0&&t<1)best=Math.min(best,Math.max(Math.abs(u+t*du),Math.abs(v+t*dv)));
  }
 }
 return best*2;
}
export function fitSymbol(poly,ratio=1){
 const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
 let w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys);
 const cx=Math.min(...xs)+w/2,cy=Math.min(...ys)+h/2;
 let best={x:cx,y:cy,size:0,score:-1};
 for(let step=0;step<4;step++){
  const {x,y}=best;
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
   const u=x+w*i/8,v=y+h*j/8;
   const size=clearance(poly,u,v,ratio,1);
   const score=size-.08*Math.hypot(u-cx,v-cy);
   if(score>best.score)best={x:u,y:v,size,score};
  }
  w/=3;h/=3;
 }
 return best;
}
export function mapItems(groups,plan,people,community=false){
 const byKey=new Map();
 for(const group of groups)for(const key of group.keys||[group.key]){
  const poly=plan.parcels[key];if(!poly)continue;
  const lots=group.lots.filter(l=>String(l.number).replace(/\s*-\s*[a-z]+$/i,'').replace(/^0+(?=\d)/,'')===key);
  const parts=lots.length?lots:[{number:key}];
  const items=parts.map(lot=>({key,group:group.key,number:String(lot.number),built:lot.built,community,
   ...countRegistry(!community&&lots.length?people(lot):[])}));
  byKey.set(key,items);
 }
 return byKey;
}
const symbolDefs=`<radialGradient id="pontal-glow"><stop stop-color="#ffdf5a" stop-opacity=".9"/><stop offset="1" stop-color="#ffb635" stop-opacity="0"/></radialGradient>
<linearGradient id="pontal-beam" x2="0" y2="1"><stop stop-color="#ffe34b"/><stop offset="1" stop-color="#ffcb36" stop-opacity=".16"/></linearGradient>
<g id="pontal-home">
 <ellipse cx="27" cy="49" rx="24" ry="3.5" fill="#102e28" opacity=".23"/>
 <circle class="mh-lit" cx="27" cy="27" r="26" fill="url(#pontal-glow)"/>
 <path fill="var(--wall)" d="M37 21V10h6v14M8 24 27 10 46 24V48H8Z"/>
 <path d="M3 25 27 7 51 25" stroke="var(--roof)" fill="none" stroke-width="6.2" stroke-linejoin="round"/>
 <circle fill="var(--pane)" cx="27" cy="20" r="2.5"/>
 <path d="M12 29H26V41H12Z" fill="var(--pane)"/>
 <path d="M19 29V41M12 35H26" stroke="var(--wall)" stroke-width="1.5"/>
 <path d="M31 28H42V48H31Z" fill="var(--door)" stroke="var(--frame)" stroke-width="1.1"/>
 <circle cx="34" cy="39" r="1.1" fill="#eed799"/>
 <g class="mh-open"><path fill="#bb6335" d="M41 28 49 26V51L41 48Z"/><circle cx="47" cy="39" r="1.2" fill="#fff4c2"/><path d="M10 28V42M28 28V42" stroke="#08755b" stroke-width="2.7"/></g>
 <path class="mh-lit" d="M17 5 14 2M27 5V0M37 5 40 2" stroke="#ffdf62" stroke-width="2.7" stroke-linecap="round"/>
 </g>
 <g id="pontal-lamp">
 <ellipse cx="22" cy="49" rx="15" ry="3.5" fill="#102e28" opacity=".22"/>
 <g class="ml-lit"><circle cx="32" cy="24" r="24" fill="url(#pontal-glow)"/><path fill="url(#pontal-beam)" d="M29 21H37L53 48H15Z"/>
 <path d="M24 5 21 2M33 5V0M42 5 45 2" stroke="var(--rays)" stroke-width="3" stroke-linecap="round"/></g>
 <path d="M13 48V20Q13 9 25 9Q33 9 33 17" fill="none" stroke="var(--stem)" stroke-width="5"/>
 <path d="M8 44H18V51H8ZM21 20Q22 13 33 13Q44 13 45 20Z" fill="var(--stem)"/>
 <path d="M25 20H41C41 32 25 32 25 20Z" fill="var(--bulb)" stroke="var(--stem)" stroke-width="1.4"/>
 </g>`;
// Cada parte conserva seu número no contorno original, sem inventar divisas.
export function parcelArt(poly,parts,h){
 const n=parts.length;
 const box=fitSymbol(poly,n*1.72),tall=fitSymbol(poly,n*1.10/1.48);
 const across=n===1&&box.size>tall.size/1.48;
 const frame=across?box:tall;
 const unit=frame.size*(across?1:1/1.48)*.91;
 if(!unit)return '';
 return parts.map(({number,built,status,fraction},i)=>{
  const x=frame.x+(i-(n-1)/2)*unit*1.10,y=frame.y;
  const show=typeof built==='boolean'&&status!=='unknown';
  const label=number;
  const mixed=fraction&&show;
  const tx=show&&across ? .525 : 0,ty=show&&!across ? .49 : 0;
  const size=Math.min(mixed ? .37 : .46,(across ? .73 : 1.01)/(label.length*.63));
  const icon=show?`<use class="mh-${status}" href="#pontal-${built?'home':'lamp'}" transform="translate(${across?-.84:-.49} ${across?-.48:-.7}) scale(.018)"/>`:'';
  return `<g transform="translate(${x} ${y}) scale(${unit})" class="lot-art" aria-hidden="true">${icon}<text x="${tx}" y="${ty-(mixed ? .125 : 0)}" style="font-size:${size}px">${h(label)}</text>${mixed?`<text x="${tx}" y="${ty+.2}" style="font-size:.26px">${h(fraction)}</text>`:''}</g>`;
 }).join('');
}
export const artDefs=()=>symbolDefs;
