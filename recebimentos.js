/* Recebimentos pela data do depósito, independentes da competência da fatura. */
const cents=v=>Math.round((Number(v||0)+Number.EPSILON)*100);
export function receiptSummary(data,month,asOf='9999-12-31'){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Mês dos recebimentos inválido.');
 const payments=(data.payments||[]).filter(p=>!p.adjustment_id&&p.paid_at<=asOf),byId=new Map(payments.map(p=>[p.id,p]));
 const events=(data.payment_adjustments||[]).filter(a=>a.effective_on<=asOf&&byId.has(a.payment_id)),rows=[];
 let deposited=0,cancelled=0,refunds=0,priorCorrections=0;
 for(const p of payments.filter(p=>p.paid_at.slice(0,7)===month)){
  const amount=cents(p.amount),correction=events.filter(a=>a.payment_id===p.id&&a.kind==='cancel').reduce((n,a)=>n+cents(a.amount),0);
  deposited+=amount;cancelled+=correction;rows.push({...p,amount:(amount-correction)/100,original_amount:amount/100,cancelled_amount:correction/100,reference:(correction?'Registro cancelado — ':'')+(p.reference||'')});
 }
 for(const a of events.filter(a=>a.effective_on.slice(0,7)===month)){
  if(a.kind==='refund'){refunds+=cents(a.amount);rows.push({id:'adjustment:'+a.id,adjustment_id:a.id,owner_id:a.owner_id,paid_at:a.effective_on,amount:-cents(a.amount)/100,method:'Devolução',reference:a.reason+(a.reference?' — '+a.reference:'')});}
  else if(a.kind==='cancel'&&byId.get(a.payment_id).paid_at.slice(0,7)!==month)priorCorrections+=cents(a.amount);
 }
 rows.sort((a,b)=>a.paid_at.localeCompare(b.paid_at)||String(a.id).localeCompare(String(b.id)));
 return {month,asOf,rows,deposited:deposited/100,cancelled:cancelled/100,refunds:refunds/100,priorCorrections:priorCorrections/100,received:(deposited-cancelled-refunds)/100,count:rows.filter(r=>r.amount>0).length};
}
