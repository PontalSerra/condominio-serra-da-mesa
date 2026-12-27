import test from 'node:test';
import assert from 'node:assert/strict';
import {closingChecks,rulePreview,worksheetChanges} from '../roteiro.js';
import {calculate} from '../finance.js';
import {bankDay,reservePreview} from '../financeiro-admin.js';
import {defaultSettings} from '../rateios.js';
import {passwordServiceMessage} from '../acesso.js';
import {reminderChannel} from '../alertas.js';
import {registerPasskey,listPasskeys,removePasskey,signInPasskey} from '../seguranca.js';
import {profileForm} from '../cadastro-pessoal.js';
const h=s=>String(s??'').replaceAll('<','&lt;'),brl=v=>Number(v).toFixed(2),ui={h,brl,fmtDate:String};
function fixture(){return {owners:[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}],lots:[{id:'1',number:'1',owner_id:'a',built:true},{id:'2',number:'2',owner_id:'b',built:true},{id:'3',number:'3',owner_id:'c',built:false}],periods:[],invoices:[],payments:[],allocation_rules:[],meter_readings:[{owner_id:'a',period_id:'2026-11',energy_prev:0,energy_curr:100,water_prev:0,water_curr:10},{owner_id:'b',period_id:'2026-11',energy_prev:0,energy_curr:50,water_prev:0,water_curr:20}]};}
const period=()=>({id:'2026-11',status:'draft',energy_rate:1,general_prev:0,general_curr:300,general_invoice:300,pump_prev:0,pump_curr:20,pump_invoice:0,pump_inside_general:true,water_divisor:1,water_unit_confirmed:true,caretaker:100,caretaker_salary_in_fee:true,caretaker_energy_prev:0,caretaker_energy_curr:30,caretaker_water_prev:0,caretaker_water_curr:10,solar_per_lot:0,extra_amount:0,extra_scope:'built',lighting:0,provision:0});
test('01.3 · o aviso de senha usa a resposta da autenticação e não inventa limites',()=>{
 assert.match(passwordServiceMessage({code:'weak_password',message:'Password should be at least 9 characters.'}),/9 caracteres/);
 assert.equal(passwordServiceMessage({code:'unknown',message:'Another error'}),'');
});
test('02.2 e 02.3 · revisão pessoal e rótulos de campos',()=>{
 const html=profileForm({},{h,lots:['1','2'],principal:true,demo:false});
 assert.match(html,/Lotes · 1, 2/);
 for(const id of ['profile-name','profile-cpf','profile-phone','profile-address-cep','profile-uf']){
  assert.ok(html.includes('for="'+id+'"')&&html.includes('id="'+id+'"'));
 }
});
test('03.2 · cliente simulado registra, lista, cancela e remove a chave sem aceitar sessão ausente',async()=>{
 let keys=[];
 const client={auth:{registerPasskey:async()=>({data:keys[0]={id:'test-key'}}),signInWithPasskey:async()=>({data:{}}),
  passkey:{list:async()=>({data:keys}),delete:async({passkeyId})=>{keys=keys.filter(k=>k.id!==passkeyId);return {};}}}};
 await registerPasskey(client);
 assert.equal((await listPasskeys(client)).length,1);
 await assert.rejects(signInPasskey(client),/não foi confirmada/);
 await removePasskey(client,'test-key');
 assert.deepEqual(await listPasskeys(client),[]);
 for(const error of [{name:'NotAllowedError'},new DOMException('Cancelado','AbortError')]){
  client.auth.registerPasskey=async()=>({error});
  await assert.rejects(registerPasskey(client),/cancelada.*senha/);
  client.auth.signInWithPasskey=async()=>({error});
  await assert.rejects(signInPasskey(client),/cancelada.*senha/);
 }
});
test('13.4 · simular taxa e cotas, sem alterar a base nem a prévia original',()=>{
 const data=fixture(),p=period();data.periods=[p];
 const rule={id:'new',owner_id:'a',start_period:p.id,end_period:'2026-12',amount:85};
 const before=structuredClone(data);
 const text=rulePreview(data,rule,'fee_rules',p.id,brl);
 assert.match(text,/75.00 → 85.00 .*10.00/);
 assert.match(text,/2026-11 a 2026-12/);
 const settings=defaultSettings();settings.lighting.mode='exclude';
 assert.match(rulePreview(data,{...rule,settings},'allocation_rules',p.id,brl),/2 → 1 participantes/);
 assert.deepEqual(data,before);
 p.status='closed';assert.match(rulePreview(data,rule,'fee_rules',p.id,brl),/sem cálculo/);
 p.status='draft';p.manual_billing={};assert.match(rulePreview(data,rule,'fee_rules',p.id,brl),/conferência à parte/);
});
test('17.2 e 17.3 · provisões, mudanças em cotas e atalhos do fechamento',()=>{
 const p=period(),data=fixture(),calc=calculate(data,p);
 const old={id:'2026-10',financial_snapshot:{allocations:{groups:{provision:{weights:{a:2,b:1}}}}}};
 const preview=closingChecks(p,calc,old,(a,l,id)=>[a,l,id].join(' '),h,brl);
 assert.match(preview,/13º · 8.33/);assert.match(preview,/2 → 1 cota/);
 assert.match(preview,/guide-salary/);assert.match(preview,/allocationrule/);
 assert.equal(closingChecks({...p,status:'closed'},calc,old,null,h,brl),'');
});
test('16.4 e 16.5 · transferência, devolução e extrato de dia sem movimento',()=>{
 const data={finance_openings:[{id:'o',balance:1000,solar:200,thirteenth:50,vacation:50}],owners:[],invoices:[],periods:[],finance_fund_movements:[]};
 const today='2027-03-20';
 const row={id:'one',kind:'deposit',moved_on:today,fund:'solar',amount:20};
 const preview=reservePreview(data,row,today,brl);
 assert.match(preview,/200.00.*220.00/);assert.match(preview,/700.00.*680.00/);
 assert.match(reservePreview(data,{...row,kind:'withdrawal'},today,brl),/200.00.*180.00/);
 assert.match(bankDay(data,today,today,ui),/Nenhum lançamento nessa data/);
 assert.equal(data.finance_fund_movements.length,0);
});
test('23.3 · comparação por vínculo apesar da reordenação, sem expor IDs nem confundir lotes repetidos',()=>{
 const base={headers:['Nome','Lotes','Taxa'],moneyColumns:[2],audit:{ownerIds:['private-A','private-B']},rows:[['A','4',1],['B','4',2]]};
 const rev={...base,audit:{ownerIds:['private-B','private-A']},rows:[['B','4',2],['A','4',4.50]]};
 const html=worksheetChanges(rev,base,h);assert.match(html,/1 linha/);assert.match(html,/3,50/);assert.doesNotMatch(html,/private-/);
 assert.match(worksheetChanges({...rev,audit:null},base,h),/repetidos/);
 assert.match(worksheetChanges(base,base,h),/Sem alteração/);
 assert.match(worksheetChanges({...base,rows:[['<b>','4',1]]},base,h),/linha retirada/i);
 assert.doesNotMatch(worksheetChanges({...base,rows:[['<b>','4',1]]},base,h),/<b>/);
});
test('26.3 · distinção entre ativo, suspenso, limite e consulta sem resposta',()=>{
 assert.match(reminderChannel(null),/Não foi possível/);
 assert.match(reminderChannel({enabled:false,stats:[]}),/suspensos/);
 assert.match(reminderChannel({enabled:true,stats:[{mills:10000}]}),/Limite mensal/);
 assert.match(reminderChannel({enabled:true,stats:[]}),/ativo agora/);
});

test('14.5 · meses independentes, com vínculo de origem mesmo em estorno integral histórico',async()=>{
 const {matchesReceiptMonth}=await import('../recebimentos.js');
 const payment={id:'pay',owner_id:'a',paid_at:'2026-11-25'};
 const data={historical_invoices:[{id:'old',owner_id:'a',period_id:'2026-09'}],historical_payment_links:[{payment_id:'pay',allocations:[{debt_id:'history:old',amount:15}]}]};
 assert.equal(matchesReceiptMonth(data,payment,'2026-11','2026-09'),true);
 assert.equal(matchesReceiptMonth(data,payment,'2026-10','2026-09'),false);
 assert.equal(matchesReceiptMonth(data,payment,'','2026-11'),false);
 assert.equal(matchesReceiptMonth(data,payment,'','2026-10',[{period:'2026-10'}]),true);
 assert.equal(matchesReceiptMonth(data,{...payment,owner_id:'b'},'','2026-09'),false);
});
