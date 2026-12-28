import test from 'node:test';import assert from 'node:assert/strict';import {calculate,fee,provisions} from '../finance.js';import {defaultSettings} from '../rateios.js';
function fixture(){return {owners:[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}],lots:[{id:'1',number:'1',owner_id:'a',built:true},{id:'2',number:'2',owner_id:'b',built:true},{id:'3',number:'3',owner_id:'c',built:false}],periods:[],invoices:[],payments:[],allocation_rules:[],meter_readings:[{owner_id:'a',period_id:'2026-11',energy_prev:0,energy_curr:100,water_prev:0,water_curr:10},{owner_id:'b',period_id:'2026-11',energy_prev:0,energy_curr:50,water_prev:0,water_curr:20}]};}
const period=()=>({id:'2026-11',status:'draft',energy_rate:1,general_prev:0,general_curr:300,general_invoice:300,pump_prev:0,pump_curr:20,pump_invoice:0,pump_inside_general:true,water_divisor:1,water_unit_confirmed:true,caretaker:100,caretaker_salary_in_fee:true,caretaker_energy_prev:0,caretaker_energy_curr:30,caretaker_water_prev:0,caretaker_water_curr:10,solar_per_lot:0,extra_amount:0,extra_scope:'built',lighting:0,provision:0});
test('energia central contém bomba e caseiro, sem duplicar componentes',()=>{const c=calculate(fixture(),period());assert.deepEqual(c.errors,[]);assert.equal(c.lightingKwh,100);assert.equal(c.caretakerEnergy,30);assert.equal(c.waterTotal,40);assert.equal(c.caretakerWaterCost,5);assert.equal(c.energyDifference,0);assert.equal(c.result.reduce((s,r)=>s+Math.round(r.total*100),0),50444);assert.equal(c.result.flatMap(r=>r.items).filter(i=>i.code==='salary').reduce((s,i)=>s+i.amount,0),0);});
test('salário pode ser cobrado separadamente, sem alterar energia',()=>{const c=calculate(fixture(),{...period(),caretaker_salary_in_fee:false});assert.equal(c.result.reduce((s,r)=>s+Math.round(r.total*100),0),60444);assert.equal(c.expectedEnergy,300);});
test('energia da bomba fora do central é conciliada separadamente',()=>{const c=calculate(fixture(),{...period(),general_curr:280,general_invoice:280,pump_inside_general:false});assert.deepEqual(c.errors,[]);assert.equal(c.lightingKwh,100);assert.equal(c.result.reduce((s,r)=>s+Math.round(r.total*100),0),50444);});
test('provisão usa7/36 e arredonda o total, sem percentual aproximado',()=>{assert.deepEqual(provisions(1621),{thirteenth:135.08,vacation:180.11,total:315.19});});
test('taxa de exceção zero não exclui participante construído dos rateios',()=>{const d=fixture();d.allocation_rules=[{id:'r',owner_id:'a',start_period:'2026-11',end_period:null,fee_override:0,settings:defaultSettings(),reason:'Exceção de taxa'}];assert.equal(fee(d,d.owners[0],'2026-11'),0);assert.equal(calculate(d,period()).allocationGroups.lighting.weights.a,1);});
test('saldo e revisão pendentes impedem considerar cobrança conferida',()=>{const d=fixture();d.owners[0].opening_balance_reviewed=false;const c=calculate(d,{...period(),review_flags:[{id:'x',detail:'Conferir medidor',resolved:false}]});assert.match(c.errors.join(' '),/saldo de abertura/);assert.match(c.errors.join(' '),/Conferir medidor/);});
test('diferença financeira e leitura inválida são bloqueadas',()=>{const d=fixture();d.meter_readings[0].energy_curr=-1;const c=calculate(d,{...period(),general_invoice:400});assert.match(c.errors.join(' '),/inválida/);assert.match(c.errors.join(' '),/não conciliam/);});
test('apenas lote vazio pode ser incluído e receber o mesmo grupo',()=>{const d=fixture(),settings=defaultSettings();for(const k of Object.keys(settings))settings[k].mode='include';d.allocation_rules=[{id:'r',owner_id:'c',start_period:'2026-11',end_period:null,settings,fee_override:35,reason:'Participa mesmo com lote vazio'}];const c=calculate(d,period());assert.equal(c.allocationGroups.lighting.count,3);assert.equal(c.result.find(r=>r.owner.id==='c').items.find(i=>i.code==='fee').amount,35);assert.ok(c.result.find(r=>r.owner.id==='c').items.find(i=>i.code==='lighting').amount>0);});
test('duas casas independentes no mesmo lote têm responsabilidades e cotas próprias',()=>{const d=fixture();d.lots=d.lots.filter(l=>l.owner_id!=='b');d.financial_links=[{id:'link',lot_id:'1',owner_id:'b',built:true,monthly_fee:75}];const c=calculate(d,period());assert.deepEqual(c.errors,[]);assert.equal(c.allocationGroups.lighting.count,2);assert.equal(c.allocationGroups.lighting.weights.a,1);assert.equal(c.allocationGroups.lighting.weights.b,1);assert.equal(c.result.find(r=>r.owner.id==='b').items.find(i=>i.code==='fee').amount,75);assert.equal(c.result.reduce((s,r)=>s+Math.round(r.total*100),0),50444);});

test('arredondamento mensal usa centavos e desconta o crédito da última fatura do mesmo titular',()=>{
 const d=fixture(),p=period();
 d.roundMonthlyInvoices=true;
 d.lots.find(l=>l.owner_id==='c').monthly_fee=35.27;
 const row=()=>calculate(d,p).result.find(r=>r.owner.id==='c');
 assert.equal(row().total,36);
 assert.equal(row().items.find(i=>i.code==='rounding').amount,0.73);
 d.invoices=[{owner_id:'c',period_id:'2026-09',items:row().items},{owner_id:'a',period_id:'2026-10',items:[{code:'rounding',amount:0.23}]}];
 assert.equal(row().items.find(i=>i.code==='rounding_discount').amount,-0.73);
 assert.equal(row().items.find(i=>i.code==='rounding').amount,0.46);
 assert.equal(row().total,35);
 d.lots.find(l=>l.owner_id==='c').monthly_fee=0.2;
 assert.equal(row().total,0);
 assert.equal(row().items.find(i=>i.code==='rounding_carry').amount,0.53);
});

test('131 · centavos transitam entre automático e manual sem duplicar saldos nem misturar titulares',async()=>{
 const {manualFields}=await import('../manual.js');
 const {ownerLedger}=await import('../saldos.js');
 for(const manualFirst of [false,true]){
  const d=fixture();d.roundMonthlyInvoices=true;
  const prior={id:'original',period_id:'2026-11',owner_id:'c',current_amount:50.12,items:[{code:'fee',amount:50.12}]};
  d.invoices=[prior];d.payments=[{id:'pg',owner_id:'c',paid_at:'2026-12-12',amount:50}];
  d.invoice_deferrals=[{id:'original',amount:0.12,effective_on:'2026-12-13'}];
  assert.equal(ownerLedger(d,'c','2026-12-12').balance,0.12);
  assert.equal(ownerLedger(d,'c','2026-12-13').balance,0);
  assert.equal(ownerLedger(d,'c').paid,50);
  const step=(id,manual,base,add,sub,total)=>{
   const p={...period(),id};d.meter_readings.forEach(m=>m.period_id=id);
   d.lots.find(l=>l.owner_id==='c').monthly_fee=base;
   if(manual)p.manual_billing={rows:Object.fromEntries(d.owners.map(o=>[o.id,Object.fromEntries(Object.keys(manualFields).map(k=>[k,k==='fee'?base:0]))]))};
   const calc=calculate(d,p);
   assert.deepEqual(calc.errors,[]);
   const row=calc.result.find(r=>r.owner.id==='c');
   assert.equal(row.total,total);
   assert.equal(row.items.find(i=>i.code==='rounding_previous')?.amount??0,add);
   assert.equal(row.items.find(i=>i.code==='rounding_deferred')?.amount??0,sub);
   assert.ok(!calc.result.find(r=>r.owner.id==='a').items.some(i=>i.code==='rounding_previous'));
   assert.deepEqual(calculate(d,p).result,calc.result);
   d.invoices.push({id,period_id:id,owner_id:'c',items:row.items,current_amount:total});
  };
  step('2026-12',manualFirst,98.95,0.12,-0.07,99);
  step('2027-01',!manualFirst,51.93,0.07,0,52);
  step('2027-02',manualFirst,77.21,0,-0.21,77);
  assert.equal(ownerLedger(d,'c').outstanding,228);
  assert.equal(prior.current_amount,50.12);
 }
});
test('131 · a soma cobrada mais os centavos adiados equivale ao valor exato, inclusive com mês zerado',async()=>{
 const {monthlyRounding}=await import('../manual.js');
 for(let old=0;old<100;old++)for(let next=0;next<100;next++){
  const items=[{code:'fee',amount:next/100}];
  monthlyRounding({invoices:[{period_id:'2026-12',owner_id:'x',items:[{code:'rounding_deferred',amount:-old/100}]}]},'2027-01','x',items);
  const billed=items.reduce((s,i)=>s+Math.round(i.amount*100),0);
  const rest=Math.round(-(items.find(i=>i.code==='rounding_deferred')?.amount||0)*100);
  assert.equal(billed,Math.floor((old+next)/100)*100);assert.equal(billed+rest,old+next);
 }
});

test('191 · planilha manual e automática recebem rubricas antes de adiar os centavos',async()=>{
 const {manualFields}=await import('../manual.js');
 for(const manual of [false,true]){
  const d=fixture(),p={...period(),id:'2027-01'};
  d.roundMonthlyInvoices=true;
  d.late_fees={version:2,today:'2027-01-30',rates:[],enabled:true};
  d.meter_readings.forEach(m=>m.period_id=p.id);
  d.invoices=[{id:'d',owner_id:'c',period_id:'2026-12',current_amount:100,due_date:'2027-01-20'}];
  d.payments=[{id:'p',owner_id:'c',paid_at:'2027-01-30',amount:100}];
  d.lots.find(l=>l.owner_id==='c').monthly_fee=100;
  if(manual)p.manual_billing={rows:Object.fromEntries(d.owners.map(o=>[o.id,Object.fromEntries(Object.keys(manualFields).map(k=>[k,k==='fee'?100:0]))]))};
  const c=calculate(d,p);assert.deepEqual(c.errors,[]);
  const row=c.result.find(r=>r.owner.id==='c');
  assert.deepEqual(row.items.filter(x=>x.code.startsWith('late')).map(x=>x.amount),[2,.33]);
  assert.equal(row.total,102);
  assert.equal(row.items.find(x=>x.code==='rounding_deferred').amount,-.33);
  assert.equal(c.result.filter(r=>r.items.some(x=>x.code==='lateFine')).length,1);
 }
});
