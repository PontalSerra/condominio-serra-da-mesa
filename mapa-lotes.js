import {mapItems,parcelArt,artDefs} from './mapa-simbolos.js';
import {sign,totals} from './mapa-cadastro.js';
import {mapBar,bindViews} from './mapa-barra.js';
export {mapBar};
const natural = new Intl.Collator('pt-BR', {numeric:true});

const baseKey = value => {
 const number=String(value).trim(),match=/^(\d+)(?:\s*-\s*[a-z]+)?$/i.exec(number);
 return match?String(Number(match[1])):number;
};
export function lotGroups(lots, parcels, ownerGroup=lot=>lot.map_group) {
 const groups = new Map();
 for (const lot of [...lots].sort((a,b)=>natural.compare(a.number,b.number))) {
  const key=baseKey(lot.number);
  if (!groups.has(key)) groups.set(key,{key,lots:[]});
  groups.get(key).lots.push(lot);
 }
 for (const key of Object.keys(parcels)) {
  if (!groups.has(key)) groups.set(key,{key,lots:[]});
 }
 // Uma parcela subdividida só pode se juntar a outras quando todas as suas
 // partes têm exatamente a mesma titularidade. Nunca comparar nomes.
 const ordered=[...groups.values()].sort((a,b)=>natural.compare(a.key,b.key)), byOwner=new Map(), result=[];
 for(const group of ordered){
  const ids=group.lots.map(ownerGroup), same=ids.length&&ids[0]!=null&&ids[0]!==''&&ids.every(id=>id===ids[0]);
  if(!same){result.push(group);continue;}
  const current=byOwner.get(ids[0]);
  if(current){
   current.keys??=[current.key];
   current.keys.push(group.key);current.lots.push(...group.lots);
  }else{byOwner.set(ids[0],group);result.push(group);}
 }
 return result;
}

function centroid(poly) {
 let area=0, x=0, y=0;
 for(let i=0;i<poly.length;i++){
  const [a,b]=poly[i], [c,d]=poly[(i+1)%poly.length], cross=a*d-c*b;
  area+=cross; x+=(a+c)*cross; y+=(b+d)*cross;
 }
 return area?[x/(3*area),y/(3*area)]:poly.reduce(([sx,sy],[px,py])=>[sx+px/poly.length,sy+py/poly.length],[0,0]);
}

const validPolygon = points => Array.isArray(points) && points.length>=3 && points.every(
 p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
);
const keysOf=group=>group.keys||[group.key];
const combined=group=>keysOf(group).length>1;
const subdivided=group=>group.lots.some(l=>String(l.number)!==baseKey(l.number));
const numberList=items=>items.length>1?items.slice(0,-1).join(', ')+' e '+items.at(-1):items[0]||'';
const title = group => (combined(group)?numberList(group.lots.map(l=>l.number)):group.lots.map(l=>l.number).join(' / ')) || group.key;
const heading=group=>(combined(group)?'Lotes ':'Lote ')+title(group);

// Cancela apenas arestas integralmente compartilhadas. Se as áreas forem
// separadas ou a união não formar um contorno simples, conserva os polígonos.
function mergeOutline(a,b){
 const coords=new Map(),edges=new Map();let shared=0;
 for(const poly of [a,b])for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],u=p.join(','),v=q.join(',');
  if(u===v)continue;
  coords.set(u,p);coords.set(v,q);
  const key=JSON.stringify([u,v].sort());
  if(edges.has(key)){edges.delete(key);shared++;}else edges.set(key,[u,v]);
 }
 if(!shared)return null;
 const adjacent=new Map();
 for(const [u,v] of edges.values()){
  if(!adjacent.has(u))adjacent.set(u,[]);
  if(!adjacent.has(v))adjacent.set(v,[]);
  adjacent.get(u).push(v);adjacent.get(v).push(u);
 }
 if(adjacent.size<3||[...adjacent.values()].some(a=>a.length!==2))return null;
 const start=adjacent.keys().next().value,outline=[],seen=new Set();
 let u=start,previous=null;
 while(!seen.has(u)){
  seen.add(u);outline.push(coords.get(u));
  const next=adjacent.get(u).find(v=>v!==previous);
  previous=u;u=next;
 }
 return u===start&&seen.size===adjacent.size?outline:null;
}

export function parcelComponents(keys,parcels){
 const pieces=keys.filter(k=>validPolygon(parcels[k])).map(k=>({keys:[k],polygon:parcels[k]}));
 for(let changed=true;changed;){
  changed=false;
  outer:for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++){
   const outline=mergeOutline(pieces[i].polygon,pieces[j].polygon);
   if(!outline)continue;
   pieces[i]={keys:[...pieces[i].keys,...pieces[j].keys].sort(natural.compare),polygon:outline};
   pieces.splice(j,1);changed=true;break outer;
  }
 }
 return pieces;
}

// A planta desenha somente geometria; a identificação vem de uma consulta autorizada.
export function planView(plan, groups, wide, h, items=null) {
 const rotate = ([x,y])=>wide?[-y,x]:[x,y];
 const lines = points=>points.map(p=>rotate(p).join(',')).join(' ');
 const vertices = [...Object.values(plan.parcels).flat(),...plan.road].map(rotate);
 const xs=vertices.map(p=>p[0]), ys=vertices.map(p=>p[1]);
 const x=Math.min(...xs)-6,y=Math.min(...ys)-7;
 const w=Math.max(...xs)-x+6,height=Math.max(...ys)-y+15;
 const shapes=groups.map(group=>{
  const pieces=parcelComponents(keysOf(group),plan.parcels);
  if(!pieces.length)return '';
  const shapes=pieces.map(({keys,polygon})=>{
   if(items){
    const drawings=keys.map(k=>parcelArt(plan.parcels[k].map(rotate),items.get(k),h)).join('');
    return `<polygon points="${lines(polygon)}"/>${drawings}`;
   }
   const [cx,cy]=rotate(centroid(polygon));
   return `<polygon points="${lines(polygon)}"/><text x="${cx}" y="${cy}">${h(numberList(keys))}</text>`;
  }).join('');
  const summary=items?keysOf(group).flatMap(key=>items.get(key)||[]).map(i=>'Lote '+i.number+' · '+(i.unknown?'Cadastro sem informação':i.count+' de '+i.total+' com cadastro')).join('. '):'';
  return `<g class="plan-parcel" role="button" tabindex="0" data-map-lot="${h(group.key)}" aria-label="${h(summary||heading(group))}">${shapes}</g>`;
 }).join('');
 return `<svg class="parcel-drawing" viewBox="${x} ${y} ${w} ${height}" role="group" aria-label="Planta dos lotes e da via interna">
 <defs>${items?artDefs():''}<pattern id="lot-plan-grid" x="0" y="0" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#dfe5dd" stroke-width=".16"/></pattern></defs>
 <rect x="${x}" y="${y}" width="${w}" height="${height}" fill="url(#lot-plan-grid)"/>
 <polygon class="plan-road" points="${lines(plan.road)}"/>${shapes}
 <polyline class="plan-lakeside" points="${lines(plan.lakeSide)}"/>
 <g class="plan-scale" transform="translate(${x+6} ${y+height-4})" aria-label="Escala aproximada de vinte metros"><path d="M0 -1.6V0H20V-1.6 M10 0v-1.2"/><text x="23" y="1">20 m aprox.</text></g>
 </svg>`;
}

export function miniLotPlan(plan,key,h){
 const raw=[...Object.values(plan.parcels).flat(),...plan.road,...plan.lakeSide];
 const rx=raw.map(p=>p[0]),ry=raw.map(p=>p[1]);
 const wide=Math.max(...rx)-Math.min(...rx)<Math.max(...ry)-Math.min(...ry);
 const rotate=([x,y])=>wide?[-y,x]:[x,y], points=raw.map(rotate);
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,height=Math.max(...ys)-y;
 const margin=Math.max(w,height)*.055, lineWidth=Math.max(w,height)*.003;
 const poly=p=>p.map(q=>rotate(q).join(',')).join(' ');
 const keys=Array.isArray(key)?key:[key],selected=new Set(keys);
 const pieces=parcelComponents(keys,plan.parcels);
 const shapes=Object.entries(plan.parcels).filter(([k])=>!selected.has(k)).map(([,p])=>`<polygon points="${poly(p)}" fill="#e6ebe5" stroke="#8b9b90" stroke-width="${lineWidth}"/>`).join('')
  +pieces.map(({polygon})=>`<polygon points="${poly(polygon)}" fill="#df3036" stroke="#951b23" stroke-width="${lineWidth}"/>`).join('');
 const arrow=pieces.map(({polygon:highlighted})=>{
  const [cx,cy]=rotate(centroid(highlighted));
  const distance=Math.max(w,height)*.13, dx=cx<=x+w/2?1:-1, dy=cy<=y+height/2?1:-1;
  const sx=cx+dx*distance,sy=cy+dy*distance*.48;
  const len=Math.hypot(sx-cx,sy-cy),ux=(sx-cx)/len,uy=(sy-cy)/len,tip=Math.max(w,height)*.045;
  const ax=cx+ux*tip,ay=cy+uy*tip,px=-uy*tip*.44,py=ux*tip*.44;
  return `<path d="M${sx} ${sy}L${ax} ${ay}" stroke="#fff" stroke-width="${lineWidth*5}" stroke-linecap="round"/><path d="M${sx} ${sy}L${ax} ${ay}" stroke="#991b1b" stroke-width="${lineWidth*2.8}" stroke-linecap="round"/><polygon points="${cx},${cy} ${ax+px},${ay+py} ${ax-px},${ay-py}" fill="#991b1b" stroke="#fff" stroke-width="${lineWidth*1.1}"/>`;
 }).join('');
 return `<svg class="person-mini-plan" viewBox="${x-margin} ${y-margin} ${w+margin*2} ${height+margin*2}" role="img" aria-label="Localização ${keys.length>1?'dos lotes':'do lote'} ${h(numberList(keys))} destacada em vermelho"><polygon points="${poly(plan.road)}" fill="#d7c5a7"/>${shapes}<polyline points="${poly(plan.lakeSide)}" fill="none" stroke="#538d92" stroke-width="${lineWidth*1.3}"/>${arrow}</svg>`;
}

function actionLabel(lotAction,lot){
 if(typeof lotAction!=='function')return '';
 try{
  const label=lotAction(lot);
  return typeof label==='string'?label.trim():'';
 }catch{return '';} // Falha na avaliação não concede acesso nem bloqueia a planta comunitária.
}

export function lotDetails(group, people, photo, h, lotAction,registry=false) {
 const split=subdivided(group),joined=combined(group);
 const sections=(joined?group.lots.slice(0,1):group.lots).map(lot=>{
  const residents=people(lot), names=new Set();
  const records=residents.map((p,index)=>{
   const src=photo(p),name=(src||registry?(p.name||p.lotName):(p.lotName||p.name))||'Nome sem cadastro';
   if(!registry&&!src&&names.has(name))return '';
   names.add(name);
   return `<div class="plan-person">${src?`<button type="button" class="plan-face-button" data-map-photo="${index}" data-photo-lot="${h(lot.number)}" aria-label="Ampliar foto de ${h(name)}"><img alt="" class="plan-face" referrerpolicy="no-referrer" src="${h(src)}"></button>`:'<span class="plan-face-missing" aria-label="Foto ainda não cadastrada">♙</span>'}<strong>${h(name)}${registry?sign(p.registration):''}</strong></div>`;
  }).join('');
  const ranches=[...new Set(residents.map(p=>p.ranch).filter(Boolean))];
  const lots=joined?group.lots:[lot];
  const built=lots.filter(l=>typeof l.built==='boolean').map(l=>`<div class="plan-field"><span>Construção no cadastro${joined?' · Lote '+h(l.number):''}</span><b>${l.built?'Sim':'Não'}</b></div>`).join('');
  // A união visual das parcelas não estende a autorização de um lote aos demais.
  const actions=lots.map(item=>{
   const label=actionLabel(lotAction,item);
   return label?`<button type="button" class="btn outline" data-map-file="${group.lots.indexOf(item)}">${h(label)} · Lote ${h(item.number)}</button>`:'';
  }).join('');
  return `<section class="plan-record">${split&&!joined?`<h3>Lote ${h(lot.number)}</h3>`:''}
  ${records||'<p>Proprietário ainda sem cadastro.</p>'}
  ${ranches.map(r=>`<div class="plan-field"><span>Nome do rancho</span><b>${h(r)}</b></div>`).join('')}${built}${actions?`<div class="file-buttons">${actions}</div><p role="alert" data-map-file-error hidden></p>`:''}</section>`;
 }).join('');
 return `<div class="plan-details">
 ${split?(joined?'<p>As divisas internas dos lotes subdivididos ainda precisam ser conferidas.</p>':'<p>As partes ocupam o mesmo lote no desenho antigo. A divisa entre elas ainda precisa ser conferida.</p>'):''}
 ${sections||'<p>Este número consta na planta e ainda está sem vínculo no cadastro.</p>'}</div>`;
}

export function personPortraitView(plan,group,lot,person,src,ranch,h){
 const name=person.name||person.lotName||'Nome sem cadastro';
 const split=combined(group)?subdivided(group):String(lot.number)!==baseKey(lot.number);
 const keys=keysOf(group);
 return `<div class="person-view-top"><button type="button" class="btn outline" data-person-view-close aria-label="Voltar ao lote">← Voltar</button></div>
  <div class="person-view-photo"><img src="${h(src)}" alt="Foto de ${h(name)}" referrerpolicy="no-referrer"></div>
  <div class="person-view-identification"><strong>${h(name)}</strong><span>${ranch?h(ranch):'Rancho sem nome cadastrado'}</span><b>${h(combined(group)?heading(group):'Lote '+lot.number)}</b>
   ${keys.some(k=>plan.parcels[k])?miniLotPlan(plan,keys,h):'<p class="muted">Localização ainda não disponível na planta.</p>'}
   ${split?'<small>Divisa das partes ainda não conferida.</small>':''}</div>`;
}

function showPersonPortrait(panel,trigger,plan,group,lot,person,src,ranch,h){
 const dialog=document.createElement('dialog');
 dialog.className='lot-person-viewer';dialog.setAttribute('aria-label','Identificação de '+(person.name||person.lotName||'proprietário'));
 dialog.innerHTML=personPortraitView(plan,group,lot,person,src,ranch,h);
 dialog.querySelector('[data-person-view-close]').onclick=()=>dialog.close();
 dialog.onclose=()=>{dialog.remove();if(trigger.isConnected)trigger.focus({preventScroll:true});};
 panel.append(dialog);
 if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
}

const lotRef=n=>String(n).toUpperCase().replace(/[\s-]/g,'').replace(/^0+(?=\d)/,'');
const mapText=s=>String(s||'').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').trim();
export function findMapGroups(groups,people,query){
 const term=mapText(query).replace(/^lotes?\s*/,'');
 if(!term)return groups;
 const ref=lotRef(term);
 if(/^\d+[AB]?$/.test(ref))return groups.filter(g=>keysOf(g).includes(ref)||g.lots.some(l=>lotRef(l.number)===ref));
 return groups.filter(g=>g.lots.some(l=>people(l).some(p=>[p.ranch,p.lotName,p.name].some(value=>mapText(value).includes(term)))));
}

export async function mountLotMap(host,{doc,plan:communityPlan,lots,target='',mine=[],people,renewPhotos,photo,h,showModal,ranchError,ownerGroup,lotAction,openLot,registry=false}) {
 const layout=doc?.lot_map_layout, plan=communityPlan||layout?.plan;
 const validDoc=communityPlan!=null || (doc && doc.published===false && doc.document_path && layout?.path===doc.document_path);
 if(!validDoc || !plan ||
    !validPolygon(plan.road) || !validPolygon(plan.lakeSide) || !Object.values(plan.parcels||{}).length ||
    !Object.values(plan.parcels).every(validPolygon)){
  host.textContent='A planta deste cadastro aguarda conferência da administração.';
  return;
 }
 host.textContent='Abrindo a planta…';
 try {
  await renewPhotos();
  if(!host.isConnected)return;
  const groups=lotGroups(lots,plan.parcels,ownerGroup);
  const bar=mapBar(host,showModal);
  const admin=registry===true&&!!doc&&!communityPlan;
  const items=mapItems(groups,plan,admin?people:()=>[]);
  const own=groups.filter(g=>g.lots.some(l=>mine.some(n=>lotRef(n)===lotRef(l.number))));
  host.innerHTML=`<div class="map-find">
   <input type="search" aria-label="Buscar lote, rancho ou nome" placeholder="Lote, rancho ou nome" autocomplete="off" data-map-find>
   ${own.length?'<button class="btn outline" type="button" data-map-mine>Meu lote</button>':''}</div>
   <div role="status" data-map-status hidden></div>
   <div class="plan-controls"><label>Localizar lote<select data-lot-pick><option value="">Nº do lote</option></select></label>
   <div class="plan-zoom" role="group" aria-label="Tamanho da planta"><button type="button" data-zoom="-1" aria-label="Diminuir planta" disabled>−</button><output>100%</output><button type="button" data-zoom="1" aria-label="Ampliar planta">+</button></div></div>
   <p class="plan-hint">Toque em um lote para ver as fotos, os nomes e o rancho.</p>
   ${admin?`<div class="lot-key"><strong>Cadastro no app</strong>${totals(lots.flatMap(people))}<span class="lot-key-on">Com cadastro</span><span class="lot-key-off">Sem cadastro</span></div>`:''}
   <div class="lot-scene" hidden>Abrindo a maquete…</div>
   <div class="plan-frame"><div class="plan-scroll" tabindex="0" aria-label="Planta ampliável, com rolagem"><div class="plan-sheet"></div></div>
   <div class="plan-key"><span><i class="road"></i>Via interna</span><span data-lake-side></span>${admin?'<button type="button" class="plan-fit" aria-pressed="false">Ver tudo</button>':''}</div></div>
   <p class="plan-caption">Proporções aproximadas pelas medidas do croqui.</p>
   ${ranchError?'<p role="status">Os nomes dos ranchos estão indisponíveis agora.</p>':''}`;
  const scroll=host.querySelector('.plan-scroll'), sheet=host.querySelector('.plan-sheet'), pick=host.querySelector('[data-lot-pick]');
  const overview=admin?host.querySelector('.plan-fit'):null;
  let full=false;
  let views, horizontal=null, selected='', scale=1, pinch=null;
  const steps=[1,1.5,2,3];
  function mark(){
   views?.mark(selected,host.querySelector('[data-map-find]')?.value||'');
   sheet.querySelectorAll('[data-map-lot]').forEach(el=>el.classList.toggle('selected',el.dataset.mapLot===selected));
  }
  function redraw(){
   const fit=getComputedStyle(host).getPropertyValue('--fit-plan').trim()==='1';
   const wide=fit?scroll.clientWidth>scroll.clientHeight:scroll.clientWidth>=650;
   if(!scroll.clientWidth&&scroll.nodeType)return;
   if(admin&&fit){
    const pts=Object.values(plan.parcels).flat().concat(plan.road);
    const span=k=>Math.max(...pts.map(p=>p[k]))-Math.min(...pts.map(p=>p[k]));
    const ratio=(span(wide?1:0)+12)/(span(wide?0:1)+22);
    const factor=wide?Math.max(1,scroll.clientHeight*ratio/scroll.clientWidth):Math.max(1,scroll.clientWidth/ratio/scroll.clientHeight);
    sheet.style.setProperty('--full-extent',full?1:Math.min(3.5,factor));
    sheet.classList.toggle('plan-wide',wide);
   }
   if(horizontal===wide)return;
   horizontal=wide;
   sheet.innerHTML=planView(plan,groups,wide,h,admin?items:null);
   if(admin)sheet.classList.add('plan-illustrated');
   host.querySelector('[data-lake-side]').textContent=wide?'Lado do lago →':'Lado do lago ↑';
   mark();
  }
  redraw();
  if(typeof ResizeObserver!=='undefined'){
   const observer=new ResizeObserver(()=>{if(!host.isConnected){observer.disconnect();return;}redraw();});
   observer.observe(scroll);
  }
  let opening=0;
  async function open(key,locate=false){
   const group=groups.find(g=>g.key===key);
   if(!group)return;
   const turn=++opening;
   selected=key;mark();pick.value=key;
   if(locate)sheet.querySelector('.selected')?.scrollIntoView({block:'center',inline:'center'});
   try{await renewPhotos();}catch{}
   if(turn!==opening||!host.isConnected)return;
   const panel=showModal(heading(group),lotDetails(group,people,photo,h,typeof openLot==='function'?lotAction:null,admin));
   if(panel&&typeof openLot==='function'&&typeof lotAction==='function'){
    for(const button of panel.querySelectorAll('[data-map-file]')){
     const lot=group.lots[Number(button.dataset.mapFile)];
     const error=button.closest('.plan-record').querySelector('[data-map-file-error]');
     button.onclick=async()=>{
      if(button.disabled||!button.isConnected||!host.isConnected||!lot)return;
      button.disabled=true;error.hidden=true;
      try{
       if(!actionLabel(lotAction,lot)){
        error.textContent='A ficha não está disponível para este acesso.';
        error.hidden=false;
        return;
       }
       // A ficha é empilhada sobre a consulta, preservando busca, zoom e seleção.
       await openLot(lot);
      }catch{
       error.textContent='Não foi possível abrir a ficha. Volte ao mapa e tente novamente.';
       error.hidden=false;
      }finally{button.disabled=false;}
     };
    }
   }
   panel?.addEventListener('click',async event=>{
    const trigger=event.target.closest('[data-map-photo]');
    if(!trigger||trigger.disabled)return;
    const lot=group.lots.find(l=>String(l.number)===trigger.dataset.photoLot);
    const p=lot&&people(lot)[Number(trigger.dataset.mapPhoto)];
    if(!p)return;
    trigger.disabled=true;
    try{await renewPhotos();}catch{}
    finally{trigger.disabled=false;}
    if(!panel.isConnected||panel.querySelector('dialog[open]'))return;
    const src=photo(p);
    if(!src)return;
    const ranches=[...new Set(people(lot).map(x=>x.ranch).filter(Boolean))];
    showPersonPortrait(panel,trigger,plan,group,lot,p,src,p.ranch||(ranches.length===1?ranches[0]:''),h);
   });
  }
  const search=host.querySelector('[data-map-find]'),status=host.querySelector('[data-map-status]');
  function locate(results,filtered){
   opening++;
   const match=filtered&&results.length===1?results[0]:null;
   selected=match?.key||'';mark();
   pick.replaceChildren(new Option(results.length?'Nº do lote':'Nenhum lote encontrado',''),
    ...results.map(g=>new Option(title(g),g.key)));
   pick.value=selected;
   status.hidden=!filtered;
   host.querySelector('.plan-controls').classList?.toggle('has-results',filtered&&results.length>1);
   status.textContent=!filtered?'':match?heading(match)+' em destaque. Toque no lote para ver os detalhes.':results.length?'Escolha um dos '+results.length+' resultados abaixo.':'Nenhum lote encontrado. Confira o número ou o nome.';
   if(match)sheet.querySelector('.selected')?.scrollIntoView({block:'center',inline:'center'});
  }
  search.oninput=()=>locate(findMapGroups(groups,people,search.value),!!search.value.trim());
  search.onkeydown=e=>{if(e.key==='Enter'&&selected){e.preventDefault();open(selected,true);}};
  const myButton=host.querySelector('[data-map-mine]');
  if(myButton)myButton.onclick=()=>{search.value='';locate(own,true);};
  views=bindViews(host,bar,{plan,items,open:key=>open(key,true),current:()=>selected});
  search.value=target;search.oninput();
  pick.onchange=()=>{if(pick.value){status.hidden=true;host.querySelector('.plan-controls').classList?.remove('has-results');open(pick.value,true);}};

  function zoomAt(value, anchorX, anchorY, screenX, screenY){
   scale=Math.max(1,Math.min(3,value));
   sheet.style.setProperty('--plan-size',scale*100+'%');
   scroll.scrollTo(anchorX*scale-screenX,anchorY*scale-screenY);
   host.querySelector('output').textContent=Math.round(scale*100)+'%';
   host.querySelector('[data-zoom="-1"]').disabled=scale<=1;
   host.querySelector('[data-zoom="1"]').disabled=scale>=3;
  }
  function setFull(value){
   full=value;overview.textContent=full?'Ver de perto':'Ver tudo';
   overview.setAttribute('aria-pressed',String(full));
   redraw();
   zoomAt(1,0,0,0,0);
   if(!full)sheet.querySelector('.selected')?.scrollIntoView({block:'center',inline:'center'});
  }
  if(overview)overview.onclick=()=>setFull(!full);
  host.captureMap=()=>({full,scene:views?.capture(),selected,query:search.value,scale,left:scroll.scrollLeft,top:scroll.scrollTop,
   lot:groups.find(g=>g.key===selected)?.lots[0]?.number});
  host.restoreMap=async state=>{
   if(!host.isConnected)return;
   if(overview&&state.full)setFull(true);
   search.value=state.query;
   search.oninput();
   const group=groups.find(g=>g.lots.some(l=>l.number===state.lot));
   zoomAt(state.scale,0,0,-state.left,-state.top);
   if(group)await open(group.key);
   if(state.scene)await views?.restore(state.scene);
  };
  host.onclick=e=>{
   const lot=e.target.closest('[data-map-lot]');
   if(lot){open(lot.dataset.mapLot);return;}
   const control=e.target.closest('[data-zoom]');
   if(!control)return;
   if(full&&control.dataset.zoom==='1'){setFull(false);return;}
   const next=control.dataset.zoom==='1'?steps.find(v=>v>scale):[...steps].reverse().find(v=>v<scale);
   if(next==null)return;
   const cx=scroll.clientWidth/2,cy=scroll.clientHeight/2;
   zoomAt(next,(scroll.scrollLeft+cx)/scale,(scroll.scrollTop+cy)/scale,cx,cy);
  };
  function fingers(touches){
   const [a,b]=touches, box=scroll.getBoundingClientRect();
   return {x:(a.clientX+b.clientX)/2-box.left,y:(a.clientY+b.clientY)/2-box.top,
    distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
  }
  scroll.addEventListener('touchstart',e=>{
   if(e.touches.length!==2){pinch=null;return;}
   const f=fingers(e.touches);
   if(!f.distance)return;
   e.preventDefault();
   pinch={start:scale,distance:f.distance,anchorX:(scroll.scrollLeft+f.x)/scale,anchorY:(scroll.scrollTop+f.y)/scale};
  },{passive:false});
  scroll.addEventListener('touchmove',e=>{
   if(!pinch||e.touches.length!==2)return;
   e.preventDefault();
   const f=fingers(e.touches);
   zoomAt(pinch.start*f.distance/pinch.distance,pinch.anchorX,pinch.anchorY,f.x,f.y);
  },{passive:false});
  scroll.addEventListener('touchend',e=>{if(pinch&&e.cancelable)e.preventDefault();pinch=null;},{passive:false});
  scroll.addEventListener('touchcancel',()=>{pinch=null;});
  host.onkeydown=e=>{
   const lot=e.target.closest('[data-map-lot]');
   if(lot&&['Enter',' '].includes(e.key)){e.preventDefault();open(lot.dataset.mapLot);}
  };
 } catch {
  if(host.isConnected)host.textContent='Não foi possível abrir a planta. Volte à lista e tente de novo.';
 }
}
