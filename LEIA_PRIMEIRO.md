# Homologação 0.3.17

A ronda por foto faz parte da atualização 0.3.17. A versão 0.3.16 é a base dessa entrega. Os registros de leitura só integram a cobrança depois da conferência e da aplicação explícita à competência em rascunho.

## Piloto

1. Em um Supabase separado, com lotes e contas de teste, aplique `supabase/migracao_v0_3_17.sql` após a 0.3.16. Em base nova, use o instalador consolidado.
2. Em **Leituras → Abrir ronda de leituras → Responsáveis pela ronda**, autorize o e-mail confirmado do coletor. Deixe o fim em branco para acesso permanente. Para alguém sem conta, use **Criar conta para fazer leituras** na tela de entrada. A revogação deixa de aceitar novas gravações no servidor imediatamente.
3. Em **Medidores**, confira os pontos na primeira saída. Informe água e energia dos lotes ou registre a ausência. Cadastre o geral, a bomba e os dois medidores do caseiro. Os códigos de fábrica que o aparelho reconhecer podem ser usados. Para os demais, gere e imprima a etiqueta QR de cada medidor.
4. Abra a ronda de uma competência em rascunho. No celular do coletor, entre com conexão e prepare a ronda. Teste câmera e voz em modo avião. A voz offline requer português instalado no aparelho. Confira nitidez dos dígitos de água e energia com o aparelho real antes de iniciar o piloto. A avaliação local verifica brilho e nitidez, e a leitura numérica é feita por pessoa na conferência.
5. Em **Conferência**, amplie as fotos e informe leitura anterior e atual. A transferência explica o que será aplicado ou deixado para conferência manual. A foto e o par de leituras publicados ficam em **Meu consumo**, para o morador vinculado, por 30 dias. Baixe o ZIP antes de vencer o prazo.
6. Para a eliminação física automática, faça o deploy da Edge Function `ronda-expirar`, configure no ambiente da função `RONDA_CRON_SECRET` com um segredo aleatório longo, guarde o mesmo valor no Vault como `ronda_cron_secret` e a URL da função como `ronda_cron_url`. Aplique `operations/ativar_expiracao_ronda.sql` no ambiente certo e valide o retorno do agendamento em homologação. A restrição de acesso depois de 30 dias já é aplicada pelo banco. A remoção do arquivo é feita pela função, preservando os números aprovados e a auditoria de conferência.

## Outras mudanças

- **Relatórios** e **Fechamento** mostram totais. A planilha geral marca com **PG** a fatura quitada daquela competência, inclusive na impressão, Excel e CSV.
- O seletor de tema fica no topo. A preferência é local ao aparelho.
- **Administração / Minha área** usa a sessão atual e os vínculos da própria conta. Para atender pedidos de fatura ou Pix, use **Início → Atender um morador → Faturas e Pix**.
- **Gestão** sugere o próximo ano de posse conforme os mandatos registrados. O ano inicial depende da ata do condomínio. A mudança preserva registros anteriores.
- O Estatuto exibe os parágrafos justificados. A formatação da fatura mantém o mês em negrito e se adapta a telas estreitas.

## Volta da interface

Antes de publicar, faça backup verificável da base e valide o ambiente de homologação. Para voltar temporariamente à interface 0.3.16, publique seus arquivos junto com o service worker da versão correspondente. Preserve os registros e as fotos da ronda. Suspenda o agendamento somente se precisar interromper a política de descarte; retome-o após o ajuste. Não apague as tabelas para reverter a interface.

---

# Atualização 0.3.16

Aplique a migração incremental `supabase/migracao_v0_3_16.sql` em uma base já atualizada para a versão 0.3.15. Para uma instalação nova, utilize `supabase/INSTALAR_OU_ATUALIZAR.sql`. Homologue a base e a interface juntas antes de publicar. Faturas e pagamentos já registrados são consultados pelos registros existentes, sem cobrança adicional.

A partir de dezembro de 2026, confira as rubricas **Centavos da fatura anterior** e **Centavos para a próxima fatura**. A cobrança mensal é arredondada para baixo depois de incluir os centavos anteriores. As linhas só aparecem quando houver ajuste.

Em **Cadastros**, consulte os pedidos de alteração. Em **Dados cadastrais**, a administração pode autorizar um salvamento e consultar o histórico. Em **Meu cadastro**, titulares e coproprietários consultam as quatro vagas compartilhadas, que incluem contas adicionais vinculadas e convites ativos.

Em **Melhorias**, abra **Entregas da versão 0.3.16** para consultar o que entrou na atualização. Use **Copiar pendentes para o ChatGPT**. Para uma nova versão registrar o resultado automaticamente, mantenha no texto o ID da solicitação e inclua-o na lista de resultados da versão.

Conserve uma cópia de segurança antes de atualizar a base existente. Se precisar voltar à interface anterior, a migração também deve ser revertida a partir dessa cópia ou por uma migração compatível, pois a versão anterior não envia as novas rubricas nem os dados de conferência exigidos pelo fechamento.

## Aviso de atraso do plano de navegação

O aviso no app é calculado pelo Supabase a partir da previsão de volta. Para ligar também o WhatsApp, configure o número da API oficial, o modelo aprovado em português do Brasil e a função `navigation-alert`. O modelo diz que há um retorno sem confirmação e orienta a abrir Vida no Pontal. O app guarda os detalhes no acesso autenticado.

Use `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_GRAPH_VERSION`, `WHATSAPP_TEMPLATE_NAVIGATION` e `NAVIGATION_CRON_SECRET` nos segredos da função. Agende uma chamada POST a cada minuto com o cabeçalho `x-cron-secret`, usando Supabase Cron e Vault. Confira o envio de teste antes de habilitar o agendamento regular.

- [Agendamento de funções no Supabase](https://supabase.com/docs/guides/functions/schedule-functions)
- [Modelos de mensagem no WhatsApp Business](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates/)

## Remetente para faturas por e-mail

O recurso **Relatórios → Faturas por e-mail** mostra somente responsáveis com conta vinculada e e-mail confirmado. A lista separa quem ficou sem destinatário. Antes do envio, confira os destinatários e gere os anexos individuais.

- Sem configurar o Gmail, é possível baixar rascunhos `.eml` com os PDFs já anexados e abrir os arquivos em um cliente de e-mail compatível. Não envie o ZIP aos condôminos.
- Para enviar no próprio app, habilite a Gmail API no projeto Google Cloud, configure a tela de consentimento e crie um cliente OAuth do tipo **Aplicativo da Web**. Cadastre a origem JavaScript `https://pontalserra.github.io` (sem a pasta do projeto). Em modo de teste, autorize o remetente como usuário de teste, conforme o tipo de publicação do consentimento.
- Informe somente o **ID público do cliente** em **Configurar remetente Gmail**. O app não solicita chave secreta, não guarda senha e mantém o token apenas na sessão atual. Confira o remetente antes de confirmar o envio.
- Se o Gmail responder de forma inconclusiva, confira a pasta **Enviados** antes de repetir. Uma aceitação pela API não garante entrega na caixa de entrada.

### WhatsApp dos lembretes pessoais

A função agendada `navigation-alert` também processa os lembretes a partir das 8h de Brasília na data escolhida. Após habilitar a Cloud API, configure `WHATSAPP_TEMPLATE_PERSONAL_ALERT` com o nome de um modelo aprovado em pt_BR com um parâmetro no corpo, o título do lembrete. Exemplo de corpo: “Lembrete do Pontal: {{1}}. Abra Alertas e avisos no aplicativo para conferir.” Use o agendamento autenticado da função descrito acima. Os três lembretes iniciais têm o canal selecionado. O destino do WhatsApp é o telefone cadastrado do administrador técnico que criou o lembrete. A opção de compartilhar com o síndico se aplica ao aviso no aplicativo.

Se o projeto ainda não tiver agendamento no Supabase, o fluxo GitHub Actions “Lembretes pessoais do Pontal” pode chamar a mesma função. Configure a variável PONTAL_NAVIGATION_ALERT_URL com o endereço HTTPS da função publicada e o segredo NAVIGATION_CRON_SECRET igual ao da função. O fluxo verifica a fila a cada meia hora, das 8h07 às 19h37 de Brasília. Chamadas simultâneas reservam cada ocorrência apenas uma vez. Mantenha uma rotina por integração.
