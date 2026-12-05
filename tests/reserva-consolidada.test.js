import test from 'node:test';
import assert from 'node:assert/strict';
import {closedPeriodProvisions} from '../finance.js';
import {adminReport} from '../relatorios.js';

const october = {id:'2026-10',status:'closed',manual_billing:{consolidated_columns:true}};
const november = {id:'2026-11',status:'closed',manual_billing:{consolidated_columns:true},
 financial_snapshot:{provisions:{thirteenth:135.08,vacation:180.11,total:315.19}}};
const legacy = amount => [{code:'provision13',label:'13º salário e férias',amount}];

test('separa uma rubrica consolidada no saldo gerencial, com arredondamento apenas do total', () => {
 const invoices = Array.from({length:25},()=>({items:legacy(10.8)}));
 assert.deepEqual(closedPeriodProvisions(october,invoices),{thirteenth:115.71,vacation:154.29});
 assert.deepEqual(closedPeriodProvisions(november,[{items:legacy(280.80)}]),{thirteenth:135.08,vacation:180.11});
 assert.deepEqual(closedPeriodProvisions({id:'2027-01'},[{items:[
  {code:'provision13',label:'Provisão de 13º',amount:10},
  {code:'vacation',label:'Provisão de férias',amount:20},
 ]}]),{thirteenth:10,vacation:20});
});

test('relatório acumula as duas parcelas e deduz a baixa na reserva correspondente', () => {
 const original = {
  owners:[],lots:[],periods:[october,november],payments:[],
  invoices:[
   {period_id:october.id,items:legacy(270)},
   {period_id:november.id,items:legacy(280.8)},
  ],
  employee_payouts:[{period_id:november.id,paid_at:'2026-12-04',type:'vacation',amount:20}],
 };
 const data = structuredClone(original);
 const report = adminReport(data,'provisions','2026-11','2026-12-04');
 assert.deepEqual(report.rows,[
  ['2026-10',115.71,154.29,0,0,115.71,154.29],
  ['2026-11',135.08,180.11,0,20,250.79,314.40],
 ]);
 assert.deepEqual(data,original);
});
