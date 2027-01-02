## 0.3.145 · Melhoria 205 · Vista da proa no lago de Serra da Mesa · 02/01/2027

Passaram a verificação de sintaxe e os 572 testes automatizados, incluindo a projeção dos quatro pontos, cobertura, orientação e rejeição de leituras inadequadas. No Chromium e no WebKit, scripts/test-proa-browser.mjs verificou em demonstração local o painel de morador, o giro, os quatro panoramas, as larguras 320, 360, 390, 430, 768 e 1280, as leituras simuladas, a recusa de acesso, a pausa e a volta. scripts/test-trilha-browser.mjs conferiu o histórico privado, a retomada e o compartilhamento fictício no Chromium. Verificado também o carregamento do cache v03145 e a abertura da simulação e do relevo com GPS fictício depois do corte da conexão no ambiente local. Não foram usadas contas reais nos ensaios. Ainda é preciso comparar o perfil dos morros e a orientação em aparelho físico, em local seguro no lago.

## 0.3.144 · Melhoria 204 · Relógio da bomba entre os lotes 1 e 2 · 02/01/2027

Em tests/ronda-por-lote.test.js, conferir a ordem da casa do caseiro, água e energia do lote 1, bomba, lote 2, lotes agrupados e relógio geral. Conferir também quando o lote 1 já estiver completo. Em scripts/test-ronda-offline.mjs, simular a saída do lote 1 sem rede e, no Chromium, salvar a foto da bomba, conferir o avanço para o lote 2 e reconectar.

## 0.3.143 · Melhorias 202 e 203 · Foto e voz na ronda · 02/01/2027

Em ambiente isolado, usar scripts/test-placa-browser.mjs e scripts/test-ronda-offline.mjs. Conferir o avanço com contraste baixo, nova captura sem duplicar, cancelamento com recuperação da foto e envio único após voltar a rede. Simular a lista de vozes vazia, a primeira fala antes da permissão da câmera, falha e repetição. No celular físico, verificar o áudio e a leitura do visor antes de sair da área com sinal.

## 0.3.142 · Melhoria 201 · Ronda por lote e reabertura sem internet · 02/01/2027

Em ambiente isolado, `scripts/test-ronda-offline.mjs` usa HTTPS local, arquivos do pacote, sessão e dados fictícios. No Chromium e no WebKit, foram verificadas a preparação, a reabertura com o servidor desligado por atalho e raiz, a falha de internet mesmo com indicação de conexão, a confirmação de ausência com opção de desfazer, a fila após fechar a página, o retorno da rede e o bloqueio de outra conta. Foram avaliadas seis larguras de 320 a 1366 px e três tamanhos de texto. O teste do Chromium inclui câmera sintética, confirmação de foto sem série e um único envio JPEG. Na execução com WebKit a indisponibilidade é simulada no servidor e na página.

O teste de etiqueta detectou colisão do nome da função de formulário, corrigida na coleta por local. O cadastro manual cobre os quatro medidores comuns antes dos individuais. O teste de banco isolado exercita gestão, caseiro, conta sem permissão, dois clientes, mudança de vínculos e bloqueio de aplicação incompleta. Permanecem para conferência no local as câmeras físicas e o armazenamento de cada aparelho.

## Portal 1.2.2 · Melhoria 200 · Navegação no celular · 01/01/2027

Em WebKit, bloquear o módulo de mídia, de temas ou de navegação na 1.2.1 impediu o uso do menu e da galeria. Na 1.2.2, os 16 testes de lógica e a integração em WebKit 26.5 e Chromium 133 passaram. Com scripts externos bloqueados, verificamos o menu por toque, a troca de foto, a ampliação, o passeio, as fichas, o formulário e a recuperação da consulta do livro. O painel foi exercitado em sete larguras e três tamanhos de texto, com sucesso e falha de rede. Visitante, morador e conta técnica usaram registros fictícios. A página candidata também consultou as leituras e o livro públicos e confirmou as seis fotos com dados reais. A falha exata no aparelho de origem não pôde ser inspecionada.

## Portal 1.2.1 · Condições do dia · 01/01/2027

A 1.2.0 manteve os campos iniciais com a configuração, o módulo de mídia ou o script principal bloqueados separadamente em WebKit. A falha específica do telefone permanece desconhecida. Na 1.2.1 passaram 16 testes de lógica e as verificações em WebKit 26.5 e Chromium 147. Os ensaios isolados cobriram scripts ausentes, navegação hoje e amanhã, falha de rede, dados inválidos, timeout, nova tentativa e recuperação manual, com sete larguras e três tamanhos de texto em sucesso e falha. Os fluxos de visitante, morador e conta técnica usaram dados fictícios. Pendente a validação no aparelho físico.

## 0.3.141 · Melhoria 199 · Trilha GPS e pontos privados de pesca

- Testar uma saída comum sem GPS e outra privada sem destinatários. Conferir a permissão negada, a retomada, a pausa, o bloqueio simulado da tela e as lacunas por sinal ruim.
- Desligar a internet depois da saída. Guardar um ponto e conferir a volta por trechos em sentido inverso, sem atalhos. O controle “Já voltei” deve informar a pendência até a confirmação do servidor.
- Reabrir o app, consultar o trajeto e o ponto privado, ligar a posição somente sob comando, alternar contas e excluir os registros. Conferir telas de 320 a 1280 px e iluminação diurna e noturna.
- Usar contas e posições fictícias para verificar o acesso imediato e por atraso, o relógio do servidor, a revogação, reenvio sem duplicatas, perda de vínculo, validade e limpeza. Testar a recusa de terceiros e de administradores não selecionados.
- Em campo, com a embarcação parada e em situação controlada, comparar as leituras com uma referência conhecida. Conferir o comportamento no iPhone instalado, interrupções e autonomia. Não usar a trilha como carta náutica.

## 0.3.140 · Melhoria 196 · Recebimento conjunto e saldo credor

- Conferir o total recebido, os meses e a sobra na prévia com e sem parcela solar. Trocar de titular deve limpar a escolha.
- Conferir no PostgreSQL a instalação repetida, permissão, cota inválida, saldo alterado, ID duplicado, repetição segura, cancelamento integral e proteção contra reversão avulsa.
- Confirmar que o caixa soma o valor do depósito uma vez. Reemitir o recibo depois do uso de crédito em nova cobrança.
- Testar os filtros do histórico, saldos e relatórios em tela, planilha, CSV e PDF. Conferir a privacidade do extrato individual e dos resumos coletivos.
- Simular a baixa conjunta e baixar um recibo único em celular. Conferir 320, 360, 390, 430, 768 e 1280 px.

## Portal 1.1.0 · Melhoria 198 · 30/12/2026

As 16 verificações de lógica e o fluxo simulado de visitante, morador e administração passaram. A interface foi conferida em 21 combinações de largura e tamanho de letra, em Chromium 133 e 147. A aprovação e a separação de públicos usaram arquivos de teste em memória. Falta conferir um envio real pelo celular. Consulte [PORTAL.md](PORTAL.md).

## 0.3.139 · Melhorias 192, 194 e 195 · Mapa, passeio e acesso ao Pontal

Passaram a checagem de sintaxe, os 557 testes automatizados e a compilação. O roteiro scripts/test-mapa-casas.mjs usa a aplicação com contas fictícias. Valida consultas por perfil, Pessoas, casa e poste em lotes agrupados, busca, maquete, passeio, retorno do lago, dia, pôr do sol, noite, botões de rota, cópia e compartilhamento simulado em 320, 360, 390, 430, 768 e 1366 px. O teste do banco local valida a lista exata de campos da consulta comunitária, as permissões, a retirada e a reaplicação do campo de construção. A simulação do morador dispensa dados administrativos. O cenário foi conferido separadamente com a planta privada, sem integrar a planta à distribuição. O passeio permaneceu dentro da via nos pontos amostrados, e os centros e cantos testados das casas ficaram dentro das respectivas parcelas. Os roteiros anteriores do mapa e dos destaques foram repetidos nas seis larguras.

No ambiente local o navegador encerrou ao testar a chave de acesso virtual. Os demais cenários de acesso e uso sem rede foram repetidos à parte. Conferir o roteiro completo no CI, a abertura dos navegadores em aparelhos físicos e a correspondência entre o destino e a entrada rural antes de dar a orientação de campo por validada.

## 0.3.138 · Melhoria 193 · Devolução da ficha ao morador

Passaram 547 testes, incluindo 75 de banco, a checagem de sintaxe e a compilação. A simulação local com dados fictícios em scripts/test-correcao-browser.mjs abriu a fila e uma ficha já conferida, cancelou e refez um pedido, enviou três imagens e conferiu a exibição de campos seletivos. Foram exercitadas larguras de 320, 360, 390, 430, 768 e 1280 px com três tamanhos de texto. O teste de banco reaplica a migração e cobre isolamento da conta, aprovação anterior, anexos incompletos, preservação do verso, resposta, renovação da fila e dispensa. A câmera e o reenvio em aparelho físico continuam sujeitos à validação do morador.

## 0.3.137 · Melhoria 191 · Data do Pix e acerto dos pagamentos em atraso

Executar npm run check, npm test, npm run build, scripts/test-encargos-browser.mjs e scripts/test-recibo-browser.mjs. Conferir QR decodificado, data simulada nos documentos e preservação dos vencimentos. Para R$ 100 com vencimento em 20/01/2027 e sem IPCA publicado, conferir R$ 102,33 em 30/01, crédito de R$ 0,16 se o mesmo valor chegar dia 25 e diferença de R$ 0,04 se chegar dia 31. Com R$ 40 no dia 30, esperar R$ 60 de principal e R$ 2,33 para a próxima fatura.

Conferir múltiplos meses, emissão já realizada, pagamento sem seleção, abatimento parcial, índice conhecido posteriormente, cancelamento, regra de centavos, relatório e revisão fiscal. Em banco isolado, repetir a migração, recusar cliente desatualizado, usuário sem permissão, ID de depósito repetido, ajuste sem origem ou já lançado. Conferir morador e administração em seis larguras e três tamanhos de texto. Em produção, verificar só versões, política, integridade das séries, recibos e contagens, sem simular depósitos reais.

## 0.3.136 · Melhoria 190 · Encargos por atraso · Publicada em 28/12/2026

Passaram 536 testes na preparação, o conjunto direcionado de 25 testes após ajuste do SIDRA, seis cenários de lembretes e a [validação final do GitHub](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52277400799). Banco local com migração repetida, perfis de acesso, data de início, juros, correção, créditos, pagamento parcial, estorno, histórico, fim de semana, deflação e fevereiro bissexto. Em Chromium, simulação administrativa de 320 a 1280 px e três tamanhos de texto, visualização individual, demonstrativo e valor codificado no Pix.

Após publicação, foram verificadas 23 respostas de arquivos e cache, os resumos do instalador, a simulação administrativa e o Pix de exemplo com os arquivos oficiais em ambiente isolado. Coleta real pelo SIDRA para outubro e novembro de 2026 conferida com a série 433 do Banco Central. A consulta sem índice retornou só o cabeçalho. Confirmadas a programação, as permissões e a ausência de índices fictícios na base. Ainda não há índice de janeiro de 2027 nem verificação em aparelhos físicos.

## 0.3.135 · Melhoria 189 · Impressão de faturas em aberto · Publicada em 28/12/2026

Os 523 testes locais passaram. A [validação 83](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52271746526) aprovou a compilação e os três roteiros de navegador, incluindo o de acesso cujo navegador local havia encerrado durante o teste de autenticação virtual. A simulação de Faturas e Pix foi repetida com os arquivos obtidos do site oficial após a publicação.

Em demonstração isolada, a escolha incluiu quatro meses em aberto, com pagamento parcial e saldo histórico. O seletor excluiu faturas quitadas, saldo zero, retificação e saldo inicial sem fatura. A impressão com Pix gerou uma página A4. A leitura do QR no PDF renderizado coincidiu com o código exibido na tela. O download e o compartilhamento simulado mantiveram quatro páginas individuais e uma de Pix. Também foram conferidos a impressão sem Pix, o Pix avulso, um único mês, o retorno à seleção e o responsável sem pendências.

O teste de navegador verifica 320, 360, 390, 430, 768 e 1280 px em três tamanhos de texto. Testes automatizados cobrem mudança do saldo entre seleção e emissão, datas ausentes, troca de ano e seleção de meses não consecutivos. Não houve envio real, operação bancária ou impressão em aparelho físico.

## 0.3.134 · Melhoria 188 · Agendamento de avisos

Na base isolada, a migração foi reaplicada. Foram verificados acesso administrativo, dois destinatários distintos, aviso geral e selecionado, início futuro, período de um único dia, histórico, abertura, Minha área e rejeição do período invertido. O teste de navegador cobre a gravação, a reabertura e as duas viradas de data em Brasília, com seis larguras e três tamanhos de letra. A validação em aparelho físico é separada.

## 0.3.133 · Cadastro unificado de pessoas e lotes · Publicada em 27/12/2026

A [validação final nº 81](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52172519917) passou com 520 testes, nenhum ignorado e nenhuma falha. No navegador, a demonstração usou dados fictícios em 320 e 390 px. A busca exata, a navegação da pessoa ao lote e ao resumo, a edição com prévia, a volta com filtro, a reabertura e a preservação de leituras e observações pendentes foram verificadas. No banco isolado foram testadas a reaplicação da migração, as permissões de consulta e a auditoria da alteração de lote.

O navegador também confirmou que cancelar a prévia preserva a taxa e a fatura. A migração cadastro_unificado_133 foi aplicada. Em transação somente de leitura foram verificados bloqueio para conta comum, autorização do administrador e recusa de vínculo incorreto. A consulta anônima permanece bloqueada e o gatilho de auditoria dos lotes está ativo. A comparação de 12 tabelas antes e depois confirmou a preservação dos dados cadastrais e financeiros.

No ambiente oficial, a administração localizou pela busca numérica a ficha com dois lotes, conferiu a distinção entre lote construído e vazio e abriu o detalhe com Editar lote. O retorno restaurou a ficha conjunta. Sem edição de dados reais. A verificação em aparelhos físicos continua separada.

Roteiro de homologação em cópia de teste, sem enviar convites ou efetuar baixas reais

1. Na administração, buscar “4”, abrir o grupo dos lotes 4 e 5 e confirmar a distinção para o lote 14. Verificar também 9-A, 9-B, 18-A e 18-B. Procurar um familiar pelo nome.
2. Pelo mapa, abrir o lote 5, conferir a ficha do titular e retornar. Conferir a busca, o zoom, o número do lote e o nome de referência. Testar no iPhone e no Android.
3. Comparar antes e depois a taxa dos dois lotes, os pesos do rateio, as cotas solares, os medidores, as cobranças conjuntas e as casas independentes. Cancelar uma prévia. Verificar que a fatura fechada e os recibos continuam intactos.
4. Deixar leitura e observação em rascunho e editar somente o contato do responsável. Reabrir a tela e confirmar que esses campos não foram gravados junto com o contato.
5. Testar contas reais de homologação nos perfis técnico, síndico, titular, coproprietário, familiar, conselho e caseiro. Um vizinho não pode abrir a ficha privada nem obter documentos por consulta direta. Verificar a renovação de sessão e a troca de perfil com uma consulta em andamento.
6. Conferir uma correção em análise, a solicitação de mudança de um cadastro aprovado e a trilha de auditoria de uma edição de lote. A aprovação e a correção são ações distintas.

## 0.3.132 · Revisão da usabilidade · Publicada em 27/12/2026

A [validação nº 77](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52113427382) passou com 494 testes e nenhuma falha. Foram 720 buscas e 1.320 verificações de tela, incluindo as 24 da arte. O navegador testou a chave virtual, o vídeo com movimento reduzido, a verificação do QR após perda de rede, a consulta de saldo, os dois caminhos de explicação da fatura, o cadastro de fornecedor, a troca do anexo e as indicações anteriores. A foto pendente sobreviveu ao fechamento da página e à reabertura offline. A reconexão produziu uma confirmação e a fila ficou vazia. O ensaio em banco isolado incluiu a apuração e a referência à ata, além de uma restauração independente de dados fictícios.

Testes com dados sintéticos em Node, banco PGlite, Chromium em 320, 360, 390, 430, 768 e 1366 pixels e três tamanhos de texto. Nenhuma cobrança, mensagem, votação ou operação real faz parte da validação. Ver [escopo e pendências](AUDITORIA_USABILIDADE_0_3_132.md).

## 0.3.131 · Pontal em 2150 e busca de convites · Publicada em 27/12/2026

A [validação nº 71](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52100305735) aprovou os 482 testes, a geração, 1.296 verificações de tela, 24 verificações na entrada e na ronda e 720 buscas simuladas. O menor contraste em 1.280 medições sobre fundos sólidos foi 5,91 para 1. Não há diferenças de arquivo entre o pacote testado e o integrado. O aplicativo foi atualizado da 0.3.130 para a 0.3.131 no navegador. Conferidas as duas capas e o resultado Pessoas na busca por “adicionar familiar” em Início e Mais na administração. Restauradas as escolhas anteriores sem emitir convites.

O roteiro de iluminação verifica o enquadramento da pescaria no Início, no Painel e em A+, o espaço para os controles, a troca entre dia e noite e a ausência da imagem na impressão. O roteiro de acesso inclui a tela de entrada e a ronda. A validação usa dados de demonstração, seis larguras de 320 a 1366 px e três tamanhos de texto no painel, no início e nas preferências. A conferência em aparelhos físicos permanece separada.

Reproduzida a falta de resultado para “adicionar familiar” na 0.3.130. O teste de regressão em tests/experiencia.test.js passou na revisão com a correção. O roteiro scripts/test-access-browser.mjs exercita os resultados no Início e em Mais com titular habilitado, administração, familiar, acesso de consulta e instalação sem suporte a convites. Verificar a limpeza da busca, a ausência de atalhos indevidos e a leitura em seis larguras e três tamanhos de letra. Na avaliação de campo, cancelar antes de gerar o código.

## 0.3.130 · Temas e prioridades da fase 5.3 · Publicada em 27/12/2026

A [validação nº 69](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52056717768) executou 481 testes, todos aprovados, sem exclusões. A verificação da sintaxe, a geração do aplicativo e os três roteiros do navegador no GitHub também passaram. O conteúdo integrado em `a0c83e5` é idêntico ao da revisão testada.

Na verificação após a publicação, o painel online e **Mais → Verificar atualização** indicaram 0.3.130. Na demonstração do site, foram selecionadas as 12 combinações de tema e iluminação. O Futurístico foi conferido visualmente nos dois períodos e permaneceu no modo noturno após a recarga. Ao final, foram restaurados o tema e a iluminação anteriores. A conferência não envolveu emissão de convites, importação em produção nem gravação de leituras reais.

Nos ensaios locais, passaram as verificações de sintaxe, 481 testes automatizados e a construção do aplicativo. A geração da prévia única conserva os avisos anteriores de import.meta do PDF.js. Testes com dados fictícios e banco isolado, sem movimentação financeira, envio externo ou alteração de medidores reais.

- scripts/test-iluminacao-browser.mjs em Chromium verificou Início e Painel, A+, dois perfis, seis temas, dois períodos, seis larguras de 320 a 1366 px e três tamanhos de letra. Foram 1.296 verificações de tela e 1.248 medições de contraste em fundos sólidos com mínimo de 5,91 para 1 nessa amostra. Não inclui todo texto sobre imagens ou gradientes nem certifica acessibilidade integral. Conferir a virada em outro fuso, o modo fixo e a impressão sem o robô. Os testes de Retrô verificam ampliação, teclado e identidade do tema.
- Em HTTPS local, uma atualização com CSS incompleto foi rejeitada. Os 153 recursos anteriores permaneceram disponíveis. A atualização íntegra instalou 158 recursos preservando Jardim e letra extra grande. O aplicativo reabriu sem rede em Retrô diurno fixo e voltou ao automático noturno. As duas imagens do Futurístico também abriram com o servidor desligado.
- Busca por convite e visualização dos papéis em perfis distintos, incluindo cancelamento e ausência de vínculo. Nenhum dado adicional na mensagem compartilhável. Exercitar ainda recibo, cadastro, recuperação, mapa, destaques, avisos, prioridades e o relatório por lote.
- Importação com registros fictícios. Conferir a competência e a aba base, comparar linhas, ignorar campos vazios, bloquear identificação ambígua e mudanças concorrentes. No ensaio em navegador com uma substituição, sem as duas confirmações não houve gravação. Depois delas, mudou somente a leitura de energia atual.
- Ronda sem internet com série existente. Conferir foto, correção, duplicidade, autorização vencida, mudança de cadastro e retomada sem duplicação. O reconhecimento usou placas sintéticas.
- 04.3 · No teste isolado da busca publicada, “convite” e “quero convidar” apontaram para Meu cadastro ou Pessoas, conforme o perfil, sem indicar convite ao familiar sem permissão. “Adicionar familiar” e “adicionar um familiar” não retornaram o destino. Incluir essas formas na próxima revisão e repetir a verificação de acesso.
- Em campo, observar o primeiro uso com moradores em iPhone e Android. Conferir letra ampliada, visibilidade sob sol forte e à noite, retorno à tela e retomada da ronda com equipamentos físicos. Usar dados de teste para simular os convites e a importação e não realizar pagamentos de teste.

## 0.3.129 · Fechamento por lote e auditoria da fase 5.3 · 27/12/2026

- Repetidos a verificação de sintaxe, os 462 testes originais e 11 roteiros de navegador. Com a nova verificação de acesso, os 463 testes passaram.
- Em banco local, testar a chave desligada e ligada, reaplicação da migração, vínculo principal, copropriedade, convite sem titularidade, conta de caseiro, cadastro inativo, vínculo retirado, sessão ausente e privilégios da fonte. A identidade informada no corpo da consulta não deve substituir a da sessão verificada.
- Em produção, na área individual de uma conta com vínculo próprio, reabrir Mais → Relatórios e testar a seleção dos meses de janeiro a novembro de 2026. Os 11 fechamentos abriram com lote, rubricas, total e situação, sem coluna de nomes. O teste não abrangeu o compartilhamento do PDF em aparelhos físicos.
- Na validação de primeiro uso, incluir um titular sem cargo de administração e um coproprietário. Acompanhar a troca de mês, a leitura com fonte maior e o retorno à tela anterior. Não expor dados reais em gravações ou exemplos.

## 0.3.129 · Fase 5.2 publicada em 27/12/2026

Testes locais com dados fictícios. 462 testes automatizados passaram. A verificação de sintaxe e a construção passaram. A prévia empacotada conserva os avisos de import.meta do PDF.js. Os roteiros de navegador usam Chromium. Não representam observação de moradores nem testes em celulares físicos.

- 27/12 · scripts/test-retro-acessibilidade.mjs cobre 378 combinações em seis telas, sete larguras, fontes de navegador de 16, 24 e 32 px e três opções do A+. Inclui a fatura, setembro por extenso e o retorno do foco ao fechar o A+ ou a fatura pelo teclado.
- Em HTTPS local com dados fictícios, o aplicativo rejeitou uma atualização com a imagem do lago incompleta e preservou o cache da 0.3.128. Após correção, instalou os 153 recursos da 0.3.129 mantendo Jardim e letra extra grande. Na instalação limpa e na atualização, reabriu o Retrô sem rede com quatro fontes locais e a paisagem. O carregamento externo legado de fontes foi bloqueado no ensaio.
- 185 · scripts/test-retro-browser.mjs verifica Início do morador, painel, os dois menus Mais, Letra e tema e recebimento, em seis larguras e três tamanhos de texto (108 combinações). Passaram a escolha pelo A+, busca e Mais, a persistência após recarregar, o retorno ao Claro, a retirada da paisagem na mídia de impressão e a conferência dos campos de escolha. O contraste mínimo entre os sete textos e fundos medidos no Início foi de 6,51 para 1. Falta observar moradores usando o Pontal em aparelhos reais, inclusive sob sol forte e com ampliação do sistema.
- Prioridades em 320, 360, 390, 430, 768 e 1366 px com três tamanhos de texto. Uma conta parcial vencida e uma de hoje aparecem em filtros distintos, com exclusão de canceladas e quitadas. Um toque abre o filtro, dois chegam à conta. A quarta tarefa fica recolhida. Uma leitura pendente conduz ao campo correto.
- Conferir a Central, balancete do mês selecionado, recibo, Pix, histórico, mapa, destaques, acesso, Conecta e Vida no Pontal. Para o Conselho, verificar versão superada, voto já registrado, quórum atingido e consulta sem permissão de decidir.
- Executar scripts/test-prioridades-browser.mjs, scripts/test-ronda-browser.mjs e scripts/test-placa-browser.mjs com Node, playwright-core e CHROME_BIN. O teste da placa usa o leitor real em JPEGs sintéticos, desliga a rede após o preparo e varia o consumo mantendo a mesma série. Em duas rondas simuladas sem etiqueta, o leitor reencontrou o lote 9-B ao lado do 9-A. A captura com baixa nitidez ficou sem a indicação de fotografar até a imagem melhorar. O teste do fluxo simula câmera, reconhecimento e servidor para reproduzir conflitos, reconexão, repetição e troca de competência.
- Em PostgreSQL local com dados fictícios, verificar reaplicação, autoria, validade da delegação, foto efetivamente recebida e não retirada, duplicidade de série, divergência da etiqueta e competência encerrada. O teste local não mede concorrência de várias conexões.

### Verificação da publicação em 27/12/2026

Passaram a [validação automática](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52049757547) e a [publicação](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52050918892). Conferidos o número 0.3.129 no painel online, Prioridades, Relatórios por assunto e o tema Retrô em A+. As quantidades de leituras, faturas e pagamentos permaneceram iguais após a migração e a publicação.

### Prova de campo durante o uso

1. Verificar a operação em iPhone e Android. Manter os ensaios com dados fictícios em ambiente isolado. Na operação real, usar apenas dados conferidos. Preparar a rota com internet e aguardar o aviso do leitor. Incluir hidrômetros e relógios de energia parecidos, lotes contíguos e dois lotes do mesmo titular. Não transferir dados de teste ao fechamento real.
2. Fotografar placa e visor na primeira visita. Confirmar lote, tipo e série com e sem QR. Repetir com sombra, reflexo e placa parcialmente encoberta. Registrar recusas e sugestões incorretas separadamente. Bloquear o piloto diante de vínculo incorreto.
3. Sincronizar, preparar outra competência no mesmo aparelho e em outro autorizado. Repetir em ordem diferente, sem sinal e com o visor alterado. Confirmar nova foto, perda de rede no envio, recuperação da fila e ausência de duplicidade.
4. Observar síndico, conselheiro, morador e caseiro sem instrução prévia. Medir conclusão sem ajuda, toques, retornos e dúvidas. Verificar se sabem dizer o que foi salvo e o que ainda depende de confirmação.

## 0.3.128 · Fase 5 de usabilidade (publicada em 26/12/2026)

O [fluxo 64](https://github.com/PontalSerra/condominio-serra-da-mesa/actions/runs/52030553252) verificou a revisão `8d78769`. Foram 439 testes aprovados, verificação de sintaxe, geração e três roteiros em Chrome. Na verificação local, também foram exercitados os roteiros de comunidade, mapa de moradores e destaques. Os cenários automatizados usaram dados de exemplo e serviços simulados. As verificações de layout incluíram larguras de 320, 360, 390, 430, 768 e 1280 ou 1366 px, conforme o roteiro, e três tamanhos de letra nas rotas principais.

- A entrada direta do morador com a rota padrão da administração reproduziu 25 opções abertas, duas ações A+ e busca inativa. Após a correção, uma ação A+, nenhuma opção de busca antes de digitar e um único destino para “recibo”. A volta do mapa preserva “lote 4”. O Início oculta o atalho específico quando o único pagamento está anulado.
- Com dois lotes, uma fatura em aberto e outra quitada, a partir do Início, um toque abre o mapa ou a fatura, dois geram o Pix ou abrem o recibo. Na administração, um toque abre Novo aviso, Registrar recebimento ou Enviar faturas. Contagem de ações em cenário controlado, sem pagamento nem envio real.
- A consulta do Caixa e os relatórios foram testados com estorno, devolução e baixa concorrente no envio do comprovante. A prévia de leituras foi cancelada sem gravar. A prévia solar tratou dois lotes como uma cota e bloqueou chaves repetidas.
- Na ronda, uma foto ficou na fila local durante a interrupção da conexão. A conta errada não a enviou. Após a retomada e a perda simulada da resposta de confirmação, houve um único envio. Câmera, autenticação e servidor simulados.
- Em HTTPS local, a instalação limpa da 0.3.128 guardou 143 recursos, sem aviso de atualização indevida. A troca a partir de uma 0.3.127 com instalação simulada concluiu e o aplicativo reabriu sem rede. Também foi exercitada a retomada de uma instalação antiga interrompida, fechando e reabrindo o navegador com o mesmo perfil. A migração da foto, sua repetição e a reversão foram testadas em banco temporário.

Depois da publicação, na sessão do navegador conectado ao site, o botão Atualizar aplicativo mudou a versão exibida de 0.3.127 para 0.3.128. Conferidos os atalhos da administração. Em Minha área, a busca por “recibo” retornou Pagamentos e recibos. A consulta por lote abriu o mapa com os lotes vinculados agrupados. Voltar preservou a busca. Consulta limpa e painel administrativo restaurado. Nenhuma operação financeira ou comunicação externa foi realizada.

### Avaliação de primeiro uso com pessoas

Meta proposta para a próxima rodada da melhoria nº 94. Usar uma base de demonstração com dados fictícios. Convidar pessoas com níveis diferentes de familiaridade com celular. Entregar um objetivo por vez, sem nomear os botões. Evitar ajudar antes de a pessoa pedir. Usar a versão instalada no próprio sistema móvel quando possível. Registrar os resultados por tarefa e perfil, sem identificar a pessoa.

| Perfil | Pedido em linguagem cotidiana | Resultado observável |
| --- | --- | --- |
| Morador | Mostre onde fica o seu terreno. | Identifica todos os lotes vinculados e volta ao início. |
| Morador | Quanto falta pagar e como você pagaria? | Confere valor, mês e vencimento e chega ao Pix sem pagar. |
| Morador | Mostre como provar que pagou o mês anterior. | Abre o recibo certo e distingue o mês já pago. |
| Morador | A luz da área comum apagou. Como avisaria a administração? | Encontra a ocorrência, identifica quem a recebe e sabe como acompanhar. |
| Administração | Prepare um aviso para duas famílias. | Confere o público e cancela sem publicar. |
| Administração | Um depósito apareceu no extrato. Como você o registraria? | Encontra o recebimento correto e confere titular, competência e valor antes de salvar. |

Em cada tentativa, anotar primeira escolha, desvios, tempo, pedidos de ajuda, conclusão e nota de facilidade de 1 a 5. Perguntar “O que você esperava encontrar aqui?” no ponto de dúvida e “O que foi agradável ou cansativo?” ao concluir. Proposta de meta por tarefa em dez tentativas do perfil correspondente, distribuídas entre iPhone e Android, com pelo menos nove conclusões sem ajuda, mediana de facilidade de pelo menos 4 em 5 e nenhum erro de titular, destinatário, valor ou competência. Repetir as tarefas problemáticas com pessoas que ainda não as conhecem. As metas não são resultados.

Pendências de aparelho físico incluem vídeo e som, retorno do e-mail, instalação, QR em outro aparelho, compartilhamento nativo de PDF pelo WhatsApp e ronda em campo. A prévia offline gerada ainda emite avisos de import.meta na biblioteca PDF.js.

## 0.3.127 · Avisos e envio de faturas (melhoria 186 — publicada em 26/12/2026)

Fluxo #61 aprovado com 400 testes, geração e três roteiros de navegador. GitHub Pages #162 concluído em 26/12/2026. Conferir o mural sem competência financeira. Criar aviso geral e direcionado, pesquisar lote e nome, manter a seleção ao filtrar e verificar o bloqueio sem destinatários. Testar a visão do condômino sem ações administrativas. Conferir o envio do PDF individual e a preparação de dois meses no mesmo arquivo. Repetir em iPhone real a escolha da conversa e do anexo antes de enviar. Testes automáticos usam dados fictícios. Reversão pela versão 0.3.126, sem migração.

## 0.3.126 · Instalação, mapa, busca e Pix (melhoria 185 — publicada em 24/12/2026)

Testes locais de busca, subdivisões e grupos, seleção e quitação, regressão de recebimentos e financeiro. GitHub Actions #59 aprovado com 396 testes, verificação de sintaxe, geração do aplicativo e três roteiros no navegador com dados fictícios. Conferidos os quatro temas na instalação e o Pix de 320 a 1.280 px, em três tamanhos de texto. Conferir em iPhone e Android físicos a instalação nativa e o retorno ao app. Reversão da interface pela versão 0.3.125, sem migração.

## 0.3.125 · Primeiro acesso e convite (melhoria 184 — publicada em 24/12/2026)

Preparação: 3 testes locais específicos aprovados (hash de convite, senha livre e checklist unificado). Sintaxe dos módulos modificados conferida. Guia PDF de três páginas gerado a partir do HTML e conferido visualmente, sem exigência antiga de senha. Incluído roteiro Chromium com serviço de autenticação fictício (sem cadastro ou envio real), para convites, validação e recuperação em seis larguras. GitHub Actions #56 aprovou os 390 testes, sintaxe, build e roteiros de navegador, inclusive o primeiro acesso com autenticação simulada. GitHub Pages #158 implantou a versão. Configuração real do Supabase Auth e iPhone físico pendentes.

## 0.3.124 · Usabilidade financeira (melhoria 183 — publicada 24/12/2026)

Preparação: 24 testes locais específicos aprovados (7 de usabilidade financeira, 2 de navegação e 15 de recibo). Incluídas verificações reais em Chromium no roteiro de CI: mensagem prévia de abatimento de novembro, consulta de novembro, relatório, imagem acessível em 320/390/760/1280 px e retorno, além da regressão do recibo único. Execução GitHub Actions #54 concluída: 388/388 testes aprovados, 0 falhas; sintaxe, build e navegador aprovados. Publicação autorizada e deployment #153 concluído com sucesso. Validação em iPhone físico/conta real pendente.

## 0.3.123 · Recibo único e emissão independente

Correção da melhoria 182. Quinze testes específicos executados localmente: quitação, parcial/crédito, várias faturas, parcela, estorno, transferência/retificação, histórico, consulta escopada sem finance_entries, PDF carimbado e assinatura, centavos excedentes, documento único multipágina, parcial/crédito sem carimbo, cancelamento, troca de sessão, falha e ausência do recibo duplicado. Incluído teste Chromium com a interface real em demonstração, sem dados reais, para histórico, baixa e download em seis larguras. Conferência física no iPhone permanece pendente.

## 0.3.122 · Recibo de quitação no recebimento

Melhoria 182. Onze testes específicos automatizados em ambiente isolado: quitação integral, parcial/crédito/zero, várias faturas, parcela anterior, estorno, retificação/transferência/saldo inicial/data ausente, histórico, PDF de uma página com carimbo e assinatura sem Pix, histórico de morador, titular incorreto/troca de sessão, estorno após atualização e assinatura ausente. Sintaxe dos arquivos alterados conferida; PDF fictício A4 renderizado e inspecionado visualmente. Integração da tela simulada com DOM em Node; navegador local indisponível (binário Chromium ausente), sem teste de interface real no iPhone nem acesso a dados financeiros de produção.

## 0.3.121 · Lotes de mesma titularidade no mapa

Melhoria 181. Dezessete testes automatizados (destaques, mapas e PostgreSQL isolado) passaram, inclusive proprietário com dois lotes, coproprietários, vínculo convidado, conta externa/anônima, ausência de titular, homônimos, subdivisões e lotes separados. Testes de navegador em 320, 360, 390, 430, 768 e 1366 px: contorno unido, seleção vermelha, ficha única, foto ampliada e miniatura, retorno, zoom, tema escuro, texto maior e acesso pelo destaque. Os quatro conjuntos reais têm arestas compartilhadas e formam um contorno único cada. Conferência em aparelho físico pendente.

## 0.3.120 · Mapa dos lotes em destaque

Melhoria 180. Sintaxe de app.js/destaques.js, nove testes Node de gerenciamento, edição, opção do mapa, acesso direto, caminho permanente e ocultação para destino indisponível aprovados; conferência do RPC real com convidado cadastrado confirmou 35 lotes, sem permissão para administrar destaques. Chromium local indisponível (executável ausente); teste visual em navegador e iPhone físico pendentes. Não foram alterados destaques reais nos testes.

## 0.3.117 · Mapa dos lotes e identificação ampliada

Melhoria 178. PostgreSQL isolado: acesso por titular, coproprietário, conta autorizada e administração, bloqueio anônimo, externo, caseiro e vínculo inativo, exclusão de CPF/telefone/endereço/saldo/croqui, lotes subdivididos, fotos permitidas, preferências explícitas, titular sem conta e duplicidade de coproprietário. Testes unitários de mapa e navegação atualizados; mapa administrativo preservado. Chromium com dados fictícios: 320, 360, 390, 430, 768 e 1366 px; consulta, zoom, foto ampliada, nome, rancho, lote exato, miniatura vermelha/seta, voltar, foto ausente, tema escuro e letra maior. Conferência iPhone físico pendente.

## 0.3.116 · Fotos e comentários na Vida no Pontal

Melhoria 177. Teste em PostgreSQL isolado (PGlite, tabelas e regras antecedentes, auxiliares de autenticação simulados): criação, aviso legado, foto válida/inválida, substituição, preservação e retirada, concorrência por versão, exclusão e cascata, comentários, moderação, acesso de morador e conta externa, tentativa de falsificar autor, visitas/ocorrências e fotos de obras. Interface em Chromium com dados fictícios: 320, 360, 390, 430, 768 e 1366 px; criação, compressão, ampliação, troca, retirada, estado resolvido, comentários nas duas seções e moderação; letra maior e ausência de rolagem horizontal. Sintaxe e digests do cache conferidos. Resta conferir em iPhone físico.

## 0.3.115 · Transparência por mais dois segundos após o vídeo

Melhoria 176. Reproduzido o corte da 0.3.114 com redução de movimento e em Assistir. Na 0.3.115, verificação de sintaxe e 25 testes locais em Node aprovados. Em Chromium com dados simulados, 28 cenários passaram em cinco perfis, sete larguras e três tamanhos de letra, incluindo Pular, segundo plano e aviso posterior. A conferência visual em 390 × 844 mostrou o menu e o quadro final sobrepostos. Na administração técnica com redução de movimento, a transição continuou por 2,05 s após o fim do som e por 2,04 s em Assistir. Confirmados áudio, silenciamento, espera pelos dados, primeira instalação e atualização de 0.3.114 para 0.3.115 com 141 arquivos no cache. Pendente a conferência no iPhone físico.

## 0.3.114 · Entrada sem repetição na primeira instalação

Melhoria 175. Em Chromium com HTTPS local, sessão simulada e instalação nova, a 0.3.113 repetiu a entrada quando o navegador assumiu o controle no meio da transparência. Na 0.3.114, tanto o toque na entrada quanto Pular resultaram em uma única navegação, com o menu disponível após a instalação. As atualizações da 0.3.112 e da 0.3.113 para a 0.3.114 mantiveram o pacote anterior até a ativação e os 140 arquivos esperados no novo cache. Os 24 testes selecionados em Node e a verificação de sintaxe passaram. Os 28 cenários de entrada passaram novamente no navegador com a faixa de som definitiva. O navegador de testes usou fontes locais e dados de demonstração.

## 0.3.113 · Transição do tucunaré para o menu

Melhoria 174. Em Chromium local, as versões de 2 e 3 s foram comparadas com sessão simulada. A variação de opacidade foi medida durante a exibição. A tela do perfil já estava montada quando a transparência começou. O vídeo começou com áudio, seguiu até o fim e manteve o último quadro durante a parte final da transição. A verificação de sintaxe e os 19 testes selecionados de mídia, acesso, cache, boas-vindas, menus e instalação passaram em Node.

A variante de 3 s passou por 28 cenários no navegador. Foram usados perfis simulados de morador, síndico, administração técnica, caseiro e coletor. Foram testados 320, 360, 390, 430, 568, 768 e 1366 px de largura, três tamanhos de letra, navegação após a abertura, Pular antes e durante a reprodução, redução de movimento, aviso de abertura, saída para segundo plano e toque na transição. Sem alteração de dados financeiros. Resta conferir a reprodução no iPhone instalado.

A mídia de entrada manteve o fluxo H.264 original, verificado por comparação dos dados de vídeo. A faixa AAC estéreo de 48 kHz ficou com pico verdadeiro de −2,6 dB e sonoridade integrada de −17,5 LUFS. No navegador com sessão simulada, o analisador detectou sinal de áudio em cada segundo da cena iniciada por toque. Também foram verificados o bloqueio simulado de som, Ativar som, Silenciar, Pular, a retomada pelo ícone, a sessão lenta, Assistir e a saída.

O botão “Toque para entrar” ficou visível e acessível nos 21 pares de tamanho de letra e largura. O vídeo aguardou o toque no instante zero. As duas notas da gaivota foram identificadas também na decodificação em mono, antes do salto. Em Chromium local, a atualização da 0.3.112 conservou o pacote anterior até a ativação e passou aos 140 arquivos da 0.3.113. A conferência offline incluiu os arquivos de interface. Os vídeos são carregados pela rede.

## 0.3.112 · Boas-vindas sobre o lago

Melhoria 173. Cinco testes do módulo passaram em Node, com sessões e reprodução simuladas. Entrada autenticada, espera de 15 segundos sem reprodução, primeiro toque com áudio desde zero, toque repetido, Pular antes e durante, interrupção, bloqueio de áudio, economia de dados, retorno, Assistir e saída. Áudio AAC verificado no arquivo. Estimativa de medidas com Manrope nas larguras 320, 360, 390, 430, 568, 768 e 1366 px. Prévia local indisponível no navegador. Conferir no iPhone instalado a área de toque, o volume, o encerramento e o acesso direto por Pular.

## 0.3.111 · Som nos vídeos de entrada e saída

Melhoria 172. Verificar Som do vídeo marcado e fixo com a antiga preferência de silêncio ausente, ativada e desativada. Testar entrada, Assistir, Silenciar e nova cena com áudio. No WebKit com sessão simulada, testar bloqueio de áudio e bloqueio de toda reprodução automática, ativação por toque, Pular e desconexão anterior ao vídeo de saída. A reprodução em aparelho físico depende da permissão do navegador e do volume.

## 0.3.110 · Vídeo de entrada e saída para todos

Melhoria 171. Verificar entrada e desconexão com a preferência antiga desativada, ativada e ausente. Em WebKit com contas simuladas, conferir a administração, o morador, o caseiro, a coleta e a criação de conta para leituras. Confirmar marcação fixa em Mais → Tela e som, reprodução manual, Pular e desconexão anterior à cena de saída. Sem rede, permitir o acesso às funções offline.

## 0.3.109 · Reprodução do tucunaré no celular

Melhoria 170. Verificada a sequência de abertura do painel técnico e aviso mensal com dados fictícios em WebKit e Chrome. Em WebKit, testar também a sessão lembrada com cache, entrada por senha, reprodução automática bloqueada, áudio por toque, carregamento lento e saída. Com redução de movimento, confirmar que Assistir funciona e que a ativação local persiste ao recarregar. Falta validar no aparelho físico.

## 0.3.108 · Vídeo ao reabrir o Pontal

Melhoria 169. Em WebKit e Chromium com sessão simulada, conferir a entrada inicial, a recarga e o retorno pelo ícone. Verificar que a cena não se repete em retorno imediato nem sobre formulário alterado. Simular o bloqueio de áudio, depois o bloqueio total de reprodução automática, testar Reproduzir vídeo, Pular, falta de rede e redução de movimento. Conferir no iPhone físico após a atualização.

## 0.3.107 · Tucunaré na entrada e na saída

Melhoria 168. Conferir a entrada com senha, chave de acesso e sessão lembrada. Recarregar a página e acessar a ronda por link direto sem repetir a cena. Conferir Pular, Silenciar e Ativar som, inclusive com áudio automático bloqueado. Testar em retrato e paisagem, sem rede e com redução de movimento. Validar que a sessão já terminou durante a fuga e que uma falha no vídeo libera a navegação.

## 0.3.106 · Divisão do saldo bancário

Melhoria 167. Conferir a soma das três partes, a liberação ao saldo comum, o resultado financeiro, a virada anual, reenvio, proteção de acesso e estorno. Verificar no celular a consulta por toque, a persistência e o retorno à conta bancária.

## 0.3.105 · Baixa de reservas vinculada a despesas pagas

Melhoria 166. Simular duas saídas maiores que a reserva. Conferir o histórico anterior à liquidação, a baixa na data do pagamento, a justificativa, a igualdade do Caixa e o novo ciclo em dezembro. Validar a restrição de leitura, a rejeição de duplicatas e o efeito de um estorno.

## 0.3.104 · Letras manuscritas distintas no Conselho Fiscal

Melhoria 165. Conferir as três letras manuscritas na tela e no PDF, inclusive datas, acentos e nomes compridos. Os testes de aprovação e emissão permanecem na mesma suíte.

## 0.3.103 · Conferência do Conselho Fiscal e liberação do fechamento

Melhoria 165. Conferir carimbos por assento, código único, data de Brasília, PDFs e leitura no celular. A primeira aprovação, votos duplicados e versões antigas não liberam a emissão. Duas aprovações distintas da versão atual permitem o fechamento e mantêm o vínculo com a conferência no histórico.

## 0.3.102 · Carimbo de quitação na fatura individual

Melhoria 164. Conferidos geração A4, alinhamento, carimbos azul e vermelho, conversão do horário para Brasília, identificação do recebimento e acesso restrito a dados autorizados. Os testes também conferem fatura em aberto, quitação conjunta, histórico com recebimento vinculado, estorno e atualização do cache.

## 0.3.101 · Tela de acesso e preferência de tema

Melhorias 162 e 163. Focar e-mail e senha em sete dimensões de tela e nos temas claro e escuro. Reabrir a instalação com preferência do sistema escura e verificar que o tema claro escolhido permanece. A reprodução em navegador não inclui o teclado nativo do iPhone.

## 0.3.100 · Tucunaré sobre o lago

Melhoria 160. Verificar lago.html em 320, 390 e 430 px, o acesso pelo histórico, a simulação do modo instalado e a preservação da instalação padrão. Em iPhone físico, conferir a prévia do ícone no Safari e a abertura pela Tela de Início.

## 0.3.99 · Identidade visual e 1ª revisão do ícone

Melhoria 159. Conferir o ícone claro em 60 px, os ícones do manifesto e o histórico da versão inicial. Abrir Mais → Configurações → Identidade visual. Validar o PDF, o ZIP, a carteira, os documentos gerados em três larguras de tela, a leitura do QR de teste e o conteúdo do Estatuto. Conferir o atalho em aparelhos reais quando disponíveis.

## 0.3.98 · Tucunaré nos documentos do Pontal

Melhoria 158. Conferir a presença do tucunaré nas vias de faturas, recibos e relatórios, inclusive nas várias páginas de um pacote e nas abas do Excel. Validar a leitura do QR em PDF, o histórico em cinza e a largura da tela em 320, 390 e 1280 px com dados fictícios. Comparar o texto do Estatuto e do Guia com a versão anterior e conferir os links do Guia.

## 0.3.97 · Papel de jornal no histórico de 2025

Comparar as faturas de 2025 no perfil de morador, em Faturas e Pix e nos Relatórios. Conferir a textura na lista, na tabela, no detalhe e no PDF de uma página. Verificar a leitura em telas estreitas, a consulta de despesas com anos misturados e a abertura de anexos sem filtros de cor. Confirmar que os controles administrativos seguem restritos.

## 0.3.96 · Faturas históricas por competência

Conferir a consulta cinza do morador, as duas seleções administrativas, o agrupamento de lotes, a frase integral e o PDF em uma página. Testar todos os estados de origem, inclusive quitação confirmada. Conferir abril original e maio sem a coluna anterior. Verificar o acesso aos originais separado da fatura e a restrição dos extratos. Confirmar que os relatórios comuns conservam suas cores.

## 0.3.95 · Consulta unificada de faturas

Conferir no celular e no computador o filtro conjunto, a troca de grupos e o retorno de Abrir fatura. Conferir um registro mensal por grupo, os valores e a linha da planilha. Testar o resumo PDF, as restrições de extrato e a ausência de Pix e seleção de pagamento em 2025. Verificar a listagem, o ZIP e o envio das faturas operacionais.

## 0.3.94 · Histórico de 2025 por lote

Verificados isolamento do razão, seleção de lote, retorno fora de ordem, ausência de ações financeiras e integridade de arquivo. Conferidos acessos no banco com perfis administrativos e de condômino, bloqueio de extratos e vínculos por conteúdo. Conferir também abertura e download no aparelho após atualizar.

## 0.3.93 · Conferência do Caixa antes da abertura

24 testes locais passaram, incluindo as quatro verificações novas da prévia, estornos, devoluções, saldo negativo, corte por dia e abertura de janeiro. Controle de acesso testado em transação com administrador, morador e conta sem vínculo. Validação visual em aparelho físico e conciliação com extrato atualizado pendentes.

## 0.3.92 · Documentos históricos de despesas

Validar abertura de comprovante e fatura de arquivo, acessos negados sem vínculo, estorno e retirada de documento. Testar a consulta com morador e administração, sem divulgar registros privados no repositório.

## 0.3.91 · Despesas pagas do condomínio

Rodar node --test tests/despesas-pagas.test.js. Conferir conta administrativa, morador vinculado, conta sem vínculo e anônimo. Validar histórico anterior à abertura, estornos, parcelas, documentos de pessoal, restrição dos recebimentos e retirada de anexo. Em celular, validar prévia, download e envio de imagem ou PDF. Não usar pagamentos reais nos testes de escrita.

## 0.3.90 · Instalação no celular e painel de uso

Executar node --test tests/convite-icone.test.js tests/instalacao-facil.test.js. Em aparelho físico, validar entrada pelo WhatsApp, Safari, Android com e sem confirmação nativa, retomada, adiamento e acesso pelo ícone. Verificar os três totais no painel. A opção Já tenho o ícone não confirma uso.

## 0.3.89 · Central de relatórios e energia solar no celular

Rodar node --test tests/solar-celular.test.js. No iPhone, conferir os atalhos, o mês dos recebimentos, a seleção para extrato, a imagem sem nomes e o salvamento. Cancelar o compartilhamento antes do envio. Conferir indisponibilidade em perfil de coleta e ausência de imagem antiga ao falhar a consulta.

## 0.3.88 · Uso do Pontal instalado no celular · nº 152

Executar node --test tests/uso-temporario.test.js e a suíte geral. Verificar cadastro anterior sem visita, navegador, abertura instalada, retorno pelo navegador, reconexão, familiar, restrições de acesso e fim da coleta. Conferir a tela Uso por morador com fonte ampliada e o PDF. Em aparelhos físicos, verificar o primeiro acesso autenticado pelo ícone após a atualização.

## 0.3.87 · Ícone do Pontal depois do cadastro · nº 151

Executar python tests/telas/primeiro_acesso.py para simular iPhone, Android, navegador dentro de aplicativo, instalação direta cancelada, aplicativo em modo independente e computador. Conferir o ícone, o retorno à área do morador e a ausência do código no endereço de instalação. A confirmação do sistema operacional requer aparelho físico.

## 0.3.86 · Primeiro acesso guiado · nº 150

Executar python tests/telas/primeiro_acesso.py com Playwright e Chromium. O teste local simula o convite, a divergência de senhas, a volta à aba original, a confirmação em outra aba, dados pessoais, endereço, propriedade, foto, documento e rancho até a conclusão. Validar também o convite no celular com o navegador habitual e o retorno pelo aplicativo de e-mail.

## 0.3.85 · Tabelas e colunas no celular · nº 149

Executar `python tests/telas/verificar.py` com Playwright e Chromium. O teste usa dados fictícios e percorre a navegação da administração e do morador, seções, relatórios e formulários de 320 a 1440 px nos três tamanhos de letra. Conferir valores, lotes, crédito, ações e impressão. Repetir com `npm test` e `npm run check`. A simulação local não cobre sessões reais ou aparelhos físicos.

Resultado em Chromium local com dados fictícios em 14/12/2026 — 103 cenários em sete larguras e três tamanhos de letra, sem falhas detectadas nas 2.163 combinações. Abertura de Extrato e Lançamento conferida sem gravar. A consulta coletiva do morador foi testada separadamente por Início e Mais. Conferidos também os modelos de ronda e conselho, nove páginas de entrada e apoio e a troca do cache com arquivo desatualizado. Sintaxe válida e 285 testes automatizados aprovados. O teste do cache acompanha a versão do pacote e o de pessoas verifica a referência em maiúsculas. Recursos restritos à conta técnica foram revisados no código.

## 0.3.84 · Contribuições de energia solar no celular · nº 148

Abrir Energia solar pelo Início e por Mais. Verificar nomes longos e múltiplos lotes, cota, recebido, saldo, crédito e situação nos três tamanhos de letra, de 320 a 1440 px.

## 0.3.83 · Consumo e rateios no celular · nº 145 e 146

Conferir Consumo e Rateios em 320, 390, 430 e 1080 px nos três tamanhos de letra. Cobrir divisor em litros e em metros cúbicos, unidade pendente, zero, planilha consolidada e rateio calculado.

## 0.3.82 · Consulta coletiva da energia solar · nº 147

Na visão do condômino, abra Energia solar pelo início e pelo menu Mais. Confira cotas quitadas, parciais e em aberto, inclusive com o menu Mais ativo. Verifique que o painel coletivo aparece uma vez e que a edição fica na administração.

## 0.3.81 · Registrar despesa paga · nº 144

No celular, abrir Caixa, registrar uma despesa com comprovante e enviar o formulário duas vezes. Conferir saída única e saldo zero. No banco de teste verificar repetição, comprovante inválido, acesso de morador e valor divergente.

## 0.3.80 · Alinhamento e nome preferido · nº 143

Comparar a posição inicial dos nomes em linhas com foto e com seta e as dimensões antes e depois de carregar a foto. Testar 320, 360, 390, 412, 430, 768 e 1080 px e os três tamanhos de letra. Conferir o nome preferido do titular com coproprietário na lista, nos lotes e na saudação de cobrança, a busca pelo nome civil e os nomes individuais na ficha.

## 0.3.79 · Nomes no cadastro · nº 142

Conferir titular com cargo, coproprietário com contato antigo, homônimos, busca por nome civil, foto e dois convites pendentes. Verificar nomes e fotos em 320, 390, 430 e 1080 px com as três opções de tamanho do texto.

## 0.3.78 · Fotos, identificação e lotes de cobrança · nº 141

Conferir acesso de consulta, casa independente, busca por ambos os nomes e distinção entre titular e familiar. Comparar largura e altura das linhas com e sem foto em 320, 390, 430 e 1080 px, com letra normal e maior.

## 0.3.77 · Planta em tela inteira · nº 140

Verificar todos os lotes no enquadramento inicial, ampliação, retorno a 100%, rotação, abertura da ficha e volta à lista. Testar pinça, arraste e toque no lote após soltar os dedos.

## 0.3.76 · Planta do condomínio · nº 140

Conferir orientação vertical e horizontal, ampliação, seleção de terreno, abertura por teclado, lotes sem vínculo e acesso restrito. A geometria aproximada serve à identificação administrativa.

## 0.3.75 · Mapa no cadastro de lotes · nº 140

Conferir alternância, abertura por número ou marcador e ampliação. Verificar coproprietários, nome do cadastro quando falta foto e agrupamento das subdivisões.

## 0.3.74 · Suspensão do banner do WhatsApp

Verificar que a tela inicial mantém os outros destaques durante a suspensão. Validar também a falha na consulta de destaques e a atualização do cache da interface.

## WhatsApp · Atendimento privado · v32 · 13/12/2026

Os 25 testes locais passaram com dois bancos de teste isolados. A simulação de HTTP 400 com erro 131037 verifica o registro restrito dos códigos, a permanência da mensagem na fila e a prevenção de duplicatas. Falta validar a entrega real após a liberação da Meta. Conferir um novo “Oi” no privado, menu recebido no aparelho e confirmação de entrega no sistema.

## WhatsApp · Atendente virtual · v28 · 13/12/2026

Rodar `node --test tests/whatsapp.test.js tests/atendimento.test.js`. Cobrir mensagens novas assinadas, texto livre e quatro perguntas do perfil, número diferente, grupo, recusa, evento repetido, retorno fora de ordem, foto, PDF, convite, pedido ao síndico e falha de entrega. Testes em banco isolado. Na homologação real, iniciar por “Oi” no privado, conferir as opções, pedir localização e validar no painel a entrega e o atendimento humano. Não enviar cobrança de teste.

## 0.3.73 · WhatsApp da Administração

Verificar início e término em Brasília, convivência com outros destaques e ausência no modo de demonstração. Conferir o número dos links, download da vCard com e sem rede, botões em 320 a 1280 px e letra ampliada. Conferir a importação na agenda em aparelhos Android e iOS na homologação.

## 0.3.72 · Gerenciar destaques

Abrir Gerenciar destaques com registros existentes. Em demonstração, editar, salvar, criar, encerrar e cancelar. Conferir o formulário com texto ampliado. Testar falha de leitura e nova tentativa, sem repetir gravações.

## 0.3.71 · Dados pessoais na ficha

Validar perfis individuais e administração, respostas atrasadas, telefone com DDD, endereço longo, coproprietários, familiar sem conta e leitura ampliada. Confirmar que o CPF não aparece na relação geral.

## 0.3.70 · Cadastro de pessoas e histórico de cargos

Conferir busca sem acentos e por lote, coproprietários no mesmo nível, vínculo familiar e manutenção dos vínculos por identificador. Verificar seleção de representantes distintos, convites e retorno à ficha sem salvar. Validar os três tamanhos de texto entre 320 e 1440 px. Em banco de teste conferir bloqueio a usuários comuns e anônimos, histórico de cargos e preferência sem número de telefone.

## 0.3.69 · Pagamentos nos saldos por mês

Conferir em Faturas e em Pagamentos e recibos os meses pagos e os parciais. Verificar pagamento direcionado, distribuição sem mês indicado, crédito inicial, excedente e histórico importado. Simular larguras de 320 a 1440 px nos três tamanhos de letra.

## 0.3.68 · Pessoas no celular

Com dados de demonstração, validar Pessoas e Lotes de 320 a 1440 px nos três tamanhos de letra. Conferir se cada ficha cabe sem rolagem lateral e os seis botões abrem as ações do registro correto. Em 430 px o botão Regras de cobrança deve ficar em uma linha.

## 0.3.67 · Acesso e simplicidade

Verificação local com dados fictícios. npm run check e npm test, 251 testes. Conferidos o bloqueio de gravação de recursos guardados, a preservação de registros e a navegação nos perfis simulados. Larguras de 320, 390 e 1.280 pixels no Chromium, tema Sol e letras padrão e extra grandes. Repetir no Safari e com leitor de tela. Confirmar sem transacionar que o técnico vê Recursos guardados, que o morador vê quatro serviços de Vida no Pontal e que o recibo devolve o foco à origem.

## 0.3.66 · Centavos para a próxima fatura

Testar 10.000 combinações de centavos, virada do ano, alternância entre manual e automático, transferência isolada por responsável, recomputação sem duplicidade, permissões, validação no banco, planilha e demonstrativo. Conferir que o ajuste não cria pagamento nem modifica faturas antigas.

## 0.3.65 · Edição na conferência de cadastros

Testar a edição dos cinco campos, CPF duplicado, datas inválidas, controle de acesso, conflito de revisão, integridade dos anexos, histórico, manutenção de pedido alheio ao campo alterado e retorno à mesma ficha. Simular cancelamento, falha de gravação e nova tentativa em 320, 390 e 1280 px.

## 0.3.64 · Destaque na tela de faturas

Conferir o título com e sem crédito, histórico, seleção única ou múltipla para Pix e saldo em retificação. Verificar o tamanho e o peso do título nos quatro temas em 320, 390, 430 e 1280 px.

## 0.3.63 · Decisão sobre pedidos de correção

Validar isolamento entre contas, decisão por administrador, recusa de revisão ou motivo desatualizado, manutenção do pedido, dispensa sem recibo do titular e sem substituição do documento. Simular 320, 390 e 1280 px, cancelamento e falha de comunicação.

## 0.3.62 · Conferência e acompanhamento de cadastros

Simular apenas pedidos em aberto e depois duas correções recebidas. Verificar contagens, navegação isolada, confirmação após carregar fotos, encerramento da última ficha e reabertura sem pendência administrativa. Validar também o retorno à fila após correção no banco de teste. Larguras simuladas de 320, 390 e 1280 px.

## 0.3.61 · Correções obrigatórias e nova conferência

Cobrir acesso de outra conta, fechamento do aviso sem correção, tentativa de salvar dado divergente, frente preservada, arquivo incompleto, finalização do rancho e liberação automática. Conferir o retorno de um cadastro revisado ao início da fila e a recusa de uma revisão desatualizada.

## 0.3.60 · Conferência de cadastros e comprovantes

Verificar conta comum e administrador, cadastro incompleto, imagens em separado ou combinadas, escolha de PDF com uma e duas páginas, tentativa de correção fora da própria conta e versão desatualizada. Testar registro manual, terceiro, falha no anexo e duplicidade. Verificar pausa global e modelos pendentes sem envio real.

## 0.3.59 · Saldos anteriores no lembrete · melhoria 120

228 testes passaram. Uma simulação combinou dois saldos anteriores e a fatura da véspera em uma mensagem. Cobertos pagamento parcial, estorno, fatura paga, outro titular, importação sem duplicidade, revisão, saldo consolidado, lista extensa e fins de semana. Sem uso de telefones reais.

## 0.3.58 · Comprovante bancário em Recebimentos · melhoria 119

224 testes aprovados, com isolamento de acesso e preservação do lançamento. Em telas de 320, 390 e 1280 px, simulações de inclusão imediata, posterior, falha de envio, nova tentativa sem repetir a baixa, download e acesso individual. Não gravar dados pessoais em testes.

## 0.3.57 · Escolha dos avisos pelo WhatsApp · melhoria 117

222 testes passaram. Incluídos recusa, várias mudanças de ideia, nova sessão, outro titular, acesso anônimo, mudança de telefone, pedido de saída externo e bloqueio de tela desatualizada. Testes de interface a 320, 390 e 1280 px. Sem mensagens reais.

## 0.3.56 · Vencimento e atendimento pelo WhatsApp · melhorias 117 e 118

220 testes passaram. A competência novembro de 2026 mantém 20/12, dezembro vence em 20/01/2027, janeiro em 22/02 e maio em 21/06. Simulação do calendário mensal de dezembro de 2026 a dezembro de 2036 sem divergências na véspera. Verificados cancelamento livre, pausa para revisão, primeira entrega por adesão e seleção dos modelos sem disparos.

## 0.3.55 · WhatsApp do Pontal · melhoria 117

Verificados em ambiente local o acesso administrativo, o bloqueio de perfis indevidos, o cancelamento com o número curto, a recusa de autorização abreviada, o piloto gratuito e a validação de arquivos. Download simulado em 320, 390 e 1280 px. Anexo JPEG real recuperado e verificado no servidor, sem gravar outra cópia. Relatório testado com múltiplos testes técnicos. Antes da ativação conferir a autorização do responsável e cada modelo de utilidade.

## 0.3.54 · Controles do Caixa

Testar a virada com base fictícia, conta de dezembro paga em janeiro, estorno, devolução solar, histórico de retificações e perfil sem permissão. Conferir as visões por responsável, último fechamento, vencimento no mês anterior e próximas semanas. Comparar o resultado com PDF e Excel. Antes do uso real, conferir o demonstrativo com o extrato junto ao síndico.

## 0.3.53 · Sair sem desconectar

Verificar a seta na tela inicial, a volta de segundo plano sem menu, o cancelamento e a desconexão explícita. Verificar também o retorno de telas internas e o aviso de alterações pendentes.

## Gestão · 0.3.52

- Conferir síndico com mandato regular, subsíndico e vagas do Conselho. Simular as viradas de 2027 e 2028, criação de cargo aberto, nomeação, alteração concorrente e remoção de ocupante sem alteração das permissões.

- Conferir a seleção obrigatória de pessoas para o síndico e os três conselheiros, inclusive a edição de vaga inicial. Conferir o lote do síndico, a ordem da eleição e a ausência de campos de nome livre.
- No banco de teste, conferir rejeição de conta inválida, CPF inconsistente, conselheiros repetidos e cadastro sem vínculo. Confirmar que o servidor usa o nome do perfil e que a listagem administrativa não retorna o CPF completo.
- Conferir os fluxos em larguras de 390 e 1280 pixels e verificar a atualização do aplicativo instalado.

## Pessoas e Gestão · 0.3.51

- Em Pessoas, conferir o cadastro existente do caseiro antes da tabela dos proprietários e a abertura da identificação pela ação da linha. No Fechamento, conferir que Cadastro do caseiro abre Pessoas com Salário por competência expandido. Conferir a tabela e a contagem de proprietários nas duas telas.
- Em Gestão, conferir os conselheiros antes do síndico em mandatos independentes e legados. Testar com a conta vinculada, sem retrato e após a troca do vínculo de um conselheiro inicial. Conferir o resultado na visão administrativa e na visão de um morador com acesso.

## Área de Eleições

- Preparar uma eleição futura e um mandato menor. Conferir a exibição da justificativa e a restrição à gestão antes da publicação.
- Conferir que inscrições e urna dependem do Estatuto em vigor. Após abertura das inscrições em homologação, enviar e analisar candidatura, verificar o prazo e o bloqueio de pendências na apuração.
- Distribuir códigos anonimamente. Validar uma cédula por código, fim do prazo, contagens, empate e consulta restrita a totais após o encerramento.
- Registrar aclamação com candidatura única do síndico vigente, confirmação da assembleia, quórum e ata. Conferir o bloqueio enquanto há candidaturas concorrentes.

## Eleições em versão piloto

- Abrir **Gestão → Eleições · Piloto**. Conferir o acesso para a administração técnica e para o síndico vigente. Conferir a restrição para visitantes e demais usuários, inclusive pelo endereço direto.
- Abrir as regras e consultar o modelo de ata antes de votar. Registrar uma candidatura fictícia, abrir a votação a partir da confirmação e conferir a candidatura na cédula e na apuração.
- Para os dois cargos, simular inscrição com cobrança vencida em aberto e verificar o bloqueio. Mudar a situação para **Em dia** e conferir o registro e a inclusão na cédula.
- Na conta técnica, abrir o teste privado, conferir o bloqueio de candidatura vencida e gerar uma ata simulada para um titular em dia. Apagar o teste e conferir a remoção da lista e do resultado da tela. Confirmar a restrição da consulta para as demais contas.
- Testar voto em branco e no limite de candidaturas de cada cargo. Conferir a ata curta, o detalhamento dos 31 votos de exemplo e a confirmação de ciência. Ao recarregar, o piloto inicia um novo exercício.

## 0.3.19

- Abrir o cadastro incompleto e conferir o nome em branco. Completar a selfie e enviar as duas imagens da identidade. Conferir que contas de outros moradores não conseguem ler o documento.
- Informar o nome do rancho e conferi-lo no Painel e na carteira horizontal. Em outra conta, selecionar a opção de rancho sem nome específico.
- Conferir as abas em celular e desktop, as seções de Cadastros e os retratos dos vinculados e dos contatos do Plano de Navegação. Conferir a indicação de menor de idade no cadastro administrativo.
- Salvar as medições e a data unificada em rascunho. Alterar o salário-base somente no cadastro do caseiro e conferir que salvar leituras preserva esse valor e a inclusão nas taxas.
- Registrar um pagamento fictício de duas competências. Conferir a descrição, os abatimentos, o saldo, o total e a exportação do relatório por competência. Repetir a conferência após devolução parcial.
- Distribuir um adendo solar com centavos entre cotas ativas. Conferir a soma, o histórico e a reaplicação com o mesmo identificador.
- Conferir no Controle de Melhorias que os pedidos desta versão têm resultado individual.

## 0.3.18

- Retificar fatura fictícia de R$ 100 já quitada para R$ 120. Confirmar a preservação do ID, da data, do pagamento e do histórico. O Pix novo cobra somente R$ 20 após a aprovação e a emissão.
- Conferir a planilha mensal resumida A4 em retrato com 31 responsáveis e situações Paga, Parcial e Em aberto.
- Conferir conta do caseiro no aparelho. Verificar ronda e consumos da casa. Abrir leituras, cadastro geral e faturas com contas distintas.
- Registrar uma saída de teste, selecionar dois contatos, aguardar atraso e confirmar a volta. Conferir a visibilidade do aviso para as duas contas escolhidas.
- Homologar o WhatsApp somente após configurar o número, o modelo e o agendamento. Usar destinatários de teste que aceitaram os avisos.

Validação adicional da 0.3.15: título aprovado; dois lotes separados por “e”; titular e familiar; nascimento/endereço na própria carteira; parentesco recebido no convite sem conceder permissão de titular; consulta pública sem dados pessoais; endereço do Pontal na abertura, fatura e carteirinha.

# Validação dos recebimentos — 0.3.15

Casos: depósito atual quitando fatura antiga; consulta independente do mês do pagamento; cancelamento posterior sem nova saída; devolução efetiva pela data da saída; datas futuras; ausência de depósitos fictícios para baixas históricas; conciliação entre resumo e relatório. As funções do razão e os dados financeiros permanecem preservados.

# Validação — 0.3.14

Verificações automatizadas: `npm run check`, `npm test` e `npm run build`. A suíte cobre cálculos existentes, isolamento de dados, documentos, mandatos, carteirinha e autenticação, além de importação histórica atômica/idempotente, faturas preservadas, pagamentos indicados, estornos de recebimentos já vinculados ao histórico e representantes distintos.

A conferência local de interface usa dados fictícios: Pix de uma ou várias faturas; vencimento em destaque; ausência de nova cobrança do saldo transportado; carteirinha horizontal nas telas 320×568, 390×844 e 844×390; QR; cadastro obrigatório; busca e edição de endereço; vínculo de coproprietário; ordenação por nome e lote.

Verificações após publicar: versão 0.3.14 no rodapé, deploy concluído, arquivos publicados correspondentes ao código, manifesto e ícones disponíveis, atualização do cache e consulta pública de token inválido sem dados pessoais. Câmera, Face ID, instalação, leitura do QR em outro aparelho e atualização do ícone dependem também dos dispositivos reais. Nenhum teste local é apresentado como teste em um iPhone físico.

Dados reais, planilhas, diagnósticos de importação e cópias de segurança não pertencem ao repositório público. As planilhas consolidadas são lidas sem recalcular fórmulas; a validação da importação verifica preservação, vínculos e conciliação dos registros.

## Ronda de leituras 0.3.17

- [ ] Testar Farofa e substituto em contas distintas, com expiração e revogação. Confirmar que nenhuma conta de coleta recebeu permissões financeiras.
- [ ] No telefone usado na ronda, preparar com internet, testar voz em português e capturar em modo avião. Conferir códigos de fábrica, QR próprios, etiqueta danificada, dois medidores no mesmo lote, reflexo e leitura ao ampliar.
- [ ] Fechar e reabrir o PWA desconectado, completar a coleta em outra ordem e voltar à rede. Conferir horário de captura, fila, duplicidade e avisos falados.
- [ ] Testar aplicação em rascunho, soma de medidores do mesmo responsável, leitura anterior divergente e ausência justificada. Testar impressão e ZIP. Confirmar leitura e foto somente dos lotes vinculados.
- [ ] Após habilitar o agendamento na base de homologação, confirmar exclusão dos arquivos vencidos com retenção das leituras e da trilha de conferência.
- [ ] Conferir PG, pagamento parcial, estorno e totais da competência. Conferir o Estatuto e alternar entre Administração e Minha área no celular e no computador.

## Portal do morador · candidato 0.3.37

A suíte Node passou em 182 testes. Em Chromium local, a navegação do morador, os lotes múltiplos, o acesso a faturas e a busca foram verificados em 320, 390, 768 e 1280 px. O teste de navegador do Conecta usa dados sintéticos para simular mudança de situação, consultar o nome no novo grupo e abrir um grupo vazio. A consulta à definição da função de eleições no banco hospedado confirmou que o registro de urna aberta é restrito na área individual. O ensaio de navegador usou dados de teste e não realizou votos nem cobranças no condomínio.

No navegador, uma única fatura em aberto apareceu com o valor do respectivo titular e já selecionada ao abrir o formulário de Pix. Com quitação integral de exemplo, o mesmo cartão passou a “Tudo em dia” e abriu o histórico de pagamentos.

## Eleições remotas · 0.3.38

No PostgreSQL local foram verificados reaplicação da migração, eleição antiga em andamento, quórum, lista de titulares, acesso do representante designado, titular de vários lotes, repetição de voto, voto em branco, limites de escolhas para síndico e Conselho, encerramento e apuração. As funções de consulta não devolvem parciais. O navegador foi verificado em 390 e 1280 px com respostas simuladas do serviço, inclusive perda da resposta após confirmar o voto. Reabrir Eleições exibe a confirmação.

## 0.3.118 · Melhoria 179 — candidata

- Sintaxe do aplicativo e módulos: npm run check passou.
- 45 casos selecionados passaram (novo relatório, razão, visão de débitos, cobrança individual, recebimentos e imagem solar). Cenários: parcial, quitação, cancelamento, vencimento hoje/amanhã, histórico sem data confirmado, desconhecido em conferência, agrupamento de lotes, ordem, três/quatro competências e totais.
- Renderização em canvas local com 35 linhas fictícias: 1080 × 2244 px, inspecionada visualmente; quatro competências e totais cabem em imagem única.
- Não concluídos: testes gerais que dependem de xlsx não instalado; navegador Chromium indisponível no executor. Ainda falta exercitar login administrativo e de morador, fluxo completo de baixa em ambiente isolado, PWA/cache e menu de compartilhamento no iPhone/WhatsApp. As verificações no aparelho físico continuam registradas como pendentes. Nenhum pagamento de produção foi alterado ou enviado.
- Revisão de compartilhamento: confirmação administrativa explícita antes do clique (sem diálogo bloqueante que possa consumir a ativação do navegador), botão Compartilhar foto, PNG com MIME image/png e instrução de envio por Fotos/Galeria se o WhatsApp exibir documento. Teste simulado da folha nativa, download, indisponibilidade, troca do filtro, perda de autorização e descarte da imagem passou.
- Teste do instalador PWA com os três módulos afetados: rejeitou arquivo antigo e gravou o conjunto somente com hashes corretos. Inventário confirmado contra 0.3.117 (um único arquivo novo, três hashes novos, nenhum arquivo retirado). Não foi possível testar o pacote completo sem todos os recursos locais nem o iPhone físico neste executor.

- Publicação em 21/12/2026: GitHub Pages, execução 144 concluída com sucesso. Em demonstração web pública, sem Supabase, a atualização 0.3.117 → 0.3.118 foi ativada; verificados Central de relatórios e Caixa → Débitos, PNG renderizado e download concluído, três/quatro competências, ordenação, confirmação, pagamento fictício de R$ 10 e atalho do recibo, perfil de titular sem acesso ao relatório nominal. Nenhum pagamento real nem envio de WhatsApp foi realizado. Folha de compartilhamento em iPhone físico ainda não exercitada.

## 0.3.119 — Divisórias finas da melhoria 179

- 49 testes selecionados passaram; verificados desenho de bordas em três/quatro competências, dimensões, totais, compartilhamento, saldo e integridade do cache.
- Sintaxe geral aprovada (npm run check). Renderização fictícia de 35 linhas: 1080×2244 px. Tabela e rodapé coincidem pixel a pixel com a prévia aprovada. Nenhum pagamento real ou envio de mensagem durante os testes.
