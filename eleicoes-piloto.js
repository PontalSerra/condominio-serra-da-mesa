const candidates = {
  syndic: ['Candidatura A', 'Candidatura B'],
  council: ['Candidatura A', 'Candidatura B', 'Candidatura C', 'Candidatura D'],
};
const seats = kind => kind === 'syndic' ? 1 : 3;
const office = kind => kind === 'syndic' ? 'Síndico' : 'Conselho Fiscal';
const group = (count, ballot) => Array.from({ length: count }, () => ballot);

export function startElectionPilot(kind, day) {
  if (!Object.hasOwn(candidates, kind)) throw Error('Escolha o cargo para testar.');
  const ballots = kind === 'syndic'
    ? [...group(17, [0]), ...group(10, [1]), ...group(3, [])]
    : [...group(15, [0, 1, 2]), ...group(8, [0, 1, 3]), ...group(4, [0, 2, 3]), ...group(3, [])];
  return { kind, day, ballots, stage: 'vote', acknowledged: false };
}

export function castPilotVote(pilot, submitted) {
  if (pilot?.stage !== 'vote') throw Error('A votação de teste já foi encerrada.');
  if (!submitted.length || submitted.includes('') && submitted.length > 1) {
    throw Error('Escolha as candidaturas ou marque apenas Em branco.');
  }
  const choices = submitted.filter(value => value !== '');
  if (choices.length > seats(pilot.kind) || new Set(choices).size !== choices.length
    || choices.some(value => !/^[0-3]$/.test(value) || !candidates[pilot.kind][Number(value)])) {
    throw Error('Confira o número de candidaturas escolhidas.');
  }
  return { ...pilot, stage: 'count', ballots: [...pilot.ballots, choices.map(Number)] };
}

function tally(pilot) {
  const names = candidates[pilot.kind];
  const totals = names.map((name, index) => ({
    name, votes: pilot.ballots.filter(ballot => ballot.includes(index)).length,
  })).sort((a, b) => b.votes - a.votes);
  const vacancies = seats(pilot.kind);
  const blank = pilot.ballots.filter(ballot => ballot.length === 0).length;
  const winners = totals.slice(0, vacancies);
  const cutoff = winners.at(-1).votes;
  const tied = cutoff === totals[vacancies]?.votes;
  const totalLine = totals.map(({ name, votes }) => name + ' (' + votes + ')').join(', ');
  const result = tied ? 'Houve empate para a última vaga.' : 'Resultado do exercício: ' + winners.map(row => row.name).join(', ') + '.';
  const date = pilot.day.split('-').reverse().join('/');
  const minutes = 'Em ' + date + ', na assembleia simulada do Pontal da Serra, foram apresentadas as candidaturas para '
    + office(pilot.kind) + '. Foram registrados ' + pilot.ballots.length + ' votos, sendo ' + blank + ' em branco. '
    + 'A apuração foi divulgada aos presentes: ' + totalLine + '. ' + result + ' A assembleia de teste foi encerrada.';
  return { minutes, names };
}

const button = (action, text) => '<button type="button" class="btn outline" data-action="' + action + '">' + text + '</button>';
const badge = '<span class="pill yellow">Versão piloto · Em testes</span>';

export function electionPilotView(pilot, { h }) {
  const introduction = '<div class="sect no-print"><h2>Eleições</h2>' + badge + '</div>'
    + '<p class="no-print">Experimente a votação com 31 eleitores fictícios. O teste dura até fechar ou recarregar esta página e não produz resultado oficial.</p>';
  if (!pilot) {
    return '<section class="card">' + introduction + '<h3>Candidaturas</h3>'
      + '<p>Para uma posse em janeiro, a sugestão é receber as inscrições de 1º de outubro a 30 de novembro. Na eleição oficial, o aviso deve informar como participar da assembleia e votar.</p>'
      + '<form id="election-pilot-start"><label class="field">Qual eleição você quer testar?'
      + '<select name="kind"><option value="syndic">Síndico</option><option value="council">Conselho Fiscal</option></select></label>'
      + '<button class="btn primary" type="submit">Usar candidaturas de exemplo</button></form></section>';
  }
  const title = '<h3>' + office(pilot.kind) + '</h3>';
  if (pilot.stage === 'vote') {
    const type = pilot.kind === 'syndic' ? 'radio' : 'checkbox';
    const option = (name, value) => '<label class="field"><span><input type="' + type + '" name="choices" value="' + value + '"> ' + name + '</span></label>';
    return '<section class="card">' + introduction + title + '<form id="election-pilot-vote">'
      + '<fieldset><legend>' + (type === 'radio' ? 'Escolha uma candidatura ou vote em branco' : 'Escolha até três candidaturas ou vote em branco') + '</legend>'
      + candidates[pilot.kind].map(option).join('') + option('Em branco', '') + '</fieldset>'
      + '<div class="actions"><button class="btn primary" type="submit">Registrar voto de teste</button>'
      + button('election-pilot-reset', 'Recomeçar') + '</div></form></section>';
  }
  if (pilot.stage === 'count') {
    return '<section class="card">' + introduction + title + '<p role="status">Seu voto de teste foi registrado.</p>'
      + '<div class="actions">' + button('election-pilot-count', 'Apurar e ver a ata') + '</div></section>';
  }
  const result = tally(pilot);
  const audit = pilot.ballots.map((ballot, index) => '<li>Eleitor de teste ' + String(index + 1).padStart(2, '0') + ' · '
    + (ballot.map(choice => result.names[choice]).join(', ') || 'Em branco') + '</li>').join('');
  return '<section class="card pilot-print">' + introduction + '<h3>Ata de teste · ' + office(pilot.kind) + '</h3>'
    + '<p>' + h(result.minutes) + '</p><details class="no-print"><summary>Conferir os 31 votos de teste</summary><ol>' + audit + '</ol></details>'
    + '<div class="actions no-print">' + button('election-pilot-print', 'Imprimir ata de teste')
    + (pilot.acknowledged ? '<span role="status">Ciência de teste registrada</span>' : button('election-pilot-ack', 'Registrar ciência de teste'))
    + button('election-pilot-reset', 'Recomeçar') + '</div></section>';
}
