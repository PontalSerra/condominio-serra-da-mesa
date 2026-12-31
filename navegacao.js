const dateFmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const localInput=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});

export function navigationView({plans=[],accepts_alerts=false},{h,demo=false,portrait=()=>''}){
 const active=plans.some(p=>p.mine&&!p.returned_at);
 return `<section class="card"><div class="sect"><h2>Plano de navegação</h2>
 ${active?'':`<button class="btn primary" data-action="navigation-depart">Registrar saída</button>`}</div>
 ${plans.map(p=>`<article class="community-item"><div class="sect"><strong>${h(p.vessel)}</strong>
 <span class="pill ${p.returned_at?'green':p.late?'red':'yellow'}">${p.returned_at?'Volta confirmada':p.late?'Retorno não confirmado':'Em navegação'}</span></div>
 ${p.mine?'':`<p class="owner-identity">${portrait(p)}${h(p.owner||'Morador')}</p>`}
 <p>${h(p.destination)} · ${p.aboard} a bordo<br>
 ${p.departed_at?'Saída em '+h(dateFmt.format(new Date(p.departed_at)))+'<br>':''}Volta prevista para ${h(dateFmt.format(new Date(p.expected_at)))}${p.returned_at?'<br>Volta confirmada em '+h(dateFmt.format(new Date(p.returned_at))):''}</p>
 ${p.recipients?.length?`<details><summary>Quem será avisado</summary><ul class="linked-people">${p.recipients.map(person=>`<li class="owner-identity">${portrait(person)}${h(person.name)}</li>`).join('')}</ul></details>`:''}
 ${p.mine&&!p.returned_at?`<button class="btn primary" data-action="navigation-return" data-id="${h(p.id)}">Já voltei</button>`:''}</article>`).join('')||'<p>Registre sua saída de barco e confirme a volta pelo app.</p>'}
 ${demo?'':`<details><summary>Receber avisos pelo WhatsApp</summary><p>Quando o WhatsApp do condomínio estiver conectado, os avisos usarão seu telefone cadastrado. Você também poderá consultar os avisos pelo app.</p>
 <button class="btn outline" data-action="navigation-opt" data-id="${accepts_alerts?'off':'on'}">${accepts_alerts?'Parar de receber':'Aceito receber avisos'}</button></details>`}
 <p class="mini muted">Aviso comunitário. Em emergência, acione os canais oficiais de socorro.</p></section>`;
}

export function navigationForm(contacts,{h,portrait=()=>''}){
 const expected=localInput.format(new Date(Date.now()+2*3600000)).replace(' ','T');
 return `<form id="navigation-depart-form"><div class="form-grid">
 <label class="field">Barco<input name="vessel" minlength="2" maxlength="80" required></label>
 <label class="field">Destino ou direção<input name="destination" minlength="2" maxlength="180" required></label>
 <label class="field">Pessoas a bordo<input name="aboard" type="number" min="1" max="99" value="1" required></label>
 <label class="field">Previsão de volta (hora do Pontal)<input name="expected_at" type="datetime-local" value="${h(expected)}" required></label></div>
 <fieldset class="gps-choose">
 <label><input name="gps" type="checkbox"> Gravar trajeto por GPS</label>
 <p class="mini muted">Opcional. Mantenha o Pontal aberto e a tela acesa. Se bloquear a tela ou trocar de app, pode haver falhas na trilha.</p>
 <div data-gps-options hidden>
 <label class="field">Quem pode ver o trajeto?
 <select name="gpsMode">
 <option value="private">Somente eu</option>
 <option value="live">Contatos indicados durante o passeio</option>
 <option value="late">Contatos indicados só se eu atrasar</option>
 </select></label>
 <p class="mini">O histórico e os pontos de pesca ficam neste aparelho. Apagar os dados do app pode removê-los.</p>
 <p class="mini" data-gps-consent hidden>O trajeto, incluindo as paradas, será enviado ao Pontal desde a saída, mesmo se você escolher “só se eu atrasar”. Os contatos abaixo poderão vê-lo no app no período escolhido, até a confirmação da volta, a revogação ou 24 horas após a previsão. O envio depende de internet. Os nomes e marcadores de pesca ficam privados.</p>
 </div></fieldset>
 <details class="navigation-contacts"><summary>Quem avisar se eu atrasar</summary>
 <p class="mini muted">Selecione quem combinou acompanhar a sua volta.</p>
 <div class="navigation-contact-list">${contacts.map(p=>`<label><input type="checkbox" name="contact" value="${h(p.id)}"> ${portrait(p)}<span>${h(p.name)}</span></label>`).join('')||'<p class="mini muted">Nenhum outro morador cadastrado.</p>'}</div></details>
 <button class="btn primary" type="submit">Registrar saída</button></form>`;
}
