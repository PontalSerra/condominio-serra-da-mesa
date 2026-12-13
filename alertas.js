const rhythms={once:'Uma vez',monthly:'Todo mês, no dia escolhido',penultimate:'Penúltimo dia do mês',last:'Último dia do mês'};

function alertFields(h,{title='',body=''}={}){
 return `<label class="field">Título<input name="title" maxlength="120" value="${h(title)}" required></label>
  <label class="field">Mensagem<textarea name="body" maxlength="2000" required>${h(body)}</textarea></label>`;
}

function reminderFields(h,today,item){
 return `<label class="field">Quando<select name="mode">${Object.entries(rhythms).map(([value,label])=>`<option value="${value}" ${item?.mode===value?'selected':''}>${label}</option>`).join('')}</select></label>
  <label class="field">A partir de<input type="date" name="date" ${item?'':`min="${h(today)}"`} value="${h(item?.starts_on||today)}" required></label>
  <label class="field">Quem recebe<select name="audience"><option value="self">Somente eu</option><option value="shared" ${item?.shared?'selected':''}>Eu e o síndico</option></select></label>
  <label><input type="checkbox" name="whatsapp" ${(item?.whatsapp??false)?'checked':''}> Receber a data e o título no meu WhatsApp quando a integração estiver ativa. O texto completo fica no Pontal.</label>`;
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
  showModal(popup?'Editar aviso':'Editar lembrete',`
   ${popup?'<p>A alteração vale para quem ainda vai abrir este aviso.</p>':''}
   <form id="alert-edit" data-item-id="${h(item.id)}">${alertFields(h,item)}
   ${popup?'':reminderFields(h,today,item)}
   <button class="btn primary" type="submit">Salvar alterações</button></form>`);
  return;
 }
 const accounts=data.accounts.map(a=>`<option value="${h(a.id)}">${h(a.label)}</option>`).join('');
 const reminders=data.items.filter(row=>row.mode!=='popup');
 const popups=data.items.filter(row=>row.mode==='popup');
 const labels=r=>r.mode==='monthly'?'Todo mês, dia '+Number(r.starts_on.slice(-2)):r.mode==='once'?fmtDate(r.starts_on):rhythms[r.mode];
 const editButton=r=>`<button class="btn outline" data-action="alert-edit" data-id="${h(r.id)}" aria-label="Editar ${h(r.title)}">Editar</button>`;
 showModal('Alertas e avisos',`
  <h3>Meus lembretes</h3>${reminders.map(r=>`<div class="balance-row"><div><strong>${h(r.title)}</strong><small>${h(labels(r))} · ${r.shared?'Eu e o síndico':'Somente eu'}${r.whatsapp?' · Meu WhatsApp':''}${r.enabled?'':' · Pausado'}</small></div><div class="actions">${editButton(r)}<button class="btn outline" data-action="alert-toggle" data-id="${h(r.id)}" data-enabled="${!r.enabled}">${r.enabled?'Pausar':'Ativar'}</button></div></div>`).join('')||'<p>Nenhum lembrete cadastrado.</p>'}
  <details><summary>Criar lembrete</summary><form id="alert-reminder">${alertFields(h)}
  ${reminderFields(h,today)}
  <button class="btn primary" type="submit">Salvar lembrete</button></form></details>
  ${popups.length?`<details><summary>Avisos aguardando leitura</summary>${popups.map(r=>`<div class="balance-row"><div><strong>${h(r.title)}</strong><small>Enviado em ${h(fmtDate(r.starts_on))}</small></div>${editButton(r)}</div>`).join('')}</details>`:''}
  <details><summary>Enviar aviso pop-up</summary><form id="alert-popup">${alertFields(h)}
  <label class="field">Enviar para<select name="recipient" required><option value="">Escolha o destinatário</option>${accounts}<option value="all">Todos os cadastrados</option></select></label>
  <button class="btn primary" type="submit">Enviar aviso</button></form></details>
  <p class="mini muted">Os avisos aparecem quando o destinatário usa o aplicativo.</p>`);
}

export function birthCorrection(box,item,sb,valid,done){
 const btn=box.querySelector('button');
 btn.textContent='Corrigir no cadastro';
 const later=document.createElement('button');later.className='btn outline';later.textContent='Mais tarde';
 later.onclick=()=>box.close();box.append(later);
 btn.onclick=()=>{
  if(!valid())return box.close();
  box.innerHTML='<h2>Meu cadastro</h2><form><label class="field">Data de nascimento<input name="birth" type="date" min="1900-01-01" required></label><p>Confira o dia, o mês e o ano antes de salvar.</p><button class="btn primary" type="submit">Salvar data de nascimento</button><p role="status"></p></form>';
  box.append(later);
  const form=box.querySelector('form'),input=form.elements.birth,save=form.querySelector('button'),status=form.querySelector('[role=status]');
  input.focus();
  form.onsubmit=async e=>{
   e.preventDefault();e.stopPropagation();
   if(!input.value||save.disabled||!valid())return;
   if(!confirm('Salvar '+input.value.split('-').reverse().join('/')+' como sua data de nascimento?'))return;
   save.disabled=true;later.disabled=true;
   try{
    const {error}=await sb.rpc('pontal_corrigir_nascimento',{p_item:item.id,p_date:input.value});
    if(error)throw error;
    if(!valid())return;
    box.innerHTML='<h2>Cadastro atualizado</h2><p>Data de nascimento salva.</p><button class="btn primary">Concluir</button>';
    box.querySelector('button').onclick=()=>{box.close();done?.();};
   }catch(error){status.textContent=error.message||'Confira a data e tente outra vez.';save.disabled=false;later.disabled=false;}
  };
 };
}
export function watchAlerts(getSession){
 let busy=false,dialog=null;const deferred=new Set();
 async function check(){
  const session=getSession();
  if(dialog&&session?.id!==dialog.dataset.user){dialog.remove();dialog=null;}
  if(!session||busy||dialog||document.hidden||document.querySelector('[role="dialog"],dialog[open]'))return;
  busy=true;
  try{
   const {data,error}=await session.sb.rpc('pontal_alertas_receber');
   if(error||!data?.length||session.id!==getSession()?.id||document.hidden||document.querySelector('[role="dialog"],dialog[open]'))return;
   const item=data.find(x=>!deferred.has(x.id));if(!item)return;
   const box=document.createElement('dialog');
   box.className='card';box.dataset.user=session.id;box.setAttribute('aria-label','Aviso do Pontal');
   const title=document.createElement('h2'),body=document.createElement('p'),button=document.createElement('button'),status=document.createElement('p');
   title.textContent=item.title;body.textContent=item.body;button.textContent='Entendi';button.className='btn primary';status.setAttribute('role','status');
   box.append(title,body,button,status);document.body.append(box);dialog=box;box.showModal();
   box.addEventListener('close',()=>{box.remove();if(dialog===box)dialog=null;},{once:true});
   if(item.action==='birth'){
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
