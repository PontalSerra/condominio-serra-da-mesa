## 0.3.145 · Melhoria 205 · Vista da proa no lago de Serra da Mesa · 02/01/2027

A tela carrega o componente de proa sob demanda no mesmo acesso do GPS. Ele reaproveita as leituras da própria trilha, sem acessar as trilhas de terceiros. A consulta avulsa pede localização somente ao toque, sem persistir nem enviar as coordenadas. Fechar a vista interrompe os sensores da consulta e preserva uma gravação em curso. O desenho considera leituras de até 20 segundos com precisão informada de até 40 m. A bússola é auxiliar, com correção local aproximada de −22° para janeiro de 2027 (WMM2025). A direção do deslocamento pode diferir da proa.

A imagem Sentinel-2B 22LGK de 01/01/2027 e o modelo de superfície GLO-30 foram projetados na zona UTM 22S. A máscara de água usa as bandas verde e infravermelha e a classe de água da cena. A margem emersa foi interpolada com a cota de referência de 441,17 m na barragem (ONS). O recorte visível não acompanha mudanças no nível da água. O cálculo de perspectiva usa uma altura de observação de 1,63 m e campo horizontal de 80°. Os panoramas A a D ficam separados do relevo que o aparelho calcula para o GPS. Os dados de superfície em relevo.webp são codificados sem perdas. Não recomprimir. A malha local de 10 m é interpolada e a resolução original do relevo é de cerca de 30 m. O horizonte distante usa máximos em células de 100 m. O céu, a água, a vegetação e a proa são ilustrativos. Céu de Greg Zaal e Jarod Guest, Kloofendal 48d Partly Cloudy (Pure Sky), Poly Haven, CC0.

Contains modified Copernicus Sentinel data 2027. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

O pacote v03145 verifica código e recursos estáticos. Sem alteração de tabelas, permissões ou formato da trilha. Para reverter, restaurar o pacote 0.3.144 do commit 20f4126 e conferir o cache sem apagar o armazenamento do aparelho.

## 0.3.144 · Melhoria 204 · Relógio da bomba entre os lotes 1 e 2 · 02/01/2027

A sequência da coleta usa o tipo do medidor e o primeiro número do grupo de lotes. O resumo por voz agrupa os medidores de cada lote e mantém os pontos comuns na posição do percurso. O pacote v03144 preserva a fila local e os vínculos das fotos. Não há migração de banco. Para reverter a ordem, restaurar o pacote anterior sem apagar a fila.

## 0.3.143 · Melhorias 202 e 203 · Foto e voz na ronda · 02/01/2027

O JPEG permanece sujeito aos limites de tamanho. A indicação de qualidade pede conferência e mantém as verificações de identificação. A troca de foto e a confirmação revalidam o rascunho na mesma transação do IndexedDB. A voz é solicitada durante o toque antes das esperas da câmera, inclusive quando a lista de vozes ainda está vazia. Falhas de voz mantêm o texto e a captura disponíveis. O pacote v03143 também verifica o arquivo de armazenamento local. Em caso de reversão, preservar a fila em cada aparelho.

## 0.3.142 · Melhoria 201 · Ronda por lote e reabertura sem internet · 02/01/2027

Aplique a migração incremental `supabase/migrations/20270102123000_ronda_por_lote_201.sql` antes de liberar a interface. As posições da coleta têm UUID por mês, local e tipo. O servidor valida o vínculo, a função do usuário e o estado da competência. A mesma confirmação pode ser reenviada. Se houver conflito entre aparelhos, a foto já recebida permanece. Identificação de série e aplicação ao rascunho continuam separadas.

O pacote v03142 guarda somente arquivos estáticos e confirma sua presença via MessageChannel. A lista mínima e a fila ficam em IndexedDB, por conta e competência. A retomada exige a mesma sessão local. A consulta de pendências cadastrais e as permissões continuam obrigatórias com rede. O retorno à versão 0.3.141 exige suspender a coleta por local e preservar as filas, a migração, os vínculos e a conferência no servidor. Nunca apagar os dados do navegador com envios pendentes.

## Portal 1.2.2 · Melhoria 200 · Navegação no celular · 01/01/2027

O portal carrega dois blocos independentes no próprio HTML. Um inicia as condições do dia e o outro ativa os controles públicos. Os dois usam hashes exatos na política de conteúdo. A área dos moradores carrega a configuração e o cliente de autenticação sob demanda, com a mesma origem do serviço do portal. O limite de dez segundos para leitura inclui a sessão e a resposta completa do Livro de visitas. Operações de escrita não são repetidas automaticamente.

## Portal 1.2.1 · Condições do dia · 01/01/2027

O painel público usa o mesmo cálculo solar e as mesmas rotinas do guia, compilados com a página. A política de conteúdo autoriza o trecho exato por hash. A consulta de hoje usa apenas o serviço público, sem credenciais. Leituras em memória são sinalizadas como pendentes se uma atualização falhar. A notificação de nova leitura de chuva ocorre somente após a confirmação do envio autenticado. Ver PORTAL.md para recompilar e verificar.

## 0.3.141 · Melhoria 199 · Trilha GPS e pontos privados de pesca

O GPS usa watchPosition em primeiro plano. Posições com precisão pior que 40 m, leituras antigas ou saltos incompatíveis interrompem o traço. A volta congela a ida e inverte a ordem dos trechos desenhados sem unir lacunas. A grade local não contém batimetria nem calcula rotas. A tela bloqueada pode suspender a coleta. O GPS nunca reinicia sozinho depois de fechar o app.

IndexedDB local por conta e passeio, com pontos gravados em blocos. A consulta do histórico não liga a localização. Somente ao escolher compartilhar é criada uma cópia temporária no servidor. Os lotes enviados contêm apenas data, coordenadas, precisão e número do trecho. As paradas podem ser percebidas no traçado. Os nomes e marcadores de pesca não entram na sincronização. Revogar elimina a cópia e bloqueia o reenvio. Confirmar a volta também a elimina.

A migração 20261231214000_trilha_navegacao_199 usa o dono do plano, a lista já cadastrada de destinatários e o relógio do servidor. Sem acesso administrativo implícito. Prazo máximo de leitura de 24 horas após a previsão e limpeza horária com pg_cron. Aplicar a migração antes da interface. Para recuar, restaurar os arquivos anteriores sem apagar os planos e manter a limpeza das cópias temporárias.

## 0.3.140 · Melhoria 196 · Recebimento conjunto e saldo credor

A rotina pontal_record_split_payment exige administração autenticada, reutiliza o recebimento existente e registra a parcela solar na mesma transação. Vincula a destinação em payment_adjustments a solar_transactions pelo mesmo identificador. Confere titular, precisão, saldo esperado e repetição. O depósito original permanece íntegro. O cancelamento integral também reverte a parcela solar. Uma devolução anterior exige conferência antes de cancelar. A rotina interna de regularização fica fora do acesso dos clientes.

A instalação usa a migração 20261230134500_recebimento_solar_196.sql antes da troca de versão. Conferir os privilégios, o saldo da cota e a soma de entradas após aplicar. Para retorno da interface, preservar a base e as vinculações. Suspender as baixas conjuntas e reconciliar os vínculos antes de qualquer alteração de esquema. O recibo separa o crédito gerado da posição atual quando já foram emitidas faturas posteriores.

## Portal 1.1.0 · Melhoria 198 · 30/12/2026

Reutilizar a série horária já disponível e respeitar a virada do dia em Goiás. Exibir a referência à temporada de defeso somente no período verificado. Preparar o anexo no dispositivo, renovar o consentimento após a troca de arquivo ou público e manter as permissões e a moderação da função existente.

## 0.3.139 · Melhorias 192, 194 e 195 · Mapa, passeio e acesso ao Pontal

O indicador administrativo usa os vínculos, a confirmação da conta e a existência da ficha disponível para a administração. Aprovação documental, instalação e presença são informações independentes. Ausência de informação não equivale a ausência de cadastro. O total do mapa conta titulares distintos. Pessoas também inclui vínculos familiares. A seleção de lotes com o mesmo titular preserva as diferenças entre casa e terreno e cada parte de um lote subdividido mantém seu número.

A planta gera os símbolos em SVG. A maquete, carregada sob demanda, projeta a geometria em canvas e calcula um trajeto local dentro do polígono da via. Nenhum croqui privado integra os arquivos de distribuição. A curva lakeSide define o lado da água. O relevo, os barcos, a extensão do lago e as fachadas são ilustrações. A câmera de passeio fica no caminho calculado. A iluminação automática acompanha o aplicativo, com entardecer nos 45 minutos anteriores ao pôr do sol. A animação respeita a preferência por movimento reduzido. A vista comunitária ignora a situação cadastral. As rotas externas recebem o ponto usado pelo atendimento do condomínio, sem origem, identificação individual ou leitura de GPS pelo Pontal.

Aplicar 20261230060000_maquete_pontal_194.sql antes da distribuição. A função pontal_people.lot_map() devolve também o booleano built, sem mudar permissões ou dados existentes. Para reverter, restaurar a distribuição completa da versão 0.3.138, inclusive o cache do aplicativo, e a definição anterior de pontal_people.lot_map() em 20261221233000_mapa_grupos_titularidade.sql. Conferir a consulta e o mapa após reabrir.

## 0.3.138 · Melhoria 193 · Devolução da ficha ao morador

A fila reconhece pedidos sobre fichas já conferidas sem apagar a aprovação anterior. Uma solicitação por conta usa o filtro de entrada existente. A API valida o perfil, a revisão e os campos solicitados. O formulário salva os dados e as referências aos anexos juntos. Somente imagens novas da conta são aceitas, com uma foto para cada lado solicitado. Um documento originalmente combinado requer os dois lados. A decisão sobre o conteúdo é humana. A resposta a outro motivo é visível na conferência e não modifica permissões.

Para reverter, primeiro tratar as solicitações abertas pela interface atual. Conservar os pedidos, os arquivos e os registros de conferência. Com a fila nova vazia, reverter o pacote e restaurar as funções e a vista anteriores da série 125, 127, 130 e 133. Remover a política complementar e revogar as novas entradas da API. Não remover colunas com histórico.

## 0.3.137 · Melhoria 191 · Data do Pix e acerto dos pagamentos em atraso

O razão reproduz pagamentos, créditos e estornos em centavos. O acerto usa a diferença entre valores apurados e itens já faturados, por responsável, dívida, baixa e rubrica. Suportar a versão anterior para leitura e implantar os dois serviços de lembretes com a versão nova antes de mudar a regra para 2. A migração 20261228140000 preserva a programação, inclui a regra na conferência fiscal e valida os vínculos antes da emissão. A data prevista da solicitação não é usada como prova. O ID bancário opcional fica em tabela privada com unicidade e operação atômica administrativa.

Em caso de falha, preservar todas as faturas, comprovantes e vínculos. Antes da primeira incidência, restaurar em conjunto as funções anteriores do banco, serviços e pacote da interface. Após emissão com encargos, manter o leitor da regra 2 e fazer correção adiante, sem apagar itens ou movimentos. Não restaurar só a interface antiga com a regra 2 ativa.

## 0.3.136 · Melhoria 190 · Encargos por atraso · Publicada em 28/12/2026

A migração encargos_190_ipca_sidra instalou a regra restrita, a série e a verificação da data do Pix. A configuração administrativa está programada para o primeiro dia de atraso em Brasília. A RPC pontal_late_terms fornece a regra e a série para consulta, sem permissão de escrita pelos perfis do aplicativo. O razão avança até cada baixa e até a consulta, mantendo o principal registrado. Os lembretes usam o mesmo cálculo, mantendo os controles de remetente.

O agendamento pontal-ipca-190 usa pg_cron e pg_net para consultar o SIDRA do IBGE, tabela 1737, variável 63, Brasil. Utilizar o primeiro dia completo após a coleta para cada índice. Verificar a primeira importação em fevereiro de 2027 e conferir a série antes de usar qualquer valor alternativo. A autenticação das funções permanece inalterada. Para reverter antes de 21/01, desativar a regra, manter a série e restaurar a versão anterior se necessário. Depois disso, reconciliar as baixas antes de alterar o cálculo.

## 0.3.135 · Melhoria 189 · Impressão de faturas em aberto · Publicada em 28/12/2026

Faturas e Pix usa a mesma lista de débitos abertos para mostrar e validar a seleção nos três formatos. Um saldo inicial sem fatura emitida fica fora do seletor. Se uma baixa ou retificação mudar o saldo ou a disponibilidade durante a consulta, a preparação é interrompida e a lista é atualizada.

A impressão usa uma cópia em ordem cronológica das linhas já conferidas. O arquivo de impressão é gerado no primeiro clique e fica separado do arquivo de download e compartilhamento. A opção Fatura e Pix reutiliza o código e a matriz QR do atendimento. Não há nova solicitação ao imprimir. Para reverter, restaurar os arquivos da interface e o cache da versão 0.3.134. Não há migração.

## 0.3.134 · Melhoria 188 · Agendamento de avisos

O campo publish_on é uma data civil em Brasília, independente do instante created_at. Valor nulo preserva avisos antigos. A restrição de leitura é cumulativa com as políticas de público. Minha área e as consultas de abertura também conferem o período. O fim inclusivo usa urgent_until e afeta o Início e o destaque de abertura. O mural mantém o conteúdo. Na virada do dia a interface atualiza os avisos sem fechar formulários. Se for preciso voltar à interface 0.3.133, manter o filtro e os dados no banco até resolver os agendamentos.

## 0.3.133 · Cadastro unificado de pessoas e lotes · Publicada em 27/12/2026

Os identificadores de pessoa, grupo de cobrança, lote e casa independente permanecem separados. O número pesquisado é comparado com os lotes do grupo financeiro. O vínculo de consulta fica identificado na ficha e não dá titularidade. A resolução do mapa exige correspondência inequívoca com os dados autorizados da sessão. Os dados pessoais são consultados ao abrir a pessoa, sem ampliar a resposta pública do mapa. O estado de uso pelo ícone é restrito à administração técnica.

A prévia usa o cálculo já existente em uma cópia do cadastro, numa competência automática em rascunho. Ela indica a referência e alerta quando há pendências, outros meses ou planilhas manuais. Não reescreve lançamentos, faturas, cotas ou regras de rateio. Leituras pendentes são mantidas na mesma competência, por identificador do responsável e campo.

A migração supabase/cadastro_unificado_133.sql depende de editar_conferencia_130.sql. A função pública usa os privilégios de quem chama e a função interna exige outro administrador e valida o vínculo. Retorna somente revisão, data e estado da conferência. Reutiliza a rotina existente de gravação. O gatilho de lotes utiliza a auditoria atual.

Para reverter a interface, restaurar os arquivos da versão anterior inclusive o cache. Caso seja necessário desfazer a migração, registrar antes quais objetos já existiam. Remover apenas as funções novas, primeiro a pública e depois a interna. Desfazer o gatilho somente se foi criado por esta migração e houver cobertura de auditoria. Preservar todos os registros de histórico.

Na implantação, as funções e o gatilho novos ainda não existiam. A migração foi aplicada antes da liberação da interface. As verificações de acesso e de integridade estão em TESTES_DE_HOMOLOGACAO.md.

## 0.3.132 · Revisão da usabilidade · Publicada em 27/12/2026

Sem migração, alteração de acesso ou revisão dos cálculos. A simulação usa cópias das regras e a função de cálculo existente. O Conselho compara os dados permitidos por vínculo e, na ausência de identificadores, por lotes inequívocos. A urgência guarda somente referências por conta no aparelho. A indicação do WhatsApp consulta o resumo sem fazer disparos. O ensaio de restauração abrange somente a base sintética. Para reverter, restaurar os arquivos da interface e o pacote de cache de 0.3.131. Preservar a fila local, preferências e registros confirmados.

## 0.3.131 · Pontal em 2150 e busca de convites · Publicada em 27/12/2026

O tema Futurístico usa um WebP de 1536 × 1024 com dois panoramas. O celular aproxima a cena da canoa e preserva a linha de pesca. A folha futuro.css se aplica apenas na tela. A prévia avulsa incorpora o WebP. O cache pontal-serra-app-v03131 inclui 157 recursos e verifica a integridade da imagem e da folha de estilo. Os antigos desenhos em SVG deixaram o pacote de instalação.

O filtro e o rótulo do atalho usam a mesma função de reconhecimento. As ações adicionar, incluir e cadastrar precisam estar associadas a um vínculo. Assim, a busca por “adicionar atalho” continua levando à instalação. A permissão depende do cadastro ativo selecionado e do perfil. Sem alteração de banco. A reversão da interface deve restaurar o pacote e o cache da 0.3.130.

## 0.3.130 · Temas e prioridades da fase 5.3 · Publicada em 27/12/2026

O pacote publicado usa o cache `pontal-serra-app-v03130`, com 158 recursos. A instalação confere os arquivos antes da ativação. A versão anterior pode continuar em uma janela aberta até a atualização. Não há etapa de migração de banco nesta entrega.

A chave local pontal_theme guarda a identidade do tema. A escolha anterior de um tema é preservada. O antigo auto e a ausência de escolha usam Sol, antes a identidade diurna padrão. A nova chave pontal_lighting aceita auto, day ou night. Sem opção explícita, usa auto. O horário é calculado localmente com as coordenadas já usadas pelo Pontal.

data-theme controla a identidade e data-lighting recebe o período efetivo. A retomada após suspensão e as mudanças em outra aba recalculam a iluminação. Uma falha de gravação mantém a preferência afetada em memória e informa o usuário. As duas imagens SVG do Futurístico estão no cache local e na geração da prévia. As novas folhas são restritas à tela.

A busca e a confirmação de convite usam o cadastro selecionado, os vínculos consultados na sessão e a permissão de gestão. A ausência de dados é indicada. Os nomes dos representantes não entram no texto compartilhável e o convite não altera a representação.

A importação se limita a uma competência em rascunho. Compara o titular e o grupo de lotes com a aba mensal e a PLANILHA BASE, separa rejeições e mantém leituras onde a origem está vazia. O usuário deve confirmar as abas e o ano, inclusive quando o arquivo não informa o ano. A tela pede confirmação adicional para substituições. Uma nova consulta antes da gravação detecta alterações. Cada atualização compara os valores anteriores no próprio comando. As gravações em várias tabelas e linhas continuam separadas. Em caso de interrupção, a tela alerta para conferir o que já foi gravado antes de refazer a prévia.

Na ronda, só oferecer a digitação de uma série existente quando faltarem a leitura automática e o código da etiqueta. Exigir correspondência única na rota completa e revalidar a autorização e o medidor antes de aceitar a foto. A digitação não cria uma nova associação.

## 0.3.129 · Fechamento por lote e auditoria da fase 5.3 · 27/12/2026

A migração `20261227041001_pontal_fechamento_condominos.sql` centraliza a permissão em `pontal_private.monthly_closing_allowed(uuid)`. A tela verifica a própria sessão. A função `monthly-closing` v8 valida a identidade e somente o serviço pode pedir a fonte com o identificador verificado. O banco revalida a permissão na leitura. A antiga fonte sem identificador perde o acesso do serviço. Nenhuma alteração em `pontal_has_my_area` ou nas outras consultas.

Em uma instalação nova, manter a chave de liberação desligada ao aplicar a migração após a 0.3.24 e a Ronda. Publicar a função com verificação de JWT e confirmar os perfis antes de ativar a consulta. Para suspender, definir `released=false` na linha única de `pontal_private.monthly_closing_release`. Manter a suspensão ao reverter o servidor e só reabrir com a verificação de titularidade em vigor.

## 0.3.129 · Fase 5.2 publicada em 27/12/2026

- Em 27/12, a migração isolada foi aplicada antes de publicar a interface. Confirmados o índice único, os privilégios e a recusa das duas funções sem usuário autenticado. A validação em campo foi programada para o uso real.
- 185 · Retrô usa as preferências locais existentes de tema e tamanho de texto. A ilustração de cartão-postal, o letreiro e os demais estilos ficam restritos à tela. As fontes Atkinson Hyperlegible, Bree Serif e Lobster são locais, com licenças em assets/retro. O cache verificado inclui o CSS, a ilustração e quatro arquivos de fonte. A prévia offline incorpora esses recursos. Para sair do Retrô, selecione o tema anterior em A+.
- 27/12 · O tratamento de cliques preserva o acionador antes do bloqueio contra toque duplo. Ao fechar, recupera o foco se o elemento ainda estiver na tela. A reorganização das colunas da fatura com letra ampliada fica restrita à janela do aplicativo na mídia de tela.
- O painel reutiliza os títulos e filtros de consultas-caixa.js. Mantém atrasos, vencimentos do dia e os sete dias seguintes em grupos distintos. A competência selecionada rege o fechamento. Os vencimentos consideram a data de hoje. Os atalhos não lançam pagamentos.
- Usar a identidade física do medidor, independente de titular, competência ou grupo de cobrança. A série textual preserva zeros e pontuação. Um único vínculo confirmado por foto recebida, autoria, rota aberta e acesso vigente pode completar uma série vazia. A função não substitui séries, tipos nem lotes. O índice recusa colisões. Duplicidades anteriores, se houver, exigem conferência antes da migração.
- A câmera captura o visor e a placa. O leitor local procura uma série indicada na placa, um código de fábrica detectável pelo navegador ou um identificador alfanumérico já conhecido. Exigir correspondência exata. Não inferir pelo formato da caixa ou pelos dígitos isolados do consumo. Os medidores comuns continuam usando as etiquetas.
- O leitor usa o motor Tesseract e o modelo local em vendor/ocr. Somente o coletor prepara os dois arquivos maiores, com conferência de integridade. O processamento em memória não envia a imagem a serviços de reconhecimento. Fotos aguardando confirmação ficam na fila da conta no aparelho. A sincronização repete somente o registro da série se a foto já foi recebida. O vínculo vale em outro celular depois de confirmado pelo servidor e atualizado na rota.
- O gerador do instalador recompõe também as seções posteriores à 0.3.23 que já existiam no arquivo consolidado. A migração da 0.3.129 mantém sua própria transação. A ausência das novas consultas preserva o uso de etiquetas.

## 0.3.128 · Fase 5 de usabilidade (publicada em 26/12/2026)

Manter as permissões, os recursos guardados e as regras de cobrança e rateio. O mês do arquivo permanece distinto do período operacional. Ocultar lembretes correntes e a memória de cálculo do mês ativo na consulta histórica. Usar o mesmo contato de cobrança na tabela, no arquivo CSV e na conversa assistida. Na falta do telefone do representante designado, impedir que a mensagem abra no contato do titular.

Reconsultar contas e baixas antes de salvar a despesa paga. Comparar datas, valores em centavos e descrição ou fornecedor. A revisão permite despesas legítimas semelhantes. A proteção contra toque repetido no formulário não garante exclusão mútua entre dispositivos diferentes.

A migração 20261226234100_achados_foto_obrigatoria.sql confere a definição da função instalada antes de alterar apenas o trecho que grava a foto. Interromper se a definição não for compatível. A migração não altera políticas de acesso nem apaga anúncios legados. Para reverter a mudança da função, usar o mesmo arquivo com a constante reverter definida como true, conferindo a definição instalada. Para a interface, voltar ao código e cache da 0.3.127. O instalador legado não inclui a migração. A aplicação da migração é separada.

Atualizar o SheetJS de 0.18.5 para 0.20.3 com o pacote oficial disponível em https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz, integridade fixada em package-lock.json e distribuição local em vendor. Não carregar planilhas de um serviço externo no navegador. Conferir o pacote local com npm audit, os relatórios e o teste de leitura no navegador.

Resolver a rota válida do perfil antes de compor o Início e ligar a busca. Cobrir a entrada direta na sessão, inclusive se a rota inicial pertencer à administração. Para decidir se há um atalho para recibo, adotar o mesmo valor líquido da consulta. O histórico de pagamentos não muda.

Na instalação, ler todas as respostas antes de gravar o pacote. Em Chromium, esperar as demais transferências sem consumir as respostas sem hash impediu a conclusão. Manter a verificação de integridade dos arquivos versionados e a confirmação do usuário para ativar a atualização. Não oferecer atualização se ainda não houver uma instalação ativa.

## 0.3.127 · Avisos e envio de faturas (melhoria 186 — publicada em 26/12/2026)

Separar o mural administrativo (mensagens) dos PDFs e lembretes de cobrança (envios). Manter as permissões e o filtro de público do mural. Cada destinatário corresponde a um cadastro de responsável, incluindo seus lotes agrupados. Reutilizar a geração de PDF e o compartilhamento nativo. Preparar um arquivo não prova o envio. Não alterar regras financeiras, permissões nem recursos guardados.

## 0.3.126 · Instalação, mapa, busca e Pix (melhoria 185 — publicada em 24/12/2026)

Gravar salva o cadastro. Somente instalação detectada, abertura como aplicativo ou confirmação explícita do ícone permite concluir. A declaração local não altera a medição de abertura pelo ícone. A busca usa destinos do perfil e dados autorizados da planta. Seleção de Pix guarda só identificadores na sessão e recalcula pelo razão. O recibo usa o recebimento de quitação existente.

## 0.3.125 · Primeiro acesso e convite (melhoria 184 — publicada em 24/12/2026)

Uma fonte de verdade para a lista de preparação do cadastro: convite-link.js. Reuso em página, mensagem, primeiro acesso e guia. A interface valida somente senha preenchida/confirmada; regras efetivas de aceitação continuam no Supabase Auth, com mensagens traduzidas. Não reduzir confirmação de e-mail, limites de requisição, permissões ou RLS; não armazenar senha nem e-mail adicional no aparelho. Manter sessão e códigos de convite existentes. Nenhuma migração. Rollback: republicar 0.3.124; se a configuração de senha do serviço for alterada à parte, documentar e restaurar só mediante decisão explícita.

## 0.3.124 · Usabilidade financeira (melhoria 183 — publicada 24/12/2026)

Revisão da experiência por etapas: mexer somente nos recursos ativos; não reativar nem refatorar guardados. Um documento por finalidade, mesmo gerador, com período confirmado. Não transformar posição atual em saldo histórico sem auditoria: o relatório deixa ambas as datas explícitas. Previsão de recebimento não grava nem recalcula regras; simula em memória com o próprio razão e mantém a confirmação original e a RPC existentes. Mover, não duplicar, a ação de imagem no painel de débitos. Rollback: republicar 0.3.123; nenhuma migração.

## 0.3.123 · Recibo único e emissão independente

Princípio permanente de manutenção reafirmado pelo administrador: uma finalidade, um fluxo e um modelo oficial. Substituir e remover os componentes obsoletos; não empilhar o antigo e o novo, nem duplicar ações ou documentos. Para pagamentos, um único recibo por recebimento (um PDF com todas as quitações vinculadas, quando houver). O anexo do banco é distinto e discreto; parcial/crédito não recebe carimbo de quitação integral. Reutilizar o mesmo gerador da fatura e consultar apenas dados indispensáveis com RLS; não depender de módulos alheios. Rollback: restaurar 0.3.122 apenas se necessário; sem migração.

## 0.3.122 · Recibo de quitação no recebimento

Melhoria 182. Reutilizar pdfInvoiceData e makeInvoicePdf, bem como o predicado único invoiceHasPaidStamp. Selecionar apenas faturas com saldo zero, valor original positivo, data válida, sem transferência de centavos nem retificação, cujo settlement_payment_id corresponda ao recebimento. Preservar comprovante genérico e anexo bancário; nunca inventar assinatura nem pedir Pix em quitação. Checar permissão e identidade da sessão antes e depois da geração. Cache v03122 com digests atualizados. Rollback: republicar 0.3.121; nenhuma migração.

## 0.3.121 · Lotes de mesma titularidade no mapa

Melhoria 181. RPC pontal_people.lot_map devolve map_group opaco, derivado do conjunto de titulares ativos (sem retornar IDs ou alterar permissões). A interface administrativa calcula a mesma equivalência pelos vínculos existentes. União apenas visual por arestas inteiras compartilhadas; se não há um contorno simples, conserva as formas separadas e a seleção comum. Mantém os números e campos administrativos por lote, e preserva as partes de titularidades distintas. Rollback: republicar 0.3.120; o campo adicional do RPC é compatível com a interface anterior.

## 0.3.120 · Mapa dos lotes em destaque

Melhoria 180. Reutiliza a rota mapalotes já disponível na navegação e o RPC comunitário pontal_resident_lot_map; nenhuma permissão de dados ou armazenamento é ampliada. A migração expande só a restrição CHECK do destino, mantendo os valores anteriores. Cache v03120 com digests atualizados. Rollback da interface: republicar 0.3.119, mantendo a restrição ampliada para não invalidar eventuais destaques já criados.

## 0.3.117 · Mapa dos lotes e identificação ampliada

Melhoria 178. RPC pontal_resident_lot_map (invocadora) chama função em pontal_people com verificação de vínculo ativo e seleção mínima de campos. Extrai apenas road/parcels/lakeSide do desenho; não retorna o documento original nem dados financeiros ou pessoais de cadastro. Usa a permissão de leitura de retrato existente e URL assinada de 900 s, respeitando restrições explícitas de compartilhamento já registradas. Ao trocar sessão, o mapa e o cache específico da tela não são reaproveitados. A tela de foto usa diálogo nativo, imagem inteira, número e miniatura com seta e preenchimento vermelho; compartilha geometria aproximada das subdivisões. Rollback: republicar a 0.3.116 e, se necessário, revogar execução exclusiva das duas funções novas, sem alterar dados.

## 0.3.116 · Fotos e comentários na Vida no Pontal

Melhoria 177. Reutiliza a compactação JPEG de 150 kB e a RPC transacional pontal_community_save, preservando a versão concorrente e as fotos de obras. A nova fase objeto mantém uma foto por aviso. A autorização de exclusão do aviso é limitada ao próprio autor ou administração; comentários têm chaves estrangeiras e políticas que herdam a visibilidade da publicação, sem permitir falsificação de autoria. Excluir uma indicação ou aviso remove os respectivos comentários. Para rollback da interface, retornar à 0.3.115; a migração é aditiva quanto aos dados e deve permanecer para não perder comentários/fotos já salvos.

## 0.3.115 · Transparência por mais dois segundos após o vídeo

Melhoria 176. Na 0.3.114, a redução de movimento e a reprodução manual impediam a transparência. Agora a entrada usa somente variação de opacidade, sem deslocamento, com o fundo do diálogo transparente desde a abertura. O último quadro do MP4 acompanha a instalação em WebP para manter a imagem depois que o reprodutor termina. O tempo adicional começa com o fim do vídeo. Se os dados demorarem, a transição aguarda a tela de destino com espera limitada. Pular e a ida para segundo plano liberam a tela. Para reverter, republicar a versão 0.3.114. Sem migração de dados.

## 0.3.114 · Entrada sem repetição na primeira instalação

Melhoria 175. A primeira ativação do service worker, por meio de clients.claim(), disparava controllerchange e recarregava a página no meio da abertura. Se a página começou sem controlador e recebeu o primeiro sem pedido de atualização, ela continua em execução. Trocas posteriores e a atualização aceita pelo usuário mantêm o tratamento anterior, inclusive a proteção de formulários em edição.

Para reverter apenas esta correção, reverter o commit da melhoria 175 e republicar o pacote 0.3.113. Não há migração de dados.

## 0.3.113 · Transição do tucunaré para o menu

Melhoria 174. A cena de entrada se dissolve por inteiro sobre a tela do perfil. A animação de opacidade começa quando a sessão está pronta e faltam cerca de 1 s de vídeo. O carregamento dos dados continua em paralelo. Em redes lentas, mantém-se o limite de espera existente. A duração aprovada é de 3 s, com o último quadro visível em transparência depois que o vídeo termina. A mídia de entrada usa um novo endereço para evitar o reaproveitamento da faixa anterior. O fluxo H.264 original foi mantido. A faixa AAC recebeu ajuste dos trechos baixos, controle de picos e saída gradual. O botão dourado “Toque para entrar” foi mantido sobre a foto do lago. Esse toque inicia o vídeo com som. A cena de saída continua na mídia anterior.

O chamado distante de gaivota está na própria faixa de entrada, sem nova requisição de rede ou outro reprodutor. São duas notas breves no primeiro segundo, com agudos suavizados e reflexões em estéreo. Fonte [Herring Gull 1.wav](https://freesound.org/people/Canardo55/sounds/538016/), de Canardo55, sob [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Foi usado o início do [recorte seagulls3](https://github.com/OreCruncher/DynamicSurroundingsFabric/blob/903e76848cc662232e55aa6ad0b6d3a8054983ff/scripts/sound-recipes/seagulls_herring.json).

Para desfazer esta versão, reverter o commit da melhoria 174 e republicar o conjunto anterior. O arquivo de entrada da versão 0.3.112 permanece no site. Não há migração de banco.

O diálogo fica sobre a tela de destino e absorve o toque que encerra a transição. Os controles do vídeo desaparecem nos primeiros 240 ms para não cobrir os títulos. A janela de boas-vindas e a consulta de alertas aguardam o fechamento da cena. Uma proteção libera a tela se o navegador não emitir o evento final em até 3,25 s. O modo de redução de movimento dispensa o efeito.

## 0.3.112 · Boas-vindas sobre o lago

Melhoria 173. Na entrada automática, usar um botão de tela inteira sobre a foto já armazenada do lago. A ação chama play() diretamente no toque, sem espera assíncrona, com o áudio habilitado. A contagem dos limites de reprodução começa com o toque. Pular fica disponível desde o início. Assistir e saída preservam o fluxo anterior.

## 0.3.111 · Som nos vídeos de entrada e saída

Melhoria 172. O reprodutor solicita áudio na primeira tentativa para todos os perfis e aparelhos. A escolha de silenciar dura uma cena. A antiga preferência de silêncio deixa de ser consultada e gravada. Se o navegador recusar o áudio automático, o vídeo tenta iniciar sem som e oferece Ativar som. Se também recusar a reprodução silenciosa, oferece Reproduzir com som. Permanecem os limites de espera e a opção de pular.

## 0.3.110 · Vídeo de entrada e saída para todos

Melhoria 171. A entrada e a desconexão usam uma regra comum, sem consultar a opção individual de reprodução automática das versões anteriores. O vídeo é solicitado assim que o aplicativo identifica a sessão, antes de escolher a tela de cada perfil. Entradas com sessão criada no cadastro seguem o mesmo fluxo. A preferência de som permanece local. Sem rede ou com economia de dados, o acesso continua sem baixar a cena automaticamente.

## 0.3.109 · Reprodução do tucunaré no celular

Melhoria 170. O vídeo começa após a confirmação do acesso, em paralelo à leitura do painel. A abertura automática no iPhone usa playsinline e começa sem som. Há reprodução por toque e prazo limitado para carregar. A escolha de habilitar ou desabilitar os vídeos fica no aparelho. Reduzir Movimento é respeitado por padrão. O morador pode habilitar os vídeos no Pontal sem alterar o sistema operacional. A economia de dados mantém a opção manual.

## 0.3.108 · Vídeo ao reabrir o Pontal

Melhoria 169. A entrada com sessão lembrada deixou de exigir o tipo de navegação navigate. O Pontal instalado trata visibilitychange, pagehide e pageshow para restaurar a cena. A retomada não interrompe a edição de formulários, a câmera ou um diálogo. Se até a reprodução sem som for recusada por falta de gesto, a cena oferece reprodução por toque. Permanecem o limite de tempo, Pular e as preferências de redução de movimento e economia de dados.

## 0.3.107 · Tucunaré na entrada e na saída

Melhoria 168. Dois vídeos verticais H.264/AAC com áudio original e marca do fornecedor. O aplicativo solicita cada cena sob demanda, fora do cache de instalação, para permitir requisições parciais do navegador. A reprodução respeita a redução de movimento e a economia de dados sinalizada pelo navegador. Se o áudio automático for bloqueado, o vídeo tenta iniciar sem som. A preferência manual fica no aparelho. Falha ou demora no carregamento libera a tela.

## 0.3.106 · Divisão do saldo bancário

Melhoria 167. A divisão fica na conta bancária existente. A tabela finance_fund_movements aceita lançamentos e estornos pela função pontal_fund_record, com acesso administrativo e controle de alterações concorrentes. Aplicar a migração de reservas antes de atualizar a interface. Em caso de falha, preservar o histórico e conciliar os rendimentos antes de voltar a um cliente antigo.

## 0.3.105 · Baixa de reservas vinculada a despesas pagas

Melhoria 166. A tabela administrativa reserve_applications vincula uma única baixa por liquidação já existente. A consulta considera somente saídas ativas até a data de referência. Um estorno invalida o vínculo no cálculo. Aplicar a migração de baixas de reservas antes de publicar o cliente.

## 0.3.103 · Conferência do Conselho Fiscal e liberação do fechamento

O código individual usa número persistido por decisão. O estilo acompanha o assento no mandato. A liberação exige maioria de dois na mesma versão vigente, mesmo se o terceiro registrar devolução. Alterações na origem exigem nova versão. O gatilho do banco verifica o quórum no fechamento normal e no manual e grava o vínculo no resumo financeiro.

## 0.3.102 · Carimbo de quitação na fatura individual

A via em PDF usa o último recebimento que encerrou a fatura no razão e consulta o autor da inserção na auditoria. O identificador é o mesmo do recibo. A emissão usa o horário do servidor, exibido em Brasília. A migração é aditiva e a consulta segue as permissões da fatura. Para reverter a interface, restaure o código e o cache anteriores. Os registros e a configuração privada podem ser preservados.

## 0.3.101 · Tela de acesso e preferência de tema

Melhorias 162 e 163. As telas de acesso usam campos com ao menos 16 px para evitar ampliação involuntária. O zoom manual continua livre. A preferência de tema é local. A aparência do sistema só serve de referência se não houver escolha salva. O aplicativo avisa se a seleção não puder ser gravada.

## 0.3.100 · Tucunaré sobre o lago

Melhoria 160. lago.html usa imagem e manifesto próprios. Ao abrir como app, segue para a entrada normal do Pontal. O manifesto da instalação padrão continua igual. A escolha do ícone é local e dispensa alteração de cadastro.

## 0.3.99 · Identidade visual e 1ª revisão do ícone

Melhoria 159. O identificador e o endereço inicial do aplicativo foram preservados. O manifesto e os atalhos passam a apontar para os arquivos v0399. Os arquivos v0314 preservam a versão inicial. Manter o histórico de revisões no manual, no pacote de marcas e nas configurações.

## 0.3.98 · Tucunaré nos documentos do Pontal

Melhoria 158. A marca oficial de assets/icon-192.png acompanha a visualização e a impressão dos documentos. Os PDFs incorporam o tucunaré uma vez por arquivo e o desenham em cada página. No histórico de 2025, a reprodução em cinza preserva o papel envelhecido. As planilhas usam uma imagem por aba, sem deslocar as células. Manter a marca em novos modelos e nas reemissões.

## 0.3.97 · Papel de jornal no histórico de 2025

A interface e o gerador de PDF compartilham a mesma textura estática sem informações de moradores. A imagem faz parte do pacote verificado da aplicação. O PDF histórico usa o fundo por página e mantém os recortes da composição em escala de cinza. As datas das despesas são avaliadas por registro nas listas mistas. O fundo do visualizador fica separado da imagem ou PDF original.

## 0.3.96 · Faturas históricas por competência

Consulta documental monocromática e PDF com células de composição recortadas em escala de cinza. A consulta carrega apenas competência, lotes, valor e origem. Não expõe a linha original no documento. A coluna opcional period_amount é privativa do arquivo documental e herda as políticas existentes. A carga de maio exige conferência dos valores por grupo antes da publicação. Para reverter, restaurar o código anterior com nova versão de cache. A coluna adicional é compatível com a versão anterior.

## 0.3.95 · Consulta unificada de faturas

A consulta usa o grupo de lotes do cadastro financeiro e preserva a composição de cada linha da época. A lista consulta só metadados. A abertura da fatura busca a linha e o cabeçalho pela competência e pelo conjunto de lotes. A tabela de itens exibe as células originais, sem OCR. Os documentos integrais continuam sujeitos às permissões do servidor.

## 0.3.94 · Histórico de 2025 por lote

O arquivo usa números da época e identificadores dos lotes. O vínculo atual controla a leitura, sem identificar o pagador no índice. A consulta sob demanda não alimenta o estado financeiro. A função restrita usa SHA-256 para resolver cópias idênticas e verifica permissões no servidor. Não incluir anexos privados no cache. Para reversão, restaurar a interface anterior e revogar as novas permissões de consulta, preservando o acervo.

## 0.3.93 · Conferência do Caixa antes da abertura

Referência bancária isolada em finance_bank_reference com leitura exclusiva da administração e sem edição pela aplicação. A prévia soma movimentos posteriores à data de referência até 31/12, usando as regras de recebimentos e solar do Caixa. Na reversão, restaurar os arquivos da versão 0.3.92 e manter a tabela isolada com RLS.

## 0.3.92 · Documentos históricos de despesas

Acervo privado com trechos selecionados, resumo SHA-256 e origem. A função pontal_paid_excerpt exige vínculo ou administração, pagamento válido e documento vigente. Para suspender a leitura, revogar execução de pontal_paid_excerpt de authenticated. Reversão de interface pela versão anterior, preservando o acervo.

## 0.3.91 · Despesas pagas do condomínio

Consulta restrita por vínculo ativo ou administração. A função pontal_outgoing_history projeta as saídas e documentos, sem contatos, referências ou observações. O acesso ao armazenamento exige pagamento válido. Links duram 90 segundos. Documentos complementares podem ser retirados sem apagar o lançamento. Reversão da interface pela versão 0.3.90. Para suspender a consulta no banco, revogar execução de pontal_outgoing_history, pontal_outgoing_attach e pontal_outgoing_withdraw de authenticated e retirar a política pontal_active_outgoing, preservando tabela e arquivos.

## 0.3.90 · Instalação no celular e painel de uso

O convite automático aguarda cadastro completo e área de morador. Limite de um convite por conta no navegador a cada 24 horas com armazenamento local disponível. A escolha Já tenho o ícone e a confirmação local dispensam o convite neste navegador. A janela instalada e o navegador podem ter armazenamento separado. O painel continua usando apenas o indicador técnico de uso e última atividade. Referência de acesso em 16/12/2026, primeiro dia completo desde a publicação da versão 0.3.88, horário de Brasília. A desinstalação não é detectada.

## 0.3.88 · Uso do Pontal instalado no celular · nº 152

A migração supabase/migracao_v0_3_88_uso_instalado.sql mantém as assinaturas das funções. O prefixo app: é removido antes da validação do evento e sinaliza a janela independente em iOS ou Android. A visita guarda um sinal cumulativo sem identificar o aparelho ou a origem do link. A consulta usa o vínculo de morador e reserva o indicador ao administrador técnico. A janela de coleta e a expiração são preservadas. Para reverter, restaurar a interface anterior e as duas funções da migração 0.3.24, mantendo a coluna opcional até a expiração dos dados.

## 0.3.87 · Ícone do Pontal depois do cadastro · nº 151

A orientação é exibida depois de salvar o último dado obrigatório. Reutiliza a janela do Pontal e o evento de instalação do navegador. O morador escolhe iPhone ou Android. O endereço para copiar exclui dados do convite e da conta.

## 0.3.86 · Primeiro acesso guiado · nº 150

O convite individual abre o cadastro com o código no fragmento. A confirmação em outra aba do mesmo navegador pode retomar o convite durante duas horas. A cópia temporária usa AES-GCM com chave derivada do identificador e e-mail da conta criada. O resgate automático exige a mesma conta confirmada, sem vínculo prévio nem convite conflitante. A validação final continua no servidor. Não se guarda a senha.

## 0.3.85 · Tabelas e colunas no celular · nº 149

A tabela conserva os controles e a ordem de leitura. A largura do painel, o tamanho da letra e a quantidade de colunas determinam quando mostrar fichas. A impressão conserva as colunas. O mesmo tratamento se aplica às janelas e aos resultados de filtros.

## 0.3.84 · Contribuições de energia solar no celular · nº 148

As fichas e a tabela da consulta coletiva usam as mesmas contribuições. A largura disponível e o tamanho da letra determinam a apresentação.

## 0.3.83 · Consumo e rateios no celular · nº 145 e 146

Consumo usa o divisor confirmado para informar litros e metros cúbicos. Em competências com planilha consolidada, a explicação usa as rubricas faturadas e mostra separadamente a provisão de referência. Os blocos de leitura e rateio funcionam sem rolagem lateral.

## 0.3.82 · Consulta coletiva da energia solar · nº 147

A própria tela de Energia solar identifica o local da consulta coletiva. O painel usa a consulta existente, que retorna totais e situação por participante para contas vinculadas.

## 0.3.81 · Registrar despesa paga · nº 144

Uma operação transacional cria a conta à vista e sua baixa pelo mesmo valor e data. O identificador do formulário permite repetir o pedido com segurança. A baixa usa as permissões e os comprovantes existentes.

## 0.3.80 · Alinhamento e nome preferido · nº 143

A presença de coproprietários não muda o nome preferido do titular. Cada outra pessoa mantém seu próprio nome. A identificação pessoal continua disponível na ficha e na busca. A foto e a seta ocupam a mesma coluna de 30 px.

## 0.3.79 · Nomes no cadastro · nº 142

A lista usa caixa alta na apresentação e associa o cargo ao nome. Um contato avulso de coproprietário só fica oculto se houver uma única conta do mesmo grupo com vínculo, nome e telefone correspondentes. Contas diferentes continuam separadas.

## 0.3.78 · Fotos, identificação e lotes de cobrança · nº 141

A identificação da cobrança usa financialLots, incluindo casas independentes. O acesso de consulta continua disponível na ficha. O titular individual usa o nome de referência de owners na identificação cotidiana e mantém o nome completo no perfil e na carteirinha.

## 0.3.77 · Planta em tela inteira · nº 140

A planta usa escala uniforme, a altura disponível da janela e a orientação da área de desenho. Informações de referência sobre ocupação não são exibidas.

## 0.3.76 · Planta do condomínio · nº 140

Contornos com vértices compartilhados e escala aproximada ajustada às cotas do croqui. Geometria e indicações de uso ficam no documento privado. A planta adota orientação vertical ou horizontal conforme o espaço disponível.

## 0.3.75 · Mapa no cadastro de lotes · nº 140

Anexo e posições ficam no documento privado. A leitura exige as regras de acesso existentes. O mapa usa a foto de perfil, os vínculos do cadastro e endereços temporários.

## 0.3.74 · Suspensão do banner do WhatsApp

A suspensão do banner é controlada em `destaques.js` e independe da consulta ao banco. O service worker distribui a mudança por um novo cache da interface.

## WhatsApp · Atendimento privado · v32 · 13/12/2026

A função whatsapp-batch registra o código HTTP, o código de falha e o subcódigo quando disponíveis. O diagnóstico exclui o corpo da resposta da Meta, a mensagem do morador e as credenciais. A recusa mantém o atendimento aberto e o evento não é reenviado automaticamente. A versão 32 mantém o código da versão 30 após a consulta de situação do nome.

## WhatsApp · Atendente virtual · v28 · 13/12/2026

Atendimento separado dos avisos financeiros. A assinatura da Meta, a conta e o número são validados antes de usar `pontal_wa_support`, restrita ao serviço. Aceita mensagens novas de números brasileiros com até uma hora. A reserva pelo ID evita reenvio. Cada pergunta usa texto fixo, sem repassar dados a um modelo externo. Só retirar uma orientação simples da fila após entrega ou leitura confirmada. O bot é suspenso se a Meta informar cobrança em um retorno identificado. Para pausar, desativar `enabled` em `pontal_wa.support_config`. Para reverter a função, restaurar a v27. A compilação da v28 preservou a lógica financeira da v27 com `saldos.js` da revisão `c9ad5e6`. Verificar as diferenças de adiamento de saldos antes da próxima compilação financeira.

## 0.3.73 · WhatsApp da Administração

O banner temporário usa dois links fixos, sem interpolar textos de moradores em URLs. O contato vCard 3.0 e a imagem entram no cache da versão. A agenda do aparelho exige confirmação do morador. Não há alteração no esquema do banco. Para reverter, restaurar a interface e o cache da versão 0.3.72.

## 0.3.72 · Gerenciar destaques

A montagem da lista administrativa independe da variável da tela do morador. Se a atualização da lista falhar após uma gravação, Tentar novamente refaz somente a consulta.

## 0.3.71 · Dados pessoais na ficha

A ficha consulta pontal_owner_profile pelo vínculo e pela conta ao expandir o nome. Ao fechar, o conteúdo é limpo e respostas atrasadas são descartadas. Meu cadastro usa pontal_my_profile. Não há cópia dos dados pessoais no cadastro financeiro.

## 0.3.70 · Cadastro de pessoas e histórico de cargos

Aplicar supabase/pessoas_135.sql antes da interface. A consulta administrativa agrupa os registros por conta e indica a situação dos avisos sem expor telefone, mensagens ou documentos. O histórico da composição inicial registra as substituições futuras em tabela privada. Alteração cadastral não constitui prova de mandato. A versão anterior da interface pode ser restaurada sem apagar o histórico.

## 0.3.69 · Pagamentos nos saldos por mês

A consulta individual lê valores e alocações do razão existente. Usa os vínculos históricos para não atribuir uma escolha de mês sem prova. Não altera o cálculo de distribuição nem os lançamentos.

## 0.3.68 · Pessoas no celular

Cada cadastro e seus vínculos compartilham um tbody. Em telas estreitas a tabela adota fichas e os botões usam uma grade com quebra entre palavras. Em telas largas com letra normal a visualização tabular é mantida.

## 0.3.67 · Acesso e simplicidade

Aplique supabase/migracao_v0_3_67.sql após a configuração dos módulos. Uma política restritiva se soma à audiência de cada registro. As funções de publicação impedem o uso por clientes antigos. O diretório mantém a retirada do próprio cartão. A rede social conserva requisitos de vínculo e participação. Recupere a interface anterior, se necessário, sem reabrir o acesso no banco. Não reinstale versões anteriores das funções de acesso sem reaplicar a migração. A biblioteca de planilhas é carregada quando solicitada. Os atalhos antigos dos ícones compartilham a transferência das cópias atuais.

## 0.3.66 · Centavos para a próxima fatura

Aplicar migracao_v0_3_66.sql após as fontes de fechamento e comunicação. A tabela invoice_deferrals registra a transferência de um saldo anterior por fatura de origem, com leitura limitada ao acesso à fatura. Os novos centavos recorrentes ficam nas rubricas da própria fatura. Não incluir dados reais na instalação. Em contingência, suspender novas emissões e restaurar a interface e as funções compatíveis em conjunto após conferir as transferências e emissões existentes. Preservar o histórico.

## 0.3.65 · Edição na conferência de cadastros

Instalar supabase/editar_conferencia_130.sql após decisao_cadastro_127.sql. O servidor recebe só os campos pessoais alterados e valida o pedido em vigor. Apenas uma correção compatível do nome ou nascimento solicitado encerra o respectivo pedido. A auditoria existente registra o administrador e os valores. Não alterar a conta, o cadastro financeiro do lote ou os documentos. Para reverter, voltar à tela 0.3.64 com novo cache e revogar a execução das duas funções adicionais. Preservar dados e auditoria.

## 0.3.64 · Destaque na tela de faturas

O título do cartão usa os débitos selecionáveis e o saldo em aberto já calculados pelo sistema. Sem alterações no banco, na seleção de pagamentos ou nos cálculos. Para reverter, restaurar a interface 0.3.63 com nova versão de cache.

## 0.3.63 · Decisão sobre pedidos de correção

Instalar supabase/decisao_cadastro_127.sql após correcoes_125.sql. A decisão exige administrador distinto do titular, revisão vigente e confirmação do mesmo pedido. A aprovação e seu registro são atômicos. A escolha de manter preserva as restrições. Para reverter a tela, publicar 0.3.62 com novo cache. Para desativar a ação, revogar a execução das duas novas funções para authenticated. Preservar as decisões anteriores.

## 0.3.62 · Conferência e acompanhamento de cadastros

A consulta existente ordena os pedidos em aberto por último. A interface reserva para eles os últimos índices, limita a navegação a cada fila e verifica a situação de cada ficha ao abrir. Nenhuma alteração de dados ou migração. Para reverter, restaurar a interface da versão 0.3.61 com um novo identificador de cache.

## 0.3.61 · Correções obrigatórias e nova conferência

Aplicar correcoes_125.sql e ativar_restricao_125.sql após atendimento_121.sql. O controle vale para pedidos obrigatórios associados à conta. A interface verifica a sessão antes de buscar dados do painel e a API de dados limita os caminhos permitidos até a conclusão. A permissão de envio de documentos fica restrita ao titular e ao lado solicitado. A troca do verso preserva a frente.

## 0.3.60 · Conferência de cadastros e comprovantes

Aplicar a atualização de whatsapp_117.sql e depois atendimento_121.sql. A revisão administrativa identifica a versão do perfil e do documento sem replicar as imagens. Só a abertura da conferência consulta os dados. O PDF é convertido em imagens no aparelho com PDF.js. Não há reconhecimento automático de dados.

## 0.3.59 · Saldos anteriores no lembrete · melhoria 120

O serviço usa o mesmo ownerLedger das faturas, com cálculo em centavos. A função privada pontal_wa.source inclui a situação de revisão da competência. A versão conferida na reserva muda se o saldo ou a revisão mudar. Mantidos os três parâmetros de texto do lembrete e uma reserva por responsável e competência.

## 0.3.58 · Comprovante bancário em Recebimentos · melhoria 119

Aplicar supabase/comprovante_recebimento_119.sql antes da interface. Armazenamento privado payment-proofs, limite 5 MiB, JPEG, PNG, WebP ou PDF. O caminho usa a chave do pagamento e um nome fixo. Políticas permitem apenas consulta e inserção administrativas para pagamento existente. Sem sobrescrita. O PDF do recibo não incorpora o anexo. Se necessário, restaurar a interface anterior preservando os arquivos privados.

## 0.3.57 · Escolha dos avisos pelo WhatsApp · melhoria 117

A função de preferências autentica o usuário e consulta apenas seu vínculo de cobrança elegível. Grava cada mudança no histórico com horário do servidor. Confere uma revisão vinculada ao contato e à decisão mais recente antes de registrar. Atualizações concorrentes exigem nova consulta. Sem acesso direto às tabelas privadas.

## 0.3.56 · Vencimento e atendimento pelo WhatsApp · melhorias 117 e 118

O aplicativo calcula o dia civil ao abrir o mês ou editar o rascunho original. A seleção SQL em horário de Brasília e a função whatsapp-batch verificam a véspera da data registrada. Os modelos alternativos só entram como conjunto aprovado na categoria de utilidade. A primeira entrega é controlada por adesão. Solicitações duvidosas suspendem avisos até a conferência administrativa.

## 0.3.55 · WhatsApp do Pontal · melhoria 117

Sem cópia permanente de mídia no Pontal. A função de servidor solicita o arquivo à Meta sob demanda por até sete dias para administradores com sessão válida. Limite de 5 MiB. Não expor token, endereço da mídia ou sua chave ao navegador. Ao atender, remover o identificador de mídia. Cada teste possui uma reserva única. O campo de situação do primeiro piloto consulta apenas a reserva pilot:1. As estatísticas incluem todas as tentativas e distinguem as entregas marcadas como gratuitas.

## 0.3.54 · Controles do Caixa

Consultas filtram o razão por responsável antes de agrupar os títulos já abatidos. Os filtros nunca redistribuem os pagamentos. Abertura administrativa com histórico somente por inclusão, restrição de data no servidor e uma única sucessora por versão. Os movimentos de caixa excluem o histórico anterior ao marco bancário apenas no cálculo do banco. A conferência por saldo não importa o extrato nem faz a conciliação de cada linha.

## 0.3.53 · Sair sem desconectar

A navegação deixou de solicitar o fechamento da janela. Os eventos de ocultação da página dispensam apenas o menu de saída. A desconexão continua explícita e local.

## 0.3.52 · Identidade de síndico e conselheiros

O cadastro de cargos adicionais não muda permissões, mandatos ou votos. Alterações de ocupante têm histórico privado. A indicação temporária vale para a composição inicial do Conselho até a eleição prevista em 2027 e para o subsíndico até a de 2028. A nota é retirada por etapa ao apurar vencedores ou ao virar o respectivo ano.

O servidor obtém os nomes pelo identificador da conta. O cadastro pessoal continua sendo a única origem do CPF. O formulário de seleção administrativo recebe o nome e os quatro dígitos finais. A validação dos dígitos verificadores segue a do cadastro pessoal. Os mandatos guardam o nome na data do registro, sem atualização retroativa.

Para reverter a interface, restaurar a 0.3.51. A validação do servidor continuará exigindo contas. Se for necessário restaurar as regras anteriores, recuperar as funções de gravação de mandato e de composição inicial das migrações 0.3.12 de mandatos e 0.3.51 de retratos, respectivamente.

## 0.3.51 · Fotos na gestão

Os retratos usam o vínculo explícito com a conta e as permissões atuais. A exibição da foto não concede direitos de gestão ou de votação. Os links privados valem cinco minutos. A listagem do caseiro pede somente o link do retrato, e os documentos continuam restritos ao formulário de identificação.

## Cadastros e operação financeira na versão 0.3.19

As imagens da identidade usam um bucket privado, com acesso do titular da conta e da administração autorizada. Os retratos têm permissões próprias para as listas de vínculos e de contatos. A consulta pública da carteira continua limitada à verificação de autenticidade.

O relatório por competência usa os abatimentos identificados pelo razão, com as datas efetivas dos recebimentos. A gravação das medições e dos dados do período é transacional. O adendo solar usa o cadastro de cotas ativas, reparte o valor em centavos e registra ajustes separados dos recebimentos.

## Retificação e avisos na versão 0.3.18

A retificação preserva o identificador da fatura e arquiva sua versão anterior. Usa a conferência individual e, quando exigida, a aprovação do Conselho. O Pix da fatura fica pausado até a nova emissão.

O plano de navegação fica em tabelas privadas. O autor escolhe as contas responsáveis pelo aviso. A fila do WhatsApp exige consentimento do destinatário e controla uma tentativa por plano e conta.

# Decisões técnicas — 0.3.14

Faturas correntes e históricas são independentes. Novas emissões registram `previous_balance_at_issue=0`; documentos já emitidos ficam preservados. O razão usa centavos, aloca recebimentos conforme `debt_targets` e mantém eventual excesso como crédito. Pagamentos sem indicação conservam a regra de abatimento dos mais antigos. Pedidos Pix guardam a seleção e um identificador no txid para a conferência administrativa, sem simular boleto ou integração bancária.

O histórico preserva valores originais, fonte, estado da quitação e data conhecida. Baixas históricas não criam recebimentos bancários. Vínculos com recebimentos existentes evitam abatimento duplicado; estornos restauram as respectivas parcelas. A importação exige estado de origem estável, bloqueio transacional, idempotência, validações de competência e vencimento, preservando faturas correntes, pagamentos e ajustes. O resíduo anterior tem registro próprio no cadastro. Lotes de importação e auditoria operacional não são públicos.

Perfis completos incluem nascimento e endereço. A consulta de CEP envia somente o CEP ao ViaCEP, admite edição manual e não sobrescreve campos editados. Não há integração contratada com a API dos Correios. Coproprietários e autorizados têm vínculos distintos. As escolhas de cobrança e votação pertencem ao mesmo cadastro e exigem contas confirmadas. A representação de consultas abertas permanece congelada.

A carteirinha é emitida para a própria identidade autenticada. Dados pessoais ficam na sessão privada; a consulta pública do token retorna somente autenticidade, número e emissão. O formato horizontal usa tela cheia e orientação quando disponíveis e CSS como alternativa. A leitura do QR e os recursos nativos precisam também ser conferidos no aparelho real.

Os ícones têm URLs novas, com compatibilidade para arquivos antigos. Manifesto mantém `start_url` e `scope`. A troca do ícone já instalado depende do sistema/navegador; o guia explica os procedimentos. Fontes: [atualizações de apps no Chrome](https://developer.chrome.com/blog/improvements-to-web-app-updates) e [Safari no iPhone](https://support.apple.com/pt-br/guide/iphone/iphea86e5236/ios).

Reversão da interface deve conservar o banco e os registros históricos. Uma interface anterior não conhece a importação e pode apresentar saldos incompletos; não reutilizá-la para cobrança após importar histórico. Corrigir a interface para a frente ou preparar uma reversão administrativa específica, sem apagar recebimentos ou faturas.

## Ronda de leituras por foto

A autorização de coleta tem vigência e revogação próprias. Medidor físico e responsabilidade de cobrança são entidades explícitas. A ronda faz uma cópia do cadastro de medidores da competência. As fotos usam bucket privado e fila local exclusiva da conta. Aplicar ao rascunho agrupa os medidores válidos do mesmo titular por tipo e mantém os demais campos; um grupo parcialmente ausente exige conferência manual. A publicação inicia a janela de 30 dias. A API do Storage remove os arquivos vencidos, preservando as leituras e o registro da conferência.

## 0.3.118 — Relatório nominal de inadimplência em imagem

Melhoria 179. Usar ownerLedger e vínculos financeiros dos responsáveis; manter agrupamento por responsável para não duplicar saldo de vários lotes, preservando responsáveis independentes. Janela padrão de quatro competências, opção de três; meses anteriores e histórico consolidado conferido em uma coluna, com idade mínima da competência quando não houver vencimento exato. Vencimento no dia-base e posterior não caracteriza inadimplência; saldo sem confirmação de vencimento e cobrança em revisão ficam fora do total. Imagem local em PNG, dados nominais somente na área administrativa; confirmação antes de compartilhar ou salvar. O recibo conserva seu fluxo e só oferece o novo relatório após baixa já confirmada e consulta atualizada. Geração e envio não realizam movimentação financeira.

O compartilhamento é explícito via Web Share API com um único File PNG (MIME image/png); o navegador abre a folha de compartilhamento, não envia autonomamente. A autorização local do destinatário é declarada antes do clique, preservando a ativação do navegador. Se o aplicativo de mensagens tratar a mídia como documento ou não aceitar o compartilhamento, a interface orienta salvar a imagem em Fotos/Galeria e anexar como foto. A seleção do destinatário e o modo final de envio dependem do aparelho/WhatsApp.

0.3.119: divisórias internas rasterizadas no próprio canvas do relatório de inadimplência, preservando a posição de todas as células, o rodapé e os valores; não modificar a fonte financeira, a segurança ou o formato de compartilhamento.
