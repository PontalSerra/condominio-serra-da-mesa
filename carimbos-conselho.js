const shortName=name=>{
 const parts=name.trim().split(/\s+/);
 const handwritten=part=>part===part.toLocaleUpperCase('pt-BR')||part===part.toLocaleLowerCase('pt-BR')
  ?part.toLocaleLowerCase('pt-BR').replace(/(^|[-'’])(\p{L})/gu,(_,separator,letter)=>separator+letter.toLocaleUpperCase('pt-BR'))
  :part;
 return (parts.length>1?[parts[0],parts.at(-1)]:parts).map(handwritten).join(' ');
};
const calendar=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric'});
const stampTitles=['CONFERIDO E APROVADO','Conferido e Aprovado','CONFERIDO E APROVADO'];

export function councilApprovalCount(review){
 return new Set((review?.decisions||[]).filter(d=>d.decision==='approve'&&[1,2,3].includes(d.seat)).map(d=>d.seat)).size;
}
export function currentCouncilReview(period,reviews){
 const candidates=reviews.filter(r=>r.period_id===period.id);
 if(period.status==='closed')return candidates.find(r=>r.closed);
 return [...candidates].sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id))[0];
}
export function councilCanClose(review){
 return review?.current===true&&councilApprovalCount(review)>=2;
}
export function councilApprovalDocument(review){
 if(!review)return null;
 const decisions=(review.decisions||[]).filter(d=>d.decision==='approve'&&[1,2,3].includes(d.seat)&&d.code&&d.name&&Number.isFinite(Date.parse(d.date)));
 const stamps=[...new Map(decisions.map(d=>[d.seat,d])).values()].sort((a,b)=>a.seat-b.seat).map(d=>({
  seat:d.seat,title:stampTitles[d.seat-1],name:d.name,signature:shortName(d.name),date:calendar.format(new Date(d.date)),code:d.code
 }));
 const ready=councilCanClose(review)||review.closed===true;
 const status=review.closed?'Fechamento aprovado · Faturas emitidas':ready?'Quórum atingido · Fechamento liberado':
  !review.current?'Conferências desta versão da planilha':'Aguardando duas aprovações para liberar o fechamento';
 return {stamps,status:councilApprovalCount(review)+' de 3 conselheiros aprovaram · '+status};
}
export function councilStampsHtml(document,h){
 if(!document)return '';
 return `<section class="council-review-document"><h3>Conferências do Conselho Fiscal</h3><p>${h(document.status)}</p>
  ${document.stamps.length?`<div class="council-stamps">${document.stamps.map(s=>`<article class="council-stamp council-stamp-${s.seat}">
   <strong class="council-stamp-title">${h(s.title)}</strong>
   <span class="council-stamp-hand council-stamp-signature">${h(s.signature)}</span>
   <span>${h(s.name)}</span><span>Conselheiro Fiscal</span>
   <span>Conferido em <span class="council-stamp-hand">${h(s.date)}</span></span>
   <b>ID da conferência: ${h(s.code)}</b>
  </article>`).join('')}</div>`:''}</section>`;
}
