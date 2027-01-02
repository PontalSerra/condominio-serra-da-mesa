// A navegação e a busca usam os mesmos destinos, com nomes de uso cotidiano.
export const life={achado:'Achados e perdidos',profissionais:'Indicações de profissionais',aniversarios:'Aniversariantes do mês',barco:'Navegação de barco',mapalotes:'Mapa dos lotes'};
export const reserve={conecta:'Pontal Conecta',agenda:'Agenda do Pontal',calendario:'Calendário',interrupcao:'Interrupções programadas',visita:'Visitas ao rancho',carona:'Caronas',encomenda:'Pequenas encomendas',obra:'Obras e melhorias',regiao:'Notícias e região',diretorio:'Diretório de moradores'};
export const services=['achado','aniversarios','ocorrencia','agenda','calendario','interrupcao','visita','carona','encomenda','obra'];
export const restricted=id=>id==='guardados'||Object.hasOwn(reserve,id);
export const residentTabs=['inicio','faturas','avisos','mais'];
export const labels={despesaspagas:'Despesas pagas',...life,...reserve,vida:'Vida no Pontal',ocorrencia:'Falar com a administração',guardados:'Recursos guardados',documentos:'Atas e documentos',pagamentos:'Pagamentos e recibos'};
const aliases={
 tema:'futurístico futurista futuro robô robôs robótica robotizado retrô vintage aparência cores iluminação automática diurna noturna dia noite modo diurno noturno tema temas claro escuro sol jardim tela e som trocar mudar escolher estilo visual',
 instalar:'instalar instalação aplicativo colocar ícone celular tela inicial inicio adicionar atalho',
 documentos:'ata atas assembleia reunião documentos orientações',
 estatuto:'regras regulamento convenção',carteirinha:'qr code identificação carteira digital',solar:'cota energia solar',

 despesaspagas:'transparência prestação de contas pagamentos do condomínio nota fiscal notas fiscais comprovante depósito recibo caixa gastos',
 faturas:'duas várias juntar selecionar meses mensalidade pagar minha conta pagamento gerar pix copiar pix segunda via 2ª via 2a via boleto cobrança vencimento dívida débito em aberto whatsapp avisos pelo whatsapp',
 pagamentos:'já paguei ver recibo baixar recibo comprovante de pagamento pagamentos feitos histórico',
 explicacao:'por que aumentou cálculo do mês entender valor tarifa',
 consumo:'conta água hidrômetro energia luz leituras relógio',gestao:'assembleia conselho síndico administração',
 avisos:'mensagens comunicados mural',mensagens:'criar publicar agendar programar novo aviso comunicados mural',envios:'enviar faturas whatsapp envios lembretes pdf email e-mail',vida:'comunidade lazer',
 profissionais:'indicação profissionais contatos serviços eletricista pedreiro',
 mapalotes:'ir chegar rota gps waze google maps radarbot acesso passeio rua 3d mapa planta croqui localização lote rancho proprietários quem é quem fotos moradores',
 barco:'lancha embarcação pescaria passeio saída volta plano de navegação trilha gps trajeto favoritos pontos de pesca barco vista da proa bússola relevo morro satélite',
 achado:'chave chaves objeto achei achados perdidos perdi encontrei',aniversarios:'aniversários datas do mês',
 ocorrencia:'síndico ajuda problema falar com administração manutenção reclamação comunicar ocorrência ocorrências',
 pessoal:'meu cadastro telefone celular identidade documento cpf endereço corrigir meus dados alterar atualizar perfil nome',
 letras:'aumentar diminuir letra tamanho texto fonte enxergar acessibilidade',
 lembretes:'avisos alerta lembrete alarme',financeiro:'quem pagou recibo recebimentos contas pagar receber fornecedor conciliação saldo extrato estorno caixa financeiro registrar recebimento receber dar baixa pagamento despesas comprovante',
 cadastros:'cadastrar convidar dependente cadastro morador pessoas proprietários familiares acesso lotes telefone cadastro convite regras cobrança representantes votação coproprietário caseiro',cobrancas:'fechar mês faturas',
 seguranca:'face id entrar digital pin senha chave de acesso',eleicoes:'votar votação'
};
export const normalize=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
export function lotQuery(input){
 const query=normalize(input);
 return query.match(/^(?:(?:onde (?:fica|esta) |localizar |buscar |mapa )?(?:o |do )?(?:lote|lotes)\s*)?(\d{1,3}(?:\s*-?\s*[ab])?)$/)?.[1]?.replace(/\s|-/g,'').toUpperCase()||'';
}
export function matchesRecipient({name,lots},input){
 const lot=lotQuery(input);
 if(lot)return lots.some(value=>{
  const number=lotQuery(String(value));
  return number===lot||number.replace(/[AB]$/,'')===lot;
 });
 return normalize(name||'').includes(normalize(input));
}
export function noticeConfirmation(title,audience,ids,owners,lotsFor,start='',until=''){
 if(!['all','selected'].includes(audience)||audience==='selected'&&!ids.length)throw Error('Escolha quem deve receber o aviso.');
 const selected=ids.map(id=>{
  const owner=owners.find(person=>person.id===id);
  if(!owner)throw Error('A lista de destinatários mudou. Confira a seleção.');
  const lots=lotsFor(id).map(l=>l.number);
  return owner.name+(lots.length?' · Lote(s) '+lots.join(' / '):'');
 });
 const destination=audience==='all'?'TODOS os condôminos':selected.length===1?selected[0]:
  selected.length+' destinatários selecionados'+(selected.length<=4?'\n'+selected.join('\n'):'');
 const question=start?'Agendar “'+title+'” para '+start+'?\nDestinatários · '+destination:'Publicar “'+title+'” no mural para '+destination+'?';
 return question+(until?'\nDestaque até '+until+', inclusive.':'')+'\n\nO Pontal não enviará mensagens pelo WhatsApp.';
}
function invitationSearch(input){
 const term=normalize(input);
 if(/\b(?:convites?|convidar)\b/.test(term))return true;
 // O verbo sozinho também aparece em "adicionar atalho" e outros serviços.
 return /\b(?:adicionar|incluir|cadastrar)\s+(?:(?:um|uma|meu|minha|novo|nova)\s+)?(?:familiar(?:es)?|dependentes?|coproprietari[ao]s?|pessoa autorizada)\b/.test(term);
}
export function matches(id,label,input,{admin=false,canInvite=false}={}){
 const query=normalize(input).replace(/[?!.,]/g,'').trim();
 if(lotQuery(query)||/^(?:onde fica |localizar |buscar )?(?:o |meu )?lote$/.test(query))return id==='mapalotes';
 if(invitationSearch(query))return admin?id==='cadastros':canInvite&&id==='pessoal';
 if(/\batas?\b/.test(query))return id==='documentos';
 if(/^(?:(?:ver|abrir|consultar|baixar) (?:a )?)?(?:conta|fatura) (?:de )?(?:luz|energia)(?: do condominio)?$/.test(query))return id===(admin?'documentos':'consumo');
 if(/^(?:falar com (?:o |a )?(?:sindico|administracao)|reclamar|pedir ajuda|preciso de ajuda)$/.test(query))return id==='ocorrencia';
 if(/\b(perdi|achei|encontrei)\b/.test(query))return id==='achado';
 if(/^(?:meu recibo|recibo|ja paguei|o que eu paguei)$/.test(query))return id===(admin?'financeiro':'pagamentos');
 if(query==='o que o condominio pagou')return id==='despesaspagas';
 if(admin&&/^(?:quero )?(?:(?:criar|publicar|escrever|mandar|enviar|novo) (?:um )?)?(?:avisos?|comunicados?|mural)$/.test(query))return id==='mensagens';
 if(admin&&/^(?:enviar|mandar|compartilhar) (?:a |uma |as )?faturas?/.test(query))return id==='envios';
 if(admin&&['pix','fatura','faturas','segunda via','2ª via','copiar pix'].includes(query))return id==='adminpix';
 const adminTerms=admin&&id==='relatorios'?' balancete financeiro gerencial inadimplência inadimplentes devedores débitos vencidos':'';
 const target=normalize(label+' '+(aliases[id]||'')+adminTerms);
 const words=target.split(/[^a-z0-9ª]+/);
 return query.split(/\s+/).filter(w=>!['a','o','de','do','da','meu','minha','quero','ver','um','uma','com','as','os','para','no','na','pelo','como','onde'].includes(w)).every(w=>words.some(word=>word.startsWith(w)));
}
export function linkButton(id,label,action='nav'){
 return `<button type="button" data-entry data-action="${action}" data-id="${id}"><span>${label}</span><span aria-hidden="true">›</span></button>`;
}
export function serviceGrid(items){
 return `<section class="card service-grid">${Object.entries(items).map(([id,name])=>linkButton(id,name)).join('')}</section>`;
}
export function menu(items,{owner,online,person,tech,prefs,compact=false,canInvite=false}){
 const names=new Map(items.map(([id,,name])=>[id,name]));
 const link=id=>names.has(id)?linkButton(id,names.get(id)):'';
 const group=(title,content)=>content?`<section data-menu-group><h3>${title}</h3>${content}</section>`:'';
 const groupIds=(title,ids)=>group(title,ids.map(link).join(''));
 const profile=person?linkButton('pessoal','Meu cadastro','personalprofile'):'';
 const election=owner&&person&&online?'<a data-entry data-id="eleicoes" href="eleicoes.html">Eleições</a>':'';
 return `<section class="card resident-directory simple-menu${compact?' home-search':''}" data-search-admin="${!owner}" data-can-invite="${!!(owner&&online&&person&&canInvite)}">
 <label class="field">O que você procura?<input id="resident-search" type="search" placeholder="${owner?'Lote 4, Pix, recibo…':'Novo aviso, fatura, recebimento…'}" autocomplete="off"></label>
 <button type="button" class="btn light" data-clear-search hidden>Limpar busca</button>
 <p id="search-status" role="status" hidden>Não encontrei. Tente outra palavra.</p>
 ${group('Atalhos',linkButton('tema','Tema do aplicativo','theme-options')+(online?linkButton('instalar','Colocar na tela inicial','installapp'):'')+(!owner?linkButton('adminpix','Faturas e Pix','admin-bills'):''))}
 ${groupIds(owner?'Minhas contas':'Administração',owner?['pagamentos','consumo','explicacao','solar','faturas']:['leituras','relatorios','mensagens','envios','solar','financeiro','cadastros','cobrancas'])}
 ${group('Meu acesso',profile+link('carteirinha')+linkButton('letras','Tamanho da letra','text-size')+(online?linkButton('seguranca','Digital ou Face ID','security'):''))}
 ${group('Condomínio',['despesaspagas','vida','ocorrencia','documentos','gestao','estatuto','projetos','relatorios','avisos'].filter(id=>owner||id!=='relatorios').map(link).join('')+election)}
 ${groupIds('Configurações do condomínio',['ajustes'])}
 ${tech?group('Administração técnica',link('guardados')+linkButton('lembretes','Alertas e lembretes','alert-panel')+linkButton('melhorias','Melhorias','notes')):''}
 ${groupIds('Vida no Pontal',Object.keys(life))}
 </section>`+(compact?'':`<section class="card settings-compact"><h2>Tela e som</h2>${prefs}</section>`);
}
export function setupSearch(host,restore){
 const search=host.querySelector('#resident-search');if(!search)return;
 const groups=Array.from(host.querySelectorAll('[data-menu-group]'));
 const entries=Array.from(host.querySelectorAll('[data-entry]'));
 const clear=host.querySelector('[data-clear-search]');
 const compact=!!search.closest('.home-search');
 const filter=()=>{
  const term=search.value.trim();
  const admin=search.closest('[data-search-admin]')?.dataset.searchAdmin==='true';
  const canInvite=search.closest('[data-search-admin]')?.dataset.canInvite==='true';
  const profile=entries.find(item=>item.dataset.id==='pessoal');
  if(canInvite&&profile)profile.querySelector('span').textContent=invitationSearch(term)?'Meu cadastro · Convidar pessoa':'Meu cadastro';
  const hits=entries.filter(item=>matches(item.dataset.id,item.textContent,term,{admin,canInvite}));
  const empty=!!term&&!hits.length;clear.hidden=!term;
  host.querySelector('#search-status').hidden=!empty;
  for(const item of entries){
   const id=item.dataset.id;
   if(id==='mapalotes')item.dataset.lot=lotQuery(term.replace(/[?!.,]/g,''));
   const redundant=compact||id==='tema'||id==='instalar'||id==='adminpix'||Object.hasOwn(life,id)||['avisos','faturas','cadastros','cobrancas','financeiro'].includes(id);
   item.hidden=term?!hits.includes(item):redundant;
  }
  for(const group of groups)group.hidden=!group.querySelector('[data-entry]:not([hidden])');
 };
 clear.onclick=()=>{search.value='';filter();search.focus();};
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
