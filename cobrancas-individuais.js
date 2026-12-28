const MONTHS=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const cents=v=>Math.round((Number(v||0)+Number.EPSILON)*100);
// Datas civis. A primeira competência nova é dezembro de 2026.
// Nunca recalcular a data de uma fatura emitida, nem ao reabrir o mês.
export function draftDueDate(period,date){
 if(!period||period.id<'2026-12'||period.status!=='draft'||period.revision_open||!date?.endsWith('-20'))return date;
 const weekday=new Date(date+'T00:00:00Z').getUTCDay();
 return weekday===6||weekday===0?date.slice(0,8)+(weekday===6?'22':'21'):date;
}
export function nextInvoiceDue(id){
 const [year,month]=id.split('-').map(Number);
 const date=new Date(Date.UTC(year,month,20)).toISOString().slice(0,10);
 return draftDueDate({id,status:'draft'},date);
}
export function reminderDueTomorrow(today,due){
 if(Date.parse(due)-Date.parse(today)!==86400000)return false;
 const weekday=new Date(due+'T00:00:00Z').getUTCDay();
 if(due<'2027-01-01')return due.endsWith('-20');
 return due.endsWith('-20')?weekday>=1&&weekday<=5:/-2[12]$/.test(due)&&weekday===1;
}
export function dueParts(value){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||'').slice(0,10));
 if(!m||Number(m[2])<1||Number(m[2])>12||Number(m[3])<1||Number(m[3])>31)return null;
 return {day:String(Number(m[3])),month:MONTHS[Number(m[2])-1].toLocaleUpperCase('pt-BR'),year:m[1]};
}
export function dueText(value){const p=dueParts(value);return p?`${p.day} de ${p.month} de ${p.year}`:'Vencimento não informado';}
export function competenceText(period){
 const parts=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(period||'');
 if(!parts)return '';
 const month=MONTHS[Number(parts[2])-1];
 return month[0].toUpperCase()+month.slice(1)+' de '+parts[1];
}
export function competenceHtml(period,due,{h},label='Débito anterior'){
 return '<strong class="billing-period">'+h(competenceText(period)||label)+'</strong>'+(due?dueHtml(due,{h}):'');
}
export function dueHtml(value,{h}){const p=dueParts(value);return p?`<time class="invoice-due" datetime="${h(value)}" aria-label="Vencimento: ${h(dueText(value))}">Vence em ${p.day} de ${p.month.toLocaleLowerCase('pt-BR')} de ${p.year}</time>`:'<span class="invoice-due-unknown">Vencimento original não informado</span>';}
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
 return {amount:lines.reduce((n,d)=>n+cents(d.remaining),0)/100,targets:lines.map(d=>d.id),lines:lines.map(d=>({id:d.id,period:d.period,due_date:d.due_date,amount:cents(d.remaining)/100,label:d.label,...(d.late?{late:d.late}:{})}))};
}
