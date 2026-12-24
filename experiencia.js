// A navegação e a busca usam os mesmos destinos, com nomes de uso cotidiano.
export const life={achado:'Achados e perdidos',profissionais:'Indicações de profissionais',aniversarios:'Aniversariantes do mês',barco:'Navegação de barco',mapalotes:'Mapa dos lotes'};
export const reserve={conecta:'Pontal Conecta',agenda:'Agenda do Pontal',calendario:'Calendário',interrupcao:'Interrupções programadas',visita:'Visitas ao rancho',carona:'Caronas',encomenda:'Pequenas encomendas',obra:'Obras e melhorias',regiao:'Notícias e região',diretorio:'Diretório de moradores'};
export const services=['achado','aniversarios','ocorrencia','agenda','calendario','interrupcao','visita','carona','encomenda','obra'];
export const restricted=id=>id==='guardados'||Object.hasOwn(reserve,id);
export const residentTabs=['inicio','faturas','avisos','mais'];
export const labels={despesaspagas:'Despesas pagas',...life,...reserve,vida:'Vida no Pontal',ocorrencia:'Ocorrências',guardados:'Recursos guardados',documentos:'Documentos e orientações',pagamentos:'Pagamentos e recibos'};
const aliases={
 despesaspagas:'transparência prestação de contas pagamentos do condomínio nota fiscal notas fiscais comprovante depósito recibo caixa gastos',
 faturas:'pagar minha conta pagamento gerar pix copiar pix segunda via 2ª via 2a via boleto cobrança vencimento dívida débito em aberto whatsapp avisos pelo whatsapp',
 pagamentos:'já paguei ver recibo baixar recibo comprovante de pagamento pagamentos feitos histórico',
 explicacao:'por que aumentou cálculo do mês entender valor tarifa',
 consumo:'água hidrômetro energia luz leituras relógio',gestao:'assembleia conselho síndico administração',
 avisos:'mensagens comunicados mural',mensagens:'enviar comunicados whatsapp',vida:'comunidade lazer',
 profissionais:'indicação profissionais contatos serviços eletricista pedreiro',
 mapalotes:'mapa planta croqui localização lote rancho proprietários quem é quem fotos moradores',
 barco:'lancha embarcação pescaria passeio saída volta plano de navegação',
 achado:'achados perdidos perdi encontrei',aniversarios:'aniversários datas do mês',
 ocorrencia:'ajuda problema falar com administração manutenção reclamação comunicar ocorrência',
 pessoal:'meu cadastro telefone celular identidade documento cpf endereço corrigir perfil nome',
 letras:'aumentar diminuir letra tamanho texto fonte enxergar acessibilidade',
 lembretes:'avisos alerta lembrete alarme',financeiro:'caixa financeiro registrar recebimento receber dar baixa pagamento despesas comprovante',
 cadastros:'cadastro morador pessoas proprietários familiares acesso lotes telefone cadastro convite regras cobrança representantes votação coproprietário caseiro',cobrancas:'fechar mês faturas',
 seguranca:'face id entrar digital pin senha chave de acesso',eleicoes:'votar votação'
};
export const normalize=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
export function matches(id,label,input,{admin=false}={}){
 const adminTerms=admin&&id==='relatorios'?' balancete financeiro gerencial inadimplência inadimplentes devedores débitos vencidos':'';
 const target=normalize(label+' '+(aliases[id]||'')+adminTerms);
 return normalize(input).split(/\s+/).filter(w=>!['a','o','de','do','da','meu','minha','quero','ver','um','uma'].includes(w)).every(w=>target.includes(w));
}
export function linkButton(id,label,action='nav'){
 return `<button type="button" data-entry data-action="${action}" data-id="${id}"><span>${label}</span><span aria-hidden="true">›</span></button>`;
}
export function serviceGrid(items){
 return `<section class="card service-grid">${Object.entries(items).map(([id,name])=>linkButton(id,name)).join('')}</section>`;
}
export function menu(items,{owner,online,person,tech,prefs}){
 const names=new Map(items.map(([id,,name])=>[id,name]));
 const link=id=>names.has(id)?linkButton(id,names.get(id)):'';
 const group=(title,content)=>content?`<section data-menu-group><h3>${title}</h3>${content}</section>`:'';
 const groupIds=(title,ids)=>group(title,ids.map(link).join(''));
 const profile=person?linkButton('pessoal','Meu cadastro','personalprofile'):'';
 const election=owner&&person&&online?'<a data-entry data-id="eleicoes" href="eleicoes.html">Eleições</a>':'';
 return `<section class="card resident-directory simple-menu" data-search-admin="${!owner}">
 <label class="field">O que você procura?<input id="resident-search" type="search" placeholder="Pagar, recibo, água…" autocomplete="off"></label>
 <p id="search-status" role="status" hidden>Não encontrei. Tente outra palavra ou use as opções abaixo.</p>
 ${groupIds(owner?'Minhas contas':'Administração',owner?['pagamentos','consumo','explicacao','solar','faturas']:['leituras','relatorios','mensagens','solar','financeiro','cadastros','cobrancas'])}
 ${group('Meu acesso',profile+link('carteirinha')+linkButton('letras','Tamanho da letra','text-size')+(online?linkButton('seguranca','Digital ou Face ID','security'):''))}
 ${group('Condomínio',['despesaspagas','vida','ocorrencia','documentos','gestao','estatuto','projetos','relatorios','avisos'].filter(id=>owner||id!=='relatorios').map(link).join('')+election)}
 ${groupIds('Configurações do condomínio',['ajustes'])}
 ${tech?group('Administração técnica',link('guardados')+linkButton('lembretes','Alertas e lembretes','alert-panel')+linkButton('melhorias','Melhorias','notes')):''}
 ${groupIds('Vida no Pontal',Object.keys(life))}
 </section><section class="card settings-compact"><h2>Tela e som</h2>${prefs}</section>`;
}
export function setupSearch(host,restore){
 const search=host.querySelector('#resident-search');if(!search)return;
 const groups=Array.from(host.querySelectorAll('[data-menu-group]'));
 const entries=Array.from(host.querySelectorAll('[data-entry]'));
 const filter=()=>{
  const term=search.value.trim();
  const admin=search.closest('[data-search-admin]')?.dataset.searchAdmin==='true';
  const hits=entries.filter(item=>matches(item.dataset.id,item.textContent,term,{admin}));
  const empty=hits.length===0;
  host.querySelector('#search-status').hidden=!empty;
  for(const item of entries){
   const id=item.dataset.id;
   const redundant=Object.hasOwn(life,id)||['avisos','faturas','cadastros','cobrancas','financeiro'].includes(id);
   item.hidden=term&&!empty?!hits.includes(item):redundant;
  }
  for(const group of groups)group.hidden=!group.querySelector('[data-entry]:not([hidden])');
 };
 search.addEventListener('input',filter);search.value=restore?.term||'';filter();
 if(restore)requestAnimationFrame(()=>{if(search.isConnected)window.scrollTo(0,restore.top)});
}
export function trapDialog(root){
 const dialog=root.querySelector('.modal');if(!dialog)return;
 const title=dialog.querySelector('header h2');
 if(title){title.id='pontal-modal-title';dialog.setAttribute('aria-labelledby',title.id);}
 dialog.tabIndex=-1;dialog.focus({preventScroll:true});
 dialog.onkeydown=e=>{
  if(e.key!=='Tab')return;
  const choices=[...dialog.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')].filter(el=>el.tabIndex>=0&&!el.disabled&&el.getClientRects().length);
  if(!choices.length){e.preventDefault();dialog.focus();return;}
  const i=choices.indexOf(document.activeElement);
  if(i<0||(e.shiftKey?i===0:i===choices.length-1)){e.preventDefault();choices[e.shiftKey?choices.length-1:0].focus();}
 };
}
