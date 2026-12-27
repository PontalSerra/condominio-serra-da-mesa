# Usabilidade do Pontal · 0.3.132

27/12/2026 · Revisão técnica da fase 5.3. A classificação na terceira coluna reflete a 0.3.129. Dos 130 critérios originais, 83 já tinham implementação localizada, 38 eram parciais e 9 pediam verificação. Quatro ajustes vieram com 0.3.130 e 0.3.131. Esta matriz descreve a intervenção e o alcance de cada teste. A presença de código não comprova facilidade de uso por uma pessoa nova.

A [validação nº 77](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52113427382) passou com 494 testes e nenhuma falha. Foram 720 buscas e 1.320 verificações de tela, incluindo as 24 da arte. O navegador testou a chave virtual, o vídeo com movimento reduzido, a verificação do QR após perda de rede, a consulta de saldo, os dois caminhos de explicação da fatura, o cadastro de fornecedor, a troca do anexo e as indicações anteriores. A foto pendente sobreviveu ao fechamento da página e à reabertura offline. A reconexão produziu uma confirmação e a fila ficou vazia. O ensaio em banco isolado incluiu a apuração e a referência à ata, além de uma restauração independente de dados fictícios.

A [revisão 45](https://github.com/PontalSerra/condominio-serra-da-mesa/pull/45) foi publicada na [execução nº 173 do GitHub Pages](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52113692133), revisão 9ab6840. O painel técnico online e Mais → Verificar atualização confirmaram a versão 0.3.132. Em Mais, buscar “convite” retornou Pessoas no perfil administrativo. Nenhum convite foi emitido ou revogado.

Nos ensaios isolados, o responsável técnico pela execução automatizada é o fluxo Pontal Conecta validation no GitHub Actions. O teste 26.5 copia a base fictícia, restaura em outro banco e confere cadastros e vínculos. A restauração de uma cópia real do provedor permanece sem comprovação.

| Item | Tarefa | Em 0.3.129 | Intervenção ou alcance da verificação |
|---|---|---|---|
| 01.1 | Abrir o convite individual | Presente | Mantido no escopo da auditoria anterior. |
| 01.2 | Distinguir os tipos de conta | Presente | Mantido no escopo da auditoria anterior. |
| 01.3 | Criar a senha | Parcial | Resposta de senha da autenticação e orientação de tamanho. Conferir a política vigente com conta de teste do serviço. |
| 01.4 | Voltar do e-mail | Presente | Mantido no escopo da auditoria anterior. |
| 01.5 | Recuperar o acesso | Presente | Mantido no escopo da auditoria anterior. |
| 02.1 | Saber o que separar | Presente | Mantido no escopo da auditoria anterior. |
| 02.2 | Conferir dados e endereço | Parcial | Resumo de telefone, endereço e lotes antes de salvar. Retorno aos campos. |
| 02.3 | Declarar a relação com o lote | Parcial | Campos identificados. Explicação de copropriedade e autorização. |
| 02.4 | Enviar a identidade | Presente | Mantido no escopo da auditoria anterior. |
| 02.5 | Finalizar o cadastro | A verificar | Banco isolado com perfis distintos, manutenção da pendência, correção, aprovação e desbloqueio. |
| 03.1 | Instalar no celular | Presente | Mantido no escopo da auditoria anterior. |
| 03.2 | Entrar com biometria | A verificar | Cliente simulado e exercício com autenticador virtual. Repetir o cadastro, cancelamento, remoção e retorno pela senha no aparelho físico. |
| 03.3 | Ler com conforto | Presente | Mantido no escopo da auditoria anterior. |
| 03.4 | Assistir à abertura | A verificar | Reprodução com áudio habilitado, silêncio e Pular em Chromium com movimento reduzido. Conferir som e retorno pelo ícone em aparelho físico. |
| 03.5 | Sair ou atualizar | Presente | Mantido no escopo da auditoria anterior. |
| 04.1 | Entender a situação | Presente | Mantido no escopo da auditoria anterior. |
| 04.2 | Reconhecer o perfil | Parcial | Vínculo exibido no Início a partir de dados disponíveis para a conta. |
| 04.3 | Alterar dados ou convidar | Parcial | 0.3.130 e 0.3.131 · busca de convite e de adicionar familiar por perfil. |
| 04.4 | Apresentar a carteirinha | Presente | Mantido no escopo da auditoria anterior. |
| 04.5 | Verificar o QR Code | A verificar | Decodificação do QR, URL em outra sessão, perda de rede, nova consulta e QR inválido. Conferir leitura em segundo aparelho. |
| 05.1 | Chegar ao mapa | Presente | Mantido no escopo da auditoria anterior. |
| 05.2 | Localizar uma pessoa | Presente | Mantido no escopo da auditoria anterior. |
| 05.3 | Entender a planta | Presente | Mantido no escopo da auditoria anterior. |
| 05.4 | Buscar com palavras comuns | Presente | Mantido no escopo da auditoria anterior. |
| 05.5 | Voltar à busca | Presente | Mantido no escopo da auditoria anterior. |
| 06.1 | Pagar uma fatura | Presente | Mantido no escopo da auditoria anterior. |
| 06.2 | Escolher como pagar | Presente | Mantido no escopo da auditoria anterior. |
| 06.3 | Pagar mais de um mês | Presente | Mantido no escopo da auditoria anterior. |
| 06.4 | Copiar o código | Presente | Mantido no escopo da auditoria anterior. |
| 06.5 | Voltar do banco | Parcial | Nova consulta no Pix e descarte do código anterior quando o saldo muda. |
| 07.1 | Pegar a segunda via | Presente | Mantido no escopo da auditoria anterior. |
| 07.2 | Distinguir documentos | Presente | Mantido no escopo da auditoria anterior. |
| 07.3 | Reconhecer o valor pago | Presente | Mantido no escopo da auditoria anterior. |
| 07.4 | Conferir saldo por mês | Presente | Mantido no escopo da auditoria anterior. |
| 07.5 | Consultar o arquivo de 2025 | Presente | Mantido no escopo da auditoria anterior. |
| 08.1 | Entender as leituras | Presente | Mantido no escopo da auditoria anterior. |
| 08.2 | Entender o aumento | Parcial | Acesso à memória do mês e foto disponível pela maior variação. |
| 08.3 | Encontrar a conta de luz | Presente | Mantido no escopo da auditoria anterior. |
| 08.4 | Conferir despesas pagas | Presente | Mantido no escopo da auditoria anterior. |
| 08.5 | Obter resumo por lote | Presente | Mantido no escopo da auditoria anterior. |
| 09.1 | Avisar sobre objeto perdido | Presente | Mantido no escopo da auditoria anterior. |
| 09.2 | Pedir ajuda à administração | Presente | Mantido no escopo da auditoria anterior. |
| 09.3 | Encontrar ou indicar profissional | Parcial | Busca nas indicações carregadas por nome, serviço e região, com páginas anteriores. |
| 09.4 | Consultar aniversariantes | Presente | Mantido no escopo da auditoria anterior. |
| 09.5 | Sair de barco e voltar | Presente | Mantido no escopo da auditoria anterior. |
| 10.1 | Consultar o mural | Presente | Mantido no escopo da auditoria anterior. |
| 10.2 | Localizar atas e normas | Presente | Mantido no escopo da auditoria anterior. |
| 10.3 | Consultar o estatuto | Presente | Mantido no escopo da auditoria anterior. |
| 10.4 | Participar de projeto ou enquete | Parcial | Consulta, encerramento e representação do grupo diferenciados. |
| 10.5 | Votar ou consultar a gestão | Parcial | Orientação para conferir habilitação com o síndico. |
| 11.1 | Escolher a próxima tarefa | Presente | Mantido no escopo da auditoria anterior. |
| 11.2 | Separar vencido de futuro | Presente | Mantido no escopo da auditoria anterior. |
| 11.3 | Atender um pedido de fatura | Presente | Mantido no escopo da auditoria anterior. |
| 11.4 | Ver a área pessoal | Presente | Mantido no escopo da auditoria anterior. |
| 11.5 | Escolher um destaque | Presente | Mantido no escopo da auditoria anterior. |
| 12.1 | Encontrar a ficha certa | Presente | Mantido no escopo da auditoria anterior. |
| 12.2 | Cadastrar um responsável | Presente | Mantido no escopo da auditoria anterior. |
| 12.3 | Convidar sem confundir papéis | Parcial | 0.3.130 · funções e representante antes do convite. |
| 12.4 | Acompanhar ou revogar | Presente | Mantido no escopo da auditoria anterior. |
| 12.5 | Revisar correções e fotos | Presente | Mantido no escopo da auditoria anterior. |
| 13.1 | Escolher o vínculo correto | Presente | Mantido no escopo da auditoria anterior. |
| 13.2 | Conferir lote e medidores | Presente | Mantido no escopo da auditoria anterior. |
| 13.3 | Escolher quem recebe e vota | Presente | Mantido no escopo da auditoria anterior. |
| 13.4 | Alterar taxa e rateio | Parcial | Simulação com o mesmo cálculo do mês aberto. Regras futuras sem mês automático mostram referência cadastral. |
| 13.5 | Conferir cargos e cadastro do caseiro | A verificar | Banco isolado com contas distintas, limites de perfil e revogação. |
| 14.1 | Registrar uma entrada | Presente | Mantido no escopo da auditoria anterior. |
| 14.2 | Conferir a destinação | Presente | Mantido no escopo da auditoria anterior. |
| 14.3 | Emitir a via oficial | Presente | Mantido no escopo da auditoria anterior. |
| 14.4 | Corrigir erro ou devolver | Presente | Mantido no escopo da auditoria anterior. |
| 14.5 | Localizar um recebimento antigo | Parcial | Filtros por entrada e competência, estornos agrupados e consulta de origem histórica totalmente estornada. |
| 15.1 | Lançar uma despesa já paga | Presente | Mantido no escopo da auditoria anterior. |
| 15.2 | Agendar uma conta | Parcial | Cadastro de fornecedor abre sobre a conta em edição e retorna com a seleção. |
| 15.3 | Prorrogar, pagar ou corrigir | Presente | Mantido no escopo da auditoria anterior. |
| 15.4 | Registrar outra entrada | Parcial | Orientação para novas receitas e acesso a movimentações das reservas. |
| 15.5 | Publicar o comprovante correto | Parcial | Prévia de imagens ou consulta do PDF, público e troca do arquivo antes do envio. |
| 16.1 | Achar a conta bancária | Parcial | Atalho do saldo para a conta e preservação do período. |
| 16.2 | Entender a abertura | Presente | Mantido no escopo da auditoria anterior. |
| 16.3 | Distinguir saldo e valor livre | Presente | Mantido no escopo da auditoria anterior. |
| 16.4 | Movimentar uma reserva | Parcial | Prévia de origem, destino e saldos de reserva antes e depois. |
| 16.5 | Conferir o extrato | Parcial | Movimentos do dia e orientação para procurar a diferença em dias anteriores. |
| 17.1 | Abrir ou continuar o mês | Presente | Mantido no escopo da auditoria anterior. |
| 17.2 | Registrar despesas e provisões | Parcial | Base do salário, férias e 13º com retorno ao fechamento. |
| 17.3 | Revisar participantes e valores | Parcial | Alterações de cotas comparáveis e maiores parcelas desiguais. Acesso à regra. |
| 17.4 | Passar por Conselho e emissão | Presente | Mantido no escopo da auditoria anterior. |
| 17.5 | Reabrir um período | Presente | Mantido no escopo da auditoria anterior. |
| 18.1 | Achar a leitura pendente | Presente | Mantido no escopo da auditoria anterior. |
| 18.2 | Conferir medidores comuns | Presente | Mantido no escopo da auditoria anterior. |
| 18.3 | Conferir o que foi distribuído | Presente | Mantido no escopo da auditoria anterior. |
| 18.4 | Importar ou lançar manualmente | Parcial | 0.3.130 · revisão da importação e proteção contra substituições vazias. |
| 18.5 | Publicar as evidências | Parcial | Público e fotos antes da publicação, testes de acesso entre contas fictícias. |
| 19.1 | Escolher o relatório | Presente | Mantido no escopo da auditoria anterior. |
| 19.2 | Conferir o período do Caixa | Presente | Mantido no escopo da auditoria anterior. |
| 19.3 | Gerar a imagem de inadimplência | Presente | Mantido no escopo da auditoria anterior. |
| 19.4 | Distinguir três consultas | Presente | Mantido no escopo da auditoria anterior. |
| 19.5 | Escolher nível de detalhe | Presente | Mantido no escopo da auditoria anterior. |
| 20.1 | Criar aviso para alguns lotes | Presente | Mantido no escopo da auditoria anterior. |
| 20.2 | Destacar ou retirar um aviso | Presente | Mantido no escopo da auditoria anterior. |
| 20.3 | Enviar faturas em lote | Presente | Mantido no escopo da auditoria anterior. |
| 20.4 | Gerenciar WhatsApp | A verificar | O envio real depende de modelo aprovado, autorização de teste e confirmação de entrega. Nenhum envio feito pela revisão. |
| 20.5 | Escolher se recebe mensagens | Presente | Mantido no escopo da auditoria anterior. |
| 21.1 | Consultar a própria cota | Parcial | Posição pessoal antes do grupo. |
| 21.2 | Incluir participante ou adendo | Presente | Mantido no escopo da auditoria anterior. |
| 21.3 | Lançar ou corrigir um valor | Parcial | Titular, lotes e previsão de saldo antes da confirmação. |
| 21.4 | Conferir importação e documentos | Parcial | Responsáveis e cotas na importação, incluindo ausência de lançamentos. |
| 21.5 | Compartilhar a posição do grupo | Parcial | Imagem diferencia recebimentos de cotas e saldo em banco. |
| 22.1 | Identificar a administração | Presente | Mantido no escopo da auditoria anterior. |
| 22.2 | Registrar mandato | Parcial | Composição e datas antes de gravar. |
| 22.3 | Preparar e encerrar eleição | A verificar | Votação e apuração com contas sintéticas em banco isolado. Verificação da referência à ata em deliberação e eleição. O teste coletivo em celulares continua em campo. |
| 22.4 | Apresentar proposta e apurar | Parcial | Apuração destacada e indicação de quem encerra. |
| 22.5 | Publicar uma decisão | Parcial | Texto da decisão, ata e público para conferência. |
| 23.1 | Encontrar o mês pendente | Presente | Mantido no escopo da auditoria anterior. |
| 23.2 | Conferir os cálculos | Presente | Mantido no escopo da auditoria anterior. |
| 23.3 | Comparar versões | Parcial | Mudanças por lote nas duas planilhas mais recentes. Sem associação automática para identificadores ambíguos. |
| 23.4 | Registrar a decisão correta | Presente | Mantido no escopo da auditoria anterior. |
| 23.5 | Acompanhar a conclusão | Presente | Mantido no escopo da auditoria anterior. |
| 24.1 | Preparar a saída | Presente | Mantido no escopo da auditoria anterior. |
| 24.2 | Saber qual é o próximo medidor | Presente | Mantido no escopo da auditoria anterior. |
| 24.3 | Resolver etiqueta ilegível | Parcial | 0.3.130 · série já vinculada por digitação. |
| 24.4 | Enviar e acompanhar fotos | A verificar | Ronda em navegador isolado, restauração de rede, foto única e confirmação. Repetir em campo. |
| 24.5 | Retomar ou terminar | A verificar | Página fechada e reaberta sem rede, cache instalado e fila em IndexedDB. Envio único após reconexão. Repetir no dispositivo de coleta. |
| 25.1 | Preparar medidores | Presente | Mantido no escopo da auditoria anterior. |
| 25.2 | Delegar a coleta | Presente | Mantido no escopo da auditoria anterior. |
| 25.3 | Abrir e conferir a coleta | Parcial | Contagens e filtros para foto faltante e conferência pendente. |
| 25.4 | Aplicar no mês correto | Presente | Mantido no escopo da auditoria anterior. |
| 25.5 | Publicar e arquivar | Parcial | Arquivo com data de publicação em Brasília ou indicação de etapa anterior. |
| 26.1 | Reconhecer o modo de uso | Presente | Mantido no escopo da auditoria anterior. |
| 26.2 | Acompanhar adesão e instalação | Parcial | Selo de uso pelo ícone e última atividade geral. O servidor não separa a data do uso pelo ícone. |
| 26.3 | Criar alertas e lembretes | Parcial | Estado do canal no formulário e lembrete mensal privado em teste isolado. |
| 26.4 | Acompanhar melhorias | Parcial | Filtro por situação, urgência por conta neste aparelho e número preservado. |
| 26.5 | Checar versão, dados e ajustes | Parcial | Restauração de dados fictícios em outra instância de PGlite. Conferência de cadastros, vínculos, isolamento e política de acesso. Sem comprovação de cópia de produção. |
