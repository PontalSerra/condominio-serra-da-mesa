import {archiveDate} from './papel-2025.js';
import {ownerLedger,overdueDays} from './saldos.js';

const cents=n=>Math.round(Number(n)*100);
const total=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
const money=(rows,key)=>total(rows,key)/100;
const date=d=>d?d.split('-').reverse().join('/'):'Sem data';
const types={owners:'Faturas dos condôminos',payable:'Contas a pagar',receivable:'Outras contas a receber'};
const states={open:'Em aberto',overdue:'Vencidas',today:'Vencem hoje',next7:'De amanhã até o 7º dia',upcoming:'Hoje e a vencer',week:'Próximos 7 dias',month:'Próximos 30 dias',partial:'Parciais',paid:'Quitadas',review:'A conferir',all:'Todas'};
const bands=['1 a 30 dias','31 a 60 dias','61 a 90 dias','Mais de 90 dias'];
const ages={'':'Todas as faixas',...Object.fromEntries(bands.map((b,i)=>['d'+i,b]))};
const band=days=>days>90?3:days>60?2:days>30?1:0;
const sort=(a,b)=>a.localeCompare(b,'pt-BR',{numeric:true});
const options=(obj,h)=>Object.entries(obj).map(([id,label])=>`<option value="${h(id)}">${h(label)}</option>`).join('');
const sortedOptions=(pairs,h)=>pairs.sort((a,b)=>sort(a[1],b[1])).map(([id,label])=>`<option value="${h(id)}">${h(label)}</option>`).join('');
function person(data,o){
 const ids=new Set((data.financial_links||[]).filter(l=>l.owner_id===o.id).map(l=>l.lot_id));
 const lots=(data.lots||[]).filter(l=>l.owner_id===o.id||ids.has(l.id)).map(l=>l.number);
 return o.name+(lots.length?' · '+lots.join(' / '):'');
}
export function queryView(data,overview,{h}){
 const owners=(data.owners||[]).map(o=>[o.id,person(data,o)]);
 const suppliers=(data.finance_suppliers||[]).map(s=>[s.id,s.name]);
 const categories=[...new Set(overview.entries.map(e=>e.category))].map(c=>[c,c]);
 return `<section class="card cash-query"><h2>Consultas da administração</h2>
 <details class="query-filters" open><summary>Filtros da consulta</summary>
 <div class="actions"><button class="btn outline" data-query="open">Tudo em aberto</button>
 <button class="btn outline" data-query="previous">Último mês</button>
 <button class="btn outline" data-query="last">Último fechamento</button></div>
 <form id="cash-query-form">
 <label class="field">Consultar<select name="source">${options(types,h)}</select></label>
 <label class="field" data-filter="owners">Condômino e lotes<select name="owner"><option value="">Todos</option>${sortedOptions(owners,h)}</select></label>
 <label class="field" data-filter="payable" hidden>Fornecedor<select name="supplier"><option value="">Todos</option>${sortedOptions(suppliers,h)}</select></label>
 <label class="field" data-filter="accounts" hidden>Categoria<select name="category"><option value="">Todas</option>${sortedOptions(categories,h)}</select></label>
 <label class="field" data-filter="owners">Filtrar por<select name="basis"><option value="due">Vencimento</option><option value="period">Competência</option></select></label>
 <label class="field">De<input type="month" name="from"></label>
 <label class="field">Até<input type="month" name="to"></label>
 <label class="field">Situação<select name="status">${options(states,h)}</select></label>
 <label class="field">Faixa de atraso<select name="age">${options(ages,h)}</select></label></form></details>
 <div id="cash-results" aria-live="polite"></div></section>`;
}

function lines(data,overview,filters){
 const {source,owner,supplier,category}=filters;
 const credits=[],rows=[];
 if(source==='owners'){
  const revision=new Set((data.periods||[]).filter(p=>p.revision_open).map(p=>p.id));
  for(const o of data.owners||[]){
   if(owner&&owner!==o.id)continue;
   const ledger=ownerLedger(data,o.id,overview.today),name=person(data,o);
   if(ledger.credit>0)credits.push([name,ledger.credit]);
   for(const row of ledger.rows){
    if(!row.original)continue;
    rows.push({name,period:row.period,due:row.due_date,original:cents(row.original),paid:cents(row.paid),balance:cents(row.remaining),
     review:row.pending||o.opening_balance_reviewed===false||(!row.historical&&!row.opening&&revision.has(row.period))});
   }
  }
 }else for(const entry of overview.entries){
  if(entry.cancelled_at||entry.direction!==source||entry.issued_on>overview.today||(source==='payable'&&supplier&&entry.supplier_id!==supplier)||(category&&category!==entry.category))continue;
  rows.push({entryId:entry.id,supplier:entry.supplier,name:[entry.description,entry.supplier].filter(Boolean).join(' · '),category:entry.category,due:entry.due_on,original:cents(entry.amount),paid:entry.settled,balance:entry.balance,
   missing:entry.payments.filter(p=>!p.reversed_at&&p.settled_on<=overview.today&&!p.receipt_path).length});
 }
 return {rows,credits};
}
function statusOf(r,today){
 if(r.review)return 'A conferir';
 if(!r.balance)return 'Quitada';
 if(!r.due)return 'Sem vencimento';
 const suffix=r.paid?' · parcial':'';
 return (r.days?r.days+' d em atraso':r.due===today?'Vence hoje':'A vencer')+suffix;
}
function matches(r,status,today){
 const valid=r.due&&!r.review&&r.balance>0;
 switch(status){
  case 'all':return true;
  case 'paid':return !r.balance&&!r.review;
  case 'review':return r.review||(!r.due&&r.balance);
  case 'today':return valid&&r.due===today;
  case 'next7':return valid&&r.due>today&&overdueDays(today,r.due)<=7;
  case 'overdue':return valid&&r.days>0;
  case 'partial':return r.balance&&r.paid;
  case 'week':case 'month':case 'upcoming':return valid&&!r.days&&(status==='upcoming'||overdueDays(today,r.due)<=(status==='week'?7:30));
  default:return r.balance>0;
 }
}
// A mesma seleção por título alimenta o painel e a consulta aberta pelo toque.
export function dueGroups(data,overview){
 const groups=[];
 for(const source of ['payable','owners','receivable']){
  const {rows}=lines(data,overview,{source});
  for(const row of rows)row.days=overdueDays(row.due,overview.today);
  for(const status of ['overdue','today','next7']){
   const selected=rows.filter(row=>matches(row,status,overview.today));
   if(selected.length)groups.push({source,status,count:selected.length,amount:money(selected,'balance'),
    firstDue:selected.reduce((date,row)=>date<row.due?date:row.due,selected[0].due)});
  }
 }
 return groups;
}
function averages(base,today){
 const months=new Map();
 for(const row of base){
  if(row.review||!row.due||row.due.slice(0,7)>=today.slice(0,7)||row.original<=0)continue;
  const key=row.due.slice(0,7),group=months.get(key)||{due:0,left:0};
  group.due+=row.original;group.left+=row.balance;months.set(key,group);
 }
 const list=[...months].sort(([a],[b])=>sort(a,b));
 const ratios=list.map(([,x])=>100*x.left/x.due);
 const percent=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
 const mean=ratios.length?percent(ratios.reduce((a,b)=>a+b,0)/ratios.length):'Sem base';
 return {mean,section:{title:'Inadimplência média mensal em valor · '+mean,sheetName:'Inadimplência',headers:['Vencimento','Cobrado (R$)','Ainda vencido (R$)','Percentual'],moneyColumns:[1,2],
  notes:['Média simples dos percentuais ainda devidos por mês de vencimento completo, incluindo meses quitados. Considera todo o recorte antes do filtro de situação ou atraso. Não reconstrói a posição no fim de cada mês.'],
  rows:list.map(([ym,x],i)=>[date(ym),x.due/100,x.left/100,percent(ratios[i])])}};
}
export function queryReport(data,overview,f={}){
 const {today}=overview;
 const source=f.source||'owners',owners=source==='owners',status=f.status||'open';
 const byMonth=owners&&f.basis==='period';
 if(f.from&&f.to&&f.to<f.from)throw Error('O mês final é anterior ao inicial.');
 const {rows,credits}=lines(data,overview,{...f,source});
 const base=rows.filter(r=>{
  const ym=byMonth?r.period:r.due?.slice(0,7);
  return (!f.from||ym&&ym>=f.from)&&(!f.to||ym&&ym<=f.to);
 });
 for(const r of base)r.days=overdueDays(r.due,today);
 const selected=base.filter(r=>matches(r,status,today)&&(f.age==null||f.age===''||(!r.review&&r.balance&&r.days>0&&band(r.days)===Number(f.age.slice(1)))))
  .sort((a,b)=>sort(a.due||'9999',b.due||'9999')||sort(a.name,b.name));
 const overdue=selected.filter(r=>!r.review&&r.days&&r.balance);
 const future=selected.filter(r=>r.due&&!r.days&&!r.review&&r.balance);
 const headers=[owners?'Condômino · lotes atuais':'Conta · fornecedor',owners?'Competência':'Categoria','Vencimento','Cobrado (R$)','Abatido (R$)','Em aberto (R$)','Situação'];
 const sections=[{title:'Atrasos do resultado',sheetName:'Atrasos',headers:['Dias de atraso','Títulos','Saldo (R$)'],moneyColumns:[2],
  rows:bands.map((label,i)=>{const group=overdue.filter(r=>band(r.days)===i);return [label,group.length,money(group,'balance')];})}];
 const notes=['Posição em '+date(today)+'. Valores por título, sem descontar créditos ainda não vinculados.'];
 const metrics=[['Em aberto',money(selected,'balance')],['Vencido',money(overdue,'balance')],['Hoje e a vencer',money(future,'balance')]];
 const review=selected.filter(r=>r.review||!r.due);
 if(total(review,'balance'))metrics.push(['A conferir',money(review,'balance')]);
 if(owners){
  const {mean,section}=averages(base,today);
  sections.push(section);
  metrics.push(['Inadimplência média',mean]);
  if(credits.length)metrics.push(['Crédito disponível',credits.reduce((n,[,v])=>n+cents(v),0)/100]);
  if(credits.length)sections.push({title:'Créditos atuais dos responsáveis selecionados',sheetName:'Créditos',headers:['Condômino','Crédito (R$)'],moneyColumns:[1],rows:credits,
   notes:['Créditos de hoje, independentemente do período e da situação das faturas.']});
 }else{
  for(const [key,title] of [['category','Por categoria'],...(source==='payable'?[['supplier','Por fornecedor']]:[])]){
   const groups=new Map();
   for(const row of selected){
    const label=row[key]||'Sem cadastro';
    if(!groups.has(label))groups.set(label,[]);
    groups.get(label).push(row);
   }
   sections.push({title,sheetName:title,headers:[title,'Previsto (R$)','Liquidado (R$)','Em aberto (R$)','Baixas sem anexo'],moneyColumns:[1,2,3],
    rows:[...groups].map(([name,list])=>[name,money(list,'original'),money(list,'paid'),money(list,'balance'),total(list,'missing')])});
  }
  notes.push('Contas por vencimento, com baixas até hoje. Selecione Todas para incluir as quitadas.');
 }
 const label=owners&&f.owner?(data.owners||[]).find(o=>o.id===f.owner)?.name:source==='payable'&&f.supplier?(data.finance_suppliers||[]).find(s=>s.id===f.supplier)?.name:'';
 const filters=[label,!owners&&f.category,states[status],f.age&&ages[f.age]].filter(Boolean);
 const report={kind:'consulta_caixa',filenamePeriod:today,privacy:'Administração · uso interno',title:types[source]+' · '+filters.join(' · '),
  periodLabel:byMonth?'Competência':'Vencimento',period:f.from||f.to?(f.from?date(f.from):'Início')+' a '+(f.to?date(f.to):'sem limite'):'Todos os meses',
  notes,headers,moneyColumns:[3,4,5],rows:selected.map(r=>[r.name,owners?date(r.period):r.category,date(r.due),r.original/100,r.paid/100,r.balance/100,statusOf(r,today)]),
  totalRow:['TOTAL','','',money(selected,'original'),money(selected,'paid'),money(selected,'balance'),''],sections};
 return {report,metrics,entryIds:selected.map(r=>r.entryId),dates:selected.map(r=>r.due)};
}

export function mountQuery(data,overview,{h,brl,open,initial}){
 const form=document.getElementById('cash-query-form');
 if(!form)return;
 const el=form.elements,host=document.getElementById('cash-results');
 const controls=form.closest('details');
 if(initial){
  el.source.value=initial.source;el.status.value=initial.status;
  controls.open=false;
  controls.querySelector('summary').textContent='Alterar filtros';
  const section=controls.parentElement;
  section.classList.add('from-dashboard');
  section.querySelector('h2').outerHTML='<button type="button" class="query-back btn light" data-action="nav" data-id="dashboard">‹ Voltar ao painel</button>';
 }
 function update(){
  const source=el.source.value;
  form.parentNode.querySelector('[data-query="last"]').hidden=source!=='owners';
  for(const label of form.querySelectorAll('[data-filter]')){
   label.hidden=label.dataset.filter==='accounts'?source==='owners':label.dataset.filter!==source;
  }
  delete form.dataset.pontalEdited;
  const filters=Object.fromEntries(new FormData(form));
  if(filters.from&&filters.to&&filters.to<filters.from){host.textContent='Ajuste o período. O mês final é anterior ao inicial.';return;}
  const {report,metrics,dates,entryIds}=queryReport(data,overview,filters);
  const analysis=report.sections.map(section=>`<details${section.sheetName==='Créditos'?' open':''}><summary>${h(section.title)}</summary><div class="table-wrap"><table><thead><tr>${section.headers.map(v=>'<th>'+h(v)+'</th>').join('')}</tr></thead>
  <tbody>${section.rows.map(row=>'<tr>'+row.map((v,i)=>'<td>'+h(section.moneyColumns.includes(i)?brl(v):v)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>
  ${(section.notes||[]).map(n=>'<p class="mini">'+h(n)+'</p>').join('')}</details>`).join('');
  const summary=`<div class="finance-metrics">${metrics.map(([label,value])=>`<div class="metric"><small>${label}</small><strong>${typeof value==='number'?brl(value):h(value)}</strong></div>`).join('')}</div>
  ${source==='owners'?'<p class="mini">Média do saldo ainda vencido sobre o cobrado em cada mês de vencimento completo, antes de filtrar situação e atraso. Créditos avulsos aparecem à parte no relatório.</p>':''}
  <div class="cash-analysis">${analysis}</div>`;
  host.innerHTML=`${initial?`<h2>${h(report.title)}</h2><p class="query-value">${brl(report.totalRow[5])} em aberto</p>${metrics.filter(([k])=>k==='Crédito disponível').map(([label,v])=>`<p class="available-credit">${label} · ${brl(v)}</p>`).join('')}<p class="mini">${h(report.period)} · ${h(report.notes[0])}</p>`:summary}
  <div class="sect"><strong>${report.rows.length} ${report.rows.length===1?'registro':'registros'}</strong><button type="button" data-query-export class="btn outline">Detalhes e exportação</button></div>
  ${report.rows.map((r,i)=>`<div class="balance-row${source==='payable'&&archiveDate(dates[i])?' paper-2025 paper-expense':''}"><span><b>${h(r[0])}</b><small>${h(r[1])} · Venc. ${h(r[2])} · ${h(r[6])}</small><small>Cobrado ${brl(r[3])} · Abatido ${brl(r[4])}</small></span><div class="query-balance"><strong>${brl(r[5])}</strong>${entryIds[i]?`<button type="button" class="btn outline" data-action="finance-entry" data-id="${h(entryIds[i])}" aria-label="Abrir conta ${h(r[0])}">Abrir conta</button>`:''}</div></div>`).join('')||'<p>Nenhum lançamento com esses filtros.</p>'}
  ${initial?`<details class="query-analysis"><summary>Análise do resultado</summary>${summary}</details>`:''}`;
  host.querySelector('[data-query-export]').onclick=()=>open(report);
 }
 form.onchange=e=>{
  if(e.target===el.age&&el.age.value)el.status.value='overdue';
  if(e.target===el.status&&!['open','overdue','partial','all'].includes(el.status.value))el.age.value='';
  update();
 };
 form.onsubmit=e=>{e.preventDefault();e.stopPropagation();update();};
 for(const button of form.parentNode.querySelectorAll('[data-query]'))button.onclick=()=>{
  const mode=button.dataset.query;
  if(mode==='open'){const source=el.source.value;form.reset();el.source.value=source;}
  else{
   const previous=new Date(overview.today+'T00:00:00Z');previous.setUTCDate(0);
   const last=(data.periods||[]).filter(p=>p.status==='closed'&&!p.revision_open).map(p=>p.id).sort().at(-1);
   if(mode==='last'&&!last){host.textContent='Ainda não há fechamento concluído.';return;}
   if(mode==='last')el.source.value='owners';
   el.basis.value=mode==='last'?'period':'due';
   el.from.value=el.to.value=mode==='last'?last:previous.toISOString().slice(0,7);
   el.status.value='open';el.age.value='';
  }
  update();
 };
 update();
}
