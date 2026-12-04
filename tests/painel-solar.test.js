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
