# Portal Pontal da Serra 1.2.2

1º de janeiro de 2027

[Visitar o portal](https://pontalserra.github.io/condominio-serra-da-mesa/portal/) · [Espaço dos moradores](https://pontalserra.github.io/condominio-serra-da-mesa/portal/#moradores) · [Aplicativo](https://pontalserra.github.io/condominio-serra-da-mesa/)

## Navegação no celular · 1.2.2 · 01/01/2027

**Melhoria 200**. A página já contém o código necessário para o menu, as seis fotos, o passeio em cenário fictício, as fichas do Cerrado e o Livro de visitas. Somente o Espaço dos moradores solicita os scripts de autenticação. As fotos e os dados remotos ainda precisam de conexão. Se o Livro de visitas ficar sem resposta por dez segundos, use **Tentar novamente**. Os envios continuam sujeitos à revisão.

- Após editar os módulos do portal ou o motor do passeio, execute `node qa-portal/embutir-hoje.cjs` com esbuild 0.25.8. A rotina atualiza os dois blocos e os respectivos hashes de segurança. Confira com `node qa-portal/embutir-hoje.cjs --verificar` e rode os testes abaixo. Publique as fontes e o HTML juntos.
- Em um navegador com a página anterior em memória, abra [a versão 1.2.2](https://pontalserra.github.io/condominio-serra-da-mesa/portal/?v=1.2.2). Para desfazer esta mudança, reverta apenas o commit da 1.2.2. A base anterior é caa202810411d32447e5e93acae2bb7ee43f1edb.

## Condições do dia · 1.2.1 · 01/01/2027

O painel [Hoje no Pontal](https://pontalserra.github.io/condominio-serra-da-mesa/portal/#hoje) inicia antes dos módulos gerais do portal. A falta de um deles impedia inclusive o cálculo local do Sol em 1.2.0. O painel mantém os horários solares disponíveis se o serviço externo atrasar. Após oito segundos a consulta termina, oferece nova tentativa e pode repetir uma vez automaticamente. A atualização não exige login e não armazena dados em disco.

- A fonte do painel é `portal/hoje.js`, com as funções já existentes em `portal/dados.js`, `portal/guia.js` e `temas.js`. Para alterações nessas funções, usar esbuild 0.25.8 como dependência de desenvolvimento e executar `node qa-portal/embutir-hoje.cjs`. A rotina atualiza o HTML e o hash autorizado na política de conteúdo. Para conferir, acrescentar `--verificar`. O navegador não instala dependências.
- Rodar `node --experimental-transform-types --test qa-portal/*.mjs`, `node qa-portal/condicoes.cjs` e `node --experimental-transform-types qa-portal/navegador.cjs`. Repetir os dois últimos com `NAVEGADOR=webkit`. Os navegadores usam dados simulados e as variáveis de executáveis descritas abaixo.
- Para voltar à versão anterior, reverter somente o commit do portal 1.2.1. A referência anterior é `8a8f1143c5318c17aee509b89536fcf86a138b9e`. Não há alteração de banco, aplicativo ou permissões.

## Paisagens · 1.2.0 · 01/01/2027

A [galeria de Serra da Mesa](https://pontalserra.github.io/condominio-serra-da-mesa/portal/#paisagens) reúne seis fotografias sem pessoas. A capa inicial é Sol na serra. A votação mensal continua valendo. O link das ilustrações abre outra sequência.

- A seleção está em `portal/index.html` e `portal/img/mesa-*.webp`. As duas fotos de embarcações receberam edição para remover pessoas e identificações. Apenas as cópias sem metadados fazem parte do site.
- Para trocar uma foto fixa, atualizar o cartão, o texto alternativo e a legenda. Se for a primeira, atualizar também a capa e a prévia de compartilhamento. As contribuições do Livro de visitas seguem a revisão pelo portal.
- Conferir a galeria, a navegação e os fluxos simulados com `qa-portal/navegador.cjs`. Preservar o aplicativo e a área privada.

## Versão anterior · 30/12/2026

**Versão 1.1.0 publicada e conferida.** O [código publicado](https://github.com/PontalSerra/condominio-serra-da-mesa/commit/2de6688cc9f58e5a29ba7729eb954a8830acdbf5) está em `portal/`. A entrada do aplicativo financeiro fica na raiz. Confira a versão de `portal.js` na página publicada e a última alteração da pasta antes de retomar o desenvolvimento.

- Na página pública, a capa, o passeio 3D, [Hoje no Pontal](https://pontalserra.github.io/condominio-serra-da-mesa/portal/#hoje), [Pesca e Lua](https://pontalserra.github.io/condominio-serra-da-mesa/portal/#pesca), o [Guia do Cerrado](https://pontalserra.github.io/condominio-serra-da-mesa/portal/#cerrado) e o [Livro de visitas](https://pontalserra.github.io/condominio-serra-da-mesa/portal/#livro) estão disponíveis. As consultas ao livro e aos dados regionais responderam. O agendamento de atualização está ativo. A chuva efetivamente medida depende do pluviômetro local.
- **Próxima verificação** · Fazer o primeiro envio autorizado no Safari de um iPhone físico. Conferir a prévia do anexo, o público escolhido, o recebimento na fila de revisão e a exibição depois da aprovação. Até lá, os ensaios de envio permanecem isolados. Nenhuma publicação de teste foi enviada ao condomínio nesta conferência.
- **Para depois** · A história depende das entrevistas e das autorizações. A câmera ao vivo depende de instalação e fica reservada aos moradores.

## Novidades da versão 1.1.0

- Em [Pesca e Lua](https://pontalserra.github.io/condominio-serra-da-mesa/portal/#pesca), escolha **Hoje** ou **Amanhã** e o horário inicial. A tabela mostra até seis horas do mesmo dia. Amanhã começa na hora do nascer do sol se houver previsão. As lacunas aparecem como traços. Os horários solares seguem o dia escolhido. A Lua mantém a identificação de hoje, com a data do evento se cair em outro dia.
- O aviso de piracema em Goiás considera a temporada de 01/11/2026 a 28/02/2027 e sai do destaque automaticamente. As fontes de consulta ficam acessíveis. Antes de renovar a informação, conferir novamente a abrangência e a vigência da [IN Semad 17/2026, arts. 8º a 11](https://goias.gov.br/meioambiente/wp-content/uploads/sites/33/2026/06/IN-Cota-Zero.pdf#page=2), dos [defesos do Ibama](https://www.gov.br/ibama/pt-br/assuntos/biodiversidade/biodiversidade-aquatica/periodos-de-defeso/defesos-continentais) e da [IN Interministerial 13/2011](https://central.to.gov.br/download/42868). A previsão serve para consultar o tempo. Ela não autoriza a pesca.
- O [Guia do Cerrado](https://pontalserra.github.io/condominio-serra-da-mesa/portal/#cerrado) reúne duas aves e duas árvores em ilustrações originais. Cada ficha indica sua fonte. O botão **Contar o que vi** abre uma memória em branco no Livro de visitas e preserva o texto se a pessoa já começou a escrever.
- Em [Livro de visitas](https://pontalserra.github.io/condominio-serra-da-mesa/portal/#livro), o autor confere o arquivo no aparelho e pode trocá-lo ou removê-lo. Trocar anexo ou público desmarca o consentimento. O navegador envia a mesma cópia que preparou para a prévia. A reprodução de um vídeo depende do formato de codificação e do aparelho. A verificação de marcas de localização no vídeo é parcial. A revisão continua indispensável.

## Publicação e uso

O portal fica em `portal/`. O endereço da aplicação, o atalho instalado, o manifesto e o cache do aplicativo permanecem iguais. A marca e a tipografia são as da aplicação. A página permite indexação e traz o mapa do site em `portal/sitemap.xml`. Cada mecanismo de busca decide quando rastrear e exibir a página.

As quatro cenas são ilustrações. A vista 3D usa o motor do aplicativo em uma rua inventada, com nomes de plantas e animais. Os dados de cadastro, o desenho real dos lotes e as finanças não alimentam a vista pública.

No **Livro de visitas**, use **Deixar uma lembrança**. O envio aceita texto e, opcionalmente, uma foto ou um vídeo MP4 de até 8 MB. O navegador reprocessa as fotos em JPEG. A opção inicial restringe a visualização aos moradores. Publicar para todos e concorrer à capa são decisões distintas do autor. Uma foto candidata recebe votos de moradores e a mais votada no mês anterior vira capa. Em caso de empate, vence a foto que atingiu a votação final primeiro. A linha do tempo ordena pelo ano indicado e mantém a redação original, inclusive datas aproximadas.

### Revisão

1. Entre em **Área do condômino** pelo mesmo navegador que usará no portal. No iPhone o atalho instalado pode ter uma sessão própria.
2. Volte à página do portal e abra **Espaço dos moradores**, no rodapé ou no menu do celular.
3. A conta técnica tem acesso a **Revisar publicações**. Verifique autorização, conteúdo, assinatura e público escolhido. Confira também pessoas, placas, números de lote e eventuais dados de localização nos arquivos.
4. Se desejar, indique data e hora de Brasília. Escolha **Aprovar** e confirme o público. **Arquivar** retira a postagem da exibição e preserva o registro. Links já emitidos para arquivos expiram em até dez minutos.
5. Em **Informar a chuva medida no Pontal**, use apenas medição de pluviômetro local, com começo e fim do período. A leitura substitui a última informada.

A aba de aniversários exige adesão do morador, com opção de retirada. A consulta do portal disponibiliza nome e dia do mês apenas aos moradores com vínculo ativo. A revisão e as falhas de atualização aparecem no painel da conta técnica. Não há envio externo de avisos pelo portal.

## Operação

As três migrações com prefixo de data e sufixo portal_web ficam em `supabase/migrations/`. A função `portal-pontal` usa a autenticação do próprio aplicativo para consultar vínculos e a conta técnica. Tem rotas de leitura e contribuição abertas, com aprovação obrigatória. Para publicar a função selecione a entrada `index.ts` e o módulo `regiao.js`. A validação JWT das rotas restritas ocorre na consulta ao PostgREST com o token do solicitante. As cinco tabelas têm RLS e nenhuma permissão direta para anon e authenticated. O armazenamento é privado. A limitação de envios usa contadores de uma hora. Nenhuma chave administrativa é enviada ao navegador.

O agendamento `portal-web-atualizar-197` chama a consulta regional no minuto 12 de cada hora. Atualizações também ocorrem sob demanda e respeitam intervalos por fonte. O portal suprime previsões expiradas, mantém data da última cota, marca falhas e compara apenas leituras com intervalo exato de sete dias.

- [MET Norway](https://api.met.no/) fornece a previsão, os horários lunares e o ângulo de fase. Horários, vento e fração iluminada são convertidos para exibição sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [ONS](https://dados.ons.org.br/dataset/dados-hidrologicos-res) fornece cota e volume útil do reservatório. A diferença entre cotas é expressa em centímetros.
- O Sol usa a aproximação da [NOAA](https://gml.noaa.gov/grad/solcalc/) já adotada em `temas.js`.

### Homologação e retorno

**Versão 1.1.0** · Execute `node --experimental-transform-types --test qa-portal/*.mjs` com Node 24 para as 16 verificações isoladas. Para o teste de integração, rode `node --experimental-transform-types qa-portal/navegador.cjs` com Playwright e FFmpeg com libx264 disponíveis no ambiente de teste. O padrão é Chromium. Para WebKit, execute `NAVEGADOR=webkit node --experimental-transform-types qa-portal/navegador.cjs`. As variáveis opcionais `CHROMIUM_PATH` e `WEBKIT_PATH` indicam os executáveis respectivos. O teste usa a função do repositório, sessões, banco e arquivos em memória. Um servidor temporário em 127.0.0.1 recebe os anexos do navegador em uma porta livre para conferir o conteúdo do formulário sem depender da captura de dados de rede pelo Playwright. Inclui restrição ao morador, moderação, consentimento, falha e repetição de envio, JPEG e MP4, troca de horário e dados indisponíveis. O MP4 recebido foi comparado byte a byte com o gerado.

Na conferência de 30/12, os 16 testes passaram. A integração passou em WebKit 26.5 e Chromium 133 e 147 com tela móvel simulada. O passeio foi verificado até o primeiro desenho, a caminhada e a volta à vista aérea. No Chromium 133 desta máquina de testes foi necessário usar a configuração de fontes fornecida com o navegador para desenhar texto no cenário. A página publicada abriu nessas duas versões de Chromium. A execução em WebKit usou apenas o ambiente local.

Foram exercitadas as larguras de 320, 360, 390, 430, 768, 1024 e 1390 px com fontes de 16, 20 e 24 px em Chromium 133 e 147. A primeira rodada mostrou quebra de horários e rótulos com fonte ampliada. A versão revista redistribui as colunas e fichas pelo espaço disponível. A primeira submissão com mídia em aparelho físico continua pendente. Para retornar à 1.0.0, reverta somente a alteração da melhoria 198. A função, as tabelas, a configuração de acesso e o cache do aplicativo permanecem iguais.

**Versão 1.0.0** · Melhoria 197. Foram verificadas seis larguras de tela, de 320 a 1390 px, com três tamanhos de fonte. O navegador exibiu dados reais das fontes, passeio e galeria. A revisão e o envio foram exercitados com dados fictícios em página isolada. O banco foi consultado com os papéis de morador e conta técnica em transações revertidas. As consultas à área interna e à fila sem sessão retornaram 401. Restam a validação em aparelho físico e o primeiro fluxo autenticado completo com mídia real.

Para desativação, reverta apenas a integração do portal, suspenda o agendamento identificado acima e desative a função portal-pontal. Mantenha os registros e a pasta de mídia até decidir sua destinação. História oral e câmera ao vivo aguardam material e infraestrutura. A câmera foi reservada para a área dos moradores.
