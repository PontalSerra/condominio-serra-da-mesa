import {institutionalMark} from './marca-documentos.js';
import { electionClient } from './eleicoes-oficiais-acesso.js';
import { documentBytes, pdfActions, pdfFilename } from './pdf-acoes.js';
import { reportFromElement } from './report-pdf.js';

const content = document.querySelector('#elections');
const feedback = document.querySelector('#election-feedback');
const params = new URLSearchParams(location.hash.slice(1));
const anonymous = new URL(location.href).searchParams.has('urna') || params.has('urna');
let client;
const offices = { syndic: 'Síndico', council: 'Conselho Fiscal' };
const h = text => String(text ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const date = iso => String(iso).slice(0, 10).split('-').reverse().join('/');
const clock = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
const inputClock = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
const local = value => inputClock.format(new Date(value)).replace(' ', 'T').slice(0, 16);
const brasilia = value => value + ':00-03:00';
let state = { manager: false, rules_ready: false, elections: [] };
let currentBallot;
let roster = [];

async function rpc(name, body) {
  const { data, error } = await client.rpc(name, body);
  if (error) throw Error(error.message);
  return data;
}

const field = (label, input) => '<label class="field">' + label + input + '</label>';
const input = (name, type, value = '', opts = '') => '<input name="' + name + '" type="' + type + '" value="' + h(value) + '" required ' + opts + '>';
const check = (name, label) => '<p><label><input type="checkbox" name="' + name + '" value="yes" required> ' + label + '</label></p>';
const submit = text => '<button class="btn primary" type="submit">' + text + '</button>';
const button = (action, text, id = '') => '<button type="button" class="btn outline" data-action="' + action + '" data-id="' + h(id) + '">' + text + '</button>';
const linkToBallot = (id = '', code = '') => {
  const url = new URL('eleicoes.html', location.href);
  url.searchParams.set('urna','1');
  url.hash = new URLSearchParams({ eleicao: id, codigo: code });
  return url.href;
};

function draftForm(election = {}) {
  const id = election.id || '';
  const kind = id
    ? '<p>' + offices[election.office] + '</p>'
    : field('Cargo', '<select name="office"><option value="syndic">Síndico</option><option value="council">Conselho Fiscal</option></select>');
  return '<form data-op="draft" data-id="' + h(id) + '">' + kind
    + field('Início do mandato', input('starts_on','date',election.starts_on))
    + field('Último dia do mandato', input('ends_on','date',election.ends_on))
    + field('Justificativa para mandato menor que dois anos', '<textarea name="short_reason" maxlength="1000">' + h(election.short_reason) + '</textarea>')
    + field('Encerramento das candidaturas (horário de Brasília)', input('applications_end','datetime-local',election.applications_end ? local(election.applications_end) : ''))
    + field('Presentes necessários conforme o regulamento aprovado', input('minimum_present','number',election.minimum_present,'min="1" max="500"'))
    + field('Candidaturas confirmadas, um nome por linha', '<textarea name="candidates" rows="3">' + h(election.candidates?.join('\n')) + '</textarea>')
    + '<p><label><input type="checkbox" name="current_payments" value="yes"> Conferi que estas candidaturas estão em dia.</label></p>'
    + submit('Salvar preparação') + '</form>';
}

function assemblyForm(election, acclaim = false) {
  const form = '<form data-op="' + (acclaim ? 'acclaim' : 'open_remote') + '" data-id="' + h(election.id) + '">';
  const quorum = field('Presentes habilitados',input('present','number','','min="' + h(election.minimum_present) + '" max="500"'));
  const rules = field('Referência da aprovação das regras eleitorais',input('rules_ref','text','','maxlength="500"'));
  if (acclaim) {
    return form + quorum + rules
      + field('Referência da ata da assembleia',input('minutes_ref','text','','maxlength="500"'))
      + check('assembly_confirmed','O síndico aceitou a candidatura e a assembleia confirmou a reeleição por aclamação conforme o regulamento aprovado.')
      + submit('Registrar reeleição por aclamação') + '</form>';
  }
  return form + rules
    + field('Participações já confirmadas à distância',input('present','number','','min="' + h(election.minimum_present) + '" max="500"'))
    + '<fieldset><legend>Titulares habilitados para votar até o encerramento</legend>'
    + roster.map(person => '<p><label><input type="checkbox" name="owner_ids" value="' + h(person.id) + '" '
      + (person.ready ? '' : 'disabled') + '> ' + h(person.name)
      + (person.ready ? '' : ' · Vincule uma conta de voto confirmada') + '</label></p>').join('')
    + '</fieldset><p>Quórum mínimo: ' + h(election.minimum_present) + '.</p>'
    + field('Encerramento da votação (horário de Brasília)',input('vote_ends_at','datetime-local'))
    + check('assembly_confirmed','Conferi os participantes habilitados e o quórum da assembleia à distância.')
    + submit('Abrir votação no aplicativo') + '</form>';
}

function resultText(election) {
  const result = election.result;
  const list = result.tally ? '<ul>' + result.tally.map(row => '<li>' + h(row.name) + ' · ' + h(row.votes) + '</li>').join('') + '</ul>' : '';
  return '<h4>Resultado</h4>'
    + '<p>' + (result.method === 'acclamation' ? 'Reeleição por aclamação.' : 'Votação secreta. ' + h(result.ballots) + ' cédulas, ' + h(result.blank) + ' em branco.') + '</p>'
    + list + '<p>' + (result.winners.length ? 'Resultado apurado: ' + h(result.winners.join(', ')) + '.' : 'Resultado inconclusivo para o preenchimento das vagas.') + '</p>'
    + '<p>Assembleia em ' + h(date(result.assembly_day)) + '. Presentes: ' + h(result.present) + '. Ata: ' + h(result.minutes_ref) + '.</p>';
}

function applicationControls(election) {
  const applications = election.applications || [];
  if (!state.manager) {
    if (applications.length) return applications.map(row => '<p>Candidatura · '
      + ({ pending:'Em análise',accepted:'Deferida',declined:'Indeferida' })[row.status]
      + (row.review_note ? ' · ' + h(row.review_note) : '') + '</p>').join('');
    if (Date.parse(election.applications_end) > Date.now()) {
      return '<form data-op="apply" data-id="' + h(election.id) + '">' + submit('Enviar minha candidatura') + '</form>';
    }
    return '';
  }
  return applications.filter(row => row.status==='pending').map(row =>
    '<details><summary>Analisar candidatura de ' + h(row.name) + '</summary>'
    + '<form data-op="review" data-id="' + h(election.id) + '"><input type="hidden" name="application" value="' + h(row.id) + '">'
    + field('Decisão','<select name="decision"><option value="accepted">Deferir</option><option value="declined">Indeferir</option></select>')
    + '<p><label><input type="checkbox" name="current_payments" value="yes"> Conferi que o candidato está em dia.</label></p>'
    + field('Motivo do indeferimento','<textarea name="review_note" maxlength="1000"></textarea>')
    + submit('Salvar análise') + '</form></details>').join('');
}

function electionCard(election) {
  const closed = election.state === 'closed';
  const open = election.state === 'open';
  const applicationsClosed = Date.parse(election.applications_end) <= Date.now();
  const uniqueIncumbent = election.candidates.length === 1 && election.incumbent
    && election.candidates[0].toLowerCase() === election.incumbent.trim().toLowerCase();
  let extras = '';
  if (closed) {
    extras = resultText(election) + button('minutes','Imprimir resumo para a ata',election.id);
  } else if (state.manager && open) {
    extras = Date.parse(election.vote_ends_at) <= Date.now()
      ? '<p>Prazo da urna encerrado.</p><form data-op="close" data-id="' + h(election.id) + '">'
        + field('Referência da ata',input('minutes_ref','text','','maxlength="500"')) + submit('Encerrar e apurar') + '</form>'
      : '<p>Urna aberta até ' + h(clock.format(new Date(election.vote_ends_at))) + '.</p>'
        + (election.remote_vote ? '' : '<p><a href="' + h(linkToBallot(election.id)) + '">Abrir página da urna</a></p>');
  } else if (state.manager && !applicationsClosed && !election.applications_opened_at) {
    extras = '<details><summary>Editar preparação</summary>' + draftForm(election) + '</details>'
      + (state.rules_ready ? '<form data-op="nominations" data-id="' + h(election.id) + '">'
        + check('assembly_confirmed','Divulguei o aviso de candidatura conforme o regulamento aprovado.')
        + submit('Abrir inscrições') + '</form>' : '');
  } else if (state.manager && state.rules_ready) {
    extras = (uniqueIncumbent ? '<details><summary>Confirmar reeleição por aclamação</summary>' + assemblyForm(election,true) + '</details>' : '')
      + '<details><summary>Abrir votação secreta</summary>' + assemblyForm(election) + '</details>';
  }
  if (election.remote_vote) {
    for (const seat of election.my_seats || []) {
      if (seat.voted) extras += '<p class="no-print" role="status">Voto registrado · ' + h(seat.name) + '</p>';
      else if (open && Date.parse(election.vote_ends_at)>Date.now()) {
        extras += '<p><button type="button" class="btn primary" data-action="remote-ballot" data-id="'
          + h(election.id) + '" data-owner="' + h(seat.owner_id) + '">Votar agora'
          + (election.my_seats.length>1 ? ' · ' + h(seat.name) : '') + '</button></p>';
      }
    }
    if(open && !state.manager && !(election.my_seats || []).length) extras += '<p>Seu cadastro não está na lista de eleitores desta votação. No Pontal, abra Mais e procure “Falar com o síndico”. Peça a conferência da habilitação do seu lote, sem informar em quem pretende votar.</p>';
  }
  return '<article class="card">' + institutionalMark + '<h3>' + offices[election.office] + '</h3>'
    + '<p>Mandato de ' + h(date(election.starts_on)) + ' a ' + h(date(election.ends_on)) + '.</p>'
    + (election.short_reason ? '<p>Mandato mais curto. ' + h(election.short_reason) + '</p>' : '')
    + '<p>Candidaturas até ' + h(clock.format(new Date(election.applications_end))) + '.</p>'
    + (election.candidates.length ? '<p>Candidaturas confirmadas: ' + h(election.candidates.join(', ')) + '.</p>' : '')
    + (election.state==='draft' && election.applications_opened_at ? applicationControls(election) : '')
    + extras + '</article>';
}

function render() {
  const status = state.manager && !state.rules_ready
    ? '<p class="note">Abertura de eleições pendente da aprovação e vigência do Estatuto.</p>' : '';
  content.innerHTML = '<div class="sect"><h2>Eleições</h2></div>' + status
    + (state.manager ? '<section class="card"><h3>Regras eleitorais</h3>'
      + '<p>Cada titular habilitado vota uma vez pelo aplicativo. O registro de participação fica separado dos totais da urna.</p>'
      + '<p>O mandato ordinário é de dois anos. Informe a razão de um prazo menor, como a substituição por vacância.</p>'
      + '<p>Se o titular do cargo for o único candidato habilitado ao fim das inscrições, a reeleição pode ser registrada por aclamação na assembleia, conforme as regras aprovadas.</p>'
      + '<details><summary>Preparar eleição</summary>' + draftForm() + '</details></section>' : '')
    + state.elections.map(electionCard).join('');
  if (!state.elections.length) content.insertAdjacentHTML('beforeend', '<p>Nenhuma eleição registrada.</p>');
}

async function renderBallot() {
  const id = params.get('eleicao') || '';
  const code = params.get('codigo') || '';
  content.innerHTML = '<section class="card"><h2>Urna secreta</h2><form data-op="credential">'
    + field('Identificação da eleição',input('election','text',id))
    + field('Código recebido',input('code','text',code,'pattern="[0-9A-Fa-f]{32}" autocomplete="off" spellcheck="false"'))
    + submit('Abrir cédula') + '</form></section>';
  if (code && id) {
    history.replaceState(null, '', linkToBallot(id));
    await loadBallot(id,code);
  }
}

async function loadBallot(id, code) {
  const ballot = await rpc('pontal_official_election_ballot',{ p_id:id,p_code:code });
  if (!ballot?.candidates) throw Error('Código inválido, já utilizado ou urna fechada.');
  currentBallot = { id, code, ballot };
  showBallot(ballot);
}

function showBallot(ballot) {
  feedback.textContent='';
  const type = ballot.office === 'syndic' ? 'radio' : 'checkbox';
  content.innerHTML = '<section class="card"><h2>Urna secreta · ' + offices[ballot.office] + '</h2><form data-op="cast">'
    + '<fieldset><legend>' + (type === 'radio' ? 'Escolha uma candidatura ou em branco' : 'Escolha até três candidaturas ou em branco') + '</legend>'
    + [...ballot.candidates,'Em branco'].map((name,index) =>
      '<p><label><input name="choices" type="' + type + '" value="' + (index===ballot.candidates.length ? '' : index+1) + '"> ' + h(name) + '</label></p>').join('')
    + '</fieldset>' + submit('Confirmar voto secreto') + '</form>'
    + (!anonymous ? button('cancel-ballot','Voltar às eleições') : '') + '</section>';
}

content.addEventListener('click', event => {
  const node = event.target.closest('[data-action]');
  const action = node?.dataset.action;
  if(action==='cancel-ballot'){currentBallot=null;feedback.textContent='';render();return;}
  if(action==='remote-ballot'){
    const election=state.elections.find(e=>e.id===node.dataset.id);
    const seat=election?.my_seats?.find(row=>row.owner_id===node.dataset.owner);
    if(!seat||seat.voted)return;
    currentBallot={id:election.id,owner:seat.owner_id,ballot:election};
    showBallot(election);
    return;
  }
  if (action==='minutes') {
    const election=state.elections.find(e=>e.id===node.dataset.id);
    if(election?.state!=='closed'||!election.result)return;
    const title='Resumo da apuração';
    const source=document.createElement('article');
    source.innerHTML=electionCard(election);
    node.replaceWith(pdfActions(()=>documentBytes(reportFromElement(source,title)),pdfFilename('Pontal '+title+' '+offices[election.office])));
  }
});

content.addEventListener('submit', async event => {
  event.preventDefault();
  feedback.textContent='';
  const form=event.target;
  const send=form.querySelector('button[type="submit"]');
  if (send.disabled) return;
  const data=Object.fromEntries(new FormData(form));
  const id=form.dataset.id || null;
  const action=form.dataset.op;
  send.disabled=true;
  const cancel=content.querySelector('[data-action="cancel-ballot"]');
  if(cancel)cancel.disabled=true;
  try {
    if (action==='credential') {
      await loadBallot(data.election,data.code.trim().toLowerCase());
      return;
    }
    if (action==='apply') {
      await rpc('pontal_official_election_apply',{ p_id:id });
      state=await rpc('pontal_official_elections_read');
      render();
      return;
    }
    if (action==='cast') {
      const choices=new FormData(form).getAll('choices');
      if (!choices.length || choices.includes('') && choices.length>1) throw Error('Selecione candidaturas ou marque somente Em branco.');
      const picked=choices.filter(Boolean).map(Number);
      if(currentBallot.ballot.office==='council' && picked.length>3)throw Error('Escolha até três candidaturas.');
      if(currentBallot.owner){
        await rpc('pontal_remote_election_cast',{p_id:currentBallot.id,p_owner:currentBallot.owner,p_choices:picked});
      }else{
        await rpc('pontal_official_election_cast',{p_id:currentBallot.id,p_code:currentBallot.code,p_choices:picked});
      }
      currentBallot=null;
      content.innerHTML='<section class="card"><h2>Voto registrado</h2><p>A urna recebeu sua cédula secreta.</p></section>';
      return;
    }
    if (action==='draft') {
      data.applications_end=brasilia(data.applications_end);
      data.candidates=data.candidates.split('\n').map(line=>line.trim()).filter(Boolean);
    }
    if (action==='open_remote') {
      data.vote_ends_at=brasilia(data.vote_ends_at);
      data.owner_ids=new FormData(form).getAll('owner_ids');
    }

    await rpc('pontal_official_election_manage',{ p_action:action,p_id:id,p_data:data });
    state=await rpc('pontal_official_elections_read');
    render();

  } catch (error) {
    if(action==='cast' && currentBallot?.owner){
      try {
        state=await rpc('pontal_official_elections_read');
        const election=state.elections.find(item=>item.id===currentBallot.id);
        if(election?.my_seats?.some(seat=>seat.owner_id===currentBallot.owner && seat.voted)){
          currentBallot=null;render();feedback.textContent='Voto já registrado.';return;
        }
      } catch {
        feedback.textContent='Sem confirmação. Quando a conexão voltar, reabra Eleições para consultar seu voto. Uma nova tentativa não duplica o voto.';
        return;
      }
    }
    feedback.textContent=error.message;
  } finally {
    send.disabled=false;
    if(cancel)cancel.disabled=false;
  }
});

async function start() {
  try {
    client=await electionClient(anonymous);
    if (anonymous) await renderBallot();
    else {
      const { data:{ session } } = await client.auth.getSession();
      if (!session) { content.textContent='Entre no Pontal para consultar a área de Eleições.'; return; }
      state=await rpc('pontal_official_elections_read');
      if(state.manager)roster=await rpc('pontal_remote_election_roster');
      render();
    }
  } catch (error) {
    feedback.textContent=error.message;
    if (!anonymous) content.textContent='Não foi possível carregar a área de Eleições.';
  } finally {
    content.removeAttribute('aria-busy');
  }
}

start();
