const MONTHS=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const cents=v=>Math.round((Number(v||0)+Number.EPSILON)*100);
export function dueParts(value){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||'').slice(0,10));
 if(!m||Number(m[2])<1||Number(m[2])>12||Number(m[3])<1||Number(m[3])>31)return null;
 return {day:String(Number(m[3])),month:MONTHS[Number(m[2])-1].toLocaleUpperCase('pt-BR'),year:m[1]};
}
export function dueText(value){const p=dueParts(value);return p?`${p.day} de ${p.month} de ${p.year}`:'Vencimento não informado';}
export function dueHtml(value,{h}){const p=dueParts(value);return p?`<time class="invoice-due" datetime="${h(value)}" aria-label="Vencimento: ${h(dueText(value))}"><span>${p.day} de </span><strong>${p.month}</strong><span> de ${p.year}</span></time>`:'<span class="invoice-due-unknown">Vencimento original não informado</span>';}
export function selectableDebts(data,ownerId,ledger){
 return ledger.rows.filter(r=>cents(r.remaining)>0).map(r=>{
  const invoice=(r.historical?(data.historical_invoices||[]):(data.invoices||[])).find(i=>i.id===(r.historical?r.id.replace(/^history:/,''):r.id));
  return {...r,due_date:invoice?.due_date||null,source_name:invoice?.source_name||'',label:r.opening?'Débito anterior ao histórico individualizado':r.period};
 }).sort((a,b)=>String(a.due_date||'0000').localeCompare(String(b.due_date||'0000'))||a.id.localeCompare(b.id));
}
export function selectedPayment(debts,ids){
 if(!ids?.length||new Set(ids).size!==ids.length)throw Error('Selecione uma ou mais faturas em aberto.');
 const lines=ids.map(id=>debts.find(d=>d.id===id));
 if(lines.some(d=>!d||cents(d.remaining)<=0))throw Error('Uma fatura foi alterada ou já está quitada. Atualize a consulta.');
 return {amount:lines.reduce((n,d)=>n+cents(d.remaining),0)/100,targets:lines.map(d=>d.id),lines:lines.map(d=>({id:d.id,period:d.period,due_date:d.due_date,amount:cents(d.remaining)/100,label:d.label}))};
}
