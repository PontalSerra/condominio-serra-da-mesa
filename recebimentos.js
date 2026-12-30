import {ownerLedger,solarPortion,receiptNet} from './saldos.js';
/* Recebimentos pela data do depósito, independentes da competência da fatura. */
const cents=v=>Math.round((Number(v||0)+Number.EPSILON)*100);
// Em caso de cancelamento integral, o razão pode não ter abatimento líquido.
// Mantemos a referência original somente quando o pagamento identifica a dívida.
export function matchesReceiptMonth(data,p,paidMonth,billMonth,allocations=[]){
 if(paidMonth&&p.paid_at?.slice(0,7)!==paidMonth)return false;
 if(!billMonth||allocations.some(a=>a.period===billMonth))return true;
 const targets=new Set(p.debt_targets||[]);
 for(const link of data.historical_payment_links||[]){
  if(link.payment_id!==p.id)continue;
  for(const item of link.allocations||[])targets.add(item.debt_id);
 }
 if(targets.has('opening:'+billMonth))return true;
 const same=i=>i.owner_id===p.owner_id&&i.period_id===billMonth;
 return (data.invoices||[]).some(i=>same(i)&&(targets.has(i.id)||i.snapshot?.imported_debt_id&&targets.has('history:'+i.snapshot.imported_debt_id)))||
  (data.historical_invoices||[]).some(i=>same(i)&&targets.has('history:'+i.id));
}

export function receiptSummary(data,month,asOf='9999-12-31'){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Mês dos recebimentos inválido.');
 const payments=(data.payments||[]).filter(p=>!p.adjustment_id&&p.paid_at<=asOf),byId=new Map(payments.map(p=>[p.id,p]));
 const events=(data.payment_adjustments||[]).filter(a=>a.effective_on<=asOf&&byId.has(a.payment_id)),rows=[];
 let deposited=0,cancelled=0,refunds=0,priorCorrections=0;
 for(const p of payments.filter(p=>p.paid_at.slice(0,7)===month)){
  const allocated=events.find(a=>a.payment_id===p.id&&a.kind==='solar');
  const amount=cents(p.amount)-cents(allocated?.amount),correction=events.filter(a=>a.payment_id===p.id&&a.kind==='cancel').reduce((n,a)=>n+cents(a.amount),0);
  deposited+=amount;cancelled+=correction;
  if(amount>correction)rows.push({...p,amount:(amount-correction)/100,...(allocated?{solar_amount:Number(allocated.amount)}:{})});
 }
 for(const a of events.filter(a=>a.effective_on.slice(0,7)===month)){
  if(a.kind==='refund'){refunds+=cents(a.amount);rows.push({id:'adjustment:'+a.id,adjustment_id:a.id,owner_id:a.owner_id,paid_at:a.effective_on,amount:-cents(a.amount)/100,method:'Devolução',reference:a.reason+(a.reference?' — '+a.reference:'')});}
  else if(a.kind==='cancel'&&byId.get(a.payment_id).paid_at.slice(0,7)!==month)priorCorrections+=cents(a.amount);
 }
 rows.sort((a,b)=>a.paid_at.localeCompare(b.paid_at)||String(a.id).localeCompare(String(b.id)));
 return {month,asOf,rows,deposited:deposited/100,cancelled:cancelled/100,refunds:refunds/100,priorCorrections:priorCorrections/100,received:(deposited-cancelled-refunds)/100,count:rows.filter(r=>r.amount>0).length};
}

// Simulação somente em memória pelo mesmo razão usado nos saldos e recibos.
export function paymentAllocationPreview(data,payment,today){
 const existed=(data.payments||[]).some(row=>row.id===payment.id);
 const preview=ownerLedger(existed?data:{...data,payments:[...(data.payments||[]),payment]},payment.owner_id,today);
 const allocations=preview.allocations.filter(row=>row.payment_id===payment.id);
 const rows=allocations.map(row=>{
  const debt=preview.rows.find(d=>d.id===row.debt_id);
  return {...row,label:debt?.label||row.period,remaining:debt?.remaining};
 });
 const allocated=allocations.reduce((n,row)=>n+cents(row.amount),0);
 return {rows,unallocated:Math.max(0,cents(payment.amount)-allocated-cents(solarPortion(data,payment,today)?.amount))/100,balance:preview.balance,credit:preview.credit,outstanding:preview.outstanding};
}

// Na segunda via, separar o crédito gerado de seu uso em cobranças posteriores.
// Manter os estornos e devoluções conhecidos, inclusive os posteriores à entrada.
export function receiptLedger(data,p,today){
 const current=ownerLedger(data,p.owner_id,today);
 const created=Date.parse(p.created_at);
 if(!Number.isFinite(created))return current;
 const invoices=(data.invoices||[]).filter(i=>i.owner_id!==p.owner_id||!(Date.parse(i.issued_at)>created));
 if(invoices.length===data.invoices?.length)return current;
 return {...ownerLedger({...data,invoices},p.owner_id,today),currentCredit:current.credit};
}

// Valores de um único depósito. O saldo da cota é o registrado na baixa.
export function singleReceipt(context,{brl,fmtDate,labelMonth,address,lots,rows,settlement,reserve,today}){
 const {data,ledger,payment:p}=context,solar=solarPortion(data,p,today),net=receiptNet(data,p,today);
 const sums=new Map();
 for(const a of ledger.allocations.filter(a=>a.payment_id===p.id))sums.set(a.debt_id,(sums.get(a.debt_id)||0)+cents(a.amount));
 const items=[...sums].map(([id,value])=>{
  const debt=ledger.rows.find(row=>row.id===id);
  const paid=rows.some(row=>row.id===id),prior=cents(debt?.paid)-value;
  return {label:(debt?.period?labelMonth(debt.period):debt?.label||'Saldo anterior')+' · '+(paid?'Quitada':debt?.remaining?'Pagamento parcial':'Abatimento'),
   detail:paid&&prior>0?'Outros pagamentos e créditos · '+brl(prior/100):'',amount:brl(value/100)};
 });
 if(solar){
  const left=cents(solar.solar_balance_after),prior=cents(solar.solar_quota)-left-cents(solar.amount);
  items.push({label:'Energia solar · '+(left?'Pagamento parcial':'Cota quitada'),
   detail:['Cota de '+brl(solar.solar_quota),prior>0?'Já pago '+brl(prior/100):'',left?'Restante '+brl(left/100):''].filter(Boolean).join(' · '),amount:brl(solar.amount)});
 }
 const applied=[...sums.values()].reduce((a,b)=>a+b,0)+cents(solar?.amount),free=cents(net)-applied;
 if(free<0||net<=0)throw Error('Confira o valor do recebimento e seus abatimentos.');
 const refunded=cents(p.amount)-cents(net);
 const stamp=settlement&&rows.length===sums.size&&sums.size&&(!solar||Number(solar.solar_balance_after)===0)&&!reserve?settlement:null;
 return {title:'Recibo único',address,owner:data.owners.find(o=>o.id===p.owner_id)?.name||'Cadastro histórico',
  lots:lots.length?(lots.length>1?'Lotes ':'Lote ')+lots.join(', '):'',identifier:stamp?'':'Identificador do recebimento: '+p.id,
  status:'Recebimento registrado',notes:['Recebido em '+fmtDate(p.paid_at)+' · '+(p.method==='pix'?'Pix':p.method||'Pagamento'),...(reserve?[reserve]:[])],
  received:brl(p.amount),items,totals:[...(refunded?[{label:'Devolvido',amount:brl(refunded)},{label:'Recebimento líquido',amount:brl(net)}]:[]),{label:'Total aplicado',amount:brl(applied/100)}],
  credit:brl(free/100),settlement:stamp,issuedAt:new Date(),
  history:[...(free!==cents(ledger.currentCredit??ledger.credit)?['Crédito total disponível na conta em '+fmtDate(today)+' · '+brl(ledger.currentCredit??ledger.credit)]:[]),
   ...(reserve?[]:['A quitação se limita aos itens indicados como quitados.'])],
  foot:free?'O crédito gerado neste recebimento pode ser usado nas faturas seguintes do condomínio.':''};
}

// Consulta somente as tabelas indispensáveis ao recibo, com escopo do titular e RLS.
export async function fetchReceiptContext(sb,paymentId,{ownerId=null,admin=false}={}){
 if(!admin&&!ownerId)throw Error('Recebimento não autorizado.');
 const first=sb.from('payments').select('*').eq('id',paymentId);
 const {data:payment,error}=await (ownerId?first.eq('owner_id',ownerId):first).maybeSingle();
 if(error||!payment)throw Error('Não foi possível localizar o recebimento.');
 const owner=payment.owner_id;
 async function all(table,filter){
  const rows=[];
  for(let offset=0;;offset+=500){
   const {data,error}=await filter(sb.from(table).select('*')).order('id').range(offset,offset+499);
   if(error||!Array.isArray(data))throw Error('Não foi possível conferir os dados do recibo.');
   rows.push(...data);if(data.length<500)return rows;
  }
 }
 const scoped=table=>all(table,q=>q.eq('owner_id',owner));
 const [owners,invoices,payments,payment_adjustments,historical_invoices,historical_payment_links,revisions]=await Promise.all([
  all('owners',q=>q.eq('id',owner)),scoped('invoices'),scoped('payments'),scoped('payment_adjustments'),
  scoped('historical_invoices'),scoped('historical_payment_links'),
  admin?all('periods',q=>q.eq('revision_open',true)).then(rows=>rows.map(r=>r.id)):
   sb.rpc('pontal_my_revisions').then(({data,error})=>{if(error||!Array.isArray(data))throw Error('Não foi possível conferir a situação da competência.');return data;})
 ]);
 const invoice_deferrals=[];
 for(let i=0;i<invoices.length;i+=100)invoice_deferrals.push(...await all('invoice_deferrals',q=>q.in('id',invoices.slice(i,i+100).map(row=>row.id))));
 const confirmed=payments.find(p=>p.id===paymentId);
 if(owners.length!==1||!confirmed)throw Error('Recebimento não autorizado ou indisponível.');
 return {payment:confirmed,data:{owners,invoices,payments,payment_adjustments,historical_invoices,historical_payment_links,invoice_deferrals},revisions};
}

// Arquivo bancário privado, independente do recibo emitido pelo Pontal.
const proofTypes={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
export function proofField(){
 return '<div class="field full"><label for="bank-proof">Comprovante bancário (opcional)</label><input id="bank-proof" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" style="max-width:100%;min-width:0"><small>Foto ou PDF de até 5 MB. Pode ser de quem pagou pelo titular. Só a administração terá acesso.</small></div>';
}
export async function validateProof(file){
 if(!file?.size||!Object.hasOwn(proofTypes,file.type))throw Error('Escolha uma foto JPG, PNG ou WebP ou um PDF.');
 if(file.size>5*1024*1024)throw Error('O limite do comprovante é 5 MB. Se preferir, retire o arquivo e anexe depois em Recebimentos.');
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const starts=(...values)=>values.every((value,i)=>bytes[i]===value);
 const ok={'image/jpeg':starts(255,216,255),'image/png':starts(137,80,78,71,13,10,26,10),
  'application/pdf':starts(37,80,68,70,45),'image/webp':starts(82,73,70,70)&&String.fromCharCode(...bytes.slice(8))==='WEBP'};
 if(!ok[file.type])throw Error('O formato não corresponde ao arquivo. Escolha outra foto ou PDF.');
 return proofTypes[file.type];
}
export async function saveBankProof(sb,id,file){
 await validateProof(file);
 const {error}=await sb.storage.from('payment-proofs').upload(id+'/banco',file,{contentType:file.type,upsert:false,cacheControl:'0'});
 if(error)throw Error('Não foi possível confirmar o anexo. Consulte o recebimento antes de tentar novamente.');
}
export async function mountBankProof(root,{sb,id,assertAdmin,confirmText,failed=false}){
 if(!root)return;
 const live=()=>{assertAdmin();return root.isConnected;};
 const errorText='Não foi possível consultar o arquivo. Confira a conexão e tente novamente.';
 const reload=()=>mountBankProof(root,{sb,id,assertAdmin,confirmText,failed});
 const retry=()=>{
  root.innerHTML='<p role="alert"></p><button type="button" class="btn outline">Tentar novamente</button>';
  root.querySelector('p').textContent=(failed?'Recebimento registrado. Não lance de novo. ':'')+errorText;
  root.querySelector('button').onclick=reload;
 };
 try{
  if(!live())return;
  root.textContent='Conferindo anexo bancário…';
  const bucket=sb.storage.from('payment-proofs');
  const {data,error}=await bucket.list(id,{limit:2});
  if(!live())return;
  if(error||!Array.isArray(data))return retry();
  const stored=data.some(x=>x.name==='banco');
  root.innerHTML=(stored?'<p>Comprovante bancário arquivado. Somente a administração pode consultá-lo.</p>':
    (failed?'<p role="alert">O pagamento já foi registrado. Falta só o anexo. Não registre o pagamento novamente.</p>':'')+proofField())+
   '<button class="btn outline" type="button">'+(stored?'Baixar comprovante bancário':'Anexar ao recebimento')+'</button><p role="status"></p>';
  const btn=root.querySelector('button'),status=root.querySelector('[role=status]'),input=root.querySelector('input');
  if(input){btn.disabled=true;input.onchange=()=>{btn.disabled=!input.files.length;status.textContent='';};}
  btn.onclick=async()=>{
   if(btn.disabled)return;
   btn.disabled=true;
   try{
    if(!live())return;
    if(stored){
     status.textContent='Baixando…';
     const {data:blob,error}=await bucket.download(id+'/banco');
     if(error||!blob)throw Error('Não foi possível baixar. Tente novamente.');
     const ext=await validateProof(blob);
     if(!live())return;
     const a=document.createElement('a'),url=URL.createObjectURL(blob);
     a.href=url;a.download='Comprovante_bancario_'+id.slice(0,8)+'.'+ext;
     document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
     status.textContent='Download solicitado.';
    }else{
     const file=input.files[0];
     if(!file||!confirm(confirmText))return;
     input.disabled=true;status.textContent='Arquivando…';
     await saveBankProof(sb,id,file);
     if(live()){failed=false;await reload();}
    }
   }catch(e){
    if(!root.isConnected)return;
    status.textContent=e.message;
    if(!stored){
     const check=document.createElement('button');check.type='button';check.className='btn light';
     check.textContent='Conferir anexo';check.onclick=reload;status.append(check);
    }
   }finally{btn.disabled=false;if(input)input.disabled=false;}
  };
 }catch{if(root.isConnected)retry();}
}
