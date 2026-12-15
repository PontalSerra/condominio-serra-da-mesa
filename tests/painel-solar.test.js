import test from 'node:test';
import assert from 'node:assert/strict';
import { solarDashboardSummary, solarDashboardHtml } from '../painel-solar.js';

test('painel solar resume cotas, pagamentos parciais e créditos sem compensar pessoas diferentes', () => {
  const rows = [
    {name:'Exemplo C',lots:['9-A','2'],due:120,paid:150},
    {name:'Exemplo A',lots:['9-A'],due:100,paid:75.30},
    {name:'Exemplo B',lots:['18-B'],due:100,paid:0},
  ];
  const { counts, totals, rows: ordered } = solarDashboardSummary(rows);
  assert.deepEqual(counts,{paid:1,partial:1,open:1});
  assert.deepEqual(totals,{due:32000,paid:22530,pending:12470,credit:3000});
  assert.deepEqual(ordered.map(row => [row.name,row.stage]),[
    ['Exemplo C','paid'],['Exemplo A','partial'],['Exemplo B','open'],
  ]);
  const ui = {h:String,brl:value => value.toFixed(2)};
  const member = solarDashboardHtml(rows,ui,true);
  assert.match(member,/Lotes 2 \/ 9-A/);
  assert.match(member,/Crédito de 30.00/);
  assert.match(member,/Pagamento parcial/);
  assert.match(member,/Saldos em aberto/);
  assert.doesNotMatch(solarDashboardHtml(rows,ui,false),/Exemplo C/);
});

test('cada ficha de contribuição traz nome, lotes e os mesmos valores da tabela', () => {
  const html = solarDashboardHtml([
    {name:'Pessoa Exemplo & Família',lots:['23','19-A'],due:1274.19,paid:400},
    {name:'Pessoa com crédito',lots:[],due:100,paid:125},
  ],{
    h:value => String(value).replaceAll('&','&amp;'),
    brl:value => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value),
  },true);
  const cards = html.slice(html.indexOf('<ul class="solar-contribution-list">'),html.indexOf('</ul>'));
  assert.match(cards,/<h4>Pessoa Exemplo &amp; Família<\/h4><small>Lotes 19-A \/ 23<\/small>/);
  assert.match(cards,/<dt>Cota ajustada<\/dt><dd>R\$\s1\.274,19<\/dd>/);
  assert.match(cards,/<dt>Recebido<\/dt><dd>R\$\s400,00<\/dd>/);
  assert.match(cards,/<dt>Saldo<\/dt><dd>R\$\s874,19<\/dd>/);
  assert.match(cards,/<dt>Crédito<\/dt><dd>R\$\s25,00<\/dd>/);
  assert.match(cards,/class="pill yellow">Pagamento parcial<\/span>/);
  assert.match(html,/<td class="amount">R\$\s874,19<\/td>/);
});
