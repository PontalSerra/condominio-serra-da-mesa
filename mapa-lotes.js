export function lotGroups(lots, points) {
 const groups = new Map();
 for (const lot of lots) {
  const number = String(lot.number).trim();
  const match = /^(\d+)(?:\s*-\s*[a-z]+)?$/i.exec(number);
  const key = match ? String(Number(match[1])) : number;
  if (!groups.has(key)) groups.set(key, {key, point: points[key], lots: []});
  groups.get(key).lots.push(lot);
 }
 return [...groups.values()].sort((a,b) => a.key.localeCompare(b.key,'pt-BR',{numeric:true}));
}

export async function mountLotMap(host, {doc, lots, people, loadImage, renewPhotos, photo, h, showModal, ranchError}) {
 const layout = doc?.lot_map_layout;
 if (!layout || doc.published !== false || !doc.document_path || layout.path !== doc.document_path) {
  host.textContent = 'O desenho deste cadastro aguarda conferência da administração.';
  return;
 }
 host.textContent = 'Abrindo o desenho dos lotes…';
 try {
  const [src] = await Promise.all([loadImage(doc.document_path), renewPhotos()]);
  if (!host.isConnected) return;
  const groups = lotGroups(lots,layout.points);
  const [x,y,w,height] = layout.crop;
  const nameTag = p => '<span class="lot-name">'+h(p.lotName || p.name)+'</span>';
  function markerPeople(persons) {
   const names = new Set();
   return persons.map(p => {
    const url = photo(p);
    if (url) return '<span class="lot-face"><img class="lot-avatar" alt="" referrerpolicy="no-referrer" src="'+h(url)+'"><span hidden>'+h(p.lotName || p.name)+'</span></span>';
    const label = p.lotName || p.name;
    if (names.has(label)) return '';
    names.add(label);
    return nameTag(p);
   }).join('');
  }
  const ranchLabels = persons => [...new Set(persons.map(p=>p.ranch).filter(Boolean))].map(name=>
   '<span class="lot-ranch">'+h(/^rancho(?:\s|$)/i.test(name)?name:'Rancho '+name)+'</span>').join('');
  const validPoint = group => Array.isArray(group.point) && group.point.length===2 && group.point.every(n=>Number.isFinite(n)&&n>=0&&n<=100);
  const title = group => group.lots.map(l=>l.number).join(' / ');
  const members = group => {
   const seen = new Set();
   return group.lots.flatMap(l=>people(l)).filter(p=>{
    const key=p.id||p.key;
    if(seen.has(key))return false;
    seen.add(key);return true;
   });
  };
  if(![x,y,w,height,layout.width,layout.height].every(Number.isFinite)||w<=0||height<=0)throw Error('Croqui inválido');
  host.innerHTML = `<p>Toque no número ou na foto para ver quem é proprietário do lote.</p>
   ${ranchError?'<p role="status">Os nomes dos ranchos estão indisponíveis agora.</p>':''}<div class="actions"><label>Escolher lote <select data-lot-pick><option value="">Selecione</option>${groups.map(g=>`<option value="${h(g.key)}">${h(title(g))}</option>`).join('')}</select></label>
   <button type="button" class="btn outline" data-lot-zoom aria-pressed="false">Ampliar desenho</button></div>
   <div class="lot-viewport" tabindex="0" aria-label="Desenho dos lotes, com rolagem"><div class="lot-sheet" style="aspect-ratio:${w}/${height}">
   <svg viewBox="${x} ${y} ${w} ${height}" aria-label="Croqui do condomínio" role="img"><image width="${layout.width}" height="${layout.height}" transform="translate(${layout.width} ${layout.height}) rotate(180)" href="${h(src)}"></image></svg>
   ${groups.filter(validPoint).map(g=>{const owners=members(g);return `<button type="button" class="lot-pin" style="left:${g.point[0]}%;top:${g.point[1]}%" data-map-lot="${h(g.key)}" aria-label="Ver proprietários do lote ${h(title(g))}">
   <b>${h(g.key)}</b>${markerPeople(owners)}${ranchLabels(owners)}</button>`;}).join('')}</div></div>`;
  function open(key) {
   const group=groups.find(g=>g.key===key);
   if(!group)return;
   const split=group.lots.some(l=>String(l.number)!==group.key);
   const detail=group.lots.map(l=>{
    const owners=people(l);
    return `<section><h3>Lote ${h(l.number)}</h3>${owners.length?owners.map(p=>`<p class="lot-person">${photo(p)?`<img class="lot-avatar" alt="" src="${h(photo(p))}" referrerpolicy="no-referrer">`:''}<span>${h(photo(p)?p.name:(p.lotName||p.name))}</span></p>`).filter((html,i,all)=>all.indexOf(html)===i).join(''):'<p>Proprietário ainda sem cadastro.</p>'}${ranchLabels(owners)}</section>`;
   }).join('');
   showModal('Proprietários do lote '+title(group),(split?'<p>O desenho mostra o lote original. A posição de cada parte ainda precisa ser conferida.</p>':'')+detail);
  }
  host.querySelector('[data-lot-pick]').onchange = event => {open(event.target.value);event.target.value='';};
  host.onclick = event => {
   const pin=event.target.closest('[data-map-lot]');
   if(pin){open(pin.dataset.mapLot);return;}
   const zoom=event.target.closest('[data-lot-zoom]');
   if(zoom){
    const large=host.querySelector('.lot-sheet').classList.toggle('enlarged');
    zoom.setAttribute('aria-pressed',String(large));
    zoom.textContent=large?'Reduzir desenho':'Ampliar desenho';
   }
  };
  host.addEventListener('error',event=>{
   if(event.target.matches?.('.lot-face img')){
    event.target.hidden=true;
    const label=event.target.nextElementSibling;label.className='lot-name';label.hidden=false;
   }
  },true);
 } catch {
  if(host.isConnected)host.textContent='Não foi possível abrir o mapa. Volte à lista e tente de novo.';
 }
}
