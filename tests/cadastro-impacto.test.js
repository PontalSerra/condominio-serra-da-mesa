import test from 'node:test';
import assert from 'node:assert/strict';
import {cadastroImpacto} from '../cadastro-impacto.js';
import {defaultSettings} from '../rateios.js';
import {calculate} from '../finance.js';

const month='2027-01',brl=n=>'R$ '+Number(n).toFixed(2).replace('.',',');
function fixture(){
 return {
  owners:[{id:'a',name:'Titular A'},{id:'b',name:'Titular B'},{id:'c',name:'Titular C'}],
  lots:[{id:'l4',number:'4',owner_id:'a',built:true},{id:'l5',number:'5',owner_id:'a',built:false},
        {id:'l9',number:'9-A',owner_id:'b',built:true},{id:'l9b',number:'9-B',owner_id:'c',built:false}],
  periods:[{id:month,status:'draft',general_invoice:60,energy_rate:1,general_prev:0,general_curr:60,
    pump_prev:0,pump_curr:0,pump_invoice:0,pump_inside_general:true,water_divisor:1,water_unit_confirmed:true,
    caretaker:0,solar_per_lot:0,extra_amount:0,extra_scope:'built'}],
  meter_readings:['a','b','c'].map(owner_id=>({owner_id,period_id:month,water_prev:0,water_curr:0,energy_prev:0,energy_curr:0})),
  invoices:[{id:'anterior',period_id:'2026-12',owner_id:'a',current_amount:137,snapshot:{lot_numbers:['4','5']}}],
  lot_access:[{lot_id:'l4',owner_id:'c'}],owner_members:[{owner_id:'a',user_id:'convidado',relationship:'co_owner'}],
  solar_participants:[{owner_id:'a',lot_ids:['l4','l5'],quota:50}],financial_links:[],fee_rules:[],allocation_rules:[]
 };
}
function check(data,patch,table='lots',selected=month){
 const unchanged=structuredClone(data);
 try{return cadastroImpacto(data,table,patch,selected,brl);}
 finally{assert.deepEqual(data,unchanged);}
}

test('4 e 5 juntos, coproprietário com acesso sem duplicar cobrança, lote vazio e impacto nos demais',()=>{
 const data=fixture();
 assert.deepEqual(calculate(data,data.periods[0]).errors,[]);
 const result=check(data,{id:'l4',built:false});
 assert.ok(result.includes('Titular A · taxa R$ 110,00 → R$ 70,00'));
 assert.ok(result.includes('Total do mês R$ 140,00 → R$ 70,00'));
 assert.match(result,/Iluminação e áreas comuns · cotas 1 → 0/);
 assert.match(result,/Outras faturas com mudança de valor na prévia: 1/);
 assert.doesNotMatch(result,/Titular C|convidado/);
});
test('mudança de responsável exibe origem, destino e mantém as cobranças já emitidas',()=>{
 const data=fixture();
 const result=check(data,{id:'l5',owner_id:'c'});
 assert.ok(result.includes('Titular A · taxa R$ 110,00 → R$ 75,00'));
 assert.ok(result.includes('Titular C · taxa R$ 35,00 → R$ 70,00'));
 assert.match(result,/não transfere débitos/);
 assert.match(result,/faturas emitidas/);
});
test('casa independente conserva cotas e taxa próprias, sem colapsar os dois responsáveis',()=>{
 const data=fixture();
 data.financial_links=[{lot_id:'l4',owner_id:'c',built:true,monthly_fee:40}];
 const result=check(data,{id:'l4',built:false});
 assert.ok(result.includes('Total do mês R$ 130,00 → R$ 70,00'));
 assert.match(result,/casa independente/);
 assert.match(result,/Outras faturas com mudança de valor na prévia: 2/);
 assert.throws(()=>check(data,{id:'l4',owner_id:'c'}),/casa independente/);
});
test('respeita isenção, cota fracionada e taxa com vigência mais recente',()=>{
 const data=fixture();
 const settings=defaultSettings();settings.lighting={mode:'include',shares:0.5};
 data.allocation_rules.push({id:'regra',owner_id:'a',start_period:'2026-11',settings,fee_override:0});
 let result=check(data,{id:'l4',built:false});
 assert.ok(result.includes('Titular A · taxa R$ 0,00 → R$ 0,00'));
 assert.ok(result.includes('Total do mês R$ 20,00 → R$ 20,00'));
 assert.doesNotMatch(result,/Iluminação e áreas comuns · cotas/);
 data.fee_rules.push({owner_id:'a',amount:32,start_period:month});
 result=check(data,{id:'a',monthly_fee:100},'owners');
 assert.ok(result.includes('Titular A · taxa R$ 32,00 → R$ 32,00'));
 assert.match(result,/regras por vigência/);
});
test('ignora fechamentos, meses com fatura, manuais ou em retificação e informa o mês de referência',()=>{
 for(const flags of [{status:'closed'},{manual_billing:{}},{revision_open:true},{issued:true}]){
  const data=fixture();
  Object.assign(data.periods[0],flags);
  if(flags.issued)data.invoices.push({owner_id:'a',period_id:month});
  const result=check(data,{id:'l4',built:false});
  assert.match(result,/Sem mês aberto/);
  assert.doesNotMatch(result,/Total do mês/);
  if(!flags.status)assert.match(result,/Confira à parte/);
  data.periods.push({...fixture().periods[0],id:'2027-02'});
  assert.match(check(data,{id:'l4',built:false}),/Estimativa para 2027-02/);
 }
});
test('isola mudanças financeiras do responsável e avisa sobre o saldo inicial',()=>{
 const data=fixture();
 data.owners[0].opening_breakdown=[{period:'2025-01',amount:10}];
 assert.equal(check(data,{id:'a',name:'Outro nome',monthly_fee:null,active:true,opening_balance:0},'owners'),'');
 assert.equal(check(data,{id:'l4',built:true,monthly_fee:null,solar_opt_in:false}),'');
 const balance=check(data,{id:'a',opening_balance:-10},'owners');
 assert.ok(balance.includes('Saldo de abertura R$ 0,00 → R$ -10,00'));
 assert.match(balance,/discriminação anterior/);
 assert.doesNotMatch(balance,/Total do mês/);
 const suspended=check(data,{id:'a',active:false},'owners');
 assert.ok(suspended.includes('Total do mês R$ 140,00 → sem fatura'));
 assert.match(suspended,/Ativo para novas cobranças: Não/);
});
test('número repetido, taxa inválida e responsável ausente impedem confirmação',()=>{
 const data=fixture();
 assert.throws(()=>check(data,{id:'l5',number:'9 a'}),/já está cadastrado/);
 assert.throws(()=>check(data,{id:'l5',owner_id:'ausente'}),/responsável cadastrado/);
 for(const amount of [-1,Infinity,'abc']){
  assert.throws(()=>check(data,{id:'l4',monthly_fee:amount}),/taxa mensal/);
 }
 assert.match(check(data,{id:'novo',number:'18-B',owner_id:'c',built:false}),/Lote 18-B/);
});
