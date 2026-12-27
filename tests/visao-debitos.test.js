import test from 'node:test';
import assert from 'node:assert/strict';
import {debtOverview,delinquencyChartHtml,dueSoonContent,ownerDebtView} from '../visao-debitos.js';

const invoice = (id, due_date, current_amount) => ({id, owner_id:'a', due_date, current_amount, period_id:'2026-12'});

test('agrupa saldos reais por vencimento e inclui hoje e o sétimo dia no painel', () => {
 const data = {
  owners:[{id:'a',name:'Ana'},{id:'b',name:'Bruno'}],
  invoices:[invoice('late','2026-12-29',200),invoice('today','2026-12-30',35),invoice('also-today','2026-12-30',55),
   invoice('seventh','2027-01-06',100),invoice('eighth','2027-01-07',80),invoice('paid','2027-01-06',11)],
  payments:[{id:'p1',owner_id:'a',paid_at:'2026-12-30',amount:30,debt_targets:['late']},
   {id:'p2',owner_id:'a',paid_at:'2026-12-30',amount:11,debt_targets:['paid']},
   {id:'p3',owner_id:'a',paid_at:'2026-12-31',amount:100,debt_targets:['seventh']}],
 };
 const overview = debtOverview(data,'2026-12-30');
 assert.deepEqual(overview.owners.map(row => row.name), ['Ana','Bruno']);
 assert.deepEqual(overview.owners[0].overdue,[{date:'2026-12-29',balance:17000}]);
 assert.deepEqual(overview.owners[0].upcoming.map(row => row.balance),[9000,10000,8000]);
 assert.deepEqual(overview.dueSoon,[{name:'Ana',date:'2026-12-30',balance:9000},{name:'Ana',date:'2027-01-06',balance:10000}]);
 assert.deepEqual(overview.owners[1].upcoming,[]);
});

test('concilia importação, mantém crédito separado e sinaliza saldo sem data ou em retificação', () => {
 const data = {
  owners:[{id:'a',name:'Ana',opening_balance:12},{id:'b',name:'Bruno',opening_balance:-5}],
  invoices:[{...invoice('current','2026-12-31',100),period_id:'2026-11',snapshot:{imported_debt_id:'old'}},
   invoice('revision','2026-12-23',40)],
  historical_invoices:[{id:'old',owner_id:'a',period_id:'2026-11',due_date:'2026-12-31',original_amount:100,remaining_amount:36}],
  periods:[{id:'2026-12',revision_open:true}],
 };
 const view = debtOverview(data,'2026-12-30');
 assert.deepEqual(view.owners[0],{id:'a',name:'Ana',overdue:[],upcoming:[{date:'2026-12-31',balance:3600}],undated:1200,underRevision:4000,credit:0});
 assert.equal(view.owners[1].credit,500);
 const ui = {h:String,brl:String};
 assert.match(ownerDebtView(view,ui),/data-action="members" data-id="a">Abrir ficha/);
 assert.match(ownerDebtView(view,ui),/data-debt-status="check"/);
 assert.match(ownerDebtView(view,ui),/data-debt-status="current"/);
 assert.match(dueSoonContent(view,ui),/2026-12-31/);
});

test('gráfico usa a última competência fechada, com vencidos e a vencer separados', () => {
 const data = {
  owners:[{id:'a',name:'Exemplo'}],
  periods:[
   {id:'2026-09',status:'closed'},
   {id:'2026-10',status:'closed'},
   {id:'2026-11',status:'closed',revision_open:true},
   {id:'2026-12',status:'draft'},
  ],
  invoices:[
   {...invoice('older','2026-10-20',100),period_id:'2026-09'},
   {...invoice('closed','2026-12-10',80),period_id:'2026-10'},
   {...invoice('reopened','2026-11-20',200),period_id:'2026-11'},
  ],
  payments:[
   {id:'p1',owner_id:'a',paid_at:'2026-12-04',amount:40,debt_targets:['older']},
   {id:'p2',owner_id:'a',paid_at:'2026-12-04',amount:20,debt_targets:['closed']},
  ],
 };
 const {delinquency} = debtOverview(data,'2026-12-04');
 assert.deepEqual(delinquency,{
  general:{paid:6000,overdue:6000,upcoming:6000},
  latest:{paid:2000,overdue:0,upcoming:6000},
  lastClosed:'2026-10',
 });
 assert.match(delinquencyChartHtml(delinquency,{h:String,brl:String}),/outubro de 2026/);
 assert.equal(debtOverview(data,'2026-12-11').delinquency.latest.overdue,6000);
 assert.match(delinquencyChartHtml(debtOverview({},"2026-12-04").delinquency,{h:String,brl:String}),/Nenhuma competência fechada/);
});
