import {acceptFix,coordinates} from './trilha-mapa.js';
import {aim,clamp as val,compassOf,courseOf,image,inMap,label,loadTerrain,norm,north,panorama,pontal,project,radians as deg,recent,ridge,sites} from './proa-relevo.js';

const full=Math.PI*2;
const template=document.createElement('template');
template.innerHTML=`
<style>
  :host{display:block;color-scheme:light dark;--lake:light-dark(#062e3a,#071f29);--foam:light-dark(#fff,#122c3b);--sand:light-dark(#eaf2f0,#1a3947);--ink:light-dark(#0a3442,#f4fcff);--mute:light-dark(#456271,#b4d2db);--selected:light-dark(#087066,#1a766c);--chalk:light-dark(#fff,#f4fbff);--water:light-dark(#a0ebda,#98e1d2);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;line-height:1.25;letter-spacing:0;margin:0 0 14px;width:100%}
  @supports not (color:light-dark(#fff,#111)){
    :host{--lake:#062e3a;--foam:#fff;--sand:#eaf2f0;--ink:#0a3442;--mute:#456271;--selected:#087066;--chalk:#fff;--water:#a0ebda}
  }
  :host *{box-sizing:border-box}
  :host .lag-shell{margin:auto;max-width:610px;container-type:inline-size;border-radius:20px;background:var(--foam);overflow:hidden;box-shadow:0 0 0 1px #768d9335}
  :host [hidden]{display:none!important}
  :host .lag-head,:host .lag-meta{display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap}
  :host .lag-head{padding:13px 16px;background:var(--lake);color:var(--chalk)}
  :host .lag-head strong{display:block;font-size:clamp(20px,5.4cqw,24px);font-weight:680;letter-spacing:-.6px;line-height:1.2}
  :host .lag-kicker{font-size:10.5px;letter-spacing:1.6px;color:var(--water);font-weight:650;margin-bottom:3px}
  :host .lag-bearing{font-size:12px;text-align:right;font-variant-numeric:tabular-nums;color:var(--water)}
  :host .lag-bearing strong{color:var(--chalk);margin-top:1px}
  :host .lag-pano{position:relative;isolation:isolate;width:100%;aspect-ratio:1.695;overflow:hidden;background:var(--lake)}
  :host .lag-bow{display:block;position:absolute;width:82%;height:auto;left:9%;top:70%;pointer-events:none;user-select:none}
  :host .lag-pitch{position:absolute;top:10px;left:11px;display:flex;align-items:center;gap:7px;padding:4px 11px 4px 4px;background:#072736de;color:var(--chalk);font-size:12px;font-weight:560;border-radius:24px;pointer-events:none}
  :host #lag-index{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:#ffe18a;color:#062e3a;font-size:13px;font-weight:740}
  :host canvas{display:block;width:100%;height:100%}
  :host #lag-view{touch-action:pan-y;cursor:grab}
  :host #lag-view:active{cursor:grabbing}
  :host .lag-mapwindow{width:100%;height:clamp(192px,52cqw,286px);position:relative;background:var(--lake)}
  :host button{border:none;color:var(--ink);font-family:inherit;font-size:14px;font-weight:590;padding:0 3px;line-height:1.12;min-height:44px;background:var(--sand);border-radius:11px;display:flex;align-items:center;justify-content:center;touch-action:manipulation}
  :host button[aria-pressed=true]{background:var(--selected);color:var(--chalk)}
  :host .lag-control{display:flex;align-items:center;gap:9px;padding:4px 10px}
  :host .lag-control button{font:normal 32px/1 Arial;min-width:44px;background:transparent}
  :host #lag-range{flex:1;min-width:0;height:44px;accent-color:var(--selected);margin:0}
  :host .lag-positions,:host .lag-targets{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:0 12px 8px}
  :host .lag-targets{grid-template-columns:repeat(3,minmax(0,1fr));padding-bottom:12px}
  :host .lag-meta{font-size:12px;font-weight:510;color:var(--mute);padding:10px 13px;letter-spacing:-.18px}
  :host .lag-meta span:first-child{font-weight:690;color:var(--ink)}
  :host details{margin:0 14px;color:var(--mute);font-size:13px}
  :host summary{font-size:13px;min-height:44px;padding:12px 0}
  :host .lag-notes{line-height:1.46;display:grid;gap:10px;padding:4px 0 15px}
  :host .lag-foot{background:var(--lake);color:var(--chalk);text-align:center;padding:11px 7px;font-size:12px}
  @container(max-width:360px){
    :host .lag-positions,:host .lag-targets{gap:4px;padding-left:7px;padding-right:7px}
    :host button{font-size:12.5px}
    :host .lag-meta{padding:9px 8px;font-size:11px}
    :host .lag-head{padding:12px 10px}
    :host .lag-kicker{letter-spacing:1.1px}
    :host .lag-foot{font-size:11px}
  }

  :host button,:host summary{cursor:pointer}
  :host button:disabled{opacity:.55;cursor:default}
  :host button:focus-visible,:host input:focus-visible{outline:3px solid #cc8126;outline-offset:-3px}
  :host .lag-shell{max-width:700px}
  :host #lag-toggle{margin:0;display:flex;width:100%;padding:13px 16px;text-align:left;min-height:68px;font-size:14px;border-radius:0;background:var(--lake);color:var(--chalk);justify-content:space-between;flex-wrap:wrap}
  :host .lag-bearing{margin-left:auto}
  :host #lag-modes{display:grid;grid-template-columns:1fr 1fr;padding:8px;gap:6px}
  :host #lag-message,:host #lag-sensor{margin:0;padding:10px 14px;font-size:13px;line-height:1.35;color:var(--ink);background:var(--sand)}
  :host #lag-sensor{margin-bottom:6px}
  :host .lag-pitch{max-width:calc(100% - 22px)}
  :host #lag-zoom{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 10px 6px;color:var(--mute);font-size:12px;text-align:center}
  :host #lag-zoom button{min-width:46px;font-size:21px}
  :host .lag-notes{overflow-wrap:anywhere}
  :host #lag-toggle[aria-expanded=true] .lag-kicker::after{content:"  ·  FECHAR ⌃";font-weight:500;letter-spacing:0}
  :host #lag-usage{font-size:12px;padding:0 10px 8px;text-align:center;color:var(--mute)}
  :host #lag-view{touch-action:pan-y}
  :host #lag-index{flex-shrink:0}
  :host #lag-index[data-live]{background:#a3ebff;width:auto;padding:0 7px;border-radius:10px}
  :host .lag-pano[data-blank] .lag-bow,:host .lag-pano[data-blank] canvas{visibility:hidden}
  :host .lag-pano[data-blank]{display:grid;aspect-ratio:auto;min-height:74px}
  :host .lag-pano[data-blank] canvas{height:0}
  :host .lag-pano[data-blank] .lag-pitch{position:static;justify-self:center;align-self:center;background:none;font-size:13px;padding:10px 0}
  :host .lag-pano[data-blank] #lag-index{display:none}
  @media print{ :host{display:none} }
</style>
<div class="lag-shell" lang="pt-BR">
  <button type="button" id="lag-toggle" class="lag-head" aria-expanded="false" aria-controls="lag-panel">
   <span><span class="lag-kicker">SERRA DA MESA · GO</span><strong>Vista da proa</strong></span>
   <span class="lag-bearing"><span id="lag-type">Explorar em 3D</span><strong id="lag-deg">Abrir ⌄</strong></span>
  </button>
  <div id="lag-panel" hidden>
    <div id="lag-modes" role="group" aria-label="Origem da posição">
      <button type="button" id="lag-demo" aria-pressed="true">Simulação</button>
      <button type="button" id="lag-gps" aria-pressed="false">Usar GPS</button>
    </div>
    <div id="lag-usage" hidden>Referência visual · Sem profundidade ou obstáculos</div>
    <div id="lag-content" hidden>
    <div class="lag-pano">
      <canvas id="lag-view" role="img" aria-label="Perspectiva do relevo visto de dentro da embarcação"></canvas>
      <img alt="" class="lag-bow">
      <div class="lag-pitch"><span id="lag-index">A</span><span id="lag-place">Enseada</span></div>
    </div>
    <div class="lag-control">
      <button type="button" id="lag-back" aria-label="Girar a vista 15 graus à esquerda">‹</button>
      <input id="lag-range" type="range" min="0" max="360" value="277" step="1" aria-label="Direção da proa em graus">
      <button type="button" id="lag-next" aria-label="Girar a vista 15 graus à direita">›</button>
    </div>
    <div class="lag-targets" role="group" aria-label="Para onde olhar">
      <button type="button" data-target="0" aria-pressed="true">Ver o morro</button>
      <button type="button" data-target="1" aria-pressed="false">Ver o Pontal</button>
      <button type="button" data-target="2" aria-pressed="false">Ver o lago</button>
    </div>
    <div id="lag-sensor" role="status" hidden></div>
    <div class="lag-mapwindow">
      <canvas id="lag-map" role="img" aria-label="Imagem de satélite Sentinel-2 com o ponto de observação, o campo de visão, o morro e o Pontal"></canvas>
    </div>
    <div class="lag-meta">
      <span id="lag-numbers" aria-live="polite"></span>
      <span>Sentinel-2 · 01/01/2027</span>
    </div>
    <div class="lag-positions" role="group" aria-label="Pontos de observação simulados">
      <button type="button" data-spot="0" aria-pressed="true">Ponto A</button>
      <button type="button" data-spot="1" aria-pressed="false">Ponto B</button>
      <button type="button" data-spot="2" aria-pressed="false">Ponto C</button>
      <button type="button" data-spot="3" aria-pressed="false">Ponto D</button>
    </div>
    <div id="lag-zoom" hidden>
      <button type="button" id="lag-less" aria-label="Afastar mapa">−</button>
      <span id="lag-scale"></span>
      <button type="button" id="lag-more" aria-label="Aproximar mapa">+</button>
    </div>
    </div>
    <p id="lag-message" role="status" hidden></p>
    <details>
      <summary>Coordenadas e origem dos dados</summary>
      <div class="lag-notes">
        <div id="lag-pos"></div>
        <div>A simulação usa quatro pontos fixos. Em “Usar GPS”, o Pontal calcula a vista na posição informada pelo aparelho dentro do recorte de 7 × 5,4 km. Abrir a vista por si só não grava nem compartilha a posição. A trilha segue as opções do seu plano.</div>
        <div>No modo “Movimento”, a seta mostra o deslocamento. No modo “Bússola”, alinhe o topo do celular à proa, com a tela voltada para cima. A orientação pode sofrer interferências. Correção magnética local estimada em −22° (WMM2025, janeiro de 2027).</div>
        <div>A área amarela mostra o campo de visão de 80°. A linha central indica a direção da proa em relação ao norte geográfico. A distância até o topo do morro é aproximada, medida em linha reta no mapa.</div>
        <div>Relevo Copernicus GLO-30 · intervalo de cerca de 30 m. Vista a 1,63 m sobre a água. O marcador do Pontal indica o acesso em terra.</div>
        <div>Imagem Sentinel-2B · 22LGK · 01/01/2027. Margens estimadas pelas bandas verde e infravermelha e pela classificação da cena. Cota de referência de 441,17 m na barragem, segundo o ONS na mesma data. A faixa de terra exposta perto da água foi interpolada.</div>
        <div>Proa, vegetação, reflexos e céu ilustrativos. Céu de Greg Zaal e Jarod Guest, Kloofendal 48d Partly Cloudy, Poly Haven (CC0). A vista representa o relevo aproximado, sem dados de profundidade ou obstáculos submersos.</div>
        <div lang="en">Contains modified Copernicus Sentinel data 2027. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.</div>
      </div>
    </details>
    <div class="lag-foot">Vista aproximada · Não use para conduzir o barco</div>
  </div>
</div>`;

// Somente o traçado próprio. Setas na ida invertida nunca atravessam uma
// interrupção. O mapa da trilha completa continua disponível no mesmo painel.
function drawTrail(g,xy,points,turn){
  g.save();g.lineJoin='round';g.lineCap='round';
  const start=Math.max(0,points.length-5000);
  let prev=null,arrowAt=null;
  for(let j=start;j<points.length;j++){
    const point=points[j],[x,y]=xy(project(point[1],point[2]));
    if(prev&&point[4]===prev.p[4]&&point[0]-prev.p[0]<=45000){
      g.beginPath();g.moveTo(prev.x,prev.y);g.lineTo(x,y);
      g.setLineDash(turn&&j>=turn?[4,5]:[]);
      g.strokeStyle='#032639';g.lineWidth=5;g.stroke();
      g.strokeStyle=turn&&j<turn?'#aaffcd':'#5adaff';g.lineWidth=2.8;g.stroke();
      if(turn&&j<turn&&arrowAt&&Math.hypot(x-arrowAt[0],y-arrowAt[1])>36){
        g.save();g.translate(x,y);g.rotate(Math.atan2(prev.y-y,prev.x-x));
        g.beginPath();g.moveTo(6,0);g.lineTo(-5,-5);g.lineTo(-5,5);g.closePath();
        g.setLineDash([]);g.fillStyle='#fff';g.fill();g.strokeStyle='#062e3a';g.lineWidth=1;g.stroke();g.restore();
        arrowAt=[x,y];
      }
    }else arrowAt=[x,y];
    prev={x,y,p:point};
  }
  g.restore();
}

function mount(host,root){
  const id=k=>root.querySelector('#lag-'+k),one=q=>root.querySelector(q);
  const pano=id('view'),map=id('map'),range=id('range'),bow=one('.lag-bow');
  const spots=[...root.querySelectorAll('[data-spot]')],views=[...root.querySelectorAll('[data-target]')];
  let open=false,live=false,spot=0,site=sites[0],goal=0,bearing=aim(sites[0],ridge),zoom=2;
  let track={watching:false},lastFix=null,course=null,source='move',onLake=true,showAngle=true;
  let watch=null,epoch=0,compassEpoch=0,geoTimer,compassTimer,frame=0,drag=null;
  let terrain=null,currentImage=null,satellite=null,lastOrigin=null,ready=false,loading=false;
  let compass=null,reason='',warning='',dirty=false,updatedAt=0;
  const images=[],messages=(name,s='')=>{const el=id(name);el.hidden=!s;if(el.textContent!==s)el.textContent=s;};
  const active=()=>open&&host.isConnected&&!document.hidden;
  const blank=s=>{
    id('content').hidden=true;id('pos').textContent='';
    id('deg').textContent='—';id('type').textContent=live?'GPS':'Simulação';
    messages('message',s);
  };
  function resize(el){
    const k=Math.min(2,window.devicePixelRatio||1.4),w=el.clientWidth,h=el.clientHeight;
    if(el.width!==Math.round(w*k)||el.height!==Math.round(h*k)){el.width=Math.round(w*k);el.height=Math.round(h*k)}
    return [el.getContext('2d'),w,h,k];
  }
  function landscape(){
    const [ctx]=resize(pano),img=currentImage;
    const w=pano.width,h=pano.height,f=w*.5/Math.tan(40*deg),p=img.width/full;
    const y0=h*.515;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.imageSmoothingEnabled=true;
    for(let i=0;i<w;i++){
      const offset=Math.atan((i+.5-.5*w)/f);
      const ix=norm(bearing+offset/deg)*img.width/360;
      const dy=f/Math.cos(offset)/p,dh=img.height*dy;
      ctx.drawImage(img,val(ix-.51,0,img.width-1.02),0,1.02,img.height,i,y0-dh*.5,1,dh);
    }
  }
  function satelliteView(){
    const [g,w,h,k]=resize(map);
    g.setTransform(k,0,0,k,0,0);
    const all=[[site[0],site[1]],ridge,pontal];
    const ex=all.map(p=>p[0]),ny=all.map(p=>p[1]);
    const x0=Math.min(...ex),x1=Math.max(...ex),y0=Math.min(...ny),y1=Math.max(...ny);
    const scale=live?Math.max(w/(2450/zoom),h/5400):Math.min(w/2850,(h-75)/Math.max(y1-y0,1),(w-110)/Math.max(x1-x0,1));
    let cx=live?site[0]:(x0+x1)*.5,cy=live?site[1]:(y0+y1)*.5;
    cx=val(cx,-3500+w/(2*scale),3500-w/(2*scale));
    cy=val(cy,-1400+h/(2*scale),4000-h/(2*scale));
    const xy=p=>[w*.5+(p[0]-cx)*scale,h*.5-(p[1]-cy)*scale];
    const [u,v]=xy([-3500,4000]);
    g.fillStyle="#083343";g.fillRect(0,0,w,h);g.drawImage(satellite,u,v,7000*scale,5400*scale);
    g.fillStyle='rgba(0,26,42,.11)';g.fillRect(0,0,w,h);
    const [x,y]=xy(site),a=(bearing+north-90)*deg;
    const r=val(970*scale,83,Math.min(w*.59,180));
    if(live){
      const radius=lastFix[3]*scale;
      g.beginPath();g.arc(x,y,radius,0,full);g.fillStyle='rgba(132,228,255,.22)';g.fill();
      if(track.running)drawTrail(g,xy,track.points,track.turn);
    }
    if(showAngle&&onLake){
    const beam=g.createRadialGradient(x,y,2,x,y,r);
    beam.addColorStop(0,'#ffe57acd');beam.addColorStop(1,'#ffdf6409');
    g.beginPath();g.moveTo(x,y);g.arc(x,y,r,a-40*deg,a+40*deg);g.closePath();g.fillStyle=beam;g.fill();
    g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);g.strokeStyle='#ffe67f';g.lineWidth=1.7;g.setLineDash([4,4]);g.stroke();g.setLineDash([]);
    }
    function dot(x,y,r,color,border){
      g.fillStyle=color;g.strokeStyle=border;g.lineWidth=2;
      g.beginPath();g.arc(x,y,r,0,full);g.fill();g.stroke();
    }
    function textPlate(x,y,t){
      g.font='bold 12px Arial, sans-serif';
      const ww=g.measureText(t).width+14,xx=val(x,ww*.5+4,w-ww*.5-4);
      g.fillStyle='#062532f2';g.beginPath();g.roundRect(xx-ww*.5,y-11,ww,22,6);g.fill();
      g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText(t,xx,y+.5);
    }
    for(const [p,label,dx,dy,col] of [[ridge,'Morro',-12,-21,'#ffbe68'],[pontal,'Pontal',19,20,'#94f5d9']]){
      const [x1,y1]=xy(p);
      if(x1<0||x1>w||y1<0||y1>h||Math.hypot(x1-x,y1-y)<25)continue;
      if(y1+dy<13||y1+dy>h-13||Math.hypot(x1+dx-x,y1+dy-y)<48){dot(x1,y1,4,col,'#062b37');continue;}
      dot(x1,y1,5.2,col,'#062b37');textPlate(x1+dx,y1+dy,label);
    }
    if(live){
      dot(x,y,9,'#27bef7','#fff');
      if(showAngle&&onLake){
        g.save();g.translate(x,y);g.rotate(a);g.beginPath();
        g.moveTo(22,0);g.lineTo(9,-7);g.lineTo(12,0);g.lineTo(9,7);g.closePath();
        g.fillStyle='#ffe685';g.strokeStyle='#062b37';g.lineWidth=1.6;g.fill();g.stroke();g.restore();
      }
    }else{
    dot(x,y,11.5,'#ffe085','#112b36');
    g.font='bold 13px Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#092d37';g.fillText('ABCD'[spot],x,y+.8);
    g.save();g.translate(x,y);g.rotate(a);g.fillStyle='#ffe085';g.strokeStyle='#092d37';g.lineWidth=1;
    g.beginPath();g.moveTo(13,-4.6);g.lineTo(22,0);g.lineTo(13,4.6);g.closePath();g.fill();g.stroke();g.restore();
    }
    textPlate(w-20,19,'N');
    const bar=live?[500,200,100,50,25].find(b=>b*scale<w*.28)||25:500;
    g.fillStyle='#052433cf';g.beginPath();g.roundRect(7,h-32,bar*scale+16,26,7);g.fill();
    g.fillStyle='#fff';g.font='11px Arial';g.textAlign='center';g.fillText(bar+' m',15+.5*bar*scale,h-22);
    g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(15,h-15);g.lineTo(15,h-11);g.lineTo(15+bar*scale,h-11);g.lineTo(15+bar*scale,h-15);g.stroke();
  }
  function draw(){
    if(!active()||!ready||id('content').hidden||!map.clientWidth)return;
    if(live&&!recent(lastFix))return loseFix();
    if(showAngle&&onLake&&pano.clientWidth){
      if(live&&(!lastOrigin||Math.hypot(site[0]-lastOrigin[0],site[1]-lastOrigin[1])>=4)){
        currentImage=panorama(site,terrain);lastOrigin=site;
      }
      if(currentImage)landscape();
    }
    satelliteView();
    dirty=false;
  }
  function schedule(){
    dirty=true;
    if(frame||!active())return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(!dirty)return;
      try{draw();}catch{blank('Não foi possível desenhar a paisagem. Feche e abra a Vista da proa.');}
    });
  }
  function paint(){
    if(!active())return;
    id('demo').setAttribute('aria-pressed',!live);id('gps').setAttribute('aria-pressed',live);
    one('.lag-positions').hidden=live;id('zoom').hidden=!live;id('usage').hidden=!live;
    views.forEach((el,i)=>{
      el.textContent=(live?['Movimento','Bússola','Manual']:['Ver o morro','Ver o Pontal','Ver o lago'])[i];
      el.setAttribute('aria-pressed',live?source===['move','compass','manual'][i]:goal===i);
    });
    if(reason||!ready)return blank(reason||'Carregando a paisagem…');
    if(live&&!recent(lastFix))return blank('Buscando sua posição pelo GPS…');
    if(live&&!inMap(site))return blank('O GPS está fora do trecho mapeado perto do Pontal. Use Simulação para explorar os quatro pontos.');
    if(live&&!terrain)return blank('Carregando o relevo…');
    messages('message');
    onLake=!live||terrain.at(site)===0;
    showAngle=!live||source==='manual'||(source==='move'?course!==null:compass!==null);
    if(live&&showAngle&&source!=='manual')bearing=source==='move'?course:compass;
    id('content').hidden=false;
    one('.lag-pano').toggleAttribute('data-blank',!showAngle||!onLake);
    one('.lag-control').hidden=!onLake;
    one('.lag-targets').hidden=!onLake;
    id('type').textContent=live?(source==='move'?'Deslocamento':source==='manual'?'Direção manual':'Bússola do celular'):'Direção simulada';
    id('deg').textContent=showAngle&&onLake?label(bearing):'—';
    id('index').toggleAttribute('data-live',live);id('index').textContent=live?'GPS':'ABCD'[spot];
    id('place').textContent=!live?site[2]:!onLake?'Posição fora da água na imagem de satélite.':
      !showAngle?(source==='move'?'Sem direção de movimento. Use Bússola ou Manual.':'Aguardando a bússola…'):
      source==='manual'?'Olhar livre':source==='move'?'Sentido do movimento':'Direção do celular';
    id('pos').textContent=live?'Posição do aparelho · '+coordinates(lastFix):'Ponto '+'ABCD'[spot]+' · '+site[3]+' · Posição simulada';
    const d=Math.hypot(site[0]-ridge[0],site[1]-ridge[1]);
    const distance=d>999?(d/1000).toFixed(2).replace('.',',')+' km':Math.round(d/10)*10+' m';
    id('numbers').textContent=live?'Posição · ±'+lastFix[3]+' m':'Até o topo ≈ '+distance;
    id('less').disabled=zoom<=1;id('more').disabled=zoom>=8;
    id('scale').textContent=(track.running&&track.turn?'Setas na ida · volta em azul':track.running?'Trilha em azul':'Só consulta · sem gravar')+' · '+zoom+'×';
    messages('sensor',live&&onLake?(warning||(source==='compass'?'Alinhe o topo do celular à proa, com a tela para cima. A bússola pode sofrer interferências.':source==='manual'?'Arraste a imagem para olhar ao redor.':'A seta indica o deslocamento, que pode diferir da direção da proa.')):'');
    range.value=bearing>=359.5?360:Math.round(bearing);
    range.setAttribute('aria-valuetext',label(bearing));
    spots.forEach((el,i)=>el.setAttribute('aria-pressed',i===spot));
    schedule();
  }
  function stopCompass(){
    ++compassEpoch;compass=null;clearTimeout(compassTimer);
    window.removeEventListener('deviceorientation',orientation);
    window.removeEventListener('deviceorientationabsolute',orientation);
  }
  function compassUnavailable(){
    stopCompass();warning='Bússola indisponível ou imprecisa. Ajuste a vista manualmente ou use Movimento.';
    source='manual';paint();
  }
  function orientation(e){
    if(!active()||!live||source!=='compass')return;
    const a=compassOf(e);
    if(a===null)return;
    clearTimeout(compassTimer);compassTimer=setTimeout(compassUnavailable,5000);
    if(compass!==null&&(Math.abs(norm(a-compass+180)-180)<1.3||performance.now()-updatedAt<70))return;
    updatedAt=performance.now();
    compass=a;paint();
  }
  async function useCompass(){
    stopCompass();source='compass';warning='';paint();
    const version=compassEpoch;
    try{
      const sensor=window.DeviceOrientationEvent;
      if(!sensor)return compassUnavailable();
      const allowed=sensor.requestPermission?await sensor.requestPermission(true):'granted';
      if(version!==compassEpoch||!active())return;
      if(allowed!=='granted')return compassUnavailable();
      window.addEventListener('deviceorientation',orientation);
      window.addEventListener('deviceorientationabsolute',orientation);
      compassTimer=setTimeout(compassUnavailable,5000);
    }catch{if(version===compassEpoch)compassUnavailable();}
  }
  function loseFix(s='Sem posição recente. Aguardando o GPS.'){
    if(!live)return;
    lastFix=null;lastOrigin=null;course=null;currentImage=null;reason=s;
    clearTimeout(geoTimer);paint();
  }
  function position(fix,direction){
    if(!active()||!live)return;
    if(!recent(fix))return loseFix();
    reason='';lastFix=fix;site=project(fix[1],fix[2]);course=direction;
    clearTimeout(geoTimer);geoTimer=setTimeout(()=>loseFix(),Math.max(1,fix[0]+20001-Date.now()));
    paint();
  }
  function stopPosition(){
    epoch++;
    if(watch!==null)navigator.geolocation?.clearWatch(watch);
    watch=null;clearTimeout(geoTimer);lastFix=lastOrigin=course=currentImage=null;
    reason=warning='';stopCompass();
  }
  function follow(){
    stopPosition();live=true;source='move';bearing=0;
    const token=epoch;
    if(!terrain)loadTerrain().then(t=>{
      if(token===epoch&&active()&&live){terrain=t;paint();}
    }).catch(()=>{if(token===epoch){stopPosition();reason='Relevo indisponível. Confira a conexão e toque em Usar GPS para tentar novamente.';paint();}});
    if(track.watching){
      if(track.fix)position(track.fix,courseOf(track.course||{}));
      else loseFix(track.error||'Buscando sua posição pelo GPS da trilha…');
      return;
    }
    const fail=err=>{
      if(token!==epoch||!active())return;
      if(err.code===1){stopPosition();loseFix('Localização negada. Autorize o Pontal nos ajustes do aparelho e toque em Usar GPS.');}
      else loseFix();
    };
    if(!navigator.geolocation)return loseFix('GPS indisponível neste navegador. Use Simulação.');
    try{
      watch=navigator.geolocation.watchPosition(p=>{
        if(token!==epoch||!active()||!live)return;
        const r=acceptFix(p,[],true);
        if(r.error)return loseFix(r.error);
        position(r.point,courseOf(p.coords));
      },fail,{enableHighAccuracy:true,maximumAge:0,timeout:18000});
    }catch{fail({code:1});}
    paint();
  }
  function simulate(){
    stopPosition();live=false;site=sites[spot];currentImage=images[spot];
    target(0);
  }
  function target(n){
    if(live){
      if(n===1){void useCompass();return;}
      stopCompass();warning='';source=n===0?'move':'manual';
    }else{
      goal=n;
      bearing=n===2?site[4]:aim(site,n===0?ridge:pontal);
    }
    paint();
  }
  function rotate(a){
    if(!open||!onLake||id('content').hidden)return;
    if(live&&source!=='manual'){source='manual';stopCompass();warning='';}
    goal=-1;bearing=a;paint();
  }
  async function prepare(){
    if(ready||loading)return;
    loading=true;
    try{
      const assets=await Promise.all(['margens.webp','A.webp','B.webp','C.webp','D.webp','proa.webp'].map(image));
      if(!host.isConnected)return;
      satellite=assets[0];images.push(...assets.slice(1,5));bow.src=assets[5].src;
      if(!live)currentImage=images[spot];ready=true;paint();
    }catch{if(host.isConnected){stopPosition();blank('Paisagem indisponível. Confira sua conexão e reabra a vista.');}}
    finally{loading=false;}
  }
  function close(){
    open=false;stopPosition();live=false;id('pos').textContent='';id('panel').hidden=true;
    id('content').hidden=true;id('toggle').setAttribute('aria-expanded','false');
    id('type').textContent='Explorar em 3D';id('deg').textContent='Abrir ⌄';
    for(const c of [pano,map])c.width=1;
    terrain=null;drag=null;
  }
  id('toggle').onclick=()=>{
    if(open){close();return;}
    open=true;id('toggle').setAttribute('aria-expanded','true');id('panel').hidden=false;
    void prepare();
    if(track.watching)follow();else simulate();
  };
  id('gps').onclick=()=>{if(!live||reason){void prepare();follow();};};
  id('demo').onclick=()=>{void prepare();simulate();};
  spots.forEach((b,i)=>b.onclick=()=>{
    if(live)return;
    spot=i;site=sites[i];currentImage=images[i];
    if(goal<0)paint();else target(goal);
  });
  views.forEach((b,i)=>b.onclick=()=>target(i));
  id('less').onclick=()=>{zoom=Math.max(1,zoom/2);paint();};
  id('more').onclick=()=>{zoom=Math.min(8,zoom*2);paint();};
  id('back').onclick=()=>rotate(norm(bearing-15));
  id('next').onclick=()=>rotate(norm(bearing+15));
  range.oninput=()=>rotate(+range.value);
  pano.onpointerdown=e=>{drag=[e.clientX,bearing];pano.setPointerCapture(e.pointerId);};
  pano.onpointermove=e=>{if(drag)rotate(norm(drag[1]-(e.clientX-drag[0])*80/Math.max(1,pano.clientWidth)));};
  pano.onlostpointercapture=()=>{drag=null;};
  const ro=new ResizeObserver(schedule);ro.observe(pano);ro.observe(map);
  const hidden=()=>{if(document.hidden&&live)close();};
  document.addEventListener('visibilitychange',hidden);
  window.addEventListener('pagehide',close);
  return {
    sync(state){
      const was=track.watching;track=state;
      if(!live||!open)return;
      if(!state.watching){if(was)close();return;}
      if(!was){follow();return;}
      if(state.fix)position(state.fix,courseOf(state.course||{}));
      else loseFix(state.error||'Aguardando o GPS da trilha…');
    },
    reset(){close();track={watching:false};},
    disconnect(){
      close();track={watching:false};ro.disconnect();cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange',hidden);
      window.removeEventListener('pagehide',close);
    }
  };
}

class VistaProa extends HTMLElement{
  connectedCallback(){
    const root=this.shadowRoot||this.attachShadow({mode:'open'});
    root.replaceChildren(template.content.cloneNode(true));this.view=mount(this,root);
  }
  disconnectedCallback(){this.view?.disconnect();this.view=null;}
}
if(!customElements.get('pontal-proa'))customElements.define('pontal-proa',VistaProa);
