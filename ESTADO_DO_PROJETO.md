## 0.3.145 · Melhoria 205 · Vista da proa no lago de Serra da Mesa · 02/01/2027

Em Mais → Vida no Pontal → Navegação de barco, toque em Vista da proa. A simulação permite girar a vista e comparar quatro posições. Usar GPS mostra a posição do aparelho na imagem de satélite em um trecho de 7 × 5,4 km. Sobre a água mapeada, a visão acompanha o deslocamento ou a bússola opcional e permite ajuste manual. A vista é uma referência visual aproximada, sem indicação de profundidade, obstáculos ou rota segura. A comparação com o horizonte no lago ainda depende de teste em campo.

## 0.3.144 · Melhoria 204 · Relógio da bomba entre os lotes 1 e 2 · 02/01/2027

A ronda começa na casa do caseiro. Depois de água e energia do lote 1, o próximo ponto é o relógio da bomba, seguido pelo lote 2 e pelos demais lotes. A lista pula os medidores já fotografados e permite escolher outro local.

## 0.3.143 · Melhorias 202 e 203 · Foto e voz na ronda · 02/01/2027

Com a versão nova, o toque em Fotografar água ou Fotografar energia já pede a primeira orientação ao celular. Use “Ouvir de novo” para repetir. Toque em “Fotografar visor” mesmo com um aviso de foco. Confira o lote e os números e salve ou toque em “Tirar outra foto”.

## 0.3.142 · Melhoria 201 · Ronda por lote e reabertura sem internet · 02/01/2027

Em Leituras ou no fechamento em rascunho, abra Fotografar medidores. A gestão inicia a ronda por lote e toca em Fazer leituras. A conta do caseiro vai direto à coleta. Em cada aparelho, use o ícone habitual e aguarde “Ronda pronta sem internet” antes de sair da área com sinal. A casa do caseiro vem antes dos lotes. Com a conexão de volta, mantenha a coleta aberta e confira a fila de fotos, séries e ausências.

## Portal 1.2.2 · Melhoria 200 · Navegação no celular · 01/01/2027

O menu, a galeria, o passeio 3D, as fichas e o formulário de lembranças abrem mesmo quando falha a transferência de scripts externos. Para conferir a versão, procure a meta pontal-versao em portal/index.html. O aplicativo segue na versão 0.3.141. A validação no iPhone físico ainda está pendente.

## Portal 1.2.1 · Condições do dia · 01/01/2027

Hoje no Pontal e Pesca e Lua iniciam na própria página, mesmo se a configuração do aplicativo ou outros scripts não abrirem. A consulta tem prazo de oito segundos por tentativa, uma nova tentativa automática em caso de falha e o botão Tentar novamente. O aplicativo continua em 0.3.141. Ainda é preciso validar no iPhone físico em que a falha apareceu.

## 0.3.141 · Melhoria 199 · Trilha GPS e pontos privados de pesca

Vida no Pontal → Navegação de barco → Registrar saída. A opção “Gravar trajeto por GPS” começa desligada. “Somente eu” permite gravar sem indicar contatos. “Marcar ponto de pesca” guarda o nome e o local. “Voltar pela trilha” mostra o caminho de ida ao contrário. “Já voltei” encerra o passeio.

No caderno de pesca, abra “Meus trajetos” ou “Meus pontos de pesca” e use “Ver ponto e caminho”. Ative “Ver minha posição” se quiser se localizar em uma nova visita. O histórico é privado na conta e na instalação usada. Limpar os dados do aparelho pode apagá-lo. O plano de saída exige internet. A gravação local pode continuar sem rede com o app aberto. Confira a confirmação de volta depois de reconectar.

O compartilhamento opcional é consultado na mesma tela pelos contatos selecionados. A gravação em campo no lago e a precisão do aparelho continuam sujeitas a validação prática.

## 0.3.140 · Melhoria 196 · Recebimento conjunto e saldo credor

Em Caixa → Recebimentos → Registrar recebimento, informe o total do depósito e confira as faturas. Se houver saldo da cota, a opção “Incluir energia solar” permite quitar a cota ou informar uma parcela. A previsão separa as faturas, o investimento e o crédito. Em Recebimentos, o botão “Recibo e anexo” abre o comprovante unificado. Pagamentos exclusivos de energia solar continuam em Caixa → Controles → Energia solar.

O crédito atual aparece na ficha, no extrato, nas faturas e nos relatórios administrativos. O extrato individual fica restrito à conta consultada. Nos resumos coletivos a informação é agregada. As imagens de cobrança para o grupo continuam sem créditos individuais.

## Portal 1.1.0 · Melhoria 198 · 30/12/2026

O portal público em `/portal/` ganhou o Guia do Cerrado, Pesca e Lua e prévia no Livro de visitas. As entrevistas e a câmera continuam para o futuro. Ver [PORTAL.md](PORTAL.md) para os acessos e a validação pendente em aparelho físico.

## 0.3.139 · Melhorias 192, 194 e 195 · Mapa, passeio e acesso ao Pontal

A administração acompanha os cadastros em Pessoas e no Mapa dos lotes. Casa identifica construção e poste identifica terreno sem casa. O desenho de dia, a iluminação à noite e o texto na ficha representam o cadastro no aplicativo. O mapa comunitário usa a consulta de moradores já existente, sem indicadores administrativos.

A vista 3D abre de frente para o lago quando nenhum lote está selecionado. Em Passear, a câmera percorre a via do croqui. A busca leva à frente do lote. A maquete acompanha a luz do aplicativo e permite escolher Dia, Pôr do sol ou Noite. Os moradores com acesso veem as construções e os postes com iluminação uniforme. A migração 20261230060000 acrescenta somente o campo built à consulta do mapa de moradores.

Como chegar oferece o ponto do condomínio e a rota para visitas. Permanecem para avaliação futura as fotos panorâmicas, a conferência do ponto exato da entrada e qualquer recurso voluntário de presença.

## 0.3.138 · Melhoria 193 · Devolução da ficha ao morador

A administração pode pedir ao morador que corrija uma ou mais partes da ficha. A opção fica em Conferir cadastros e também em Pessoas → Dados, edição e histórico, inclusive nas fichas já conferidas. Acompanhe em Aguardando correção. O reenvio volta à fila e exige outra conferência. Para ativar, aplicar a migração 20261229184845 após cadastro_unificado_133.sql e publicar o aplicativo antes do primeiro pedido.

## 0.3.137 · Melhoria 191 · Data do Pix e acerto dos pagamentos em atraso

A versão 0.3.137 leva a data prevista ao Pix individual, à seleção de faturas e ao PDF. A baixa usa o crédito bancário conferido pela administração e reserva as diferenças por origem. A programação de 21/01/2027 continua vinculada à configuração anterior. Esta entrega não ativa nem desativa a regra, não formaliza deliberações, não emite faturas nem altera movimentos. O documento de Estatuto disponível é uma proposta. Conferir a ata, a regra de imputação, o tratamento dos saldos anteriores e a vigência com a administração antes da cobrança.

## 0.3.136 · Melhoria 190 · Encargos por atraso · Publicada em 28/12/2026

A [revisão 49](https://github.com/PontalSerra/condominio-serra-da-mesa/pull/49) foi publicada no [GitHub Pages](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52277697601). Confirmados no banco o agendamento para 21/01/2027 e a ausência de encargos antes dessa data. A administração encontra a simulação em Configurações → Encargos por atraso. Os índices serão buscados pelo SIDRA a partir de fevereiro, começando por janeiro. A autorização administrativa para a programação foi informada em 28/12/2026. O registro técnico não certifica uma assembleia.

## 0.3.135 · Melhoria 189 · Impressão de faturas em aberto · Publicada em 28/12/2026

Em Início → Faturas e Pix, a administração escolhe o responsável e as faturas com saldo em aberto. Em Preparar para imprimir ou enviar, a opção Imprimir fatura consolidada reúne os meses selecionados em uma página. Para imprimir com um único QR Code, usar Fatura e Pix. A consulta de faturas anteriores continua em Enviar faturas e no histórico do morador.

A [revisão 48](https://github.com/PontalSerra/condominio-serra-da-mesa/pull/48) foi publicada pelo [GitHub Pages nº 178](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52272079302) na revisão 942a978. Os arquivos do site oficial e do cache da 0.3.135 foram conferidos. O Controle de Melhorias registra a conclusão da melhoria 189.

## 0.3.134 · Melhoria 188 · Agendamento de avisos

Em Avisos → Novo aviso, a administração pode programar a publicação. A data inicial vem preenchida com o dia de Brasília. O campo Destaque até é opcional. Após esse dia, apenas o histórico do mural mantém o aviso e os destinatários originais. A implantação requer a migração supabase/avisos_agendados_134.sql antes da interface.

## 0.3.133 · Cadastro unificado de pessoas e lotes · Publicada em 27/12/2026

A [revisão 46](https://github.com/PontalSerra/condominio-serra-da-mesa/pull/46) foi liberada para todos os perfis na [publicação nº 175](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52184412191), revisão d9c0cce. Permanecem os limites de acesso de cada perfil. O aplicativo oficial confirmou a versão 0.3.133 após Mais → Verificar atualização.

A migração cadastro_unificado_133 foi aplicada. Em transação somente de leitura foram verificados bloqueio para conta comum, autorização do administrador e recusa de vínculo incorreto. A consulta anônima permanece bloqueada e o gatilho de auditoria dos lotes está ativo. A comparação de 12 tabelas antes e depois confirmou a preservação dos dados cadastrais e financeiros.

No ambiente oficial, a administração localizou pela busca numérica a ficha com dois lotes, conferiu a distinção entre lote construído e vazio e abriu o detalhe com Editar lote. O retorno restaurou a ficha conjunta. Sem edição de dados reais. A verificação em aparelhos físicos continua separada.

## 0.3.132 · Revisão da usabilidade · Publicada em 27/12/2026

Melhoria 94 · Retomados os 47 itens da fase 5.3 que pediam ajuste ou comprovação. Os quatro ajustes iniciados nas versões 0.3.130 e 0.3.131 foram preservados. A interface foi revista do cadastro à ronda e ao fechamento. Ver [matriz dos 130 critérios](AUDITORIA_USABILIDADE_0_3_132.md). As verificações em celulares, no condomínio e em serviços externos continuam separadas.

A [revisão 45](https://github.com/PontalSerra/condominio-serra-da-mesa/pull/45) foi publicada na [execução nº 173 do GitHub Pages](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52113692133), revisão 9ab6840. O painel técnico online e Mais → Verificar atualização confirmaram a versão 0.3.132. Em Mais, buscar “convite” retornou Pessoas no perfil administrativo. Nenhum convite foi emitido ou revogado.

## 0.3.131 · Pontal em 2150 e busca de convites · Publicada em 27/12/2026

Aprovada a nova arte do tema Futurístico para a versão 0.3.131. A canoa voa rente ao lago, com o androide pescando um tucunaré. A paisagem acompanha a iluminação escolhida em A+ ou Mais. As duas iluminações foram conferidas no aplicativo publicado.

A [revisão 44](https://github.com/PontalSerra/condominio-serra-da-mesa/pull/44) foi publicada no [GitHub Pages nº 171](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52100529283), versão `5457631`. Na revisão do critério 04.3, a busca em Início e Mais também reconhece “adicionar familiar” e expressões semelhantes. A administração chega a Pessoas e o morador com permissão chega a Meu cadastro. O resultado da busca não gera convites.

## 0.3.130 · Temas e prioridades da fase 5.3 · Publicada em 27/12/2026

A [revisão 43](https://github.com/PontalSerra/condominio-serra-da-mesa/pull/43) foi integrada em `a0c83e5`. O [GitHub Pages nº 169](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52097782548) publicou a versão 0.3.130. O painel online e o comando **Mais → Verificar atualização** confirmaram essa versão.

As melhorias 186 e 187 separam Tema e Iluminação em A+, Mais → Tela e som e na ronda. A iluminação padrão acompanha o nascer e o pôr do sol no Pontal. Há seis temas, incluindo Futurístico, todos com opções diurna e noturna.

A etapa após a auditoria da melhoria 94 avança em quatro critérios. A busca por convite respeita o perfil (04.3). Antes de gerar o convite, a tela informa quem recebe a cobrança e quem representa o grupo na votação (12.3). A importação confere as leituras e pede autorização para substituições (18.4). Na ronda, a série já cadastrada permite confirmar uma foto sem identificação (24.3). A avaliação com moradores, celulares e medidores reais continua aberta.

A busca aceita “convite” e “convidar”. A alternativa “adicionar familiar” do critério 04.3 ainda não direciona ao cadastro nesta versão. Na conferência de campo, manter separados os resultados de uso e as evidências técnicas.

As mudanças desta revisão são locais à interface, sem migração ou mudança de permissões. A publicação por si só não importa planilhas nem cadastra medidores. Para reverter, restaurar a interface e o cache da 0.3.129 preservando as preferências e a fila de cada aparelho. Os dados já confirmados pelo usuário no servidor permanecem.

## 0.3.129 · Fechamento por lote e auditoria da fase 5.3 · 27/12/2026

Melhoria 70. O relatório mensal por lote está liberado em Minha área → Mais → Relatórios → Fechamento dos lotes para titulares e coproprietários vinculados a cadastros ativos. Convidados e contas de caseiro não recebem essa permissão. A consulta não exibe nomes.

Melhoria 94. A auditoria técnica da fase 5.3 comparou os 130 critérios de 26 áreas da 0.3.127 com a 0.3.129. São 83 atendidos tecnicamente, 38 parciais e 9 a verificar. A validação em campo continua aberta. Priorizar a apresentação de responsáveis no convite, a conferência de leituras antes de importar e a alternativa para o medidor já vinculado quando a foto falha.

## 0.3.129 · Fase 5.2 publicada em 27/12/2026

A [revisão 42](https://github.com/PontalSerra/condominio-serra-da-mesa/pull/42) foi integrada em `4d33e44` e [publicada no GitHub Pages](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52050918892). A versão 0.3.129 foi conferida no endereço oficial, com acesso ao painel de prioridades, à Central de Relatórios por assunto e ao ajuste de letra e tema.

Melhoria 185 publicada. O tema Retrô é opcional e fica salvo neste aparelho. No Início, toque em A+ para ajustar a letra e o tema. Também é possível buscar “retrô” ou “vintage” e usar Mais → Tela e som. Nenhuma escolha anterior muda. Em 27/12, a revisão de acessibilidade corrigiu casos de ampliação e navegação por teclado. A prévia privada do visual usa exemplos fictícios sem ligação com o banco ou pagamentos. Falta experimentar com moradores em aparelhos reais.

A fase 5.2 da melhoria 94 e a identificação de medidores individuais da melhoria 184 foram publicadas. O painel destaca até três prioridades, o Conselho vê a versão a conferir e a ronda permite confirmar a série do medidor pela foto.

A primeira ronda ainda exige configurar os medidores físicos. Em Leituras, entre na ronda por foto e toque em Começar cadastro. Confira cada posição de água e energia, inclusive em lotes vazios, e os medidores comuns. Só marque ausências confirmadas. O cadastro guiado sugere o próximo local e gera o código da etiqueta. A série dos medidores individuais pode ficar para a primeira foto. Para troca de aparelho, aposente o cadastro antigo e registre o novo.

Migração supabase/migracao_v0_3_129_medidores.sql já aplicada. A publicação não cadastrou medidores, não abriu rondas e não aplicou leituras. A prova de campo e a avaliação com moradores ocorrerão durante o uso. Para reverter a interface, restaurar o pacote 0.3.128 e seu cache anterior, preservando a fila em cada celular. As funções adicionais são compatíveis com a interface anterior. Não apagar séries registradas nem limpar o armazenamento de um coletor com fotos pendentes.

## 0.3.128 · Fase 5 de usabilidade (publicada em 26/12/2026)

A [revisão 41](https://github.com/PontalSerra/condominio-serra-da-mesa/pull/41) foi integrada em `d05e464` e publicada no [GitHub Pages](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52030754779). A migração de foto obrigatória foi aplicada e conferida. Preservados os anúncios antigos, as permissões e as regras financeiras.

A melhoria nº 94 acompanha o primeiro uso por perfil. A entrada direta, a busca, o mapa, a consulta de faturas, os recibos e a atualização foram testados em navegador. A avaliação de facilidade e satisfação com moradores continua aberta. Ver TESTES_DE_HOMOLOGACAO.md para o roteiro. Permanecem a verificação em aparelhos físicos, o compartilhamento nativo e o risco de duas pessoas registrarem a mesma despesa simultaneamente em aparelhos diferentes.

## 0.3.127 · Avisos e envio de faturas (melhoria 186 — publicada em 26/12/2026)

Primeira entrega da fase 4. Na administração, Mais → Avisos começa por Novo aviso. O envio individual fica na fatura. O envio por competência fica em Fechamento → Enviar faturas. A consulta do morador continua somente para leitura. Revisão visual iniciada nos botões e formulários de uso comum. Sem migração. Publicação autorizada e concluída no GitHub Pages #162, após a aprovação de 400 testes e dos três roteiros de navegador no fluxo #61.

## 0.3.126 · Instalação, mapa, busca e Pix (melhoria 185 — publicada em 24/12/2026)

Terceira etapa da avaliação do primeiro uso. O cadastro distingue gravação de instalação e oferece retomada. Acesso ao mapa no Início, localização por lote, nome ou rancho, busca compartilhada, Pix com total e recibo na fatura paga. Sem migração. Publicação autorizada após os testes e confirmada no GitHub Pages #160.

## 0.3.125 · Primeiro acesso e convite (melhoria 184 — publicada em 24/12/2026)

Segundo incremento da avaliação «O primeiro uso do Pontal» (24/12): publicação autorizada e concluída pelo GitHub Pages #158. O convite individual e primeiro acesso apresentam a mesma lista do que separar, incluindo documento frente/verso e foto. O guia HTML/PDF foi atualizado. Cadastro e redefinição de senha não exigem 12 caracteres nem combinação adicional na interface; a configuração efetiva do Supabase Auth ainda precisa ser conferida no painel autenticado (configuração do servidor inalterada). Retorno do e-mail evita redigitar quando a conta é conhecida; preserva o convite e as permissões. Identificação visual das etapas pessoais, documento e rancho, miniaturas identificadas e substituição de um lado da foto. Próxima fase: mapa, pesquisa e Pix. Recursos guardados permanecem intocados.

## 0.3.124 · Usabilidade financeira (melhoria 183 — publicada 24/12/2026)

Primeiro incremento da avaliação «O primeiro uso do Pontal» (24/12). Publicada após autorização de Fábio, implantação GitHub Pages #153 concluída com sucesso, sem migração: identificação do balancete gerencial, confirmação do intervalo de movimentos e distinção da posição das pendências, imagem de inadimplência no painel móvel e previsão de abatimentos no recebimento. Demais etapas de usabilidade permanecem pendentes. Recursos guardados (Pontal Conecta, caronas, notícias etc.) excluídos do escopo por solicitação expressa do administrador.

## 0.3.123 · Recibo único e emissão independente

Correção da melhoria 182, versão 0.3.123. Resolvido o fluxo que dependia de load() geral e falhava se finance_entries não carregasse. A consulta de recibo usa exclusivamente os dados do titular, faturas, recebimentos, estornos, vínculos históricos, transferências e retificação; consulta de assinatura existente. A nova baixa atualiza o estado local desse titular, sem alterações em dados de produção. Nenhuma migração.

## 0.3.122 · Recibo de quitação no recebimento

Melhoria 182. Correção preparada na versão 0.3.122, sem alterações no Supabase nem nos lançamentos. No recibo imediato e histórico, o documento de quitação usa o gerador oficial de fatura. Homologação automatizada isolada realizada; conferência física no iPhone e validação conectada em produção permanecem pendentes.

## 0.3.121 · Lotes de mesma titularidade no mapa

Melhoria 181. Agrupamento visual baseado no conjunto exato de titulares ativos do cadastro, sem depender de nomes. Lotes subdivididos de proprietários diferentes preservam suas fichas. O acesso comunitário continua disponível aos condôminos e convidados vinculados, incluindo o atalho dos destaques.

## 0.3.120 · Mapa dos lotes em destaque

Melhoria 180. Mapa dos lotes incluído no cadastro de destaques e na lista de destinos aceitos pelo banco. A consulta continua disponível para titulares, coproprietários, convidados vinculados e administração, sem limitação por lote; não expõe dados financeiros ou documentos privados. Datas e mensagens são escolhidas pela administração.

## 0.3.117 · Mapa dos lotes e identificação ampliada

Melhoria 178. Consulta comunitária separada do cadastro de lotes administrativo. O croqui original e documentos permanecem privados. Cadastro administrativo mantém seus controles e recebe a mesma visualização ampliada de foto; números subdivididos são mantidos, indicando que sua divisa não está desenhada.

## 0.3.116 · Fotos e comentários na Vida no Pontal

Melhoria 177. Avisos da comunidade e indicações de profissionais passam a apresentar comentários; visitas privadas, ocorrências, aniversários, navegação de barco e recursos guardados preservam a sua finalidade e regras de acesso. Migração de fotos/comentários e testes isolados preparados; conferir uso no iPhone físico após atualização.

## 0.3.115 · Transparência por mais dois segundos após o vídeo

Melhoria 176. O vídeo de entrada e a opção Assistir preservam a imagem do tucunaré por mais dois segundos após o fim do áudio. O menu aparece gradualmente, inclusive com redução de movimento. Resta conferir em iPhone físico.

## 0.3.114 · Entrada sem repetição na primeira instalação

Melhoria 175. A versão 0.3.114 preserva a abertura da 0.3.113 com o chamado de gaivota antes do salto e a transição de 3 segundos. Corrigida a repetição da entrada na primeira instalação. A conferência no iPhone físico segue pendente.

## 0.3.113 · Transição do tucunaré para o menu

Melhoria 174. Versão de origem 0.3.112. Foram comparadas a ondulação de 720 ms e alternativas com transparência de 2 e 3 s. Foi aprovada a transparência de 3 s. A foto do lago e o botão “Toque para entrar” foram preservados. O toque inicia o som ambiente com uma gaivota ao longe antes do salto do peixe. Manter a confirmação no iPhone físico como pendência da homologação.

## 0.3.112 · Boas-vindas sobre o lago

Melhoria 173. Na abertura com sessão, tocar na foto para iniciar o vídeo com áudio ou em Pular para acessar diretamente. A entrada sem rede e o modo de economia de dados continuam sem vídeo automático. Pendente a conferência em iPhone físico.

## 0.3.111 · Som nos vídeos de entrada e saída

Melhoria 172. Em Mais → Tela e som, Som do vídeo aparece marcado para todos. A entrada, a saída e a opção Assistir começam com áudio quando permitido. Se o aparelho exigir um toque, use Ativar som ou Reproduzir com som. Silenciar vale para a cena atual.

## 0.3.110 · Vídeo de entrada e saída para todos

Melhoria 171. Vídeo na entrada e na saída aparece marcado para todos em Mais → Tela e som, sem ajuste individual. Assistir continua disponível. Pular encerra apenas a cena em exibição. A saída é reproduzida ao desconectar a conta. Os aparelhos precisam carregar esta versão para usar a regra comum.

## 0.3.109 · Reprodução do tucunaré no celular

Melhoria 170. Em Mais → Tela e som, use Assistir ou marque Vídeo na entrada e na saída. O controle informa quando a redução de movimento, a economia de dados ou uma demora no carregamento impediu a reprodução. O aviso inicial continua disponível após o vídeo. No iPhone, use Ativar som durante a cena.

## 0.3.108 · Vídeo ao reabrir o Pontal

Melhoria 169. Na conta conectada, a atualização e a retomada pelo ícone também podem mostrar a entrada. Para evitar repetições, o retorno do segundo plano respeita um intervalo de 30 segundos desde o início do vídeo anterior. Se o aparelho bloquear a reprodução automática, toque em Reproduzir vídeo.

## 0.3.107 · Tucunaré na entrada e na saída

Melhoria 168. A fisgada aparece ao entrar ou abrir o aplicativo com sessão lembrada. A fuga aparece ao sair da conta, depois da desconexão. Cada cena dura cerca de cinco segundos. Os controles de som e Pular ficam na própria cena.

## 0.3.106 · Divisão do saldo bancário

Melhoria 167. Em Caixa → Controles → Conta bancária, toque em Férias e 13º ou Energia solar para ajustar o valor ou consultar o histórico mensal. O saldo comum é calculado por diferença. Nenhuma movimentação bancária é executada pelo aplicativo.

## 0.3.105 · Baixa de reservas vinculada a despesas pagas

Melhoria 166. O painel e o relatório de reservas mostram o valor utilizado, a despesa já paga e o motivo informado pela administração. O próximo fechamento acumula a nova competência sobre o saldo remanescente.

## 0.3.103 · Conferência do Conselho Fiscal e liberação do fechamento

Melhoria 165. Em Fechamento → Conselho Fiscal, envie a planilha e consulte as aprovações na mesma etapa. O fechamento vincula a versão aprovada ao histórico. A administração precisa vincular as três contas ao mandato vigente em Gestão antes do primeiro fechamento sujeito à regra.

## 0.3.102 · Carimbo de quitação na fatura individual

Melhoria 164. A nova apresentação aparece ao gerar novamente o PDF individual. Os nomes e as cores são configurados em área privada do banco. Históricos sem vínculo com recebimento identificado preservam a ausência do identificador ou da assinatura.

## 0.3.101 · Tela de acesso e preferência de tema

Melhorias 162 e 163. Mantidos os ícones e endereços anteriores. As configurações de tema ficam na própria instalação, em Mais → Tela e som. A prévia alternativa do Safari continua pendente de validação em iPhone.

## 0.3.100 · Tucunaré sobre o lago

Melhoria 160. Em Mais → Configurações → Identidade visual → Histórico do ícone, a administração encontra as duas versões e a arte de abertura. No iPhone, abrir lago.html no Safari para adicionar um atalho pessoal. Manter o antigo até conferir o acesso.

## 0.3.99 · Identidade visual e 1ª revisão do ícone

Melhoria 159. A administração encontra o manual, os arquivos editáveis e o histórico do ícone em Mais → Configurações → Identidade visual. O fundo escuro identifica a versão inicial e o marfim identifica a 1ª revisão. A imagem do atalho já instalado pode ser mantida pelo aparelho.

## 0.3.98 · Tucunaré nos documentos do Pontal

Melhoria 158. Faturas e recibos de registros existentes recebem a marca ao abrir, imprimir ou exportar novamente. A atualização abrange relatórios, resumos de despesas, imagens de energia solar, planilhas Excel, etiquetas da ronda, Estatuto e Guia do Morador. Para obter a marca em cópias baixadas anteriormente, gerar uma nova via.

## 0.3.97 · Papel de jornal no histórico de 2025

Melhoria 157. Faturas e despesas de 2025 recebem o fundo de papel envelhecido. O acervo usa as mesmas consultas e permissões da versão anterior. Alteração de apresentação sem migração. Para desfazer, restaurar os arquivos da versão 0.3.96 com a versão de cache correspondente.

## 0.3.96 · Faturas históricas por competência

Faturas, Relatórios e Faturas e Pix exibem o mesmo aviso histórico em 2025, em cinza. A consulta mostra apenas itens e valor da competência. Os comprovantes permanecem integrais em seção separada e os extratos continuam restritos à administração.

## 0.3.95 · Consulta unificada de faturas

Em Faturas, o histórico de 2025 segue a lista de 2026. Em Relatórios, Faturas e comprovantes individuais oferece competência e lote(s), com uma opção por grupo. Faturas e Pix mostra 2025 apenas para consulta.

## 0.3.94 · Histórico de 2025 por lote

A administração encontra o histórico de 2025 por lote em Relatórios. Condôminos consultam os lotes vinculados em Faturas. As despesas pagas permitem recuperar os documentos originais. Extratos completos ficam restritos à administração.

## 0.3.93 · Conferência do Caixa antes da abertura

Caixa → Resumo → Conferir com o extrato. Antes da abertura, a administração vê uma estimativa, os movimentos por dia e a diferença para o saldo informado. Pendente conferir o extrato atualizado e validar no celular físico.

## 0.3.92 · Documentos históricos de despesas

Despesas pagas abre trechos de documentos históricos somente ao tocar no botão. A consulta exige vínculo ativo ou administração. Os originais não são distribuídos pela interface.

## 0.3.91 · Despesas pagas do condomínio

Morador → Início → Despesas pagas do condomínio ou Mais → Despesas pagas. Administração → Caixa → Despesas pagas para anexar documentos adicionais. A consulta inclui o histórico anterior à abertura. Não substitui a conciliação bancária.

## 0.3.90 · Instalação no celular e painel de uso

Após cadastro, login ou retomada na área do morador, o Pontal reconhece o celular e oferece a instalação. Mais → Instalar aplicativo continua disponível. Painel técnico → Uso do aplicativo distingue uso confirmado, acesso sem confirmação e ausência de acesso desde 16/12/2026.

## 0.3.89 · Central de relatórios e energia solar no celular

Início administrativo → Relatórios reúne 18 relatórios em grupos abertos, memória de cálculo, acessos ao Caixa e documentos individuais. A imagem solar consulta a posição atual a cada abertura. O envio é manual.

## 0.3.88 · Uso do Pontal instalado no celular · nº 152

O indicador considera as aberturas da versão 0.3.88 em diante durante o acompanhamento temporário. Instalação não confirmada também abrange contas sem nova visita. Uma abertura anterior não comprova que o ícone continua no aparelho.

## 0.3.87 · Ícone do Pontal depois do cadastro · nº 151

No celular, o Pontal pergunta qual aparelho o morador usa após a conclusão do cadastro. O botão Instalar aplicativo também abre a escolha. O acesso à área do morador independe da instalação.

## 0.3.86 · Primeiro acesso guiado · nº 150

O link individual começa em Criar minha conta. O usuário informa o e-mail, escolhe a senha, confirma pelo e-mail e completa os dados por etapas. A entrada normal para quem já tem conta continua disponível no endereço principal.

## 0.3.85 · Tabelas e colunas no celular · nº 149

Energia solar, Caixa, Leituras, cadastros e relatórios compartilham a adaptação das tabelas. A consulta coletiva de energia solar e a lista de lotes mantêm suas fichas específicas. As regras de edição e os cálculos permanecem iguais.

## 0.3.84 · Contribuições de energia solar no celular · nº 148

Na consulta coletiva da energia solar, telas estreitas ou com letra ampliada exibem uma ficha por participante. Em telas largas com letra normal, a tabela facilita a comparação.

## 0.3.83 · Consumo e rateios no celular · nº 145 e 146

Consumo mostra cada mês num bloco com as leituras e as unidades. A explicação dos rateios identifica os valores da planilha consolidada e a parcela do morador.

## 0.3.82 · Consulta coletiva da energia solar · nº 147

Em Energia solar, a visão do condômino mostra as contribuições de todos os participantes, com cota, valor recebido e saldo. A edição continua na área administrativa.

## 0.3.81 · Registrar despesa paga · nº 144

Em Caixa → Resumo, Registrar despesa paga salva uma compra à vista com a data, valor e comprovante opcional. Para uma compra já lançada a prazo, abrir a conta e registrar o pagamento.

## 0.3.80 · Alinhamento e nome preferido · nº 143

A lista de Pessoas e a saudação de cobrança do titular usam o nome preferido mesmo com coproprietários. O cadastro financeiro identifica o campo como Nome preferido nas listas e cobranças.

## 0.3.79 · Nomes no cadastro · nº 142

Pessoas exibe o titular primeiro, o cargo junto à pessoa e os nomes em caixa alta. Os convites mantêm o texto original e ficam na ficha.

## 0.3.78 · Fotos, identificação e lotes de cobrança · nº 141

Pessoas e Lotes exibem a foto do titular. A lista e a confirmação de recebimento identificam os lotes de cobrança. A ficha mostra acessos compartilhados separadamente.

## 0.3.77 · Planta em tela inteira · nº 140

No celular, Ver no mapa abre o desenho completo na área disponível. Ver em lista volta ao cadastro.

## 0.3.76 · Planta do condomínio · nº 140

Vista administrativa em planta vetorial. O número abre a ficha, com proprietários e rancho. As referências de ocupação são pontuais e a administração ainda precisa conferir as subdivisões.

## 0.3.75 · Mapa no cadastro de lotes · nº 140

A Administração pode consultar o desenho em Pessoas → Lotes → Ver no mapa. As subdivisões do cadastro aparecem agrupadas no ponto do lote original até a conferência em campo.

## 0.3.74 · Suspensão do banner do WhatsApp

Banner do WhatsApp oficial suspenso da tela inicial até a Administração decidir retomá-lo. Outros destaques e o painel de atendimento seguem disponíveis.

## WhatsApp · Atendimento privado · v32 · 13/12/2026

O canal recebe mensagens privadas. A Meta bloqueou as respostas reais com o erro 131037. O número está conectado e o nome aparece como disponível sem análise, sem pedido de troca. Manter a melhoria nº 139 em andamento até confirmar a entrega de uma resposta nova. A Administração pode consultar as mensagens em Avisos → Acompanhar WhatsApp → Respostas a atender.

## WhatsApp · Atendente virtual · v28 · 13/12/2026

Em 13/12/2026, a função whatsapp-batch v28 passou a responder às mensagens novas no privado. O morador pode escrever “Oi”, usar os números de 1 a 6 ou fazer uma pergunta. No painel, consultar Avisos → Acompanhar WhatsApp → Respostas a atender. Os avisos de cobrança continuam pausados. As perguntas gerais têm respostas prontas. Os comprovantes, as solicitações de convite e as dúvidas individuais seguem para análise da Administração.

## 0.3.73 · WhatsApp da Administração

O destaque institucional fica na tela inicial dos moradores e da administração de 13/12/2026 até o fim de 13/02/2027, no horário de Brasília. O calendário é fixo nesta versão, separado do cadastro de destaques internos.

## 0.3.72 · Gerenciar destaques

O síndico e o administrador técnico gerenciam os destaques na tela inicial. A indicação do caminho permanente para a funcionalidade permanece na tela do morador.

## 0.3.71 · Dados pessoais na ficha

A administração abre a ficha em Pessoas e toca no nome para ver CPF, nascimento, telefone e endereço. O e-mail aparece com a conta. O morador consulta os próprios dados em Meu cadastro.

## 0.3.70 · Cadastro de pessoas e histórico de cargos

Pessoas centraliza a busca por nome, lote ou cargo, os dados individuais, familiares, acessos, convites, regras, cobrança, votação e consulta de autorização do WhatsApp. Pessoas vinculadas como coproprietárias aparecem juntas. A manutenção de cargos e mandatos continua em Gestão, com acesso em Pessoas, nas opções da administração.

## 0.3.69 · Pagamentos nos saldos por mês

Em Faturas e em Pagamentos e recibos, a consulta mensal distingue o que foi pago, o crédito usado e o saldo. A quitação integral mostra Pago.

## 0.3.68 · Pessoas no celular

Em Pessoas, os dados e as ações de cada responsável ou lote ficam juntos no celular. As pessoas vinculadas continuam na ficha do responsável.

## 0.3.67 · Acesso e simplicidade

O morador entra em Início, com Faturas, Avisos e Mais na barra. Mais reúne busca, pagamentos e recibos, cadastro, ocorrências e Vida no Pontal. Os quatro serviços são achados e perdidos, profissionais, aniversariantes e navegação. Síndico e técnico mantêm sua entrada administrativa e Minha área quando vinculados. Recursos guardados ficam no Painel técnico ou em Mais. Automação de mensagens inalterada.

## 0.3.66 · Centavos para a próxima fatura

O fechamento automático e o manual somam os centavos adiados da última fatura de cada responsável e arredondam para baixo. A competência inicial é dezembro de 2026.

## 0.3.65 · Edição na conferência de cadastros

Na conferência de uma ficha de outra pessoa, a administração pode editar nome, nascimento, CPF, telefone e endereço. Após salvar, a mesma ficha volta para conferência.

## 0.3.64 · Destaque na tela de faturas

Na tela Faturas, o morador vê a ausência de faturas em aberto no título do cartão, com confirmação verde. O crédito e o histórico continuam disponíveis.

## 0.3.63 · Decisão sobre pedidos de correção

Em Aguardando correção, a administração vê o pedido junto da ficha. Pode manter a exigência ou aprovar o cadastro como está após conferir as imagens. O preenchimento inicial continua obrigatório.

## 0.3.62 · Conferência e acompanhamento de cadastros

A tela inicial separa a fila da administração dos pedidos de correção em aberto. Os moradores mantêm os mesmos requisitos de acesso.

## 0.3.61 · Correções obrigatórias e nova conferência

O titular com solicitação obrigatória vê a etapa a corrigir ao entrar. Depois de salvar, volta a usar o sistema e a correção ganha destaque na fila da administração. A revisão das imagens continua humana.

## 0.3.60 · Conferência de cadastros e comprovantes

A administração recebe a contagem de cadastros atuais e futuros. Com um toque, confere os dados e a identidade. A falta do documento mantém o cadastro pendente. Uma solicitação individual pode abrir somente a correção da própria data de nascimento. A automação do WhatsApp continua desligada.

## 0.3.59 · Saldos anteriores no lembrete · melhoria 120

O lembrete de véspera inclui as competências anteriores em aberto e o total até a fatura do aviso, quando houver saldo anterior. Automação desligada. Não houve disparos nesta versão.

## 0.3.58 · Comprovante bancário em Recebimentos · melhoria 119

Em Recebimentos, a administração pode incluir uma foto ou um PDF ao registrar o pagamento ou em Recibo e anexo. Não há dependência do WhatsApp nem de cadastro de quem fez a transferência.

## 0.3.57 · Escolha dos avisos pelo WhatsApp · melhoria 117

O contato de cobrança pode decidir no primeiro acesso após a atualização ou em Faturas → Avisos pelo WhatsApp. A preferência fica salva mesmo com a automação suspensa. Sem disparo na adesão.

## 0.3.56 · Vencimento e atendimento pelo WhatsApp · melhorias 117 e 118

Automação desligada. A administração pode interromper avisos por solicitação em qualquer canal. Os três modelos anteriores seguem aprovados. As seis versões enviadas à Meta em 12/12/2026 estão em análise na última consulta. A primeira competência com a regra de fim de semana é dezembro de 2026.

## 0.3.55 · WhatsApp do Pontal · melhoria 117

Painel da administração em Avisos → Acompanhar WhatsApp. Resposta real do piloto entregue e lida sem cobrança. Automação suspensa e sem data de início. Nenhum envio a moradores. Consulte supabase/WHATSAPP_117.md.

## 0.3.54 · Controles do Caixa

Melhorias 114–116 em homologação. Antes de atualizar a interface, aplicar supabase/abertura_caixa_2027.sql e conferir permissões. Conferir as obrigações com o controle manual e o extrato até 31/12/2026. A abertura depende de confirmação da administração a partir de 01/01/2027. Reverter a interface para 0.3.53 se necessário, conservando a tabela e todas as versões do saldo.

## 0.3.53 · Sair sem desconectar

A saída pelo gesto do aparelho preserva a sessão. Desconectar minha conta encerra a sessão neste aparelho. A alteração é de interface e pode ser revertida com a versão 0.3.52.

## 0.3.52 · Cadastro pessoal na Gestão

O painel mostra o síndico, o subsíndico e o Conselho Fiscal. O calendário de transição informa eleições em anos alternados sem modificar os mandatos registrados. Em Gestão, a administração pode usar Novo cargo e deixar a função em aberto ou selecionar uma pessoa.

Para associar uma vaga anterior sem conta, abrir Gestão, escolher Vincular cadastro e selecionar a pessoa. O cadastro precisa ter nome completo, CPF válido, conta confirmada e vínculo ativo. O síndico mantém a exigência de vínculo com o lote. O histórico dos mandatos fica preservado.

## 0.3.51 · Pessoas e Gestão

A melhoria 110 apresenta o caseiro antes da lista de proprietários e o Conselho Fiscal antes do síndico. A migração incremental de retratos preserva as vagas atuais. O administrador escolhe a conta em Gestão, na edição da vaga, quando o conselheiro inicial ainda não tem vínculo. Para reverter a interface, restaurar os arquivos da versão 0.3.50. A função de gravação anterior permanece disponível.

## 0.3.19

Menu, cadastros, leituras, recebimentos por competência e adendos solares atualizados. Os pedidos desta versão têm registros individuais no Controle de Melhorias. A atualização do Supabase usa `migracao_v0_3_19.sql`; o instalador integral também inclui essa etapa.

## 0.3.18 em homologação

Retificação com pagamentos preservados, planilha manual, relatório resumido, dias em atraso, quatro temas, nomes em caixa alta e perfil exclusivo do caseiro. Vida no Pontal recebe indicações e plano de navegação. WhatsApp automático depende de configuração externa e permanece inativo na produção.

## 0.3.17 em homologação

Ronda e melhorias 1, 2, 3, 4, 12 e 13 implementadas no código. A migração da ronda, o layout e os fluxos financeiros são testados com dados fictícios. A configuração da coleta e o teste de campo com a câmera e a voz do aparelho do Farofa antecedem o uso com dados reais. A exclusão física depende da Edge Function e do agendamento descritos em LEIA_PRIMEIRO.md.

# Versão 0.3.13 — carteirinha e identidade visual

A versão acrescenta a carteirinha digital pessoal e as três artes da identidade visual. Emissão vinculada à própria conta com cadastro completo; a verificação pública retorna apenas autenticidade, número e emissão. Foto e CPF integral permanecem na área autenticada. O QR anterior perde validade quando a identidade ou os vínculos mudam.

O Tucunaré identifica os ícones e atalhos; a arte do lago aparece na abertura, entrada e cabeçalho; a canoa aparece no convite público e no primeiro acesso. As artes e o processo de geração dos tamanhos estão documentados em `assets/identidade/README.md`.

A migração incremental `supabase/migracao_v0_3_13.sql` é aditiva. Não reaplicar operações pontuais de saldos ou competência. A estrutura foi aplicada com backup privado e comparação de preservação das tabelas existentes. Registros de operação e diagnósticos do condomínio ficam no ambiente privado; este documento público descreve somente a versão do software.

Chaves de acesso já configuradas no serviço de autenticação; cada pessoa cadastra sua própria chave no aparelho. A versão da interface deve ser conferida pelo marcador 0.3.13 e pelo deploy do GitHub Pages.

Melhoria ainda não incluída nesta versão: controle de ordenação de relatórios por nome ou número de lote.


## Portal do morador · candidato 0.3.37

Controle de melhorias em andamento. Integrar a tela inicial aprovada aos saldos por responsável, ao Conecta liberado por conta e às eleições oficiais. A consulta nominal usa as presenças que o servidor entrega ao participante do piloto. A ação Eleições em Mais abre o módulo oficial. O aviso inicial de urna aberta depende da visibilidade concedida pelo servidor. Na política vigente, moradores comuns consultam candidaturas abertas e resultados. A assembleia distribui os códigos anônimos da urna.

A publicação aguarda a definição de quem pode receber o aviso e a validação do comportamento correspondente. O protótipo com nomes de exemplo e cédula simulada pertence à homologação visual.

## 0.3.38 · Eleição a distância em homologação

Melhoria nº 54. A área Eleições permite ao gestor confirmar o quórum à distância e escolher os titulares habilitados na convocação. Cada titular ocupa uma vaga eleitoral, ainda que tenha vários lotes. A conta de voto usa o representante cadastrado ou, em sua ausência, o titular com conta confirmada. O cadastro de pagador ou familiar por si só não concede voto. O aviso de urna remota aparece para moradores com acesso, e a cédula aparece para quem recebeu habilitação.

Aplicar supabase/migracao_eleicoes_remotas.sql após a migração das eleições oficiais e antes da liberação dos arquivos web 0.3.38. O banco preserva apurações e urnas antigas abertas por código. Os dados de participação contêm eleitor e horário, e as escolhas alteram somente os totais agregados. A apuração é exibida após o encerramento. A implantação requer verificar a política de logs do serviço para evitar retenção de corpos de requisições de voto. O Estatuto vigente e os requisitos da convocação continuam condicionando a abertura de cada eleição.

## Repaginação · 0.3.39

O painel técnico identifica a própria conta pelo servidor e reúne acessos por lote, situação dos convites, registros de uso, pedidos de cadastro e melhorias. A prévia do painel do síndico utiliza a apresentação do fechamento e do caixa com os comandos desativados. O painel do síndico prioriza o mês em elaboração e a próxima leitura pendente. A tela pessoal e a simulação continuam separadas.

Na área do morador, as leituras de água mostram o visor e o volume em m³ pela escala confirmada da competência. Os relatórios e exportações incluem as leituras convertidas. O painel reúne os atalhos de consumo e solar e distingue as situações de presença por texto, cor e símbolo. A fatura individual reúne os recursos de pagamento, PDF e memória disponível do mês.

A revisão da proposta inclui cinco destinos administrativos, relatórios agrupados por finalidade, seleção explícita do titular do recebimento, avisos urgentes com data final, entrada do Conselho para a planilha pendente e situação do envio das fotos da ronda. O controle de melhorias nº 94 acompanha a revisão integral, incluindo as pendências descritas em REVISAO_DA_PROPOSTA.md.

## 0.3.118 · Relatório de inadimplência (melhoria 179)

Publicado em 21/12/2026: relatório em imagem vertical para compartilhamento manual. A posição é atualizada antes de gerar; menu administrativo e atalho no comprovante de recebimento. Três ou quatro competências consecutivas e anteriores consolidados. Somente saldo vencido, sem presumir data; histórico consolidado conferido pode ter idade mínima por competência, e saldo sem confirmação não entra no total. Sem mudança de schema ou baixa adicional. Validação automatizada de cálculos, exportação simulada e integridade dos módulos PWA concluída. GitHub Pages concluiu a publicação; a demonstração web ativou 0.3.118, gerou e baixou a imagem, testou os filtros e o atalho após baixa fictícia, e não mostrou relatório nominal no perfil de morador. A folha do WhatsApp no iPhone real permanece pendente; Fotos/Galeria é a alternativa.

## 0.3.119 — Relatório de inadimplência: bordas finas

Ajuste visual aprovado da melhoria 179, sem alteração de dados, encargos, compartilhamento ou fórmulas. A imagem mantém dimensões e legibilidade; dividida por linhas finas, cinza-claro, tanto na horizontal quanto na vertical. Testes locais e comparação com a prévia concluídos.
