// Recorte local da Serra da Mesa. Metros relativos a E 794400, N 8417430 (UTM 22S).
// A malha linearizada é usada só no retângulo do Sentinel. O erro da aproximação
// nas bordas é inferior a um pixel de 10 m. A câmera usa o norte geográfico.
export const north=0.673, radians=Math.PI/180;
export const ridge=[-1190,470],pontal=[2.48,1.32];
export const sites=[
 [-650,400,'Enseada','14,29584° S · 48,27725° O',15.3],
 [-650,1020,'Perto da ilha','14,29024° S · 48,27731° O',17.5],
 [-1100,1850,'Lago aberto','14,28280° S · 48,28157° O',25],
 [850,500,'Leste do Pontal','14,29478° S · 48,26336° O',75]
];
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export const norm=a=>((a%360)+360)%360;
export const aim=(site,p)=>norm(Math.atan2(p[0]-site[0],p[1]-site[1])/radians-north);
export const label=a=>norm(Math.round(a))+'° '+['N','NE','L','SE','S','SO','O','NO'][Math.round(norm(Math.round(a))/45)%8];
export function project(lat,lon){
 const x=lon+48.271182638,y=lat+14.299387487;
 return [107957.709*x+1303.303*y,-1270.918*x+110708.747*y];
}
export const inMap=([x,y])=>Math.abs(x)<=3500&&y>=-1400&&y<=4000;
export const recent=(p,now=Date.now())=>!!p&&p[0]>=now-20000&&p[0]<=now+3000&&p.length>=4&&p.slice(0,4).every(Number.isFinite)&&p[3]>=0&&p[3]<=40;
export function courseOf(coords){
 const {heading,speed}=coords;
 return Number.isFinite(heading)&&heading>=0&&heading<360&&Number.isFinite(speed)&&speed>=1&&speed<45?heading:null;
}
// Safari e sensores absolutos com referência magnética. WMM2025 no centro
// do recorte em janeiro de 2027, -22,03°. Só para explorar a paisagem.
export function compassOf(e){
 const a=e.webkitCompassHeading;
 if(Number.isFinite(e.beta)&&Math.abs(e.beta)>65||Number.isFinite(e.gamma)&&Math.abs(e.gamma)>55)return null;
 if(Number.isFinite(a)){
  if(a<0||a>=360||!Number.isFinite(e.webkitCompassAccuracy)||e.webkitCompassAccuracy<0||e.webkitCompassAccuracy>25)return null;
  return norm(a-22.03);
 }
 return e.absolute===true&&Number.isFinite(e.alpha)&&e.alpha>=0&&e.alpha<=360?norm(360-e.alpha-22.03):null;
}
export function image(name){
 const img=new Image();
 img.src=new URL('assets/proa/'+name,document.baseURI).href;
 return img.decode().then(()=>img);
}
function raster(img,w,h){
 if(img.naturalWidth!==w||img.naturalHeight!==h)throw Error('Dimensões do relevo inválidas');
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d',{willReadFrequently:true});
 g.drawImage(img,0,0);
 const data=g.getImageData(0,0,w,h).data;
 c.width=c.height=1;
 return data;
}
export const heightOf=q=>q===0?440:q<130?440+q*.5:q<210?505+q-130:585+(q-210)*7;
export async function loadTerrain(){
 const [base,coarse,sky]=await Promise.all(['relevo.webp','serras.png','horizonte.webp'].map(image));
 // O vermelho codifica a cota aproximada em metros. Verde é a classe de cobertura.
 // A água foi delimitada antes da quantização. Nunca inferir profundidade desse zero.
 const near=raster(base,2000,2000),far=raster(coarse,460,460);
 const data=new Uint8Array(4000000);
 // Mantemos altura e vegetação separadas para a leitura de quatro amostras por raio.
 const vegetation=new Uint8Array(data.length);
 for(let j=0;j<data.length;j++){data[j]=near[j*4];vegetation[j]=near[j*4+1]>64?1:0;}
 const levels=Float32Array.from({length:256},(_,i)=>heightOf(i));
 const at=([x,y])=>data[Math.floor(1000-y/10)*2000+Math.floor(1000+x/10)];
 return {data,vegetation,far,sky,levels,at};
}

// Perfil em perspectiva cilíndrica. Usamos uma única volta por posição para
// que a bússola e o gesto de arrastar não recalculem a malha em cada quadro.
export function panorama([x0,y0],terrain){
 const {data,vegetation,far,sky,levels}=terrain;
 const c=document.createElement('canvas'),w=c.width=2560,h=c.height=514;
 const ctx=c.getContext('2d',{willReadFrequently:true}),mid=h/2,f=w/(2*Math.PI);
 ctx.drawImage(sky,0,0,w,h);
 const canvas=ctx.getImageData(0,0,w,h),buf=canvas.data;
 for(let i=0;i<w;i++){
  const a=i/f+north*radians,dx=Math.sin(a),dy=Math.cos(a);
  let edge=h,shore=0;
  for(let d=6;d<20500;d+=d<900?2.5:d<2400?6:d<10000?17:65){
   const x=x0+d*dx,y=y0+d*dy;
   const u=999.5+x*.1,v=999.5-y*.1;
   let z,green=1,light=.9;
   if(u>=1&&v>=1&&u<1998&&v<1998){
    const j=Math.floor(u),k=Math.floor(v),p=k*2000+j;
    const l=u-j,t=v-k,q=p+(l<.5?0:1)+(t<.5?0:2000);
    if(data[q]===0)continue;
    z=(1-t)*((1-l)*levels[data[p]]+l*levels[data[p+1]])+
      t*((1-l)*levels[data[p+2000]]+l*levels[data[p+2001]]);
    if(z<=441.17)continue;
    green=vegetation[q];
    if(green)z+=.75*Math.sin(x*1.33+y*.93)*Math.cos(x*.17-y*.12);
    if(edge<h&&mid-(z-442.8)*f/d>edge+.6)continue;
    const sx=(levels[data[q+1]]-levels[data[q-1]])*.05;
    const sy=(levels[data[q-2000]]-levels[data[q+2000]])*.05;
    light=clamp(.9-.52*sx+.27*sy,.44,1.28);
   }else{
    const tile=Math.floor(230-y/100)*460+Math.floor(230+x/100);
    if(x<=-23000||x>=23000||y<=-23000||y>=23000)break;
    z=440+3*far[4*tile];
   }
   const top=Math.max(0,Math.round(mid-f*((z-442.8)/d-d/12742000)));
   if(edge===h)edge=shore=Math.min(h-1,Math.max(mid+1,Math.round(mid+f*1.63/d)));
   if(top>=edge)continue;
   const air=1-Math.exp(-d/10400),land=(1-air)*light;
   const dry=!green||z<447;
   const r=(dry?180:59)*land+148*air,g=(dry?141:93)*land+169*air,b=(dry?81:49)*land+188*air;
   for(let row=top;row<edge;row++){
    const ix=(row*w+i)*4;
    const grain=Math.imul((i*6329+row*17311)^(Math.floor(x)*131+Math.floor(y)*157),1597334677)>>>24;
    const texture=1+(1-air)*((grain-128)/(dry?880:455)+.12*Math.sin(.24*x-.09*y+row*.34));
    buf[ix]=r*texture;buf[ix+1]=g*texture;buf[ix+2]=b*texture;
   }
   edge=top;
   if(!edge)break;
  }
  // Reflexos ilustrativos restritos ao perfil que acabou de ser calculado.
  for(let j=shore;j&&j<h&&j-shore<(shore-edge)*1.3+9;j++){
   const ripple=Math.sin(j*9.34+1.3*Math.sin(i*.19+j*.81)+i*.037)*Math.min(29,(j-shore)*.36+3);
   const other=Math.round(shore-1-Math.abs(j-shore+ripple)),ix=(j*w+i)*4;
   if(other<edge)continue;
   const mix=.57*Math.exp(-(j-shore)/74),src=(other*w+i)*4;
   for(let ch=0;ch<3;ch++)buf[ix+ch]=buf[ix+ch]*(1-mix)+buf[src+ch]*mix;
  }
 }
 ctx.putImageData(canvas,0,0);
 return c;
}
