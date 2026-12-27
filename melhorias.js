export const NOTE_STATUS={pending:'Pendente',in_progress:'Em andamento',done:'Concluída',not_possible:'Não viável'};
const NOTE_COLORS={pending:'yellow',in_progress:'blue',done:'green',not_possible:'red'};

// O texto copiado contém o ID para as próximas versões vincularem a entrega à anotação certa.
const releaseResults=[
 {version:'0.3.54',date:'2026-12-12',recorded:'0.3.53',context:'Caixa',title:'Controles do Caixa e reaproveitamento de dados',resolution:'Controles reúne os cadastros e relatórios ocasionais. A reserva e os extras usam os mesmos lançamentos do Fechamento.'},
 {version:'0.3.54',date:'2026-12-12',recorded:'0.3.53',context:'Caixa',title:'Abertura bancária e transição para o controle oficial',resolution:'Abertura única em janeiro de 2027. O saldo calculado inclui movimentos solares, com conferência pelo extrato e histórico de correções.'},
 {version:'0.3.54',date:'2026-12-12',recorded:'0.3.53',context:'Caixa',title:'Consultas internas por período e responsável',resolution:'Filtros administrativos de vencimentos, competência, situação, atrasos, responsáveis, fornecedores e categorias. Resumo financeiro anual.'},
 {version:'0.3.53',date:'2026-12-12',recorded:'0.3.52',context:'Navegação',title:'Sair do Pontal mantendo a conta conectada',resolution:'A seta orienta como sair mantendo a sessão. O menu fecha ao colocar o aplicativo em segundo plano. A desconexão fica em uma ação separada.'},
 {version:'0.3.52',date:'2026-12-12',recorded:'0.3.51',context:'Gestão',title:'Ordenar a gestão e cadastrar cargos adicionais',resolution:'A gestão mostra o síndico, o subsíndico e o Conselho Fiscal. A nota explica o período de indicação e as eleições em anos alternados. Novo cargo permite criar funções e selecionar seus ocupantes.'},
 {version:'0.3.52',date:'2026-12-12',recorded:'0.3.51',context:'Gestão',title:'Vincular síndico e conselheiros ao cadastro pessoal',resolution:'A gestão seleciona o síndico e cada conselheiro pelo cadastro pessoal. O sistema confere o nome completo e o CPF e preserva os mandatos anteriores.'},
 {version:'0.3.51',date:'2026-12-12',recorded:'0.3.50',context:'Pessoas e Gestão',title:'Caseiro em Pessoas e retratos em Gestão',resolution:'O cadastro do caseiro aparece acima dos proprietários e responsáveis. Em Gestão, os retratos aparecem ao lado dos nomes das contas vinculadas, com conselheiros antes do síndico.'},
 {version:'0.3.34',date:'2026-12-09',context:'Relatórios',title:'Atualização do PDF no app instalado',resolution:'O aplicativo pode instalar a versão com Baixar PDF. Os nomes dos módulos e dos relatórios são preservados.'},
 {version:'0.3.22',date:'2026-12-03',recorded:'0.3.20',context:'Financeiro',title:'Aba Financeiro e prestação de contas',resolution:'A área administrativa reúne despesas, baixas, contas a pagar e a receber, fornecedores e prestação de contas exportável por período.'},
 {version:'0.3.21',date:'2026-12-03',recorded:'0.3.20',context:'Cadastro do caseiro',title:'Identificação do caseiro antes do e-mail',resolution:'A administração pode salvar o nome, a foto e o documento antes de vincular a conta de leituras.'},
 {version:'0.3.20',date:'2026-12-03',recorded:'0.3.19',context:'Menu',title:'Aba Pagamentos no menu principal',resolution:'A aba Pagamentos voltou entre Fechamento e Relatórios.'},
 {version:'0.3.20',date:'2026-12-03',recorded:'0.3.19',context:'Cadastros',title:'Escolha do vínculo no convite do proprietário',resolution:'A tela pede a escolha expressa, explica cada categoria e mostra qual vínculo foi escolhido.'},
 {version:'0.3.20',date:'2026-12-03',recorded:'0.3.19',context:'Cadastros e Leituras',title:'Conta exclusiva do caseiro para a ronda',resolution:'A conta exclusiva abre apenas a ronda fotográfica. A administração pode registrar a identificação e os documentos.'},
 {version:'0.3.19',date:'2026-12-03',recorded:'0.3.18',context:'Cadastro pessoal',title:'Nome completo em branco',resolution:'A tela de cadastro incompleto mantém o campo em branco.'},
 {version:'0.3.19',date:'2026-12-03',recorded:'0.3.18',context:'Cadastros e Vida no Pontal',title:'Fotos das pessoas vinculadas',resolution:'Fotos aparecem ao lado dos vínculos, na escolha de contatos do Plano de Navegação e nos avisos correspondentes.'},
 {version:'0.3.19',date:'2026-12-03',recorded:'0.3.18',context:'Cadastro pessoal',title:'Carteira de identidade e selfie',resolution:'O cadastro pede as duas imagens e preserva a selfie. O documento fica em armazenamento privado.'},
 {version:'0.3.19',date:'2026-12-03',recorded:'0.3.18',context:'Relatórios',title:'Recebimentos por competência',resolution:'O demonstrativo mostra responsável, data, valor abatido, saldo da fatura e total, inclusive para pagamentos de várias competências.'},
 {version:'0.3.19',date:'2026-12-03',recorded:'0.3.18',context:'Menu',title:'Ordem e nomes das abas',resolution:'Menu reorganizado da aba Painel à aba Configurações.'},
 {version:'0.3.19',date:'2026-12-03',recorded:'0.3.18',context:'Painel e carteirinha',title:'Nome do rancho no Painel e na carteirinha',resolution:'O morador cadastra a opção e o nome informado aparece no Painel e na carteirinha.'},
 {version:'0.3.19',date:'2026-12-03',recorded:'0.3.18',context:'Cadastros',title:'Proprietários, lotes e pessoas vinculadas',resolution:'As seções são independentes e a lista distingue o vínculo e os dados de contato conforme a idade.'},
 {version:'0.3.19',date:'2026-12-03',recorded:'0.3.18',context:'Cadastros',title:'Cadastro e salário-base do caseiro',resolution:'O cadastro do caseiro reúne o salário-base por competência e a indicação de salário já incluído nas taxas.'},
 {version:'0.3.19',date:'2026-12-03',recorded:'0.3.18',context:'Leituras',title:'Leituras e dados da competência',resolution:'A tela calcula as diferenças ao digitar e salva as medições e os dados do período em uma transação.'},
 {version:'0.3.19',date:'2026-12-03',recorded:'0.3.18',context:'Pagamento',title:'Descrição automática de pagamentos',resolution:'A descrição é preenchida automaticamente, como Pix referente competência 11/2026.'},
 {version:'0.3.19',date:'2026-12-03',recorded:'0.3.18',context:'Energia Solar',title:'Adendo da Energia Solar',resolution:'O adendo é rateado em centavos entre as cotas ativas e preserva os recebimentos anteriores.'},
 {version:'0.3.19',date:'2026-12-03',recorded:'0.3.18',context:'Controle de Melhorias',title:'Registro das solicitações da 0.3.19',resolution:'Pedidos registrados individualmente no Controle de Melhorias, com resultado e versão de entrega.'},
 {id:'d15add8d-27ef-49d0-b790-5ff8821c5467',version:'0.3.18',date:'2026-12-02',title:'Nomes em caixa alta',resolution:'Novos cadastros e alterações de nome são gravados em caixa alta.'},
 {id:'fd5340fe-d9f8-4f3c-94e2-bc1a8b3541b0',version:'0.3.18',date:'2026-12-02',title:'Reabrir mês',resolution:'O síndico e o administrador técnico podem justificar a retificação. O histórico conserva a versão anterior.'},
 {id:'d4f2191a-edcd-44c1-87ca-bc320acc6212',version:'0.3.18',date:'2026-12-02',title:'Temas',resolution:'Disponíveis Claro, Escuro, Sol e Jardim.'},
 {id:'9314c471-c14c-4264-93c8-7a7835f212b1',version:'0.3.18',date:'2026-12-02',title:'Planilha mensal resumida',resolution:'PDF em retrato com mês de vencimento, rubricas resumidas e situação da fatura por competência.'},
 {id:'3aa25fdd-343f-43d0-9825-96b8e563747a',version:'0.3.18',date:'2026-12-02',title:'Dias em atraso',resolution:'A área individual mostra os dias corridos de atraso nas faturas com saldo.'},
 {id:'86bc096f-9b3b-4c17-af76-e7eaa5ffde4e',version:'0.3.18',date:'2026-12-02',title:'Valores manuais',resolution:'Planilha editável com valores por rubrica e registro do responsável pelo lançamento.'},
 {id:'c1b91436-77f8-4f81-9c82-6e311c012e79',version:'0.3.18',date:'2026-12-02',title:'Reabertura com pagamentos',resolution:'Os pagamentos seguem vinculados à fatura retificada e só o saldo restante fica em aberto.'},
 {id:'06f9d02d-5bc7-49b2-bce9-1bd30ab847b5',version:'0.3.17',date:'2026-12-02',title:'Relatório da planilha geral mensal',resolution:'O marcador PG aparece no campo de conferência da fatura quitada da competência, inclusive na impressão e na exportação.'},
 {id:'a4672b41-7141-413b-a4df-f3997153a23b',version:'0.3.17',date:'2026-12-02',title:'Paleta de cores e temas',resolution:'Incluídos os temas Claro, Escuro, Sol, Jardim e Pescaria, com escolha salva no aparelho.'},
 {id:'8506e305-ae3d-418d-a9de-3a31447fbbe6',version:'0.3.17',date:'2026-12-02',title:'Mandato do Conselho Fiscal',resolution:'O formulário sugere o próximo ano conforme o calendário registrado. A validação mantém a posse em 1º de janeiro e os mandatos alternados de dois anos.'},
 {id:'011534ee-e431-459a-b6f2-a0eabd6c0073',version:'0.3.17',date:'2026-12-02',title:'Relatório do Estatuto Social',resolution:'Texto justificado na consulta e na impressão, com acesso ao PDF do Estatuto.'},
 {id:'cc26a71b-0ca6-463f-b56c-f5ae33b9f8a2',version:'0.3.17',date:'2026-12-02',title:'Relatórios consolidados',resolution:'A prévia do fechamento mostra os totais por rubrica. Cabeçalhos e totais das tabelas de conferência permanecem visíveis durante a rolagem.'},
 {id:'015d4598-f286-4304-a073-7ce7969f2c45',version:'0.3.17',date:'2026-12-02',title:'Administração e Minha área',resolution:'Alternância na mesma sessão com os vínculos da própria conta, preservando a escolha quando há mais de um cadastro e mantendo separada a prévia administrativa.'},
 {version:'0.3.16',date:'2026-11-30',recorded:'0.3.15',context:'Energia solar',title:'Faturas pagas',resolution:'Faturas pagas em verde e em aberto em vermelho, com destaque também na consulta do investimento solar.'},
 {version:'0.3.16',date:'2026-11-30',recorded:'0.3.15',context:'Energia solar',title:'Controle de novas melhorias',resolution:'Incluídos o identificador por melhoria, a cópia conjunta das pendências e o registro de conclusão por versão, data e resultado.'},
 {version:'0.3.16',date:'2026-11-30',recorded:'0.3.15',context:'Visão geral',title:'Arredondamento das faturas',resolution:'As novas faturas mensais são arredondadas para cima e levam a diferença como desconto para a próxima fatura.'},
 {version:'0.3.16',date:'2026-11-30',recorded:'0.3.15',context:'Proprietários e lotes',title:'Bloqueio de alteração cadastral',resolution:'Cadastro completo exige autorização administrativa para uma nova edição. Os dados anteriores ficam disponíveis no histórico.'},
 {version:'0.3.16',date:'2026-11-30',recorded:'0.3.15',context:'Visão geral',title:'Data do pagamento',resolution:'A data efetiva do pagamento aparece em cada fatura que ele quitou, inclusive em pagamentos conjuntos.'},
 {version:'0.3.16',date:'2026-11-30',title:'Cadastro de convidados e limite de convites',resolution:'Familiares e demais convidados preenchem o cadastro pessoal completo com selfie 3×4. Cada cadastro tem quatro vagas de convite.'},
];

export function noteErrors(note){
 const errors=[];
 if(!note.title?.trim()||note.title.length>160)errors.push('Informe um título de até 160 caracteres.');
 if(!note.problem?.trim()||note.problem.length>6000)errors.push('Descreva o problema em até 6.000 caracteres.');
 if(!Object.hasOwn(NOTE_STATUS,note.status))errors.push('Situação inválida.');
 if([note.suggestion,note.resolution].some(t=>(t||'').length>6000))errors.push('Texto maior que 6.000 caracteres.');
 if(['done','not_possible'].includes(note.status)&&!note.resolution?.trim())errors.push('Informe o resultado ou o motivo da inviabilidade.');
 if(note.status==='done'&&!note.resolved_version?.trim())errors.push('Informe a versão em que a melhoria foi concluída.');
 return errors;
}

const pending=n=>n.status==='pending'||n.status==='in_progress';
const recentFirst=(a,b)=>(b.updated_at||'').localeCompare(a.updated_at||'');
export function noteText(n){
 return `Melhoria: ${n.title}\nNúmero da melhoria: ${n.note_number||'Não informado'}\nID da melhoria: ${n.id||'Não informado'}\nSituação: ${NOTE_STATUS[n.status]}\nVersão registrada: ${n.app_version||'Não informada'}\nTela: ${n.context||'Não informada'}\n\nProblema:\n${n.problem}\n\nAlteração desejada:\n${n.suggestion||'Não informada'}\n\nResultado / motivo:\n${n.resolution||'Ainda não registrado'}\nVersão da conclusão: ${n.resolved_version||'Não informada'}\nData da conclusão: ${n.resolved_at?.slice(0,10)||'Não informada'}`;
}
export function pendingNotesText(notes){
 return notes.filter(pending).sort(recentFirst).map(noteText).join('\n\n---\n\n');
}
export function noteReleaseUpdates(notes){
 const updates=[];
 for(const result of releaseResults){
  if(!result.id&&!result.recorded)continue;
  const matches=notes.filter(n=>result.id?n.id===result.id:n.title.trim()===result.title&&n.context===result.context&&n.app_version===result.recorded);
  if(matches.length!==1||!pending(matches[0])||matches[0].resolved_version===result.version)continue;
  const note=matches[0];
  updates.push({note,changes:{status:'done',resolution:result.resolution,resolved_version:result.version,resolved_at:result.date+'T12:00:00-03:00'}});
 }
 return updates;
}
export function notesHtml(notes,{h,fmtDate}){
 const canCopy=notes.some(pending);
 const versions=[...new Set(releaseResults.map(result=>result.version))];
 const releases=versions.map(version=>{
  const results=releaseResults.filter(result=>result.version===version);
  const date=fmtDate(results[0].date);
  return `<details class="community-item"><summary><strong>Entregas da versão ${h(version)}</strong> · ${h(date)}</summary><ul>${results.map(result=>`<li><strong>${h(result.title)}</strong><p>${h(result.resolution)}</p></li>`).join('')}</ul></details>`;
 }).join('');

 const cards=notes.slice().sort(recentFirst).map(n=>`<article data-note-id="${h(n.id)}" data-note-status="${h(n.status)}" class="community-item improvement-item status-${NOTE_COLORS[n.status]||'yellow'}"><span class="pill ${NOTE_COLORS[n.status]||'yellow'}">${h(NOTE_STATUS[n.status])}</span><h3>${n.note_number?'Nº '+h(n.note_number)+' · ':''}${h(n.title)}</h3><p class="community-text">${h(n.problem)}</p><p class="mini muted">${h(n.app_version)} • ${h(n.context)} • Registro em ${h(fmtDate(n.created_at||n.updated_at))}</p>${n.status==='done'?`<p><strong>Versão ${h(n.resolved_version)}</strong> · ${h(fmtDate(n.resolved_at||n.updated_at))}</p>`:''}<p class="community-text">${h(n.resolution||(pending(n)?'Aguardando implementação.':'Motivo ainda não registrado.'))}</p><div class="actions"><button class="btn sm outline" type="button" data-prioritize aria-pressed="false">Marcar como urgente</button><button class="btn sm outline" data-action="noteedit" data-id="${h(n.id)}">Abrir / editar</button><button class="btn sm light" data-action="notecopy" data-id="${h(n.id)}">Copiar solicitação</button><button class="btn sm outline" data-action="notedelete" data-id="${h(n.id)}">Excluir</button></div></article>`).join('');
 return `<h3>Minhas melhorias</h3><p>Anote sugestões e acompanhe o motivo da pendência ou o resultado da implementação.</p><div class="actions"><button class="btn primary" data-action="notenew">＋ Anotar melhoria</button><button class="btn outline" data-action="notecopyall" ${canCopy?'':'disabled'}>Copiar pendentes para o ChatGPT</button></div>${cards?`<div class="form-grid"><label class="field">Situação<select data-note-filter><option value="">Todas</option>${Object.entries(NOTE_STATUS).map(([id,name])=>`<option value="${id}">${h(name)}</option>`).join('')}</select></label>
 <label class="field">Prioridade neste aparelho<select data-note-priority><option value="">Todas</option><option value="high">Urgentes</option><option value="normal">Normais</option></select></label></div>
 <p class="mini muted" role="status" data-note-count></p><section data-note-list>${cards}</section>`:'<p class="note">Nenhuma melhoria anotada nesta conta.</p>'}${releases}`;
}

export function bindNoteFilters(dialog,account){
 const list=dialog?.querySelector('[data-note-list]');
 if(!list)return;
 const key='pontal-notes-urgent:'+account,rows=[...list.children],status=dialog.querySelector('[data-note-filter]'),priority=dialog.querySelector('[data-note-priority]');
 let urgent=new Set(),persistent=true;
 try{urgent=new Set(JSON.parse(localStorage.getItem(key)||'[]'));}catch{persistent=false;}
 function apply(){
  let count=0;
  for(const row of [...rows].sort((a,b)=>Number(urgent.has(b.dataset.noteId))-Number(urgent.has(a.dataset.noteId)))){
   const high=urgent.has(row.dataset.noteId),toggle=row.querySelector('[data-prioritize]');
   toggle.setAttribute('aria-pressed',String(high));
   toggle.textContent=high?'Urgente · retirar prioridade':'Marcar como urgente';
   row.hidden=!!((status.value&&status.value!==row.dataset.noteStatus)||(priority.value&&priority.value!==(high?'high':'normal')));
   if(!row.hidden)count++;
   list.append(row);
  }
  dialog.querySelector('[data-note-count]').textContent=(count?count+' de '+rows.length+' melhorias.':'Nenhuma melhoria com esses filtros.')+(persistent?'':' A prioridade vale só nesta tela.');
 }
 for(const row of rows)row.querySelector('[data-prioritize]').onclick=event=>{
  const id=row.dataset.noteId,control=event.currentTarget;
  if(urgent.has(id))urgent.delete(id);else urgent.add(id);
  try{localStorage.setItem(key,JSON.stringify([...urgent]));}catch{persistent=false;}
  apply();
  (row.hidden?priority:control).focus({preventScroll:true});
 };
 status.onchange=priority.onchange=apply;
 apply();
}
