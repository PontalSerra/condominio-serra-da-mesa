const natural = new Intl.Collator('pt-BR', {numeric:true});

export function lotGroups(lots, parcels) {
 const groups = new Map();
 for (const lot of [...lots].sort((a,b)=>natural.compare(a.number,b.number))) {
  const number = String(lot.number).trim();
  const match = /^(\d+)(?:\s*-\s*[a-z]+)?$/i.exec(number);
  const key = match ? String(Number(match[1])) : number;
  if (!groups.has(key)) groups.set(key,{key,lots:[]});
  groups.get(key).lots.push(lot);
 }
 for (const key of Object.keys(parcels)) {
  if (!groups.has(key)) groups.set(key,{key,lots:[]});
 }
 return [...groups.values()].sort((a,b)=>natural.compare(a.key,b.key));
}

function centroid(poly) {
 let area=0, x=0, y=0;
 for(let i=0;i<poly.length;i++){
  const [a,b]=poly[i], [c,d]=poly[(i+1)%poly.length], cross=a*d-c*b;
  area+=cross; x+=(a+c)*cross; y+=(b+d)*cross;
 }
 return [x/(3*area),y/(3*area)];
}

const validPolygon = points => Array.isArray(points) && points.length>=3 && points.every(
 p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
);
const useClass = use => ['house','garden'].includes(use?.kind)?use.kind:'';
const title = group => group.lots.map(l=>l.number).join(' / ') || group.key;

// Only geometry is drawn on the plan. Details share the existing private registry.
export function planView(plan, groups, wide, h) {
 const rotate = ([x,y])=>wide?[-y,x]:[x,y];
 const lines = points=>points.map(p=>rotate(p).join(',')).join(' ');
 const vertices = [...Object.values(plan.parcels).flat(),...plan.road].map(rotate);
 const xs=vertices.map(p=>p[0]), ys=vertices.map(p=>p[1]);
 const x=Math.min(...xs)-6,y=Math.min(...ys)-7;
 const w=Math.max(...xs)-x+6,height=Math.max(...ys)-y+15;
 const direction=wide?'→':'↑';
 const shapes=groups.map(group=>{
  const polygon=plan.parcels[group.key];
  if(!polygon)return '';
  const [cx,cy]=rotate(centroid(polygon));
  return `<g class="plan-parcel ${useClass(plan.uses?.[group.key])}" role="button" tabindex="0" data-map-lot="${h(group.key)}" aria-label="Lote ${h(title(group))}">
   <polygon points="${lines(polygon)}"/><text x="${cx}" y="${cy}">${h(group.key)}</text></g>`;
 }).join('');
 return `<div class="plan-water-side">Lado do lago ${direction}</div><svg class="parcel-drawing" viewBox="${x} ${y} ${w} ${height}" role="group" aria-label="Planta dos lotes e da via interna">
 <defs><pattern id="lot-plan-grid" x="0" y="0" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#dfe5dd" stroke-width=".16"/></pattern></defs>
 <rect x="${x}" y="${y}" width="${w}" height="${height}" fill="url(#lot-plan-grid)"/>
 <polygon class="plan-road" points="${lines(plan.road)}"/>${shapes}
 <polyline class="plan-lakeside" points="${lines(plan.lakeSide)}"/>
 <g class="plan-scale" transform="translate(${x+6} ${y+height-4})" aria-label="Escala aproximada de vinte metros"><path d="M0 -1.6V0H20V-1.6 M10 0v-1.2"/><text x="23" y="1">20 m aprox.</text></g>
 </svg>`;
}

export function lotDetails(group, use, people, photo, h) {
 const split=group.lots.some(l=>String(l.number)!==group.key);
 const sections=group.lots.map(lot=>{
  const residents=people(lot), names=new Set();
  const records=residents.map(p=>{
   const src=photo(p), fallback=p.lotName||p.name;
   if(!src && names.has(fallback))return '';
   names.add(fallback);
   return `<div class="plan-person">${src?`<img alt="" class="plan-face" referrerpolicy="no-referrer" src="${h(src)}">`:''}<strong>${h(src?p.name:fallback)}</strong></div>`;
  }).join('');
  const ranches=[...new Set(residents.map(p=>p.ranch).filter(Boolean))];
  const built=typeof lot.built==='boolean'?`<div class="plan-field"><span>Construção no cadastro</span><b>${lot.built?'Sim':'Não'}</b></div>`:'';
  return `<section class="plan-record">${split?`<h3>Lote ${h(lot.number)}</h3>`:''}
  ${records||'<p>Proprietário ainda sem cadastro.</p>'}
  ${ranches.map(r=>`<div class="plan-field"><span>Nome do rancho</span><b>${h(r)}</b></div>`).join('')}${built}</section>`;
 }).join('');
 return `<div class="plan-details">${use?`<div class="plan-use ${useClass(use)}"><strong>${h(use.label)}</strong><p>${h(use.note)}</p></div>`:''}
 ${split?'<p>As partes ocupam o mesmo lote no desenho antigo. A divisa entre elas ainda precisa ser conferida.</p>':''}
 ${sections||'<p>Este número consta na planta e ainda está sem vínculo no cadastro.</p>'}</div>`;
}

export async function mountLotMap(host,{doc,lots,people,renewPhotos,photo,h,showModal,ranchError}) {
 const layout=doc?.lot_map_layout, plan=layout?.plan;
 if(!doc || doc.published!==false || !doc.document_path || layout?.path!==doc.document_path || !plan ||
    !validPolygon(plan.road) || !validPolygon(plan.lakeSide) || !Object.values(plan.parcels||{}).length ||
    !Object.values(plan.parcels).every(validPolygon)){
  host.textContent='A planta deste cadastro aguarda conferência da administração.';
  return;
 }
 host.textContent='Abrindo a planta…';
 try {
  await renewPhotos();
  if(!host.isConnected)return;
  const groups=lotGroups(lots,plan.parcels);
  host.innerHTML=`<div class="plan-controls"><label>Localizar lote<select data-lot-pick><option value="">Escolha o número</option>${groups.map(g=>`<option value="${h(g.key)}">${h(title(g))}</option>`).join('')}</select></label>
   <div class="plan-zoom" role="group" aria-label="Tamanho da planta"><button type="button" data-zoom="-1" aria-label="Diminuir planta" disabled>−</button><output>100%</output><button type="button" data-zoom="1" aria-label="Ampliar planta">+</button></div></div>
   <p class="plan-hint">Toque em um lote para ver as fotos, os nomes e o rancho.</p>
   <div class="plan-frame"><div class="plan-scroll" tabindex="0" aria-label="Planta ampliável, com rolagem"><div class="plan-sheet"></div></div>
   <div class="plan-key"><span><i class="road"></i>Via interna</span><span><i class="house"></i>Casa indicada</span><span><i class="garden"></i>Plantio e área livre</span></div></div>
   <p class="plan-caption">Proporções aproximadas pelas medidas do croqui. A foto aérea é antiga e mostra apenas parte do condomínio.</p>
   ${ranchError?'<p role="status">Os nomes dos ranchos estão indisponíveis agora.</p>':''}`;
  const scroll=host.querySelector('.plan-scroll'), sheet=host.querySelector('.plan-sheet'), pick=host.querySelector('[data-lot-pick]');
  let horizontal=null, selected='', level=0;
  const zoom=[1,1.5,2,3];
  function mark(){
   sheet.querySelectorAll('[data-map-lot]').forEach(el=>el.classList.toggle('selected',el.dataset.mapLot===selected));
  }
  function redraw(){
   const wide=scroll.clientWidth>=650;
   if(horizontal===wide)return;
   horizontal=wide;
   sheet.innerHTML=planView(plan,groups,wide,h);
   mark();
  }
  redraw();
  if(typeof ResizeObserver!=='undefined'){
   const observer=new ResizeObserver(()=>{if(!host.isConnected){observer.disconnect();return;}redraw();});
   observer.observe(scroll);
  }
  function open(key,locate=false){
   const group=groups.find(g=>g.key===key);
   if(!group)return;
   selected=key;mark();pick.value=key;
   if(locate)sheet.querySelector('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'});
   showModal('Lote '+title(group),lotDetails(group,plan.uses?.[key],people,photo,h));
  }
  pick.onchange=()=>{if(pick.value)open(pick.value,true);};
  host.onclick=e=>{
   const lot=e.target.closest('[data-map-lot]');
   if(lot){open(lot.dataset.mapLot);return;}
   const control=e.target.closest('[data-zoom]');
   if(!control)return;
   const old=zoom[level], next=Math.max(0,Math.min(zoom.length-1,level+Number(control.dataset.zoom)));
   if(next===level)return;
   const ratio=zoom[next]/old;
   const left=(scroll.scrollLeft+scroll.clientWidth/2)*ratio-scroll.clientWidth/2;
   const top=(scroll.scrollTop+scroll.clientHeight/2)*ratio-scroll.clientHeight/2;
   level=next;sheet.style.width=zoom[level]*100+'%';scroll.scrollTo(left,top);
   host.querySelector('output').textContent=zoom[level]*100+'%';
   host.querySelector('[data-zoom="-1"]').disabled=level===0;
   host.querySelector('[data-zoom="1"]').disabled=level===zoom.length-1;
  };
  host.onkeydown=e=>{
   const lot=e.target.closest('[data-map-lot]');
   if(lot&&['Enter',' '].includes(e.key)){e.preventDefault();open(lot.dataset.mapLot);}
  };
 } catch {
  if(host.isConnected)host.textContent='Não foi possível abrir a planta. Volte à lista e tente de novo.';
 }
}
