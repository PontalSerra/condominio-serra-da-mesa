const demoKey='pontal_destaques_demo_042';
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
function current(record){const day=today();return !record.stopped&&record.starts_on<=day&&day<=record.ends_on;}
function demoRows(){try{return JSON.parse(localStorage.getItem(demoKey))||[];}catch{return [];}}
async function read(sb,manage){
 if(!sb){const records=demoRows();return {can_manage:true,records:manage?records:records.filter(current)};}
 const {data,error}=await sb.rpc('pontal_features',{p_manage:manage});if(error)throw Error(error.message);return data;
}
async function save(sb,id,version,fields){
 if(sb){const result=await sb.rpc('pontal_feature_save',{p_id:id,p_version:version,p_data:fields});if(result.error)throw Error(result.error.message);return;}
 const rows=demoRows(),old=rows.find(r=>r.id===id);
 if((old?.version||0)!==version)throw Error('O destaque mudou. Reabra a lista.');
 if(fields.action!=='stop'&&rows.some(r=>r.id!==id&&!r.stopped&&r.destination===fields.destination&&r.ends_on>=fields.starts_on&&r.starts_on<=fields.ends_on))throw Error('Já existe destaque desta funcionalidade nesse período.');
 const row=fields.action==='stop'?{...old,stopped:true}:{...fields,id,stopped:false};row.version=version+1;
 localStorage.setItem(demoKey,JSON.stringify([row,...rows.filter(r=>r.id!==id)]));
}
// Campanha institucional. Os links são fixos e não usam texto dos avisos nem dados do morador.
export function whatsappBanner(day=today()){
 if(day<'2026-12-13'||day>'2027-02-13')return '';
 return `<section class="pontal-whatsapp" aria-labelledby="whatsapp-oficial">
  <div class="wa-heading">
   <img src="assets/whatsapp-pontal.webp" width="86" height="86" alt="">
   <div><span>Administração do Pontal</span>
    <h2 id="whatsapp-oficial">WhatsApp oficial</h2>
    <strong dir="ltr">+1 555-917-4910</strong>
   </div>
  </div>
  <p>Envie seu comprovante de pagamento e tire suas dúvidas por aqui.</p>
  <div class="wa-links">
   <a href="https://wa.me/15559174910" target="_blank" rel="noopener noreferrer">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17a9.7 9.7 0 1 1 3.5 3L3 21z"/><path d="M8 7q-1 1-0.1 3.6a12 12 0 0 0 5.6 5.6q2.4 1 3.6-.3l.4-1.4-3-1.5-1.3 1.3a9 9 0 0 1-3.5-3.5L11 9.5 9.6 6.6z" fill="currentColor" stroke="none"/></svg>
    Abrir WhatsApp</a>
   <a href="pontal-administracao.vcf" download="Pontal-Administracao.vcf">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7" r="3.5"/><path d="M2 20v-2a7 5 0 0 1 14 0v2M19 6v7m-3.5-3.5h7"/></svg>
    Salvar contato</a>
  </div>
 </section>`;
}

// Retomar após a liberação do envio pela Meta e a confirmação da Administração.
const whatsappBannerPaused = true;

export async function homeFeatures(host,{sb,h,labels,available,owner,canShowManager}){
 // O contato também deve aparecer se a consulta dos outros destaques falhar.
 const banner=sb&&!whatsappBannerPaused?whatsappBanner():'';
 let data;
 try{data=await read(sb,false);}
 catch(error){if(host.isConnected)host.innerHTML=banner;throw error;}
 if(!host.isConnected)return;
 const cards=data.records.filter(r=>current(r)&&available.includes(r.destination));
 host.innerHTML=banner+cards.map(r=>`<article class="card promoted-feature"><small>Destaque temporário</small><h2>${h(labels[r.destination])}</h2>${r.message?'<p>'+h(r.message)+'</p>':''}
 ${r.destination==='eleicoes'?'<a class="btn primary" href="eleicoes.html">Abrir eleições</a>':`<button class="btn primary" data-action="nav" data-id="${h(r.destination)}">Abrir ${h(labels[r.destination])}</button>`}${owner?`<p class="feature-path">Onde encontrar depois · ${r.destination==='mapalotes'?'Mais › Vida no Pontal':(['faturas','avisos'].includes(r.destination)?'Barra inferior':'Mais')} › ${h(labels[r.destination]||'Eleições')}</p>`:''}</article>`).join('')
 +(data.can_manage&&canShowManager?'<button class="btn outline no-print" data-action="manage-features">Gerenciar destaques da tela inicial</button>':'');
}
export async function manageFeatures(host,{sb,h,labels,fmtDate,onSaved}){
 let records=[];
 const choices=Object.entries(labels).filter(([k])=>['estatuto','gestao','projetos','vida','consumo','faturas','relatorios','explicacao','pagamentos','solar','carteirinha','avisos','eleicoes','mapalotes'].includes(k));
 async function paint(){
  const data=await read(sb,true);if(!host.isConnected)return;
  if(!data?.can_manage||!Array.isArray(data.records))throw Error('Não foi possível consultar os destaques com esta conta.');
  records=data.records;
  host.innerHTML=`<button class="btn primary" type="button" data-feature="new">Novo destaque</button><p role="status"></p>
  ${records.map(r=>`<article class="community-item"><h3>${h(labels[r.destination])}</h3><p>${h(fmtDate(r.starts_on))} a ${h(fmtDate(r.ends_on))} · ${r.stopped?'Encerrado':current(r)?'No início agora':r.starts_on>today()?'Agendado':'Período concluído'}</p><p>${h(r.message)}</p>
   <div class="actions"><button class="btn outline" data-feature="edit" value="${h(r.id)}">Editar</button>${!r.stopped&&today()<=r.ends_on?`<button class="btn outline" data-feature="stop" value="${h(r.id)}">Encerrar destaque</button>`:''}</div></article>`).join('')||'<p>Nenhum destaque cadastrado.</p>'}`;
 }
 function edit(old){
  const start=old?.starts_on||today();
  const previous=old&&!choices.some(([id])=>id===old.destination);
  const choose=previous?'<option value="" selected disabled>Escolha uma funcionalidade disponível</option>':'';
  host.innerHTML=`<form data-feature-form data-id="${h(old?.id||crypto.randomUUID())}" data-version="${old?.version||0}" class="form-grid">
  <label>Funcionalidade<select name="destination" required>${choose}${choices.map(([id,label])=>`<option value="${id}" ${id===(old?.destination||'vida')?'selected':''}>${h(label)}</option>`).join('')}</select></label>
  <label>Mensagem opcional<input name="message" maxlength="180" value="${h(old?.message||'')}"></label><label>Mostrar a partir de<input name="starts_on" type="date" required value="${h(start)}"></label><label>Mostrar até o fim de<input name="ends_on" type="date" required value="${h(old?.ends_on||start)}"></label>
  <p>O atalho aparece para as pessoas com acesso à funcionalidade, nas datas de Brasília.</p>
  <div class="actions"><button type="submit" class="btn primary">Salvar destaque</button><button type="button" class="btn outline" data-feature="cancel">Cancelar</button></div></form><p role="status"></p>`;
 }
 const error=e=>{const box=host.querySelector('[role=status]');if(box)box.textContent=e.message;};
 host.onclick=async e=>{
  const b=e.target.closest('[data-feature]');if(!b)return;b.disabled=true;
  try{const r=records.find(x=>x.id===b.value);
   if(b.dataset.feature==='new')edit();
   if(b.dataset.feature==='edit')edit(r);
   if(['cancel','retry'].includes(b.dataset.feature))await reload();
   if(b.dataset.feature==='stop'&&confirm('Retirar este destaque da tela inicial?')){await save(sb,r.id,r.version,{action:'stop'});onSaved();await reload(true);}
  }catch(ex){error(ex);}finally{b.disabled=false;}
 };
 host.onsubmit=async e=>{
  const f=e.target;e.preventDefault();e.stopPropagation();if(f.dataset.saving)return;
  const data=Object.fromEntries(new FormData(f)),button=f.querySelector('[type=submit]');
  f.dataset.saving='true';button.disabled=true;
  try{
   if(data.ends_on<data.starts_on)throw Error('A data final precisa ser igual ou posterior à inicial.');
   await save(sb,f.dataset.id,Number(f.dataset.version),data);onSaved();await reload(true);
  }catch(ex){error(ex);}finally{delete f.dataset.saving;button.disabled=false;}
 };
 async function reload(saved=false){
  try{await paint();}
  catch(ex){
   if(!host.isConnected)return;
   host.innerHTML='<p role="alert">'+(saved?'Destaque salvo. Não foi possível atualizar a lista.':'Não foi possível abrir a lista de destaques.')+'</p><p>'+h(ex.message)+'</p><button type="button" class="btn outline" data-feature="retry">Tentar novamente</button>';
  }
 }
 await reload();
}
