import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCouncilAudit, councilAuditHtml} from '../conferencia-conselho.js';
import {adminReport} from '../relatorios.js';

const id = '2026-11';
const today = '2026-11-29';
const period = {
  id, status:'draft', energy_rate:0, general_prev:0, general_curr:100, general_invoice:200,
  pump_prev:0, pump_curr:20, pump_invoice:0, pump_inside_general:true,
  water_divisor:1, water_unit_confirmed:true, caretaker:1621, lighting:0, provision:0,
  extra_amount:0, extra_scope:'built', solar_per_lot:0,
};
function fixture() {
  return {
    owners:[
      {id:'a',name:'Titular <A>',monthly_fee:50,opening_balance:15,opening_balance_reviewed:true},
      {id:'b',name:'Titular B'},
      {id:'c',name:'Titular C'},
      {id:'d',name:'Titular D'},
    ],
    lots:[
      {id:'1',number:'1',owner_id:'a',built:true},
      {id:'2',number:'2',owner_id:'b',built:true},
      {id:'3',number:'3',owner_id:'c',built:true},
      {id:'4',number:'4',owner_id:'c',built:true},
      {id:'5',number:'5',owner_id:'d',built:false},
    ],
    periods:[{...period}],
    meter_readings:['a','b','c'].map(owner_id=>({owner_id,period_id:id,energy_prev:0,energy_curr:20,water_prev:0,water_curr:2})),
    fee_rules:[], allocation_rules:[], financial_links:[], solar_participants:[],
    expenses:[{id:'x',title:'Limpeza',amount:15,start_period:id,end_period:id,mode:'monthly',scope:'all'}],
    invoices:[{owner_id:'a',period_id:'2026-10',current_amount:100}],
    payments:[{owner_id:'a',paid_at:'2026-11-25',amount:30}],
  };
}
function check(data, worksheet=adminReport(data,'worksheet',id,today)) {
  return buildCouncilAudit({period_id:id,captured_on:today,source:data,worksheet});
}

test('recalcula taxa geral, mantém exceções como apontamento e conta lotes sem duplicar o rateio',()=>{
  const data=fixture();
  const audit=check(data);
  const fee = owner => audit.owners.find(r=>r.name===owner).rows.find(r=>r.label==='Taxa de condomínio');
  assert.deepEqual(audit.compared,{issues:[],values:[]});
  assert.deepEqual([fee('Titular <A>').actual,fee('Titular <A>').expected],[50,75]);
  assert.match(fee('Titular <A>').context,/1 de 1 outros cadastros/);
  assert.deepEqual([fee('Titular C').actual,fee('Titular C').expected],[150,110]);
  const vacant = audit.owners.find(r=>r.name==='Titular D');
  assert.equal(fee('Titular D').expected,35);
  assert.equal(vacant.rows.find(r=>r.label==='Salário do caseiro').expected,0);
  assert.equal(audit.provision,315.19);
  const render=councilAuditHtml(audit,{h:s=>String(s).replace(/</g,'&lt;'),brl:n=>n.toFixed(2)});
  assert.match(render,/Titular &lt;A>/);
  assert.match(render,/50\.00/);
  assert.match(render,/75\.00/);
});

test('identifica divergência de rubrica, pagamentos, totais e responsáveis faltantes na planilha',()=>{
  const data=fixture();
  const worksheet=adminReport(data,'worksheet',id,today);
  const row=worksheet.audit.ownerIds.indexOf('a');
  const energy=worksheet.headers.indexOf('Energia (R$)');
  const paid=worksheet.headers.findIndex(label=>label.startsWith('Pagamentos até hoje'));
  worksheet.rows[row][energy]=25;
  worksheet.rows[row][paid]=false;
  worksheet.totalRow[energy]=99;
  const missing=worksheet.audit.ownerIds.indexOf('b');
  worksheet.rows.splice(missing,1);
  worksheet.audit.ownerIds.splice(missing,1);
  const {compared}=check(data,worksheet);
  assert.equal(compared.values.find(row=>row.subject.startsWith('Titular <A>')&&row.label==='Energia (R$)').expected,40);
  assert.equal(compared.values.find(row=>row.subject.startsWith('Titular <A>')&&row.label.startsWith('Pagamentos')).actual,null);
  assert.ok(compared.values.some(row=>row.subject==='Total da planilha'));
  assert.ok(compared.issues.some(issue=>issue.includes('Titular B')&&issue.includes('linha ausente')));
});

test('aponta critérios especiais, inconsistências físicas e data de corte sem mudar a cobrança',()=>{
  const data=fixture();
  data.periods[0].energy_rate=1.8;
  data.periods[0].pump_invoice=50;
  data.periods.unshift({id:'2026-10',general_curr:4,pump_curr:0});
  data.fee_rules.push({owner_id:'a',start_period:id,amount:55,reason:'Ata fictícia nº 9'});
  data.allocation_rules.push({id:'r',owner_id:'a',start_period:id,reason:'Rateio especial fictício',settings:{caretaker:{mode:'exclude',shares:1}}});
  data.payments.push({...data.payments[0]});
  data.expenses.push({...data.expenses[0],id:'y'});
  const before=structuredClone(data);
  const worksheet=adminReport(data,'worksheet',id,'2026-11-28');
  const audit=check(data,worksheet);
  assert.deepEqual(data,before);
  assert.match(audit.owners.find(row=>row.name==='Titular <A>').rows.find(row=>row.label==='Taxa de condomínio').context,/Ata fictícia/);
  assert.ok(audit.allocations.some(row=>row.reason==='Rateio especial fictício'&&row.actual===0&&row.expected===1));
  for (const label of ['tarifa informada','despesa informada para a bomba','Medidor geral','data de corte','pagamentos com data e valor iguais','despesas com o mesmo título']) {
    assert.ok(audit.inputs.some(issue=>issue.includes(label)),label);
  }
});
