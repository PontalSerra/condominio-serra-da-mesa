// Mesmo destino público do atendimento por WhatsApp. Nunca enviar dados do lote
// ou uma posição de origem. A rota é calculada pelo aplicativo escolhido.
export const point='-14.2993753,-48.2711598';
const dest=encodeURIComponent(point);
export const routes=[
 ['Waze','https://www.waze.com/ul?ll='+dest+'&navigate=yes'],
 ['Google Maps','https://www.google.com/maps/dir/?api=1&destination='+dest+'&travelmode=driving&dir_action=navigate'],
 ['Mapas da Apple','https://maps.apple.com/directions?destination='+dest+'&mode=driving']
];
const pin='https://www.google.com/maps/search/?api=1&query='+dest;
export const visit='Condomínio Pontal da Serra · Fazenda Jambo, Niquelândia (GO)\n'+pin+'\n\nRota de carro\n'+routes[1][1];
const external=(label,url)=>`<a href="${url}" rel="noopener noreferrer" target="_blank">${label}<span aria-hidden="true">↗</span></a>`;
export function routePanel(){
 return `<section class="pontal-trip"><strong>Condomínio Pontal da Serra</strong>
 <p>Fazenda Jambo · Niquelândia, GO</p>
 <p>Destino do condomínio. Confira o acesso rural antes de sair. A rota não indica um lote específico.</p>
 <div class="trip-links">${routes.map(([label,url])=>external(label,url)).join('')}</div>
 <div class="trip-coords"><span>${point.replace(',',', ')}</span><button type="button" class="btn outline" data-copy-point>Copiar coordenadas</button></div>
 <button class="btn primary" type="button" data-share-point>Compartilhar com uma visita</button>
 <div role="status" aria-live="polite"></div>
 <textarea readonly hidden aria-label="Texto para copiar" rows="5"></textarea>
 <details><summary>Radarbot e trechos sem sinal</summary>
 <p>Se usa o Radarbot para alertas, abra-o antes da viagem e mantenha-o em segundo plano com o Waze ou o Google Maps. ${external('Ver instruções do Radarbot','https://help.radarbot.com/pt/articles/13846088-como-usar-o-radarbot-em-segundo-plano-com-outros-aplicativos-de-navegacao')}</p>
 <p>Antes de perder o sinal, salve o mapa da região no navegador que ofereça mapas off-line. ${external('Ver o ponto no Google Maps',pin)}</p>
 </details></section>`;
}
export function showDirections(showModal){
 const panel=showModal('Como chegar ao Pontal',routePanel());
 if(!panel)return;
 const get=s=>panel.querySelector('.pontal-trip '+s),msg=get('[role=status]'),box=get('textarea');
 async function copy(text,success){
  try{await navigator.clipboard.writeText(text);box.hidden=true;msg.textContent=success;}
  catch{box.value=text;box.hidden=false;box.focus();box.select();msg.textContent='Selecione e copie o texto abaixo.';}
 }
 get('[data-copy-point]').onclick=()=>copy(point,'Coordenadas copiadas.');
 get('[data-share-point]').onclick=async()=>{
  msg.textContent='';box.hidden=true;
  if(navigator.share)try{await navigator.share({title:'Pontal da Serra',text:visit});return;}
  catch(e){if(e.name==='AbortError')return;}
  await copy(visit,'Localização e rota copiadas. Cole na conversa com a visita.');
 };
}
