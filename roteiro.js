import {councilApprovalCount,councilApprovalDocument,councilCanClose,councilStampsHtml,currentCouncilReview} from './carimbos-conselho.js';
const labels={energy_prev:'Energia anterior',energy_curr:'Energia atual',water_prev:'Água anterior',water_curr:'Água atual'};
const valid=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
export function readingCorrections(calc){
 return calc.missing.flatMap(({owner,lots,row})=>Object.entries(labels).filter(([field])=>!valid(row[field])).map(([field,label])=>({field,owner:owner.id,label:label+' · '+(lots.length?'lote '+lots.map(l=>l.number).join(' e '):owner.name)})));
}
export function reviewQueue(reviews,audits){
 const months=new Map();
 for(const r of [...reviews].sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id))){
  const rows=months.get(r.period_id)||[];rows.push(r);months.set(r.period_id,rows);
 }
 return [...months].map(([month,versions])=>{
  const r=versions[0],audit=r.can_audit?audits.get(r.id):undefined;
  const returned=r.decisions.some(d=>d.decision==='return');
  const approved=councilCanClose(r)||r.closed===true;
  const differs=(audit?.issues||0)>0||(audit?.exceptions||0)>0;
  return {month,versions,audit,priority:differs?0:approved?3:returned?1:2,status:approved?'Aprovada':returned?'Devolvida para ajuste':r.current?'Aguardando decisão':'Versão anterior ou desatualizada'};
 }).sort((a,b)=>a.priority-b.priority||b.month.localeCompare(a.month));
}
export function reviewBoard(rows,opts){
 const {h,fmtDate}=opts;
 const cmd=(a,label,id='')=>`<button class="btn outline" data-action="${a}" data-id="${h(id)}">${label}</button>`;
 const actions=r=>cmd('govreview','Consultar planilha',r.id)+(r.can_audit?cmd('govaudit','Conferir cálculos',r.id):'');
 return `<section class="card" id="council-board"><h2>Painel do Conselho Fiscal</h2>
 ${rows.some(group=>group.versions[0].can_audit)?cmd('council-scan','Verificar divergências') :''}
 ${opts.admin&&opts.available?cmd('govreviewsubmit','Enviar mês selecionado ao Conselho'):''}
 ${opts.demo&&opts.admin?cmd('govauditdemo','Testar conferência com dados fictícios'):''}
 ${rows.map(({month,versions,status,audit})=>{
  const r=versions[0],count=councilApprovalCount(r);
  return `<article class="community-item"><h3>${h(month.split('-').reverse().join('/'))} · ${status}</h3>
   <p>Versão ${versions.length} · ${count} de 3 conselheiros aprovaram</p>
   ${audit?`<p>${audit.issues} divergência(s) ou dado(s) a conferir · ${audit.exceptions} diferença(s) em relação à regra geral</p>`:''}
   ${r.decisions.map(d=>`<p>${h(d.name)} · ${d.decision==='approve'?'Aprovou':'Devolveu para ajuste'}${d.note?' · '+h(d.note):''}</p>`).join('')}
   <div class="actions">${actions(r)}${r.can_review?cmd('govreviewdecision','Registrar decisão',r.id):''}</div>
   ${versions.length>1?`<details><summary>Versões anteriores</summary>${versions.slice(1).map((old,i)=>`<p>Versão ${versions.length-i-1} · ${h(fmtDate(old.created_at))}</p>${old.decisions.map(d=>'<p>'+h(d.name)+' · '+h(d.note||d.decision)+'</p>').join('')}${actions(old)}`).join('')}</details>`:''}</article>`;
 }).join('')||'<p>Nenhuma planilha disponível para esta conta.</p>'}</section>`;
}

export function closingGuide(p,calc,{h,brl,expenses,reviews,approved,demo,step,fmtDate}){
 const closed=p.status==='closed',eligible=calc.result.filter(r=>calc.manual||r.lots.length||r.total>0);
 const pending=eligible.filter(r=>!approved(r)),missing=readingCorrections(calc);
 const action=(a,label,id='',field='')=>`<button type="button" class="btn outline" data-action="${a}" data-id="${h(id)}" data-col="${h(field)}">${h(label)}</button>`;
 const pay=expenses.filter(e=>!e.receipt_name),total=eligible.reduce((s,r)=>s+r.total,0);
 const latest=currentCouncilReview(p,reviews);
 const canIssue=demo||councilCanClose(latest);
 const corrections=calc.errors.filter(error=>!(missing.length&&error.startsWith('Complete todas as leituras dos responsáveis'))).map(error=>{
  const flag=p.review_flags?.find(f=>!f.resolved&&f.detail===error);
  if(flag)return action('guide-field',error,'','review_'+flag.id);
  if(/iluminação manual antiga|provisão manual antiga/.test(error))return action('guide-field',error,'','replace_legacy');
  const row=eligible.find(r=>error.startsWith(r.owner.name+':'));
  if(row&&error.includes('saldo de abertura'))return action('reviewinvoice',error,row.owner.id);
  if(row&&error.includes('taxa da unidade'))return action('feerule',error,row.owner.id);
  const meter=error.includes('energia')?'energy':'water',data=row?.row||{};
  let field=error.match(/^Valor inválido: (\w+)/)?.[1];
  if(row&&error.includes('leitura'))field=meter+(Number(data[meter+'_prev'])<0?'_prev':'_curr');
  else if(!field)field=error.startsWith('Confirme a unidade')?'water_unit_confirmed':/conversão|hidrômetros/.test(error)?'water_divisor':/energia da casa|caseiro/.test(error)?(error.includes('água')?'caretaker_water_curr':'caretaker_energy_curr'):/bomba está/.test(error)?'pump_inside_general':/bomba/.test(error)?'pump_curr':/tarifa/.test(error)?'general_invoice':'general_curr';
  if(/rateio|cota|participante|responsável elegível|vigência|sobreposi/.test(error))return action('guide-settings',error);
  return action('guide-field',error,row?.owner.id||'',field);
 });
 const stages=[
  ['Coletar leituras',closed?'Competência fechada':missing.length+' campo(s) em aberto',action('rondacenter','Abrir ronda de leituras')+action('guide-field','Abrir grade de leituras','','general_curr')],
  ['Corrigir pendências',closed?'Competência fechada':(missing.length+corrections.length)+' item(ns)',closed?'':missing.map(x=>action('guide-field',x.label,x.owner,x.field)).join('')+corrections.join('')||'Nenhuma pendência de cálculo.'],
  ['Conferir despesas e rateios',expenses.length+' despesa(s) vigente(s)',(closed?'':action('newexpense','Lançar despesa')+action('guide-settings','Conferir regras de rateio'))+expenses.map(e=>`<div>${h(e.title)} · ${brl(e.amount)} ${e.receipt_name?action('receipt-guide','Ver comprovante',e.id):closed?'Sem comprovante':action('guide-receipt','Anexar comprovante',e.id)}</div>`).join('')],
  ['Revisar faturas',closed?'Emitidas':(eligible.length-pending.length)+' de '+eligible.length+' conferidas',closed?action('nav','Consultar faturas emitidas','envios'):pending.map(r=>action('reviewinvoice',r.owner.name,r.owner.id)).join('')||'Faturas conferidas nesta sessão.'],
  ['Conselho Fiscal',latest?councilApprovalCount(latest)+' de 3 conselheiros aprovaram':'Sem planilha enviada',
    councilStampsHtml(councilApprovalDocument(latest),h)+(latest?action('govreview','Consultar planilha e baixar PDF',latest.id):'')+
    (closed?'':action('govreviewsubmit','Enviar versão ao Conselho'))+action('guide-council','Abrir painel do Conselho')],
  ['Emitir faturas',closed?'Emitidas':eligible.length+' faturas · '+brl(total),`<p>Vencimento ${h(fmtDate(p.due_date))}</p>`+(closed?'':canIssue?action('closemonth','Revisar e emitir faturas'):'<p>Aguardando duas aprovações da planilha atual.</p>')],
  ['Enviar faturas',closed?'Disponíveis para envio':'Após a emissão',closed?action('nav','Revisar PDFs e envios','envios'):'As opções de envio ficam disponíveis depois da emissão.']
 ];
 const initial=step|| (closed?7:missing.length||corrections.length?2:pay.length?3:pending.length?4:canIssue?6:5);
 return `<section class="card closing-guide"><h2>Fechamento em sete etapas</h2>${stages.map(([name,state,body],i)=>`<details data-guide-step="${i+1}" ${initial===i+1?'open':''}><summary>${i+1}. ${name}<small>${h(state)}</small></summary><div class="actions">${body}</div></details>`).join('')}</section>`;
}
