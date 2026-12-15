// Acrescentado em memória ao módulo local pelo teste. Nenhuma conexão com o banco.
window.setupAudit=()=>{
 if(!DEMO)throw Error('Este teste exige a demonstração local');
 currentOwnerId=store.owners[0].id;
 store.owners[0].name='Pessoa de Teste com Nome Extenso e Família';
 store.solar_participants=store.owners.map((o,i)=>({id:'solar'+i,owner_id:o.id,quota:1274.19,lot_ids:store.lots.filter(l=>l.owner_id===o.id).map(l=>l.id)}));
 store.solar_transactions=store.solar_participants.map((s,i)=>({id:'tr'+i,participant_id:s.id,amount:[1274.19,406.83,1309,100,109][i]||100,kind:'payment',paid_at:'2026-10-19',reference:'Transferência de exemplo'}));
 const all=[];
 for(const profile of ['admin','owner']){
  role=profile;
  for(const [id] of [...navItems(),['mais']])all.push([role,id]);
 }
 for(const [id] of financialSections)all.push(['admin','financeiro',id]);
 for(const id of ['owners','lots','caretaker'])all.push(['admin','cadastros',id]);
 for(const kind of Object.keys(REPORTS))all.push(['admin','relatorios','report-'+kind]);
 for(const form of ['showOwnerForm','showLotForm','showPaymentForm','showPayoutForm','showExpenseForm','showNoticeForm','showSolarStatement','showSolarTransaction','showSolarParticipant','showSolarAddendum'])all.push(['admin','solar',form]);
 for(const form of ['showSimulation','showNewMonth','showManualBilling','showMembers','showLotAccess','showFinancialLink','showFeeRule','showAllocationRule','showOpeningBreakdown','showNoteForm','showAccessInviteForm','showCommunityForm','showSolarCorrection','showUsage','showHistory','showMonthly','showBill'])all.push(['admin','dashboard',form]);
 for(const form of ['showMonthly','showBill','showSolarStatement'])all.push(['owner','inicio',form]);
 return all
};
window.visit=([profile,id,page])=>{
 hideModal();role=profile;active=id;currentOwnerId=store.owners[0].id;
 financeSection=id==='financeiro'&&page||'summary';registrySection=id==='cadastros'&&page||'owners';
 render();
 if(page?.startsWith('report-')){let field=document.querySelector('#report-owner');if(field)field.value=currentOwnerId;showAdminReport(page.slice(7))}
 if(page?.startsWith('show'))({
  showSimulation,showNewMonth,showManualBilling,showNoteForm,showCommunityForm,
  showMembers:()=>showMembers(currentOwnerId),showLotAccess:()=>showLotAccess(store.lots[0].id),
  showFinancialLink:()=>showFinancialLink(store.lots[0].id),showFeeRule:()=>showFeeRule(currentOwnerId),
  showAllocationRule:()=>showAllocationRule(currentOwnerId),showOpeningBreakdown:()=>showOpeningBreakdown(currentOwnerId),
  showAccessInviteForm:()=>showAccessInviteForm(currentOwnerId),showSolarCorrection:()=>showSolarCorrection('tr0'),
  showHistory:()=>showModal('Histórico',usageHistoryHtml([{recorded_at:'2026-01-01',event:'login'}],'x','Teste',0,h)),
  showUsage:()=>showModal('Uso',usageReportHtml({accounts:[{name:'Pessoa de teste',visits:100,logins:100,logouts:10,last_activity:'2026-01-01'}]},h),true),
  showMonthly:()=>showMonthlyReport(periodId),showBill:()=>showModal('Fatura',invoiceHtml({...draftInvoice(periodId,currentOwnerId),id:'teste',period_id:periodId,owner_id:currentOwnerId,due_date:'2026-12-21'})),
  showOwnerForm,showLotForm,showPaymentForm,showPayoutForm,showExpenseForm,showNoticeForm,showSolarParticipant,showSolarAddendum,showSolarStatement:()=>showSolarStatement('solar0'),showSolarTransaction:()=>showSolarTransaction('solar0')})[page]();
 for(const el of document.querySelectorAll('details:not([open])'))el.open=true;
}

window.inspectLayout=()=>{
 const issues=new Set();
 const root=document.querySelector('#modal-root .modal')||document.querySelector('#app');
 const identify=e=>e.tagName+'.'+e.className.toString().slice(0,32)+' '+e.textContent.trim().slice(0,20);
 const controls='button,input,select';
 const text='td,th,.metric .num,dd,.pill,button,.balance-row';
 const layout='table,.table-wrap,.actions,.modal,.card,.field,.sect,.main,.stats,.form-grid,.registry-row';
 for(const e of root.querySelectorAll([controls,text,layout].join(','))){
  const box=e.getBoundingClientRect();
  if(box.width<3||e.closest('thead')?.offsetWidth===1)continue;
  if(e.matches('table')&&box.width>e.parentElement.getBoundingClientRect().width+2)
   issues.add('Tabela larga '+identify(e));
  if(e.clientWidth&&e.scrollWidth>e.clientWidth+2&&!e.matches('input,select,.table-wrap,table'))
   issues.add('Conteúdo cortado '+identify(e));
  if(e.matches(controls)&&!e.closest('table')&&(box.right>innerWidth+1||box.x<-1))
   issues.add('Controle fora da tela '+identify(e));
  if(!e.matches(text))continue;
  const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
   for(const match of node.data.matchAll(/-?R\$\s*[\d.,]+|[\d]+(?:[.,][\d]+)+|[\p{L}]{4,}/gu)){
    const range=document.createRange();
    range.setStart(node,match.index);
    range.setEnd(node,match.index+match[0].length);
    const lines=[...range.getClientRects()].filter(rect=>rect.width>1);
    if(lines.length>1&&Math.abs(lines[0].y-lines.at(-1).y)>3)
     issues.add('Quebra no meio de '+match[0]+' em '+e.tagName);
   }
  }
 }
 if(document.documentElement.scrollWidth>innerWidth+1)issues.add('Página com rolagem horizontal');
 return [...issues];
};
