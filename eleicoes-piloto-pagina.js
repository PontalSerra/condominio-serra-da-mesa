import { electionPilotAccess } from './eleicoes-piloto-acesso.js';
import { castPilotVote, electionPilotView, registerPilotCandidacy, startElectionPilot } from './eleicoes-piloto.js?rev=3';

const content = document.querySelector('#pilot-content');
const feedback = document.querySelector('#pilot-feedback');
const h = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const nowInBrasilia = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const session = { active: 'rules', candidacy: null, pilot: null, day: nowInBrasilia() };

function render(focus = false) {
  feedback.textContent = '';
  content.innerHTML = electionPilotView(session, { h });
  if (focus) {
    const heading = content.querySelector('h3');
    heading.tabIndex = -1;
    heading.focus();
  }
}

function submit(event) {
  event.preventDefault();
  try {
    const inputs = new FormData(event.target);
    if (event.target.id === 'election-pilot-candidacy') {
      session.candidacy = registerPilotCandidacy(inputs.get('kind'), inputs.get('name'), inputs.get('payment_status'));
    } else if (event.target.id === 'election-pilot-start') {
      session.pilot = startElectionPilot(inputs.get('kind'), session.day, session.candidacy);
    } else {
      session.pilot = castPilotVote(session.pilot, inputs.getAll('choices'));
    }
    render(true);
  } catch (error) {
    feedback.textContent = error.message;
  }
}

function handleAction(event) {
  const button = event.target.closest('button');
  const action = button?.dataset.action;
  if (!action) return;
  if (action === 'election-pilot-print') {
    window.print();
    return;
  }
  if (action === 'election-pilot-section') session.active = button.dataset.section;
  if (action === 'election-pilot-use-candidacy') {
    session.active = 'vote';
    session.pilot = startElectionPilot(session.candidacy.kind, session.day, session.candidacy);
  }
  if (action === 'election-pilot-reset') session.pilot = null;
  if (action === 'election-pilot-count') session.pilot.stage = 'minutes';
  if (action === 'election-pilot-ack') session.pilot.acknowledged = true;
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
