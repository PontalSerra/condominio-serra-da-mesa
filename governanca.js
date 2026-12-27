import {institutionalMark} from './marca-documentos.js';
import { fillGovernancePortraits } from './conselho-inicial.js';
import { PORTRAITS_BUCKET } from './cadastro-pessoal.js';
import { STATUTE_HASH, STATUTE_TEXT } from './estatuto-texto.js';
import { reviewQueue } from './roteiro.js';
import { councilApprovalCount } from './carimbos-conselho.js';

export const STATUTE_PDF = './assets/Estatuto_Pontal_da_Serra.pdf';

const results = {
  approved: 'Aprovado',
  rejected: 'Não aprovado',
  no_quorum: 'Quórum insuficiente',
  consulted: 'Consulta encerrada',
};
const statuteVoteLabels = { yes: 'Aprovo integralmente', no: 'Não aprovo' };
const voteLabels = { yes: 'A favor', no: 'Contra', abstain: 'Abstenção' };
const field = (label, markup) => `<label class="field"><span>${label}</span>${markup}</label>`;
const button = (action, label, id = '') => `<button type="button" class="btn outline" data-action="${action}" data-id="${id}">${label}</button>`;
const submit = label => `<button type="submit" class="btn primary">${label}</button>`;

export function mountGovernancePortraits(host, client) {
  if (!host) return;
  const council = host.querySelector('pontal-initial-council');
  const calendar = host.querySelector('pontal-official-election-link');
  calendar?.addEventListener('elections-loaded', event => {
    const state = transitionNotice(host.dataset.day, Boolean(council?.hasAttribute('current-council')), event.detail);
    host.querySelector('[data-transition-note]').innerHTML = state.html;
    for (const key of ['deputy','council']) {
      council?.toggleAttribute('interim-' + key,state[key]);
      if (!state[key]) council?.querySelector('[data-interim="' + key + '"]')?.remove();
    }
  }, {once:true});
  let request = 0;
  const reload = async () => {
    const current = ++request;
    try {
      const { data, error } = await client.rpc('pontal_management_portraits');
      if (error || !host.isConnected || request !== current) return;
      const paths = [...new Set(data.map(item => item.photo_path))];
      const links = paths.length ? await client.storage.from(PORTRAITS_BUCKET).createSignedUrls(paths, 300) : {};
      if (!host.isConnected || request !== current) return;
      const urls = new Map((links.data ?? []).map(row => [row.path, row.signedUrl]));
      const portraits = new Map(data.map(item => [item.person_key, urls.get(item.photo_path)]));
      for (const term of host.querySelectorAll('#management-terms > article, #management-terms > details')) fillGovernancePortraits(term, portraits);
      council?.setPortraits(portraits);
    } catch {
      // Continue mostrando os nomes e os espaços reservados quando as fotos estiverem indisponíveis.
    }
  };
  if (council) {
    council.reloadPortraits = reload;
  }
  void reload();
}

function termPerson(name, key, h, lot = '') {
  return `<li class="owner-identity management-person">
    <span class="management-portrait" data-management-portrait="${h(key)}"><span class="portrait-placeholder mini">Sem foto</span></span>
    <span><strong>${h(name)}</strong>${lot ? `<small>Lote ${h(lot)}</small>` : ''}</span>
  </li>`;
}

export function statuteLink() {
  return `<a class="btn outline" href="${STATUTE_PDF}" target="_blank" rel="noopener">Abrir Estatuto (PDF)</a>`;
}

function openNow(item) {
  return !item.closed_at && Date.parse(item.ends_at) > Date.now();
}

function resultText(item, h) {
  const totals = item.result;
  if (!totals) return openNow(item) ? 'Em andamento' : 'Prazo encerrado. Aguardando apuração.';
  return `${results[totals.status]} · ${h(totals.yes)} a favor · ${h(totals.no)} contra · ${h(totals.abstain)} abstenções · ${h(totals.present)} de ${h(totals.eligible)} participantes`;
}

function deliberationCard(item, { h, fmtDate, admin, represented = false, hideOwnVote = false }) {
  const id = h(item.id);
  const open = openNow(item);
  const title = item.kind === 'poll' ? 'Enquete consultiva' : item.title;
  return `<article class="community-item">
    <h3>${h(title)}</h3>
    <p class="community-text">${h(item.kind === 'poll' ? item.title + '\n' + item.body : item.body)}</p>
    <details><summary>Convocação e regras</summary><p class="community-text">${h(item.notice)}</p>
      <p>Prazo: ${h(new Date(item.ends_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }))} (Brasília).
      ${item.kind === 'poll' ? '' : `Mínimos registrados: ${h(item.minimum_present)} participações e ${h(item.minimum_yes)} manifestações favoráveis.`}</p>
    </details>
    <p><strong>${resultText(item, h)}</strong></p>
    ${item.minutes_ref ? `<p>Ata: ${h(item.minutes_ref)}</p>` : ''}
    ${item.effective_on ? `<p>Vigência registrada: ${h(fmtDate(item.effective_on))}</p>` : ''}
    ${!hideOwnVote&&open&&!item.my_seats?.length?`<p class="note">${represented?'Seu cadastro indica outra pessoa para representar o grupo.':'Esta conta tem acesso para consulta nesta votação.'} Em caso de dúvida, peça à administração a conferência do lote e do representante. Não informe sua escolha.</p>`:''}
    ${hideOwnVote ? '' : item.my_seats.map(seat => seat.receipt
      ? `<p>${h(seat.name)} · ${h(voteLabels[seat.vote])} · Comprovante <code>${h(seat.receipt)}</code></p>`
      : open ? button('govvote', `Registrar manifestação — ${h(seat.name)}`, id + ':' + h(seat.owner_id)) : '').join('')}
    ${admin && item.statute_objections?.length ? `<details><summary>Justificativas registradas · área administrativa</summary>
      ${item.statute_objections.map(entry => `<p class="community-text"><strong>${h(entry.name)}</strong> · ${h(entry.reason)}</p>`).join('')}</details>` : ''}
    <div class="actions">
    ${admin && open && item.assisted_seats.length ? button('govassisted', 'Registrar manifestação recebida por outro meio', id) : ''}
    ${admin && !item.closed_at ? button('govclose', 'Encerrar e apurar', id) : ''}
    </div>
  </article>`;
}

export function statuteSeat(item, demo = false) {
  if (!item || (!demo && item.document_hash !== STATUTE_HASH) || item.my_seats.length !== 1) return null;
  return item.my_seats[0];
}

export function mountStatuteIndex(host) {
  const index = host?.querySelector('[data-statute-index]');
  if (!index) return;
  const menu = index.querySelector('nav');
  menu.replaceChildren();
  for (const heading of host.querySelectorAll('.statute-text > h3')) {
    const match = heading.textContent.match(/^(CAPÍTULO|ANEXO) ([IVXLCDM]+)\s*[-–—]\s*(.+)$/u);
    if (!match) continue;
    const [, type, number, title] = match;
    const topic = title.replace(/^D[AO]S? /, '').toLocaleLowerCase('pt-BR');
    const button = host.ownerDocument.createElement('button');
    button.type = 'button';
    button.dataset.entry = '';
    button.textContent = `${type === 'ANEXO' ? 'Anexo ' : ''}${number} · ${topic.charAt(0).toLocaleUpperCase('pt-BR')}${topic.slice(1)}`;
    button.onclick = () => {
      index.open = false;
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'start'});
    };
    menu.append(button);
  }
  index.hidden = !menu.childElementCount;
}

function statuteView(items, available, { h, fmtDate, admin, demo, today }) {
  const current = items.find(item => !item.closed_at);
  const approved = items.find(item => item.result?.status === 'approved');
  const open = current && openNow(current);
  const seat = statuteSeat(current || items[0], demo);
  const status = open ? 'Votação aberta'
    : current ? 'Prazo encerrado. Aguardando apuração.'
    : approved && approved.effective_on <= today ? 'Estatuto em vigor'
    : approved ? 'Estatuto aprovado · aguardando vigência'
    : 'Aguardando abertura da votação';
  const action = !available ? '<p class="note">A votação depende da atualização do banco.</p>'
    : seat?.receipt ? `<p role="status">Voto registrado. <strong>${statuteVoteLabels[seat.vote]}</strong></p>
      <p class="mini">Comprovante <code>${h(seat.receipt)}</code></p>`
    : open && seat ? `<div class="actions">
      <button type="button" class="btn primary" data-action="govstatuteapprove" data-id="${h(current.id)}">Aprovo integralmente</button>
      ${button('govstatutedecline', 'Não aprovo', h(current.id))}
      </div>`
    : open ? '<p class="note">A votação está disponível para a conta habilitada de cada titular.</p>' : '';
  return `<section class="card statute-panel">
    <div class="sect no-print"><div><h2>Estatuto do Pontal da Serra</h2><p>${status}</p></div>
      <div class="actions">${statuteLink()}<a class="btn outline" href="${STATUTE_PDF}" download>Baixar PDF do Estatuto</a></div></div>
    <details class="no-print" data-statute-index hidden><summary>Índice por assunto</summary>
      <nav class="service-grid" aria-label="Capítulos e anexos do Estatuto"></nav></details>
    <article class="statute-text" lang="pt-BR" aria-label="Texto integral do Estatuto">${institutionalMark}${STATUTE_TEXT}</article>
    <div class="statute-actions no-print">
      ${open ? `<p>Aprovação com ${h(current.minimum_yes)} de ${h(current.eligible)} votos habilitados.</p>` : ''}
      ${action}
      ${admin && available ? `<details><summary>Gerenciar votação</summary>
        ${!approved && !current ? button('govopen', 'Abrir votação', 'statute') : ''}
        ${items.map(item => deliberationCard(item, { h, fmtDate, admin, hideOwnVote: true })).join('')}
      </details>` : ''}
    </div>
  </section>`;
}

export function transitionNotice(today, hasCouncil, elections = []) {
  const elected = (office, year) => elections.some(e => e.office === office && e.assemblyDay >= year + '-01-01' && e.assemblyDay <= today);
  const council = !hasCouncil && today < '2028-01-01' && !elected('council', 2027);
  const deputy = today < '2029-01-01' && !elected('syndic', 2028);
  const text = council && deputy
    ? 'O síndico exerce seu mandato regular. Apenas nesta transição, ele indica o subsíndico e os conselheiros fiscais até as respectivas eleições.'
    : council ? 'O síndico indica temporariamente os conselheiros fiscais até a próxima eleição do Conselho.'
    : 'O síndico indica temporariamente o subsíndico até a próxima eleição.';
  const html = council || deputy ? `<aside class="note" aria-label="Composição da gestão">
    <strong>As eleições ocorrem em anos alternados</strong>
    <p>${text}</p>
    ${council ? '<div><strong>Fim de 2027</strong> · Eleição prevista para os conselheiros fiscais.</div>' : ''}
    ${deputy ? '<div><strong>Fim de 2028</strong> · Eleição prevista para síndico e subsíndico.</div>' : ''}
  </aside>` : '';
  return {council, deputy, html};
}

export function governanceView(view, data, opts) {
  const { h, fmtDate, admin, demo, today, brl } = opts;
  const entries = data.deliberations || [];
  const notice = !data.available ? '<p class="note">Os registros dependem da atualização do banco.</p>' : '';
  if (view === 'estatuto') {
    return statuteView(entries.filter(item => item.kind === 'statute'), data.available, opts);
  }
  if (view === 'gestao') {
    const terms = data.terms || [];
    const current = t => t.starts_on <= today && today < t.ends_on;
    const adminTeam = admin && data.available;
    const elections = demo ? '' : '<pontal-official-election-link hidden><a class="btn outline" href="eleicoes.html">Eleições</a></pontal-official-election-link>';
    const renderTerm = (term, syndic) => `<article class="community-item">
      <h3>${syndic ? 'Síndico' : 'Conselho Fiscal'}${current(term) ? ' · Mandato vigente' : term.starts_on > today ? ' · Futuro' : ' · Encerrado'}</h3>
      ${syndic ? `<ul class="management-people" aria-label="Síndico">${termPerson(term.syndic, `term:${term.id}:0`, h, term.syndic_lot_number)}</ul>` :
       `<ul class="management-people" aria-label="Conselho Fiscal">${term.council.map((name, index) => termPerson(name, `term:${term.id}:${index + 1}`, h)).join('')}</ul>`}
      <details><summary>Datas e ata do mandato</summary><p>${h(fmtDate(term.starts_on))} a ${h(fmtDate(termLastDay(term.ends_on)))}</p>
      ${syndic && term.my_syndic_term ? '<p class="mini">Sua conta está vinculada a este mandato como síndico.</p>' : ''}
      <p>Ata de eleição: ${h(term.minutes_ref)}</p></details></article>`;
    const mandate = terms.find(t => current(t) && t.kind !== 'council');
    const council = terms.find(t => current(t) && t.kind !== 'syndic');
    const transition = transitionNotice(today, Boolean(council));
    const other = terms.flatMap(t => [
      t !== mandate && t.kind !== 'council' ? renderTerm(t,true) : '',
      t !== council && t.kind !== 'syndic' ? renderTerm(t,false) : ''
    ]).join('');
    const board=opts.board||'';
    return `${opts.councilFirst?board:''}<section class="card" id="management-team" data-day="${h(today)}"><div class="sect"><h2>Gestão do condomínio</h2>
      ${elections}</div>${notice}
      <div data-transition-note>${transition.html}</div>
      <div id="management-terms">
      ${mandate ? renderTerm(mandate,true) : '<h3>Síndico</h3><p>Em aberto</p>'}
      ${!demo && data.available ? `<pontal-initial-council${adminTeam ? ' manage' : ''}${council ? ' current-council' : ''}${transition.deputy ? ' interim-deputy' : ''}${transition.council ? ' interim-council' : ''}></pontal-initial-council>` : ''}
      ${council ? renderTerm(council,false) : ''}
      ${other ? `<details><summary>Outros mandatos</summary>${other}</details>` : ''}
      </div>
      ${adminTeam ? `<div class="actions">${button('govterm', 'Cadastrar síndico', 'syndic')}${button('govterm', 'Registrar mandato do Conselho Fiscal', 'council')}</div>` : ''}

      </section>${opts.councilFirst?'':board}
      <section class="card"><div class="sect"><h2>Demonstrativos mensais</h2>
      ${admin && data.available ? button('govcash', 'Publicar demonstrativo') : ''}</div>
      <p>Resumo do caixa. Os comprovantes ficam disponíveis para consulta com a administração.</p>
      ${(data.cash_reports || []).map(report => `<article class="community-item">
       <h3>${h(report.period_id.split('-').reverse().join('/'))}</h3>
       <p>Saldo inicial: ${brl(report.opening)} · Receitas: ${brl(report.receipts)} · Despesas pagas: ${brl(report.paid)}.
       <strong>Saldo final: ${brl(Number(report.opening) + Number(report.receipts) - Number(report.paid))}</strong></p>
       ${report.notes ? `<p class="community-text">${h(report.notes)}</p>` : ''}
       <small>Publicado em ${h(fmtDate(report.created_at))}</small></article>`).join('') || '<p>Nenhum demonstrativo publicado.</p>'}
      </section>
      `;
  }

  const projects = entries.filter(item => item.kind !== 'statute');
  const sections = [
    ['Apresentados e em votação', projects.filter(openNow)],
    ['Aguardando apuração', projects.filter(item=>!item.closed_at&&!openNow(item))],
    ['Projetos aprovados', projects.filter(item => item.result?.status === 'approved')],
    ['Outros resultados', projects.filter(item => item.closed_at && item.result?.status !== 'approved')],
  ];
  return `<section class="card"><div class="sect"><h2>Projetos e enquetes</h2>
    <div class="actions">${admin && data.available ? button('govopen', 'Apresentar projeto', 'project') + button('govopen', 'Nova enquete', 'poll') : ''}</div></div>
    ${notice}${demo ? '<p class="note">Registros de demonstração salvos neste navegador.</p>' : ''}
    ${sections.map(([title, items]) => `<h3>${title}</h3>${items.length ? (title==='Aguardando apuração'?(admin?'<p>Confira a ata e use Encerrar e apurar em cada proposta.</p>':'<p>A administração deve encerrar a contagem e publicar o resultado.</p>'):'')+items.map(item => deliberationCard(item, opts)).join('') : '<p class="muted">Nenhum registro.</p>'}`).join('')}</section>`;
}

export function reviewDecisionContext(reviews, audits, id) {
  const group = reviewQueue(reviews, audits).find(row => row.versions[0].id === id);
  const review = group?.versions[0];
  if (review?.can_review !== true || review.current !== true || review.closed) {
    throw Error('Planilha indisponível para decisão. Confira a versão atual no painel do Conselho.');
  }
  const {month, versions, audit} = group;
  const heading = `Competência ${month.split('-').reverse().join('/')} · Versão ${versions.length}`;
  const returns = review.decisions.filter(d => d.decision === 'return').length;
  const warnings = !audit || audit.issues > 0 || audit.exceptions > 0;
  const pending = !review.can_audit ? 'Conferência dos cálculos indisponível para esta conta.'
    : !audit ? 'Pendências ainda não verificadas. Use “Conferir cálculos” no painel do Conselho.'
    : !warnings ? 'A conferência não identificou pendências nesta versão.'
    : `Pontos a conferir na planilha e nos dados: ${audit.issues}. Diferenças em relação à regra geral: ${audit.exceptions}.`;
  return {id, month, version:versions.length, heading, returns, warnings, pending, approvals:councilApprovalCount(review)};
}

export function reviewDecisionPrompt(subject, fields, displayed) {
  if (displayed.reviewId !== subject.id || fields.entry !== subject.id || displayed.period !== subject.month || displayed.version !== String(subject.version)) {
    throw Error('A versão da planilha mudou. Volte ao painel do Conselho e confira a versão atual.');
  }
  if (!['approve','return'].includes(fields.decision)) throw Error('Escolha a decisão do Conselho.');
  const returning = fields.decision === 'return';
  if (returning && !fields.note?.trim()) throw Error('Indique o item e o ajuste necessário para a devolução.');
  const action = returning ? 'Devolver a planilha para ajuste' : 'Aprovar a planilha';
  return `${action}?\n${subject.heading}\n\n${subject.pending}\n\nSua decisão será registrada uma única vez nesta versão.`;
}

export function bindReviewDecision(form) {
  const {decision, note} = form.elements;
  const validate = () => note.setCustomValidity(note.required && !note.value.trim() ? 'Indique o item e o ajuste necessário.' : '');
  const update = () => {
    const returning = decision.value === 'return';
    note.required = returning;
    validate();
    form.querySelector('[data-review-note]').textContent = returning ? 'Ajuste necessário (obrigatório)' : 'Observação (opcional)';
    form.querySelector('[type=submit]').textContent = returning ? 'Devolver para ajuste' : decision.value === 'approve' ? 'Aprovar planilha' : 'Registrar decisão';
  };
  decision.addEventListener('change', update);
  note.addEventListener('input', validate);
  update();
}

export function governanceForm(action, subject, { h, accounts = [], syndicLots = [], terms = [], today = new Date().toISOString().slice(0, 10) }) {
  if (action === 'govopen') {
    const statute = subject === 'statute', poll = subject === 'poll';
    return `<form id="governance-form" data-operation="open">
      <input name="kind" type="hidden" value="${h(subject)}">
      ${statute ? `<p>O registro abrange o texto integral. A aprovação exige o voto favorável de pelo menos dois terços dos titulares habilitados.</p>${statuteLink()}` :
        field('Título', '<input name="title" required maxlength="160">') +
        field(poll ? 'Pergunta e contexto' : 'Descrição, valor, custeio e prazo, quando aplicáveis', '<textarea name="body" required maxlength="12000" rows="4"></textarea>')}
      ${field('Convocação, pauta, local ou link e meio alternativo', '<textarea name="notice" required maxlength="4000" rows="3"></textarea>')}
      ${statute ? '<label class="field"><span><input name="electorate_checked" type="checkbox" required> Conferi o cadastro de todos os proprietários</span></label>' : ''}
      ${field('Fim do prazo (horário de Brasília)', '<input name="ends_at" type="datetime-local" required>')}
      ${statute || poll ? '' : field('Mínimo de participantes', '<input name="minimum_present" type="number" min="1" required>') +
        field('Mínimo de votos favoráveis conforme a convocação', '<input name="minimum_yes" type="number" min="1" required>')}
      ${submit(statute ? 'Abrir registro' : 'Abrir consulta')}</form>`;
  }
  if (action === 'govterm') {
    const options = '<option value="">Selecione uma pessoa</option>' + accounts
      .map(user => `<option value="${h(user.id)}">${h(user.label)}</option>`).join('');
    const syndicOptions = syndicLots.map(lot => `<optgroup label="Lote ${h(lot.number)}">${lot.accounts
      .map(user => `<option value="${h(lot.id)}:${h(user.id)}">Lote ${h(lot.number)} · ${h(user.label)}</option>`).join('')}</optgroup>`).join('');
    const council = subject === 'council';
    const next = suggestedTermYear(subject, terms, today);
    return `<form id="governance-form" data-operation="term">
      <input name="kind" type="hidden" value="${council ? 'council' : 'syndic'}">
      <p>Mandato do ${council ? 'Conselho Fiscal' : 'síndico'} por dois anos, de 1º de janeiro a 31 de dezembro do segundo ano. A posse do outro órgão ocorre em ano alternado.</p>
      ${council ? [1, 2, 3].map(n => field(`${n}º conselheiro`, `<select name="account_${n}" required>${options}</select>`)).join('') :
        field('Síndico e lote', `<select name="syndic_link" required><option value="">Selecione uma pessoa e o lote</option>${syndicOptions}</select>`)}
      ${field('Ano da posse em 1º de janeiro', `<input name="start_year" type="number" min="2000" max="9997" value="${next??''}" required>`)}
      ${council ? '<input name="approval_required" type="hidden" value="2"><p>O fechamento exige aprovação de dois dos três conselheiros.</p>' : ''}
      ${field('Ata de eleição', '<input name="minutes_ref" required maxlength="500">')}${submit('Registrar mandato')}</form>`;
  }
  if (action === 'govcash') {
    return `<form id="governance-form" data-operation="cash">
      <input type="hidden" name="period_id" value="${h(subject.period_id)}">
      <p>Competência ${h(subject.period_id.split('-').reverse().join('/'))}. Confira os valores com os relatórios e os comprovantes antes de publicar.</p>
      ${subject.unified?'<p>Conta única com energia solar. Os valores vêm do Caixa. Confira o extrato antes de divulgar.</p>':''}
      ${field('Saldo inicial (R$)', `<input name="opening" type="number" step="0.01" value="${h(subject.opening??'')}" ${subject.unified?'readonly':''} required>`)}
      ${field('Total efetivamente recebido (R$)', `<input name="receipts" type="number" min="0" step="0.01" value="${h(subject.receipts)}" ${subject.unified?'readonly':''} required>`)}
      ${field('Total efetivamente pago (R$)', `<input name="paid" type="number" min="0" step="0.01" value="${h(subject.paid??'')}" ${subject.unified?'readonly':''} required>`)}
      ${field('Observações e como consultar os comprovantes', '<textarea name="notes" maxlength="1500"></textarea>')}
      ${submit('Publicar demonstrativo')}</form>`;
  }
  if (action === 'govreviewdecision') {
    return `<form id="governance-form" data-operation="review" data-review-id="${h(subject.id)}" data-period="${h(subject.month)}" data-version="${h(subject.version)}">
      <input type="hidden" name="entry" value="${h(subject.id)}">
      <strong>${h(subject.heading)}</strong>
      <div>Aprovações: ${subject.approvals} de 3 · Devoluções: ${subject.returns}. O fechamento exige duas aprovações.</div>
      <div class="note${subject.warnings ? ' alert' : ''}">${h(subject.pending)}</div>
      ${field('Decisão', '<select name="decision" required><option value="">Escolha</option><option value="approve">Aprovar planilha</option><option value="return">Devolver para ajuste</option></select>')}
      <label class="field"><span data-review-note>Observação (opcional)</span><textarea name="note" rows="3" maxlength="1500" aria-describedby="review-guidance"></textarea></label>
      <div id="review-guidance">Para devolver, informe o item e o que o síndico precisa corrigir. A decisão não fecha o mês nem emite faturas.</div>
      ${submit('Registrar decisão')}</form>`;
  }
  if (action === 'govstatutedecline') {
    return `<form id="governance-form" data-operation="statute-decline">
      <input type="hidden" name="entry" value="${h(subject)}">
      ${field('Justificativa', '<textarea name="reason" maxlength="2000" rows="4" required></textarea>')}
      ${submit('Registrar meu voto contrário')}</form>`;
  }
  const { item, owner } = subject;
  const statute = item.kind === 'statute';
  const hiddenId = `<input type="hidden" name="entry" value="${h(item.id)}">`;
  if (action === 'govclose') {
    return `<form id="governance-form" data-operation="close">${hiddenId}
      <h3>Confira o que os moradores verão</h3>
      <strong>${h(item.title)}</strong><p class="community-text">${h(item.body||'')}</p>
      <p>O resultado será calculado ao encerrar. A referência da ata ficará visível para quem consulta esta proposta. Os votos individuais ficam fora deste resumo.</p>
      ${field('Referência à ata', `<input name="minutes" maxlength="500" ${item.kind === 'poll' ? '' : 'required'}>`)}
      ${statute ? field('Data de vigência registrada em ata, se o Estatuto for aprovado', '<input name="effective" type="date">') : ''}
      ${submit('Apurar e guardar resultado')}</form>`;
  }
  const assisted = action === 'govassisted';
  return `<form id="governance-form" data-operation="ballot">${hiddenId}
    <p>${h(item.title)}</p>
    ${assisted ? field('Titular', `<select name="owner" required><option value="">Escolha</option>
      ${item.assisted_seats.map(seat => `<option value="${h(seat.owner_id)}">${h(seat.name)}</option>`).join('')}</select>`)
      : `<input type="hidden" name="owner" value="${h(owner)}">`}
    ${field('Manifestação', `<select name="vote" required><option value="">Escolha</option>
      <option value="yes">${statute ? 'Aceitar o texto integral' : 'A favor'}</option>
      <option value="no">${statute ? 'Não aceitar' : 'Contra'}</option>
      ${statute ? '' : '<option value="abstain">Abstenção</option>'}</select>`)}
    ${field(statute ? 'Justificativa por escrito, obrigatória se não aceitar' : 'Observação (opcional)', '<textarea name="reason" maxlength="2000"></textarea>')}
    ${assisted ? field('Referência ao registro escrito ou à ata', '<input name="evidence" required maxlength="500">') : ''}
    ${submit('Confirmar manifestação')}</form>`;
}

export function demoGovernance(data, owners, operation, input) {
  if (operation === 'cash') {
    data.cash_reports = [{...input,created_at:new Date().toISOString()},...(data.cash_reports || []).filter(r=>r.period_id!==input.period_id)];
    return;
  }
  const entries = data.deliberations ??= [];
  const terms = data.terms ??= [];
  if (operation === 'term') {
    validateTerm(input, terms);
    const council = input.kind === 'council' ? [input.member_1, input.member_2, input.member_3].map(s => s.trim()) : [];
    terms.unshift({ ...input, council });
    return;
  }
  if (operation === 'open') {
    const seats = owners.map(o => ({ owner_id: o.id, name: o.name }));
    const statute = input.kind === 'statute';
    const poll = input.kind === 'poll';
    const minYes = statute ? Math.ceil(2 * seats.length / 3) : poll ? 1 : Number(input.minimum_yes);
    const minPresent = statute ? minYes : poll ? 1 : Number(input.minimum_present);
    if (!seats.length || minYes < 1 || minYes > seats.length || minPresent < 1 || minPresent > seats.length) throw Error('Confira os mínimos em relação aos titulares cadastrados.');
    if (Date.parse(input.ends_at) <= Date.now()) throw Error('Informe um encerramento futuro.');
    entries.unshift({ ...input, id: crypto.randomUUID(), eligible: seats.length, minimum_yes: minYes, minimum_present: minPresent,
      title: statute ? 'Estatuto do Pontal da Serra' : input.title,
      body: statute ? 'Aceitação do texto integral do Estatuto.' : input.body,
      assisted_seats: seats, my_seats: statute ? seats.slice(0, 1).map(seat => ({...seat})) : [], ballots: [] });
    return;
  }
  const item = entries.find(d => d.id === input.entry);
  if (!item || item.closed_at) throw Error('Registro indisponível.');
  if (operation === 'ballot') {
    if (!openNow(item) || !item.assisted_seats.some(s => s.owner_id === input.owner)) throw Error('Manifestação indisponível.');
    if (item.kind === 'statute' && input.vote === 'no' && !input.reason.trim()) throw Error('Informe a justificativa por escrito.');
    item.ballots.push(input.vote);
    const personal = item.my_seats.find(seat => seat.owner_id === input.owner);
    if (personal) Object.assign(personal, {vote:input.vote, receipt:crypto.randomUUID()});
    item.assisted_seats = item.assisted_seats.filter(s => s.owner_id !== input.owner);
    return;
  }
  const yes = item.ballots.filter(v => v === 'yes').length;
  const no = item.ballots.filter(v => v === 'no').length;
  const present = item.ballots.length;
  if (openNow(item) && present < item.eligible) throw Error('Aguarde o prazo ou a manifestação de todos.');
  const status = item.kind === 'poll' ? 'consulted' : present < item.minimum_present ? 'no_quorum'
    : yes >= item.minimum_yes && yes > no ? 'approved' : 'rejected';
  if (item.kind === 'statute' && status === 'approved' && !input.effective) throw Error('Informe a data de vigência.');
  item.result = { yes, no, present, abstain: present - yes - no, eligible: item.eligible, status };
  item.minutes_ref = input.minutes;
  item.effective_on = status === 'approved' ? input.effective : null;
  item.closed_at = new Date().toISOString();
}

export function suggestedTermYear(kind, terms, today) {
  const recorded=terms.filter(t=>t.kind==='syndic'||t.kind==='council');
  if(!recorded.length)return null;
  const latest=recorded.filter(t=>t.kind===kind).map(t=>Number(t.ends_on.slice(0,4)));
  const anchor=recorded[0], validParity=(Number(anchor.starts_on.slice(0,4))+(anchor.kind===kind?0:1))%2;
  let year=Math.max(Number(today.slice(0,4)),...latest);
  if(year%2!==validParity)year++;
  return year<=9997?year:null;
}
export function termDates(year) {
  if (!/^\d{4}$/.test(String(year)) || Number(year) < 2000 || Number(year) > 9997) throw Error('Informe o ano da posse.');
  return { starts_on: `${year}-01-01`, ends_on: `${Number(year) + 2}-01-01` };
}
export function termLastDay(end) {
  const date = new Date(end + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}
export function validateTerm(input, terms) {
  if (!['syndic', 'council'].includes(input.kind)) throw Error('Escolha síndico ou Conselho Fiscal.');
  const dates = termDates(input.starts_on?.slice(0, 4));
  if (input.starts_on !== dates.starts_on || input.ends_on !== dates.ends_on) throw Error('A posse deve ser em 1º de janeiro, com mandato de dois anos.');
  if (terms.some(t => t.kind === input.kind && t.starts_on < input.ends_on && t.ends_on > input.starts_on)) throw Error('Já existe mandato desse órgão nesse intervalo.');
  if (terms.some(t => ['syndic', 'council'].includes(t.kind) && ((Number(t.starts_on.slice(0, 4)) - Number(input.starts_on.slice(0, 4))) % 2 === 0) !== (t.kind === input.kind))) throw Error('Síndico e Conselho Fiscal devem tomar posse em anos alternados.');
  if (input.kind === 'council') {
    const accounts = [input.account_1, input.account_2, input.account_3];
    if (!accounts.every(Boolean) || new Set(accounts).size !== 3) throw Error('Selecione três conselheiros distintos.');
    if (![1,2,3].includes(Number(input.approval_required))) throw Error('Informe o mínimo de aprovações do Conselho.');
  }
}
