# Portal Pontal da Serra 1.0.0

Melhoria 197 · 30 de dezembro de 2026

[Visitar o portal](https://pontalserra.github.io/condominio-serra-da-mesa/portal/) · [Espaço dos moradores](https://pontalserra.github.io/condominio-serra-da-mesa/portal/#moradores) · [Aplicativo](https://pontalserra.github.io/condominio-serra-da-mesa/)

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

Execute `node --experimental-transform-types --test qa-portal/verificar.mjs` com Node 24 para os testes isolados. Foram verificadas seis larguras de tela, de 320 a 1390 px, com três tamanhos de fonte. O navegador exibiu dados reais das fontes, passeio e galeria. A revisão e o envio foram exercitados com dados fictícios em página isolada. O banco foi consultado com os papéis de morador e conta técnica em transações revertidas. As consultas à área interna e à fila sem sessão retornaram 401. Restam a validação em aparelho físico e o primeiro fluxo autenticado completo com mídia real.

Para desativação, reverta apenas a integração do portal, suspenda o agendamento identificado acima e desative a função portal-pontal. Mantenha os registros e a pasta de mídia até decidir sua destinação. História oral e câmera ao vivo aguardam material e infraestrutura. A câmera foi reservada para a área dos moradores.
