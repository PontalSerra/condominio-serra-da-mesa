import {cents as toCents} from './finance.js';
const cents=value=>toCents(value??0);

const funds={labor:'Férias e 13º',solar:'Energia solar'};
const kinds={deposit:'Separar do saldo comum',withdrawal:'Devolver ao saldo comum',interest:'Rendimento líquido',loss:'Perda ou tarifa'};
const labels={deposit:'Reservado',withdrawal:'Liberado',interest:'Rendimento líquido',loss:'Perda ou tarifa'};
export const startDate='2027-01-01';
export function latestOpening(data){
 const versions=data.finance_openings||[];
 const replaced=new Set(versions.map(row=>row.previous_id));
 return versions.find(row=>!replaced.has(row.id));
}
const openingFor=(data,until)=>until>=startDate?latestOpening(data):null;
const initial=(opening,fund)=>fund==='solar'?cents(opening?.solar):cents(opening?.thirteenth)+cents(opening?.vacation);
const rowsOf=data=>data.finance_fund_movements||[];
const signed=row=>['deposit','interest'].includes(row.kind)?cents(row.amount):-cents(row.amount);
const validFund=fund=>Object.hasOwn(funds,fund);
const compare=(a,b)=>a.moved_on.localeCompare(b.moved_on)||String(a.created_at).localeCompare(String(b.created_at))||a.id.localeCompare(b.id);
const active=(data,until)=>rowsOf(data).filter(r=>!r.reversed_at&&r.moved_on<=until);
export function fundSummary(data,until,from=''){
 const opening=openingFor(data,until);
 return Object.entries(funds).map(([fund,name])=>{
  const base=initial(opening,fund);
  const out={fund,name,initial:base,deposit:0,withdrawal:0,interest:0,loss:0,closing:base,count:0};
  for(const row of active(data,until)){
   if(row.fund!==fund||(opening&&row.moved_on<startDate))continue;
   out.count++;
   if(row.moved_on<from)out.initial+=signed(row);
   else out[row.kind]+=cents(row.amount);
   out.closing+=signed(row);
  }
  return out;
 });
}
export function fundResults(data,from,to){
 // Só o resultado financeiro altera o total consolidado. Valores em centavos.
 return active(data,to).filter(r=>r.moved_on>=from&&['interest','loss'].includes(r.kind)).map(r=>({
  date:r.moved_on,category:'Resultado financeiro',description:kinds[r.kind]+' · '+funds[r.fund],
  incoming:Math.max(0,signed(r)),outgoing:Math.max(0,-signed(r)),
 }));
}
export function fundOperation(data,fields,today,id){
 const {kind,fund}=fields,reference=(fields.reference||'').trim();
 if(!validFund(fund))throw Error('Reserva não encontrada.');
 const current=rowsOf(data).find(r=>r.id===id);
 const opening=openingFor(data,today);
 let row;
 if(kind==='reverse'){
  if(!current||current.reversed_at||current.fund!==fund)throw Error('Movimento indisponível. Confira o extrato.');
  if(reference.length<5||reference.length>250)throw Error('Explique o motivo do estorno.');
  row={...current,reversed_at:new Date().toISOString(),reversal_reason:reference};
 }else{
  const date=fields.moved_on,raw=String(fields.amount||'').trim().replace(',','.');
  if(!Object.hasOwn(kinds,kind)||!/^\d{1,12}(\.\d{1,2})?$/.test(raw)||Number(raw)<=0||reference.length>180)
   throw Error('Informe a operação e um valor positivo com até duas casas decimais.');
  if(!/^\d{4}-\d\d-\d\d$/.test(date)||date>today||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)
   throw Error('Confira a data no extrato. Informe até hoje.');
  row={id,fund,kind,amount:Number(raw),reference,moved_on:date,created_at:new Date().toISOString()};
  if(current||active(data,today).some(r=>r.fund===fund&&r.kind===kind&&r.moved_on===date&&cents(r.amount)===cents(raw)&&r.reference.toLowerCase()===reference.toLowerCase()))
   throw Error('Já registrado. Se for outra operação igual, informe uma referência diferente.');
 }
 const earliest=opening?startDate:data.finance_bank_reference?.[0]?.statement_on;
 if(!opening&&today>=startDate&&row.moved_on>=startDate)throw Error('Confira a abertura da conta antes de separar os valores.');
 if(earliest&&row.moved_on<earliest)throw Error('A data é anterior à abertura da conta.');
 if(!opening&&earliest===row.moved_on&&['interest','loss'].includes(row.kind))throw Error('Confira essa data no extrato inicial.');
 const days=new Map();
 for(const r of [...rowsOf(data).filter(r=>r.id!==id),row]){
  if(r.fund===fund&&!r.reversed_at&&(!opening||r.moved_on>=startDate))days.set(r.moved_on,(days.get(r.moved_on)||0)+signed(r));
 }
 let balance=initial(opening,fund);
 for(const day of [...days.keys()].sort()){
  balance+=days.get(day);
  if(balance<0)throw Error('A operação deixaria a reserva negativa. Confira as datas e os valores.');
 }
 return {row,params:{p_id:id,p_fund:fund,p_kind:kind,p_date:kind==='reverse'?null:row.moved_on,
  p_amount:kind==='reverse'?null:row.amount,p_reference:reference,p_revision:rowsOf(data).reduce((n,r)=>n+(r.reversed_at?2:1),0),p_opening:opening?.id??null}};
}
export function fundForm(data,fund,id,{h,brl,today,fmtDate}){
 if(!validFund(fund))throw Error('Reserva não encontrada.');
 const row=id&&rowsOf(data).find(r=>r.id===id&&r.fund===fund&&!r.reversed_at);
 if(id&&!row)throw Error('Movimento indisponível.');
 const balance=fundSummary(data,today).find(f=>f.fund===fund).closing;
 return `<form id="fund-form" data-fund="${fund}" data-reverse="${h(id||'')}">
 <p><strong>${funds[fund]}</strong> · Reservado ${brl(balance/100)}</p>
 ${row?`<p>${labels[row.kind]} · Estornar ${brl(row.amount)} em ${h(fmtDate(row.moved_on))}? O registro ficará no histórico.</p>
 <label class="field">Motivo do estorno<textarea name="reference" required minlength="5" maxlength="250"></textarea></label>`:
 `<label class="field">Operação<select name="kind" required><option value="">Escolha a operação</option>${Object.entries(kinds).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
 <label class="field">Data<input type="date" name="moved_on" max="${today}" value="${today}" required></label>
 <label class="field">Valor do movimento (R$)<input name="amount" inputmode="decimal" placeholder="0,00" required maxlength="15"></label>
 <label class="field">Observação (opcional)<input name="reference" maxlength="180"></label>
 <p class="mini">Separar ou devolver mantém o saldo total. Registre rendimentos e perdas do extrato uma única vez.</p>`}
 <button type="submit" class="btn primary">${row?'Confirmar estorno':'Salvar movimento'}</button></form>`;
}
function monthRows(rows,ui,base,archive=false){
 const {h,fmtDate,brl}=ui;
 const groups=new Map();
 let balance=base;
 for(const r of rows){
  const month=r.moved_on.slice(0,7);
  if(!groups.has(month))groups.set(month,{rows:[],start:balance,result:0});
  const g=groups.get(month);
  if(!r.reversed_at){
   balance+=signed(r);
   if(['interest','loss'].includes(r.kind))g.result+=signed(r);
  }
  g.rows.push(r);g.end=balance;
 }
 return [...groups].reverse().map(([ym,g])=>`<details class="fund-month"><summary>${ym.split('-').reverse().join('/')} · Saldo final ${brl(g.end/100)}</summary>
 <p class="mini">Início ${brl(g.start/100)} · Resultado financeiro ${brl(g.result/100)}</p>
 ${g.rows.reverse().map(r=>`<div class="fund-entry"><div class="balance-row"><span>${h(fmtDate(r.moved_on))} · ${labels[r.kind]}</span>
 <b>${brl(signed(r)/100)}</b></div>${r.reference?`<div class="mini">${h(r.reference)}</div>`:''}
 ${r.reversed_at?`<b class="mini">Estornado em ${h(fmtDate(r.reversed_at))} · ${h(r.reversal_reason)}</b>`:
 archive?'':`<button class="btn sm outline no-print" data-action="finance-fund-reverse" data-id="${h(r.id)}" data-kind="${h(r.fund)}">Estornar</button>`}</div>`).join('')}</details>`).join('');
}
export function bankParts(data,until,total){
 const funds=fundSummary(data,until);
 const other=cents(openingFor(data,until)?.other);
 const common=total-other-funds.reduce((sum,f)=>sum+f.closing,0);
 return {funds,common,other};
}
export function bankDivision(data,until,total,ui){
 const {brl}=ui;
 const {funds,common,other}=bankParts(data,until,total);
 const opening=openingFor(data,until);
 const line=(name,value)=>`<span>${name}</span><b>${brl(value/100)}</b>`;
 return `<div class="bank-parts">
 ${funds.map(f=>{
  const rows=rowsOf(data).filter(r=>r.fund===f.fund&&r.moved_on<=until&&(!opening||r.moved_on>=startDate)).sort(compare);
  const past=opening?rowsOf(data).filter(r=>r.fund===f.fund&&r.moved_on<startDate).sort(compare):[];
  return `<details><summary>${line(f.name,f.closing)}</summary>
   <button class="btn sm outline no-print" data-action="finance-fund-new" data-id="${f.fund}">Ajustar reserva</button>
   ${f.initial?`<p class="mini">Na abertura · ${brl(f.initial/100)}</p>`:''}
   ${monthRows(rows,ui,f.initial)}
   ${past.length?`<details><summary>Antes da abertura</summary>${monthRows(past,ui,0,true)}</details>`:''}</details>`;
 }).join('')}
 ${other?`<div>${line('Outras reservas',other)}</div>`:''}
 <div>${line('Saldo comum',common)}</div>
 ${common<0?'<p class="note alert">Saldo comum negativo. Confira as reservas e o extrato.</p>':''}</div>`;
}
