import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {financialAccountabilityReport,financialOverview,validFinancialRange} from '../financeiro-admin.js';
import {reportWorkbook} from '../relatorios.js';

test('prestação de contas reúne caixa do período e posição atual sem duplicar os recebimentos',()=>{
 const data={
  owners:[{id:'o',name:'Responsável de exemplo',opening_balance:0}],
  invoices:[{id:'f',owner_id:'o',period_id:'2026-10',due_date:'2026-11-20',current_amount:200,issued_at:'2026-11-01T12:00:00Z'}],
  payments:[{id:'p',owner_id:'o',amount:100,paid_at:'2026-11-11'}],
  payment_adjustments:[
   {id:'cancel',payment_id:'p',owner_id:'o',kind:'cancel',amount:10,effective_on:'2026-11-12',reason:'Correção'},
   {id:'refund',payment_id:'p',owner_id:'o',kind:'refund',amount:5,effective_on:'2026-11-13',reason:'Devolução'},
  ],
  finance_suppliers:[{id:'s',name:'Fornecedor fictício',active:true}],
  finance_entries:[
   {id:'a',description:'Manutenção da bomba',direction:'payable',amount:150,category:'Manutenção',supplier_id:'s',issued_on:'2026-11-01',due_on:'2026-11-25'},
   {id:'b',description:'Outra entrada',direction:'receivable',amount:80,category:'Outros',issued_on:'2026-11-05',due_on:'2026-12-20'},
  ],
  finance_settlements:[
   {id:'baixa-1',entry_id:'a',amount:40,settled_on:'2026-11-15'},
   {id:'baixa-2',entry_id:'a',amount:20,settled_on:'2026-12-01'},
   {id:'baixa-estornada',entry_id:'a',amount:7,settled_on:'2026-11-10',reversed_at:'2026-11-12T12:00:00Z'},
   {id:'baixa-3',entry_id:'b',amount:25,settled_on:'2026-11-16'},
  ],
  employee_payouts:[{id:'e',type:'13',amount:12,paid_at:'2026-11-17'}],
  solar_transactions:[
   {id:'s1',kind:'payment',amount:33,paid_at:'2026-11-11'},
   {id:'s2',kind:'adjustment',amount:10,paid_at:'2026-11-12'},
   {id:'s3',kind:'refund',amount:3,paid_at:'2026-11-13'},
  ],
 };
 const overview=financialOverview(data,{from:'2026-11-01',to:'2026-11-30'},'2026-12-03');
 assert.deepEqual([overview.incoming,overview.outgoing,overview.result],[11500,5700,5800]);
 assert.equal(overview.totalPayable,9000);
 assert.equal(overview.totalReceivable,17000);
 assert.equal(overview.ownerDebts[0].overdue,11500);
 const report=financialAccountabilityReport(overview);
 assert.equal(JSON.stringify(report).includes(data.owners[0].name),false);
 assert.deepEqual(report.sections.at(-1).totalRow,['TOTAL','',33,3]);
 assert.deepEqual(reportWorkbook(report,XLSX).SheetNames,['Relatorio','Movimentações','Contas em aberto','Energia solar']);
});

test('rejeita período inválido, data inexistente ou fim no futuro',()=>{
 assert.equal(validFinancialRange('2026-02-30','2026-03-01','2026-03-03'),false);
 assert.equal(validFinancialRange('2026-03-02','2026-03-01','2026-03-03'),false);
 assert.equal(validFinancialRange('2026-03-01','2026-03-05','2026-03-03'),false);
 assert.equal(validFinancialRange('2026-03-01','2026-03-03','2026-03-03'),true);
});
