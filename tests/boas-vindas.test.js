import test from 'node:test';
import assert from 'node:assert/strict';
import {welcomeGreeting} from '../boas-vindas.js';

test('saudação de abertura mantém só os nomes e tratamentos combinados', () => {
  assert.equal(welcomeGreeting('NOME COMPOSTO', 'Chega mais, amigo!'),'Chega mais, amigo!');
  assert.equal(welcomeGreeting(null),'Chega mais! Bom ter você aqui.');
  assert.match(welcomeGreeting('  ANA  MARIA  SOBRENOME '),/Ana Maria/);
  assert.doesNotMatch(welcomeGreeting('  ANA  MARIA  SOBRENOME '),/Sobrenome/);
});

test('saudação de familiar usa só o primeiro nome e tom neutro', () => {
  assert.equal(welcomeGreeting('NOME FICTÍCIO',null,false),'Olá, Nome!');
  assert.doesNotMatch(welcomeGreeting('ELENITA DA'),/ da[!,]/);
});
