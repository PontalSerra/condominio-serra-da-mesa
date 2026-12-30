import {bankDivision,bankParts,fundResults,fundSummary,startDate,latestOpening} from './caixinhas.js';
import {documentBrand} from './marca-documentos.js';
import {archiveDate} from './papel-2025.js';
import {queryView} from './consultas-caixa.js';
import {ownerLedger} from './saldos.js';
import {receiptSummary} from './recebimentos.js';
import {solarVisibleTransactions} from './finance.js';
import {debtOverview,ownerDebtView} from './visao-debitos.js';

const tabsCaixa=[
 ['summary','Resumo'],['receipts','Recebimentos'],['owner-debts','Débitos'],
 ['payable','Contas a pagar'],['receivable','Outras contas a receber'],['controls','Controles'],
];
const controls=[
 ['queries','Consultas financeiras','Pendências, inadimplência e contas por período'],
 ['bank','Conta bancária','Saldo, movimentos e conferência com o extrato'],
 ['suppliers','Fornecedores','Cadastro e contatos para as contas a pagar'],
 ['solar','Energia solar','Recebimentos e saldos das cotas'],
 ['reserve','Férias e 13º','Reservas e pagamentos do caseiro'],
 ['extras','Despesas e taxas extras','Rateios e comprovantes do mês'],
];
export const financialSections=[...tabsCaixa,...controls];

function cashNav(section){
 const child=controls.find(([id])=>id===section);
 const selected=child?'controls':section;
 const buttons=tabsCaixa.map(([id,label])=>`<button type="button" class="btn ${selected===id?'primary':'outline'}" data-action="finance-section" data-id="${id}" aria-pressed="${selected===id}">${label}</button>`);
 return `<nav class="cash-tabs no-print" aria-label="Seções do Caixa">${buttons.join('')}</nav>`;
}

function controlsView(overview){
 const year=Number(overview.today.slice(0,4));
 const years=new Set([year,year-1,...overview.years]);
 const options=[...years].sort((a,b)=>b-a).map(y=>`<option value="${y}">${y}${y===year?' · até hoje':''}</option>`);
 return `<section class="card cash-controls"><h2>Controles</h2>
 <div class="cash-links">${controls.map(([id,label,detail])=>`<button type="button" data-action="finance-section" data-id="${id}"><span><strong>${label}</strong><small>${detail}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div>
 <form id="cash-year-form"><label class="field">Resumo financeiro anual<select name="year">${options.join('')}</select></label>
 <button type="submit" class="btn primary">Ver resumo</button></form></section>`;
}
const categories=['Água e energia','Manutenção','Materiais','Serviços','Pessoal','Tributos e tarifas','Outros'];
const cents=value=>Math.round(Number(value||0)*100);
const fromCents=value=>value/100;
const sum=(rows,key)=>rows.reduce((total,row)=>total+row[key],0);
const dayText=date=>date?date.split('-').reverse().join('/'):'—';

export function validFinancialRange(from,to,today){
 const validDate=date=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date;
 return validDate(from)&&validDate(to)&&from<=to&&to<=today;
}

export {startDate,latestOpening};
export function openingValues(fields,previous,today){
 if(today<startDate)throw Error('A abertura só pode ser registrada a partir de 01/01/2027.');
 if((fields.previous_id||null)!==(previous?.id||null))throw Error('A abertura foi alterada. Atualize o Caixa.');
 const values={previous_id:previous?.id||null,reason:(fields.reason||'').trim()};
 if(previous&&values.reason.length<10)throw Error('Explique a alteração em pelo menos 10 caracteres.');
 for(const key of ['balance','solar','thirteenth','vacation','other']){
  const raw=String(fields[key]??'').trim()||(key==='balance'?'':'0');
  if(!/^-?\d{1,12}(\.\d{1,2})?$/.test(raw)||(key!=='balance'&&Number(raw)<0))
   throw Error('Confira os valores da abertura. Informe zero quando não houver saldo.');
  values[key]=Number(raw);
 }
 if(unassigned(values)<Math.min(0,cents(values.balance)))throw Error('A soma das destinações supera o dinheiro em conta. Informe apenas o que está guardado.');
 return values;
}
function unassigned(row){
 return cents(row.balance)-['solar','thirteenth','vacation','other'].reduce((n,key)=>n+cents(row[key]),0);
}
function bankTotals(overview){
 return {incoming:overview.incoming+sum(overview.solar,'incoming'),outgoing:overview.outgoing+sum(overview.solar,'outgoing')};
}

// Limites civis do mês escolhido; não consulta datas futuras.
export function financialReportRange(month,today){
 const selected=/^\d{4}-(0[1-9]|1[0-2])$/.test(month)&&month<=today.slice(0,7)?month:today.slice(0,7);
 const [year,number]=selected.split('-').map(Number);
 const end=new Date(Date.UTC(year,number,0)).toISOString().slice(0,10);
 return {from:selected+'-01',to:end<today?end:today};
}

export function financialOverview(data,range,today){
 const overview=periodOverview(data,range,today);
 const opening=latestOpening(data);
 if(!opening||range.from<startDate)return overview;
 let initial=cents(opening.balance);
 if(range.from>startDate){
  const before=new Date(range.from+'T00:00:00Z');
  before.setUTCDate(before.getUTCDate()-1);
  const prior=bankTotals(periodOverview(data,{from:startDate,to:before.toISOString().slice(0,10)},today));
  initial+=prior.incoming-prior.outgoing;
 }
 const {incoming,outgoing}=bankTotals(overview);
 return {...overview,bank:{initial,incoming,outgoing,closing:initial+incoming-outgoing}};
}

// A conferência de despesas usa o mesmo saldo do Caixa, sem o filtro do relatório.
export function financialEntries(data,today){
 const suppliers=new Map((data.finance_suppliers||[]).map(row=>[row.id,row]));
 const paymentsByEntry=new Map();
 for(const payment of data.finance_settlements||[]){
  if(!paymentsByEntry.has(payment.entry_id))paymentsByEntry.set(payment.entry_id,[]);
  paymentsByEntry.get(payment.entry_id).push(payment);
 }
 return (data.finance_entries||[]).map(row=>{
  const payments=(paymentsByEntry.get(row.id)||[]).sort((a,b)=>b.settled_on.localeCompare(a.settled_on));
  const settled=payments.filter(p=>!p.reversed_at&&p.settled_on<=today).reduce((total,p)=>total+cents(p.amount),0);
  return {...row,supplier:suppliers.get(row.supplier_id)?.name||'',payments,settled,
   balance:row.cancelled_at?0:Math.max(cents(row.amount)-settled,0)};
 }).sort((a,b)=>a.due_on.localeCompare(b.due_on)||a.description.localeCompare(b.description,'pt-BR'));
}

function periodOverview(data,range,today){
 const {from,to}=range;
 if(!validFinancialRange(from,to,today))throw Error('Informe um período válido até hoje.');
 const inside=date=>date>=from&&date<=to;
 const entries=financialEntries(data,today);
 const ownerDebts=(data.owners||[]).map(owner=>{
  const ledger=ownerLedger(data,owner.id,today),open=ledger.rows.filter(row=>row.remaining>0);
  const credit=cents(ledger.credit);
  const overdue=open.filter(row=>row.due_date&&row.due_date<today).reduce((n,row)=>n+cents(row.remaining),0);
  return {id:owner.id,name:owner.name,balance:Math.max(cents(ledger.balance),0),credit,
   overdue:Math.max(overdue-credit,0),
   pending:ledger.pending};
 }).filter(row=>row.balance>0||row.credit>0);

 const monthlyReceipts=new Set([
  ...(data.payments||[]).map(row=>row.paid_at),
  ...(data.payment_adjustments||[]).map(row=>row.effective_on),
 ].filter(inside).map(date=>date.slice(0,7)));
 const condominium=[...monthlyReceipts].flatMap(month=>receiptSummary(data,month,today).rows)
  .filter(p=>inside(p.paid_at)&&cents(p.amount)!==0)
  .map(p=>({date:p.paid_at,category:'Condôminos',description:p.amount<0?'Devolução a condômino':'Recebimento de condômino',
   incoming:Math.max(cents(p.amount),0),outgoing:Math.max(-cents(p.amount),0)}));

 const settlements=entries.filter(entry=>!entry.cancelled_at).flatMap(entry=>entry.payments
  .filter(payment=>!payment.reversed_at&&inside(payment.settled_on)).map(payment=>{
   const paid=cents(payment.amount),receiving=entry.direction==='receivable';
   return {date:payment.settled_on,category:entry.category,description:entry.description,
    supplier:entry.supplier,incoming:receiving?paid:0,outgoing:receiving?0:paid};
  }));
 const payouts=(data.employee_payouts||[]).filter(row=>inside(row.paid_at)).map(row=>({
  date:row.paid_at,category:'Pessoal',description:row.type==='13'?'13º do caseiro':'Férias do caseiro',
  incoming:0,outgoing:cents(row.amount),
 }));
 const groupedReceipts=new Map();
 for(const movement of condominium){
  const key=movement.date+movement.description,current=groupedReceipts.get(key)||{...movement,incoming:0,outgoing:0};
  current.incoming+=movement.incoming;
  current.outgoing+=movement.outgoing;
  groupedReceipts.set(key,current);
 }
 const movements=[...groupedReceipts.values(),...settlements,...payouts,...fundResults(data,from,to)].sort((a,b)=>a.date.localeCompare(b.date)||a.category.localeCompare(b.category));
 const solar=solarVisibleTransactions(data.solar_transactions||[],today).filter(row=>inside(row.paid_at)&&row.kind!=='adjustment').map(row=>({
  date:row.paid_at,description:row.kind==='refund'?'Devolução':'Recebimento',
  incoming:row.kind==='payment'?cents(row.amount):0,outgoing:row.kind==='payment'?0:cents(row.amount),
 })).sort((a,b)=>a.date.localeCompare(b.date));

 const openEntries=entries.filter(row=>row.balance>0&&row.issued_on<=today);
 const payable=openEntries.filter(row=>row.direction==='payable');
 const otherReceivables=openEntries.filter(row=>row.direction==='receivable');
 const incoming=sum(movements,'incoming'),outgoing=sum(movements,'outgoing');
 const years=new Set();
 for(const [key,field] of [['payments','paid_at'],['payment_adjustments','effective_on'],['finance_settlements','settled_on'],['employee_payouts','paid_at'],['solar_transactions','paid_at'],['finance_fund_movements','moved_on']]){
  for(const row of data[key]||[])if(row[field]&&row[field]<=today)years.add(Number(row[field].slice(0,4)));
 }
 return {range,today,years,funds:fundSummary(data,to,from),entries,ownerDebts,movements,solar,payable,otherReceivables,incoming,outgoing,
  result:incoming-outgoing,totalPayable:sum(payable,'balance'),totalReceivable:sum(ownerDebts,'balance')+sum(otherReceivables,'balance')};
}

function status(entry,today){
 if(entry.cancelled_at)return 'Cancelada';
 if(entry.balance===0)return 'Quitada';
 if(entry.due_on<today)return 'Vencida';
 if(entry.due_on===today)return 'Vence hoje';
 return entry.settled?'Parcial':'A vencer';
}

export function financialAccountabilityReport(overview){
 const {range,today}=overview;
 const operatingRows=overview.movements.map(row=>[dayText(row.date),row.category,row.description,row.supplier||'',
  fromCents(row.incoming),fromCents(row.outgoing)]);
 const overdue=rows=>sum(rows.filter(row=>row.due_on<today),'balance');
 const byCategory=[
  ['Contas a pagar vencidas',overdue(overview.payable)],
  ['Contas a pagar a vencer',overview.totalPayable-overdue(overview.payable)],
  ['Saldos de condôminos',sum(overview.ownerDebts,'balance')],
  ['Outras contas a receber vencidas',overdue(overview.otherReceivables)],
  ['Outras contas a receber a vencer',sum(overview.otherReceivables,'balance')-overdue(overview.otherReceivables)],
 ];
 return {
  kind:'prestacao_financeira',title:'Balancete financeiro gerencial',period:dayText(range.from)+' a '+dayText(range.to),
  periodLabel:'Período das movimentações',privacy:'Prestação de contas',
  headers:['Resumo','Valor (R$)'],moneyColumns:[1],
  notes:['Demonstrativo gerencial, não um balancete contábil formal. Movimentações registradas no período; contas em aberto na posição de '+dayText(today)+'.'],
  rows:[
   ['Entradas do período',fromCents(overview.incoming)],['Saídas do período',fromCents(overview.outgoing)],
   ['Resultado do período',fromCents(overview.result)],['Total a pagar',fromCents(overview.totalPayable)],
   ['Total a receber',fromCents(overview.totalReceivable)],
   ...(sum(overview.ownerDebts,'credit')?[['Créditos disponíveis dos condôminos em '+dayText(today),fromCents(sum(overview.ownerDebts,'credit'))]]:[]),
  ],
  sections:[
   {title:'Entradas e saídas',sheetName:'Movimentações',
    headers:['Data','Categoria','Descrição','Fornecedor','Entradas (R$)','Saídas (R$)'],moneyColumns:[4,5],
    notes:['Recebimentos dos condôminos agrupados por data. Devoluções efetivas constam nas saídas.'],
    rows:operatingRows,totalRow:['TOTAL','','','',fromCents(overview.incoming),fromCents(overview.outgoing)]},
   {title:'Contas em aberto',sheetName:'Contas em aberto',periodLabel:'Posição em',period:dayText(today),
    headers:['Grupo','Saldo (R$)'],moneyColumns:[1],rows:byCategory.map(([label,value])=>[label,fromCents(value)])},
   ...(overview.bank?[{title:'Conta bancária',sheetName:'Banco',headers:['Movimentação','Valor (R$)'],moneyColumns:[1],
    notes:['Inclui as cotas solares uma única vez. Confira os valores calculados com o extrato.'],
    rows:bankRows(overview.bank).map(([label,value])=>[label,fromCents(value)])}]:[]),
   ...(overview.funds?.some(f=>f.count||f.initial)?[{
    title:'Divisão do saldo no período',sheetName:'Divisão do saldo',
    headers:['Reserva','Saldo inicial','Separado','Liberado','Rendimentos','Perdas e tarifas','Saldo final'],moneyColumns:[1,2,3,4,5,6],
    notes:['Separar e liberar valores mantém o total da conta. Rendimentos e perdas já integram o Caixa.'],
    rows:overview.funds.map(f=>[f.name,...[f.initial,f.deposit,f.withdrawal,f.interest,f.loss,f.closing].map(fromCents)])
   }]:[]),
   {title:'Movimentações de Energia Solar',sheetName:'Energia solar',
    headers:['Data','Descrição','Entradas (R$)','Devoluções (R$)'],moneyColumns:[2,3],
    rows:overview.solar.map(row=>[dayText(row.date),row.description,fromCents(row.incoming),fromCents(row.outgoing)]),
    totalRow:['TOTAL','',fromCents(sum(overview.solar,'incoming')),fromCents(sum(overview.solar,'outgoing'))]},
  ],
 };
}

export function annualCashReport(data,year,today){
 if(!/^\d{4}$/.test(year)||year>today.slice(0,4))throw Error('Escolha um ano até o atual.');
 const range={from:year+'-01-01',to:year===today.slice(0,4)?today:year+'-12-31'};
 const overview=financialOverview(data,range,today);
 const report=financialAccountabilityReport(overview);
 const months=new Map();
 for(const movement of overview.movements){
  const month=movement.date.slice(5,7);
  const line=months.get(month)||{incoming:0,outgoing:0};
  line.incoming+=movement.incoming;
  line.outgoing+=movement.outgoing;
  months.set(month,line);
 }
 const rows=Array.from(months,([month,{incoming,outgoing}])=>[month+'/'+year,fromCents(incoming),fromCents(outgoing),fromCents(incoming-outgoing)]);
 report.sections.unshift({title:'Caixa por mês',sheetName:'Caixa por mês',headers:['Mês','Entradas (R$)','Saídas (R$)','Resultado (R$)'],
  moneyColumns:[1,2,3],rows,totalRow:['TOTAL',...[overview.incoming,overview.outgoing,overview.result].map(fromCents)],
  notes:['Apenas meses com movimentação registrada. As cotas de energia solar aparecem separadamente.']});
 const credits=overview.ownerDebts.filter(o=>o.credit>0);
 if(credits.length)report.sections.push({title:'Créditos disponíveis em '+dayText(today),sheetName:'Créditos atuais',headers:['Responsável','Crédito (R$)'],moneyColumns:[1],rows:credits.map(o=>[o.name,fromCents(o.credit)])});
 return {...report,privacy:'Administração · uso interno',kind:'resumo_anual',filenamePeriod:year,title:'Resumo financeiro de '+year+(range.to.endsWith('-12-31')?'':' até '+dayText(range.to))};
}

function amount(value,brl){return brl(fromCents(value));}

const buckets=[['balance','Saldo total em 31/12/2026'],['solar','Energia solar ainda em conta'],['thirteenth','13º guardado'],['vacation','Férias guardadas'],['other','Outras reservas guardadas']];
const bankRows=bank=>[['Saldo inicial',bank.initial],['Entradas com solar',bank.incoming],['Saídas com devoluções',bank.outgoing],['Saldo final calculado',bank.closing]];
function bankSummary(bank,brl){
 return bankRows(bank).map(([label,value])=>`<div class="balance-row"><span>${label}</span><b>${amount(value,brl)}</b></div>`).join('');
}
export function checkBankDivision(data,row,today){
 const next={...data,finance_fund_movements:[...(data.finance_fund_movements||[]).filter(r=>r.id!==row.id),row]};
 const opening=latestOpening(data);
 const end=opening||today<startDate?today:lastDay;
 const at=day=>opening?financialOverview(data,{from:startDate,to:day},today).bank.closing:bankPreview(data,today,day)?.closing;
 // Somente reservas novas consomem saldo comum. Nenhuma transferência cria despesa.
 if((row.kind==='deposit'&&!row.reversed_at)||(row.kind==='withdrawal'&&row.reversed_at)){
  for(const day of new Set([row.moved_on,end])){
   const total=at(day);
   if(total==null)throw Error('Confira a referência bancária antes de separar o dinheiro.');
   if(bankParts(next,day,total).common<0)throw Error('Saldo comum insuficiente. Confira a divisão da conta.');
  }
 }
}
export function openingForm(previous,{h,brl},preview=null){
 const [labor,solar]=preview?.funds||[];
 return `<form id="bank-opening-form">
 <input type="hidden" name="previous_id" value="${h(previous?.id||'')}">
 ${!previous&&preview?`<p class="note">Fechamento estimado de 31/12/2026 em ${amount(preview.closing,brl)}. Confira as diferenças com o banco antes de registrar.</p>`:''}
 <p>Informe o saldo único de 31/12 e, dentro dele, o que está reservado. O restante será o saldo comum.</p>
 ${!previous&&(labor?.closing||solar?.closing)?`<p>Na prévia de dezembro, ${brl(labor.closing/100)} para férias e 13º e ${brl(solar.closing/100)} para energia solar. Confirme a divisão abaixo. A abertura substitui a prévia.</p>`:''}
 ${buckets.map(([key,label])=>`<label class="field">${label} (R$)<input name="${key}" type="number" step="0.01" ${key==='balance'?'required':'min="0"'} value="${h(previous?.[key]??(key==='solar'&&solar?.closing?solar.closing/100:''))}"></label>`).join('')}
 ${previous?'<label class="field">Motivo da correção<textarea name="reason" required minlength="10" maxlength="500"></textarea></label>':''}
 <label><input type="checkbox" required> Conferi o extrato e a divisão com o síndico.</label>
 <div class="actions"><button class="btn primary">${previous?'Salvar correção':'Registrar saldo inicial'}</button></div></form>`;
}
// A prévia usa a mesma regra do Caixa. Não cria receita, baixa ou abertura.
const lastDay='2026-12-31';
export function bankPreview(data,today,until=today<startDate?today:lastDay){
 const base=data.finance_bank_reference?.[0];
 if(!base||latestOpening(data)||base.statement_on>=until||until>lastDay||
    !validFinancialRange(base.statement_on,until,today))return null;
 const next=new Date(base.statement_on+'T00:00:00Z');
 next.setUTCDate(next.getUTCDate()+1);
 const from=next.toISOString().slice(0,10);
 // O extrato pode ter sido emitido durante o dia. Sem a hora das baixas,
 // a mesma data exige conferência manual para evitar uma segunda contagem.
 const ledger=periodOverview({...data,owners:[]},{from:base.statement_on,to:until},today);
 const days=new Map();
 let ambiguous=false;
 for(const row of [...ledger.movements,...ledger.solar]){
  if(row.date<from){ambiguous=true;continue;}
  const d=days.get(row.date)||{date:row.date,incoming:0,outgoing:0};
  d.incoming+=row.incoming;d.outgoing+=row.outgoing;days.set(row.date,d);
 }
 const items=[...days.values()].sort((a,b)=>a.date.localeCompare(b.date));
 const initial=cents(base.balance),incoming=sum(items,'incoming'),outgoing=sum(items,'outgoing');
 let rolling=initial;
 for(const row of items){rolling+=row.incoming-row.outgoing;row.closing=rolling;}
 return {from,until,base,initial,incoming,outgoing,closing:rolling,items,ambiguous,funds:fundSummary(data,until)};
}
export function comparePreview(data,today,fields,brl){
 const raw=String(fields.statement??'').trim().replace(',','.');
 const p=bankPreview(data,today,fields.until);
 if(!p||!fields.until||!/^-?\d{1,12}(\.\d{1,2})?$/.test(raw))throw Error('Confira a data e o saldo do extrato.');
 const delta=cents(raw)-p.closing;
 return 'Em '+dayText(p.until)+', o cálculo do Caixa é '+amount(p.closing,brl)+'. '+
  (delta?'Diferença (banco menos Caixa) de '+amount(delta,brl)+'. Confira as entradas e saídas.':'Os saldos coincidem. Confira também os movimentos.')+
  (p.ambiguous?' Há registros na data do extrato inicial. Confira o horário.':'');
}
function previewCard(data,today,{brl,h,fmtDate},expanded=false){
 const p=bankPreview(data,today);
 if(!p)return '';
 const {base,from,until,initial,incoming,outgoing,closing,items}=p;
 const at=dayText(base.statement_on)+' às '+String(base.statement_time).slice(0,5);
 const line=(label,v)=>`<div class="balance-row" style="gap:4px 12px;flex-wrap:wrap"><span>${h(label)}</span><b style="white-space:nowrap;margin-left:auto">${amount(v,brl)}</b></div>`;
 const title=today<startDate?'Saldo estimado em '+dayText(until):'Fechamento estimado de 31/12/2026';
 return `<section class="card no-print">
  <div class="sect"><h2 style="font-size:1.08rem">${title}</h2><strong style="font-size:1.35em">${amount(closing,brl)}</strong></div>
  ${expanded?bankDivision(data,until,closing,{brl,h,fmtDate}):''}
  <details><summary>Como o saldo foi calculado</summary>
  ${line('Extrato de '+at,initial)}
  ${line('Entradas desde '+dayText(from),incoming)}
  ${line('Saídas desde '+dayText(from),outgoing)}</details>
  ${p.ambiguous?'<p class="note" role="alert">Há lançamentos na data do extrato inicial. Confira o horário e o saldo de referência.</p>':''}
  ${!expanded?'<button class="btn outline" data-action="finance-section" data-id="bank">Conferir com o extrato</button>':`
   <details><summary>Movimentos por dia</summary>
   ${items.map(d=>`<div style="margin:12px 0">${line(dayText(d.date),d.closing)}<div class="mini">Entradas ${amount(d.incoming,brl)} · Saídas ${amount(d.outgoing,brl)}</div></div>`).join('')}</details>
   <details><summary>Conferir com o extrato</summary>
   <form id="bank-preview-form" class="actions finance-range">
    <label class="field">Data do extrato<input type="date" name="until" required min="${from}" max="${until}" value="${until}"></label>
    <label class="field">Saldo do extrato sem limite (R$)<input type="number" name="statement" step="0.01" required></label>
    <button class="btn primary" type="submit">Comparar</button>
   </form><output id="preview-difference" aria-live="polite"></output>
   </details>`}
 </section>`;
}

function bankView(data,overview,{brl,h,fmtDate}){
 const opening=latestOpening(data);
 if(!opening)return (previewCard(data,overview.today,{brl,h,fmtDate},true)||'<section class="card"><h2>Conta bancária</h2><p>O saldo e sua divisão estarão disponíveis com a referência do extrato ou a abertura da conta.</p></section>')+
  (overview.today<startDate?'<p class="mini">Abertura oficial em 01/01/2027.</p>':'<section class="card"><button class="btn primary" data-action="finance-opening">Registrar saldo inicial</button></section>');
 const all=financialOverview(data,{from:startDate,to:overview.today},overview.today);
 return `<section class="card"><div class="sect"><h2>Saldo em ${h(fmtDate(overview.today))}</h2><strong style="font-size:1.35em">${amount(all.bank.closing,brl)}</strong></div>
 ${bankDivision(data,overview.today,all.bank.closing,{brl,h,fmtDate})}
 <details><summary>Como o saldo foi calculado</summary>${bankSummary(all.bank,brl)}</details>
 <details><summary>Movimentos de ${h(fmtDate(overview.range.from))} a ${h(fmtDate(overview.range.to))}</summary>${cashTable([...overview.movements,...overview.solar.map(r=>({...r,category:"Energia solar"}))].sort((a,b)=>a.date.localeCompare(b.date)),{brl,h,fmtDate})}</details>
 <details><summary>Conferir com o extrato</summary>
 <form id="bank-compare-form" class="actions finance-range"><label class="field">Data do extrato<input type="date" name="until" required min="${startDate}" max="${overview.today}" value="${overview.today}"></label><label class="field">Saldo do extrato (R$)<input type="number" name="statement" required step="0.01"></label>
 <button class="btn outline">Comparar</button></form><output id="bank-difference" aria-live="polite"></output></details>
 <details><summary>Composição na abertura</summary>
 ${buckets.map(([key,label])=>`<div class="balance-row"><span>${label}</span><b>${brl(opening[key])}</b></div>`).join('')}
 <div class="balance-row"><span>Saldo comum inicial</span><b>${amount(unassigned(opening),brl)}</b></div>
 <p>Esses valores mostram a divisão inicial do dinheiro. As provisões trabalhistas são acompanhadas em Férias e 13º.</p>
 ${data.finance_openings.map(row=>`<p>${h(fmtDate(row.created_at))} · ${brl(row.balance)} · ${h(row.reason||'Registro inicial')}</p>`).join('')}
 <button data-action="finance-opening" class="btn outline">Corrigir abertura</button></details></section>`;
}

export function bankDay(data,day,today,ui){
 if(!validFinancialRange(day,day,today))throw Error('Confira a data informada.');
 const entries=periodOverview(data,{from:day,to:day},today);
 const rows=[...entries.movements,...entries.solar.map(r=>({...r,category:"Energia solar"}))];
 return '<details open><summary>Movimentos de '+dayText(day)+'</summary>'+
  (rows.length?cashTable(rows,ui):'<p>Nenhum lançamento nessa data.</p>')+
  '<p>Compare também os dias anteriores. Uma diferença de saldo pode ter começado antes dessa data.</p></details>';
}
export function reservePreview(data,row,today,brl){
 const next={...data,finance_fund_movements:[...(data.finance_fund_movements||[]).filter(r=>r.id!==row.id),row]};
 const opening=latestOpening(data),end=opening||today<startDate?today:lastDay;
 const balances=state=>{
  const total=opening?financialOverview(state,{from:startDate,to:end},today).bank?.closing:bankPreview(state,today,end)?.closing;
  const parts=bankParts(state,end,total??0),fund=parts.funds.find(f=>f.fund===row.fund);
  return {total,common:total==null?null:parts.common,fund:fund.closing,name:fund.name};
 };
 const a=balances(data),b=balances(next);
 const transfer=['deposit','withdrawal'].includes(row.kind);
 const move=transfer?(b.fund>a.fund?'Saldo comum → '+a.name:a.name+' → Saldo comum'):(row.kind==='interest'?'Rendimento · ':'Perda ou tarifa · ')+a.name;
 const money=v=>v==null?'A conferir':amount(v,brl);
 return [(row.reversed_at?'Estornar · ':'')+move,dayText(row.moved_on)+' · '+brl(Number(row.amount)),
  'Posição em '+dayText(end),'Saldo comum · '+money(a.common)+' → '+money(b.common),
  a.name+' · '+money(a.fund)+' → '+money(b.fund),
  'Total na conta · '+money(a.total)+' → '+money(b.total),'Confirmar movimento?'].join('\n');
}
function cashTable(rows,{h,brl,fmtDate}){
 return `<div class="table-wrap"><table><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Entradas</th><th>Saídas</th></tr></thead>
 <tbody>${rows.map(row=>`<tr${row.outgoing&&archiveDate(row.date)?' class="paper-2025"':''}><td>${h(fmtDate(row.date))}</td><td>${h(row.description)}${row.supplier?`<small class="invoice-competence">${h(row.supplier)}</small>`:''}</td>
 <td>${h(row.category)}</td><td class="amount">${row.incoming?amount(row.incoming,brl):'—'}</td><td class="amount">${row.outgoing?amount(row.outgoing,brl):'—'}</td></tr>`).join('')||'<tr><td colspan="5">Sem movimentações no período.</td></tr>'}</tbody></table></div>`;
}

function entriesTable(entries,overview,{h,brl,fmtDate}){
 return `<div class="table-wrap"><table><thead><tr><th>Descrição</th><th>Vencimento</th><th>Valor</th><th>Saldo</th><th>Situação</th><th></th></tr></thead>
 <tbody>${entries.map(row=>`<tr${row.direction==='payable'&&archiveDate(row.due_on)?' class="paper-2025"':''}><td><strong>${h(row.description)}</strong><small class="invoice-competence">${h(row.supplier||row.category)}</small></td>
 <td>${h(fmtDate(row.due_on))}</td><td class="amount">${brl(row.amount)}</td><td class="amount">${amount(row.balance,brl)}</td>
 <td>${h(status(row,overview.today))}</td><td><button class="btn sm outline" data-action="finance-entry" data-id="${h(row.id)}">Abrir</button> ${dueDateButton(row,h)}</td></tr>`).join('')||
 '<tr><td colspan="6">Nenhuma conta lançada.</td></tr>'}</tbody></table></div>`;
}

function ownersTable(debts,{h,brl}){
 return `<div class="table-wrap"><table><thead><tr><th>Responsável</th><th>Saldo em aberto</th><th>Valor vencido</th><th>Crédito</th></tr></thead>
 <tbody>${debts.map(row=>`<tr><td>${h(row.name)}${row.pending?'<small class="invoice-competence">Saldo anterior em conferência</small>':''}</td>
 <td class="amount">${amount(row.balance,brl)}</td><td class="amount">${amount(row.overdue,brl)}</td><td class="amount">${amount(row.credit,brl)}</td></tr>`).join('')||
 '<tr><td colspan="4">Sem saldos em aberto ou créditos.</td></tr>'}</tbody></table></div>`;
}

function supplierTable(suppliers,{h}){
 return `<div class="table-wrap"><table><thead><tr><th>Fornecedor</th><th>Contato</th><th>Situação</th><th></th></tr></thead>
 <tbody>${suppliers.slice().sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(row=>`<tr><td>${h(row.name)}</td>
 <td>${h(row.contact||'—')}</td><td>${row.active?'Ativo':'Inativo'}</td><td><button class="btn sm outline" data-action="finance-supplier" data-id="${h(row.id)}">Editar</button></td></tr>`).join('')||
 '<tr><td colspan="4">Nenhum fornecedor cadastrado.</td></tr>'}</tbody></table></div>`;
}

export function financialView(data,section,overview,ui){
 const {h,brl,fmtDate}=ui;
 const tabs=cashNav(section);
 if(section==='queries')return tabs+queryView(data,overview,ui);
 if(section==='bank')return tabs+bankView(data,overview,ui);
 if(section==='controls')return tabs+controlsView(overview);
 if(section==='reserve'||section==='extras')return tabs+ui.periodControl(section);
 if(section==='receipts')return tabs+ui.receiptContent();
 if(section==='solar')return tabs+ui.solarContent();
 if(section==='owner-debts')return tabs+ownerDebtView(debtOverview(data,overview.today),ui)+`<details class="card"><summary>Saldos e créditos por responsável</summary>${ownersTable(overview.ownerDebts,ui)}</details>`;
 if(section==='suppliers')return tabs+`<section class="card"><div class="sect"><h2>Fornecedores</h2><button class="btn primary" data-action="finance-supplier">Novo fornecedor</button></div>
  ${supplierTable(data.finance_suppliers||[],ui)}</section>`;
 if(section==='payable'||section==='receivable'){
  const receiving=section==='receivable';
  const rows=overview.entries.filter(row=>row.direction===section);
  const label=receiving?'Outras contas a receber':'Contas a pagar';
  const button=receiving?'Nova conta a receber':'Nova conta a pagar';
  return tabs+`<section class="card"><div class="sect"><h2>${label}</h2><button class="btn primary" data-action="finance-new" data-id="${section}">${button}</button></div>
   ${entriesTable(rows,overview,ui)}</section>`+(receiving?`<section class="card"><div class="sect"><div><h2>Saldos dos condôminos</h2><p>Posição em ${h(fmtDate(overview.today))}.</p></div>
   <div class="actions"><button class="btn outline" data-action="finance-section" data-id="owner-debts">Ver débitos por condômino</button>
   <button class="btn outline" data-action="paymentnew">Registrar recebimento</button></div></div></section>`:'');
 }
 const metrics=[['Entradas no período',overview.incoming],['Saídas no período',overview.outgoing],['Resultado do período',overview.result],
  ['Total a pagar',overview.totalPayable],['Total a receber',overview.totalReceivable],['Créditos dos condôminos',sum(overview.ownerDebts,'credit')]];
 const range=overview.range;
 return tabs+previewCard(data,overview.today,ui)+`<section class="card">
  <div class="sect"><h2>Movimentações do condomínio</h2><button class="btn primary" data-action="finance-paid-expense">Registrar despesa paga</button><button class="btn outline" data-action="nav" data-id="despesaspagas">Despesas pagas</button><button class="btn outline" data-action="finance-report">Balancete financeiro gerencial</button></div>
  <form id="finance-range-form" class="actions finance-range"><label class="field">De<input type="date" name="from" value="${h(range.from)}" max="${h(overview.today)}" required></label>
   <label class="field">Até<input type="date" name="to" value="${h(range.to)}" max="${h(overview.today)}" required></label><button class="btn outline" type="submit">Consultar</button></form>
  <p class="mini">As entradas e saídas abaixo não incluem cotas solares. As pendências mostram a posição de hoje.</p>
  <div class="finance-metrics">${metrics.map(([label,value])=>`<div class="metric"><small>${label}</small><div class="num">${amount(value,brl)}</div></div>`).join('')}</div>
  ${overview.bank?`<h3>Saldo consolidado com energia solar</h3>${bankSummary(overview.bank,brl)}<button type="button" class="btn outline" data-action="finance-section" data-id="bank">Abrir conta bancária</button><h3>Movimentações sem as cotas solares</h3>`:''}
  ${cashTable(overview.movements,ui)}</section>`;
}

const expenseWords=text=>new Set(String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 .toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!['dos','das','com','para','ltda','eireli','pagamento','pix'].includes(w)));
function similarWords(words,text){
 const other=expenseWords(text);
 const shared=[...other].filter(w=>words.has(w));
 return shared.length>=2||shared.length===1&&(words.size===1||other.size===1);
}

// Conta aberta pode ter vencido há meses. Para baixas já realizadas, use a
// data real e uma janela curta para não misturar parcelas ou meses diferentes.
export function paidExpenseMatches(entries,{description,date,amount},today){
 const words=expenseWords(description),value=cents(amount),day=Date.parse(date);
 const distance=d=>Math.abs(Date.parse(d)-day)/86400000;
 const matches=[];
 for(const entry of entries){
  if(entry.direction!=='payable'||entry.cancelled_at)continue;
  const supplier=similarWords(words,entry.supplier);
  const text=supplier||similarWords(words,entry.description);
  const payments=entry.payments.filter(p=>!p.reversed_at&&p.settled_on<=today);
  const paid=payments.find(p=>cents(p.amount)===value&&p.settled_on===date)
   ||payments.find(p=>text&&cents(p.amount)===value&&distance(p.settled_on)<=7);
  const days=Math.min(distance(entry.issued_on),distance(entry.due_on));
  const sameAmount=entry.balance===value||cents(entry.amount)===value;
  const open=entry.balance>0&&((sameAmount&&(text||days<=3))||(text&&days<=7));
  if(!paid&&!open)continue;
  const canSettle=entry.balance>=value&&entry.issued_on<=date;
  const score=(paid?8:0)+(text?4:0)+(sameAmount?2:0)+(days===0?1:0);
  matches.push({entry,paid,canSettle,score});
 }
 return matches.sort((a,b)=>b.score-a.score||b.entry.due_on.localeCompare(a.entry.due_on));
}

export function paidExpenseReview(matches,draft,{h,brl,fmtDate,today}){
 const value=brl(draft.amount),date=h(fmtDate(draft.date));
 return `<p><strong>${value} em ${date}</strong> · ${h(draft.description)} · ${h(draft.category)}</p>
  <p class="note" role="status">Encontramos lançamentos parecidos. Confira antes de registrar outra saída.</p>
  ${matches.map(({entry,paid,canSettle})=>`<section class="card">
   <h3>${h(entry.description)}</h3>
   <p>${h(entry.supplier||'Sem fornecedor')} · ${h(entry.category)} · <strong>${h(status(entry,today))}</strong></p>
   <p>Total ${brl(entry.amount)} · Vencimento ${h(fmtDate(entry.due_on))}<br>Saldo em aberto <strong>${amount(entry.balance,brl)}</strong></p>
   ${paid?`<p class="note alert"><strong>Já há um pagamento de ${value} em ${h(fmtDate(paid.settled_on))}.</strong> Se for o mesmo, saia sem registrar.</p>`:''}
   <details><summary>Conferir a conta e as baixas</summary>
    <p>Lançada em ${h(fmtDate(entry.issued_on))}</p>
    ${entry.payments.filter(p=>!p.reversed_at&&p.settled_on<=today).map(p=>`<p>${brl(p.amount)} em ${h(fmtDate(p.settled_on))}${p.reference?' · '+h(p.reference):''}</p>`).join('')||'<p>Nenhum pagamento registrado.</p>'}
   </details>
   ${canSettle?`<p>A baixa mantém a descrição e a categoria desta conta. Saldo após o pagamento <strong>${amount(entry.balance-cents(draft.amount),brl)}</strong>.</p>
    <button class="btn primary" type="submit" name="settle" value="${h(entry.id)}">${paid?'Confirmar outra baixa':'Dar baixa'} de ${value} nesta conta</button>`:
    entry.balance>0?`<p>${entry.issued_on>draft.date?'O pagamento é anterior ao lançamento.':'O pagamento supera o saldo em aberto.'} Confira os dados.</p>`:''}
  </section>`).join('')}
  <div class="actions">
   <button type="button" class="btn outline" data-pontal-back>Voltar para corrigir</button>
   <button type="button" class="btn outline" data-action="finance-paid-dismiss">Sair sem registrar</button>
  </div>
  <p>É uma despesa diferente? Uma nova saída de ${value} será registrada em ${date}.</p>
  <button type="submit" name="newExpense" class="btn outline">Sim, registrar nova despesa</button>`;
}

export function paidExpenseForm({h,today}){
 return `<form id="paid-expense-form">
  <p class="note">Use a data real do pagamento. Despesas anteriores a 01/01/2027 ficam no histórico e não reduzem o saldo de abertura.</p>
  <p>Os moradores verão a descrição, categoria, data, valor e comprovante. Oculte dados pessoais e bancários desnecessários antes de anexar.</p>
  <p>Inclua o nome do fornecedor na descrição, se souber. Antes de salvar, o Caixa verifica se a despesa já foi lançada.</p>
  <label class="field">O que foi pago?<input name="description" placeholder="Ex.: Torneira para a portaria" minlength="3" maxlength="200" required></label>
  <div class="form-grid two"><label class="field">Valor pago (R$)<input type="number" name="amount" min="0.01" max="9999999999.99" step="0.01" required></label>
   <label class="field">Data do pagamento<input type="date" name="settled_on" value="${h(today)}" max="${h(today)}" required></label></div>
  <label class="field">Categoria<select name="category">${categories.map(c=>`<option${c==='Outros'?' selected':''}>${h(c)}</option>`).join('')}</select></label>
  <label class="field">Comprovante (opcional)<input type="file" name="receipt" accept="image/jpeg,image/png,image/webp,application/pdf"></label>
  <button class="btn primary" type="submit">Salvar despesa paga</button></form>`;
}

export function financialEntryForm(direction,suppliers,{h,today}){
 const payable=direction==='payable';
 return `<form id="finance-entry-form" data-direction="${direction}">
  <label class="field">Descrição<input name="description" required minlength="3" maxlength="200"></label>
  ${payable?`<label class="field">Fornecedor<select name="supplier_id"><option value="">Sem fornecedor cadastrado</option>
   ${suppliers.filter(row=>row.active).slice().sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(row=>`<option value="${h(row.id)}">${h(row.name)}</option>`).join('')}</select></label>
   <button class="btn outline" type="button" data-action="finance-inline-supplier">Cadastrar fornecedor aqui</button>`:
   `<div class="note">Use esta opção para dinheiro novo que entra no condomínio. Para separar ou devolver dinheiro já existente, movimente a reserva.
    <div class="actions"><button class="btn light" type="button" data-action="finance-fund-new" data-id="labor">Férias e 13º</button>
    <button class="btn light" type="button" data-action="finance-fund-new" data-id="solar">Energia solar</button></div></div>`}
  <label class="field">Categoria<input name="category" list="finance-categories" required minlength="2" maxlength="80"></label>
  <datalist id="finance-categories">${categories.map(category=>`<option value="${category}">`).join('')}</datalist>
  <div class="form-grid two"><label class="field">Data do lançamento<input type="date" name="issued_on" value="${h(today)}" max="${h(today)}" required></label>
   <label class="field">Vencimento<input type="date" name="due_on" value="${h(today)}" required></label></div>
  <label class="field">Valor (R$)<input type="number" name="amount" required min="0.01" max="9999999999.99" step="0.01"></label>
  <button class="btn primary" type="submit">Salvar conta</button></form>`;
}

export function financialSettlementForm(entry,{h,brl,today}){
 const payable=entry.direction==='payable';
 return `<form id="finance-settlement-form" data-public="${payable?'yes':'no'}" data-entry="${h(entry.id)}">
  ${payable?'<p class="note">Os moradores verão a descrição, categoria, data, valor e comprovante. Oculte dados pessoais e bancários desnecessários antes de anexar.</p>':''}
  <p>Saldo em aberto <strong>${amount(entry.balance,brl)}</strong></p>
  <label class="field">${payable?'Data do pagamento':'Data do recebimento'}<input type="date" name="settled_on" value="${h(today)}" min="${h(entry.issued_on)}" max="${h(today)}" required></label>
  <label class="field">Valor (R$)<input type="number" name="amount" min="0.01" step="0.01" max="${entry.balance/100}" value="${entry.balance/100}" required></label>
  <label class="field">Referência<input name="reference" maxlength="200"></label>
  <label class="field">Comprovante<input type="file" name="receipt" accept="image/jpeg,image/png,image/webp,application/pdf"></label>
  <button class="btn primary" type="submit">Confirmar baixa</button></form>`;
}

function dueDateButton(entry,h){
 return entry.direction==='payable'&&!entry.cancelled_at?`<button class="btn sm outline" data-action="finance-due" data-id="${h(entry.id)}">Alterar vencimento</button>`:'';
}

export function financialEntryDetails(entry,{h,brl,fmtDate,today}){
 const payable=entry.direction==='payable',recording=payable?'Registrar pagamento':'Registrar recebimento';
 const html=`${documentBrand}<p>${h(entry.category)}${entry.supplier?' · '+h(entry.supplier):''} · Vencimento ${h(fmtDate(entry.due_on))} · ${h(status(entry,today))}</p>
  <p>Valor total <strong>${brl(entry.amount)}</strong> · Saldo <strong>${amount(entry.balance,brl)}</strong></p>
  ${entry.cancellation_reason?`<p class="note">${h(entry.cancellation_reason)}</p>`:''}
  ${entry.balance>0?`<button class="btn primary" data-action="finance-settle" data-id="${h(entry.id)}">${recording}</button>`:''}
  ${dueDateButton(entry,h)}
  <h3>Histórico de baixas</h3>
  ${entry.payments.filter(row=>!row.reversed_at).map(row=>`<div class="balance-row"><div><strong>${brl(row.amount)}</strong> · ${h(fmtDate(row.settled_on))}
   ${row.reference?`<small class="invoice-competence">${h(row.reference)}</small>`:''}
   </div>
   <div class="actions">${row.receipt_path?`<button class="btn sm outline" data-action="finance-receipt" data-id="${h(row.id)}">Comprovante</button>`:''}
   ${row.reversed_at?'':`<button class="btn sm outline" data-action="finance-correct" data-kind="settlement" data-id="${h(row.id)}">Estornar baixa</button>`}</div></div>`).join('')||'<p>Nenhuma baixa registrada.</p>'}
  ${entry.payments.some(row=>row.reversed_at)?`<details class="no-print"><summary>Consultar auditoria das baixas</summary>${entry.payments.filter(row=>row.reversed_at).map(row=>`<p>${brl(row.amount)} · ${h(fmtDate(row.settled_on))} · ${h(row.reversal_reason)}</p>`).join('')}</details>`:''}
  ${entry.cancelled_at||entry.settled>0?'':`<button class="btn outline" data-action="finance-correct" data-kind="entry" data-id="${h(entry.id)}">Cancelar conta</button>`}`;
 return payable&&archiveDate(entry.due_on)?`<section class="paper-2025 paper-document">${html}</section>`:html;
}

export function financialSupplierForm(supplier,h){
 return `<form id="finance-supplier-form" data-id="${h(supplier?.id)}">
  <label class="field">Nome do fornecedor<input name="name" required minlength="2" maxlength="160" value="${h(supplier?.name)}"></label>
  <label class="field">Contato<input name="contact" maxlength="160" value="${h(supplier?.contact)}"></label>
  ${supplier?`<p><label><input type="checkbox" name="active" ${supplier.active?'checked':''}> Fornecedor ativo</label></p>`:''}
  <button class="btn primary" type="submit">Salvar fornecedor</button></form>`;
}
