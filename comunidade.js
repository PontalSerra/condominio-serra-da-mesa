import {optimizeImage} from './otimizar-imagens.js';

const names={aniversarios:'Aniversariantes do mês',calendario:'Consultar calendário por data',agenda:'Agenda do Pontal',interrupcao:'Interrupções programadas',visita:'Visitas ao rancho',carona:'Caronas',encomenda:'Pequenas encomendas',ocorrencia:'Central de ocorrências',obra:'Obras e melhorias',achado:'Achados e perdidos'};
const groups={'Calendário':['calendario','agenda','interrupcao','visita'],'Viagens e encomendas':['carona','encomenda'],'Convivência':['aniversarios','achado'],'Administração e manutenção':['ocorrencia','obra']};
const states={aberto:'Aberto',andamento:'Em andamento',encerrado:'Encerrado'};
const official=['agenda','interrupcao','obra'];
const tracked=['obra','ocorrencia'];
const roles={pessoal:'Somente eu',meu_lote:'Pessoas do meu cadastro de lote',moradores:'Moradores do Pontal'};
const demoKey='pontal_comunidade_exemplo_042';
const readPhoto=file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Falha ao ler a foto.'));reader.readAsDataURL(file);});
function demoData(){try{return JSON.parse(localStorage.getItem(demoKey))||[];}catch{return [];}}
export function mountCommunity(host,{sb,admin,user,h,brl,fmtDate,today,events,conecta,initial,back}){
 let kind=null,date='',records=[],editing=null,page=0,more=false,generation=0;
 const options=(obj,value)=>Object.entries(obj).map(([key,label])=>`<option value="${h(key)}" ${key===value?'selected':''}>${h(label)}</option>`).join('');
 const command=(action,label,value='')=>`<button type="button" class="btn outline" data-community="${action}" value="${h(value)}">${h(label)}</button>`;
 const canEdit=r=>r.author_id===user||(admin&&[...official,'ocorrencia','achado'].includes(r.kind));
 const canCreate=()=>kind!=='calendario'&&(admin||!official.includes(kind));
 const status=message=>{const box=host.querySelector('[role="status"]');if(box)box.textContent=message;};
 function home(){
  ++generation;kind=null;
  host.innerHTML=`<h2>Comunidade</h2>${Object.entries(groups).map(([group,items])=>`<h3>${group}</h3><div class="actions">${items.map(k=>command('open',names[k],k)).join('')}</div>`).join('')}<p role="status"></p>`;
 }
 function list(){
  const oldEvents=['calendario','agenda'].includes(kind)?events.filter(x=>x.event_date&&(admin||x.published)&&(!date||x.event_date===date)):[];
  host.innerHTML=`<div class="sect"><h2>${names[kind]}</h2>${initial?'':command('home','Voltar à comunidade')}</div>
   <div class="actions">${canCreate()?command('new','Novo registro'):''}<label>Consultar por data <input data-community-date type="date" value="${h(date)}"></label>${date?command('clear','Todas as datas'):''}</div>
   ${kind==='achado'&&conecta?'<button class="btn outline" data-action="lost-conecta">Ver publicações no Conecta</button>':''}
   <p role="status"></p>${oldEvents.map(x=>`<article class="community-item"><h3>${h(x.title)}</h3><p>${h(fmtDate(x.event_date))}</p><p>${h(x.body)}</p></article>`).join('')}
   ${records.map(r=>`<article class="community-item"><h3>${h(r.title)}</h3>${kind==='calendario'?'<small>'+h(names[r.kind])+'</small>':''}<p>${h(fmtDate(r.starts_on))}${r.start_time?' '+h(r.start_time.slice(0,5)):''}${r.ends_on!==r.starts_on?' a '+h(fmtDate(r.ends_on)):''}${r.end_time?' até '+h(r.end_time.slice(0,5)):''} · ${states[r.state]}${r.category?' · '+h(r.category):''}</p>
    <p class="community-text">${h(r.details)}</p><small>${h(r.author_name)}${kind==='visita'?' · '+h(roles[r.audience]):''}${r.cost!=null?' · '+brl(r.cost):''}</small>
    <div class="actions">${kind!=='calendario'&&canEdit(r)?command('edit','Atualizar',r.id):''}${tracked.includes(kind)?command('history',kind==='obra'?'Histórico e fotos':'Acompanhar ocorrência',r.id):''}</div><div data-detail="${h(r.id)}"></div></article>`).join('')||(!oldEvents.length?'<p>Nenhum registro para esta consulta.</p>':'')}
   <div class="actions">${page?command('previous','Página anterior'):''}${more?command('next','Próxima página'):''}</div>`;
 }
 async function load(){
  const ticket=++generation;
  host.innerHTML=`<h2>${names[kind]}</h2>${initial?'':command('home','Voltar à comunidade')} <p role="status">Carregando…</p>`;
  if(kind==='aniversarios'){
   const result=sb?await sb.rpc('pontal_aniversariantes_mes'):{data:[]};
   if(ticket!==generation||!host.isConnected)return;
   if(result.error)throw Error('Não foi possível consultar os aniversariantes. Volte e tente novamente.');
   const month=number=>new Intl.DateTimeFormat('pt-BR',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2000,number-1,1)));
   const rows=result.data||[];
   host.innerHTML=`<div class="sect"><h2>Aniversariantes do mês</h2>${initial?'':command('home','Voltar à comunidade')}</div>${rows.length?`<ul>${rows.map(r=>`<li><strong>${h(r.dia)} de ${h(month(r.mes))}</strong> — ${h(r.nome)}</li>`).join('')}</ul>`:'<p>Nenhum aniversário cadastrado para este mês.</p>'}`;
   return;
  }
  let rows;
  if(sb){
   let query=sb.from('pontal_community_records').select('*');
   query=kind==='calendario'?query.in('kind',['agenda','interrupcao','visita']):query.eq('kind',kind);
   if(!admin&&kind==='ocorrencia')query=query.eq('author_id',user);
   if(date)query=query.lte('starts_on',date).gte('ends_on',date);
   const result=await query.order('starts_on',{ascending:false}).order('id').range(page*25,page*25+25);
   if(result.error)throw Error(result.error.message);rows=result.data;
  }else rows=demoData().filter(r=>(r.kind===kind||kind==='calendario'&&['agenda','interrupcao','visita'].includes(r.kind))&&(!date||r.starts_on<=date&&date<=r.ends_on)).sort((a,b)=>b.starts_on.localeCompare(a.starts_on)).slice(page*25,page*25+26);
  if(ticket!==generation||!host.isConnected)return;
  records=rows.slice(0,25);more=rows.length>25;list();
 }
 function form(r){
  editing=r;
  const select=(label,name,choices,value)=>`<label>${label}<select name="${name}">${options(choices,value)}</select></label>`;
  const cats=kind==='interrupcao'?['Água','Energia','Acesso','Outro serviço']:['carona','encomenda'].includes(kind)?['Ofereço','Preciso']:[];
  host.innerHTML=`<h2>${names[kind]}</h2><form data-community-form class="form-grid"><label>Título<input name="title" maxlength="120" required value="${h(r?.title||'')}"></label>
   ${cats.length?select(kind==='interrupcao'?'Serviço':'Tipo', 'category',Object.fromEntries(cats.map(c=>[c,c])),r?.category):''}
   <label>Início<input type="date" name="starts_on" required value="${h(r?.starts_on||date||today)}"></label><label>Até<input type="date" name="ends_on" required value="${h(r?.ends_on||date||today)}"></label>
   ${kind==='interrupcao'?`<label>Horário inicial<input name="start_time" type="time" required value="${h(r?.start_time?.slice(0,5)||'')}"></label><label>Horário final<input name="end_time" type="time" required value="${h(r?.end_time?.slice(0,5)||'')}"></label>`:''}
   <label>Descrição<textarea name="details" maxlength="1800" rows="3">${h(r?.details||'')}</textarea></label>
   ${kind==='visita'?select('Quem pode ver','audience',roles,r?.audience||'pessoal'):''}
   ${kind==='ocorrencia'?'<p>Você e a administração podem acompanhar esta ocorrência.</p>':''}
   ${r&&(kind!=='ocorrencia'||admin)?select('Situação','state',states,r.state):''}
   ${kind==='obra'?`<label>Custo (R$)<input name="cost" type="number" min="0" step=".01" value="${h(r?.cost??'')}"></label>${['antes','depois'].map(key=>`<label>Foto · ${key}<input name="${key}" type="file" accept="image/*"></label>`).join('')}`:''}
   <div class="actions"><button class="btn primary" type="submit">Salvar</button>${command('cancel','Cancelar')}</div></form><p role="status"></p>`;
 }
 async function detail(r){
  const target=host.querySelector('[data-detail="'+r.id+'"]');
  if(target.childElementCount){target.replaceChildren();return;}
  let history=r.history||[],images=r.images||[];
  if(sb){
   const requests=[sb.from('pontal_community_history').select('version,state,details,changed_at').eq('record_id',r.id).order('version',{ascending:false})];
   if(kind==='obra')requests.push(sb.from('pontal_community_images').select('phase,jpeg').eq('record_id',r.id));
   const [timeline,pics]=await Promise.all(requests);if(timeline.error||pics?.error)throw Error('Não foi possível consultar o histórico.');
   history=timeline.data;images=pics?.data||[];
  }
  target.innerHTML=`<h4>Histórico</h4>${history.map(e=>`<p>${h(fmtDate(e.changed_at.slice(0,10)))} · ${states[e.state]} · ${h(e.details)}</p>`).join('')}${images.map(i=>`<figure><img style="max-width:100%;height:auto" src="${h(i.jpeg)}" alt="Foto da obra · ${h(i.phase)}"><figcaption>${h(i.phase)}</figcaption></figure>`).join('')}`;
 }
 host.pontalBack=()=>{
  if(host.querySelector('[data-community-form]')){list();return true;}
  if(kind&&!initial){home();return true;}
  return false;
 };
 host.onclick=async event=>{
  const el=event.target.closest('[data-community]');if(!el)return;el.disabled=true;
  try{
   switch(el.dataset.community){
    case 'home':if(initial)await back();else home();break;
    case 'open':if(initial)return;kind=el.value;page=0;date=kind==='calendario'?today:'';await load();break;
    case 'new':form(null);break;
    case 'edit':form(records.find(r=>r.id===el.value));break;
    case 'history':await detail(records.find(r=>r.id===el.value));break;
    case 'cancel':list();break;
    case 'clear':date='';page=0;await load();break;
    case 'next':page++;await load();break;
    case 'previous':page--;await load();break;
   }
  }catch(e){status(e.message);}finally{el.disabled=false;}
 };
 host.onchange=async e=>{
  if(e.target.name==='starts_on'){const end=e.target.form.elements.ends_on;if(end.value<e.target.value)end.value=e.target.value;end.min=e.target.value;}
  if(e.target.matches('[data-community-date]')){date=e.target.value;page=0;try{await load();}catch(error){status(error.message);}}
 };
 host.onsubmit=async event=>{
  const f=event.target;if(!f.matches('[data-community-form]'))return;
  event.preventDefault();event.stopPropagation();if(f.dataset.saving)return;f.dataset.saving='true';
  const buttons=[...f.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
  try{
   const data={kind,state:editing?.state||'aberto'};
   for(const [key,value] of new FormData(f)){
    if(value instanceof File){if(value.size)data[key]=await readPhoto(await optimizeImage(value,{social:true}));}
    else data[key]=value;
   }
   if(kind==='interrupcao'&&data.ends_on===data.starts_on&&data.end_time<=data.start_time)throw Error('Informe um horário final posterior ao início.');
   if(data.ends_on<data.starts_on)throw Error('A data final precisa ser igual ou posterior ao início.');
   const id=editing?.id||(f.dataset.recordId||=crypto.randomUUID());
   if(sb){const result=await sb.rpc('pontal_community_save',{p_id:id,p_version:editing?.version||0,p_data:data});if(result.error)throw Error(result.error.message);}
   else{
    const rows=demoData(),row={...editing,...data,id,version:(editing?.version||0)+1,author_id:user,author_name:'Pessoa de exemplo',cost:data.cost||null};
    row.history=[{state:data.state,details:data.details,changed_at:new Date().toISOString()},...(editing?.history||[])];
    row.images=[...(editing?.images||[])];for(const phase of ['antes','depois'])if(data[phase]){row.images=row.images.filter(i=>i.phase!==phase).concat({phase,jpeg:data[phase]});delete row[phase];}
    localStorage.setItem(demoKey,JSON.stringify([row,...rows.filter(x=>x.id!==id)]));
   }
   await load();
  }catch(error){status(error.message);}finally{delete f.dataset.saving;buttons.forEach(b=>b.disabled=false);}
 };
 if(initial){
  kind=initial;date=kind==='calendario'?today:'';
  load().catch(error=>{if(host.isConnected)host.textContent=error.message;});
 }else home();
}
