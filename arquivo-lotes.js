// Consulta documental. Nunca integrar estas linhas ao store financeiro.
export async function openOriginal(sb,args,ui,live){
 const {data,error}=await sb.rpc('pontal_archive_original',args);
 if(!live())return true;
 if(error||!data)throw Error('Não foi possível abrir o documento original.');
 if(data.excerpt)return false;
 if(!['application/pdf','image/jpeg'].includes(data.mime)||!data.file)throw Error('Documento inválido.');
 const bytes=Uint8Array.from(atob(data.file),c=>c.charCodeAt(0));
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
 if(hash!==data.sha)throw Error('O arquivo não passou pela verificação. Tente novamente.');
 if(!live())return true;
 const pdf=data.mime==='application/pdf';
 const url=URL.createObjectURL(new Blob([bytes],{type:data.mime}));
 ui.showModal(data.statement?'Extrato bancário · Administração':'Documento original',
  `<div data-archive-document><div class="actions"><a class="btn primary" target="_blank" rel="noopener noreferrer" href="${url}">Abrir em tela cheia</a>
  <a class="btn outline" href="${url}" download="Pontal-${hash.slice(0,10)}.${pdf?'pdf':'jpg'}">Baixar original</a></div>
  <p class="mini">Arquivo integral. Contém dados privados. Evite compartilhar fora do condomínio.</p>
  ${pdf?`<iframe title="Documento em PDF" style="border:0;width:100%;height:60vh" src="${url}"></iframe>`:`<img src="${url}" style="width:100%;height:auto" alt="Documento integral">`}</div>`,true);
 const el=document.querySelector('[data-archive-document]');
 if(!el){URL.revokeObjectURL(url);return true;}
 const obs=new MutationObserver(()=>{if(!el.isConnected){URL.revokeObjectURL(url);obs.disconnect();}});
 obs.observe(document.body,{subtree:true,childList:true});
 return true;
}

const ym=m=>'2025-'+String(m).padStart(2,'0');
const sortLots=(a,b)=>a.localeCompare(b,'pt-BR',{numeric:true});

export function groupKey(lots){return [...new Set(lots.map(String))].sort(sortLots).join('/');}
const groupLabel=lots=>(lots.length>1?'Lotes ':'Lote ')+groupKey(lots);
const warning='Histórico — sem efeito financeiro';
const note='A situação é a registrada na época. Os saldos anteriores podem se repetir na planilha. Esta consulta não gera cobrança.';
export function archiveOptions({h,labelMonth}){
 return `<optgroup label="Histórico de 2025"><option value="2025">Todos os meses de 2025</option>${Array.from({length:12},(_,i)=>ym(12-i)).map(m=>`<option value="${m}">${h(labelMonth(m))}</option>`).join('')}</optgroup>`;
}
export function lotOptions(groups,h){
 return [...new Set(groups.map(groupKey).filter(Boolean))].sort(sortLots).map(key=>`<option value="${h(key)}">${h(groupLabel(key.split('/')))}</option>`).join('');
}
export function archivePanel(shared=true){
 return `<div class="no-print" style="margin-top:14px;min-width:0" data-archive>
 <div class="independent-invoices" style="grid-template-columns:minmax(0,1fr)" data-records aria-live="polite"></div>
 ${shared?`<details style="padding-top:16px"><summary style="cursor:pointer">Comprovantes individuais de 2025</summary>
 <p class="mini">Documentos integrais disponíveis aos condôminos. Um pagamento pode incluir mais de um mês.</p>
 <div class="actions" data-shared></div></details>`:''}</div>`;
}
function badge(r,{h,fmtDate}){
 const color=r.status==='Sem confirmação'?'yellow':isOpen(r)?'red':'green';
 return `<div class="invoice-status"><span class="pill ${color}">${h(r.status)}</span>${r.paid_on?`<small>${r.status==='Paga'?'Quitada em':'Pagamento em'} ${h(fmtDate(r.paid_on))}</small>`:''}</div>`;
}
const isOpen=r=>['Pagamento parcial','Em aberto na planilha'].includes(r.status);
export function archiveList(rows,ui){
 const {h,brl,competenceHtml,table}=ui;
 if(!rows.length)return '<p>Sem faturas de 2025 para esta consulta.</p>';
 const content=rows.map((r,i)=>{
  const group=h(groupLabel(r.lots)),amount=h(brl(r.amount/100)),month=competenceHtml(ym(r.month),null,{h});
  const button=`<button type="button" class="btn ${table?'sm light':'outline'}" data-archive-bill="${i}">Abrir fatura</button>`;
  if(table)return `<tr><td>${group}</td><td>${amount}</td><td>${badge(r,ui)}${button}</td></tr>`;
  return `<article class="history-invoice ${isOpen(r)?'invoice-open':r.status==='Sem confirmação'?'':'invoice-paid'}"><div><strong>${amount}</strong>${month}${badge(r,ui)}<small>${group} · ${warning}</small></div>${button}</article>`;
 }).join('');
 return table?`<p class="mini">${warning}. ${note}</p><div class="table-wrap"><table><thead><tr><th>Lote(s)</th><th>Valor do mês</th><th>Fatura</th></tr></thead><tbody>${content}</tbody></table></div>`:content;
}
// Limites das colunas nos doze modelos originais. Exibir cada célula sem OCR ou recálculo.
const edges=[
 [74,127,192,258,324,375,441,505,562,645],[49,88,137,185,234,272,321,369,410,473],
 [52,95,148,200,253,295,347,399,445,512],[53,95,148,201,254,296,349,401,447,515],
 [53,95,148,201,254,296,349,401,447,515],[53,96,148,201,253,295,348,399,445,512],
 [53,95,148,201,254,296,349,401,447,515],[55,127,193,258,324,398,479],
 [54,125,190,255,324,397,484],[57,133,202,291,364,411,503],
 [57,140,209,298,387,434,526],[57,133,202,291,364,411,503]
];
function items(r,h){
 const m=r.month,x=edges[m-1];
 const labels=m<=7?['Energia (kWh)','Energia (R$)','Água (litros)','Água (R$)','Iluminação pública','Água do caseiro','Energia do caseiro',m===5?'Diferença de abril':'Férias e 13º','Outros']:
 ['Energia','Água',m>=10?'Iluminação pública, luz e água do caseiro':'Iluminação pública',m===8?'13º salário':'13º salário e férias','Outros','Taxa de condomínio'];
 return labels.map((label,i)=>`<tr><td><b>${label}</b></td><td class="amount"><span style="display:inline-block;overflow:hidden;width:${(x[i+1]-x[i]-1)*1.25}px;vertical-align:middle;padding-bottom:${r.month===1?7:6}px"><img alt="${label} na planilha" src="data:image/webp;base64,${h(r.strip)}" style="display:block;width:auto;max-width:none;height:auto;transform-origin:top left;transform:scale(1.25);margin-left:-${(x[i]+1)*1.25}px"></span></td></tr>`).join('');
}
export function archiveSummary(r,{brl,fmtDate,labelMonth}){
 const money=value=>brl(value/100),prior=r.total-r.amount;
 return {title:`Resumo da fatura individual · ${groupLabel(r.lots)}`,period:labelMonth(ym(r.month)),portrait:true,privacy:warning,
 notes:[note,`Planilha de ${fmtDate(r.source_day)} · anexo ${r.source_no}`,r.detail].filter(Boolean),
 headers:['Descrição','Valor ou situação'],rows:[
 ['Valor do mês',money(r.amount)],
 ...(prior?[[prior<0?'Crédito anterior':'Débito anterior',money(Math.abs(prior))]]:[]),
 ['Total na planilha',money(r.total)],['Situação na época',r.status],
 [r.receipt_no&&r.detail?.includes('conjunto')?'Pix conjunto':'Pagamento',r.paid==null?'Sem valor registrado':money(r.paid)],
 ...(r.paid_on||r.paid!=null?[['Data do pagamento',r.paid_on?fmtDate(r.paid_on):'Não informada']]:[])
 ]};
}
export function archiveRow(r,ui){
 const {h,admin,competenceHtml,brl}=ui,summary=archiveSummary(r,ui);
 const original=(id,label)=>`<button type="button" class="btn outline" data-original="${Number(id)}">${label}</button>`;
 return `<div data-archive-detail><div class="bill"><div class="bill-head"><div><small>ASSOCIAÇÃO DOS CONDÔMINOS · SERRA DA MESA</small><h2>PONTAL DA SERRA</h2><p class="bill-community-address">${h(ui.address)}</p><div>Fatura individual</div>${badge(r,ui)}</div><div>${competenceHtml(ym(r.month),null,{h})}</div></div>
 <div class="bill-body"><div class="bill-grid"><div><small>Identificação</small><h3>${h(groupLabel(r.lots))}</h3></div><div><small>Origem</small><p>${h(summary.notes[1])}</p></div></div>
 <p class="note"><b>${warning}</b><br>${note}</p>
 <div class="table-wrap"><table><thead><tr><th>Descrição</th><th class="right">Valor na planilha</th></tr></thead><tbody>${items(r,h)}</tbody></table></div>
 ${summary.rows.filter((_,i)=>i!==0).map(([k,v])=>`<div class="balance-row"><span>${h(k)}</span><strong>${h(v)}</strong></div>`).join('')}
 ${r.detail?`<p class="mini">${h(r.detail)}</p>`:''}
 <div class="bill-total"><div><small>Valor original do mês</small>${competenceHtml(ym(r.month),null,{h})}</div><strong class="big">${h(brl(r.amount/100))}</strong></div>
 </div></div><div class="actions"><span data-summary-pdf></span>${r.receipt_no?original(r.receipt_no,'Abrir comprovante integral'):''}${admin&&r.statement_no?original(r.statement_no,'Abrir extrato integral'):''}</div>
 <details><summary>Linha da planilha original</summary><div tabindex="0" style="overflow:auto;max-width:100%" aria-label="Linha da planilha">
 ${['heading','strip'].map((key,i)=>`<img alt="${i?'Valores do lote':'Colunas da planilha'}" style="width:100%;min-width:1060px;height:auto;display:block" src="data:image/webp;base64,${h(r[key])}">`).join('')}</div></details></div>`;
}
export function recordsFor(data,lots,month){
 const allowed=new Set(lots.map(String)),unique=new Map();
 for(const r of data){
  if(month&&ym(r.month)!==month||!r.lots.some(n=>allowed.has(n)))continue;
  const key=ym(r.month)+':'+groupKey(r.lots);
  if(unique.has(key))throw Error('Duplicidade no histórico');
  unique.set(key,r);
 }
 return [...unique.values()].sort((a,b)=>b.month-a.month||sortLots(groupKey(a.lots),groupKey(b.lots)));
}
async function originalClick(b,sb,ui){
 if(!b?.dataset.original||b.disabled||!ui.valid())return;
 b.disabled=true;
 const live=()=>ui.valid()&&b.isConnected;
 try{if(!await openOriginal(sb,{p_source:Number(b.dataset.original)},ui,live)&&live())ui.message('Documento restrito à administração.');}
 catch{if(live())ui.message('Documento indisponível. Tente novamente.');}
 finally{b.disabled=false;}
}
export async function mountArchive(host,sb,ui){
 if(!host)return;
 const {h,valid,lots,month}=ui;
 const live=()=>host.isConnected&&valid();
 const shared=host.querySelector('[data-shared]'),box=host.querySelector('[data-records]');
 if(shared)shared.closest('details').ontoggle=async()=>{
  if(!live()||!shared.closest('details').open||shared.children.length)return;
  shared.textContent='Consultando comprovantes…';
  try{
   const {data,error}=await sb.rpc('pontal_archive_receipts');
   if(!live())return;
   if(error||!Array.isArray(data))throw Error();
   shared.innerHTML=data.map(r=>`<button class="btn outline" type="button" data-original="${Number(r.receipt_no)}">${h(groupLabel(r.lots))} · ${h(r.months.map(m=>ui.labelMonth(ym(m))).join(' e '))}</button>`).join('')||'Sem comprovantes individuais.';
  }catch{if(live())shared.textContent='Feche e abra esta seção para tentar novamente.';}
 };
 let rows=[],seq=0;
 async function load(){
  if(!live())return;
  if(!lots.length){box.textContent='Nenhum lote disponível.';return;}
  box.textContent='Consultando faturas de 2025…';
  try{
   let q=sb.from('lot_archive_2025').select('month,lots,amount,total,paid,paid_on,status,detail,source_no,source_day,receipt_no,statement_no');
   if(month)q=q.eq('month',Number(month.slice(-2)));
   if(!ui.all)q=q.overlaps('lots',lots);
   const {data,error}=await q.order('month',{ascending:false});
   if(!live())return;
   if(error||!Array.isArray(data))throw Error();
   rows=recordsFor(data,lots,month);
   box.innerHTML=archiveList(rows,ui);
  }catch{if(live())box.innerHTML='<button class="btn outline" type="button" data-retry>Consultar 2025 novamente</button>';}
 }
 host.onclick=async e=>{
  const b=e.target.closest('button');
  if(!b||!live()||b.disabled)return;
  if(b.hasAttribute('data-retry'))return load();
  if(b.dataset.original)return originalClick(b,sb,ui);
  const r=rows[Number(b.dataset.archiveBill)];
  if(!r)return;
  const request=++seq;
  b.disabled=true;
  try{
   const {data,error}=await sb.from('lot_archive_2025').select('heading,strip,lots').eq('month',r.month).contains('lots',r.lots).single();
   if(!live()||seq!==request)return;
   if(error||!data?.strip||!data.heading||groupKey(data.lots)!==groupKey(r.lots))throw Error();
   ui.showModal('Fatura individual',archiveRow({...r,...data},ui),true);
   const details=document.querySelector('[data-archive-detail]');
   details.onclick=e=>originalClick(e.target.closest('[data-original]'),sb,ui);
   details.querySelector('[data-summary-pdf]').replaceWith(ui.pdf(archiveSummary(r,ui),`Pontal Resumo ${ym(r.month)} ${r.lots.join('-')}`));
  }catch{if(live()&&seq===request)ui.message('Não foi possível abrir a fatura. Tente novamente.');}
  finally{b.disabled=false;}
 };
 await load();
}
