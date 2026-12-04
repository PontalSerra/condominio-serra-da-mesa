const candidates = {
  syndic: ['Candidatura A', 'Candidatura B'],
  council: ['Candidatura A', 'Candidatura B', 'Candidatura C', 'Candidatura D'],
};
const seats = kind => kind === 'syndic' ? 1 : 3;
const office = kind => kind === 'syndic' ? 'Síndico' : 'Conselho Fiscal';
const group = (count, ballot) => Array.from({ length: count }, () => ballot);

export function registerPilotCandidacy(kind, enteredName, paymentStatus) {
  if (!Object.hasOwn(candidates, kind)) throw Error('Escolha o cargo para testar.');
  if (paymentStatus === 'overdue') {
    throw Error('Candidatura de teste bloqueada. Para se candidatar, é preciso quitar as cobranças vencidas.');
  }
  if (paymentStatus !== 'current') throw Error('Selecione uma situação de pagamentos para o teste.');
  const name = String(enteredName ?? '').trim();
  if (name.length < 3 || name.length > 80) throw Error('Informe um nome fictício de 3 a 80 caracteres.');
  if (candidates[kind].some(candidate => candidate.toLowerCase() === name.toLowerCase())) {
    throw Error('Escolha um nome diferente das candidaturas de exemplo.');
  }
  return { kind, name };
}

export function startElectionPilot(kind, day, candidacy) {
  if (!Object.hasOwn(candidates, kind)) throw Error('Escolha o cargo para testar.');
  const names = [...candidates[kind]];
  if (candidacy?.kind === kind) names.push(candidacy.name);
  const ballots = kind === 'syndic'
    ? [...group(17, [0]), ...group(10, [1]), ...group(3, [])]
    : [...group(15, [0, 1, 2]), ...group(8, [0, 1, 3]), ...group(4, [0, 2, 3]), ...group(3, [])];
  return { kind, day, names, ballots, stage: 'vote', acknowledged: false };
}

export function startPrivateRehearsal(kind, day, name, registeredCount) {
  const pilot = startElectionPilot(kind, day, { kind, name });
  const ballots = Array.from({ length: registeredCount - 1 }, (_, i) => pilot.ballots[i % pilot.ballots.length]);
  return { ...pilot, ballots, privateRehearsal: true };
}

export function castPilotVote(pilot, submitted) {
  if (pilot?.stage !== 'vote') throw Error('A votação de teste já foi encerrada.');
  if (!submitted.length || submitted.includes('') && submitted.length > 1) {
    throw Error('Escolha as candidaturas ou marque apenas Em branco.');
  }
  const choices = submitted.filter(value => value !== '');
  if (choices.length > seats(pilot.kind) || new Set(choices).size !== choices.length
    || choices.some(value => !/^[0-9]+$/.test(value) || !pilot.names[Number(value)])) {
    throw Error('Confira o número de candidaturas escolhidas.');
  }
  return { ...pilot, stage: 'count', ballots: [...pilot.ballots, choices.map(Number)] };
}

function minutesText(pilot) {
  const totals = pilot.names.map((name, index) => ({
    name, votes: pilot.ballots.filter(ballot => ballot.includes(index)).length,
  })).sort((a, b) => b.votes - a.votes);
  const vacancies = seats(pilot.kind);
  const blank = pilot.ballots.filter(ballot => ballot.length === 0).length;
  const winners = totals.slice(0, vacancies);
  const tied = winners.at(-1).votes === totals[vacancies]?.votes;
  const totalLine = totals.map(({ name, votes }) => name + ' (' + votes + ')').join(', ');
  const result = tied ? 'Houve empate para a última vaga.' : 'Resultado do exercício: ' + winners.map(row => row.name).join(', ') + '.';
  const date = pilot.day.split('-').reverse().join('/');
  return 'Em ' + date + ', na assembleia simulada do Pontal da Serra, foram apresentadas as candidaturas para '
    + office(pilot.kind) + '. Foram registrados ' + pilot.ballots.length + ' votos, sendo ' + blank + ' em branco. '
    + 'A apuração foi divulgada aos presentes: ' + totalLine + '. ' + result + ' A assembleia de teste foi encerrada.';
}

const button = (action, text) => '<button type="button" class="btn outline" data-action="' + action + '">' + text + '</button>';

function officeSelect(kind = 'syndic') {
  return '<label class="field">Cargo<select name="kind"><option value="syndic">Síndico</option>'
    + '<option value="council"' + (kind === 'council' ? ' selected' : '') + '>Conselho Fiscal</option></select></label>';
}

const rules = `
  <h3>Regras da eleição no piloto</h3>
  <p>O Estatuto que será submetido à votação propõe mandato de dois anos para o síndico e para o Conselho Fiscal.</p>
  <ol>
    <li><strong>Candidaturas.</strong> Para a posse em janeiro, a proposta é receber inscrições de 1º de outubro a 30 de novembro. No piloto, para concorrer a síndico ou ao Conselho Fiscal, é preciso estar em dia com o Pontal, sem cobranças vencidas em aberto.</li>
    <li><strong>Convocação.</strong> O aviso da assembleia informa data, horário, pauta e como participar do debate e votar.</li>
    <li><strong>Votação.</strong> No teste, cada um dos 31 eleitores fictícios pode escolher uma candidatura a síndico ou até três para o Conselho Fiscal. Também pode votar em branco.</li>
    <li><strong>Resultado e ata.</strong> A ata registra o total de votos, os votos em branco e o resultado. Havendo empate na última vaga, a ata registra o empate.</li>
  </ol>
  <p>Na eleição oficial, a convocação e as regras vigentes do Pontal definem quem pode se candidatar e votar, o quórum e os critérios de apuração.</p>
`;

function candidacyView(candidacy, h) {
  const confirmation = candidacy
    ? '<p role="status"><strong>Candidatura de teste registrada.</strong> ' + h(candidacy.name) + ' · ' + office(candidacy.kind) + '</p>'
      + '<div class="actions">' + button('election-pilot-use-candidacy', 'Testar votação com esta candidatura') + '</div>'
    : '<p>Use um nome fictício. A candidatura fica disponível durante esta sessão de teste.</p>';
  return '<h3>Candidatura de teste</h3>' + confirmation
    + '<form id="election-pilot-candidacy">' + officeSelect(candidacy?.kind)
    + '<label class="field">Nome fictício<input name="name" required minlength="3" maxlength="80" value="' + h(candidacy?.name ?? 'Pessoa de Exemplo') + '"></label>'
    + '<label class="field">Situação dos pagamentos no teste<select name="payment_status">'
    + '<option value="current">Em dia</option><option value="overdue">Com cobrança vencida em aberto</option></select></label>'
    + '<button class="btn primary" type="submit">Registrar candidatura de teste</button></form>';
}

function minutesView(pilot, h, sample = false) {
  const audit = pilot.ballots.map((ballot, index) => '<li>Eleitor de teste ' + String(index + 1).padStart(2, '0') + ' · '
    + (ballot.map(choice => h(pilot.names[choice])).join(', ') || 'Em branco') + '</li>').join('');
  const actions = sample ? '' : (
    (pilot.acknowledged ? '<span role="status">Ciência de teste registrada</span>' : button('election-pilot-ack', 'Registrar ciência de teste'))
    + button('election-pilot-reset', 'Recomeçar votação')
  );
  const title = sample ? 'Modelo de ata' : pilot.privateRehearsal ? 'Ata simulada · Teste privado' : 'Ata da sua votação de teste';
  return '<h3>' + title + ' · ' + office(pilot.kind) + '</h3>'
    + '<p>' + h(minutesText(pilot)) + '</p><details class="no-print"><summary>Conferir os ' + pilot.ballots.length + ' votos de teste</summary><ol>' + audit + '</ol></details>'
    + '<div class="actions no-print">' + (pilot.privateRehearsal ? '' : button('election-pilot-print', sample ? 'Imprimir modelo de ata' : 'Imprimir ata de teste'))
    + actions + '</div>';
}

function voteView(pilot, candidacy, h) {
  if (!pilot) {
    return '<h3>Votação de teste</h3><form id="election-pilot-start">' + officeSelect(candidacy?.kind)
      + '<button class="btn primary" type="submit">Abrir votação de teste</button></form>';
  }
  const title = '<h3>' + office(pilot.kind) + '</h3>';
  if (pilot.stage === 'vote') {
    const type = pilot.kind === 'syndic' ? 'radio' : 'checkbox';
    const option = (name, value) => '<label class="field"><span><input type="' + type + '" name="choices" value="' + value + '"> ' + h(name) + '</span></label>';
    return title + '<form id="election-pilot-vote"><fieldset><legend>'
      + (type === 'radio' ? 'Escolha uma candidatura ou vote em branco' : 'Escolha até três candidaturas ou vote em branco')
      + '</legend>' + pilot.names.map(option).join('') + option('Em branco', '') + '</fieldset>'
      + '<div class="actions"><button class="btn primary" type="submit">Registrar voto de teste</button>'
      + button('election-pilot-reset', 'Recomeçar votação') + '</div></form>';
  }
  if (pilot.stage === 'count') {
    return title + '<p role="status">Seu voto de teste foi registrado.</p>'
      + '<div class="actions">' + button('election-pilot-count', 'Apurar e ver a ata') + '</div>';
  }
  return minutesView(pilot, h);
}

const sections = {
  rules: 'Regras da eleição',
  candidacy: 'Testar candidatura',
  sample: 'Ver modelo de ata',
  vote: 'Testar votação',
  private: 'Teste com cadastros reais',
};

function privateRehearsalView(rehearsal, erased, h) {
  const intro = '<h3>Teste privado com cadastros reais</h3>'
    + '<p>A situação da candidatura é conferida nas cobranças do titular selecionado. Os votos são simulados e ficam nesta página.</p>';
  if (!rehearsal) {
    return intro + (erased ? '<p role="status">Teste privado apagado.</p>' : '')
      + '<div class="actions">' + button('election-rehearsal-load', 'Carregar cadastros para o teste') + '</div>';
  }
  const erase = '<div class="actions no-print">' + button('election-rehearsal-clear', 'Apagar teste privado') + '</div>';
  if (rehearsal.loading) return intro + '<p role="status">Carregando cadastros…</p>' + erase;
  if (rehearsal.pilot) return intro + voteView(rehearsal.pilot, null, h) + erase;
  if (!rehearsal.owners.length) return intro + '<p>Nenhum titular disponível para o teste.</p>' + erase;
  const options = rehearsal.owners.map(({ id, name }) => '<option value="' + h(id) + '">' + h(name) + '</option>').join('');
  return intro + '<p>' + rehearsal.owners.length + ' titulares cadastrados para o ensaio.</p>'
    + '<form id="election-rehearsal-candidacy">' + officeSelect()
    + '<div class="field"><label for="election-rehearsal-owner">Titular</label><select id="election-rehearsal-owner" name="owner" required><option value="">Selecione</option>' + options + '</select></div>'
    + '<button class="btn primary" type="submit">Conferir candidatura e abrir votação de teste</button></form>' + erase;
}

export function electionPilotView({ active, candidacy, pilot, day, canRehearse, rehearsal, rehearsalErased }, { h }) {
  const navigation = Object.entries(sections).filter(([key]) => key !== 'private' || canRehearse).map(([key, label]) => (
    '<button type="button" class="btn ' + (key === active ? 'primary' : 'outline') + '" aria-pressed="' + (key === active)
    + '" data-action="election-pilot-section" data-section="' + key + '">' + label + '</button>'
  )).join('');
  const panels = {
    rules: () => rules,
    candidacy: () => candidacyView(candidacy, h),
    sample: () => minutesView(castPilotVote(startElectionPilot('syndic', day), ['0']), h, true),
    vote: () => voteView(pilot, candidacy, h),
    private: () => privateRehearsalView(rehearsal, rehearsalErased, h),
  };
  return '<div class="sect no-print"><h2>Eleições</h2><span class="pill yellow">Versão piloto · Em testes</span></div>'
    + '<p class="no-print">A eleição oficial aguarda a aprovação das regras. O exercício termina ao fechar ou recarregar a página.</p>'
    + '<nav class="actions pilot-nav no-print" aria-label="Eleições em teste">' + navigation + '</nav>'
    + '<section class="card pilot-print' + (active === 'private' ? ' no-print' : '') + '">' + panels[active]() + '</section>';
}
