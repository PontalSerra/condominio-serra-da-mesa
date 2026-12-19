import {documentMark} from './marca-documentos.js';
// Consulta sob demanda. Nenhum arquivo ou relatório é salvo no cache da interface.
import {archiveDate} from './papel-2025.js';
import {openOriginal} from './arquivo-lotes.js';
const kinds=['Nota fiscal','Comprovante','Recibo','Contrato','Outro documento'];
const types={'image/jpeg':'jpg','image/webp':'webp','image/png':'png','application/pdf':'pdf'};
const normalize=s=>String(s).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
export function filterPaid(rows,month='',search=''){
 const terms=normalize(search).trim().split(/\s+/);
 const items=rows.filter(r=>{
  if(!r.paid_on.startsWith(month))return false;
  const label=normalize([r.description,r.category,r.proof?'comprovante':'',...r.files.map(f=>f.kind)].join(' '));
  return terms.every(term=>label.includes(term));
 });
 return {items,total:items.reduce((sum,r)=>sum+Math.round(Number(r.amount)*100),0)};
}
export const archiveLabel=d=>d.path?.startsWith('acervo/')?
 (d.kind==='Comprovante'?'comprovante':'fatura original'):d.kind.toLowerCase();
export function archivedMarkup(row,data,ui){
 if(!data?.clip||!/^[A-Za-z0-9+/]+=*$/.test(data.clip))throw Error('Atualize a lista e tente abrir novamente.');
 const src='data:image/webp;base64,'+data.clip;
 return `<p class="mini">Trecho do extrato. A íntegra fica disponível à administração.</p><p>${ui.h(row.description)} · ${ui.brl(Number(row.amount))}</p>
 <img style="display:block;width:100%;height:auto;margin:16px auto" alt="Trecho do documento original" src="${src}">
 <p>${ui.h(data.note)}</p><a class="btn outline" href="${src}" download="Pontal-${ui.h(row.paid_on)}.webp">Salvar trecho</a>`;
}
export function paidCard(r,index,{h,brl,fmtDate,admin}){
 const docs=[...(r.proof?[{kind:'Comprovante',path:r.proof}]:[]),...r.files];
 return `<article class="card${archiveDate(r.paid_on)?' paper-2025 paper-expense':''}" style="overflow-wrap:anywhere;margin:12px 0">
 <div class="sect"><span class="pill green">Pago em ${h(fmtDate(r.paid_on))}</span><strong style="font-size:1.18em">${brl(Number(r.amount))}</strong></div>
 <h3 style="margin:10px 0 4px">${documentMark}${h(r.description)}</h3>
 <p class="mini">${h(r.category)}</p>
 ${docs.map((d,n)=>`<div class="actions" style="margin-top:8px">
 <button class="btn outline" type="button" data-doc="${index}" data-file="${n}">Abrir ${h(archiveLabel(d))}${docs.filter(v=>v.kind===d.kind).length>1?' '+(docs.slice(0,n+1).filter(v=>v.kind===d.kind).length):''}</button>
 ${admin&&d.id?'<button class="btn light sm" type="button" data-withdraw="'+h(d.id)+'">Retirar da lista</button>':''}</div>`).join('')||'<p class="muted">Sem documento disponível.</p>'}
 ${admin?`<details style="margin-top:14px"><summary>Adicionar nota ou comprovante</summary>
 <form data-extra="${index}"><label class="field">Tipo de documento<select name="kind">${kinds.map(k=>'<option>'+k+'</option>').join('')}</select></label>
 <label class="field">PDF ou imagem de até 5 MB<input name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required></label>
 <p>Todos os moradores poderão consultar o arquivo. Oculte dados pessoais e bancários desnecessários antes de anexar.</p>
 <button class="btn primary" type="submit">Publicar documento</button></form></details>`:''}</article>`;
}
export async function mountPaid(host,sb,ui){
 if(!host)return;
 const {h,brl,labelMonth,admin,showModal,message,valid}=ui;
 const live=()=>host.isConnected&&valid();
 let rows=[],items=[],month='',search='',busy=false;
 async function load(){
  host.innerHTML='<p role="status">Consultando pagamentos…</p>';
  try{
   const {data,error}=await sb.rpc('pontal_outgoing_history');
   if(!live())return;
   if(error||!Array.isArray(data))throw Error();
   rows=data;
   const months=[...new Set(rows.map(r=>r.paid_on.slice(0,7)))].sort().reverse();
   if(!months.includes(month))month='';
   host.innerHTML=`<section class="card"><div class="sect"><h2>Despesas pagas</h2><button type="button" class="btn light" data-reload>Atualizar</button></div>
    <p>Pagamentos do condomínio por data, do mais recente ao mais antigo. Cada parcela aparece no dia em que foi paga.</p>
    <div class="form-grid two"><label class="field">Mês do pagamento<select data-month><option value="">Todos os meses</option>${months.map(m=>'<option value="'+h(m)+'">'+h(labelMonth(m))+'</option>').join('')}</select></label>
    <label class="field">Buscar<input type="search" data-search placeholder="Energia, nota fiscal…"></label></div>
    <p role="status" data-totals></p></section><div data-items></div>`;
   const select=host.querySelector('[data-month]'),input=host.querySelector('[data-search]');
   select.value=month;input.value=search;
   select.onchange=()=>{month=select.value;draw();};
   input.oninput=()=>{search=input.value;draw();};
   draw();
  }catch{if(live())host.innerHTML='<p>Não foi possível consultar o Caixa.</p><button class="btn outline" data-reload>Tentar novamente</button>';}
 }
 function draw(){
  const result=filterPaid(rows,month,search);items=result.items;
  host.querySelector('[data-totals]').innerHTML=items.length+' pagamento'+(items.length===1?'':'s')+' · Total pago <strong>'+brl(result.total/100)+'</strong>';
  host.querySelector('[data-items]').innerHTML=items.map((r,i)=>paidCard(r,i,ui)).join('')||'<p class="card">Nenhum pagamento encontrado.</p>';
 }
 async function run(button,fn){
  if(busy)return;
  busy=true;button.disabled=true;
  try{await fn();}catch(e){if(live())message(e.message||'Tente novamente.');}
  finally{busy=false;button.disabled=false;}
 }
 host.onclick=e=>{
  const b=e.target.closest('button');if(!b||(b.type==='submit'&&b.form)||!live())return;
  if(b.hasAttribute('data-reload'))return run(b,load);
  if(admin&&b.dataset.withdraw)return run(b,async()=>{
   if(!confirm('Retirar este documento da consulta de despesas? O pagamento será mantido.'))return;
   const {error}=await sb.rpc('pontal_outgoing_withdraw',{p_file:b.dataset.withdraw});
   if(error)throw Error('Não foi possível retirar o documento.');
   if(live())await load();
  });
  if(b.dataset.doc===undefined)return;
  const r=items[Number(b.dataset.doc)];
  const d=[...(r.proof?[{kind:'Comprovante',path:r.proof}]:[]),...r.files][Number(b.dataset.file)];
  return run(b,async()=>{
   if(d.community)return ui.openCommunity(d.community);
   const documentView=html=>archiveDate(r.paid_on)?`<div class="paper-2025 paper-document">${html}</div>`:html;
   if(d.path?.startsWith('acervo/')){
    if(await openOriginal(sb,{p_file:d.id},ui,()=>live()&&b.isConnected,archiveDate(r.paid_on)))return;
    if(!live()||!b.isConnected)return;
    const {data,error}=await sb.rpc('pontal_paid_excerpt',{p_file:d.id});
    if(!live()||!b.isConnected)return;
    if(error)throw Error('Não foi possível consultar o arquivo.');
    return showModal(d.kind==='Comprovante'?'Comprovante de pagamento':'Fatura de energia',documentView(archivedMarkup(r,data,ui)));
   }
   const {data,error}=await sb.storage.from('expense-receipts').createSignedUrl(d.path,90);
   if(!live()||!b.isConnected)return;
   if(error||!data?.signedUrl)throw Error('Atualize a lista e tente abrir novamente.');
   const url=h(data.signedUrl);
   showModal(d.kind,documentView(`<p>${h(r.description)} · ${brl(Number(r.amount))}</p>
    <a class="btn primary" href="${url}" target="_blank" rel="noopener noreferrer">Abrir ou baixar</a>
    ${/\.(jpe?g|png|webp)$/i.test(d.path)?'<img alt="'+h(d.kind)+'" src="'+url+'" style="width:100%;height:auto;margin-top:12px">':''}`),true);
  });
 };
 host.onsubmit=e=>{
  e.preventDefault();e.stopPropagation();
  const form=e.target;
  if(!live()||!admin||form.dataset.extra===undefined)return;
  const r=items[Number(form.dataset.extra)],file=form.elements.file.files[0],kind=form.elements.kind.value;
  return run(form.querySelector('button'),async()=>{
   if(!file?.size||file.size>5242880||!Object.hasOwn(types,file.type))throw Error('Escolha PDF, JPG, PNG ou WebP de até 5 MB.');
   const path='despesas/'+crypto.randomUUID()+'.'+types[file.type];
   const result=await sb.storage.from('expense-receipts').upload(path,file,{contentType:file.type,cacheControl:'0',upsert:false});
   if(result.error)throw Error('Falha no envio do arquivo.');
   if(!live())return;
   const {error}=await sb.rpc('pontal_outgoing_attach',{p_source:r.source,p_payment:r.payment,p_kind:kind,p_path:path});
   if(error)throw Error('Confira o pagamento antes de tentar anexar novamente.');
   if(live()){search='';await load();message('Documento publicado para os moradores.');}
  });
 };
 await load();
}
