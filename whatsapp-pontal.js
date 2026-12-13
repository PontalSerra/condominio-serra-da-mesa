const labels={invoice:'Faturas',reminder:'Lembretes',payment:'Pagamentos',pilot:'Teste'};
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
 ${m.attachment?`<button class="btn primary" data-action="wa-media" data-id="${h(m.event_id)}">Baixar ${m.attachment==='application/pdf'?'PDF':'imagem'}</button><p class="mini">Até 5 MB. Disponível por até 7 dias ou até marcar como atendida. Confira o extrato antes de registrar o pagamento.</p>`:''}
 <div class="actions"><a class="btn outline" href="https://wa.me/${encodeURIComponent(m.phone)}" rel="noopener noreferrer" target="_blank">Abrir WhatsApp do aparelho</a><button class="btn light" data-action="wa-ack" data-id="${h(m.event_id)}">Marcar como atendida</button></div></div>`).join('')||'<p>Nenhuma resposta pendente.</p>'}
 <details><summary>Como funcionam os avisos</summary><p>${info.enabled?'O responsável financeiro pode enviar AUTORIZO PONTAL pelo número cadastrado.':'Os avisos de fatura, vencimento e pagamento estão desligados.'} Para cancelar, envie SAIR ao WhatsApp do Pontal.</p></details></section>`;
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
 if(action==='wa-media'){
  const {data,error}=await sb.functions.invoke('whatsapp-batch',{body:{action:'media',id}});
  if(!ui.stillAdmin())return;
  if(error||!(data instanceof Blob)||!data.size)throw Error('Anexo indisponível. Confira o prazo, o formato e o limite de 5 MB.');
  const first=new Uint8Array(await data.slice(0,1).arrayBuffer())[0];
  const ext={37:'pdf',137:'png',255:'jpg'}[first];
  if(!ext||!ui.stillAdmin())return;
  const a=document.createElement('a'),url=URL.createObjectURL(data);
  a.href=url;a.download='Anexo_Pontal.'+ext;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);return;
 }
 if(action==='wa-pilot'){
  if(!technical||!confirm('Enviar uma única mensagem de teste da Meta em inglês ao telefone do perfil técnico? Custo estimado de R$ 0,035. Nenhum dado de fatura será enviado.'))return;
  const {state}=await call({action:'pilot',confirm:true});
  ui.message(states[state]||'Confira o resultado no painel.');
 }
 if(action==='wa-ack'&&!(await call({action:'ack',id})).ok)throw Error('Atualize a lista de respostas.');
 const info=await call({action:'summary',month});
 if(!ui.stillAdmin())return;
 const html=waPanel(info,{technical,h,entries,brl});
 const panel=document.getElementById('wa-dashboard');
 if(panel)panel.innerHTML=html;
 else showModal('WhatsApp do Pontal','<div id="wa-dashboard">'+html+'</div>');
}
