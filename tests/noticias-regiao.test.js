import test from 'node:test';
import assert from 'node:assert/strict';
import {manchetesDaRegiao} from '../noticias-regiao.js';

const agora = Date.UTC(2026, 11, 11, 12);
function materia(title, horas, numero = horas) {
  return {title, date:new Date(agora - horas * 3600000).toISOString(), source:'Jornal local', url:'https://example.org/' + numero};
}

test('promove apenas a primeira e considera matérias além das dez mais novas', () => {
  const gerais = Array.from({length:12}, (_, i) => materia('Educação em Niquelândia ' + i, i));
  for (const titulo of ['Reportagem sobre o lago Serra da Mesa', 'Pescaria em Niquelândia',
      'Ponte interditada em Niquelândia', 'Festa de Muquém', 'Frente fria em Niquelândia']) {
    const destaque = materia(titulo, 20);
    const ordem = manchetesDaRegiao([...gerais, destaque, destaque], agora);
    assert.deepEqual(ordem, [destaque, ...gerais.slice(0, 9)]);
  }
});

test('prefere o município nos temas prioritários e recorre às notícias mais próximas', () => {
  const local = materia('Educação em Niquelândia', 9);
  const vizinho = materia('Novo comércio em Uruaçu', 3);
  const geral = materia('Feira de tecnologia', 2);
  const festa = materia('Cavalgada em Uruaçu', 24);
  const pesca = materia('Pesca em Niquelândia', 30);
  assert.deepEqual(manchetesDaRegiao([geral, vizinho, local], agora),[local, geral, vizinho]);
  assert.equal(manchetesDaRegiao([local, festa], agora)[0].title, festa.title);
  assert.equal(manchetesDaRegiao([festa, pesca], agora)[0].title, pesca.title);
});

test('não trata previsão ou bloqueio antigos como destaque atual, nem usa o nome do jornal como tema', () => {
  const antiga = materia('Chuva interdita ponte no lago Serra da Mesa', 96);
  const local = materia('Escola de Niquelândia recebe livros', 24);
  const titulo = 'Novo produto chega ao mercado';
  const outra = {...materia(titulo+' - Portal Serra da Mesa', 2), source:'Portal Serra da Mesa'};
  assert.equal(manchetesDaRegiao([outra, antiga, local], agora)[0].title, local.title);
  assert.deepEqual(manchetesDaRegiao([], agora), []);
  assert.deepEqual(manchetesDaRegiao([local,local], agora), [local]);
});
