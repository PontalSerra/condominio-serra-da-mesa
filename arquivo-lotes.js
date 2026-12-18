// Consulta documental. Nunca integrar estas linhas ao store financeiro.
export const archivePanel=()=>`<details class="card no-print" id="lot-archive" style="min-width:0;max-width:100%;overflow:hidden">
 <summary style="cursor:pointer;padding:8px 0;font-weight:750">Histórico de 2025 por lote</summary>
 <p><span class="pill">Histórico — sem efeito financeiro</span></p>
 <p class="mini">A situação é a registrada na época. Os saldos anteriores já estão nos totais e podem reaparecer em outros meses. Não há cobrança nesta consulta.</p>
 <div data-archive-content style="min-width:0;max-width:100%"></div></details>`;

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

export function archiveRow(r,ui){
 const {h,brl,fmtDate,labelMonth,admin}=ui;
 const money=value=>h(brl(value/100));
 const label=(k,v)=>`<div style="display:flex;justify-content:space-between;gap:8px;padding:5px 0"><span>${k}</span><b>${v}</b></div>`;
 const prior=r.total-r.amount;
 const note=String(r.detail||'');
 const source=r.statement_no;
 const proof=r.receipt_no;
 const group=r.lots.length>1;
 return `<details style="padding:11px 0;border-bottom:1px solid #8999a755;min-width:0">
 <summary style="cursor:pointer"><strong>${h(labelMonth('2025-'+String(r.month).padStart(2,'0')))}</strong>
 <span style="float:right;font-weight:700">${money(r.amount)}</span>
 <div class="mini" style="clear:both;margin-top:5px">${h(r.status)}${r.paid_on?' · '+h(fmtDate(r.paid_on)):''}</div></summary>
 <section style="margin:12px 0 4px;min-width:0">
 <b>${group?'Lotes':'Lote'} ${h(r.lots.join(' e '))}</b>${group?' · Registro conjunto':''}
 ${label('Valor do mês',money(r.amount))}
 ${prior?label(prior<0?'Crédito anterior':'Débito anterior',money(Math.abs(prior))):''}
 ${label('Total na planilha',money(r.total))}
 ${label(proof&&note.includes('conjunto')?'Pix conjunto':'Pagamento',r.paid===null?'Sem valor registrado':money(r.paid))}
 ${r.paid!==null?label('Data do pagamento',r.paid_on?h(fmtDate(r.paid_on)):'Não informada'):''}
 ${note?`<p class="mini">${h(note)}</p>`:''}
 ${proof||admin&&source?`<button type="button" class="btn outline" data-original="${Number(proof||source)}">${proof?'Abrir comprovante integral':'Abrir extrato integral'}</button>`:''}
 <p class="mini">Planilha de ${h(fmtDate(r.source_day))} · anexo ${h(r.source_no)}. Deslize para ver os itens.</p>
 <div tabindex="0" style="overflow:auto;max-width:100%;border-radius:5px" aria-label="Linha da planilha">
 ${['heading','strip'].map((key,i)=>`<img alt="${i?'Valores do lote':'Colunas da planilha'}" style="width:100%;min-width:1060px;height:auto;display:block" src="data:image/webp;base64,${r[key]}">`).join('')}</div></section></details>`;
}

export function mountArchive(host,sb,ui){
 if(!host)return;
 const {h,admin,valid}=ui;
 const area=host.querySelector('[data-archive-content]');
 const live=()=>host.isConnected&&valid();
 const options=[...new Set(ui.lots.map(l=>String(l.number)))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
 let started=false,seq=0;
 host.ontoggle=()=>{
  if(!host.open||started||!live())return;
  started=true;
  if(!options.length){area.textContent='Nenhum lote disponível.';return;}
  area.innerHTML=`<label class="field">Lote<select aria-label="Lote do histórico">${options.map(n=>`<option value="${h(n)}">${h(n)}</option>`).join('')}</select></label>
  <p class="mini">À direita aparece o valor do mês. Toque no mês para ver a composição e os pagamentos.</p>
  <div aria-live="polite" data-records></div>
  <details style="padding-top:16px"><summary style="cursor:pointer">Comprovantes individuais do grupo</summary>
  <p class="mini">Documentos integrais disponíveis aos condôminos. Um pagamento pode incluir mais de um mês.</p>
  <div class="actions" data-shared></div></details>`;
  const shared=area.querySelector('[data-shared]');
  shared.closest('details').ontoggle=async()=>{
   if(!live()||!shared.closest('details').open||shared.children.length)return;
   shared.textContent='Consultando comprovantes…';
   try{
    const {data,error}=await sb.rpc('pontal_archive_receipts');
    if(!live())return;
    if(error||!Array.isArray(data))throw Error();
    shared.innerHTML=data.map(r=>`<button class="btn outline" type="button" data-original="${Number(r.receipt_no)}">Lote ${h(r.lots.join(' e '))} · ${h(r.months.map(m=>ui.labelMonth('2025-'+String(m).padStart(2,'0'))).join(' e '))}</button>`).join('')||'Sem comprovantes individuais.';
   }catch{if(live())shared.textContent='Feche e abra esta seção para tentar novamente.';}
  };
  const select=area.querySelector('select'),box=area.querySelector('[data-records]');
  async function load(){
   const request=++seq,lot=select.value;
   if(!live()||!options.includes(lot))return;
   box.textContent='Consultando histórico…';
   try{
    const {data,error}=await sb.from('lot_archive_2025').select('month,lots,amount,total,paid,paid_on,status,detail,source_no,source_day,heading,strip,receipt_no,statement_no').contains('lots',[lot]).order('month',{ascending:false});
    if(!live()||seq!==request)return;
    if(error||!Array.isArray(data)||data.some(r=>!r.lots.includes(lot)))throw Error();
    box.innerHTML=data.map(r=>archiveRow(r,ui)).join('')||'<p>Sem registros para este lote.</p>';
   }catch{if(live()&&seq===request)box.innerHTML='<button class="btn outline" type="button" data-retry>Tentar novamente</button>';}
  }
  select.onchange=load;
  area.onclick=async e=>{
   const b=e.target.closest('button');
   if(!b||!live())return;
   if(b.hasAttribute('data-retry'))return load();
   if(!b.dataset.original||b.disabled)return;
   b.disabled=true;
   try{await openOriginal(sb,{p_source:Number(b.dataset.original)},ui,()=>live()&&b.isConnected);}
   catch{if(live())ui.message('Documento indisponível. Tente novamente.');}
   finally{b.disabled=false;}
  };
  void load();
 };
}
