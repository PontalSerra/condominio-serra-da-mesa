import {ownerLedger} from './saldos.js';
import {receiptSummary} from './recebimentos.js';
import {solarVisibleTransactions} from './finance.js';
import {debtOverview,ownerDebtView} from './visao-debitos.js';

export const financialSections=[
 ['summary','Resumo'],['receipts','Recebimentos'],['solar','Energia solar'],['payable','Contas a pagar'],['receivable','Contas a receber'],['owner-debts','Débitos dos condôminos'],['suppliers','Fornecedores'],
];
const categories=['Água e energia','Manutenção','Materiais','Serviços','Pessoal','Tributos e tarifas','Outros'];
const cents=value=>Math.round(Number(value||0)*100);
const fromCents=value=>value/100;
const sum=(rows,key)=>rows.reduce((total,row)=>total+row[key],0);
const dayText=date=>date?date.split('-').reverse().join('/'):'—';

export function validFinancialRange(from,to,today){
 const validDate=date=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date;
 return validDate(from)&&validDate(to)&&from<=to&&to<=today;
}

export function financialOverview(data,range,today){
 const {from,to}=range;
 if(!validFinancialRange(from,to,today))throw Error('Informe um período válido até hoje.');
 const inside=date=>date>=from&&date<=to;
 const suppliers=new Map((data.finance_suppliers||[]).map(row=>[row.id,row]));
 const paymentsByEntry=new Map();
 for(const payment of data.finance_settlements||[]){
  if(!paymentsByEntry.has(payment.entry_id))paymentsByEntry.set(payment.entry_id,[]);
  paymentsByEntry.get(payment.entry_id).push(payment);
 }
 const entries=(data.finance_entries||[]).map(row=>{
  const payments=(paymentsByEntry.get(row.id)||[]).sort((a,b)=>b.settled_on.localeCompare(a.settled_on));
  const settled=payments.filter(p=>!p.reversed_at&&p.settled_on<=today).reduce((total,p)=>total+cents(p.amount),0);
  return {...row,supplier:suppliers.get(row.supplier_id)?.name||'',payments,settled,
   balance:row.cancelled_at?0:Math.max(cents(row.amount)-settled,0)};
 }).sort((a,b)=>a.due_on.localeCompare(b.due_on)||a.description.localeCompare(b.description,'pt-BR'));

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
 const movements=[...groupedReceipts.values(),...settlements,...payouts].sort((a,b)=>a.date.localeCompare(b.date)||a.category.localeCompare(b.category));
 const solar=solarVisibleTransactions(data.solar_transactions||[],today).filter(row=>inside(row.paid_at)&&row.kind!=='adjustment').map(row=>({
  date:row.paid_at,description:row.kind==='refund'?'Devolução':'Recebimento',
  incoming:row.kind==='payment'?cents(row.amount):0,outgoing:row.kind==='payment'?0:cents(row.amount),
 })).sort((a,b)=>a.date.localeCompare(b.date));

 const openEntries=entries.filter(row=>row.balance>0&&row.issued_on<=today);
 const payable=openEntries.filter(row=>row.direction==='payable');
 const otherReceivables=openEntries.filter(row=>row.direction==='receivable');
 const incoming=sum(movements,'incoming'),outgoing=sum(movements,'outgoing');
 return {range,today,entries,ownerDebts,movements,solar,payable,otherReceivables,incoming,outgoing,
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
  kind:'prestacao_financeira',title:'Prestação de contas financeira',period:dayText(range.from)+' a '+dayText(range.to),
  periodLabel:'Período das movimentações',privacy:'Prestação de contas',
  headers:['Resumo','Valor (R$)'],moneyColumns:[1],
  notes:['Movimentações financeiras registradas no período. As contas em aberto refletem a posição em '+dayText(today)+'.'],
  rows:[
   ['Entradas do período',fromCents(overview.incoming)],['Saídas do período',fromCents(overview.outgoing)],
   ['Resultado do período',fromCents(overview.result)],['Total a pagar',fromCents(overview.totalPayable)],
   ['Total a receber',fromCents(overview.totalReceivable)],
  ],
  sections:[
   {title:'Entradas e saídas',sheetName:'Movimentações',
    headers:['Data','Categoria','Descrição','Fornecedor','Entradas (R$)','Saídas (R$)'],moneyColumns:[4,5],
    notes:['Recebimentos dos condôminos agrupados por data. Devoluções efetivas constam nas saídas.'],
    rows:operatingRows,totalRow:['TOTAL','','','',fromCents(overview.incoming),fromCents(overview.outgoing)]},
   {title:'Contas em aberto',sheetName:'Contas em aberto',periodLabel:'Posição em',period:dayText(today),
    headers:['Grupo','Saldo (R$)'],moneyColumns:[1],rows:byCategory.map(([label,value])=>[label,fromCents(value)])},
   {title:'Movimentações de Energia Solar',sheetName:'Energia solar',
    headers:['Data','Descrição','Entradas (R$)','Devoluções (R$)'],moneyColumns:[2,3],
    rows:overview.solar.map(row=>[dayText(row.date),row.description,fromCents(row.incoming),fromCents(row.outgoing)]),
    totalRow:['TOTAL','',fromCents(sum(overview.solar,'incoming')),fromCents(sum(overview.solar,'outgoing'))]},
  ],
 };
}

function actions(buttons){
 return '<div class="actions">'+buttons.join('')+'</div>';
}

function amount(value,brl){return brl(fromCents(value));}

function cashTable(rows,{h,brl,fmtDate}){
 return `<div class="table-wrap"><table><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Entradas</th><th>Saídas</th></tr></thead>
 <tbody>${rows.map(row=>`<tr><td>${h(fmtDate(row.date))}</td><td>${h(row.description)}${row.supplier?`<small class="invoice-competence">${h(row.supplier)}</small>`:''}</td>
 <td>${h(row.category)}</td><td class="amount">${row.incoming?amount(row.incoming,brl):'—'}</td><td class="amount">${row.outgoing?amount(row.outgoing,brl):'—'}</td></tr>`).join('')||'<tr><td colspan="5">Sem movimentações no período.</td></tr>'}</tbody></table></div>`;
}

function entriesTable(entries,overview,{h,brl,fmtDate}){
 return `<div class="table-wrap"><table><thead><tr><th>Descrição</th><th>Vencimento</th><th>Valor</th><th>Saldo</th><th>Situação</th><th></th></tr></thead>
 <tbody>${entries.map(row=>`<tr><td><strong>${h(row.description)}</strong><small class="invoice-competence">${h(row.supplier||row.category)}</small></td>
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
 const tabs=actions(financialSections.map(([id,label])=>`<button class="btn ${section===id?'primary':'outline'}" data-action="finance-section" data-id="${id}" aria-pressed="${section===id}">${label}</button>`));
 if(section==='receipts')return tabs+ui.receiptContent();
 if(section==='solar')return tabs+ui.solarContent();
 if(section==='owner-debts')return tabs+ownerDebtView(debtOverview(data,overview.today),ui);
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
   <button class="btn outline" data-action="finance-section" data-id="receipts">Registrar recebimento</button></div></div>${ownersTable(overview.ownerDebts,ui)}</section>`:'');
 }
 const metrics=[['Entradas no período',overview.incoming],['Saídas no período',overview.outgoing],['Resultado do período',overview.result],
  ['A pagar hoje',overview.totalPayable],['A receber hoje',overview.totalReceivable]];
 const range=overview.range;
 return tabs+`<section class="card">
  <div class="sect"><h2>Movimentações do condomínio</h2><button class="btn primary" data-action="finance-report">Prestação de contas</button></div>
  <form id="finance-range-form" class="actions finance-range"><label class="field">De<input type="date" name="from" value="${h(range.from)}" max="${h(overview.today)}" required></label>
   <label class="field">Até<input type="date" name="to" value="${h(range.to)}" max="${h(overview.today)}" required></label><button class="btn outline" type="submit">Consultar</button></form>
  <div class="finance-metrics">${metrics.map(([label,value])=>`<div class="metric"><small>${label}</small><div class="num">${amount(value,brl)}</div></div>`).join('')}</div>
  ${cashTable(overview.movements,ui)}</section>`;
}

export function financialEntryForm(direction,suppliers,{h,today}){
 const payable=direction==='payable';
 return `<form id="finance-entry-form" data-direction="${direction}">
  <label class="field">Descrição<input name="description" required minlength="3" maxlength="200"></label>
  ${payable?`<label class="field">Fornecedor<select name="supplier_id"><option value="">Sem fornecedor cadastrado</option>
   ${suppliers.filter(row=>row.active).slice().sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(row=>`<option value="${h(row.id)}">${h(row.name)}</option>`).join('')}</select></label>`:''}
  <label class="field">Categoria<input name="category" list="finance-categories" required minlength="2" maxlength="80"></label>
  <datalist id="finance-categories">${categories.map(category=>`<option value="${category}">`).join('')}</datalist>
  <div class="form-grid two"><label class="field">Data do lançamento<input type="date" name="issued_on" value="${h(today)}" max="${h(today)}" required></label>
   <label class="field">Vencimento<input type="date" name="due_on" value="${h(today)}" required></label></div>
  <label class="field">Valor (R$)<input type="number" name="amount" required min="0.01" max="9999999999.99" step="0.01"></label>
  <button class="btn primary" type="submit">Salvar conta</button></form>`;
}

export function financialSettlementForm(entry,{h,brl,today}){
 const payable=entry.direction==='payable';
 return `<form id="finance-settlement-form" data-entry="${h(entry.id)}">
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
 return `<p>${h(entry.category)}${entry.supplier?' · '+h(entry.supplier):''} · Vencimento ${h(fmtDate(entry.due_on))} · ${h(status(entry,today))}</p>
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
}

export function financialSupplierForm(supplier,h){
 return `<form id="finance-supplier-form" data-id="${h(supplier?.id)}">
  <label class="field">Nome do fornecedor<input name="name" required minlength="2" maxlength="160" value="${h(supplier?.name)}"></label>
  <label class="field">Contato<input name="contact" maxlength="160" value="${h(supplier?.contact)}"></label>
  ${supplier?`<p><label><input type="checkbox" name="active" ${supplier.active?'checked':''}> Fornecedor ativo</label></p>`:''}
  <button class="btn primary" type="submit">Salvar fornecedor</button></form>`;
}
