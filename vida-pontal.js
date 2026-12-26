import './diretorio-moradores.js';
import {normalize} from './experiencia.js';

export const COMMUNITY_CATEGORIES={documento:'Documentos',norma:'Normas de convivência',aviso:'Avisos e condições de acesso',contato:'Contatos úteis',servico:'Serviços da região',agenda:'Agenda'};
export const DOCUMENT_KINDS={geral:'Documento geral',conta_energia:'Conta de energia',leitura_geral:'Leitura do medidor geral',leitura_bomba:'Leitura da bomba',leitura_caseiro:'Leituras do caseiro',leitura_individual:'Leituras dos medidores individuais',outro:'Outro documento do mês'};
export function communityErrors(row){
 const errors=[];
 if(!String(row.title||'').trim()||row.title.length>160)errors.push('Informe título de até 160 caracteres.');
 if(!Object.hasOwn(COMMUNITY_CATEGORIES,row.category))errors.push('Categoria inválida.');
 if((row.body||'').length>12000)errors.push('Texto maior que 12.000 caracteres.');
 if(row.document_kind&&!Object.hasOwn(DOCUMENT_KINDS,row.document_kind))errors.push('Tipo de documento inválido.');
 if(row.context&&!['condominio','solar'].includes(row.context))errors.push('Área do documento inválida.');
 if(row.context==='solar'&&row.period_id)errors.push('Para o investimento solar, selecione documento geral, sem mês.');
 if(row.period_id&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(row.period_id))errors.push('Competência inválida.');
 if(row.document_kind&&row.document_kind!=='geral'&&!row.period_id)errors.push('Selecione o mês do documento.');
 if(row.url){try{if(new URL(row.url).protocol!=='https:')throw Error();}catch{errors.push('Use um endereço completo iniciado por https://.');}}
 return errors;
}
export function investmentDocumentsHtml(items,isAdmin,{h,fmtDate}){
 const docs=items.filter(c=>c.context==='solar'&&(isAdmin||c.published));
 return `<section class="card"><div class="sect"><div><h2>Documentos do investimento solar</h2><p>Notas fiscais, contratos, garantias e documentos comprobatórios disponibilizados para todos os condôminos cadastrados.</p></div>${isAdmin?'<button class="btn primary" data-action="solardocument">＋ Anexar nota fiscal ou documento</button>':''}</div>${docs.length?docs.map(c=>`<article class="community-item">${!c.published?'<span class="pill yellow">Rascunho — só administração</span>':''}<h3>${h(c.title)}</h3><p class="community-text">${h(c.body)}</p><div class="actions">${c.document_path?`<button class="btn outline" data-action="communitydocument" data-id="${h(c.id)}">Abrir / baixar ${h(c.document_name||'anexo')}</button>`:'<span>Sem anexo</span>'}${isAdmin?`<button class="btn sm light" data-action="communityedit" data-id="${h(c.id)}">Editar</button>`:''}</div><small>Atualizado em ${h(fmtDate(c.updated_at))}</small></article>`).join(''):'<p class="note">Nenhum documento do investimento publicado.</p>'}</section>`;
}
export function monthlyDocumentsHtml(items,month,isAdmin,{h,fmtDate}){
 if(!month)return '';
 const docs=items.filter(c=>c.context!=='solar'&&c.period_id===month&&(isAdmin||c.published));
 return `<section class="card"><div class="sect"><div><h2>Documentos do mês — ${h(month)}</h2><p>Conta de energia e registros das leituras. Os arquivos publicados ficam disponíveis a todos os condôminos cadastrados.</p></div>${isAdmin?`<button class="btn primary" data-action="monthdocument" data-month="${h(month)}">＋ Anexar documento do mês</button>`:''}</div>${docs.length?docs.map(c=>`<div class="community-item"><span class="pill">${h(DOCUMENT_KINDS[c.document_kind]||'Documento')}</span>${!c.published?'<span class="pill yellow">Rascunho — só administração</span>':''}${c.period_id?`<span class="pill">Mês ${h(c.period_id)} • ${h(DOCUMENT_KINDS[c.document_kind]||'Documento')}</span>`:''}<h3>${h(c.title)}</h3><p class="community-text">${h(c.body)}</p><div class="actions">${c.document_path?`<button class="btn outline" data-action="communitydocument" data-id="${h(c.id)}">Abrir / baixar ${h(c.document_name||'anexo')}</button>`:'<span class="mini muted">Sem anexo</span>'}${isAdmin?`<button class="btn sm light" data-action="communityedit" data-id="${h(c.id)}">Editar</button>`:''}</div><small>Atualizado em ${h(fmtDate(c.updated_at))}</small></div>`).join(''):'<p class="note">Nenhum documento publicado para este mês.</p>'}</section>`;
}
export function communityView(items,isAdmin,{h,fmtDate}){
 const cards=items.filter(i=>i.context!=='solar'&&(isAdmin||i.published)).sort((a,b)=>(b.updated_at||'').localeCompare(a.updated_at||''));
 return `<section id="community-documents" class="card"><div class="sect"><div><h2>Atas e documentos</h2></div>${isAdmin?'<button class="btn primary" data-action="communitynew">＋ Publicar informação</button>':''}</div>
 ${cards.length?`<div class="no-print">
  <label class="field">Buscar por nome, assunto ou ano<input type="search" data-document-search autocomplete="off" placeholder="Ex.: assembleia 2026"></label>
  <p role="status" data-document-count></p></div>` : ''}
 ${cards.length?cards.map(c=>`<article class="community-item"><div class="sect"><div><span class="pill">${h(COMMUNITY_CATEGORIES[c.category])}</span>
 ${c.period_id?`<span class="pill">${h(c.period_id.split('-').reverse().join('/'))}</span>`:''}
 ${c.document_kind&&c.document_kind!=='geral'?`<span class="pill">${h(DOCUMENT_KINDS[c.document_kind])}</span>`:''}
 ${!c.published?'<span class="pill yellow">Rascunho — só administração</span>':''}<h3>${h(c.title)}</h3></div>${isAdmin?`<button class="btn sm outline" data-action="communityedit" data-id="${h(c.id)}">Editar</button>`:''}</div>${c.event_date?`<p><b>Data: <time>${h(fmtDate(c.event_date))}</time></b></p>`:''}<p class="community-text">${h(c.body)}</p><div class="actions">${c.url?`<a class="btn outline" href="${h(c.url)}" target="_blank" rel="noopener noreferrer">Abrir endereço informado</a>`:''}${c.document_path?`<button class="btn light" data-action="communitydocument" data-id="${h(c.id)}">📄 ${h(c.document_name||'Abrir documento')}</button>`:''}</div><p class="mini muted">Atualizado pela administração em <time>${h(fmtDate(c.updated_at))}</time>.</p></article>`).join(''):'<p class="note">A administração ainda não publicou documentos ou orientações. Atas e normas complementares aparecerão aqui quando forem cadastradas.</p>'}</section>
 `;
}

export function mountDocumentSearch(host){
 const search=host?.querySelector('[data-document-search]');
 if(!search)return;
 const status=host.querySelector('[data-document-count]');
 const words=text=>normalize(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
 // A busca opera somente sobre os campos já exibidos ao perfil, sem caminhos dos arquivos ou URLs.
 const cards=Array.from(host.querySelectorAll('article.community-item'),card=>({
  card,keywords:words(Array.from(card.querySelectorAll('h3,.pill,.community-text,time,[data-action="communitydocument"]'),el=>el.textContent).join(' '))
 }));
 const filter=()=>{
  const terms=words(search.value);
  let count=0;
  for(const {card,keywords} of cards){
   card.hidden=!terms.every(term=>keywords.some(word=>word.startsWith(term)));
   if(!card.hidden)count++;
  }
  status.textContent=!terms.length?'':count===0?'Nenhum resultado. Tente outra palavra ou apague a busca.':count===1?'1 resultado':count+' resultados';
 };
 search.oninput=filter;
 filter();
}

export function regionLinks(){return `
 <section class="card"><h2>Serra da Mesa e região</h2><p>Consultas externas em fontes oficiais. Os dados não são atualizados automaticamente nesta tela; confira a data e as regras na fonte.</p><div class="report-menu"><a class="btn outline" target="_blank" rel="noopener noreferrer" href="https://goias.gov.br/meioambiente/">Pesca e piracema — Semad Goiás</a><a class="btn outline" target="_blank" rel="noopener noreferrer" href="https://portal.inmet.gov.br/paginas/luas">Calendário das fases da Lua — INMET</a><a class="btn outline" target="_blank" rel="noopener noreferrer" href="https://portal.inmet.gov.br/">Previsão do tempo — INMET</a><a class="btn outline" target="_blank" rel="noopener noreferrer" href="https://avisos.inmet.gov.br/">Avisos meteorológicos — INMET</a><a class="btn outline" target="_blank" rel="noopener noreferrer" href="https://www.ana.gov.br/sar/">Nível dos reservatórios — ANA</a><a class="btn outline" target="_blank" rel="noopener noreferrer" href="https://www.gov.br/mdr/pt-br/assuntos/protecao-e-defesa-civil/alertas-de-desastres-1">Alertas da Defesa Civil</a></div><p class="note">Para pescar, consulte as normas vigentes para a bacia, o reservatório e a modalidade, incluindo licença e restrições. O calendário lunar é uma referência de planejamento e não garante resultado de pesca.</p></section>`;
}
