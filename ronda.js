import {themeMenu} from './temas.js';
import {writePontalWorkbook} from './marca-planilhas.js';
import {documentBrand} from './marca-documentos.js';
import {loadSheets} from './planilhas.js';
import {preferenciasDeToque,preferenciaDeLetras} from './botoes.js';
import {leituraAgua, metrosCubicos, volumeAgua} from './agua.js';
import {compareLots} from './ordenacao.js';
import {runCamera,speakRonda,offlineVoiceReady} from './ronda-camera.js';
import {routeGet,routeSave,routeForget,queueGet,queueSave,queueRemove} from './ronda-local.js';
import {photoZip} from './ronda-arquivo.js';

const bucket='ronda-medidores';
const offlineAccountKey='pontal_ronda_offline_account';
export const kinds={water:'Hidrômetro',energy:'Medidor de energia',general:'Relógio geral',pump:'Relógio da bomba',caretaker_water:'Água da casa do caseiro',caretaker_energy:'Energia da casa do caseiro',common:'Outro medidor comum'};
const icon=kind=>kind.includes('water')?'💧':'⚡';
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const datestr=date=>date?new Date(date).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
const capturedTime=photo=>{
 const offset=photo.captured_offset;
 if(offset==null)return datestr(photo.captured_at);
 const stamp=new Date(Date.parse(photo.captured_at)+offset*60000).toISOString().slice(0,19).replace('T',' ');
 return stamp+' (UTC'+(offset<0?'−':'+')+String(Math.floor(Math.abs(offset)/60)).padStart(2,'0')+':'+String(Math.abs(offset)%60).padStart(2,'0')+')';
};
const button=(name,label,id='',className='outline')=>`<button type="button" class="btn ${className}" data-ronda="${name}" data-id="${h(id)}">${label}</button>`;
const field=(label,input)=>`<label class="field"><span>${label}</span>${input}</label>`;
const submit=label=>`<button type="submit" class="btn primary">${label}</button>`;
const sortTargets=arr=>[...arr].sort((a,b)=>a.lot_number&&b.lot_number?compareLots(a.lot_number,b.lot_number)||a.label.localeCompare(b.label,'pt-BR'):a.lot_number?-1:b.lot_number?1:a.label.localeCompare(b.label,'pt-BR'));
const safeFile=value=>String(value).replace(/[^\p{L}\p{N}_. -]/gu,'_').replace(/^\.+/,'').slice(0,110)||'medidor';

export function missingSpeech(targets){
 const lots=new Map(),common=[];
 for(const item of sortTargets(targets)){
  if(!item.lot_number){common.push('Falta '+item.label+'.');continue;}
  if(!lots.has(item.lot_number))lots.set(item.lot_number,{name:item.spoken_name,kinds:new Set(),count:0});
  const lot=lots.get(item.lot_number);lot.kinds.add(item.kind);lot.count++;
 }
 return [...lots].map(([number,{name,kinds:types,count}])=>{
  const label='Lote '+number+(name?', '+name:'')+'. ';
  if(count>types.size)return label+'Faltam '+count+' fotos de medidores.';
  return label+(types.size===2?'Faltam água e energia.':types.has('water')?'Falta o hidrômetro.':'Falta o relógio de energia.');
 }).concat(common).join(' ');
}

async function rpc(sb,name,args={}){
 const {data,error}=await sb.rpc('pontal_ronda_'+name,args);
 if(error)throw Error(error.message);
 return data;
}
export async function rondaAccess(sb){
 const {data,error}=await sb.rpc('pontal_ronda_access');
 if(error){
  if(['42883','PGRST202'].includes(error.code))return null;
  throw Error(error.message);
 }
 return data;
}
export async function offlineRoute(user){
 if(!user||!globalThis.indexedDB)return null;
 const route=await routeGet(user);
 if(!route||(route.expires&&Date.parse(route.expires)<=Date.now()))return null;
 return route;
}
export async function currentOfflineRoute(){
 const user=localStorage.getItem(offlineAccountKey);
 return offlineRoute(user);
}
export function clearOfflineAccount(){localStorage.removeItem(offlineAccountKey);}
export async function forgetRonda(user){
 if(localStorage.getItem(offlineAccountKey)===user)clearOfflineAccount();
 const saved=await routeGet(user);
 if(saved&&(await queueGet(user,saved.period)).length)return;
 await routeForget(user);
}

function mount(host,act){
 host.onclick=async e=>{
  const el=e.target.closest('[data-ronda]');
  if(!el||!host.contains(el)||el.disabled)return;
  el.disabled=true;
  try{await act(el.dataset.ronda,el.dataset.id,el);}
  catch(error){const status=host.querySelector('[data-ronda-error]');if(status)status.textContent=error.message;}
  finally{el.disabled=false;}
 };
}

export function collectorHome({route,ready,todo,queued,unknown,error='',completion='',onBack=false,onLogout=false,voiceReady=true}){
 return `<section class="ronda-shell"><header><p class="eyebrow">Pontal da Serra</p><h1>Fazer leituras</h1>
   <p>${route?'Competência '+h(route.period):'Nenhuma ronda aberta pelo síndico.'} · ${navigator.onLine?'Com conexão':'Sem internet'}</p></header>
   ${!voiceReady?'<p class="note">Para ouvir sem internet, confira se há uma voz em português instalada no aparelho. Teste em modo avião antes de sair.</p>':''}
   <p class="ronda-error" data-ronda-error role="status">${h(error)}</p>
   ${ready?`<div class="ronda-progress"><strong>${todo.length}</strong> por fotografar · ${queued.filter(q=>!q.unknown).length} aguardando envio · ${route.targets.filter(t=>t.photo?.received_at).length} recebidas pela administração</div>
    ${todo.length?`<p>Próximo medidor · <strong>${h(todo[0].label)}</strong></p>`:''}
    ${!todo.length?`<p class="note">${h(completion)}</p>`:''}
    <div class="actions ronda-controls">${todo.length?button('camera','📷 Fotografar medidor','','primary'):''}
     ${todo.length?button('unidentified','📷 Etiqueta sem leitura'):''}
     ${button('pending','🔊 '+(todo.length?'Ouvir pendências':'Conferir ronda'))}${button('sync','Enviar fotos')}${button('prepare','Atualizar ronda')}</div>
    ${unknown.length?`<p class="note">${unknown.length} foto(s) aguardam identificação. Peça ajuda para identificar o medidor antes de enviá-las.</p><div class="ronda-items">${unknown.map(q=>button('identify','Identificar foto pendente',q.id)).join('')}</div>`:''}
    <h2>Pendências</h2><ul class="ronda-items">${todo.map(t=>`<li>${icon(t.kind)} <strong>${h(t.label)}</strong> ${h(t.spoken_name)}</li>`).join('')||'<li>Todos os medidores esperados foram fotografados.</li>'}</ul>`:button('prepare','Preparar ronda','','primary')}
   ${themeMenu()}${preferenciasDeToque()}${preferenciaDeLetras()}<div class="actions">${onBack?button('back','Voltar ao aplicativo'):''}${onLogout?button('logout','Sair da conta'):''}</div></section>`;
}
export async function mountCollector(host,{sb,user,access,offline,onBack,onLogout,demo=false}){
 let route=offline||await offlineRoute(user), queued=[], current, cameraStop, syncing=false, screen='main';
 const sync=async()=>{
  if(syncing||!navigator.onLine||demo||!route)return;
  syncing=true;
  let failure='';
  try{
   const {data,error}=await sb.auth.getUser();
   if(error||data?.user?.id!==user)throw Error('Entre com a mesma conta que preparou a ronda para enviar as fotos.');
   const waiting=await queueGet(user,route.period);
   for(const q of waiting){
    if(q.unknown)continue;
    try{
     const params={p_id:q.id,p_period:q.period,p_meter:q.meter,p_captured:q.captured,p_offset:q.offset};
     let entry=await rpc(sb,'receive',{...params,p_confirm:false});
     if(!entry.received){
      const {error}=await sb.storage.from(bucket).upload(entry.path,q.blob,{contentType:'image/jpeg',upsert:false});
      try{entry=await rpc(sb,'receive',{...params,p_confirm:true});}catch(confirmError){throw error||confirmError;}
     }
     if(entry.received)await queueRemove(q.id);
    }catch(error){failure=error.message;}
   }
   const feed=await rpc(sb,'feed',{p_period:route.period});
   if(feed.round){route.targets=feed.targets;await routeSave(route);}
   await loadQueue();
   if(host.isConnected&&screen==='main'){
    if(waiting.some(q=>!q.unknown)&&!queued.length&&!remaining().length)speakRonda('Ronda enviada.');
    paint(failure);
   }
  }finally{syncing=false;}
 };
 const loadQueue=async()=>{queued=route?await queueGet(user,route.period):[];};
 const collected=item=>!!item.photo?.received_at||queued.some(row=>row.meter===item.meter_id);
 const remaining=()=>sortTargets(route?.targets||[]).filter(item=>!item.absence_reason&&!collected(item));
 const report=()=>{
  const pending=remaining();
  if(pending.length)return missingSpeech(pending);
  return 'Leitura completa. Todos os medidores foram fotografados.'+
   (queued.some(q=>q.unknown)?' Há fotos aguardando identificação.':queued.length?' Algumas fotos aguardam o envio.':' Ronda enviada.');
 };
 const reload=async()=>{
  if(demo){
   route={user,period:'2026-10',targets:[
    {meter_id:'a',lot_number:'4',kind:'water',label:'Lote 4 · Água',spoken_name:'do Fábio',code:'EXEMPLO-4-AGUA'},
    {meter_id:'b',lot_number:'4',kind:'energy',label:'Lote 4 · Energia',spoken_name:'do Fábio',code:'EXEMPLO-4-ENERGIA'},
    {meter_id:'c',kind:'general',label:'Relógio geral',code:'EXEMPLO-GERAL'}],expires:null};
  }else{
   const feed=await rpc(sb,'collection_feed');
   if(!feed.period){
    if(!route||(await queueGet(user,route.period)).length===0){
     if(route)await routeForget(user);
     route=null;queued=[];
    }
    return false;
   }
   if(route&&route.period!==feed.period&&(await queueGet(user,route.period)).length)
    throw Error('Esta conta ainda tem fotos locais de '+route.period+'. Envie ou peça a conferência administrativa antes de trocar de competência.');
   route={user,period:feed.period,expires:access?.expires_at||null,targets:feed.targets};
  }
  await routeSave(route);
  if(!demo)localStorage.setItem(offlineAccountKey,user);
  await loadQueue();return true;
 };
 if(navigator.onLine&&!offline)await reload();
 if(route)await loadQueue();

 function paint(error=''){
  if(!host.isConnected)return;
  screen='main';
  const todo=remaining(), unknown=queued.filter(q=>q.unknown);
  const ready=route&&(!route.expires||Date.parse(route.expires)>Date.now());
  host.innerHTML=collectorHome({route,ready,todo,queued,unknown,error,completion:todo.length?'':report(),onBack,onLogout,voiceReady:offlineVoiceReady()});
 }
 const reconnect=()=>{if(host.isConnected)sync().catch(error=>{if(screen==='main')paint(error.message);});};
 window.addEventListener('online',reconnect);
 document.addEventListener('visibilitychange',function visibility(){
  if(!host.isConnected){document.removeEventListener('visibilitychange',visibility);window.removeEventListener('online',reconnect);return;}
  if(!document.hidden)reconnect();
 });
 const targetByCode=code=>remaining().find(t=>t.code===String(code).trim());
 const place=t=>t.lot_number?'Lote '+t.lot_number+(t.spoken_name?', '+t.spoken_name:'')+'. ':t.label+'. ';
 mount(host,async(action,id,el)=>{
  if(action==='prepare'){await reload();paint();reconnect();return;}
  if(action==='sync'){await sync();return;}
  if(action==='pending'){speakRonda(report());return;}
  if(action==='back'||action==='logout'){if(queued.length&&!confirm('Ainda há fotos neste aparelho. Deseja sair da ronda?'))return;cameraStop?.();window.removeEventListener('online',reconnect);await (action==='back'?onBack:onLogout)?.();return;}
  if(action==='camera'||action==='unidentified'){
   if(route.expires&&Date.parse(route.expires)<=Date.now())throw Error('A sua autorização para a ronda expirou.');
   screen='camera';
   host.innerHTML='<section class="ronda-shell"><button type="button" class="btn light" data-ronda="cancel">Voltar à ronda</button><p class="ronda-error" data-ronda-error role="status"></p><div class="ronda-camera-host"></div></section>';
   try{cameraStop=await runCamera(host.querySelector('.ronda-camera-host'),{
    findMeter:targetByCode,label:t=>place(t)+'Fotografe o visor. '+kinds[t.kind]+'.',
    unidentified:action==='unidentified',
    async capture(t,blob,date){
     const row={id:crypto.randomUUID(),user,period:route.period,meter:t?.meter_id||null,unknown:!t,captured:date.toISOString(),offset:-date.getTimezoneOffset(),blob};
     await queueSave(row);await loadQueue();
     const phrase=t?'Foto salva no aparelho. Aguardando envio.':'Foto salva no aparelho. Aguardando identificação.';
     if(!t||remaining().length)speakRonda(phrase);else speakRonda(phrase+' '+report());
     paint();reconnect();
    },cancel:()=>paint()
   });}catch(error){paint('Câmera indisponível. Confira a permissão do navegador. '+error.message);}
   return;
  }
  if(action==='cancel'){cameraStop?.();paint();return;}
  if(action==='identify'){
   const photo=queued.find(q=>q.id===id&&q.unknown);if(!photo)return;
   screen='identify';const image=URL.createObjectURL(photo.blob);
   host.innerHTML=`<section class="ronda-shell"><h2>Identificar foto pendente</h2><img class="ronda-photo" src="${image}" alt="Foto aguardando identificação"><p>Informe o código impresso na etiqueta junto com o síndico ou o técnico.</p><p data-ronda-error class="ronda-error" role="status"></p>
    <form data-ronda-form>${field('Código da etiqueta','<input name="code" required maxlength="160" autocomplete="off">')}${submit('Vincular medidor')}</form>${button('cancel','Voltar')}</section>`;
   setTimeout(()=>URL.revokeObjectURL(image),60000);
   host.querySelector('form').onsubmit=async e=>{
    e.preventDefault();e.stopPropagation();
    const t=targetByCode(e.target.elements.code.value);
    const error=host.querySelector('[data-ronda-error]');
    if(!t){error.textContent='Código desconhecido ou medidor já fotografado.';return;}
    try{
     if(!confirm(place(t)+'Confirma que a foto é desse medidor?'))return;
     await queueSave({...photo,meter:t.meter_id,unknown:false});await loadQueue();paint();reconnect();
    }catch(err){error.textContent=err.message;}
   };
  }
 });
 paint();reconnect();
}

async function photoBlob(sb,path){
 const {data,error}=await sb.storage.from(bucket).download(path);
 if(error)throw Error('Foto indisponível ou com o prazo de consulta encerrado.');
 return data;
}
function showPhoto(host,blob,label){
 const image=URL.createObjectURL(blob);
 const dialog=document.createElement('dialog');
 dialog.className='ronda-dialog';
 dialog.innerHTML=`<form method="dialog"><button class="btn outline" aria-label="Fechar foto">Fechar</button></form><h2>${h(label)}</h2><a href="${image}" target="_blank" rel="noopener" aria-label="Abrir foto em tamanho original"><img src="${image}" alt="${h(label)}"></a>`;
 host.append(dialog);
 dialog.addEventListener('close',()=>{dialog.remove();setTimeout(()=>URL.revokeObjectURL(image),1000);},{once:true});
 dialog.showModal();
}

const isWater=kind=>kind==='water'||kind==='caretaker_water';
const readingText=(kind,value,divisor)=>isWater(kind)?leituraAgua(value,divisor):String(value??'—');
async function backup(sb,data,divisor){
 await loadSheets();
 const files=[], table=[['Competência','Lote','Medidor','Leitura anterior','Leitura aprovada','Captura (hora local e fuso)','Recebida em (Brasília)','Conferida em (Brasília)','Conta que conferiu','Arquivo','Situação','Água anterior (m³)','Água aprovada (m³)','Registrada por']];
 for(const t of sortTargets(data.targets)){
  const f=t.photo;
  const retained=f?.received_at&&!f.deleted_at&&(!data.round.published_at||Date.now()<Date.parse(data.round.published_at)+2592000000);
  const path=retained?`${t.lot_number?'Lote '+safeFile(t.lot_number):'Medidores comuns'}/${safeFile(t.label)}-${t.meter_id}.jpg`:'';
  if(path)files.push({name:path,bytes:new Uint8Array(await (await photoBlob(sb,f.path)).arrayBuffer())});
  table.push([data.period,t.lot_number||'',t.label,f?.previous_value??'',f?.approved_value??'',f?capturedTime(f):'',
   datestr(f?.received_at),datestr(f?.reviewed_at),f?.reviewer||f?.reviewed_by||'',path,t.absence_reason||(!f?.received_at?'Pendente':f.reviewed_at?'Conferida':'A conferir'),...([f?.previous_value,f?.approved_value].map(v=>isWater(t.kind)?metrosCubicos(v,divisor):null)),f?.captured_name||f?.captured_by||'']);
 }
 const book=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(table),'Leituras');
 files.push({name:'Leituras.xlsx',bytes:writePontalWorkbook(book,XLSX)});
 const zip=URL.createObjectURL(photoZip(files)),a=document.createElement('a');
 a.href=zip;a.download='Pontal_Ronda_'+data.period+'.zip';a.click();
 setTimeout(()=>URL.revokeObjectURL(zip),3000);
}

export async function mountResidentPhotos(host,sb,divisorAgua=()=>null){
 const photos=await rpc(sb,'my_photos');
 if(!host.isConnected)return;
 host.innerHTML=`<section class="card"><h2>Fotos das leituras publicadas</h2><p>As fotos ficam disponíveis por 30 dias após a publicação.</p><p class="ronda-error" data-ronda-error role="status"></p>
  ${photos.map((f,i)=>`<div class="balance-row"><div><strong>Lote ${h(f.lot_number)} · ${h(kinds[f.kind])}</strong><p>${h(f.period)} · ${h(capturedTime(f))}</p><p>Leitura anterior ${h(readingText(f.kind,f.previous,divisorAgua(f.period)))} · Leitura aprovada ${h(readingText(f.kind,f.current,divisorAgua(f.period)))}</p><small>Disponível até ${h(datestr(f.expires_at))} (Brasília)</small></div>${button('photo','Ver foto',i)}</div>`).join('')||'<p>Nenhuma foto publicada para seus lotes no prazo de consulta.</p>'}</section>`;
 mount(host,async(action,id)=>{if(action==='photo'&&photos[id])showPhoto(host,await photoBlob(sb,photos[id].path),photos[id].meter);});
}

export function rondaApplicationPreview(snapshot,period,divisor){
 const month=period.split('-').reverse().join('/');
 // O servidor agrupa leituras individuais por responsável e tipo e ignora grupos incompletos.
 const rows=[...snapshot.common,...snapshot.individual];
 const applicable=rows.filter(r=>r.complete!==false);
 const manual=rows.length-applicable.length;
 const changed=new Set(applicable.filter(r=>(r.old_previous!=null||r.old_current!=null)&&(r.old_previous!==r.previous||r.old_current!==r.current)));
 const count=applicable.length;
 const readings=count===1?'1 leitura':count+' leituras';
 const values=(kind,previous,current)=>[previous,current].map(v=>h(readingText(kind,v,divisor))).join(' → ');
 const html=`<p><strong>Competência ${h(month)} · ${readings} para aplicar ao rascunho</strong></p>
  ${manual?`<p class="note alert">Para conferência manual: ${manual}. Esses valores ficarão como estão no rascunho.</p>`:''}
  ${rows.length?`<div class="table-wrap report-scroll"><table><thead><tr><th>Destino</th><th>No fechamento</th><th>Da ronda</th></tr></thead><tbody>
  ${rows.map(r=>`<tr><td>${h(r.label||r.owner+' · '+kinds[r.kind])}${changed.has(r)?'<small><strong>Substituição</strong></small>':''}</td><td>${values(r.kind,r.old_previous,r.old_current)}</td><td>${r.complete===false?'Conferência manual':values(r.kind,r.previous,r.current)}</td></tr>`).join('')}</tbody></table></div>`:''}
  ${changed.size?`<p class="note alert">Leituras com valores diferentes já lançados: ${changed.size}.</p><label><input type="checkbox" required> Conferi as diferenças e autorizo a substituição dos valores indicados</label>`:''}
  <p>Ao confirmar, a ronda ficará encerrada para edição. Esta ação não emite faturas nem publica fotos. A publicação é uma etapa separada.</p>`;
 return {html,submitLabel:count?`Aplicar ${readings} em ${h(month)}`:`Encerrar ronda de ${h(month)} sem aplicar leituras`};
}

export async function mountRondaAdmin(host,{sb,period,onCollect,onApplied,divisorAgua=()=>null}){
 let feed,pane='review';
 const get=async()=>{
  const data=await rpc(sb,'feed',{p_period:period||null});
  if(data.targets.some(t=>t.photo)){
   const authors=await rpc(sb,'capture_authors',{p_period:data.period});
   for(const target of data.targets)if(target.photo)target.photo.captured_name=authors[target.photo.id];
  }
  return data;
 };
 const manage=(action,data)=>rpc(sb,'manage',{p_operation:action,p_data:{...data,period:feed.period||period}});
 const transfer=(action,expected=null)=>rpc(sb,'transfer',{p_period:feed.period,p_operation:action,p_expected:expected});
 const refresh=async()=>{feed=await get();render();};
 function render(){
  if(!host.isConnected)return;
  const r=feed.round, expiry=r?.published_at?new Date(Date.parse(r.published_at)+2592000000):null;
  const active=feed.targets.filter(t=>!t.absence_reason);
  const received=active.filter(t=>t.photo?.received_at).length, reviewed=active.filter(t=>t.photo?.reviewed_at).length;
  const lotConfig=feed.lots.map(lot=>{
   const meters=feed.meters.filter(m=>m.lot_id===lot.id&&m.status!=='retired');
   return `<li><strong>Lote ${h(lot.number)}</strong> · ${h(lot.owners?.map(o=>o.name).join(' / '))}
    <small>${['water','energy'].map(k=>h(kinds[k])+': '+(meters.some(m=>m.kind===k&&m.status==='active')?'cadastrado':meters.some(m=>m.kind===k&&m.status==='absent')?'sem medidor':'pendente')).join(' · ')}</small></li>`;
  }).join('');
  host.innerHTML=`<section class="card ronda-admin"><div class="sect"><div><h2>Ronda de leituras por foto</h2><p>${feed.period?'Competência '+h(feed.period):'Nenhuma competência selecionada.'}</p></div>${button('collect','📷 Fazer leituras')}</div>
   <nav class="actions" aria-label="Gestão da ronda">${[['review','Conferência'],['meters','Medidores'],['access','Responsáveis pela ronda']].map(([key,label])=>button('pane',label,key,key===pane?'primary':'outline')).join('')}</nav>
   <p class="ronda-error" data-ronda-error role="status"></p><div data-ronda-content>
   ${pane==='meters'?`<p>Na primeira ronda, confirme cada código no local com o síndico ou o técnico. Para lote vazio, registre se há hidrômetro e medidor de energia.</p>${button('meter','Cadastrar medidor / ausência','','primary')}
    <details><summary>Conferir cobertura por lote</summary><ul class="ronda-items">${lotConfig}</ul></details>
    <ul class="ronda-items">${feed.meters.map(m=>`<li><strong>${h(m.label)}</strong> · ${h(kinds[m.kind])} · ${h({active:'Ativo',absent:'Sem medidor',retired:'Aposentado'}[m.status])}
     <small>${m.code?'Código '+h(m.code):''}${m.serial_number?' · Série '+h(m.serial_number):''}</small>${button('meter','Editar',m.id,'sm outline')}${m.code&&m.status==='active'?button('label','Etiqueta QR',m.id,'sm outline'):''}</li>`).join('')||'<li>Nenhum medidor cadastrado.</li>'}</ul>`
   :pane==='access'?`<p>Atribua a ronda à conta individual da pessoa. O acesso pode ser temporário, permanente ou revogado a qualquer momento.</p>${button('delegate','Autorizar pessoa','','primary')}
    <ul class="ronda-items">${feed.delegations.map(d=>`<li><strong>${h(d.label)}</strong><small>${d.revoked_at?'Revogado em '+h(datestr(d.revoked_at)):d.ends_at?(Date.parse(d.ends_at)<=Date.now()?'Venceu em ':'Até ')+h(datestr(d.ends_at))+' (Brasília)':'Permanente'}</small>
    ${!d.revoked_at&&(!d.ends_at||Date.parse(d.ends_at)>Date.now())?button('revoke','Revogar acesso',d.id):''}</li>`).join('')||'<li>Nenhuma pessoa autorizada.</li>'}</ul>`
   :!r?`<p>Cadastre os medidores e seus códigos. Abra a ronda quando a competência estiver em preparação.</p>${button('open','Abrir ronda desta competência','','primary')}`
   :`<p><strong>${received} de ${active.length}</strong> fotos recebidas · <strong>${reviewed}</strong> conferidas</p>
    ${r.applied_at?`<p>Leituras aplicadas em ${h(datestr(r.applied_at))}.</p>`:button('preview','Conferir e aplicar ao fechamento','','primary')}
    ${r.applied_at&&!r.published_at?button('publish','Publicar fotos aos moradores','','primary'):''}
    ${expiry?`<p class="note ${expiry-Date.now()<604800000?'alert':''}">${expiry>Date.now()?'Fotos disponíveis até '+h(datestr(expiry))+' (Brasília). Baixe o backup antes do prazo.':'Prazo das fotos encerrado. O histórico numérico permanece disponível.'}</p>`:''}
    ${button('backup','Baixar backup do mês')}${button('refresh','Atualizar ronda')}
    <div class="table-wrap report-scroll"><table><thead><tr><th>Medidor</th><th>Foto e captura</th><th>Leituras</th><th>Conferência</th></tr></thead><tbody>
    ${sortTargets(feed.targets).map(t=>{
     const f=t.photo,retained=f?.received_at&&!f.deleted_at&&(!expiry||expiry>Date.now());
     return `<tr><td><strong>${h(t.label)}</strong><small>${h(t.lot_number?'Lote '+t.lot_number:kinds[t.kind])}</small></td>
      <td>${retained?button('photo','Ampliar foto',t.meter_id,'sm outline'):t.absence_reason?'Ausência justificada':f?.received_at?'Prazo encerrado':f?'Envio pendente':'Aguardando foto'}${f?`<small>Captura ${h(capturedTime(f))} · ${h(f.captured_name||f.captured_by)}</small>`:''}</td>
      <td>${f?.reviewed_at?`${h(readingText(t.kind,f.previous_value,divisorAgua(feed.period)))} → ${h(readingText(t.kind,f.approved_value,divisorAgua(feed.period)))}`:t.previous!=null?'Anterior '+h(readingText(t.kind,t.previous,divisorAgua(feed.period))):'—'}</td><td>
       ${f?.reviewed_at?`<small>Conferida em ${h(datestr(f.reviewed_at))}${f.reviewer?' · '+h(f.reviewer):''}</small>`:''}
       ${t.absence_reason?`<small>${h(t.absence_reason)}</small>`:''}
       ${r.applied_at?'':f?`${f.received_at?button('review','Conferir número',t.meter_id,'sm primary'):''} ${button('redo','Solicitar nova foto',t.meter_id,'sm outline')}`:t.absence_reason?button('restore','Voltar à ronda',t.meter_id,'sm outline'):button('exempt','Justificar ausência',t.meter_id,'sm outline')}</td></tr>`;
    }).join('')}</tbody></table></div>`}
   </div></section>`;
 }
 function form(title,fields,save,submitLabel='Salvar'){
  const box=host.querySelector('[data-ronda-content]');
  box.innerHTML=`<h3>${title}</h3><form data-ronda-form>${fields}<div class="actions">${submit(submitLabel)}${button('cancel','Cancelar')}</div></form>`;
  const form=box.querySelector('form');
  form.onsubmit=async e=>{
   e.preventDefault();e.stopPropagation();
   const btn=form.querySelector('[type=submit]');if(btn.disabled)return;
   btn.disabled=true;
   const err=host.querySelector('[data-ronda-error]');err.textContent='';
   try{await save(Object.fromEntries(new FormData(form)),form);await refresh();}
   catch(error){err.textContent=error.message;}
   finally{btn.disabled=false;}
  };
  return form;
 }
 mount(host,async(action,id)=>{
  const target=feed.targets.find(t=>t.meter_id===id);
  const meter=feed.meters.find(m=>m.id===id);
  if(action==='pane'){pane=id;render();}
  if(action==='cancel'){render();}
  if(action==='refresh'){await refresh();}
  if(action==='collect'){await onCollect();return;}
  if(action==='open'){if(confirm('Abrir a ronda usando o cadastro atual de medidores?')){await manage('open',{});await refresh();}}
  if(action==='delegate'){
   form('Autorizar responsável pela ronda',
    field('Nome de identificação','<input name="label" required maxlength="100">')+
    field('E-mail da conta confirmada','<input type="email" name="email" required>')+
    field('Último dia autorizado em Brasília. Deixe em branco para acesso permanente.','<input type="date" name="ends_at">'),
    values=>manage('delegate',{...values,ends_at:values.ends_at?new Date(Date.parse(values.ends_at+'T00:00:00-03:00')+86400000).toISOString():null}));
  }
  if(action==='revoke'&&confirm('Revogar esta autorização de coleta?')){await manage('revoke',{id});await refresh();}
  if(action==='meter'){
   const lotOptions=feed.lots.slice().sort((a,b)=>compareLots(a.number,b.number)).map(l=>`<option value="${h(l.id)}" ${l.id===meter?.lot_id?'selected':''}>Lote ${h(l.number)}</option>`).join('');
   const f=form(meter?'Editar cadastro do medidor':'Cadastrar medidor físico',
    field('Tipo de medidor',`<select name="kind" ${meter?'disabled':''}>${Object.entries(kinds).map(([v,l])=>`<option value="${v}" ${v===meter?.kind?'selected':''}>${h(l)}</option>`).join('')}</select>`)+
    field('Lote',`<select name="lot_id" ${meter?'disabled':''}><option value="">Medidor comum</option>${lotOptions}</select>`)+
    field('Responsável financeiro do lote','<select name="owner_id"></select>')+
    field('Identificação curta',`<input name="label" value="${h(meter?.label)}" maxlength="100" required placeholder="Ex.: Lote 23 · Hidrômetro">`)+
    field('Nome usado na fala',`<input name="spoken_name" value="${h(meter?.spoken_name)}" maxlength="100" placeholder="Ex.: do seu Leandro">`)+
    field('Número de série, se houver',`<input name="serial_number" value="${h(meter?.serial_number)}" maxlength="100">`)+
    field('Situação',`<select name="status">${Object.entries({active:'Ativo',absent:'Sem medidor',retired:'Aposentado'}).map(([v,l])=>`<option value="${v}" ${v===meter?.status?'selected':''}>${l}</option>`).join('')}</select>`)+
    field('Código de fábrica ou etiqueta própria',`<input name="code" maxlength="160" value="${h(meter?.code)}">`)+button('autocode','Gerar código para etiqueta'),
    values=>manage('meter',{...values,id:meter?.id,lot_id:meter?.lot_id??values.lot_id,kind:meter?.kind||values.kind}));
   const update=()=>{
    const kind=f.elements.kind.value,individual=['water','energy'].includes(kind),lot=f.elements.lot_id,owner=f.elements.owner_id;
    f.querySelectorAll('[name="lot_id"],[name="owner_id"]').forEach(el=>el.closest('.field').hidden=!individual);
    if(!individual)lot.value='';
    lot.required=individual;
    const owners=feed.lots.find(l=>l.id===lot.value)?.owners||[];
    const current=owner.value||meter?.owner_id;
    owner.innerHTML='<option value="">Selecione</option>'+owners.map(o=>`<option value="${h(o.id)}" ${current===o.id||owners.length===1?'selected':''}>${h(o.name)}</option>`).join('');
    owner.required=individual&&f.elements.status.value==='active';f.elements.code.required=f.elements.status.value==='active';
   };
   f.onchange=update;update();
  }
  if(action==='autocode'){
   const input=host.querySelector('[name="code"]');if(input)input.value='PONTAL-'+crypto.randomUUID().slice(0,18).toUpperCase();
  }
  if(action==='label'&&meter?.code){
   const dialog=document.createElement('dialog');dialog.className='ronda-dialog ronda-label';
   dialog.innerHTML=`<form method="dialog" class="no-print"><button class="btn outline">Fechar</button></form>${documentBrand}<h2>${h(meter.label)} · ${h(kinds[meter.kind])}</h2><canvas aria-label="Etiqueta QR"></canvas><p>${h(meter.code)}</p><button type="button" class="btn primary no-print">Imprimir etiqueta</button>`;
   host.append(dialog);
   await window.QRCode.toCanvas(dialog.querySelector('canvas'),meter.code,{width:215,errorCorrectionLevel:'M'});
   dialog.querySelector('[type="button"]').onclick=()=>{document.body.classList.add('printing-ronda-label');window.print();document.body.classList.remove('printing-ronda-label');};
   dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
  }
  if(action==='photo'&&target?.photo)showPhoto(host,await photoBlob(sb,target.photo.path),target.label);
  if(action==='review'&&target?.photo){
   const photo=target.photo;
   const img=URL.createObjectURL(await photoBlob(sb,photo.path));
   const review=form('Conferir '+h(target.label),`<p>Captura ${h(capturedTime(photo))}</p><a href="${img}" target="_blank" rel="noopener"><img class="ronda-photo" src="${img}" alt="Visor do medidor"></a>`+
    field('Leitura anterior',`<input name="previous" type="number" step="0.001" min="0" required value="${h(photo.previous_value??target.previous)}">`)+
    field('Leitura desta foto',`<input name="current" type="number" step="0.001" min="0" required value="${h(photo.approved_value)}">`)+
    field('Observação de conferência','<textarea name="note" maxlength="500"></textarea>'),
    values=>manage('review',{...values,id:photo.id}));
   if(isWater(target.kind)){
    for(const key of ['previous','current']){
     const input=review.elements[key],output=document.createElement('small');
     input.after(output);
     const update=()=>{output.textContent=volumeAgua(input.value,divisorAgua(feed.period));};
     input.addEventListener('input',update);update();
    }
   }
   setTimeout(()=>URL.revokeObjectURL(img),900000);
  }
  if(['redo','exempt'].includes(action)&&target){
   form(action==='redo'?'Pedir nova foto · '+h(target.label):'Justificar ausência · '+h(target.label),
    field('Motivo','<textarea name="note" required maxlength="500"></textarea>'),
    values=>manage(action,{...values,id:action==='redo'?target.photo.id:target.meter_id}));
  }
  if(action==='restore'&&target){await manage('restore',{id});await refresh();}
  if(action==='backup'){await backup(sb,feed,divisorAgua(feed.period));}
  if(action==='preview'){
   const source=feed;
   const snapshot=await transfer('preview');
   if(!host.isConnected||feed!==source||pane!=='review')return;
   const preview=rondaApplicationPreview(snapshot,source.period,divisorAgua(source.period));
   form('Aplicar leituras conferidas',preview.html,async()=>{
    if(feed!==source)throw Error('A ronda mudou. Confira a prévia novamente.');
    await transfer('apply',snapshot);await onApplied?.();
   },preview.submitLabel);
  }
  if(action==='publish'&&confirm('Publicar as fotos aprovadas de '+feed.period.split('-').reverse().join('/')+' para os moradores vinculados por 30 dias?')){await transfer('publish');await refresh();}
 });
 await refresh();
}

export async function showInvoicePhotos(button,sb,month,lots,kind){
 const previous=button.parentElement.querySelector('[data-bill-photos]');
 if(previous){previous.remove();return;}
 const allowedLots=new Set(lots.map(String));
 const photos=(await rpc(sb,'my_photos')).filter(p=>p.period===month&&p.kind===kind&&allowedLots.has(String(p.lot_number)));
 if(!button.isConnected)return;
 const host=document.createElement('div');host.dataset.billPhotos='';button.after(host);
 if(!photos.length){host.textContent='Nenhuma foto publicada disponível para esta leitura.';return;}
 async function display(photo){
  const blob=await photoBlob(sb,photo.path);
  if(host.isConnected)showPhoto(host,blob,photo.meter);
 }
 if(photos.length===1){try{await display(photos[0]);}finally{if(!host.querySelector('dialog'))host.remove();}return;}
 for(const photo of photos){
  const choice=document.createElement('button');choice.type='button';choice.className='btn outline';choice.textContent=photo.meter;
  choice.onclick=async()=>{choice.disabled=true;try{await display(photo);}catch{host.append(document.createTextNode('Foto indisponível.'));}finally{choice.disabled=false;}};
  host.append(choice);
 }
}
