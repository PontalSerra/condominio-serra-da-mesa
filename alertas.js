import {totals} from './whatsapp-pontal.js';

export function reminderChannel(info){
 const base='O lembrete continua disponível no Pontal.';
 if(typeof info?.enabled!=='boolean'||!Array.isArray(info.stats))return 'Não foi possível conferir o WhatsApp. '+base;
 if(info.paused||!info.enabled)return 'WhatsApp com envios automáticos suspensos. '+base;
 if(totals(info.stats).blocked)return 'Limite mensal do WhatsApp atingido. '+base;
 if(info.stats.some(r=>r.kind==='personal'&&r.state==='blocked'&&Number(r.qty)>0))return 'O WhatsApp está ativo, mas houve bloqueio de lembrete neste mês. '+base;
 return 'WhatsApp ativo agora. A entrega depende da autorização, do modelo aprovado e da disponibilidade no dia.';
}
async function checkChannel(dialog,sb,today,technical){
 const node=dialog?.querySelector?.('[data-reminder-channel]');
 if(!node)return;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7000);
 let info;
 try{
  const {data,error}=await sb.functions.invoke('whatsapp-batch',{body:{action:'summary',month:today.slice(0,7)},signal:controller.signal});
  if(!error)info=data;
 }catch{}finally{clearTimeout(timer);}
 if(technical())node.textContent=reminderChannel(info);
}

const rhythms={once:'Uma vez',monthly:'Todo mês, no dia escolhido',penultimate:'Penúltimo dia do mês',last:'Último dia do mês'};

function alertFields(h,{title='',body=''}={}){
 return `<label class="field">Título<input name="title" maxlength="120" value="${h(title)}" required></label>
  <label class="field">Mensagem<textarea name="body" maxlength="2000" required>${h(body)}</textarea></label>`;
}

function reminderFields(h,today,item){
 return `<label class="field">Quando<select name="mode">${Object.entries(rhythms).map(([value,label])=>`<option value="${value}" ${item?.mode===value?'selected':''}>${label}</option>`).join('')}</select></label>
  <label class="field">A partir de<input type="date" name="date" ${item?'':`min="${h(today)}"`} value="${h(item?.starts_on||today)}" required></label>
  <label class="field">Quem recebe<select name="audience"><option value="self">Somente eu</option><option value="shared" ${item?.shared?'selected':''}>Eu e o síndico</option></select></label>
  <label><input type="checkbox" name="whatsapp" ${(item?.whatsapp??false)?'checked':''}> Receber a data e o título no meu WhatsApp quando a integração estiver ativa. O texto completo fica no Pontal.</label><p class="mini" role="status" data-reminder-channel>Consultando disponibilidade do WhatsApp…</p>`;
}

export async function openAlerts({sb,h,today,fmtDate,showModal,technical,editId}){
 if(!technical())return;
 const {data,error}=await sb.rpc('pontal_alertas_painel_edicao');
 if(error)throw Error(error.message);
 if(!technical())return;
 if(editId){
  const item=data.items.find(row=>row.id===editId);
  if(!item)throw Error('Este aviso ou lembrete já saiu da lista. Reabra Alertas e avisos.');
  const popup=item.mode==='popup';
  const dialog=showModal(popup?'Editar aviso':'Editar lembrete',`
   ${popup?'<p>A alteração vale para quem ainda vai abrir este aviso.</p>':''}
   <form id="alert-edit" data-item-id="${h(item.id)}">${alertFields(h,item)}
   ${popup?'':reminderFields(h,today,item)}
   <button class="btn primary" type="submit">Salvar alterações</button></form>`);
  if(!popup)void checkChannel(dialog,sb,today,technical);
  return;
 }
 const accounts=data.accounts.map(a=>`<option value="${h(a.id)}">${h(a.label)}</option>`).join('');
 const reminders=data.items.filter(row=>row.mode!=='popup');
 const popups=data.items.filter(row=>row.mode==='popup');
 const labels=r=>r.mode==='monthly'?'Todo mês, dia '+Number(r.starts_on.slice(-2)):r.mode==='once'?fmtDate(r.starts_on):rhythms[r.mode];
 const editButton=r=>`<button class="btn outline" data-action="alert-edit" data-id="${h(r.id)}" aria-label="Editar ${h(r.title)}">Editar</button>`;
 const dialog=showModal('Alertas e avisos',`
  <h3>Meus lembretes</h3>${reminders.map(r=>`<div class="balance-row"><div><strong>${h(r.title)}</strong><small>${h(labels(r))} · ${r.shared?'Eu e o síndico':'Somente eu'}${r.whatsapp?' · Meu WhatsApp':''}${r.enabled?'':' · Pausado'}</small></div><div class="actions">${editButton(r)}<button class="btn outline" data-action="alert-toggle" data-id="${h(r.id)}" data-enabled="${!r.enabled}">${r.enabled?'Pausar':'Ativar'}</button></div></div>`).join('')||'<p>Nenhum lembrete cadastrado.</p>'}
  <details><summary>Criar lembrete</summary><form id="alert-reminder">${alertFields(h)}
  ${reminderFields(h,today)}
  <button class="btn primary" type="submit">Salvar lembrete</button></form></details>
  ${popups.length?`<details><summary>Avisos aguardando leitura</summary>${popups.map(r=>`<div class="balance-row"><div><strong>${h(r.title)}</strong><small>Enviado em ${h(fmtDate(r.starts_on))}</small></div>${editButton(r)}</div>`).join('')}</details>`:''}
  <details><summary>Enviar aviso pop-up</summary><form id="alert-popup">${alertFields(h)}
  <label class="field">Enviar para<select name="recipient" required><option value="">Escolha o destinatário</option>${accounts}<option value="all">Todos os cadastrados</option></select></label>
  <button class="btn primary" type="submit">Enviar aviso</button></form></details>
  <p class="mini muted">Os avisos aparecem quando o destinatário usa o aplicativo.</p>`);
 void checkChannel(dialog,sb,today,technical);
}

export function birthCorrection(box,item,sb,valid,done){
 const isName=item.action==='name';
 const btn=box.querySelector('button');
 btn.textContent='Corrigir no cadastro';
 const later=document.createElement('button');later.className='btn outline';later.textContent=item.mandatory?'Voltar':'Mais tarde';
 later.onclick=()=>box.close();box.append(later);
 btn.onclick=()=>{
  if(!valid())return box.close();
  box.innerHTML=isName?'<h2>Meu cadastro</h2><form><label class="field">Nome completo<input name="full_name" autocomplete="name" maxlength="160" required></label><p>Inclua todos os sobrenomes, como aparecem no documento.</p><button class="btn primary" type="submit">Salvar nome completo</button><p role="status"></p></form>':'<h2>Meu cadastro</h2><form><label class="field">Data de nascimento<input name="birth" type="date" min="1900-01-01" required></label><p>Confira o dia, o mês e o ano antes de salvar.</p><button class="btn primary" type="submit">Salvar data de nascimento</button><p role="status"></p></form>';
  box.append(later);
  const form=box.querySelector('form'),input=isName?form.elements.full_name:form.elements.birth,save=form.querySelector('button'),status=form.querySelector('[role=status]');
  input.focus();
  form.onsubmit=async e=>{
   e.preventDefault();e.stopPropagation();
   if(!input.value||save.disabled||!valid())return;
   if(!confirm(isName?'Salvar “'+input.value.trim()+'” como seu nome completo?':'Salvar '+input.value.split('-').reverse().join('/')+' como sua data de nascimento?'))return;
   save.disabled=true;later.disabled=true;
   try{
    const {error}=isName?await sb.rpc('pontal_corrigir_cadastro',{p_item:item.id,p_name:input.value.trim()}):await sb.rpc('pontal_corrigir_nascimento',{p_item:item.id,p_date:input.value});
    if(error)throw error;
    if(!valid())return;
    box.innerHTML='<h2>Cadastro atualizado</h2><p>'+(isName?'Nome completo salvo.':'Data de nascimento salva.')+'</p><button class="btn primary">Concluir</button>';
    box.querySelector('button').onclick=()=>{box.close();done?.();};
   }catch(error){status.textContent=error.message||'Confira os dados e tente outra vez.';save.disabled=false;later.disabled=false;}
  };
 };
}
function documentCorrection(box,item,session,valid){
 const btn=box.querySelector('button'),back=item.action==='back',finish=item.action==='finish';
 const later=document.createElement('button');later.className='btn outline';later.textContent=item.mandatory?'Voltar':'Mais tarde';
 later.onclick=()=>box.close();box.append(later);
 if(finish&&session.needsRanch)box.querySelector('p').textContent='Seu documento já foi recebido. Informe o nome do rancho ou marque que ele não tem nome específico.';
 btn.textContent=finish?'Completar cadastro':back?'Enviar o verso':'Corrigir documento';
 btn.onclick=async()=>{
  if(!valid())return box.close();
  if(finish){
   btn.disabled=true;
   try{box.close();await session.onFinish();}
   catch(e){btn.disabled=false;box.querySelector('[role=status]').textContent=e.message;}
   return;
  }
  box.innerHTML='<h2>'+(back?'Verso do documento':'Frente e verso da identidade')+'</h2>'+session.identityForm();
  const form=box.querySelector('form');form.removeAttribute('id');box.append(later);
  session.bindIdentity(form,back);
  const submit=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
  form.onsubmit=async event=>{
   event.preventDefault();event.stopPropagation();
   const images=form.imagesReady;
   if(!valid()||!images?.length||!form.elements.both.checked||submit.disabled||later.disabled)return;
   const batch=crypto.randomUUID(),combined=!back&&images.length===1;
   const storage=session.sb.storage.from(session.bucket),sent=[];
   const controls=[...form.querySelectorAll('input,button'),later];
   controls.forEach(c=>c.disabled=true);box.oncancel=e=>e.preventDefault();
   status.textContent='Enviando…';
   try{
    for(const [n,image] of images.entries()){
     if(!valid())throw Error('Entre novamente.');
     const path=session.id+'/'+batch+(back||n?'-verso.jpg':'-frente.jpg');
     const {error}=await storage.upload(path,image,{upsert:false,contentType:'image/jpeg'});
     if(error)throw Error('Não foi possível enviar a foto. Confira a conexão.');
     sent.push(path);
    }
    if(!valid())throw Error('Entre novamente.');
    const {error}=await session.sb.rpc('pontal_corrigir_cadastro',{p_item:item.id,p_batch:batch,p_combined:combined});
    if(error)throw error;
    if(!valid())return;
    box.innerHTML='<h2>Documento recebido</h2><p>A administração poderá conferir as imagens no Pontal.</p><button class="btn primary">Concluir</button>';
    box.querySelector('button').onclick=()=>{box.close();session.onUpdated?.();};
   }catch(e){
    if(sent.length&&valid())await storage.remove(sent).catch(()=>{});
    if(valid()){status.textContent=e.message||'Não foi possível concluir o envio.';controls.forEach(c=>c.disabled=false);}
   }finally{box.oncancel=null;}
  };
 };
}
export function watchAlerts(getSession){
 let busy=false,dialog=null;const deferred=new Set();
 async function check(force=false){
  const session=getSession();
  if(dialog&&session?.id!==dialog.dataset.user){dialog.remove();dialog=null;}
  if(!session||busy||dialog||document.hidden||document.querySelector('[role="dialog"],dialog[open]'))return;
  busy=true;
  try{
   const {data,error}=await session.sb.rpc('pontal_alertas_receber');
   if(error||!data?.length||session.id!==getSession()?.id||document.hidden||document.querySelector('[role="dialog"],dialog[open]'))return;
   const item=data.find(x=>(force===true||!deferred.has(x.id))&&(session.gate?x.id===session.gate:!session.required||x.action==='finish'));if(!item)return;
   item.mandatory=!!session.gate;
   const box=document.createElement('dialog');
   box.className='card';box.dataset.user=session.id;box.setAttribute('aria-label','Aviso do Pontal');
   const title=document.createElement('h2'),body=document.createElement('p'),button=document.createElement('button'),status=document.createElement('p');
   title.textContent=item.title;body.textContent=item.body+(item.mandatory&&!session.needsRanch?' Para usar o Pontal, conclua esta etapa.':'');button.textContent='Entendi';button.className='btn primary';status.setAttribute('role','status');
   box.append(title,body,button,status);document.body.append(box);dialog=box;box.showModal();
   box.addEventListener('close',()=>{box.remove();if(dialog===box)dialog=null;},{once:true});
   if(['birth','name','finish','document','back'].includes(item.action)){
    box.style.cssText='width:min(92vw,500px);max-height:88dvh;overflow:auto;overflow-wrap:anywhere;color:var(--text);margin:auto';
    if(['document','back','finish'].includes(item.action)){
     deferred.add(item.id);
     documentCorrection(box,item,session,()=>session.id===getSession()?.id&&box.isConnected);return;
    }
    deferred.add(item.id);
    birthCorrection(box,item,session.sb,()=>session.id===getSession()?.id&&box.isConnected,session.onUpdated);return;
   }
   button.onclick=async()=>{
    if(session.id!==getSession()?.id){box.close();return;}
    button.disabled=true;
    try{
     const result=await session.sb.rpc('pontal_alertas_receber',{p_ack:item.id,p_occurrence:item.occurrence});
     if(result.error)throw result.error;
     box.close();
    }catch{status.textContent='Falha ao confirmar. Tente novamente.';button.disabled=false;}
   };
  }catch{}finally{busy=false;}
 }
 document.addEventListener('visibilitychange',check);
 window.addEventListener('pontal-signout',()=>{deferred.clear();dialog?.remove();dialog=null;});
 window.setInterval(check,60000);
 return check;
}
