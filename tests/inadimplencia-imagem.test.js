import test from 'node:test';
import assert from 'node:assert/strict';
import {delinquencyReport,drawDelinquency} from '../inadimplencia-imagem.js';

const today='2026-12-21';
const owner=(id,name,extra={})=>({id,name,active:true,opening_balance:0,...extra});
const invoice=(owner_id,period_id,due_date,current_amount,id=owner_id+period_id)=>({id,owner_id,period_id,due_date,current_amount,issued_at:period_id+'-01T12:00:00Z'});
const periods=[{id:'2026-11',status:'closed',due_date:'2026-12-20'},{id:'2026-12',status:'draft',due_date:'2027-01-20'}];
const data={owners:[
 owner('a','Zélia'),owner('b','Alberto'),owner('c','Bruno'),owner('d','Carla',{opening_balance:19,opening_balance_reviewed:true,opening_balance_source:'Histórico consolidado — referência'}),
 owner('e','Denise',{opening_balance:22,opening_balance_reviewed:false}),owner('f','Eduardo',{active:false}),owner('g','Fábio')],
 periods,
 invoices:[invoice('a','2026-11','2026-12-20',100),invoice('a','2026-10','2026-11-20',80),invoice('a','2026-08','2026-09-20',40),invoice('a','2026-07','2026-08-20',70),invoice('a','2026-06','2026-07-20',30),invoice('b','2026-11','2026-12-21',75),invoice('c','2026-11','2026-12-22',75),invoice('g','2026-11','2026-12-20',70)],
 historical_invoices:[{id:'hist',owner_id:'d',period_id:'2026-01',due_date:'2026-02-20',original_amount:75,remaining_amount:0}],
 payments:[{id:'paid',owner_id:'g',amount:70,paid_at:'2026-12-20',debt_targets:['g2026-11']},{id:'partial',owner_id:'a',amount:35,paid_at:today,debt_targets:['a2026-11']}]
};
const lots={a:['4','5'],b:['9-B'],c:['9-A'],d:['2'],e:['18-B'],g:['18-A']};
const report=(override={},input=data)=>delinquencyReport(input,today,{lotLookup:id=>lots[id]||[],sortMode:'lot',...override});
const row=(r,id)=>r.rows.find(x=>x.id===id);

test('quatro competências, somente vencidos, pagamento parcial, totais sem dobrar os lotes',()=>{
 const r=report();
 assert.deepEqual(r.months,['2026-08','2026-09','2026-10','2026-11']);
 assert.deepEqual(row(r,'a').recent.map(c=>c.amount),[4000,0,8000,6500]);
 assert.equal(row(r,'a').recent.at(-1).days,1);
 assert.equal(row(r,'a').older.amount,10000);
 assert.equal(row(r,'a').older.days,154);
 assert.equal(row(r,'a').total,28500);
 assert.deepEqual(row(r,'a').lots,['4','5']);
 assert.equal(row(r,'b').total,0);assert.equal(row(r,'b').status,'Pagamento em dia');
 assert.equal(row(r,'c').total,0);assert.equal(row(r,'g').total,0);
 assert.equal(row(r,'d').older.amount,1900);assert.equal(row(r,'d').older.months,11);
 assert.equal(row(r,'d').older.days,0);assert.equal(row(r,'e').total,0);
 assert.equal(row(r,'e').status,'Conferir');assert.equal(row(r,'e').uncertain,2200);
 assert.equal(r.totals.total,30400);assert.equal(r.overdue,2);assert.equal(r.paid,3);
 assert.deepEqual(r.rows.map(x=>x.id),['d','a','c','b','g','e']);
 assert.equal(r.rows.filter(x=>x.id==='f').length,0);
});
test('opção compacta e ordenação por nome mantêm exatamente o total',()=>{
 const r=report({sortMode:'name',monthCount:3});
 assert.deepEqual(r.months,['2026-09','2026-10','2026-11']);
 assert.equal(row(r,'a').older.amount,14000);assert.equal(r.totals.total,30400);
 assert.deepEqual(r.rows.map(x=>x.name),['Alberto','Bruno','Carla','Denise','Fábio','Zélia']);
});
test('cancelamento reabre saldo e retificação não vira inadimplência',()=>{
 const adjusted={...data,payment_adjustments:[{payment_id:'paid',amount:70,effective_on:today,kind:'cancel'}]};
 assert.equal(row(report({},adjusted),'g').total,7000);
 const revision={...adjusted,periods:[{id:'2026-11',status:'closed',revision_open:true}]};
 const r=report({},revision);assert.equal(row(r,'g').total,0);assert.equal(row(r,'g').uncertain,7000);
});
test('canvas produz uma única folha com 35 linhas e totais',()=>{
 const owners=Array.from({length:35},(_,i)=>owner('a'+i,'Nome completo de exemplo '+i));
 const r=delinquencyReport({owners,periods,invoices:[]},today,{lotLookup:id=>[id.slice(1)],monthCount:4});
 const titles=[];const ctx={canvas:{},fillRect(){},fillText(s){titles.push(s)}};
 drawDelinquency(ctx,r);
 assert.equal(ctx.canvas.width,1080);assert.ok(ctx.canvas.height<=2300);
 assert.equal(titles.filter(s=>s==='Pagamento em dia').length,35);
 assert.ok(titles.includes('TOTAL GERAL'));assert.ok(titles.includes('AGO/26'));
});

test('saldo sem data não confirmado não entra no total nem é marcado inadimplente',()=>{
 const input={...data,owners:[owner('q','Teste',{opening_balance:10,opening_balance_reviewed:true,opening_balance_source:'Importação sem comprovação de vencimento'})]};
 const r=report({},input);assert.equal(r.totals.total,0);assert.equal(row(r,'q').status,'Conferir');
});
test('opção pós-baixa existe apenas no recibo administrativo confirmado',async()=>{
 const {readFileSync}=await import('node:fs');
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/adminAllowed\(\)&&justRecorded\?[^\n]+debtImageButton/);
 assert.match(app,/const ok=await load\(\);\s+if\(ok===false\|\|!adminAllowed\(\)/);
 assert.match(app,/showPaymentReceipt\(d.id,true,proofFailed\)/);
 assert.match(app,/case 'debt-image':await openDebtImage\(\)/);
});
