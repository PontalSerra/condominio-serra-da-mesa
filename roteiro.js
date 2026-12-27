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
  // A lista do servidor já exclui da decisão quem votou nesta versão.
  // A terceira manifestação continua disponível, sem ser uma pendência.
  const canDecide=r.can_review===true&&r.current===true&&!r.closed;
  const rank=canDecide?(approved?1:0):2;
  const status=r.closed?'Mês fechado':!r.current?'Versão desatualizada':approved?'Aprovada pelo Conselho':
   returned?'Ajuste solicitado':'Em análise';
  return {month,versions,audit,canDecide,rank,priority:differs?0:approved?3:returned?1:2,status};
 }).sort((a,b)=>a.rank-b.rank||a.priority-b.priority||b.month.localeCompare(a.month));
}

export function reviewHome(rows,{h,labelMonth}){
 const group=rows.find(g=>g.canDecide);
 if(!group)return '';
 const r=group.versions[0],optional=councilCanClose(r);
 return `<section class="card council-home"><h2>Conselho Fiscal</h2>
 <p>${h(labelMonth(group.month))} · Versão ${group.versions.length}</p>
 <p>${optional?'A planilha já tem duas aprovações. Sua decisão é opcional.':'Esta planilha aguarda sua decisão.'}</p>
 <div class="council-actions"><button type="button" class="btn primary" data-action="nav" data-id="gestao">${optional?'Ver decisões':'Revisar e decidir'}</button>
 <button type="button" class="btn outline" data-action="govreview" data-id="${h(r.id)}">Consultar planilha</button></div></section>`;
}

const councilCmd=(h,a,label,id='',primary=false)=>`<button type="button" class="btn ${primary?'primary':'outline'}" data-action="${a}" data-id="${h(id)}">${label}</button>`;
function reviewActions({versions,audit,canDecide},h){
 const r=versions[0],pending=canDecide&&!councilCanClose(r);
 const attention=audit&&(audit.issues>0||audit.exceptions>0);
 const next=!pending?'':!r.can_audit?'govreview':!audit||attention?'govaudit':'govreviewdecision';
 const items=[['govreview','Consultar planilha']];
 if(r.can_audit)items.push(['govaudit',attention?'Ver pontos de atenção':'Conferir cálculos']);
 if(canDecide)items.push(['govreviewdecision','Registrar decisão']);
 // O primeiro botão recebe o destaque e também vem primeiro pelo teclado.
 items.sort(([a],[b])=>Number(b===next)-Number(a===next));
 const buttons=items.map(([action,label])=>councilCmd(h,action,label,r.id,action===next)).join('');
 const result=!audit?'':attention?
  `<p class="note alert">Pontos a conferir na planilha e nos dados · ${audit.issues}<br>Diferenças em relação à regra geral · ${audit.exceptions}</p>`:
  '<p>A conferência automática não encontrou pendências.</p>';
 return `${result}<div class="council-actions">${buttons}</div>`;
}

// A atualização individual conserva o histórico aberto e a posição da página.
export function refreshCouncilActions(board,rows,id,h){
 const group=rows.find(g=>g.versions[0].id===id);
 const panel=[...board.querySelectorAll('[data-current-review]')].find(el=>el.dataset.currentReview===id);
 if(!group||!panel)return;
 panel.innerHTML=reviewActions(group,h);
 panel.querySelector('[data-action="govaudit"]')?.focus({preventScroll:true});
}

export function reviewBoard(rows,opts){
 const {h,fmtDate}=opts;
 const cmd=(a,label,id)=>councilCmd(h,a,label,id);
 const note=value=>{
  if(!value)return '';
  const text='<p class="community-text">'+h(value)+'</p>';
  return value.length>120?'<details><summary>Ler observação completa</summary>'+text+'</details>':text;
 };
 const decisions=r=>r.decisions.length?`<ul class="council-decisions">${r.decisions.map(d=>`<li><strong>${h(d.name)}</strong> · ${d.decision==='approve'?'Aprovou':'Devolveu para ajuste'}${d.date?' em '+h(fmtDate(d.date)):''}${note(d.note)}</li>`).join('')}</ul>`:'<p>Nenhuma decisão registrada nesta versão.</p>';
 const tools=`${rows.some(group=>group.versions[0].can_audit)?cmd('council-scan','Verificar divergências'):''}
 ${opts.admin&&opts.available?cmd('govreviewsubmit','Enviar mês selecionado ao Conselho'):''}
 ${opts.demo&&opts.admin?cmd('govauditdemo','Testar conferência com dados fictícios'):''}`.trim();
 const first=rows[0]?.canDecide;
 return `<section class="card" id="council-board"><h2>Painel do Conselho Fiscal</h2>
 ${!first&&tools?'<div class="council-actions">'+tools+'</div>':''}
 ${rows.map((group,index)=>{
  const {month,versions,status,canDecide}=group;
  const r=versions[0],count=councilApprovalCount(r);
  const needed=canDecide&&!councilCanClose(r);
  const prompt=needed?'Aguarda sua decisão':canDecide?'Sua decisão é opcional':status;
  const progress=r.closed?'Faturas emitidas.':!r.current?'Somente consulta.':councilCanClose(r)?'Fechamento liberado para a administração.':'O fechamento exige duas aprovações.';
  return `<article class="community-item${needed?' council-pending':''}">
   <h3>${h(month.split('-').reverse().join('/'))} · Versão ${versions.length}</h3>
   <p><strong>${prompt}</strong> · ${count===1?'1 aprovação':count+' aprovações'}</p>
   <p>${progress}</p>
   ${decisions(r)}
   <div data-current-review="${h(r.id)}">${reviewActions(group,h)}</div>
   ${versions.length>1?`<details><summary>Versões anteriores</summary>${versions.slice(1).map((old,i)=>`<p>Versão ${versions.length-i-1} · ${h(fmtDate(old.created_at))}</p>${decisions(old)}${reviewActions({versions:[old]},h)}`).join('')}</details>`:''}</article>
   ${!index&&first&&tools?'<div class="council-actions">'+tools+'</div>':''}`;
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
