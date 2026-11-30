# Carteirinha e identidade visual — 0.3.13

O servidor emite a carteirinha exclusivamente para auth.uid(), sem aceitar uma identidade-alvo. A tabela e a função interna não concedem acesso direto a anon/authenticated. Cadastro completo e arquivos privados existentes são pré-condições; lotes vêm dos vínculos ativos atuais. Nome, CPF, foto, lotes e tipo de vínculo compõem uma impressão SHA-256. Mudanças invalidam imediatamente o código público antigo; a próxima emissão mantém o número e troca o token UUID. Não há dependência de débitos ou pagamentos.

Consulta pública recebe somente o token aleatório e retorna validade, número, emissão e momento da consulta. A página não reutiliza sessão de usuário, não persiste dados, retira o fragmento da URL e evita cache das consultas. Falha ou perda de conexão não confirmam validade. A prévia administrativa não renderiza carteirinha nem CPF.

As três artes de aplicação têm PNG mestre com nome estável. O build converte formatos e tamanhos com Pillow, preservando as artes; o ícone maskable tem espaço interno próprio e fundo até a borda. A abertura e o cabeçalho usam WebP otimizado; a canoa aparece na página pública de boas-vindas e no cadastro inicial. O código do convite não é colocado na URL pública. A prévia offline incorpora os arquivos necessários, sem depender de imagens externas.

Rollback da interface: voltar ao commit 0.3.12 e trocar o cache da PWA. A migração é aditiva e pode permanecer sem uso; não apagar faturas, perfis ou histórico para reverter a interface. O backup privado `antes_0_3_13_20261130` preserva o estado anterior. Se carteirinhas já tiverem sido emitidas, conservar seus registros e invalidar a consulta conforme a decisão administrativa.

# Revisão 0.3.6

Anotações usam RLS por auth.uid + is_admin, sem auditoria compartilhada que exponha o conteúdo privado. Conclusão exige versão e motivo. Prévias são projeções do mesmo calculate/monthlyReport usado no fechamento, publicadas via RPC administrativa com validação da fotografia de origem e bloqueio de tabelas. RLS limita own_calculation à família vinculada e ativa. Nenhuma tabela-fonte privada é liberada ao condômino. Gatilhos removem prévias ao mudar a origem; o RPC não emite fatura. Exclusão usa identidade exata do teste, integridade referencial, saldo zero, ausência de dependências e auditoria. O migrador não apaga histórico financeiro para contornar vínculos.

# Decisões 0.3.5

Reabertura apenas sem dependências detectadas. Arquivo íntegro do período e faturas anteriores em month_reopen_events (consulta administrativa), remoção das faturas do razão ativo e nova conferência obrigatória. Trigger aceita a passagem somente da função privilegiada, sob lock e contexto local; chamadas do papel authenticated com variável forjada continuam bloqueadas. Pagamentos sem alocação por fatura são tratados conservadoramente. IDs arquivados não podem ser reutilizados.

Documentos do condomínio, mês e investimento usam community_items com contexto, competência, tipo, publicação e caminho privado. Um arquivo por publicação, várias publicações. Membros ativos leem somente publicados; armazenamento exige correspondência exata a uma publicação visível. Links temporários, sem cache de arquivos privados. Arquivos substituídos deixam de ter publicação ativa e são preservados para recuperação administrativa.

Passkeys usam a API nativa do SDK Supabase já incluído, com opt-in experimental no cliente. Registro exige sessão; login só é aceito com sessão/usuário retornados pelo servidor. Cancelamento e provedor desabilitado têm orientação legível. Nenhuma biometria ou senha adicional é armazenada pelo app. O sistema não cria um cadeado local fictício por localStorage. A ativação remota e teste físico são tarefas de implantação.

# Decisões técnicas 0.3.1

- Base: preparação local 0.3.0 consolidada, preservada em diretório separado; origem inicial no ZIP fornecido pelo usuário.
- Motor financeiro determinístico em finance.js; regras por competência em rateios.js; interface de regras em admin-config.js; primeiro acesso em acesso.js.
- As regras individuais são registros temporais, não um atributo deduzido da taxa. Cotas são pesos explícitos; um responsável é contado uma vez por grupo.
- Dados reais não integram o código público. Importação privada tem lote identificável, validação administrativa, transação e auditoria; nomes e titularidade existentes não são reatribuídos silenciosamente.
- Primeiro acesso utiliza e-mail/senha do provedor e convite privado aleatório de 256 bits. O banco armazena hash SHA-256 do convite. A utilização exige sessão com e-mail confirmado, é única e não atribui papel administrativo.
- RLS separa administradores e responsáveis. Faturas individuais guardam somente sua própria regra; o mapa completo dos grupos fica na competência administrativa.
- Fechamento compara a fotografia de dados conferida com a origem atual e grava mês/faturas na mesma transação. Regras e emissão usam bloqueio transacional; inconsistência aborta a operação.
- A importação pelo SQL Editor também admite o proprietário de banco postgres sem SET ROLE nem JWT. A API autenticada de condôminos não tem essa condição. A operação pelo SQL Editor fica identificada sem inventar autoria de um usuário de aplicação.
- A execução local de SQL usa PostgreSQL/PGlite com auth e storage simulados. Não substitui conferir e-mails, usuários e políticas adicionais que já existam no projeto real.


## 0.3.2 — transparência, relatórios e atualização

O condômino não recebe SELECT de períodos, despesas, regras ou medidores alheios. `pontal_month_reports()` é uma projeção explicitamente selecionada, sem IDs, nomes ou saldos individuais; exige usuário autenticado e fatura própria em mês encerrado. Grupos usam a fotografia da regra do fechamento. Extras preservam descrição, modalidade, quantidade de participantes e cotas; motivos privados e listas de destinatários ficam fora da projeção. Faturas próprias conservam parcelas e critérios. Totais são agregados das faturas emitidas. Campos novos de data são opcionais e não são inventados.

Cache por versão, cache-first para os arquivos estáticos do conjunto; somente a mensagem ACTIVATE_UPDATE permite pular a espera. Uma janela avisa ao receber mudança de controlador e preserva formulário não salvo até decisão do usuário. A primeira passagem de uma instalação anterior à 0.3.2 deve ser conferida com todas as janelas antigas fechadas. Migrações precisam preceder o front-end e ser compatíveis com sessões antigas.

Planilha geral usa uma linha por responsabilidade financeira, com lotes agrupados e rubricas extra dinâmicas. Posição financeira atual e total da emissão são colunas distintas. Excel grava células numéricas; CSV usa separador ponto e vírgula, decimal brasileiro e neutralização de fórmulas em texto. Impressão da planilha ampla usa paisagem; relatórios compactos atendem A4.


## 0.3.3 — barra lateral

Rodapé em position:absolute pode interceptar links quando o conteúdo da navegação excede a altura disponível. A barra lateral agora ocupa a altura dinâmica da janela, em fluxo flexível. A marca e a identificação têm espaço reservado; somente a lista de menus rola. O rodapé usa position:static. A alteração é limitada à apresentação em tela de computador. Banco, permissões e regras financeiras mantidos; a verificação de capacidades aceita o banco 0.3.2. Cache com identificador v033 permite atualizar as instalações existentes.

A renderização ajusta somente a rolagem interna do menu para manter a opção ativa visível; não desloca a página.

## Simplicidade e flexibilidade

Adotar fluxos curtos, reutilizar recursos existentes e oferecer padrões editáveis quando couber. Exemplos: dia 20 do mês seguinte à competência como vencimento padrão, ajustável antes da emissão, e uma cota solar por responsável financeiro participante, com vínculo aos lotes correspondentes.

## Relatórios de conferência — 0.3.11

`conferencia-totais.js` usa `calculate` em rascunhos e `financial_snapshot.transparency` com as faturas emitidas em meses fechados. Não recorre ao cadastro corrente para substituir leituras ou cotas históricas ausentes. As ausências ficam explícitas.

A água e a energia do caseiro permanecem na rubrica conjunta original. A separação no relatório é uma memória pelas cotas gravadas, acompanhada da diferença entre as duas parcelas e a cobrança conjunta, inclusive os centavos. Um ajuste total diferente de zero deve ser investigado. Totais separam movimentos internos das cobranças finais.

Exportação mantém a API dos relatórios existentes e acrescenta seções, com abas adicionais no Excel. Telas usam contêiner de rolagem com cabeçalho e total fixos; impressão elimina o limite de altura e repete o cabeçalho por página. Não há modificação de esquema ou permissões.

## Saldos e Estatuto — 0.3.12

saldos.js centraliza movimentos assinados e alocação em centavos pelo mês mais antigo. A tabela payment_adjustments mantém eventos imutáveis ligados ao depósito original. A RPC bloqueia falta de justificativa, excesso de devolução, duplicidade, alterações retroativas na ordem de ajustes e acesso não administrativo. SELECT respeita os vínculos do responsável.

As fotografias das fontes financeiras incluem os ajustes, tanto na emissão quanto no Conselho. A área pessoal administrativa recebe apenas os ajustes de seus vínculos. Alterações de saldos continuam auditadas e as faturas antigas não são reescritas.

O Estatuto, seu PDF e a identificação da revisão são gerados a partir do mesmo HTML. Novas consultas usam o novo identificador; registros de votação anteriores não são alterados. Art. 39-A é procedimento condicionado à legislação aplicável, sem veto discricionário à alienação nem coerção ilícita por serviço essencial. Referências: Lei 4.591/1964, art. 4º; Lei 7.433/1985, art. 2º, §2º; TJDFT, Acórdão 1031975 (serviço essencial e cobrança condominial).


## Complementos da 0.3.12 — mandatos, competência e fotos

A tabela histórica de mandatos passa a identificar `syndic`, `council` e registros `legacy`. Os novos registros usam intervalos [1º/1, 1º/1 de dois anos depois), mostrados ao usuário até 31/12. RPC transacional serializa o cadastro e verifica alternância e sobreposição por órgão. A revisão mensal usa exclusivamente o mandato independente do Conselho; a conferência exclui a conta do síndico vigente, preservada a habilitação técnica expressa.

Correção pontual separada do instalador: origem em rascunho, destino ausente e ausência de documentos posteriores são pré-condições. Leituras e regras com início em novembro passam a outubro. Comparação do antes/depois exige igualdade dos valores e da planilha fora de competência/vencimento. Registro privado permite conferir e planejar reversão. Repetição não altera dados. Não reimportar dados antigos nem desfazer a competência já corrigida ao reinstalar a estrutura.

Etapa de cadastro completo na interface depende de consulta autenticada ao perfil a cada entrada; bloqueio vale também à conta administrativa que possui cadastro próprio. CPF e nome são validados antes do upload e no banco. Cada foto é JPEG compactada, vinculada ao usuário, com leitura própria ou administrativa autorizada; listagem de fotos para a administração não inclui CPF/telefone. O primeiro uso de uma conta ainda sem convite continua direcionado ao vínculo. As regras de autorização do banco continuam valendo para cada cadastro.

Rollback: conservar o commit e a estrutura anterior. Não retornar apenas a interface 0.3.11 após cadastrar mandatos independentes ou usar estornos, pois essas funções dependem da interface atual. Reversão de dados exige inspeção do arquivo privado da operação e ausência de novos fatos; não executar desfazimento genérico.
