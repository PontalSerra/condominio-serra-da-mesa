const rhythms={once:'Uma vez',monthly:'Todo mês, no dia escolhido',penultimate:'Penúltimo dia do mês',last:'Último dia do mês'};

export async function openAlerts({sb,h,today,fmtDate,showModal,technical}){
 if(!technical())return;
 const {data,error}=await sb.rpc('pontal_alertas_painel');
 if(error)throw Error(error.message);
 if(!technical())return;
 const fields='<label class="field">Título<input name="title" maxlength="120" required></label><label class="field">Mensagem<textarea name="body" maxlength="2000" required></textarea></label>';
 const accounts=data.accounts.map(a=>`<option value="${h(a.id)}">${h(a.label)}</option>`).join('');
 const labels=r=>r.mode==='monthly'?'Todo mês, dia '+Number(r.starts_on.slice(-2)):r.mode==='once'?fmtDate(r.starts_on):rhythms[r.mode];
 showModal('Alertas e avisos',`
  <h3>Meus lembretes</h3>${data.items.map(r=>`<div class="balance-row"><div><strong>${h(r.title)}</strong><small>${h(labels(r))} · ${r.shared?'Eu e o síndico':'Somente eu'}${r.whatsapp?' · Meu WhatsApp':''}${r.enabled?'':' · Pausado'}</small></div><button class="btn outline" data-action="alert-toggle" data-id="${h(r.id)}" data-enabled="${!r.enabled}">${r.enabled?'Pausar':'Ativar'}</button></div>`).join('')||'<p>Nenhum lembrete cadastrado.</p>'}
  <details><summary>Criar lembrete</summary><form id="alert-reminder">${fields}
  <label class="field">Quando<select name="mode">${Object.entries(rhythms).map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label>
  <label class="field">A partir de<input type="date" name="date" min="${h(today)}" value="${h(today)}" required></label>
  <label class="field">Quem recebe<select name="audience"><option value="self">Somente eu</option><option value="shared">Eu e o síndico</option></select></label>
  <label><input type="checkbox" name="whatsapp" checked> Receber também no meu WhatsApp quando a integração estiver ativa</label>
  <button class="btn primary" type="submit">Salvar lembrete</button></form></details>
  <details><summary>Enviar aviso pop-up</summary><form id="alert-popup">${fields}
  <label class="field">Enviar para<select name="recipient" required><option value="">Escolha o destinatário</option>${accounts}<option value="all">Todos os cadastrados</option></select></label>
  <button class="btn primary" type="submit">Enviar aviso</button></form></details>
  <p class="mini muted">Os avisos aparecem quando o destinatário usa o aplicativo.</p>`);
}

export function watchAlerts(getSession){
 let busy=false,dialog=null;
 async function check(){
  const session=getSession();
  if(dialog&&session?.id!==dialog.dataset.user){dialog.remove();dialog=null;}
  if(!session||busy||dialog||document.hidden||document.querySelector('[role="dialog"],dialog[open]'))return;
  busy=true;
  try{
   const {data,error}=await session.sb.rpc('pontal_alertas_receber');
   if(error||!data?.length||session.id!==getSession()?.id||document.hidden||document.querySelector('[role="dialog"],dialog[open]'))return;
   const item=data[0],box=document.createElement('dialog');
   box.className='card';box.dataset.user=session.id;box.setAttribute('aria-label','Aviso do Pontal');
   const title=document.createElement('h2'),body=document.createElement('p'),button=document.createElement('button'),status=document.createElement('p');
   title.textContent=item.title;body.textContent=item.body;button.textContent='Entendi';button.className='btn primary';status.setAttribute('role','status');
   box.append(title,body,button,status);document.body.append(box);dialog=box;box.showModal();
   box.addEventListener('close',()=>{box.remove();if(dialog===box)dialog=null;},{once:true});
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
 window.addEventListener('pontal-signout',()=>{dialog?.remove();dialog=null;});
 window.setInterval(check,60000);
 return check;
}
