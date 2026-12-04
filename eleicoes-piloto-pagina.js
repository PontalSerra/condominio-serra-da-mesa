import { electionPilotAccess, readRehearsalData, rehearsalAccess } from './eleicoes-piloto-acesso.js?rev=4';
import { castPilotVote, electionPilotView, registerPilotCandidacy, startElectionPilot, startPrivateRehearsal } from './eleicoes-piloto.js?rev=4';
import { ownerLedger } from './saldos.js';

const content = document.querySelector('#pilot-content');
const feedback = document.querySelector('#pilot-feedback');
const h = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const nowInBrasilia = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const session = {
  active: 'rules', candidacy: null, pilot: null, day: nowInBrasilia(),
  canRehearse: false, rehearsal: null, rehearsalErased: false,
};

function render(focus = false) {
  feedback.textContent = '';
  content.innerHTML = electionPilotView(session, { h });
  if (focus) {
    const heading = content.querySelector('h3');
    heading.tabIndex = -1;
    heading.focus();
  }
}

async function submit(event) {
  event.preventDefault();
  const form = event.target;
  const submitButton = event.submitter || form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const inputs = new FormData(form);
    if (form.id === 'election-rehearsal-candidacy') {
      const rehearsal = session.rehearsal;
      const owner = rehearsal.owners.find(item => item.id === inputs.get('owner'));
      if (!owner) throw Error('Selecione um titular.');
      const statement = await readRehearsalData(owner.id);
      if (session.rehearsal !== rehearsal) return;
      const open = ownerLedger(statement, owner.id, session.day).rows.filter(row => row.remaining > 0);
      if (open.some(row => row.due_date && row.due_date < session.day)) {
        throw Error('Candidatura de teste bloqueada. O cadastro selecionado tem cobrança vencida em aberto.');
      }
      if (open.some(row => !row.due_date)) {
        throw Error('Candidatura de teste pendente de conferência. Há saldo em aberto sem data de vencimento registrada.');
      }
      rehearsal.pilot = startPrivateRehearsal(inputs.get('kind'), session.day, owner.name, rehearsal.owners.length);
    } else if (form.id === 'election-pilot-candidacy') {
      session.candidacy = registerPilotCandidacy(inputs.get('kind'), inputs.get('name'), inputs.get('payment_status'));
    } else if (form.id === 'election-pilot-start') {
      session.pilot = startElectionPilot(inputs.get('kind'), session.day, session.candidacy);
    } else if (session.active === 'private') {
      session.rehearsal.pilot = castPilotVote(session.rehearsal.pilot, inputs.getAll('choices'));
    } else {
      session.pilot = castPilotVote(session.pilot, inputs.getAll('choices'));
    }
    render(true);
  } catch (error) {
    if (form.isConnected) feedback.textContent = error.message;
  } finally {
    submitButton.disabled = false;
  }
}

async function handleAction(event) {
  const button = event.target.closest('button');
  const action = button?.dataset.action;
  if (!action) return;
  if (action === 'election-pilot-print') {
    window.print();
    return;
  }
  if (action === 'election-pilot-section') session.active = button.dataset.section;
  if (action === 'election-rehearsal-load') {
    if (!session.canRehearse || session.rehearsal) return;
    const pending = { loading: true };
    session.rehearsal = pending;
    session.rehearsalErased = false;
    render(true);
    try {
      const owners = await readRehearsalData();
      if (session.rehearsal !== pending) return;
      session.rehearsal = { owners, pilot: null };
    } catch {
      if (session.rehearsal !== pending) return;
      session.rehearsal = null;
      render(true);
      feedback.textContent = 'Não foi possível carregar os cadastros para o teste privado.';
      return;
    }
  }
  if (action === 'election-rehearsal-clear') {
    session.rehearsal = null;
    session.rehearsalErased = true;
  }
  if (action === 'election-pilot-use-candidacy') {
    session.active = 'vote';
    session.pilot = startElectionPilot(session.candidacy.kind, session.day, session.candidacy);
  }
  const privateView = session.active === 'private';
  const pilot = privateView ? session.rehearsal?.pilot : session.pilot;
  if (action === 'election-pilot-reset') {
    if (privateView) session.rehearsal.pilot = null;
    else session.pilot = null;
  }
  if (action === 'election-pilot-count') pilot.stage = 'minutes';
  if (action === 'election-pilot-ack') pilot.acknowledged = true;
  render(true);
}

async function openPilot() {
  try {
    const access = await electionPilotAccess();
    if (access === 'login') {
      content.textContent = 'Entre com sua conta no Pontal da Serra e abra Eleições pela aba Gestão.';
      return;
    }
    if (access !== 'allowed') {
      content.textContent = 'O piloto está disponível para o síndico vigente e a administração técnica.';
      return;
    }
    session.canRehearse = await rehearsalAccess().catch(() => false);
    content.addEventListener('submit', submit);
    content.addEventListener('click', handleAction);
    render();
  } catch {
    content.textContent = 'Não foi possível verificar seu acesso. Volte ao Pontal e tente novamente.';
  } finally {
    content.removeAttribute('aria-busy');
  }
}

openPilot();
