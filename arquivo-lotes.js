import {documentMark} from './marca-documentos.js';
// Consulta documental. Nunca integrar estas linhas ao store financeiro.
export async function openOriginal(sb,args,ui,live,aged=false){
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
  `<div data-archive-document${aged?' class="paper-2025 paper-document"':''}><div class="actions"><a class="btn primary" target="_blank" rel="noopener noreferrer" href="${url}">Abrir em tela cheia</a>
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
const warning='FATURA HISTÓRICA — 2025';
const note='Este documento destina-se exclusivamente à consulta e conferência dos valores apurados na época. Não constitui comprovante de pagamento, reconhecimento de dívida ou instrumento de cobrança.';
const notice=()=>`<p class="archive-notice"><strong>${warning}</strong>${note}</p>`;
export function archiveOptions({h,labelMonth}){
 return `<optgroup label="Arquivo de 2025 · apenas consulta"><option value="arquivo:2025">Arquivo de 2025 · todos os meses</option>${Array.from({length:12},(_,i)=>ym(12-i)).map(m=>`<option value="arquivo:${m}">${h(labelMonth(m))} · apenas consulta</option>`).join('')}</optgroup>`;
}
export function lotOptions(groups,h){
 return [...new Set(groups.map(groupKey).filter(Boolean))].sort(sortLots).map(key=>`<option value="${h(key)}">${h(groupLabel(key.split('/')))}</option>`).join('');
}
export function archivePanel(shared=true){
 return `<div class="no-print" style="margin-top:14px;min-width:0" data-archive>
 <div class="independent-invoices" style="grid-template-columns:minmax(0,1fr)" data-records aria-live="polite"></div>
 ${shared?`<details style="padding-top:16px"><summary style="cursor:pointer">Comprovantes individuais de 2025</summary>
 <p class="mini">Documentos integrais disponíveis aos condôminos. Um pagamento pode incluir mais de um mês.</p>
 <div class="actions" data-shared></div></details>
 <details hidden style="padding-top:16px"><summary style="cursor:pointer">Extratos de 2025 · Administração</summary>
 <div class="actions" data-statements></div></details>`:''}</div>`;
}
function amountFor(r){
 // Maio tem na própria soma uma coluna de outro mês. A coleta preserva o total de origem.
 if(r.month!==5)return r.amount;
 if(!Number.isInteger(r.period_amount))throw Error('Competência não conferida.');
 return r.period_amount;
}
export function archiveList(rows,ui){
 const {h,brl,competenceHtml,table}=ui;
 if(!rows.length)return '<p>Sem faturas de 2025 para esta consulta.</p>';
 const content=rows.map((r,i)=>{
  const group=h(groupLabel(r.lots)),amount=h(brl(amountFor(r)/100)),month=competenceHtml(ym(r.month),null,{h});
  const button=`<button type="button" class="btn ${table?'sm light':'outline'}" data-archive-bill="${i}">Abrir fatura</button>`;
  if(table)return `<tr><td>${group}</td><td>${amount}</td><td>${button}</td></tr>`;
  return `<article class="history-invoice paper-2025"><div><strong>${amount}</strong>${month}<small>${group} · Histórico</small></div>${button}</article>`;
 }).join('');
 return notice()+(table?`<div class="table-wrap paper-2025"><table><thead><tr><th>Lote(s)</th><th>Valor do mês</th><th>Fatura</th></tr></thead><tbody>${content}</tbody></table></div>`:content);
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
function itemLabels(m){
 return m<=7?['Energia (kWh)','Energia (R$)','Água (litros)','Água (R$)','Iluminação pública','Água do caseiro','Energia do caseiro',m===5?null:'Férias e 13º','Outros']:
 ['Energia','Água',m>=10?'Iluminação pública, luz e água do caseiro':'Iluminação pública',m===8?'13º salário':'13º salário e férias','Outros','Taxa de condomínio'];
}
async function historicalCells(month,strip){
 // Nunca inserir a linha completa no documento, nem mesmo atrás de uma máscara.
 const x=edges[month-1],img=new Image();
 img.src='data:image/webp;base64,'+strip;
 await img.decode();
 if(!x||img.naturalWidth<x.at(-1)||img.naturalHeight<1||img.naturalHeight>80)throw Error('Linha inválida');
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
 canvas.height=Math.max(1,img.naturalHeight-2);
 return itemLabels(month).flatMap((label,i)=>{
  if(!label)return [];
  const w=x[i+1]-x[i]-1,h=canvas.height;
  canvas.width=w;
  ctx.drawImage(img,x[i]+1,img.naturalHeight>2?1:0,w,h,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h),rgba=pixels.data;
  let grayHex='';
  for(let j=0;j<rgba.length;j+=4){
   const gray=Math.round((299*rgba[j]+587*rgba[j+1]+114*rgba[j+2])/1000);
   rgba[j]=rgba[j+1]=rgba[j+2]=gray;
   grayHex+=gray.toString(16).padStart(2,'0');
  }
  ctx.putImageData(pixels,0,0);
  return {label,w,h,grayHex,src:canvas.toDataURL('image/png')};
 });
}
export function archiveSummary(r,{brl,fmtDate,labelMonth},cells=[]){
 return {title:`${warning} · ${groupLabel(r.lots)}`,period:labelMonth(ym(r.month)),portrait:true,grayscale:true,paper2025:true,
 notes:[note,`Planilha de ${fmtDate(r.source_day)} · anexo ${r.source_no}`],
 headers:['Descrição','Valor na planilha'],rows:cells.map(c=>[c.label,'']),
 grayCells:cells.map(({w,h,grayHex})=>({w,h,grayHex})),
 totalRow:['Valor do mês',brl(amountFor(r)/100)]};
}
export function archiveRow(r,ui,cells=[]){
 const {h,competenceHtml,brl}=ui,summary=archiveSummary(r,ui,cells);
 const items=cells.map(c=>`<tr><td><b>${h(c.label)}</b></td><td class="amount"><img alt="${h(c.label)} na planilha" style="width:${c.w*1.25}px;height:auto;vertical-align:middle" src="${h(c.src)}"></td></tr>`).join('');
 return `<div data-archive-detail><div class="bill paper-2025"><div class="bill-head"><div>${documentMark}<small>ASSOCIAÇÃO DOS CONDÔMINOS · SERRA DA MESA</small><p class="bill-community-address">${h(ui.address)}</p></div><div>${competenceHtml(ym(r.month),null,{h})}</div></div>
 <div class="bill-body">${notice()}<div class="bill-grid"><div><small>Identificação</small><h3>${h(groupLabel(r.lots))}</h3></div><div><small>Origem</small><p>${h(summary.notes[1])}</p></div></div>
 ${items?`<div class="table-wrap"><table><thead><tr><th>Descrição</th><th class="right">Valor na planilha</th></tr></thead><tbody>${items}</tbody></table></div>`:''}
 <div class="bill-total"><div><small>Valor do mês</small>${competenceHtml(ym(r.month),null,{h})}</div><strong class="big">${h(brl(amountFor(r)/100))}</strong></div>
 </div></div><div class="actions"><span data-summary-pdf></span></div></div>`;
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
 const statements=host.querySelector('[data-statements]');
 if(ui.admin&&statements){
  const section=statements.closest('details');
  section.hidden=false;
  section.ontoggle=async()=>{
   if(!live()||!section.open||statements.children.length)return;
   statements.textContent='Consultando extratos…';
   try{
    const {data,error}=await sb.from('lot_archive_2025').select('statement_no').not('statement_no','is',null);
    if(!live())return;
    if(error||!Array.isArray(data))throw Error();
    const ids=[...new Set(data.map(v=>v.statement_no).filter(Number.isInteger))].sort((a,b)=>a-b);
    statements.innerHTML=ids.map(id=>`<button class="btn outline" type="button" data-original="${id}">Extrato integral · anexo ${id}</button>`).join('')||'Sem extratos disponíveis.';
   }catch{if(live())statements.textContent='Feche e abra esta seção para tentar novamente.';}
  };
 }
 let rows=[],seq=0;
 async function load(){
  if(!live())return;
  if(!lots.length){box.textContent='Nenhum lote disponível.';return;}
  box.textContent='Consultando faturas de 2025…';
  try{
   let q=sb.from('lot_archive_2025').select('month,lots,amount,period_amount,source_no,source_day');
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
   const {data,error}=await sb.from('lot_archive_2025').select('strip,lots').eq('month',r.month).contains('lots',r.lots).single();
   if(!live()||seq!==request)return;
   if(error||!data?.strip||groupKey(data.lots)!==groupKey(r.lots))throw Error();
   const cells=await historicalCells(r.month,data.strip);
   if(!live()||seq!==request)return;
   ui.showModal('Fatura histórica',archiveRow(r,ui,cells),true);
   const details=document.querySelector('[data-archive-detail]');
   details.closest('.modal')?.classList.add('archive-dialog');
   details.querySelector('[data-summary-pdf]').replaceWith(ui.pdf(archiveSummary(r,ui,cells),`Pontal Fatura Historica ${ym(r.month)} ${r.lots.join('-')}`));
  }catch{if(live()&&seq===request)ui.message('Não foi possível abrir a fatura. Tente novamente.');}
  finally{b.disabled=false;}
 };
 await load();
}
