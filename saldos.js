import {lateTerms,accrue,allocateLate,chargedCents,lateSummary,chargeLines,allocateReconciled,nominalLeft,feeCodes,isCarry,quoteTerms} from './encargos.js';
import {competenceHtml} from './cobrancas-individuais.js';
/* Razão reproduzível: valores em centavos; pagamentos originais e estornos imutáveis. */
const cents=v=>Math.round((Number(v||0)+Number.EPSILON)*100);
export function paymentMovements(data){
 const rows=[...(data.payments||[])],seen=new Set(rows.filter(p=>p.adjustment_id).map(p=>p.adjustment_id));
 for(const event of data.payment_adjustments||[]){
  if(seen.has(event.id))continue;
  rows.push({id:'adjustment:'+event.id,adjustment_id:event.id,origin_payment_id:event.payment_id,owner_id:event.owner_id,paid_at:event.effective_on,amount:-Number(event.amount),method:event.kind==='solar'?'Energia solar':event.kind==='refund'?'Devolução':'Cancelamento',reference:event.reason+(event.reference?' — '+event.reference:''),created_at:event.created_at});
 }
 return rows;
}
export function paymentNet(data,payment,until='9999-12-31'){
 return (cents(payment.amount)-(data.payment_adjustments||[]).filter(e=>e.payment_id===payment.id&&e.effective_on<=until).reduce((n,e)=>n+cents(e.amount),0))/100;
}
// O depósito continua inteiro no comprovante. No razão ordinário só entra sua parte.
export function solarPortion(data,payment,until='9999-12-31'){
 const entries=(data.payment_adjustments||[]).filter(e=>e.payment_id===payment.id&&e.effective_on<=until);
 return entries.some(e=>e.kind==='cancel')?null:entries.find(e=>e.kind==='solar')||null;
}
export function receiptNet(data,payment,until){
 return (cents(paymentNet(data,payment,until))+cents(solarPortion(data,payment,until)?.amount))/100;
}
export function creditBadge(value,brl,label='Crédito disponível'){
 return value>0?`<span class="available-credit">${label} <strong>${brl(value)}</strong></span>`:'';
}
// A competência persistida foi conferida e corrigida no banco; nunca inferir pelo nome do arquivo.
export function historicalPeriod(invoice){return invoice.period_id;}
// A cobrança emitida pode incorporar uma cobrança importada da mesma planilha.
function importedDebts(data,ownerId){
 return new Map((data.invoices||[]).filter(i=>i.owner_id===ownerId&&i.snapshot?.imported_debt_id)
  .map(i=>['history:'+i.snapshot.imported_debt_id,i.id]));
}
export function visibleHistoricalInvoices(data,ownerId){
 const imported=new Set((data.invoices||[]).filter(i=>i.snapshot?.imported_debt_id)
  .map(i=>i.owner_id+':'+i.snapshot.imported_debt_id));
 return (data.historical_invoices||[]).filter(i=>(!ownerId||i.owner_id===ownerId)&&!imported.has(i.owner_id+':'+i.id))
  .map(i=>({...i,period_id:historicalPeriod(i)}));
}
export function ownerLedger(data,ownerId,until='9999-12-31',upTo=null){
 const terms=lateTerms(data.late_fees),reconcile=terms?.version===2;
 if(terms&&until==='9999-12-31')until=terms.today;
 const owner=(data.owners||[]).find(o=>o.id===ownerId)||{},opening=cents(owner.opening_balance),entries=[],allocations=[];
 const imported=importedDebts(data,ownerId),historyBasis=new Map();
 const debtId=id=>imported.get(id)||id;
 const historicalLinks=new Set((data.historical_payment_links||[]).map(l=>l.payment_id));
 for(const i of data.historical_invoices||[]){
  if(i.owner_id!==ownerId)continue;
  const original=cents(i.original_amount),remaining=cents(i.remaining_amount);
  const current=imported.get('history:'+i.id);
  if(current){historyBasis.set(current,{paid:original-remaining,date:i.paid_date});continue;}
  const period=historicalPeriod(i);
  if(upTo&&period>upTo)continue;
  entries.push({id:'history:'+i.id,period,label:period,due_date:i.due_date,originalCents:original,paidCents:original-remaining,opening:false,historical:true,paid_date:i.paid_date&&i.paid_date<=until?i.paid_date:null});
 }
 const parts=owner.opening_breakdown||[];
 const validParts=opening>0&&parts.length&&parts.every(p=>/^\d{4}-(0[1-9]|1[0-2])$/.test(p.period)&&cents(p.amount)>0)&&new Set(parts.map(p=>p.period)).size===parts.length&&parts.reduce((n,p)=>n+cents(p.amount),0)===opening;
 if(opening>0){
  if(validParts)for(const p of parts)entries.push({id:'opening:'+p.period,period:p.period,label:p.period+' — saldo inicial discriminado',originalCents:cents(p.amount),paidCents:0,opening:true});
  else {const historical=String(owner.opening_balance_source||'').startsWith('Histórico consolidado');entries.push({id:'opening:unknown',period:null,label:historical?'Débito anterior ao histórico individualizado':'Saldo anterior importado — composição pendente de conferência',originalCents:opening,paidCents:0,opening:true,pending:!historical});}
 }
 const seen=new Set(),issued=[];
 const excluded=reconcile?feePortions(data,ownerId):new Map();
 for(const i of data.invoices||[]){
  if(i.owner_id!==ownerId||seen.has(i.id)||(upTo&&i.period_id>upTo)||(i.issued_at&&new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(i.issued_at))>until))continue;
  const transfer=(data.invoice_deferrals||[]).find(d=>d.id===i.id&&d.effective_on<=until);
  const deferred=cents(transfer?.amount);
  const historical=historyBasis.get(i.id),originalCents=cents(i.current_amount)-deferred;
  issued.push(i);
  seen.add(i.id);entries.push({id:i.id,deferred,billedFees:Math.min(originalCents,excluded.get(i.id)||0),period:i.period_id,label:i.period_id,due_date:i.due_date,originalCents,
   paidCents:Math.min(originalCents,historical?.paid||0),paid_date:historical?.date<=until?historical.date:null,opening:false});
 }
 entries.sort((a,b)=>Number(b.opening&&b.period===null)-Number(a.opening&&a.period===null)||String(a.period).localeCompare(String(b.period))||Number(b.opening)-Number(a.opening)||a.id.localeCompare(b.id));
 for(const link of data.historical_payment_links||[]){
  const payment=(data.payments||[]).find(p=>p.id===link.payment_id&&p.owner_id===ownerId);if(!payment||payment.paid_at>until)continue;
  let restore=cents(payment.amount)-cents(paymentNet(data,payment,until));
  const linked=link.allocations||[],reversed=new Map();
  for(const allocation of [...linked].reverse()){
   const entry=entries.find(e=>e.id===debtId(allocation.debt_id));
   if(!entry)continue;
   const amount=Math.min(restore,entry.paidCents,cents(allocation.amount));
   entry.paidCents-=amount;restore-=amount;reversed.set(allocation,amount);
   if(restore<=0)break;
  }
  for(const allocation of linked){
   const entry=entries.find(e=>e.id===debtId(allocation.debt_id));
   if(entry&&cents(allocation.amount)>0){
    const paid=cents(allocation.amount)-(reversed.get(allocation)||0);
    if(paid>0)allocations.push({payment_id:payment.id,debt_id:entry.id,period:entry.period,amount:paid/100});
    entry.linkedCents=(entry.linkedCents||0)+cents(allocation.amount);
    if(paid>0&&(!entry.linkedPaidDate||payment.paid_at>entry.linkedPaidDate
       ||payment.paid_at===entry.linkedPaidDate&&payment.id>entry.linkedPaymentId)){
     entry.linkedPaidDate=payment.paid_at;
     entry.linkedPaymentId=payment.id;
    }
   }
  }
 }
 const sources=[...(opening<0?[{id:'opening-credit',amount:-opening}]:[]),...(data.payments||[]).filter(p=>!p.adjustment_id&&!historicalLinks.has(p.id)&&p.owner_id===ownerId&&p.paid_at<=until).sort((a,b)=>a.paid_at.localeCompare(b.paid_at)||String(a.id).localeCompare(String(b.id))).map(p=>({id:p.id,date:p.paid_at,amount:cents(paymentNet(data,p,until)),targets:p.debt_targets||[]}))];
 let creditCents=0;
 for(const source of sources){
  let left=source.amount;
  const chosen=source.targets?.map(id=>entries.find(e=>e.id===debtId(id)))||[];
  const lastPeriod=chosen.length&&chosen.every(e=>e?.period)?chosen.map(e=>e.period).sort().at(-1):null;
  const later=lastPeriod?entries.filter(e=>!e.opening&&e.period>lastPeriod):[];
  const targets=chosen.length?[...new Set([...chosen.filter(Boolean),...later])]:entries;
  // Um Pix consolidado antigo pode cobrir todos os principais, sem os acréscimos.
  // Reservar o principal dos outros meses selecionados antes de usar qualquer excedente.
  const selected=reconcile?new Set(chosen.filter(Boolean)):new Set();
  let reserve=0;
  for(const e of selected){accrue(e,source.date,terms);reserve+=nominalLeft(e);}
  for(const entry of targets){
   if(left<=0)break;
   accrue(entry,source.date,terms);
   let available=left;
   if(selected.has(entry)){
    const base=nominalLeft(entry);reserve-=base;
    available=Math.min(left,Math.max(base,left-reserve));
   }
   const take=Math.min(available,Math.max(0,chargedCents(entry)-entry.paidCents));
   if(take<=0)continue;
   const parts=reconcile?allocateReconciled(entry,take,source):allocateLate(entry,take);
   entry.paidCents+=take;
   if(entry.paidCents===chargedCents(entry)){
    entry.paid_date=source.date||null;
    if(source.date)entry.settlement_payment_id=source.id;
   }
   left-=take;allocations.push({payment_id:source.id,debt_id:entry.id,period:entry.period,amount:take/100,...parts});
   if(left<=0)break;
  }
  creditCents+=left;
 }
 const adjustments=reconcile?pendingTransfers(entries,issued):[];
 const rows=entries.map(e=>{
  accrue(e,until,terms);
  const settled=e.originalCents>0&&e.paidCents===chargedCents(e);
  const fullyLinked=e.linkedCents===e.originalCents;
  const paidDate=settled&&(e.paid_date||(fullyLinked?e.linkedPaidDate:null))||null;
  const paymentId=settled&&(e.settlement_payment_id||(fullyLinked&&paidDate===e.linkedPaidDate?e.linkedPaymentId:null));
  return {id:e.id,period:e.period,label:e.label,due_date:e.due_date||null,opening:e.opening,
   historical:!!e.historical,paid_date:paidDate,pending:!!e.pending,
   ...(paymentId?{settlement_payment_id:paymentId}:{}),...(e.deferred?{deferred:e.deferred}:{}),
   ...(e.transfers?{transferred:e.transfers,unbilled:adjustments.filter(a=>a.debt_id===e.id).reduce((n,a)=>n+cents(a.amount),0)/100}:{}),
   original:e.originalCents/100,paid:e.paidCents/100,remaining:(chargedCents(e)-e.paidCents)/100,...lateSummary(e)};
 });
 const total=key=>rows.reduce((n,r)=>n+cents(r[key]),0)/100;
 return {owner_id:ownerId,as_of:until,rows,allocations,
  ...(reconcile?{adjustments,nextFees:adjustments.reduce((n,a)=>n+cents(a.amount),0)/100}:{}),original:total('original'),
  ...(terms?{charged:rows.reduce((n,r)=>n+cents(r.charged??r.original),0)/100}:{}),paid:total('paid'),outstanding:total('remaining'),credit:creditCents/100,balance:(rows.reduce((n,r)=>n+cents(r.remaining),0)-creditCents)/100,pending:rows.some(r=>r.pending)};
}
// A apresentação lê as alocações do razão sem refazer a distribuição.
function residentBalances(ledger,{h,brl,fmtDate},data){
 const sources=new Map((data.payments||[]).map(p=>[p.id,p]));
 const linked=new Set((data.historical_payment_links||[]).map(l=>l.payment_id));
 const imported=importedDebts(data,ledger.owner_id);
 const parts=new Map();
 for(const item of ledger.allocations){
  const p=sources.get(item.payment_id),targets=p?.debt_targets||[];
  const entry=parts.get(item.debt_id)||{credit:0,automatic:0};
  if(item.payment_id==='opening-credit')entry.credit+=cents(item.amount);
  else if(p&&!linked.has(p.id)){
   if(!targets.length)entry.automatic+=cents(item.amount);
   else if(!targets.some(id=>(imported.get(id)||id)===item.debt_id))entry.credit+=cents(item.amount);
  }
  parts.set(item.debt_id,entry);
 }
 const line=(label,value)=>`<div><dt>${label}</dt><dd>${value}</dd></div>`;
 const rows=ledger.rows.map(r=>{
  const {credit=0,automatic=0}=parts.get(r.id)||{};
  const paid=cents(r.paid)-credit;
  const date=r.paid_date?h(fmtDate(r.paid_date)):'Não informada';
  return `<article class="month-balance">
   <h3>${r.period?competenceHtml(r.period,r.due_date,{h}):h(r.label)}</h3>
   ${r.historical?'<small>Histórico importado</small>':''}
   <dl>${line('Cobrado',brl(r.original))}${chargeLines(r.late).map(([label,value])=>line(label,brl(value))).join('')}
   ${paid>0?line(r.remaining>0?'Pagamento parcial':'Pago',brl(paid/100)):''}
   ${credit?line('Crédito usado',brl(credit/100)):''}
   ${line(r.remaining?'Falta pagar':'Saldo',brl(r.remaining))}
   ${r.unbilled?line('Para a próxima fatura',brl(r.unbilled)):''}
   ${!r.remaining&&r.original>0?line(r.transferred?'Principal pago em':r.paid_date?'Quitada em':'Data da quitação',date):''}</dl>
   ${r.remaining>0&&automatic?`<small>${automatic===paid?'Valor abatido automaticamente porque o pagamento veio sem indicação de mês.':'Desse total, '+brl(automatic/100)+' vieram de pagamento sem indicação de mês.'}</small>`:''}
   ${r.deferred?`<small>${brl(r.deferred)} transferidos para a próxima fatura</small>`:''}
  </article>`;
 }).join('');
 return `<div class="monthly-balances">${rows||'<p>Sem cobranças emitidas.</p>'}
  ${rows?`<article class="month-balance"><h3>Totais</h3><dl>${line('Cobrado',brl(ledger.charged??ledger.original))}${line([...parts.values()].some(p=>p.credit)?'Pagamentos e créditos usados':'Pago',brl(ledger.paid))}${line(ledger.outstanding?'Falta pagar':'Saldo',brl(ledger.outstanding))}</dl></article>`:''}
  ${ledger.credit?`<p>Crédito disponível <strong>${brl(ledger.credit)}</strong></p>`:''}
  ${ledger.credit&&ledger.outstanding?`<p>Saldo líquido <strong>${brl(ledger.balance)}</strong></p>`:''}
  ${ledger.pending?'<p class="note alert">O mês do saldo anterior ainda precisa ser conferido.</p>':''}</div>`;
}

export function ledgerHtml(ledger,{h,brl,residentData,fmtDate=d=>d.split('-').reverse().join('/')},title='Saldos por mês'){
 if(residentData)return residentBalances(ledger,{h,brl,fmtDate},residentData);
 return `<section class="debt-ledger"><h3>${h(title)}</h3>${creditBadge(ledger.credit,brl)}${ledger.nextFees?'<p class="note">Ajuste para a próxima fatura · '+brl(ledger.nextFees)+'</p>':''}<p>O pagamento vai para as faturas indicadas. Sem indicação, o sistema começa pela dívida mais antiga.</p><div class="table-wrap"><table><thead><tr><th>Competência / origem</th><th>Cobrado</th><th>Pagamentos e créditos usados</th><th>Saldo pendente</th><th>Data da quitação</th></tr></thead><tbody>${ledger.rows.map(r=>`<tr><td>${r.period?competenceHtml(r.period,r.due_date,{h}):h(r.label)}${r.historical?'<small>Histórico importado</small>':''}${r.deferred?'<small>'+brl(r.deferred)+' transferidos para a próxima fatura</small>':''}</td><td class="amount">${brl(r.charged??r.original)}${r.late?'<small>Inclui '+brl(r.late.total)+' de encargos</small>':''}</td><td class="amount">${brl(r.paid)}</td><td class="amount">${brl(r.remaining)}</td><td>${r.paid_date?h(fmtDate(r.paid_date)):r.remaining>0||r.original===0?'—':'Não informada'}</td></tr>`).join('')||'<tr><td colspan="5">Sem cobranças emitidas.</td></tr>'}</tbody><tfoot><tr><th>TOTAL</th><th>${brl(ledger.charged??ledger.original)}</th><th>${brl(ledger.paid)}</th><th>${brl(ledger.outstanding)}</th><td></td></tr></tfoot></table></div>${ledger.credit&&ledger.outstanding?`<p>Saldo líquido · <strong>${brl(Math.abs(ledger.balance))} ${ledger.balance<0?'a favor':'a pagar'}</strong></p>`:''}${ledger.pending?'<p class="note alert">O saldo anterior não foi individualizado por mês. Nenhuma competência foi presumida.</p>':''}</section>`;
}

// Uma fatura carimbada é quitada integralmente, sem saldo transferido nem retificação.
export function invoiceHasPaidStamp(row,revising=false){
 return !!(row?.remaining===0&&!row.transferred?.length&&row.original>0&&!row.deferred&&row.paid_date&&!revising);
}
// Só oferece quitação vinculada ao recebimento que efetivamente liquidou a fatura.
export function paymentReceiptInvoices(ledger,paymentId,isRevising=()=>false){
 return ledger.rows.filter(row=>!row.opening&&row.settlement_payment_id===paymentId&&
  invoiceHasPaidStamp(row,!row.historical&&isRevising(row.period)));
}

export function overdueDays(due,today){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(due||'')||!/^\d{4}-\d{2}-\d{2}$/.test(today||''))return 0;
 return Math.max(0,Math.round((Date.parse(today)-Date.parse(due))/86400000))||0;
}
export function invoiceStatus(row,{h,fmtDate,today}){
 const open=!row||row.remaining>0;
 const label=row?.transferred&&!open?'Principal pago':row?.deferred&&!open?'Saldo transferido':open?(row?.paid>0?'Pagamento parcial':'Em aberto'):row.original===0?'Sem valor a pagar':'Paga';
 const days=open?overdueDays(row?.due_date,today):0;
 const date=row?.transferred&&!open?(row.unbilled?'Encargos a faturar':'Encargos em outra fatura'):row?.deferred&&!open?'Centavos para a próxima fatura':open?(days?days+(days===1?' dia em atraso':' dias em atraso'):''):row.original>0?(row.paid_date?'Quitada em '+fmtDate(row.paid_date):'Data da quitação não informada'):'';
 return `<div class="invoice-status"><span class="pill ${open?'red':'green'}">${label}</span>${date?`<small>${h(date)}</small>`:''}</div>`;
}

// Nunca cobrar encargos sobre encargos já faturados, inclusive nos centavos adiados.
function feePortions(data,ownerId){
 const result=new Map();let carried=0;
 for(const i of (data.invoices||[]).filter(i=>i.owner_id===ownerId).sort((a,b)=>a.period_id.localeCompare(b.period_id))){
  const items=i.items||[];
  const fees=Math.max(0,carried+items.filter(isCarry).reduce((n,x)=>n+cents(x.amount),0));
  const included=Math.min(fees,cents(i.current_amount));
  result.set(i.id,included);
  carried=Math.min(fees-included,Math.max(0,-cents(items.find(x=>x.code==='rounding_deferred')?.amount)));
 }
 return result;
}

// A diferença é apurada por baixa e fatura de origem. Estornos após o fechamento
// geram contrapartida no próximo mês, sem editar uma fatura já entregue.
function pendingTransfers(entries,issued){
 const pending=new Map();
 function add(code,source,amount,booked=false){
  const k=JSON.stringify([code,source.debt_id,source.payment_id]);
  pending.set(k,{...source,code,prior_amount:(cents(pending.get(k)?.prior_amount)-(booked?amount:0))/100,amount:(cents(pending.get(k)?.amount)+amount)/100});
 }
 for(const e of entries)for(const t of e.transfers||[])for(const [key,code] of Object.entries(feeCodes)){
  const {payment_id,paid_at}=t;
  add(code,{debt_id:e.id,period:e.period,payment_id,paid_at},cents(t.charges[key]));
 }
 for(const i of issued)for(const item of (i.items||[]).filter(isCarry)){
  for(const x of item.sources||[])add(item.code,x,-cents(x.amount),true);
 }
 return [...pending.values()].filter(s=>s.amount).sort((a,b)=>a.paid_at.localeCompare(b.paid_at)||a.payment_id.localeCompare(b.payment_id)||a.debt_id.localeCompare(b.debt_id));
}

export function nextFeeItems(data,period,ownerId){
 const existing=(data.invoices||[]).find(i=>i.owner_id===ownerId&&i.period_id===period);
 if(existing)return (existing.items||[]).filter(isCarry);
 const t=data.late_fees;
 if(!t?.enabled||t.version!==2||period<'2027-01')return [];
 const {adjustments}=ownerLedger(data,ownerId,t.today);
 const labels={lateFine:'Multa por atraso',lateInterest:'Juros de mora',lateIPCA:'Correção pelo IPCA'};
 return Object.entries(labels).flatMap(([code,label])=>{
  const sources=adjustments.filter(a=>a.code===code).map(({code,...rest})=>rest);
  if(!sources.length)return [];
  const amount=sources.reduce((n,x)=>n+cents(x.amount),0)/100;
  const origins=[...new Set(sources.map(x=>x.period?x.period.split('-').reverse().join('/'):'saldo anterior'))];
  return [{code,label:(amount<0?'Crédito · ':'')+label,amount,sources,detail:'Origem '+origins.join(', ')}];
 });
}

export function paymentQuote(data,ownerId,day){
 const policy=quoteTerms(data.late_fees,day);
 return ownerLedger({...data,late_fees:policy},ownerId,day);
}
