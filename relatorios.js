import {documentMark} from './marca-documentos.js';
import {metrosCubicos} from './agua.js';
import {competenceText} from './cobrancas-individuais.js';
import {receiptSummary} from './recebimentos.js';
import {paymentMovements,ownerLedger,visibleHistoricalInvoices} from './saldos.js';
/* Relatórios administrativos com finalidade e período explícitos. */
import {balance,money,financialLots,expenseValue,solarBalance,calculate,reserveApplications,closedPeriodProvisions} from './finance.js';
import {CHECK_REPORTS,checkReport} from './conferencia-totais.js';
import {monthlyClosingReport,monthlyPhoneHtml} from './fechamento-celular.js';
const previousMonth=ym=>{const [y,m]=ym.split('-').map(Number);return (m===1?y-1:y)+'-'+String(m===1?12:m-1).padStart(2,'0');};
const localDate=value=>String(value||'').includes('T')?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value)):String(value||'').slice(0,10);
const sum=values=>money(values.reduce((s,x)=>s+Number(x||0),0));
export const REPORTS={...CHECK_REPORTS,debts:'Saldos por competência — abatimentos e pendências',worksheet:'Planilha geral mensal — todas as rubricas',worksheetCompact:'Planilha mensal resumida',worksheetMobile:'Resumo mensal por lote — compartilhar',collective:'Resumo coletivo do mês',billing:'Cobranças e saldos por responsável',overdue:'Saldos vencidos e a vencer',readings:'Leituras de água e energia',receipts:'Recebimentos registrados no mês',receiptsByPeriod:'Recebimentos por competência',provisions:'Provisões e baixas do caseiro',expenses:'Despesas extraordinárias previstas',solar:'Conferência do investimento solar',statement:'Extrato individual do responsável'};

function historicalWorksheet(data,base,kind,invoices,today){
 const detailed=kind==='worksheet';
 const labels=detailed?[...new Set(invoices.flatMap(i=>(i.items||[]).map(p=>p.label)))]:[];
 const owners=new Map((data.owners||[]).map(o=>[o.id,o]));
 const rows=invoices.map(i=>{
  const owner=owners.get(i.owner_id);
  const debt=ownerLedger(data,i.owner_id,today).rows.find(r=>r.id==='history:'+i.id);
  const lots=i.source_payload?.B??(data.lots||[]).filter(l=>l.owner_id===i.owner_id).map(l=>l.number).join(' / ');
  const status=debt.original===0?'Sem cobrança':debt.remaining===0?(debt.transferred?'Principal pago · encargos separados':'Paga'):debt.paid>0?'Parcial':'Em aberto';
  return [owner?.name||'Cadastro histórico',String(lots),...labels.map(label=>sum((i.items||[]).filter(p=>p.label===label).map(p=>p.amount))),
   debt.original,debt.paid,debt.remaining,status];
 }).sort((a,b)=>a[0].localeCompare(b[0],'pt-BR'));
 const headers=['Responsável','Lotes',...labels,'Valor original (R$)','Abatido (R$)','Saldo (R$)','Situação'];
 const moneyColumns=Array.from({length:labels.length+3},(_,idx)=>idx+2);
 const notes=['Planilha histórica. Pagamentos e saldo na posição de '+today.split('-').reverse().join('/')+'.'];
 const dueDates=[...new Set(invoices.map(i=>i.due_date).filter(Boolean))];
 if(dueDates.length===1)notes.push('Vencimento registrado em '+dueDates[0].split('-').reverse().join('/')+'.');
 return {...base,title:competenceText(base.period),compact:!detailed,rows,headers,moneyColumns,
  notes,
  totalRow:['TOTAL','',...moneyColumns.map(index=>sum(rows.map(row=>row[index]))),'']};
}
export function reserveNotes(data,ym,today){
  const groups=new Map();
  for(const a of reserveApplications(data,ym,today)){
    const key=JSON.stringify([a.period_id,a.paid_at,a.reason]);
    if(!groups.has(key))groups.set(key,{...a,items:[]});
    const value=Number(a.amount).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
    groups.get(key).items.push(value+' de '+(a.type==='13'?'13º':'férias'));
  }
  return [...groups.values()].map(a=>'Reserva até '+a.period_id.split('-').reverse().join('/')+
    ' · Baixa de '+a.items.join(' e ')+'. Despesa já paga em '+a.paid_at.split('-').reverse().join('/')+
    ', sem nova saída de caixa. '+a.reason);
}
export function reserveRows(data,ym,today){
  const deductions=[...(data.employee_payouts||[]),...reserveApplications(data,ym,today)];
  let reserve13=0,reserveVacation=0;
  const invoices=data.invoices||[];
  const months=[...new Set([...(data.periods||[]).filter(p=>p.status==='closed'&&p.id<=ym).map(p=>p.id),...(data.employee_payouts||[]).filter(p=>p.period_id<=ym&&p.paid_at<=today).map(p=>p.period_id)])].sort();
  return months.map(month=>{
   const period=(data.periods||[]).find(p=>p.id===month);
   const {thirteenth,vacation}=closedPeriodProvisions(period,invoices.filter(i=>i.period_id===month));
   const paid=type=>sum(deductions.filter(x=>x.type===type&&x.period_id===month&&x.paid_at<=today).map(x=>x.amount));
   const paid13=paid('13'),paidVacation=paid('vacation');
   reserve13=money(reserve13+thirteenth-paid13);
   reserveVacation=money(reserveVacation+vacation-paidVacation);
   return[month,thirteenth,vacation,paid13,paidVacation,reserve13,reserveVacation];
  });
}

const reais=value=>Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function adminReport(data,kind,ym,today,ownerId=null,options={}){
 const report=buildReport(data,kind,ym,today,ownerId,options);
 if(report.blocked)return report;
 const people=(data.owners||[]).filter(o=>kind!=='statement'||o.id===ownerId);
 const credits=people.map(o=>[o,ownerLedger(data,o.id,today).credit]).filter(([,v])=>v>0);
 if(!credits.length)return report;
 const total=sum(credits.map(([,v])=>v));
 const individual=kind==='statement';
 const note=(individual?'Crédito disponível no condomínio':'Créditos disponíveis no condomínio')+' em '+today.split('-').reverse().join('/')+' · '+reais(total)+'. Este valor já integra os recebimentos ou o saldo inicial.';
 report.notes=[note,...report.notes];
 if(report.mobileClosing)report.creditNote=note;
 // Relatórios destinados a circular fora da administração mantêm somente o total.
 if(individual||['debts','collective','worksheetMobile'].includes(kind))return report;
 const rows=credits.map(([o,v])=>[o.name,financialLots({...data,lots:data.lots||[]},o.id).map(l=>l.number).join(' / '),v]);
 report.sections=[...(report.sections||[]),{title:'Créditos disponíveis no condomínio',sheetName:'Créditos atuais',
  headers:['Responsável','Lotes','Crédito disponível (R$)'],moneyColumns:[2],rows,totalRow:['TOTAL','',total],
  notes:['Posição de '+today.split('-').reverse().join('/')+' por responsável, independente do mês selecionado.']}];
 return report;
}
function buildReport(data,kind,ym,today,ownerId=null,{includeNames=false}={}){
 if(Object.hasOwn(CHECK_REPORTS,kind))return checkReport(data,kind,ym,today);
 const invoices=data.invoices||[],payments=paymentMovements(data).filter(p=>p.paid_at<=today),owners=data.owners||[],period=(data.periods||[]).find(p=>p.id===ym);
 const name=id=>owners.find(o=>o.id===id)?.name||'Cadastro não localizado';
 const lots=id=>(data.lots||[]).filter(l=>l.owner_id===id||(data.financial_links||[]).some(f=>f.owner_id===id&&f.lot_id===l.id)).map(l=>l.number).join(' / ');
 const pending=owners.some(o=>o.active!==false&&o.opening_balance_reviewed===false);
 const base={title:REPORTS[kind]||'Relatório',period:ym,privacy:kind==='collective'?'Coletivo sem identificação de devedores':'Administrativo privado',notes:[],headers:[],rows:[]};
 const historic=period?[]:visibleHistoricalInvoices(data).filter(i=>i.period_id===ym);
 if(kind==='worksheetMobile')return {...base,...monthlyClosingReport(data,ym,today,{includeNames})};
 if(historic.length&&['worksheet','worksheetCompact'].includes(kind))return historicalWorksheet(data,base,kind,historic,today);
 if(kind==='debts'){
  base.headers=['Responsável','Lotes','Competência / vencimento / origem','Valor cobrado (R$)','Valor abatido (R$)','Saldo pendente (R$)','Crédito disponível do responsável (R$)'];base.moneyColumns=[3,4,5,6];
  base.notes=['Posição em '+today+'. Pagamentos indicados abatem as faturas escolhidas; os demais abatem as mais antigas. O débito anterior ao histórico permanece em conta própria, sem competência presumida. Crédito aparece uma única vez por responsável.'];
  base.rows=owners.flatMap(o=>{const ledger=ownerLedger(data,o.id,today),rows=ledger.rows.map((r,i)=>[o.name,lots(o.id),r.period?competenceText(r.period)+(r.due_date?' · vence em '+r.due_date.split('-').reverse().join('/'):''):r.label,r.charged??r.original,r.paid,r.remaining,i===0?ledger.credit:0]);if(!rows.length&&ledger.credit)rows.push([o.name,lots(o.id),'Crédito',0,0,0,ledger.credit]);return rows;});
  base.totalRow=['TOTAL','','',...([3,4,5,6].map(col=>sum(base.rows.map(r=>r[col]))))];
 }else if(kind==='worksheet'){
  const closed=period?.status==='closed',calculation=period&&!closed?calculate(data,period):null;
  const current=invoices.filter(i=>i.period_id===ym),preview=calculation?.result||[];
  const codes=[['energy','Energia (R$)'],['water','Água (R$)'],['lighting','Iluminação (R$)'],['salary','Salário separado (R$)'],['caretakerUtilities','Energia/água caseiro (R$)'],['provision13','13º (R$)'],['vacation','Férias + 1/3 (R$)'],['fee','Taxa condomínio (R$)']];
  if(period?.manual_billing?.consolidated_columns){
   codes.find(([code])=>code==='lighting')[1]='Iluminação pública, energia e água do caseiro (R$)';
   codes.find(([code])=>code==='provision13')[1]='13º salário e férias (R$)';
  }
  const allItems=closed?current.flatMap(i=>i.items||[]):preview.flatMap(r=>r.items),extras=[...new Map(allItems.filter(i=>i.code?.startsWith('expense:')).map(i=>[i.code,i.label])).entries()];
  codes.push(...extras.map(([code,label])=>[code,label+' (R$)']),['legacyExtra','Extra do período (R$)'],['solar','Solar mensal legado (R$)']);
  for(const item of allItems)if(['lateFine','lateInterest','lateIPCA'].includes(item.code)&&!codes.some(([k])=>k===item.code))codes.push([item.code,({lateFine:'Multa',lateInterest:'Juros',lateIPCA:'IPCA'})[item.code]+' de meses anteriores (R$)']);
  const roundingColumns=[['sheetRounding','Arredondamento da planilha (R$)'],['rounding_previous','Centavos da fatura anterior (R$)'],['rounding_deferred','Centavos para a próxima fatura (R$)'],['rounding_discount','Desconto do arredondamento anterior (R$)'],['rounding','Arredondamento do mês (R$)'],['rounding_carry','Crédito de arredondamento a utilizar (R$)']];
  codes.push(...roundingColumns.filter(([code])=>allItems.some(i=>i.code===code)));
  const known=new Set(codes.map(([k])=>k));if(allItems.some(i=>!known.has(i.code)))codes.push(['__other','Outras rubricas (R$)']);
  base.headers=['Responsável','Lotes',...codes.map(([,label])=>label),'Total do mês (R$)','Saldo anterior na emissão / prévia (R$)','Total na emissão / prévia (R$)','Pagamentos até hoje — todos os meses (R$)','Saldo atual — todos os meses (R$)','Conferência'];
  base.moneyColumns=Array.from({length:codes.length+5},(_,i)=>i+2);
  base.notes=[closed?'Competência encerrada: rubricas e lotes da fatura emitida.':'PRÉVIA — competência em rascunho. As rubricas ainda não foram emitidas e dependem da conferência das pendências.','Uma linha por responsável financeiro; seus lotes ficam reunidos. Responsabilidades independentes do mesmo lote têm linhas próprias. A soma das rubricas não duplica lotes.','Para conferir todas as colunas, use rolagem horizontal, exportação Excel ou impressão em paisagem. Pagamentos e saldo atual abrangem todos os meses, na posição de '+today+'. Podem diferir do total informado na emissão; pagamentos e créditos abatem os débitos mais antigos primeiro; consulte Saldos por competência para a discriminação.'];
  if(closed)base.notes.push('PG = fatura emitida desta competência quitada. Uma fatura pode estar paga mesmo quando houver saldo de outros meses.');
  if(pending)base.notes.push('Há saldos de abertura a conferir. Os saldos e totais correspondentes são provisórios.');
  if(calculation?.errors.length)base.notes.push('Pendências do cálculo: '+calculation.errors.join(' '));
  const targets=closed?current.map(i=>({owner:owners.find(o=>o.id===i.owner_id)||{id:i.owner_id,name:i.snapshot?.owner_name||'Cadastro histórico'},invoice:i,items:i.items||[],total:Number(i.current_amount),lots:(i.snapshot?.lot_numbers||[]).join(' / ')||lots(i.owner_id)})):preview.filter(r=>r.lots.length||r.total>0).map(r=>({...r,lots:r.lots.map(l=>l.number).join(' / ')}));
  targets.sort((a,b)=>a.owner.name.localeCompare(b.owner.name,'pt-BR'));
  base.audit={asOf:today,ownerIds:targets.map(r=>r.owner.id)};
  base.rows=targets.map(r=>{const o=r.owner,previous=r.invoice?Number(r.invoice.previous_balance_at_issue):period?.manual_billing?.consolidated_columns?ownerLedger(data,o.id,today,previousMonth(ym)).balance:0;
   const debt=r.invoice?.id&&ownerLedger(data,o.id,today).rows.find(row=>row.id===r.invoice.id);
   const currentBalance=balance(data,o.id,null,today),paid=sum(payments.filter(p=>p.owner_id===o.id).map(p=>p.amount));
   const status=debt?.deferred&&debt.remaining===0?'Saldo transferido':debt&&debt.original>0&&debt.remaining===0?(debt.transferred?'Principal pago · encargos separados':'PG · Quitada'):debt?.paid>0?'Pagamento parcial':debt?.original===0?'Sem cobrança':closed?'Em aberto':'Prévia';
   const review=o.opening_balance_reviewed===false?status+' · Saldo inicial pendente':status;
   return [r.invoice?.snapshot?.owner_name||o.name,r.lots,...codes.map(([code])=>sum(r.items.filter(i=>code==='__other'?!known.has(i.code):i.code===code).map(i=>i.amount))),r.total,previous,money(r.total+previous),paid,currentBalance,review];
  });
  base.totalRow=['TOTAL','',...base.headers.slice(2,-1).map((_,index)=>sum(base.rows.map(row=>row[index+2]))),''];
 }else if(kind==='worksheetCompact'){
  const closed=period?.status==='closed',issued=invoices.filter(i=>i.period_id===ym);
  base.title=competenceText(ym)||base.title;
  base.compact=true;
  base.headers=['Responsável','Lotes','Água','Energia','Taxa','Rateios','Total','Situação'];
  base.moneyColumns=[2,3,4,5,6];
  base.notes=[closed?'Posição dos pagamentos em '+today.split('-').reverse().join('/')+'.':'Relatório disponível após a emissão das faturas do mês.'];
  if(period?.due_date)base.notes.unshift('Vencimento em '+period.due_date.split('-').reverse().join('/')+'.');
  base.blocked=!closed;
  base.rows=(closed?issued:[]).map(i=>{
   const values=['water','energy','fee'].map(code=>sum((i.items||[]).filter(item=>item.code===code).map(item=>item.amount)));
   const debt=ownerLedger(data,i.owner_id,today).rows.find(row=>row.id===i.id);
   const status=debt?.original===0?'Sem cobrança':debt?.remaining===0?'Paga':debt?.paid>0?'Parcial':'Em aberto';
   return [i.snapshot?.owner_name||name(i.owner_id),(i.snapshot?.lot_numbers||[]).join(' / ')||lots(i.owner_id),...values,money(Number(i.current_amount)-sum(values)),Number(i.current_amount),status];
  }).sort((a,b)=>a[0].localeCompare(b[0],'pt-BR'));
  if(base.rows.length)base.totalRow=['TOTAL','',...base.moneyColumns.map(index=>sum(base.rows.map(row=>row[index]))),''];
 }else if(kind==='collective'){
  base.headers=['Indicador','Valor'];base.blocked=pending;
  base.notes=['Cobranças são competências emitidas; recebimentos são entradas registradas pela data do pagamento. Estes valores não representam saldo bancário nem comprovam pagamento de todas as despesas.'];
  if(pending){base.notes.push('Revise os saldos de abertura antes de divulgar o relatório coletivo.');return base;}
  base.rows=[['Competência',ym],['Situação',historic.length?'Histórico importado':period?.status==='closed'?'Encerrado':'Rascunho — valores ainda não emitidos'],['Cobranças do mês',historic.length||invoices.filter(i=>i.period_id===ym).length],['Valor das cobranças',historic.length?sum(historic.map(i=>i.original_amount)):sum(invoices.filter(i=>i.period_id===ym).map(i=>i.current_amount))],['Recebimentos registrados neste mês',receiptSummary(data,ym,today).received]];
 }else if(kind==='billing'||kind==='overdue'){
  base.headers=['Responsável','Lotes','Mês emitido','Saldo anterior cadastrado','Pagamentos até a data','Saldo total atual','Parcela vencida estimada','A vencer','Conferência','Crédito disponível (R$)'];
  base.notes=['Posição em '+today+'. Pagamentos abatem o saldo mais antigo para estimar a parcela vencida; a discriminação dos abatimentos está no relatório Saldos por competência. O saldo líquido negativo indica crédito. Consulte o crédito disponível na última coluna.'];
  base.rows=owners.filter(o=>o.active!==false||invoices.some(i=>i.owner_id===o.id)).map(o=>{
   const paid=sum(payments.filter(p=>p.owner_id===o.id).map(p=>p.amount)),bal=balance({...data,payments},o.id,null,today);
   const ledger=ownerLedger(data,o.id,today),allInvoices=[...(data.invoices||[]),...(data.historical_invoices||[]).map(i=>({...i,id:'history:'+i.id}))];
   const matured=sum(ledger.rows.filter(r=>r.opening||allInvoices.some(i=>i.id===r.id&&i.due_date<today)).map(r=>r.remaining));
   const overdue=Math.max(0,Math.min(Math.max(0,bal),money(matured-ledger.credit)));
   return [o.name,lots(o.id),sum(invoices.filter(i=>i.owner_id===o.id&&i.period_id===ym).map(i=>i.current_amount)),Number(o.opening_balance||0),paid,bal,o.opening_balance_reviewed===false?'A conferir':overdue,o.opening_balance_reviewed===false?'A conferir':Math.max(0,money(bal-overdue)),o.opening_balance_reviewed===false?'Saldo inicial pendente':'Conferido',ledger.credit];
  }).filter(row=>kind!=='overdue'||row[6]==='A conferir'||Number(row[5])>0);
 }else if(kind==='readings'){
  base.headers=['Responsável','Lotes','Energia anterior','Energia atual','kWh','Água anterior','Água atual','Diferença bruta','Divisor por m³','Consumo (m³)','Água anterior (m³)','Água atual (m³)'];base.notes=['Células vazias indicam leitura ausente. A conversão só é definitiva após a confirmação da unidade dos hidrômetros.'];
  const delta=(a,b)=>a==null||b==null?null:Number(b)-Number(a);
  base.rows=(data.meter_readings||[]).filter(r=>r.period_id===ym).map(r=>{const w=delta(r.water_prev,r.water_curr);return[name(r.owner_id),lots(r.owner_id),r.energy_prev,r.energy_curr,delta(r.energy_prev,r.energy_curr),r.water_prev,r.water_curr,w,period?.water_divisor??null,...[w,r.water_prev,r.water_curr].map(v=>metrosCubicos(v,period?.water_unit_confirmed?period.water_divisor:null))];});
 }else if(kind==='receiptsByPeriod'){
  const paymentById=new Map((data.payments||[]).map(p=>[p.id,p]));
  const invoiceById=new Map([...invoices,...(data.historical_invoices||[]).map(i=>({...i,id:'history:'+i.id}))].map(i=>[i.id,i]));
  base.headers=['Responsável','Lotes','Data do pagamento','Vencimento','Valor abatido (R$)','Saldo da fatura (R$)'];
  base.moneyColumns=[4,5];
  base.notes=[
   'Posição em '+today.split('-').reverse().join('/')+'. Cada linha mostra o valor de um pagamento abatido de uma fatura da competência selecionada.',
   'Valores líquidos de cancelamentos e devoluções registrados até a data da consulta. Créditos iniciais e abatimentos históricos sem pagamento identificado ficam fora do total recebido.',
   'O saldo é a posição atual de cada fatura. Ele se repete se houver mais de um pagamento da mesma fatura.',
  ];
  if(period?.revision_open)base.notes.push('Competência em revisão. A posição usa as faturas emitidas antes do novo fechamento.');
  base.rows=owners.flatMap(o=>{
   const ledger=ownerLedger(data,o.id,today);
   const selected=new Map(ledger.rows.filter(r=>r.period===ym&&!r.opening).map(r=>[r.id,r]));
   return ledger.allocations.flatMap(a=>{
    const invoice=selected.get(a.debt_id),payment=paymentById.get(a.payment_id);
    if(!invoice||!payment)return [];
    const source=invoiceById.get(invoice.id);
    return [[source?.snapshot?.owner_name||o.name,source?.snapshot?.lot_numbers?.join(' / ')||lots(o.id),payment.paid_at,invoice.due_date,a.amount,invoice.remaining]];
   });
  }).sort((a,b)=>String(a[2]).localeCompare(String(b[2]))||a[0].localeCompare(b[0],'pt-BR'));
  base.totalRow=['TOTAL RECEBIDO','','','',sum(base.rows.map(r=>r[4])),''];
 }else if(kind==='receipts'){
  const receipts=receiptSummary(data,ym,today);base.title+=' — '+ym;
  base.headers=['Data','Responsável','Meio','Referência','Valor','Identificador'];base.rows=receipts.rows.map(p=>[p.paid_at,name(p.owner_id),p.method,p.reference||'',Number(p.amount),p.id]);
  base.notes=['Mês de recebimento: '+ym+'. Filtrado pela data do pagamento, independente da competência quitada. Posição consultada em '+today+'.','Devoluções efetivas são descontadas na data da saída.'];

  if(receipts.rows.some(p=>p.solar_amount)){
   base.headers=['Data','Responsável','Meio','Referência','Condomínio','Identificador','Energia solar','Total recebido'];
   base.rows=base.rows.map((row,i)=>[...row,receipts.rows[i].solar_amount||0,money(row[4]+(receipts.rows[i].solar_amount||0))]);
   base.moneyColumns=[4,6,7];
   base.notes.push('O total reúne condomínio e parcela solar do mesmo depósito. A parcela solar já consta do controle do investimento.');
  }
 }else if(kind==='expenses'){
  base.headers=['Despesa','Natureza','Modalidade','Início','Fim','Critério','Valor nesta competência','Comprovante cadastrado'];base.rows=(data.expenses||[]).filter(e=>e.start_period<=ym&&e.end_period>=ym).map(e=>[e.title,e.kind,e.mode,e.start_period,e.end_period,e.scope,expenseValue(e,ym),e.receipt_name?'Sim':'Não']);base.notes=['Valores previstos para cobrança; não comprovam saída bancária ou quitação da despesa. Os anexos ficam na administração.'];
 }else if(kind==='provisions'){
  base.headers=['Competência','Provisão de 13º','Provisão de férias + 1/3','Baixas de 13º registradas','Baixas de férias registradas','Reserva acumulada 13º','Reserva acumulada férias'];
  base.rows=reserveRows(data,ym,today);
  base.notes=['Provisões somente de competências encerradas, até '+ym+'. Baixas vinculadas à competência da reserva, com pagamentos até '+today+'. Reservas gerenciais não são saldo bancário.',...reserveNotes(data,ym,today)];
 }else if(kind==='solar'){
  base.headers=['Responsável','Cota ajustada','Pagamentos líquidos informados','Saldo da cota','Origem / conferência','Crédito no condomínio (R$)'];base.rows=(data.solar_participants||[]).map(p=>{const ts=(data.solar_transactions||[]).filter(t=>t.paid_at<=today),s=solarBalance(p,ts);return[name(p.owner_id),s.due,s.paid,s.balance,ts.some(t=>t.participant_id===p.id&&t.source_reported)?'Há valores da planilha de origem; conferir banco':'Lançamentos administrativos',ownerLedger(data,p.owner_id,today).credit];});base.notes=['Razão separada das taxas ordinárias. Posição até '+today+'. Marcações PAGO da planilha não geram pagamentos fictícios.'];
 }else if(kind==='statement'){
  const owner=owners.find(o=>o.id===ownerId);base.headers=['Data / competência','Descrição','Débito','Crédito','Saldo acumulado'];
  if(!owner){base.notes=['Selecione um responsável para abrir o extrato.'];return base;}
  base.title+=' — '+owner.name;base.notes=[owner.opening_balance_reviewed===false?'SALDO INICIAL EM CONFERÊNCIA. Este extrato é provisório.':'Posição em '+today+'. O saldo inicial pode conter créditos e débitos anteriores.','Pagamentos são lançamentos identificados; não se presume quitação integral de uma competência específica.'];
  if(data.late_fees?.enabled||(data.historical_invoices||[]).some(i=>i.owner_id===ownerId)){
   const ledger=ownerLedger(data,ownerId,today);base.headers=['Competência','Vencimento / origem',data.late_fees?.enabled?'Cobrado com encargos':'Valor original','Abatimentos reconhecidos','Saldo em aberto','Data da quitação'];base.moneyColumns=[2,3,4];
   base.rows=ledger.rows.map(r=>[r.period||'Anterior ao histórico',r.due_date||r.label,r.charged??r.original,r.paid,r.remaining,r.paid_date||(r.remaining>0||r.original===0?'—':'Não informada')]);
   base.totalRow=['TOTAL','',ledger.charged??ledger.original,ledger.paid,ledger.outstanding,''];base.notes.push('Os abatimentos do histórico não são novos recebimentos bancários. Data de pagamento ausente permanece não informada. '+(ledger.balance<0?'Saldo a favor · ':'Saldo a pagar · ')+reais(Math.abs(ledger.balance))+'.');return base;
  }
  let running=Number(owner.opening_balance||0);base.rows=[['Abertura','Saldo anterior cadastrado',Math.max(0,running),Math.max(0,-running),running]];
  const events=[...invoices.filter(i=>i.owner_id===ownerId&&localDate(i.issued_at)<=today).map(i=>({date:localDate(i.issued_at),label:'Fatura '+i.period_id,debit:Number(i.current_amount),credit:0,key:i.id})),...payments.filter(p=>p.owner_id===ownerId).map(p=>({date:p.paid_at,label:(p.adjustment_id&&p.method==='Energia solar'?'Destinado à cota solar · ':p.adjustment_id?'Estorno / devolução — ':'Recebimento — ')+(p.reference||p.method),debit:0,credit:Number(p.amount),key:p.id}))].sort((a,b)=>a.date.localeCompare(b.date)||Number(b.debit>0)-Number(a.debit>0)||a.key.localeCompare(b.key));
  for(const e of events){running=money(running+e.debit-e.credit);base.rows.push([e.date,e.label,e.debit,e.credit,running]);}
 }
 const totalColumns={billing:[2,3,4,5,6,7,9],overdue:[2,3,4,5,6,7,9],receipts:base.moneyColumns||[4],readings:[4,7,9],expenses:[6],solar:[1,2,3,5],provisions:[1,2,3,4]}[kind];
 if(totalColumns&&base.rows.length){base.totalRow=base.headers.map((_,index)=>index===0?'TOTAL':totalColumns.includes(index)?sum(base.rows.map(row=>typeof row[index]==='number'?row[index]:0)):'');if(kind==='provisions'){base.totalRow[5]=base.rows.at(-1)[5];base.totalRow[6]=base.rows.at(-1)[6];}}
 return base;
}
function singleReportCSV(report){const escape=value=>{let text=typeof value==='number'?value.toLocaleString('pt-BR',{maximumFractionDigits:10,useGrouping:false}):String(value??'');if(typeof value==='string'&&/^[=+\-@\t\r]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';};return '\uFEFF'+[[report.title,report.period],[report.privacy],...report.notes.map(n=>[n]),report.headers,...report.rows,...(report.totalRow?[report.totalRow]:[])].map(row=>row.map(escape).join(';')).join('\r\n');}
function singleReportHtml(report,{h,brl}){const isPaid=row=>typeof row.at(-1)==='string'&&(row.at(-1).startsWith('PG · Quitada')||(report.compact&&row.at(-1)==='Paga'));const format=(value,index)=>value===null?'—':typeof value==='number'?value.toLocaleString('pt-BR',(report.moneyColumns||[]).includes(index)?{minimumFractionDigits:2,maximumFractionDigits:2}:{maximumFractionDigits:6}):value;return `<article class="admin-report ${report.compact?'report-compact':report.moneyColumns?'report-wide':''}">${documentMark}<p class="eyebrow">Pontal da Serra • ${h(report.privacy)}</p><h2>${h(report.title)}</h2><p>${h(report.periodLabel||'Competência selecionada')}: ${h(report.period)} • Valores monetários em reais (R$).</p>${report.notes.map(n=>`<p class="${/^Créditos? disponíve/.test(n)?'available-credit':'note'}">${h(n)}</p>`).join('')}<div class="table-wrap"><table><thead><tr>${report.headers.map(s=>`<th>${h(s)}</th>`).join('')}</tr></thead><tbody>${report.rows.map(row=>`<tr${isPaid(row)?' class="report-paid"':''}>${row.map((v,index)=>`<td>${index===0&&!report.compact&&isPaid(row)?'<span class="report-paid-mark" aria-label="Paga">PG</span> ':''}${h(format(v,index))}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${report.headers.length}" class="empty">${report.blocked?'Relatório bloqueado: confira as pendências descritas acima.':'Sem registros neste período.'}</td></tr>`}</tbody>${report.totalRow?`<tfoot><tr>${report.totalRow.map((v,index)=>`<th>${h(format(v,index))}</th>`).join('')}</tr></tfoot>`:''}</table></div>${!report.blocked?'<div class="actions no-print"><button data-action="reportpdf" class="btn primary">Baixar PDF</button><button data-action="print" class="btn light">Imprimir</button><button data-action="reportxlsx" class="btn light">Exportar para Excel (.xlsx)</button><button data-action="reportcsv" class="btn light">Baixar CSV deste relatório</button></div>':''}</article>`;}

function singleReportWorkbook(report,XLSX){
 if(report.blocked)throw Error('Este relatório está bloqueado para conferência.');
 const intro=[[report.title,report.period],[report.privacy],...report.notes.map(n=>[n]),[]],headerIndex=intro.length;
 const rows=[...intro,report.headers,...report.rows,...(report.totalRow?[report.totalRow]:[])],sheet=XLSX.utils.aoa_to_sheet(rows);
 sheet['!cols']=report.headers.map((label,i)=>({wch:Math.min(42,Math.max(14,label.length,...report.rows.slice(0,100).map(row=>String(row[i]??'').length)))}));
 sheet['!autofilter']={ref:XLSX.utils.encode_range({r:headerIndex,c:0},{r:headerIndex+report.rows.length,c:report.headers.length-1})};
 for(let r=headerIndex+1;r<rows.length;r++)for(let c=0;c<report.headers.length;c++){const cell=sheet[XLSX.utils.encode_cell({r,c})];if(cell?.t==='n')cell.z=(report.moneyColumns||[]).includes(c)||/R\$|Valor|Saldo|Débito|Crédito|Cota|Pagamento|Provisão|Reserva|Baixa/i.test(report.headers[c])?'#,##0.00;[Red]-#,##0.00':'0.###';}
 const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Relatorio');book.Props={Title:report.title,Subject:'Pontal da Serra - '+report.period,Author:'Administração do condomínio'};return book;
}

export function adminReportHtml(report,ui){
 if(report.mobileClosing)return monthlyPhoneHtml(report,{...ui,exportable:true});
 const primary=singleReportHtml(report,ui);
 const actions=primary.match(/<div class="actions no-print">[\s\S]*?<\/div>/)?.[0]||'';
 const strip=html=>html.replace(/<div class="actions no-print">[\s\S]*?<\/div>/,'');
 return '<div class="report-bundle">'+strip(primary)+(report.sections||[]).map(section=>strip(singleReportHtml({...report,...section,notes:section.notes||[],sections:[]},ui))).join('')+actions+'</div>';
}
export function reportCSV(report){
 return [report,...(report.sections||[]).map(section=>({...report,...section,notes:section.notes||[],sections:[]}))].map((part,index)=>singleReportCSV(part).replace(index?/^\uFEFF/:/^$/, '')).join('\r\n\r\n');
}
export function reportWorkbook(report,XLSX){
 const book=singleReportWorkbook(report,XLSX);
 for(const [index,section] of (report.sections||[]).entries()){
  const extra=singleReportWorkbook({...report,...section,notes:section.notes||[],sections:[]},XLSX);
  XLSX.utils.book_append_sheet(book,extra.Sheets.Relatorio,section.sheetName||'Conferencia '+(index+1));
 }
 return book;
}
