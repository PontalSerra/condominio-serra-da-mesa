import test from 'node:test';
import assert from 'node:assert/strict';
import {financialReportRange,financialOverview,financialAccountabilityReport,financialView} from '../financeiro-admin.js';
import {paymentAllocationPreview} from '../recebimentos.js';
import {matches} from '../experiencia.js';
const today='2026-12-24';
const data={owners:[{id:'o',name:'Fictício',opening_balance:0}],invoices:[
 {id:'a',owner_id:'o',period_id:'2026-10',current_amount:100,due_date:'2026-11-20'},
 {id:'b',owner_id:'o',period_id:'2026-11',current_amount:125,due_date:'2026-12-20'}],
 payments:[],periods:[],finance_entries:[],finance_settlements:[]};
test('balancete usa a competência selecionada e não ultrapassa hoje',()=>{
 assert.deepEqual(financialReportRange('2026-11',today),{from:'2026-11-01',to:'2026-11-30'});
 assert.deepEqual(financialReportRange('2026-12',today),{from:'2026-12-01',to:today});
 assert.deepEqual(financialReportRange('2027-01',today),{from:'2026-12-01',to:today});
 assert.deepEqual(financialReportRange('2024-02',today),{from:'2024-02-01',to:'2024-02-29'});
});
test('demonstrativo único mantém período das movimentações separado da posição das pendências',()=>{
 const seed={...data,payments:[{id:'p',owner_id:'o',amount:100,paid_at:'2026-11-21'}]};
 const report=financialAccountabilityReport(financialOverview(seed,financialReportRange('2026-11',today),today));
 assert.equal(report.kind,'prestacao_financeira');
 assert.equal(report.title,'Balancete financeiro gerencial');
 assert.equal(report.period,'01/11/2026 a 30/11/2026');
 assert.equal(report.sections.find(s=>s.title==='Contas em aberto').period,'24/12/2026');
 assert.deepEqual(report.rows[0],['Entradas do período',100]);
});
test('busca de balancete e inadimplência é administrativa, sem liberar função a moradores',()=>{
 for(const term of ['balancete','balancete financeiro gerencial','inadimplência','débitos vencidos']){
  assert.equal(matches('relatorios','Relatórios',term,{admin:true}),true);
  assert.equal(matches('relatorios','Relatórios',term,{admin:false}),false);
 }
});
test('ação de gerar a imagem permanece única e dentro do painel visível de débitos',()=>{
 const html=financialView(data,'owner-debts',financialOverview(data,financialReportRange('2026-11',today),today),{h:s=>s,brl:s=>s,fmtDate:s=>s});
 assert.equal((html.match(/data-action="debt-image"/g)||[]).length,1);
 assert.match(html,/<section class="card owner-debt-overview"[\s\S]*?data-action="debt-image"/);
});
test('previsão usa o razão: baixa automática em duas competências, sem modificar dados',()=>{
 const before=JSON.stringify(data);
 const p={id:'new',owner_id:'o',amount:150,paid_at:today,debt_targets:[]};
 const result=paymentAllocationPreview(data,p,today);
 assert.deepEqual(result.rows.map(r=>[r.period,r.amount]),[['2026-10',100],['2026-11',50]]);
 assert.equal(result.balance,75);
 assert.equal(result.unallocated,0);
 assert.equal(JSON.stringify(data),before);
});
test('previsão respeita seleção específica e eventual crédito',()=>{
 const p={id:'new',owner_id:'o',amount:150,paid_at:today,debt_targets:['b']};
 const result=paymentAllocationPreview(data,p,today);
 assert.deepEqual(result.rows.map(r=>[r.period,r.amount]),[['2026-11',125]]);
 assert.equal(result.unallocated,25);
 assert.equal(result.balance,75);
});
test('previsão idempotente não duplica um recebimento que já esteja carregado',()=>{
 const p={id:'new',owner_id:'o',amount:150,paid_at:today,debt_targets:['b']};
 assert.deepEqual(paymentAllocationPreview({...data,payments:[p]},p,today),paymentAllocationPreview(data,p,today));
});
