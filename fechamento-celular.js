import {documentMark} from './marca-documentos.js';
import {competenceText} from './cobrancas-individuais.js';
import {money} from './finance.js';
import {compareLots,firstLot} from './ordenacao.js';
import {ownerLedger,visibleHistoricalInvoices} from './saldos.js';

const sum=values=>money(values.reduce((total,value)=>total+Number(value||0),0));
const monthlyCodes=[['energy','historical_C'],['water','historical_D'],['fee','historical_H']];
const lotPattern=/^\d{1,4}\s*-?\s*[A-Z]?$/i;

function lotNumbers(value){
 const source=typeof value==='string'?value.trim().replace(/(\d+)\s*\/\s*([A-Z])(?=\s*(?:[/,;]|$))/gi,'$1-$2'):value;
 const entries=Array.isArray(source)?source:typeof source==='string'?source.split(/\s*(?:[/,;]|\s+e\s+)\s*/i):[];
 return entries.length&&entries.every(entry=>typeof entry==='string'&&lotPattern.test(entry.trim()))
  ? entries.map(lot=>lot.trim().toUpperCase().replace(/\s*-?\s*([A-Z])$/,'-$1')).sort(compareLots) : [];
}

function registeredLots(data,owner){
 const linked=new Set((data.financial_links||[]).filter(link=>link.owner_id===owner).map(link=>link.lot_id));
 return (data.lots||[]).filter(lot=>lot.owner_id===owner||linked.has(lot.id)).flatMap(lot=>lotNumbers(lot.number)).sort(compareLots);
}

export function closingPeriods(data){
 const live=new Map((data.periods||[]).map(period=>[period.id,period]));
 const current=(data.invoices||[]).filter(invoice=>live.get(invoice.period_id)?.status==='closed');
 const historical=visibleHistoricalInvoices(data).filter(invoice=>!live.has(invoice.period_id));
 return [...new Set([...current,...historical].map(invoice=>invoice.period_id))].sort().reverse();
}

export function monthlyClosingReport(data,period,today,{includeNames=false}={}){
 const state=(data.periods||[]).find(row=>row.id===period);
 const historical=!state;
 const blocked=!!state&&state.status!=='closed';
 const invoices=blocked?[]:historical?visibleHistoricalInvoices(data):(data.invoices||[]);
 const ledgers=new Map();
 const rows=invoices.filter(invoice=>invoice.period_id===period).map(invoice=>{
  const owner=invoice.owner_id;
  if(!ledgers.has(owner))ledgers.set(owner,ownerLedger(data,owner,today));
  const debt=ledgers.get(owner).rows.find(row=>row.id===(historical?'history:'+invoice.id:invoice.id));
  const status=debt?.deferred&&debt.remaining===0?'Saldo transferido':!debt?'A conferir':debt.original===0?'Sem cobrança':debt.remaining===0?'Paga':debt.paid>0?'Parcial':'Em aberto';
  const snapshot=lotNumbers(historical?invoice.source_payload?.B:invoice.snapshot?.lot_numbers);
  const lots=snapshot.length?snapshot:registeredLots(data,owner);
  const values=monthlyCodes.map(codes=>sum((invoice.items||[]).filter(item=>codes.includes(item.code)).map(item=>item.amount)));
   const name=invoice.snapshot?.owner_name||(data.owners||[]).find(row=>row.id===owner)?.name||'Responsável não identificado';
  const total=Number(invoice.current_amount??invoice.original_amount);
  return {lot:firstLot(lots),row:[lots.join('/')||'—',...(includeNames?[name]:[]),...values,money(total-sum(values)),total,status]};
 }).sort((a,b)=>compareLots(a.lot,b.lot)).map(entry=>entry.row);
 const moneyColumns=[1,2,3,4,5].map(i=>i+(includeNames?1:0));
 return {title:competenceText(period)||'Fechamento no celular',period,mobileClosing:true,includeNames,blocked,rows,moneyColumns,privacy:includeNames?'Administrativo com nomes — revisar antes de divulgar':'Somente números dos lotes',
  headers:['Lote',...(includeNames?['Responsável']:[]),'Energia','Água','Condomínio','Rateios','Total','Situação'],
  notes:blocked?['Disponível após o fechamento e a emissão das faturas.']:['Posição dos pagamentos em '+today.split('-').reverse().join('/')+'.'],
  totalRow:rows.length?['Total',...(includeNames?['']:[]),...moneyColumns.map(index=>sum(rows.map(row=>row[index]))),'']:null};
}

export function monthlyPhoneHtml(report,{h,exportable=false}){
 const labels={'Saldo transferido':['neutral','↪'],Paga:['paid','✓'],Parcial:['open','◐'],'Em aberto':['open','●'],'Sem cobrança':['neutral','–'],'A conferir':['neutral','?']};
 const names=Boolean(report.includeNames),shift=names?1:0;
 const amount=value=>h(Number(value).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false}));
 const cells=row=>[...(names?['<td>'+h(row[1])+'</td>']:[]),...row.slice(1+shift,6+shift).map(value=>'<td>'+amount(value)+'</td>')].join('');
 const statusIndex=6+shift;
 return `<article class="closing-phone-report" aria-label="Resumo mensal por lotes">
 <p class="closing-phone-meta">${documentMark}${report.rows.length} faturas · Valores em R$ · ${names?'Com nomes dos responsáveis':'Somente números dos lotes'}</p>
 ${report.creditNote?`<p class="available-credit">${h(report.creditNote)}</p>`:''}
 <div class="closing-phone-table"><table aria-label="Valores por lote"><thead><tr>${report.headers.slice(0,6+shift).map(label=>`<th scope="col">${h(label)}</th>`).join('')}</tr></thead>
 <tbody>${report.rows.map(row=>{
  const status=row[statusIndex],[state,mark]=labels[status]||['neutral','?'];
  return `<tr data-closing-status="${state}"><th scope="row"><span class="closing-phone-mark" title="${h(status)}" aria-hidden="true">${mark}</span><span class="closing-phone-sr">${h(status)}: </span>${h(row[0])}</th>${cells(row)}</tr>`;
 }).join('')||`<tr><td colspan="${6+shift}">${h(report.blocked?report.notes[0]:'Sem faturas nesta competência.')}</td></tr>`}</tbody>
 ${report.totalRow?`<tfoot><tr><th scope="row">Total</th>${names?'<th></th>':''}${report.totalRow.slice(1+shift,6+shift).map(value=>`<th>${amount(value)}</th>`).join('')}</tr></tfoot>`:''}
 </table></div>${report.rows.length?`<p class="closing-phone-key"><span class="closing-phone-paid">✓ Pago</span>${report.rows.some(r=>r.at(-1)==='Saldo transferido')?'<span>↪ Centavos transferidos</span>':''}<span class="closing-phone-open">● Em aberto</span><span class="closing-phone-open">◐ Parcial</span>${report.rows.some(row=>row[statusIndex]==='Sem cobrança')?'<span>– Sem cobrança</span>':''}${report.rows.some(row=>row[statusIndex]==='A conferir')?'<span>? A conferir</span>':''}</p>`:''}
 ${exportable&&report.rows.length?'<div class="actions no-print closing-phone-actions"><button data-action="reportpdf" class="btn primary">Baixar PDF</button><button data-action="print" class="btn outline">Imprimir</button><button data-action="reportxlsx" class="btn outline">Exportar Excel</button></div>':''}</article>`;
}
