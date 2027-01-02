import {canEnterSerial,firstMeterChoices,matchEnteredSerial,individualMeter,joinMeterIds,matchMeter,readPlate,validateNewSerial} from './ronda-serie.js';
import {themeMenu} from './temas.js';
import {writePontalWorkbook} from './marca-planilhas.js';
import {documentBrand} from './marca-documentos.js';
import {loadSheets} from './planilhas.js';
import {preferenciasDeToque,preferenciaDeLetras} from './botoes.js';
import {leituraAgua, metrosCubicos, volumeAgua} from './agua.js';
import {compareLots} from './ordenacao.js';
import {runCamera,speakRonda,offlineVoiceReady} from './ronda-camera.js';
import {routeGet,routeSave,routeForget,queueGet,queueSave,queueRemove,replaceDraft} from './ronda-local.js';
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
const lotTitle=number=>(String(number).includes('/')?'Lotes ':'Lote ')+number;
const fieldPlace=t=>t.lot_number?lotTitle(t.lot_number):t.kind.startsWith('caretaker_')?'Casa do caseiro':t.label;
const fieldType=t=>t.kind.endsWith('water')?'água':t.kind.endsWith('energy')?'energia':'visor';
// A bomba fica no caminho entre o lote 1 e o lote 2, mesmo sem uma das duas paradas.
function groupOrder(t){
 if(t.kind.startsWith('caretaker_'))return 0;
 if(t.kind==='pump')return 2;
 if(!t.lot_number)return 4;
 return /^0*1(?:$|[-/])/.test(t.lot_number)?1:3;
}
export const sortTargets=arr=>[...arr].sort((a,b)=>groupOrder(a)-groupOrder(b)||
 (a.lot_number&&b.lot_number?compareLots(a.lot_number.split('/')[0],b.lot_number.split('/')[0]):0)||
 Number(b.kind.endsWith('water'))-Number(a.kind.endsWith('water'))||a.label.localeCompare(b.label,'pt-BR'));
export function fieldPicker(todo,selected){
 const places=[...new Set(todo.map(fieldPlace))];
 const location=places.includes(selected)?selected:places[0];
 const items=todo.filter(t=>fieldPlace(t)===location);
 return `<div class="round-picker">${field('Onde você está?',`<select data-field-place>${places.map(p=>
  `<option ${p===location?'selected':''} value="${h(p)}">${h(p)}</option>`).join('')}</select>`)}
  ${items.map(t=>{
   const type=fieldType(t),suffix=items.filter(o=>o.kind===t.kind).length>1?' · '+h(t.label):'';
   return `<div class="round-choice">${button('shoot','📷 Fotografar '+type+suffix,t.meter_id,'primary')}
    ${t.pending_slot?button('absent','Não há medidor de '+type,t.meter_id,'light'):''}</div>`;
  }).join('')}
  <small>Confira o local e a foto antes de salvar. Use “Não há medidor” só se tiver certeza.</small>
  <details><summary>Outras formas de identificar</summary>${button('camera','Usar etiqueta QR')}${button('unidentified','Fotografar visor e série')}</details></div>`;
}
const safeFile=value=>String(value).replace(/[^\p{L}\p{N}_. -]/gu,'_').replace(/^\.+/,'').slice(0,110)||'medidor';

export function missingSpeech(targets){
 const stops=[],lots=new Map();
 for(const item of sortTargets(targets)){
  if(!item.lot_number){stops.push({label:item.label});continue;}
  if(!lots.has(item.lot_number)){
   const stop={number:item.lot_number,name:item.spoken_name,kinds:new Set(),count:0};
   lots.set(item.lot_number,stop);stops.push(stop);
  }
  const lot=lots.get(item.lot_number);lot.kinds.add(item.kind);lot.count++;
 }
 return stops.map(({number,name,kinds:types,count,label:common})=>{
  if(!number)return 'Falta '+common+'.';
  const label=lotTitle(number)+(name?', '+name:'')+'. ';
  if(count>types.size)return label+'Faltam '+count+' fotos de medidores.';
  return label+(types.size===2?'Faltam água e energia.':types.has('water')?'Falta o hidrômetro.':'Falta o relógio de energia.');
 }).join(' ');
}

async function rpc(sb,name,args={}){
 const {data,error}=await sb.rpc('pontal_ronda_'+name,args);
 if(error)throw Error(error.message);
 return data;
}
export async function rondaAccess(sb){
 const {data,error,status}=await sb.rpc('pontal_ronda_access');
 if(error){
  if(['42883','PGRST202'].includes(error.code))return null;
  throw Object.assign(Error(error.message),{networkFailure:status===0});
 }
 return data;
}
export async function offlineRoute(user){
 if(!user||!globalThis.indexedDB)return null;
 const route=await routeGet(user);
 if(!route||route.user!==user||!route.period||!Array.isArray(route.targets)||(route.expires&&!(Date.parse(route.expires)>Date.now())))return null;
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

// A conta e a lista são privadas no IndexedDB. O controlador apenas comprova
// a presença da interface pública completa, sem receber a conta nem as fotos.
async function cachedInterface(version){
 const worker=navigator.serviceWorker?.controller;
 if(!worker||!globalThis.MessageChannel)return false;
 const {port1,port2}=new MessageChannel();
 let timer;
 try{
  return await new Promise(resolve=>{
   timer=setTimeout(()=>resolve(false),3500);
   port1.onmessage=({data})=>resolve(data?.ready===true&&data.version==='pontal-serra-app-v'+version.replaceAll('.',''));
   worker.postMessage({type:'RONDA_READY'},[port2]);
  });
 }finally{clearTimeout(timer);port1.close();}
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

function roundPeriod(period){
 const match=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
 if(!match)return h(period);
 const month=new Intl.DateTimeFormat('pt-BR',{month:'long',timeZone:'UTC'}).format(Date.UTC(+match[1],+match[2]-1,1));
 return month[0].toUpperCase()+month.slice(1)+' de '+match[1];
}

export function collectorHome({route,ready,todo=[],selected='',queued=[],unknown=queued.filter(q=>q.unknown),error='',onBack=false,onLogout=false,voiceReady=true,online=navigator.onLine,retry=false,demo=false}){
 const series=queued.filter(q=>q.learnOnly),absences=queued.filter(q=>q.absent);
 const next=todo[0], waiting=queued.length-unknown.length-series.length;
 const received=route?.targets.filter(t=>t.photo?.received_at).length||0;
 const count=route?.field?todo.length+(todo.length===1?' ponto a conferir':' pontos a conferir'):todo.length===1?'Falta 1 medidor':'Faltam '+todo.length+' medidores';
 const status=unknown.length?'Confira as fotos pendentes':next?count:waiting?'Envio pendente':series.length?'Série pendente':received?'Ronda enviada':'Nenhum medidor pendente';
 const hint=absences.length?'As confirmações sem medidor ficam no aparelho até o envio. Revise antes de reconectar.':waiting
  ?(!online?'Suas fotos estão salvas. O envio será tentado quando a internet voltar.':error?'Tente enviar de novo. Não precisa repetir a foto.':'Aguarde a confirmação do envio. Não precisa repetir a foto.')
  :!online&&next?'Pode fotografar sem internet. As fotos ficam salvas neste aparelho.':'';
 const voice=online||voiceReady;
 const prepare=online||retry||demo?button('prepare',ready?'Atualizar ronda':'Preparar ronda','',ready?'outline':'primary'):'';
 return `<section class="ronda-shell round-home"><header class="round-heading">
   <h1>Fazer leituras</h1>
   <p>${route?roundPeriod(route.period):'Pontal da Serra'}</p>
   <span class="round-network${online?'':' offline'}" role="status">${online?'Com internet':'Sem internet'}</span></header>
   ${ready&&!demo?'<p class="round-ready" data-offline-state role="status">Conferindo a preparação deste celular…</p>':''}
   <p class="ronda-error note alert" data-ronda-error role="status">${h(error)}</p>
   ${ready?`<section class="round-task">
    <h2 aria-live="polite">${status}</h2>
    ${unknown.length?`<p>${unknown.length===1?'Uma foto precisa de confirmação.':'Há '+unknown.length+' fotos para confirmar.'} Confira o medidor antes de fotografá-lo de novo.</p>
     ${unknown.map((q,i)=>button('identify',unknown.length===1?'Identificar foto':'Identificar foto '+(i+1),q.id,i?'outline':'primary')).join('')}` : ''}
    ${next&&route.field?fieldPicker(todo,selected):next?`<div class="round-next"><span>${unknown.length?'Próximo a conferir':'Próximo medidor'}</span>
      <strong>${h(next.label)}</strong>${next.spoken_name?`<span>${h(next.spoken_name)}</span>`:''}</div>
     ${individualMeter(next)&&typeof next.serial_number==='string'
      ?button('unidentified','Fotografar visor e série','',unknown.length?'outline':'primary')+button('camera','Usar etiqueta QR','','light')
      :button('camera','Fotografar com etiqueta','',unknown.length?'outline':'primary')+button('unidentified','Fotografar sem etiqueta','','light')}`:''}
    ${!next&&!unknown.length&&!waiting&&!series.length&&received?'<p>A administração recebeu as fotos desta ronda.</p>':''}
   </section>
   <section class="round-status" aria-label="Situação das fotos">
    <dl><div><dt>No celular</dt><dd>${queued.length-series.length-absences.length}</dd></div><div><dt>Recebidas pela administração</dt><dd>${received}</dd></div></dl>
    ${absences.length?`<p>Sem medidor · aguardando envio</p>${absences.map(q=>button('undo-absence','Desfazer · '+h(q.label),q.id,'light')).join('')}`:''}
    ${series.length?`<p role="status">Foto recebida. Falta salvar ${series.length===1?'a série':'as séries'} de ${series.map(q=>h(route.targets.find(t=>t.meter_id===q.meter)?.label||'medidor')).join(', ')}. Não repita a foto.</p>
      ${online&&!waiting?button('sync','Tentar salvar a série'):''}${button('skipseries','Continuar sem salvar a série')}`:''}
    ${hint?`<p>${hint}</p>`:''}
    ${waiting&&online&&!demo?button('sync',error?'Tentar enviar de novo':absences.length?'Enviar pendências':'Enviar fotos','',!next&&!unknown.length?'primary':'outline'):''}
   </section>
   ${todo.length?`<details class="round-list"><summary>Ver medidores pendentes (${todo.length})</summary>
     <ul class="ronda-items">${todo.map(t=>`<li>${icon(t.kind)} <strong>${h(t.label)}</strong> ${h(t.spoken_name)}</li>`).join('')}</ul></details>`:''}
   <div class="round-actions">${voice?button('pending',todo.length?'Ouvir pendências':'Ouvir resumo'):''}${prepare}</div>
   ${!voice?'<p>Para ouvir a ronda sem internet, instale uma voz em português no celular.</p>':''}`
   :`<section class="round-task"><h2>${route?'Autorização vencida':online?'Nenhuma ronda aberta':'Ronda indisponível'}</h2>
     <p>${route?'Peça ao síndico para renovar seu acesso.':online?'Quando o síndico abrir a ronda, toque em Preparar ronda.':'Conecte-se à internet para preparar a ronda neste celular.'}</p>${prepare}</section>`}
   <details class="round-settings"><summary>Letras, som e tema</summary>${preferenciaDeLetras()}${preferenciasDeToque()}${themeMenu()}</details>
   <div class="round-actions">${onBack?button('back','Voltar ao aplicativo'):''}${onLogout?button('logout','Sair da conta'):''}</div></section>`;
}
export async function mountCollector(host,{sb,user,access,offline,onBack,onLogout,expectedPeriod=null,demo=false,appVersion='',account=null}){
 let noSignal=!!offline&&!!account;
 let reader='',selected='',rerun=false,offlineState='checking',checking=false,checkNumber=0;
 const checkOffline=async()=>{
  if(demo||!route||!host.isConnected||checking)return;
  checking=true;
  const run=++checkNumber;
  try{
   const saved=await currentOfflineRoute();
   const own=saved?.user===user&&saved?.period===route.period&&(!account||account()===user);
   const valid=own&&!!appVersion&&await cachedInterface(appVersion);
   if(run===checkNumber)offlineState=valid?'ready':'unavailable';
  }catch{offlineState='unavailable';}
  finally{checking=false;showOffline();}
 };
 function showOffline(){
  const note=host.querySelector('[data-offline-state]');
  if(!note)return;
  note.dataset.offlineState=offlineState;
  note.textContent=offlineState==='ready'?'✓ Ronda pronta sem internet':
   offlineState==='checking'?'Preparando a ronda neste celular…':
   'Ainda não é seguro fechar o aplicativo. Com internet, toque em Atualizar ronda e aguarde a confirmação.';
 }
 function verifyLater(){
  if(!host.isConnected){stopNetwork();return;}
  offlineState='checking';showOffline();void checkOffline();
 }

 let route=offline||await offlineRoute(user), queued=[], current, cameraStop, syncing=false, screen='main';
 const byPlace=!!(access?.manager||access?.caretaker||offline?.field);
 if(!offline&&route?.field&&!byPlace)route=null;
 const fieldFeed=()=>rpc(sb,'field_feed');
 const loadIds=async(period,targets)=>{
  let ids=[];
  try{ids=await rpc(sb,'meter_ids',{p_period:period});}catch{ /* Uma foto identificada pelo local pode aguardar a série. */ }
  return joinMeterIds(targets,[...ids,...targets.filter(t=>t.pending_slot).map(t=>({meter_id:t.meter_id,serial_number:''}))]);
 };
 const learn=async q=>{
  const result=await rpc(sb,'learn_meter',{p_period:q.period,p_meter:q.meter,p_photo:q.id,p_serial:q.learnSeries});
  if(result?.meter_id!==q.meter||result.serial_number!==q.learnSeries)throw Error('Série não confirmada.');
  await queueRemove(q.id);
 };
 const sync=async()=>{
  if(syncing||!navigator.onLine||demo||!route)return;
  syncing=true;
  let failure='';
  try{
   const {data,error}=await sb.auth.getUser();
   if(error&&(error.name==='AuthRetryableFetchError'||/failed to fetch|networkerror|load failed|network request failed/i.test(error.message||''))){
    noSignal=true;
    throw Error('Sem resposta da rede. Continue a ronda e atualize quando voltar o sinal.');
   }
   if(error||data?.user?.id!==user)throw Error('Entre com a mesma conta que preparou a ronda para enviar as fotos.');
   noSignal=false;
   const waiting=await queueGet(user,route.period);
   for(const q of waiting){
    if(!host.isConnected||!navigator.onLine||account&&account()!==user)break;
    if(q.absent){
     try{
      const result=await rpc(sb,'field_record',{p_period:q.period,p_meter:q.meter,p_id:null,p_captured:null,p_offset:null,p_absent:true});
      if(!result?.absent)throw Error('Ausência não confirmada. Atualize a ronda.');
      route.targets=route.targets.filter(t=>t.meter_id!==q.meter);
      await routeSave(route);await queueRemove(q.id);
     }catch(error){failure=q.label+' · '+error.message;}
     continue;
    }
    if(q.unknown)continue;
    if(q.learnOnly){
     try{await learn(q);}catch{failure='A série ainda não foi confirmada. Confira o cadastro com a administração.';}
     continue;
    }
    try{
     const params={p_id:q.id,p_period:q.period,p_meter:q.meter,p_captured:q.captured,p_offset:q.offset};
     let entry=q.pendingSlot?await rpc(sb,'field_record',{...params,p_absent:false}):await rpc(sb,'receive',{...params,p_confirm:false});
     if(!entry.received){
      const {error}=await sb.storage.from(bucket).upload(entry.path,q.blob,{contentType:'image/jpeg',upsert:false});
      try{entry=await rpc(sb,'receive',{...params,p_confirm:true});}catch(confirmError){throw error||confirmError;}
     }
     if(entry.received){
      const item=route.targets.find(t=>t.meter_id===q.meter);
      if(item){item.photo={received_at:true};item.pending_slot=false;await routeSave(route);}
      if(q.learnSeries&&!entry.other){
       // Não há mais foto para enviar. Mesmo se a rede cair, repetir apenas a gravação da série.
       const pending={id:q.id,user:q.user,period:q.period,meter:q.meter,learnSeries:q.learnSeries,learnOnly:true};
       await queueSave(pending);
       try{await learn(pending);}catch{failure='A série ainda não foi confirmada. Confira o cadastro com a administração.';}
      }else{
       if(entry.other)failure='Outra foto desse medidor já foi recebida. A anterior foi mantida e a série não foi alterada.';
       await queueRemove(q.id);
      }
     }
    }catch(error){failure=error.message;}
   }
   await loadQueue();
   if(account&&account()!==user)return;
   const feed=route.field?await fieldFeed():await rpc(sb,'feed',{p_period:route.period});
   if(route.field?feed.period===route.period:feed.round){
    route.targets=await loadIds(route.period,feed.targets);await routeSave(route);
   }else if(route.field){
    failure='Esta ronda já não está aberta. Atualize a ronda antes de continuar.';
    if(localStorage.getItem(offlineAccountKey)===user)clearOfflineAccount();
    route=null;offlineState='unavailable';
   }
   await loadQueue();
   if(host.isConnected&&screen==='main'){
    if(route&&waiting.some(q=>!q.unknown)&&!queued.length&&!remaining().length)speakRonda('Ronda enviada.');
    paint(failure);
   }
  }finally{syncing=false;if(rerun){rerun=false;reconnect();}}
 };
 const loadQueue=async()=>{queued=route?await queueGet(user,route.period):[];};
 const collected=item=>!!item.photo?.received_at||queued.some(row=>row.meter===item.meter_id);
 const remaining=()=>sortTargets(route?.targets||[]).filter(item=>!item.absence_reason&&!collected(item));
 const report=()=>{
  const pending=remaining();
  const progress=queued.some(q=>q.absent)?'Há confirmações sem medidor aguardando envio.':queued.some(q=>q.unknown)?'Há fotos aguardando identificação.':queued.some(q=>q.learnOnly)?'Foto recebida. Falta salvar a série.':queued.length?'Há fotos no celular aguardando envio.':'';
  if(pending.length)return [progress,missingSpeech(pending)].filter(Boolean).join(' ');
  return progress||(route?.targets.some(t=>t.photo?.received_at)?'Ronda enviada.':'Nenhum medidor pendente.');
 };
 const reload=async()=>{
  if(demo){
   route={user,period:'2026-10',targets:[
    {meter_id:'a',lot_number:'4',kind:'water',label:'Lote 4 · Água',spoken_name:'do Fábio',code:'EXEMPLO-4-AGUA'},
    {meter_id:'b',lot_number:'4',kind:'energy',label:'Lote 4 · Energia',spoken_name:'do Fábio',code:'EXEMPLO-4-ENERGIA'},
    {meter_id:'c',kind:'general',label:'Relógio geral',code:'EXEMPLO-GERAL'}],expires:null};
  }else{
   const feed=byPlace?await fieldFeed():await rpc(sb,'collection_feed');
   if(expectedPeriod&&feed.period!==expectedPeriod)throw Error('A ronda aberta não corresponde ao mês escolhido. Confira a competência.');
   // Se a competência mudou, não deixe uma falha de cadastro reter uma rota encerrada.
   if(route&&route.period!==feed.period){
    const previous=await queueGet(user,route.period);
    if(previous.length&&previous.every(q=>q.learnOnly)){
     if(!confirm('As fotos da ronda anterior já foram recebidas. Uma série ficou sem confirmação. Continuar sem essa série?'))return false;
     for(const q of previous)await queueRemove(q.id);
    }
   }
   if(!feed.period){
    if(!route||(await queueGet(user,route.period)).length===0){
     if(localStorage.getItem(offlineAccountKey)===user)clearOfflineAccount();
     if(route)await routeForget(user);
     route=null;queued=[];
    }
    return false;
   }
   if(route&&route.period!==feed.period&&(await queueGet(user,route.period)).length)
    throw Error('Esta conta ainda tem fotos locais de '+route.period+'. Envie ou peça a conferência administrativa antes de trocar de competência.');
   route={user,period:feed.period,field:byPlace,expires:byPlace?null:access?.expires_at??route?.expires??null,targets:await loadIds(feed.period,feed.targets)};
  }
  await routeSave(route);
  if(!demo&&(!account||account()===user))localStorage.setItem(offlineAccountKey,user);
  await loadQueue();return true;
 };
 let firstError='';
 if(navigator.onLine&&!offline){
  try{await reload();}
  catch(error){
   if(!route||route.user!==user||route.field!==byPlace||!(/failed to fetch|networkerror|load failed|network request failed/i.test(error.message)))throw error;
   noSignal=true;firstError='Sem resposta da rede. Usando a lista salva neste celular.';
  }
 }
 if(expectedPeriod&&route?.period!==expectedPeriod)throw Error('Prepare a ronda deste mês com internet.');
 if(route)await loadQueue();

 function paint(error=''){
  if(!host.isConnected)return;
  screen='main';
  const todo=remaining(), unknown=queued.filter(q=>q.unknown);
  const ready=route&&(!route.expires||Date.parse(route.expires)>Date.now());
  const panels=['.round-list','.round-settings'].filter(selector=>host.querySelector(selector)?.open);
  if(route?.field&&todo.length&&!todo.some(t=>fieldPlace(t)===selected)){
   const places=[...new Set(sortTargets(route.targets).map(fieldPlace))];
   const next=todo.find(t=>places.indexOf(fieldPlace(t))>places.indexOf(selected))||todo[0];
   selected=fieldPlace(next);
  }
  host.innerHTML=collectorHome({route,ready,todo,queued,unknown,error,selected,online:navigator.onLine&&!noSignal,retry:navigator.onLine&&noSignal,onBack:onBack&&(!offline||navigator.onLine&&!noSignal),onLogout,voiceReady:offlineVoiceReady(),demo});
  const picker=host.querySelector('[data-field-place]');
  if(picker)picker.onchange=()=>{selected=picker.value;paint();};
  for(const selector of panels){const panel=host.querySelector(selector);if(panel)panel.open=true;}
  showReader();showOffline();
 }
 function showReader(){
  const status=host.querySelector('.round-status');
  if(!status||demo||screen!=='main'||!remaining().some(individualMeter))return;
  const info=status.querySelector('[data-plate]')||document.createElement('p');
  info.dataset.plate='';info.setAttribute('role','status');
  const fallback=route.field?'Confira o local na lista. A foto pode ser salva sem a série.':canEnterSerial(remaining(),[],null)?'Use a etiqueta ou digite a série já cadastrada após a foto.':'Use a etiqueta ou atualize a ronda com internet.';
  info.textContent=reader==='ready'?'Leitor de séries preparado para uso sem internet.':
   reader==='failed'?'Leitor automático indisponível. '+fallback:route.field?'Preparando o leitor opcional de séries.':'Preparando o leitor de séries. Aguarde antes de sair da área com sinal.';
  if(!info.parentNode)status.append(info);
 }
 async function prepareReader(){
  if(demo||reader==='loading'||reader==='ready'||!remaining().some(individualMeter))return;
  reader='loading';showReader();
  try{reader=await (await import('./ronda-reconhecer.js')).prepararLeitor()?'ready':'failed';}catch{reader='failed';}
  if(host.isConnected)showReader();
 }
 const reconnect=()=>{if(syncing){rerun=true;return;}if(host.isConnected)sync().catch(error=>{if(screen==='main')paint(error.message);});};
 // Atualize o aviso de conexão sem interromper a câmera ou o formulário de identificação.
 const networkChanged=()=>{
  if(!host.isConnected)return;
  if(screen==='main')paint(host.querySelector('[data-ronda-error]')?.textContent);
  if(navigator.onLine){void prepareReader();reconnect();}
  verifyLater();
 };
 const stopNetwork=()=>{
  navigator.serviceWorker?.removeEventListener('controllerchange',verifyLater);
  window.removeEventListener('online',networkChanged);
  window.removeEventListener('offline',networkChanged);
 };
 navigator.serviceWorker?.addEventListener('controllerchange',verifyLater);
 window.addEventListener('online',networkChanged);
 window.addEventListener('offline',networkChanged);
 document.addEventListener('visibilitychange',function visibility(){
  if(!host.isConnected){document.removeEventListener('visibilitychange',visibility);stopNetwork();return;}
  if(!document.hidden){verifyLater();reconnect();}
 });
 const targetByCode=code=>remaining().find(t=>t.code===String(code).trim());
 const place=t=>t.lot_number?lotTitle(t.lot_number)+(t.spoken_name?', '+t.spoken_name:'')+'. ':t.label+'. ';
 const checkAccount=()=>{
  if(!demo&&account&&account()!==user)throw Error('Entre na mesma conta que preparou a ronda.');
 };
 const checkAccess=()=>{
  checkAccount();
  if(!route||route.user!==user||route.expires&&!(Date.parse(route.expires)>Date.now()))throw Error('A sua autorização para a ronda expirou.');
 };
 const withPending=()=>route.targets.map(t=>{
  const pendingSerial=queued.find(q=>q.meter===t.meter_id)?.learnSeries;
  return pendingSerial?{...t,pendingSerial}:t;
 });
 function reviewPhoto(row){
  checkAccess();
  screen='identify';
  host.innerHTML=`<section class="ronda-shell round-identify">
    <h2>Conferir medidor</h2>
    <img class="ronda-photo" alt="Foto do medidor a identificar">
    ${row.warning?'<p data-photo-advice>Se os números estão legíveis, pode usar esta foto.</p>':''}
    <div data-match role="status">Procurando a série na foto…</div>
    <p data-ronda-error class="ronda-error" role="alert"></p>
    ${button('retake','Tirar outra foto',row.id)}
    <div class="round-actions">${button('cancel','Identificar depois')}${button('discardphoto','Descartar esta foto',row.id)}</div>
  </section>`;
  const panel=host.querySelector('[data-match]'),img=host.querySelector('img'),notice=host.querySelector('[data-ronda-error]');
  const url=URL.createObjectURL(row.blob);
  img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;
  const alive=()=>host.isConnected&&host.contains(panel)&&screen==='identify';
  const fail=error=>{if(alive())notice.textContent=error.message;};
  let busy=false;
  async function saveConfirmed(target,learnSeries){
   await replaceDraft({...row,meter:target.meter_id,unknown:false,learnSeries,pendingSlot:!!target.pending_slot},row);
   await loadQueue();
   speakRonda('Foto salva no aparelho. Aguardando envio.');
   paint();reconnect();
  }
  function manualPreview(detected,correction){
   const choices=firstMeterChoices(withPending(),remaining(),detected);
   const byCode=`<form data-ronda-form data-by-code>${field('Código da etiqueta','<input name="code" required maxlength="160" autocomplete="off">')}${submit('Conferir etiqueta')}</form>`;
   const bySerial=canEnterSerial(remaining(),detected,row.tagId)?`<form data-ronda-form data-by-serial>
    <p>Digite a série completa da placa, sem usar os números do consumo.</p>
    ${field('Série já cadastrada','<input name="registered" required maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false">')}
    ${submit('Conferir série')}<span data-serial-error class="ronda-error" role="alert"></span></form>`:'';
   const firstMeter=choices.length?`<form data-ronda-form data-first-meter>
    <strong>Primeira foto sem etiqueta</strong>
    ${field('Lote e medidor',`<select name="meter" required><option value="">Escolha o lote e o tipo</option>${choices.map(c=>`<option value="${h(c.target.meter_id)}">${h(c.label)}</option>`).join('')}</select>`)}
    <p>Confira a série fixa na placa. Não use os números do consumo.</p>
    ${field('Número de série',`<input name="serial" required maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${h(choices[0].suggestion)}">`)}
    ${submit('Conferir lote e série')}</form>`:'';
   panel.innerHTML=bySerial||firstMeter?`
    ${bySerial&&firstMeter?`<details class="round-tag-entry" data-registered><summary>Digitar série já cadastrada</summary>${bySerial}</details>`:bySerial}
    ${firstMeter}
    <details class="round-tag-entry"><summary>Tenho o código da etiqueta</summary>${byCode}</details>`
    :`<p>Não consegui confirmar o medidor. Confira o código da etiqueta com o síndico ou o técnico.</p>${byCode}`;
   const registered=panel.querySelector('[data-by-serial]');
   if(registered){
    const input=registered.elements.registered;
    input.oninput=()=>{registered.querySelector('[data-serial-error]').textContent='';};
    if(correction){
     const details=registered.closest('details');
     if(details)details.open=true;
     input.value=correction;input.select();input.focus();
    }
    registered.onsubmit=e=>{
     e.preventDefault();e.stopPropagation();
     if(busy||!alive())return;
     try{checkAccess();preview(detected,row.tagId,input.value);}
     catch(error){fail(error);}
    };
   }
   panel.querySelector('[data-by-code]').onsubmit=e=>{
    e.preventDefault();e.stopPropagation();
    const target=targetByCode(e.target.elements.code.value);
    if(!target){notice.textContent='Código desconhecido ou medidor já fotografado.';return;}
    preview(detected,target.meter_id);
   };
   const form=panel.querySelector('[data-first-meter]');
   if(!form)return;
   form.onsubmit=async e=>{
    e.preventDefault();e.stopPropagation();
    if(busy||!alive())return;
    busy=true;
    const controls=host.querySelectorAll('button');
    controls.forEach(b=>b.disabled=true);
    try{
     checkAccess();
     const id=form.elements.meter.value;
     const choice=choices.find(c=>c.target.meter_id===id);
     const current=firstMeterChoices(withPending(),remaining(),detected).find(c=>c.target.meter_id===id);
     if(!current||!choice||choice.label!==current.label||choice.target.code!==current.target.code)
      throw Error('O medidor não está disponível. Volte à ronda e confira a foto novamente.');
     const serial=validateNewSerial(form.elements.serial.value,current.target,withPending());
     if(current.suggestion&&serial!==current.suggestion)
      throw Error('A série digitada difere da foto. Confira a placa ou tire outra foto.');
     if(!confirm('Confirma a primeira identificação?\n\n'+current.label+'\nSérie '+serial+'\n\nNas próximas rondas, esta série identificará o medidor.'))return;
     await saveConfirmed(current.target,serial);
    }catch(error){fail(error);}
    finally{busy=false;controls.forEach(b=>b.disabled=false);}
   };
  }
  function preview(detected,tagId=row.tagId,entered=null){
   if(!alive())return;
   const resolve=()=>entered===null?matchMeter(withPending(),remaining(),detected,tagId)
    :matchEnteredSerial(withPending(),remaining(),detected,tagId,entered);
   const match=resolve();
   const t=match.target;
   notice.textContent='';
   panel.oninput=()=>{notice.textContent='';};
   if(match.blocked){
    if(entered!==null)panel.querySelector('[data-serial-error]').textContent=match.blocked;
    else panel.textContent=match.blocked;
    return;
   }
   if(!t){manualPreview(detected);return;}
   const title=t.lot_number?lotTitle(t.lot_number)+' · '+kinds[t.kind]:t.label;
   const commonLabel='Lote '+t.lot_number+' · '+(t.kind==='water'?'Água':'Energia');
   panel.innerHTML=`<strong>${h(title)}</strong>
    ${individualMeter(t)&&t.label!==title&&t.label!==commonLabel?`<p>${h(t.label)}</p>`:''}
    ${entered!==null?'<p>Confira se o lote, o tipo e a série digitada correspondem à foto.</p>':
      !tagId?'<p>Medidor reconhecido pela série. Confira o lote e o tipo antes de confirmar.</p>':''}
    ${t.serial_number?`<p>Série cadastrada · ${h(t.serial_number)}</p>`:''}
    <form data-ronda-form>
    ${match.offer?`<p>Confira a série fixa na placa para reconhecer este medidor nas próximas rondas. Não use os números do consumo.</p>
      ${field('Número de série',`<input name="serial" required maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${h(match.suggestion)}">`)}
      ${submit('Confirmar foto e série')}<button type="submit" class="btn outline" value="skip" formnovalidate>Usar só a etiqueta</button>`:submit('Confirmar medidor')}
    </form>${entered!==null?'<button type="button" class="btn outline" data-correct-serial>Corrigir série</button>':''}`;
   if(entered!==null){
    panel.querySelector('[data-correct-serial]').onclick=()=>{notice.textContent='';manualPreview(detected,entered);};
    panel.scrollIntoView({block:'nearest'});
   }
   panel.querySelector('form').onsubmit=async e=>{
    e.preventDefault();e.stopPropagation();
    if(busy||!alive())return;
    busy=true;
    const controls=host.querySelectorAll('button');
    controls.forEach(b=>b.disabled=true);
    try{
     checkAccess();
     const current=resolve();
     if(current.target?.meter_id!==t.meter_id||current.target?.kind!==t.kind||current.target?.lot_number!==t.lot_number||
       current.target?.code!==t.code||current.target?.serial_number!==t.serial_number)
      throw Error('O medidor mudou. Volte à ronda e confira a foto novamente.');
     const learnSeries=match.offer&&e.submitter?.value!=='skip'
      ?validateNewSerial(e.target.elements.serial.value,current.target,withPending()):'';
     await saveConfirmed(t,learnSeries);
    }catch(error){fail(error);}
    finally{busy=false;controls.forEach(b=>b.disabled=false);}
   };
  }
  // O local escolhido acompanha o JPEG no aparelho, inclusive após fechar a tela.
  // A leitura da placa nunca desloca a foto para um lote diferente.
  if(row.chosen){
   const t=remaining().find(item=>item.meter_id===row.chosen);
   if(!t){panel.textContent='Este ponto já foi atendido ou saiu da ronda. Confira antes de descartar a foto.';return;}
   const mayLearn=individualMeter(t)&&t.serial_number==='';
   panel.innerHTML=`<strong>${h(t.label)}</strong>
    ${t.serial_number?`<p>Série cadastrada · ${h(t.serial_number)}</p>`:''}
    <form data-ronda-form>
     ${mayLearn?field('Série da placa (opcional)','<input name="serial" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Pode deixar em branco">')+
       '<small>Use a série fixa da placa. O consumo será conferido pela foto.</small>':''}
     <p data-plate-check role="status"></p>
     ${submit(t.pending_slot?'Cadastrar medidor e salvar foto':'Salvar foto')}
    </form>`;
   const form=panel.querySelector('form'),save=form.querySelector('button'),status=form.querySelector('[data-plate-check]');
   let suggested='';
   if(individualMeter(t)){
    save.disabled=true;status.textContent='Conferindo a série na imagem…';
    readPlate(row.blob,route.targets).then(codes=>{
     if(!alive())return;
     const match=matchMeter(withPending(),remaining(),codes,t.meter_id);
     if(match.blocked){status.textContent=match.blocked;return;}
     suggested=match.suggestion||'';
     status.textContent=suggested?'Série sugerida: '+suggested+'. Confira na placa antes de preencher.':'Confira se o lote e o visor estão corretos.';
     save.disabled=false;
    }).catch(fail);
   }else status.textContent='Confira o local e os números do visor.';
   form.onsubmit=async e=>{
    e.preventDefault();e.stopPropagation();if(busy||save.disabled||!alive())return;
    busy=true;const controls=host.querySelectorAll('button');controls.forEach(b=>b.disabled=true);
    try{
     checkAccess();
     const fresh=remaining().find(item=>item.meter_id===row.chosen);
     if(!fresh||fresh.kind!==t.kind||fresh.lot_number!==t.lot_number||fresh.serial_number!==t.serial_number)
      throw Error('O medidor mudou. Confira o local novamente.');
     const raw=form.elements.serial?.value.trim(),serial=raw?validateNewSerial(raw,fresh,withPending()):'';
     if(serial&&suggested&&serial!==suggested)throw Error('Série diferente da foto. Confira a placa ou salve sem a série.');
     await saveConfirmed(fresh,serial);
    }catch(error){fail(error);}finally{busy=false;controls.forEach(b=>b.disabled=false);}
   };
   return;
  }
  if(row.tagId&&!individualMeter(route.targets.find(t=>t.meter_id===row.tagId))){preview([]);return;}
  readPlate(row.blob,route.targets).then(codes=>preview(codes)).catch(fail);
 }
 mount(host,async(action,id,el)=>{
  if(action==='prepare'){if(syncing)throw Error('Aguarde a conferência das fotos e tente novamente.');checkAccount();await reload();noSignal=false;paint();verifyLater();void prepareReader();reconnect();return;}
  if(action==='skipseries'){
   if(syncing||!confirm('Continuar usando a etiqueta para essas fotos? As fotos recebidas serão mantidas.'))return;
   for(const q of queued.filter(q=>q.learnOnly))await queueRemove(q.id);
   await loadQueue();paint();return;
  }
  if(action==='sync'){await sync();return;}
  if(action==='pending'){
   const status=host.querySelector('[data-ronda-error]');
   speakRonda(report(),message=>{if(message&&status)status.textContent=message;});return;
  }
  if(action==='back'||action==='logout'){if(queued.length&&!confirm(queued.some(q=>!q.learnOnly)?'Ainda há fotos neste aparelho. Deseja sair da ronda?':'Ainda há uma série sem confirmação. Deseja sair da ronda?'))return;cameraStop?.();stopNetwork();await (action==='back'?onBack:onLogout)?.();return;}
  if(action==='undo-absence'){
   checkAccess();
   if(syncing)throw Error('Espere a confirmação de envio e atualize a ronda.');
   if(!queued.some(q=>q.id===id&&q.absent))return;
   await queueRemove(id);await loadQueue();paint();return;
  }
  if(action==='absent'){
   checkAccess();
   const target=remaining().find(t=>t.meter_id===id&&t.pending_slot);
   if(!route.field||!target)throw Error('Confira o local novamente.');
   if(queued.some(q=>q.unknown&&q.chosen===id))throw Error('Há uma foto deste local aguardando confirmação.');
   if(!confirm(fieldPlace(target)+' · Confirma que não há medidor de '+fieldType(target)+'? Se não teve acesso, cancele e deixe pendente.'))return;
   screen='saving';
   try{
    await queueSave({id:crypto.randomUUID(),user,period:route.period,meter:id,absent:true,label:target.label});
    await loadQueue();paint();reconnect();
   }catch(error){paint(error.message);}
   return;
  }
  const retry=action==='retake'&&queued.find(q=>q.id===id&&q.unknown&&q.user===user&&q.period===route.period);
  if(action==='retake'){
   if(!retry)throw Error('Confira a lista de fotos pendentes.');
   action=retry.chosen?'shoot':retry.tagId?'camera':'unidentified';id=retry.chosen;
  }
  if(action==='camera'||action==='unidentified'||action==='shoot'){
   checkAccess();
   const chosen=action==='shoot'&&route.field?remaining().find(t=>t.meter_id===id):null;
   if(action==='shoot'&&!chosen)throw Error('Confira a lista de medidores pendentes.');
   const waiting=chosen&&queued.find(q=>q.unknown&&q.chosen===id);
   if(waiting&&waiting.id!==retry?.id){reviewPhoto(waiting);return;}
   screen='camera';
   host.innerHTML='<section class="ronda-shell"><button type="button" class="btn light" data-ronda="cancel">Voltar à ronda</button>'+(chosen?'<h2>'+h(chosen.label)+'</h2>':'')+'<p class="ronda-error" data-ronda-error role="status"></p><div class="ronda-camera-host"></div></section>';
   try{cameraStop=await runCamera(host.querySelector('.ronda-camera-host'),{
    findMeter:code=>{const t=targetByCode(code);return !retry?.tagId||t?.meter_id===retry.tagId?t:null;},
    label:t=>place(t)+kinds[t.kind]+'. '+(individualMeter(t)?'Fotografe o visor e a série da placa.':'Fotografe o visor.'),
    instruction:chosen?chosen.label+'. Enquadre os números e toque em Fotografar visor.':null,
    unidentified:action==='unidentified'||!!chosen,
    async capture(t,blob,date,warning){
     checkAccess();
     const inspect=!!warning||!t||individualMeter(t);
     const row={id:retry?.id||crypto.randomUUID(),user,period:route.period,warning:!!warning,chosen:chosen?.meter_id,meter:inspect?null:t.meter_id,unknown:inspect,
      tagId:inspect?t?.meter_id:null,captured:date.toISOString(),offset:-date.getTimezoneOffset(),blob};
     // Preservar a foto antes da identificação, inclusive se o aplicativo for fechado.
     if(retry)await replaceDraft(row,retry);else await queueSave(row);
     await loadQueue();
     if(screen!=='camera'||!host.isConnected)return;
     if(inspect){reviewPhoto(row);speakRonda('Foto tirada. Confira o medidor e os números.');return;}
     const phrase='Foto salva no aparelho. Aguardando envio.';
     if(remaining().length)speakRonda(phrase);else speakRonda(phrase+' '+report());
     paint();reconnect();
    },cancel:()=>paint()
   });}catch(error){paint('Câmera indisponível. Confira a permissão do navegador. '+error.message);}
   return;
  }
  if(action==='cancel'){cameraStop?.();paint();return;}
  if(action==='identify'||action==='discardphoto'){
   const photo=queued.find(q=>q.id===id&&q.unknown);if(!photo)return;
   if(action==='identify'){reviewPhoto(photo);return;}
   if(confirm('Descartar esta foto ainda não enviada? Você precisará fotografar o medidor de novo.')){
    await queueRemove(photo.id);await loadQueue();paint();
   }
  }
 });
 paint(firstError);void checkOffline();void prepareReader();reconnect();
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
 a.href=zip;a.download=roundArchiveName(data);a.click();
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

// Um lote vazio também pode ter medidor. A existência exige decisão da administração.
export function collectionLots(lots){
 const groups=new Map();
 for(const lot of [...lots].sort((a,b)=>compareLots(a.number,b.number))){
  const owner=lot.owners?.length===1&&lot.owners[0].id;
  const key=owner?'owner-'+owner:'lot-'+lot.id;
  const group=groups.get(key);
  if(group){group.ids.push(lot.id);group.number+='/'+lot.number;}
  else groups.set(key,{...lot,ids:[lot.id]});
 }
 return [...groups.values()];
}
export function meterSetup(feed){
 const positions=[];
 for(const lot of collectionLots(feed.lots)){
  for(const kind of ['water','energy'])positions.push({kind,lot,label:lotTitle(lot.number)+' · '+kinds[kind]});
 }
 for(const kind of ['general','pump','caretaker_water','caretaker_energy'])positions.push({kind,label:kinds[kind]});
 const missing=positions.filter(p=>!feed.meters.some(m=>m.kind===p.kind&&(p.lot?p.lot.ids.includes(m.lot_id):!m.lot_id)&&
  (m.status==='active'||(p.kind!=='general'&&m.status==='absent'))));
 return {total:positions.length,missing};
}

export function roundArchiveName(data){
 const published=data.round?.published_at;
 const stage=published?'publicada_'+new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(published)):'antes_da_publicacao';
 return 'Pontal_Ronda_'+data.period+'_'+stage+'.zip';
}
export function roundPhotoState(t){
 if(t.absence_reason)return 'excused';
 if(!t.photo?.received_at)return 'missing';
 return !t.photo.reviewed_at?'unchecked':'checked';
}
export function roundAudience(targets){
 const visible=targets.filter(t=>t.photo?.reviewed_at&&t.photo.received_at&&!t.photo.deleted_at&&!t.photo.retired_at&&!t.absence_reason);
 const lotPhotos=visible.filter(t=>t.lot_number!=null&&String(t.lot_number).trim()&&individualMeter(t));
 const rows=sortTargets(lotPhotos).map(t=>`<li>Lote ${h(t.lot_number)} · ${h(kinds[t.kind])} · Só contas vinculadas a este lote e administração</li>`);
 const common=visible.filter(t=>!lotPhotos.includes(t));
 return `<p>Fotos de ${lotPhotos.length} medidor(es) de lote. Cada morador verá apenas as fotos aprovadas dos lotes a que tem acesso, por 30 dias. A permissão de coletar fotos, por si só, não dá acesso às fotos publicadas.</p>
  ${rows.length?'<ul>'+rows.join('')+'</ul>':'<p>Nenhuma foto individual será exibida.</p>'}
  ${common.length?'<p>Somente administração · '+common.map(t=>h(t.label||kinds[t.kind])).join(', ')+'</p>':''}
  <p>As fotos sem conferência e as ausências justificadas não são publicadas.</p>`;
}
export async function mountRondaAdmin(host,{sb,period,onCollect,onApplied,divisorAgua=()=>null}){
 let feed,pane='review',photoFilter='all';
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
  const {total,missing}=meterSetup(feed);
  const visibleTargets=feed.targets.filter(t=>photoFilter==='all'||roundPhotoState(t)===photoFilter);
  const filters=[['all','Todos'],['missing','Sem foto'],['unchecked','A conferir']].map(([key,label])=>{
   const count=feed.targets.filter(t=>key==='all'||roundPhotoState(t)===key).length;
   return button('filter',label+' ('+count+')',key,key===photoFilter?'primary':'outline');
  }).join('');
  const pendingLots=missing.filter(p=>p.lot);
  const commonMissing=missing.filter(p=>!p.lot);
  const nextSetup=commonMissing[0]||missing[0];
  const start=!r&&feed.period&&!commonMissing.length?`<section class="note">
   <p>Escolha o local e salve a foto. O cadastro de cada novo medidor é feito durante a coleta.</p>
   ${button('field-open','📷 Iniciar ronda por lote','','primary')}</section>`:'';
  const setup=!r&&missing.length?`<section class="meter-setup"><h3>Cadastro manual de medidores</h3>
   <p>${total-missing.length} de ${total} posições conferidas. Indique onde há medidor, inclusive nos lotes vazios. A série pode ser confirmada na primeira foto.</p>
   <p>Próximo cadastro · <strong>${h(nextSetup.label)}</strong></p>
   ${button('setup',missing.length===total?'Começar cadastro':'Continuar cadastro','','primary')}</section>`:'';
  const lotConfig=collectionLots(feed.lots).map(lot=>{
   const meters=feed.meters.filter(m=>lot.ids.includes(m.lot_id)&&m.status!=='retired');
   return `<li><strong>${h(lotTitle(lot.number))}</strong> · ${h(lot.owners?.map(o=>o.name).join(' / '))}
    <small>${['water','energy'].map(k=>h(kinds[k])+': '+(meters.some(m=>m.kind===k&&m.status==='active')?'cadastrado':meters.some(m=>m.kind===k&&m.status==='absent')?'sem medidor':'pendente')).join(' · ')}</small></li>`;
  }).join('');
  host.innerHTML=`<section class="card ronda-admin"><div class="sect"><div><h2>Ronda de leituras por foto</h2><p>${feed.period?'Competência '+h(roundPeriod(feed.period)):'Nenhuma competência selecionada.'}</p></div>${r&&!r.applied_at?button('collect','📷 Fazer leituras','','primary'):''}</div>
   <nav class="actions" aria-label="Gestão da ronda">${[['review','Conferência'],['meters','Medidores'],['access','Responsáveis pela ronda']].map(([key,label])=>button('pane',label,key,key===pane?'primary':'outline')).join('')}</nav>
   <p class="ronda-error" data-ronda-error role="status"></p><div data-ronda-content>
   ${pane==='meters'?`${setup}${button('meter','Cadastrar medidor / ausência','',setup?'outline':'primary')}
    <details><summary>Conferir cobertura por lote</summary><ul class="ronda-items">${lotConfig}</ul></details>
    <ul class="ronda-items">${feed.meters.map(m=>`<li><strong>${h(m.label)}</strong> · ${h(kinds[m.kind])} · ${h({active:'Ativo',absent:'Sem medidor',retired:'Aposentado'}[m.status])}
     <small>${m.code?'Código '+h(m.code):''}${m.serial_number?' · Série '+h(m.serial_number):''}</small>${button('meter','Editar',m.id,'sm outline')}${m.code&&m.status==='active'?button('label','Etiqueta QR',m.id,'sm outline'):''}</li>`).join('')||'<li>Nenhum medidor cadastrado.</li>'}</ul>`
   :pane==='access'?`<p>Atribua a ronda à conta individual da pessoa. O acesso pode ser temporário, permanente ou revogado a qualquer momento.</p>${button('delegate','Autorizar pessoa','','primary')}
    <ul class="ronda-items">${feed.delegations.map(d=>`<li><strong>${h(d.label)}</strong><small>${d.revoked_at?'Revogado em '+h(datestr(d.revoked_at)):d.ends_at?(Date.parse(d.ends_at)<=Date.now()?'Venceu em ':'Até ')+h(datestr(d.ends_at))+' (Brasília)':'Permanente'}</small>
    ${!d.revoked_at&&(!d.ends_at||Date.parse(d.ends_at)>Date.now())?button('revoke','Revogar acesso',d.id):''}</li>`).join('')||'<li>Nenhuma pessoa autorizada.</li>'}</ul>`
   :!r?start||setup||'<p>Selecione o mês em rascunho para iniciar a ronda.</p>'
   :`<p><strong>${received} de ${active.length}</strong> fotos recebidas · <strong>${reviewed}</strong> conferidas</p>
    ${r.applied_at?`<p>Leituras aplicadas em ${h(datestr(r.applied_at))}.</p>`:pendingLots.length?
      `<p class="note">Ainda há ${pendingLots.length} ponto(s) para cadastrar ou confirmar sem medidor. Toque em Fazer leituras.</p>`:
      button('preview','Conferir e aplicar ao fechamento','','primary')}
    ${r.applied_at&&!r.published_at?button('publish','Publicar fotos aos moradores','','primary'):''}
    ${expiry?`<p class="note ${expiry-Date.now()<604800000?'alert':''}">${expiry>Date.now()?'Fotos disponíveis até '+h(datestr(expiry))+' (Brasília). Baixe o backup antes do prazo.':'Prazo das fotos encerrado. O histórico numérico permanece disponível.'}</p>`:''}
    ${button('backup','Baixar backup do mês')}${button('refresh','Atualizar ronda')}
    <div class="actions" aria-label="Filtrar fotos">${filters}</div>
    ${visibleTargets.length?'':'<p role="status">Nenhum medidor neste filtro. Use Todos para voltar.</p>'}
    <div class="table-wrap report-scroll"><table><thead><tr><th>Medidor</th><th>Foto e captura</th><th>Leituras</th><th>Conferência</th></tr></thead><tbody>
    ${sortTargets(visibleTargets).map(t=>{
     const f=t.photo,retained=f?.received_at&&!f.deleted_at&&(!expiry||expiry>Date.now());
     return `<tr><td><strong>${h(t.label)}</strong><small>${h(t.lot_number?lotTitle(t.lot_number):kinds[t.kind])}</small></td>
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
  if(action==='filter'&&['all','missing','unchecked'].includes(id)){
   photoFilter=id;render();host.querySelector('[data-ronda="filter"][data-id="'+id+'"]')?.focus();return;
  }
  if(action==='pane'){pane=id;render();}
  if(action==='cancel'){render();}
  if(action==='refresh'){await refresh();}
  if(action==='collect'){await onCollect();return;}
  if(action==='field-open'&&!feed.round&&feed.period){
   if(!confirm('Iniciar a ronda de '+roundPeriod(feed.period)+' para os aparelhos autorizados?'))return;
   await rpc(sb,'field_open',{p_period:feed.period});
   await onCollect();return;
  }
  if(action==='delegate'){
   form('Autorizar responsável pela ronda',
    field('Nome de identificação','<input name="label" required maxlength="100">')+
    field('E-mail da conta confirmada','<input type="email" name="email" required>')+
    field('Último dia autorizado em Brasília. Deixe em branco para acesso permanente.','<input type="date" name="ends_at">'),
    values=>manage('delegate',{...values,ends_at:values.ends_at?new Date(Date.parse(values.ends_at+'T00:00:00-03:00')+86400000).toISOString():null}));
  }
  if(action==='revoke'&&confirm('Revogar esta autorização de coleta?')){await manage('revoke',{id});await refresh();}
  if(action==='setup'){
   const {missing}=meterSetup(feed),next=missing.find(p=>!p.lot)||missing[0];
   if(!next||feed.round)return;
   const owners=next.lot?.owners||[],id=crypto.randomUUID();
   const code='PONTAL-'+id.slice(0,18).toUpperCase();
   const choices=field('Há medidor neste local?',`<select name="status" required><option value="">Selecione</option>
    <option value="active">Sim, fotografar na ronda</option>${next.kind==='general'?'':'<option value="absent">Não há medidor</option>'}</select>`);
   const owner=next.lot?field('Responsável financeiro do lote',`<select name="owner_id"><option value="">Selecione</option>
    ${owners.map(o=>`<option value="${h(o.id)}" ${owners.length===1?'selected':''}>${h(o.name)}</option>`).join('')}</select>`):'';
   const f=form(h(next.label),choices+owner+`<p>O sistema gera o código da etiqueta. ${next.lot?'O caseiro também poderá confirmar o lote pela foto e registrar a série.':'Use a etiqueta QR para identificar este medidor comum.'}</p>`,
    async values=>{
     if(!['active','absent'].includes(values.status)||next.kind==='general'&&values.status!=='active')throw Error('Confirme se há medidor.');
     const active=values.status==='active';
     if(active&&next.lot&&!owners.some(o=>o.id===values.owner_id))throw Error('Confira o responsável financeiro do lote.');
     const fresh=await get();
     if(fresh.round||!meterSetup(fresh).missing.some(p=>p.kind===next.kind&&p.lot?.id===next.lot?.id)){
      feed=fresh;render();return;
     }
     await manage('meter',{id,kind:next.kind,lot_id:next.lot?.id||null,label:next.label,status:values.status,owner_id:active&&next.lot?values.owner_id:null,code:active?code:''});
    },'Salvar cadastro');
   f.onchange=()=>{
    const owner=f.elements.owner_id;
    if(owner){owner.required=f.elements.status.value==='active';owner.closest('label').hidden=!owner.required;}
   };
   f.onchange();f.elements.status.focus();return;
  }
  if(action==='meter'){
   const lotOptions=collectionLots(feed.lots).map(l=>{
    const selected=l.ids.includes(meter?.lot_id);
    return `<option value="${h(selected?meter.lot_id:l.id)}" ${selected?'selected':''}>${h(lotTitle(l.number))}</option>`;
   }).join('');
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
  if(action==='publish'&&feed.round?.applied_at&&!feed.round.published_at){
   const month=feed.period;
   form('Conferir fotos · '+h(month.split('-').reverse().join('/')),roundAudience(feed.targets),async()=>{
    if(feed.period!==month||feed.round.published_at)throw Error('A ronda mudou. Confira novamente.');
    await transfer('publish');
   },'Publicar fotos por 30 dias');
  }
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
