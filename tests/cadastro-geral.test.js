import test from 'node:test';
import assert from 'node:assert/strict';
import {directoryPeople, directoryRows, directoryProfileHtml} from '../cadastro-geral.js';

const h = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

test('cadastro geral encontra o perfil pessoal sem exigir conta principal e reúne os lotes da conta', () => {
  const people = directoryPeople({
    owners: [{id: 'a', name: 'Titular anterior'}, {id: 'b', name: 'Titular do lote 15', login_user_id: 'p'}, {id: 'c', name: 'Outro titular'}],
    members: [{owner_id: 'a', user_id: 'p', relationship: 'co_owner'}, {owner_id: 'b', user_id: 'p'}],
    ownerships: [{owner_id: 'a', contacts: [
      {user_id: 'p', full_name: 'Nome anterior'},
      {full_name: 'Familiar pendente', phone: '61900000000', relationship: 'authorized', kinship: 'Filha'}
    ]}],
    access: [{owner_id: 'a', users: [{user_id: 'p', email: 'p@example.invalid'}]}],
    portraits: [{user_id: 'p', full_name: 'Élida Fictícia'}],
    lotsFor: id => ({a: ['5', '9-A'], b: ['15'], c: ['18-B']})[id]
  });
  const person = people.find(row => row.userId === 'p');
  assert.deepEqual(person.lots, ['5', '9-A', '15']);
  assert.equal(person.links[0].relationship, 'co_owner');
  assert.equal(people.filter(row => row.userId === 'p').length, 1);
  assert.ok(!people.some(row => row.name === 'Nome anterior'));
  assert.match(directoryRows(people, 'elida', h), /Élida Fictícia/);
  assert.match(directoryRows(people, 'Lote 9a', h), /Familiar pendente/);
  assert.doesNotMatch(directoryRows(people, '18-A', h), /Outro titular/);
  assert.doesNotMatch(directoryRows(people, '15', h), /Familiar pendente|Titular anterior/);
});

test('ficha completa exibe o endereço, o nascimento e campos futuros sem interpretar HTML nem revelar chaves técnicas', () => {
  const profile = {
    full_name: 'Pessoa Fictícia', cpf: '52998224725', phone: '61900000000', birth_date: '1980-02-03',
    address: {cep: '70000000', street: 'Rua Fictícia', number: '19', reference: 'Próximo à praça'},
    photo_path: 'private-photo-key', user_id: 'internal-user-key',
    novos_campos: {observacao: '<script>alert(1)</script>', booleano: false, numero: 0}
  };
  const person = {email: 'example@example.invalid', links: [{owner: {name: 'Cadastro do lote 5'}, lots: ['5'],
    relationship: 'authorized', kinship: 'Filha', voting: true}]};
  const html = directoryProfileHtml(person, profile, 'https://example.invalid/foto-temporaria', {h, fmtDate: date => date.split('-').reverse().join('/')});
  for (const value of ['03/02/1980', '70000-000', 'Rua Fictícia', 'Próximo à praça', '529.982.247-25', 'Filha',
    'Representante para votação', 'Novos campos', '&lt;script&gt;', 'Não', '>0</dd>', 'foto-temporaria']) assert.ok(html.includes(value), value);
  assert.doesNotMatch(html, /<script>|private-photo-key|internal-user-key/);
});
