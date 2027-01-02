import {acceptFix,chart,coordinates,lengthLabel,metres,segments} from './trilha-mapa.js';
import {listTrips,loadPoints,saveTrip,deleteTrip} from './trilha-local.js';

const clock=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const date=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const fresh=p=>p&&Date.now()-p[0]<30000;
const shared=t=>['live','late'].includes(t?.mode);
const elapsed=total=>Math.floor(total/3600000)+'h '+String(Math.floor(total/60000)%60).padStart(2,'0')+'min';
const explainer='Trilha aproximada, sem profundidade ou obstáculos. Não substitui carta náutica nem os meios oficiais de socorro.';
const writeWarning='Não foi possível salvar no aparelho. Confira o espaço livre. Evite fechar o Pontal.';
const offlineWarning='Sem conexão. Os contatos podem continuar vendo a última posição enviada.';
const panel=()=>document.getElementById('gps-panel');

export function createTrackController({rpc,returnPlan,reload,notify,h,account}){
 let user=null,trips=[],active=null,plan=null,ready=Promise.resolve(),generation=0,watchId=null,watchVersion=0;
 let running=false,locating=false,interrupted=true,fix=null,speed=null,gpsError='',diskError='',syncError='',viewError='';
 let wake=null,returning=false,uploading=false,fetching=false,remote=[],ownerMode=null,zoom=1,chosen=null;
 let frame=0,readVersion=0,movement=null;
 const valid=()=>!!user&&user===account();
 const btn=(action,label,attrs='',style='outline')=>`<button type="button" data-trilha="${action}" ${attrs} class="btn ${style}">${label}</button>`;
 const note=s=>s?`<p class="gps-note" role="status">${h(s)}</p>`:'';
 function paint(){
  const host=panel();
  const indicator=document.getElementById('gps-indicator');
  if(indicator){
   indicator.hidden=!valid()||!!host||(!running&&!active?.pending);
   indicator.textContent=active?.pending?'Volta pendente · Abrir plano':fresh(fix)?'GPS gravando · Abrir trilha':'Buscando GPS · Abrir trilha';
  }
  if(!host||!valid())return;
  // A vista recebe apenas a posição da própria conta. Nenhum campo novo
  // é anexado à trilha salva, sincronizada ou lida por outros moradores.
  document.querySelector('pontal-proa')?.view?.sync({
   watching:running||locating,running,fix,course:movement,error:gpsError,
   points:active?.points||[],turn:active?.turn||0
  });
  const focused=host.contains(document.activeElement)?document.activeElement:null;
  const open=[...host.querySelectorAll('details[open]')].map(d=>d.id);
  const html=renderCurrent()+renderContacts()+renderTrips();
  if(host.lastMarkup===html)return;
  host.lastMarkup=html;
  host.innerHTML=html;
  for(const d of host.querySelectorAll('details'))d.open=open.includes(d.id);
  if(focused?.dataset.trilha)[...host.querySelectorAll('[data-trilha]')].find(el=>el.dataset.trilha===focused.dataset.trilha&&el.dataset.id===focused.dataset.id&&el.dataset.index===focused.dataset.index)?.focus({preventScroll:true});
 }
 function schedule(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});
 }
 function persist(t){
  if(!t||!valid()||t.user!==user)return Promise.resolve();
  const epoch=generation;
  return saveTrip(t).catch(()=>{if(generation===epoch){diskError=writeWarning;schedule();}});
 }
 async function keepAwake(){
  if(!running||document.hidden||wake||!navigator.wakeLock)return;
  try{
   const lock=await navigator.wakeLock.request('screen');
   if(!running||document.hidden||wake){await lock.release();return;}
   wake=lock;
   lock.addEventListener('release',()=>{if(wake===lock)wake=null;});
  }catch{} // Sem Wake Lock, a orientação para manter a tela acesa continua visível.
 }
 function unwatch(){
  watchVersion++;
  if(watchId!==null)navigator.geolocation?.clearWatch(watchId);
  watchId=null;interrupted=true;fix=null;speed=null;movement=null;
  if(wake){wake.release().catch(()=>{});wake=null;}
 }
 function pause(){
  unwatch();running=locating=false;gpsError='';schedule();
 }
 function reset(){
  document.querySelector('pontal-proa')?.view?.reset();
  generation++;readVersion++;pause();
  user=null;active=plan=chosen=ownerMode=null;trips=[];remote=[];zoom=1;
  diskError=syncError=viewError='';uploading=returning=fetching=false;
  const host=panel();if(host){host.replaceChildren();host.lastMarkup='';}
  const indicator=document.getElementById('gps-indicator');if(indicator)indicator.hidden=true;
 }
 function watch(){
  unwatch();gpsError='';
  if(!valid()||document.hidden||(!running&&!locating))return;
  if(!navigator.geolocation){
   pause();gpsError='GPS indisponível neste navegador. Abra o Pontal em uma conexão segura.';return;
  }
  const version=watchVersion;
  const alive=()=>version===watchVersion&&valid()&&!document.hidden;
  const fail=err=>{
   if(!alive())return;
   interrupted=true;fix=null;speed=null;
   if(err.code===1){pause();gpsError='Localização negada. Autorize a localização do Pontal nos ajustes do aparelho e tente de novo.';}
   else gpsError='Sem sinal recente do GPS. Aguardando nova posição.';
   schedule();
  };
  try{
   watchId=navigator.geolocation.watchPosition(position=>{
    if(!alive())return;
    const t=running?active:null;
    const result=acceptFix(position,t?.points||[],interrupted);
    if(result.error){interrupted=true;gpsError=result.error;fix=null;speed=null;schedule();return;}
    if(!result.point&&!result.fix)return;
    gpsError='';fix=result.point||result.fix;
    movement={speed:position.coords.speed,heading:position.coords.heading};
    if(t&&result.point){
     t.points.push(result.point);t.metres+=result.delta;t.last=result.point[0];speed=result.speed;
     interrupted=false;void persist(t);
     if(shared(t)&&!t.sent&&!t.until)void upload();
    }
    schedule();
   },fail,{enableHighAccuracy:true,maximumAge:0,timeout:18000});
   void keepAwake();
  }catch{fail({code:1});}
  schedule();
 }
 async function init(){
  const uid=account();
  if(uid===user)return ready;
  reset();
  if(!uid)return;
  user=uid;
  const epoch=generation;
  ready=(async()=>{
   try{
    const rows=await listTrips(uid);
    if(epoch!==generation)return;
    trips=rows;
    const t=rows.find(row=>!row.finished);
    if(t){
     const points=await loadPoints(t);
     if(epoch!==generation)return;
     active={...t,points};trips[trips.indexOf(t)]=active;
     if(points.length!==t.count){diskError='Há trechos ausentes no histórico local.';active.incomplete=true;}
    }
   }catch{if(epoch===generation)diskError=writeWarning;}
   if(epoch===generation)schedule();
  })();
  return ready;
 }
 async function start(p,mode='private'){
  await init();
  if(!valid()||!p?.id||active)return;
  plan=p;
  active={user,id:p.id,source:crypto.randomUUID(),start:Date.now(),destination:p.destination,
   expected:p.expected_at,mode,points:[],pins:[],metres:0,count:0,sent:0,turn:0};
  trips.unshift(active);
  zoom=1;syncError='';running=true;locating=false;
  watch();void persist(active);
 }
 function archive(t){
  if(!t)return;
  pause();t.finished=Date.now();t.pending=false;t.revoke=false;t.mode='private';
  void persist(t);active=plan=chosen=ownerMode=null;zoom=1;syncError='';
 }
 async function reconcile(plans){
  await init();
  if(!valid())return;
  const current=plans.find(p=>p.mine&&!p.returned_at)||null;
  if(active&&active.id!==current?.id)archive(active);
  plan=current;
  if(active?.pending)void finish(active.id);
  else if(active?.revoke||shared(active))void upload();
  schedule();
 }
 async function finish(id){
  if(returning||!valid())return;
  const t=active?.id===id?active:null,epoch=generation;
  returning=true;
  if(t){
   pause();t.pending=true;syncError='';await persist(t);schedule();
  }
  try{
   if(!valid()||generation!==epoch)return;
   if(!navigator.onLine&&!user.startsWith('demo-'))throw Error('Sem conexão.');
   await returnPlan(id);
   if(generation!==epoch)return;
   if(t&&active===t)archive(t);
   plan=null;ownerMode=null;notify('Volta confirmada.');schedule();
   void reload().catch(()=>{});
  }catch(err){
   if(generation!==epoch)return;
   if(!t)throw err;
   notify('Volta pendente. Reconecte o Pontal para confirmar.');schedule();
  }finally{if(generation===epoch)returning=false;}
 }
 const send=(id,mode,source=null,offset=0,points=[])=>rpc('track_sync',{p_id:id,p_mode:mode,p_source:source,p_offset:offset,p_points:points});
 async function revoke(){
  if(!valid()||!plan)return;
  const t=active,id=plan.id,epoch=generation;
  if(t){t.revoke=true;t.mode='private';await persist(t);schedule();}
  if(generation!==epoch)return;
  try{
   if(!navigator.onLine)throw Error();
   await send(id,'off');
   if(epoch!==generation||plan?.id!==id)return;
   if(t){t.revoke=false;void persist(t);}
   ownerMode='off';syncError='';notify('Compartilhamento encerrado. A trilha local foi mantida.');
  }catch{
   if(epoch===generation)syncError='Não foi possível revogar ainda. A última posição pode continuar visível. Tente novamente com internet.';
  }
  schedule();
 }
 async function upload(){
  const t=active,epoch=generation;
  if(uploading||!t||!valid()||t.pending||!navigator.onLine||!plan||plan.id!==t.id)return;
  if(t.revoke){await revoke();return;}
  if(!shared(t)||t.incomplete||t.sent>=t.points.length||Date.now()>=Date.parse(t.expected)+86400000)return;
  uploading=true;
  try{
   while(active===t&&valid()&&shared(t)&&!t.pending&&t.sent<t.points.length&&navigator.onLine){
    // Conservar o final do lote até a confirmação, inclusive após uma resposta perdida.
    t.until=t.until||Math.min(t.sent+180,t.points.length);
    await persist(t);
    if(active!==t||!valid()||!shared(t)||t.pending)break;
    const count=await send(t.id,t.mode,t.source,t.sent,t.points.slice(t.sent,t.until));
    if(active!==t||!shared(t)||t.pending)break;
    if(count!==t.until)throw Error();
    t.sent=count;t.until=0;t.uploaded=Date.now();syncError='';void persist(t);
   }
  }catch{
   if(active===t&&shared(t)&&!t.pending)syncError='Envio não confirmado. A trilha segue no aparelho. O Pontal tentará de novo.';
  }finally{if(epoch===generation){uploading=false;schedule();}}
 }
 async function readShared(){
  if(!valid()||!panel()||document.hidden||fetching||user.startsWith('demo-'))return;
  const v=++readVersion;
  fetching=true;
  try{
   if(!navigator.onLine)throw Error();
   const data=await rpc('tracks',{p_after:Object.fromEntries(remote.map(r=>[r.id,r.points.length]))});
   if(v!==readVersion||!valid()||!panel()||document.hidden)return;
   const own=data.find(r=>r.mine&&r.id===plan?.id);
   ownerMode=own?.mode||null;
   if(ownerMode==='off'&&active&&active.id===own.id){
    active.mode='private';active.revoke=false;syncError='';void persist(active);
   }
   remote=data.filter(r=>!r.mine).map(r=>{
    const points=[...(remote.find(p=>p.id===r.id)?.points||[]),...r.chunks.flat()];
    if(points.length!==r.total)throw Error();
    return {...r,points};
   });
   viewError='';
  }catch{
   if(v===readVersion){remote=[];viewError='Não foi possível consultar os trajetos compartilhados.';}
  }finally{if(v===readVersion){fetching=false;schedule();}}
 }
 function clearShared(){remote=[];readVersion++;fetching=false;viewError='';}
 function network(){
  if(!valid())return;
  if(!navigator.onLine)clearShared();
  else{
   if(active?.pending)void finish(active.id);else void upload();
   void readShared();
  }
  schedule();
 }
 function suspend(){
  unwatch();clearShared();
  if(panel())paint();
 }
 function resume(){
  if(!valid()||document.hidden)return;
  if((running||locating)&&watchId===null)watch();
  network();
 }
 document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
 window.addEventListener('pagehide',suspend);
 window.addEventListener('pageshow',resume);
 window.addEventListener('offline',network);
 window.addEventListener('online',network);
 window.setInterval(()=>{if(valid()&&!document.hidden&&(panel()||active))network();},20000);
 window.setInterval(()=>{if(valid()&&!document.hidden&&(running||locating||remote.length))schedule();},5000);
 function renderCurrent(){
  const t=active,points=t?.points||[],last=points.at(-1),now=Date.now();
  const show=running||locating,here=show&&fresh(fix)?fix:null;
  const spot=chosen?.pin?.point,reference=chosen?.reference||[];
  const back=t?.turn>0;
  const sharedHere=shared(t)||['live','late'].includes(ownerMode);
  const expired=t&&Date.parse(t.expected)+86400000<=now;
  const mode=shared(t)?t.mode:ownerMode;
  const status=here?(running?'Gravando':'Localizando'):show?'Buscando GPS':t?.pending?'Volta pendente':t?'GPS pausado':'Consulta privada';
  const pinInfo=spot?`<p class="gps-location"><strong>${h(chosen.pin.name)}</strong> · ${coordinates(spot)}
   ${here?`<br>Distância em linha reta até o ponto · <b>${lengthLabel(metres(here,spot))}</b>. Não indica uma rota navegável.`:''}</p>`:'';
  const privacy=expired?'Prazo de compartilhamento encerrado.':t?.revoke?'Revogação pendente. A última posição pode continuar visível.':
   sharedHere?`${mode==='live'?'Trajeto para os contatos do plano':'Trajeto visível aos contatos somente em caso de atraso'}. ${t?.uploaded?'Último envio às '+clock.format(t.uploaded):t?'Aguardando o primeiro envio.':'Compartilhado em outro aparelho.'}`:
   'Somente eu · Salvo neste aparelho';
  const gap=points.length&&segments(points).length>1||reference.length&&segments(reference).length>1;
  const shareControls=(sharedHere||t?.revoke)&&!expired&&!t?.pending?
   btn('revoke',t?.revoke?'Tentar revogar agora':'Parar de compartilhar'):'';
  const controls=t?.pending?btn('retry','Confirmar volta agora','','primary'):t?[
   running?btn('mark','Marcar ponto de pesca',here?'':'disabled','primary'):'',
   btn(running?'pause':'resume',running?'Pausar GPS':'Retomar GPS','',running?'outline':'primary'),
   points.length>=2?btn('turn',back?'Encerrar modo de volta':'Voltar pela trilha','',back?'outline':'primary'):'',
   shareControls].join(''):'';
  const standby=!t&&plan?`<section class="card gps-card"><h3>Trajeto por GPS</h3>
   <p>${sharedHere?h(privacy):'Gravação opcional e privada. Mantenha o Pontal aberto e a tela acesa.'}</p>
   <div class="gps-actions">${sharedHere?shareControls:btn('start','Gravar só para mim')}</div>${note(syncError)}</section>`:'';
  if(!t&&!chosen)return standby+note(diskError);
  const map=chart({points,turn:t?.turn,reference,pin:spot,fix:here,zoom,stale:!here});
  const target=back&&here&&points.length?`<p>Saída a ${lengthLabel(metres(here,points[0]))} em linha reta. Confira as setas do caminho de ida em sentido inverso.</p>`:'';
  const header=back?'Voltar pela trilha':chosen?h(chosen.title):'Minha trilha';
  return standby+`<section id="gps-current" class="card gps-card">
   <div class="sect"><h3>${header}</h3><strong class="gps-state ${here?'gps-on':''}">${status}</strong></div>
   ${t?`<p class="gps-privacy">${h(privacy)}</p>`:''}
   ${t?.pending?note('Gravação encerrada. A volta ainda não foi confirmada no Pontal. Alertas e a última posição compartilhada podem continuar ativos. Reconecte-se com o app aberto.'):''}
   ${note(diskError)}${note(syncError)}${note(gpsError)}
   ${!navigator.onLine?note(sharedHere?offlineWarning:'Sem internet. Os dados locais continuam disponíveis.'):''}
   ${show&&!here&&last&&!gpsError?note('A posição abaixo é a última registrada. Aguarde uma nova leitura.'):''}
   <div class="gps-map">${map}
    <div class="gps-zoom">${btn('plus','+','aria-label="Aproximar"'+(zoom>=128?' disabled':''))}${btn('minus','−','aria-label="Afastar"'+(zoom<=1?' disabled':''))}${btn('fit','Tudo','aria-label="Ver trilha inteira"')}</div>
   </div>
   <p class="gps-key">${back?'<span>Setas · volta pela ida</span> <span>Pontilhado · retorno gravado</span>':chosen?'<span>Setas · trajeto salvo</span>':'<span>Linha contínua · trecho gravado</span>'}${chosen&&t?'<span>Linha contínua · passeio atual</span>':''}${spot?'<span>Marcador · pesca</span>':''}</p>
   ${gap?note('Há lacunas na gravação. Os trechos sem sinal ficaram separados.'):''}
   ${pinInfo}${target}
   ${t?`<div class="gps-stats">
    <div>Distância<b>${lengthLabel(t.metres)}</b></div>
    <div>Desde a saída<b>${elapsed(Math.max(0,(t.pending?t.last||t.start:now)-t.start))}</b></div>
    <div>Velocidade<b>${here&&speed!==null?Math.round(speed)+' km/h':'—'}</b></div>
   </div>`:''}
   ${here||last?`<p class="gps-location">${here?'Posição':'Último registro'} · ${clock.format((here||last)[0])} · ±${(here||last)[3]} m<br>${coordinates(here||last)}</p>`:''}
   <div class="gps-actions">${controls}${chosen?(!t?btn(locating?'stopLocating':'locate',locating?'Desligar GPS':'Ver minha posição','','primary'):'')+btn('close','Fechar consulta'):''}</div>
   ${show?'<p class="mini">Mantenha a tela acesa com o Pontal aberto. Bloquear a tela ou trocar de app pode interromper o GPS.</p>':''}
   <p class="mini muted">${explainer}</p></section>`;
 }
 function renderContacts(){
  return note(viewError)+remote.filter(r=>Date.parse(r.expires_at)>Date.now()).map(r=>{
   const p=r.points.at(-1);
   if(!p)return '';
   return `<section class="card gps-card"><div class="sect"><h3>${h(r.owner||'Morador')} · ${h(r.vessel)}</h3>
    <span class="pill ${fresh(p)?'green':'yellow'}">${fresh(p)?'Posição recente':'Posição antiga'}</span></div>
    <p>Compartilhado com você · Último registro em ${date.format(p[0])} · ±${p[3]} m</p>
    ${chart({points:r.points,stale:!fresh(p)})}
    <p class="gps-location">${coordinates(p)} · Envio em ${date.format(Date.parse(r.updated_at))}</p>
    <p class="mini">A posição pode ter mudado. ${explainer}</p></section>`;
  }).join('');
 }
 function renderTrips(){
  const pins=trips.flatMap(t=>t.pins.map((p,i)=>({t,p,i}))).sort((a,b)=>b.p.point[0]-a.p.point[0]);
  const saved=trips.filter(t=>t.finished);
  const id=t=>`data-id="${h(t.id)}"`;
  return `<section class="card gps-card gps-library">
   <h3>Meu caderno de pesca</h3>
   <p class="mini muted">Privado nesta conta e neste aparelho. Limpar os dados do Pontal pode apagar este histórico.</p>
   <details id="gps-spots"><summary>Meus pontos de pesca (${pins.length})</summary>
   ${pins.map(({t,p,i})=>`<article><strong>${h(p.name)}</strong><p>${date.format(p.point[0])} · ±${p.point[3]} m<br>${coordinates(p.point)}</p>
    <div class="gps-actions">${btn('spot','Ver ponto e caminho',id(t)+' data-index="'+i+'"','primary')}${btn('removePin','Excluir ponto',id(t)+' data-index="'+i+'"')}</div></article>`).join('')||'<p>Ao gravar, toque em “Marcar ponto de pesca” e dê um nome ao lugar.</p>'}
   </details>
   <details id="gps-trips"><summary>Meus trajetos (${saved.length})</summary>
   ${saved.map(t=>`<article><strong>${h(t.destination)}</strong><p>${date.format(t.start)} · ${lengthLabel(t.metres)} · ${t.pins.length} ponto(s) de pesca</p>
    <div class="gps-actions">${t.count?btn('trip','Ver trajeto',id(t),'primary'):''}${btn('removeTrip','Excluir trajeto',id(t))}</div></article>`).join('')||'<p>Depois de confirmar a volta, a trilha gravada fica aqui.</p>'}
   </details></section>`;
 }
 async function select(t,pin){
  const epoch=generation,points=t.points||await loadPoints(t);
  if(!valid()||generation!==epoch||!trips.includes(t))return;
  const reference=points.slice(0,pin?pin.index+1:points.length);
  chosen={id:t.id,reference,pin,title:pin?'Meu ponto de pesca':t.destination};
  zoom=1;if(active?.turn){active.turn=0;void persist(active);}
  paint();document.getElementById('gps-current')?.scrollIntoView({block:'start'});
 }
 async function action(el){
  if(!valid())return;
  const {trilha,id,index}=el.dataset,t=trips.find(x=>x.id===id),pin=t?.pins[Number(index)];
  switch(trilha){
   case 'start':await start(plan);break;
   case 'pause':case 'stopLocating':pause();break;
   case 'resume':if(active&&!active.pending){running=true;watch();}break;
   case 'locate':if(!active&&chosen){locating=true;watch();}break;
   case 'retry':if(active?.pending)await finish(active.id);break;
   case 'revoke':if(confirm('Encerrar o compartilhamento até o fim deste passeio? A sua cópia privada permanece no aparelho.'))await revoke();break;
   case 'turn':
    if(!active||active.pending)break;
    chosen=null;zoom=1;active.turn=active.turn?0:active.points.length;void persist(active);break;
   case 'mark':{
    if(!active||!running||!fresh(fix))return notify('Aguarde uma posição recente.');
    const point=fix,name=prompt('Nome do ponto privado de pesca','Ponto '+(active.pins.length+1))?.trim().slice(0,70);
    if(!name)return;
    active.pins.push({name,point,index:active.points.length-1});
    await persist(active);notify(diskError||'Ponto guardado em Meus pontos de pesca.');break;
   }
   case 'removePin':
    if(pin&&confirm('Excluir este ponto de pesca? O trajeto será mantido.')){
     t.pins.splice(Number(index),1);await persist(t);
     if(chosen?.pin===pin){chosen=null;if(locating)pause();}
    }break;
   case 'removeTrip':
    if(t?.finished&&confirm('Excluir deste aparelho o trajeto e seus '+t.pins.length+' ponto(s) de pesca?')){
     await deleteTrip(t);trips=trips.filter(r=>r!==t);
     if(chosen?.id===t.id){chosen=null;if(locating)pause();}
    }break;
   case 'trip':if(t)await select(t,null);return;
   case 'spot':if(pin)await select(t,pin);return;
   case 'close':chosen=null;zoom=1;if(locating)pause();break;
   case 'plus':zoom=Math.min(128,zoom*2);break;
   case 'minus':zoom=Math.max(1,zoom/2);break;
   case 'fit':zoom=1;break;
  }
  schedule();
 }
 document.addEventListener('click',e=>{
  const el=e.target.closest?.('#gps-panel [data-trilha]');
  if(!el||el.disabled)return;
  void action(el).catch(()=>notify('Não foi possível concluir. Confira o armazenamento e a conexão.'));
 });
 return {init,start,reset,reconcile,finish,readShared,
  get busy(){return running||locating;},
  render(){if(!panel()){clearShared();if(locating)pause();}schedule();},
  get activeId(){return active?.id;}};
}
