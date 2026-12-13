const labels={invoice:'Faturas',reminder:'Lembretes',payment:'Pagamentos',pilot:'Teste',personal:'Lembrete pessoal'};
const states={reserved:'Reservada',uncertain:'A conferir',accepted:'Aceita pela Meta',sent:'Enviada',delivered:'Entregue',read:'Lida',failed:'Falhou',blocked:'Modelo indisponível',budget:'Limite mensal',duplicate:'Teste já reservado',recipient:'Telefone não confere',paused:'Pausado'};
export const waTitle=month=>'WhatsApp do Pontal · '+month;
export function totals(rows){
 const sum=rows=>rows.reduce((n,r)=>n+Number(r.mills),0);
 const delivered=rows.filter(r=>['delivered','read'].includes(r.state)).reduce((n,r)=>n+Number(r.estimated_mills??r.mills),0);
 const reserved=sum(rows);
 return {delivered,reserved,warning:reserved>=7000,blocked:reserved+35>10000};
}
export function waPanel(info,{h,brl,technical,entries}){
 const {month,stats,inbox}=info;
 const {delivered,reserved,warning,blocked}=totals(stats);
 const existing=entries.find(e=>e.direction==='payable'&&!e.cancelled_at&&e.description===waTitle(month));
 const result=stats.map(r=>`<div class="spaced"><span>${labels[r.kind]} · ${states[r.state]}${r.free_qty?' · '+Number(r.free_qty)+' sem cobrança':''}</span><b>${Number(r.qty)}</b></div>`).join('');
 const possibleCost=stats.some(r=>Number(r.estimated_mills??r.mills)>0);
 return `<section style="overflow-wrap:anywhere"><div class="sect"><b>${info.enabled&&!blocked?'Automação ligada':'Envios automáticos suspensos'}</b>
 <span class="pill">${Number(info.authorized)} autorizações</span></div>
 <p>Teste técnico · ${info.pilot?states[info.pilot]:'Ainda não enviado'}</p>
 ${technical&&info.canPilot?'<button data-action="wa-pilot" class="btn primary">Testar no meu celular</button>':''}
 <div class="actions"><label class="field">Mês de envio<input type="month" id="wa-month" value="${h(month)}"></label><button class="btn outline" data-action="wa-panel">Consultar</button></div>
 <p>Gasto estimado com entregas · <b>${brl(delivered/1000)}</b></p>
 <details><summary>Limite mensal de R$ 10,00</summary>
 <progress style="width:100%" aria-label="Orçamento reservado" max="10000" value="${reserved}"></progress>
 <p>Reserva de segurança de ${brl(reserved/1000)}. Inclui testes gratuitos, falhas e tentativas sem confirmação.</p>
 <p class="mini">O controle reserva R$ 0,035 por tentativa. Confira a cobrança efetiva da Meta antes de registrar qualquer despesa.</p></details>
 ${warning?`<p class="note alert" role="alert">${blocked?'O orçamento não comporta outra mensagem.':'A reserva atingiu R$ 7,00.'}</p>`:''}
 ${result||'<p>Sem envios neste mês.</p>'}
 ${existing?`<p>Conta já lançada no Caixa · ${brl(existing.amount)}</p>`:possibleCost?`<button class="btn light" data-action="wa-expense" data-id="${h(month)}">Registrar despesa ou reembolso</button>`:''}
 <h3>Respostas a atender</h3>
 ${inbox.map(m=>`<div class="note"><b>+${h(m.phone)}</b> · ${h(new Date(m.received_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}))}<p style="white-space:pre-wrap">${h(m.body)}</p>
 ${m.review?'<p><strong>Avisos em pausa.</strong> Se a pessoa pediu para parar, cancele sem exigir ligação.</p>':''}
 ${m.attachment?`<button type="button" class="btn primary" data-action="wa-register" data-id="${h(m.event_id)}">${m.payment_id?'Conferir anexo do recebimento':'Conferir e registrar pagamento'}</button> <button class="btn light" data-action="wa-media" data-id="${h(m.event_id)}">Baixar ${m.attachment==='application/pdf'?'PDF':'imagem'}</button><p class="mini">Até 5 MB. Disponível por até 7 dias ou até marcar como atendida. Confira o extrato antes de registrar o pagamento.</p>`:''}
 <div class="actions">${m.review?`<button class="btn primary" data-action="wa-stop" data-id="${h(m.event_id)}">Cancelar avisos</button><button class="btn light" data-action="wa-reviewed" data-id="${h(m.event_id)}">Não pediu cancelamento</button>`:`<button class="btn light" data-action="wa-ack" data-id="${h(m.event_id)}">Marcar como atendida</button>`}
 <a class="btn outline" href="https://wa.me/${encodeURIComponent(m.phone)}" rel="noopener noreferrer" target="_blank">Abrir WhatsApp do aparelho</a></div></div>`).join('')||'<p>Nenhuma resposta pendente.</p>'}
 <details><summary>Cancelamento por outro canal</summary><p>Registre aqui um pedido recebido por telefone, e-mail ou pessoalmente. Apenas os avisos financeiros pelo WhatsApp serão cancelados.</p>
 <label class="field">Celular cadastrado com DDD<input id="wa-stop-phone" type="tel" autocomplete="off" placeholder="(00) 90000-0000"></label>
 <button class="btn outline" data-action="wa-stop-phone">Cancelar avisos desse número</button></details>
 <details><summary>Como funcionam os avisos</summary><p>${info.enabled?'O responsável financeiro pode enviar AUTORIZO PONTAL pelo número cadastrado.':'Os avisos de fatura, vencimento e pagamento estão desligados.'} A pessoa pode pedir o cancelamento a qualquer momento, por mensagem ou com a administração.</p></details></section>`;
}

export async function waAction(action,id,ui){
 const {sb,showModal,technical,h,entries,brl}=ui;
 if(action==='wa-expense'){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(id))return;
  const title=waTitle(id);
  if(entries.some(e=>e.direction==='payable'&&!e.cancelled_at&&e.description===title))throw Error('O mês já consta no Caixa.');
  await ui.openPayable();
  const form=document.getElementById('finance-entry-form');
  form.elements.description.value=title;
  form.elements.category.value='Comunicação';
  form.elements.amount.focus();return;
 }
 const call=async body=>{
  const {data,error}=await sb.functions.invoke('whatsapp-batch',{body});
  if(error||!data)throw Error('Não foi possível consultar a integração. Confira o histórico antes de repetir um teste.');
  return data;
 };
 const month=document.getElementById('wa-month')?.value;
 if(action==='wa-media'||action==='wa-register'){
  const current=action==='wa-register'?(await call({action:'summary',month})).inbox.find(m=>m.event_id===id):null;
  if(!ui.stillAdmin())return;
  if(action==='wa-register'&&!current?.attachment)throw Error('Atualize as respostas para conferir o anexo.');
  const {data,error}=await sb.functions.invoke('whatsapp-batch',{body:{action:'media',id}});
  if(!ui.stillAdmin())return;
  if(error||!(data instanceof Blob)||!data.size)throw Error('Anexo indisponível. Confira o prazo, o formato e o limite de 5 MB.');
  const first=new Uint8Array(await data.slice(0,1).arrayBuffer())[0];
  const ext={37:'pdf',137:'png',255:'jpg'}[first];
  if(!ext||!ui.stillAdmin())return;
  if(current){
   const file=new File([data],'Comprovante.'+ext,{type:{pdf:'application/pdf',png:'image/png',jpg:'image/jpeg'}[ext]});
   return ui.openProof({file,id,owner:current.suggested_owner,payment:current.payment_id,caption:current.body,review:current.review,
    finish:async()=>{
     if(!ui.stillAdmin()||current.review)return;
     if(!(await call({action:'ack',id})).ok)throw Error('Confira as respostas.');
    }});
  }
  const a=document.createElement('a'),url=URL.createObjectURL(data);
  a.href=url;a.download='Anexo_Pontal.'+ext;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);return;
 }
 if(action==='wa-pilot'){
  if(!technical||!confirm('Enviar uma única mensagem de teste da Meta em inglês ao telefone do perfil técnico? Custo estimado de R$ 0,035. Nenhum dado de fatura será enviado.'))return;
  const {state}=await call({action:'pilot',confirm:true});
  ui.message(states[state]||'Confira o resultado no painel.');
 }
 if(action==='wa-stop'||action==='wa-stop-phone'){
  const phone=action==='wa-stop-phone'?document.getElementById('wa-stop-phone').value.replace(/\D/g,''):'';
  if(action==='wa-stop-phone'&&!/^(?:55)?[1-9]\d9\d{8}$/.test(phone))throw Error('Informe o celular cadastrado com DDD e nono dígito.');
  if(!confirm('Cancelar os avisos financeiros pelo WhatsApp '+(phone?'para o número '+phone:'para quem enviou esta resposta')+'? As faturas continuam no aplicativo.'))return;
  if(!(await call({action:'stop',confirm:true,...(phone?{phone}:{id})})).ok)throw Error('Confira o telefone cadastrado ou atualize o painel.');
  ui.message('Avisos cancelados.');
 }
 if(action==='wa-ack'||action==='wa-reviewed'){
  if(action==='wa-reviewed'&&!confirm('Conferiu a resposta e não há pedido de cancelamento? Isso encerra este atendimento e remove a pausa desta resposta.'))return;
  if(!(await call({action:'ack',id,decision:action==='wa-reviewed'?'not_opt_out':undefined})).ok)throw Error('Atualize a lista de respostas.');
 }
 const info=await call({action:'summary',month});
 if(!ui.stillAdmin())return;
 const html=waPanel(info,{technical,h,entries,brl});
 const panel=document.getElementById('wa-dashboard');
 if(panel)panel.innerHTML=html;
 else showModal('WhatsApp do Pontal','<div id="wa-dashboard">'+html+'</div>');
}

// A preferência pertence ao contato financeiro autenticado. O navegador não concede
// autorização por conta própria e não guarda a resposta como fonte de verdade.
export function preferenceText(pref,initial=false){
 const yes=pref.state==='yes',ask=pref.state==='ask';
 const last=/^[0-9]{4}$/.test(pref.last4)?pref.last4:'••••';
 const intro=ask?'Deseja receber pelo WhatsApp as faturas, os lembretes de vencimento e as confirmações de pagamento do Pontal?':
  yes?'Você autorizou o recebimento de faturas, lembretes de vencimento e confirmações de pagamento do Pontal.':
  'Você pode ativar o recebimento de faturas, lembretes de vencimento e confirmações de pagamento do Pontal.';
 return `<p>${intro}</p><p>Celular cadastrado com final <strong>${last}</strong>.</p>
 ${pref.paused?'<p>Os envios automáticos ainda estão desligados. Sua escolha ficará registrada.</p>':''}
 ${yes&&pref.review?'<p>Os avisos estão em pausa para conferência da administração.</p>':''}
 ${initial?'<p>Você pode mudar de ideia a qualquer momento em <strong>Faturas</strong>.</p>':''}
 <div class="actions" style="flex-wrap:wrap;gap:10px">
 ${yes?'':'<button type="button" data-choice="yes" class="btn primary" style="background:#087343;color:#fff">Sim, quero receber</button>'}
 ${ask||yes?'<button type="button" data-choice="no" class="btn outline">'+(yes?'Cancelar avisos':'Agora não')+'</button>':''}
 </div><div role="status" aria-live="polite"></div>`;
}
const offered=new Set();
export async function mountWaPreference({sb,session,owner,host,valid,showModal,hideModal,message}){
 const key=session+':'+(owner||'personal');
 if(!host&&offered.has(key))return;
 const request=async args=>{
  const {data,error}=await sb.rpc('pontal_wa_preference',args);
  if(error)throw error;
  return data;
 };
 const ready=()=>valid()&&(!host||host.isConnected);
 let pref;
 try{pref=await request({p_owner:owner});}
 catch{
  if(host&&ready()){host.parentElement.hidden=false;host.textContent='Não foi possível consultar os avisos pelo WhatsApp. Abra Faturas novamente para conferir.';}
  return;
 }
 if(!ready())return;
 if(!pref){offered.add(key);return;}
 if(!['ask','yes','no'].includes(pref.state))return;
 const draw=(root,initial)=>{
  root.innerHTML=preferenceText(pref,initial);
  let busy=false;
  for(const button of root.querySelectorAll('[data-choice]'))button.onclick=async()=>{
   if(busy||!ready()||!root.isConnected)return;
   busy=true;
   const choice=button.dataset.choice;
   for(const b of root.querySelectorAll('button'))b.disabled=true;
   const status=root.querySelector('[role=status]');
   status.textContent='Salvando…';
   try{
    const next=await request({p_owner:pref.owner,p_choice:choice,p_revision:pref.revision});
    if(!ready())return;
    if(!next||next.state!==choice)throw Error();
    const answer=choice==='yes'?'Autorização registrada.':pref.state==='yes'?'Avisos cancelados.':'Escolha registrada. Você pode mudar em Faturas.';
    pref=next;
    if(initial&&root.isConnected)hideModal();
    if(host&&host.isConnected)draw(host,false);
    message(answer);
   }catch{
    if(!ready()||!root.isConnected)return;
    status.textContent='Não foi possível confirmar a escolha. Abra Faturas novamente para consultar a preferência atual.';
    const retry=document.createElement('button');
    retry.type='button';retry.className='btn outline';retry.textContent='Conferir escolha';
    retry.onclick=async()=>{
     retry.disabled=true;
     try{
      const updated=await request({p_owner:pref.owner});
      if(!ready()||!root.isConnected)return;
      if(!updated)throw Error();
      pref=updated;
      if(initial&&pref.state!=='ask'){hideModal();if(host)draw(host,false);message('Preferência atualizada. Confira em Faturas.');}
      else draw(root,initial);
     }catch{retry.disabled=false;}
    };
    status.append(retry);
   }
  };
 };
 if(host){host.parentElement.hidden=false;draw(host,false);}
 if(pref.state!=='ask'){offered.add(key);return;}
 if(offered.has(key)||offered.has(session+':'+pref.owner)||document.hidden||
    document.querySelector('[role="dialog"],dialog[open],form[data-dirty="true"]'))return;
 offered.add(key);offered.add(session+':'+pref.owner);
 showModal('Avisos pelo WhatsApp','<div id="wa-first" tabindex="-1"></div>');
 const panel=document.querySelector('#wa-first');
 if(panel){draw(panel,true);panel.focus({preventScroll:true});}
}
if(typeof window!=='undefined')window.addEventListener('pontal-signout',()=>offered.clear());
