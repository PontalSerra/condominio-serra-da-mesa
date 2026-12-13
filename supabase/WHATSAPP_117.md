# WhatsApp do Pontal · melhoria 117

### 0.3.60 · Atendimento e lembretes

Na atualização, aplicar o bloco 121 da tabela e os objetos a partir da visão personal até a função run de whatsapp_117.sql. Aplicar atendimento_121.sql depois. Atualizar a função com os envios suspensos. Faturas e lembretes requerem os modelos v3 do arquivo modelos_whatsapp_121.json aprovados na categoria de utilidade. Lembrete pessoal só para o autor técnico com a opção marcada. O comprovante exige conferência humana. A caixa não encerra automaticamente uma resposta que possa representar pedido de cancelamento.

A base privada e a função whatsapp-batch permanecem com a automação suspensa. O painel 0.3.60 fica em Avisos, na área administrativa.

## Conexão verificada em 12/12/2026

O usuário técnico Pontal Mensagens tem perfil de funcionário e acesso parcial a três ativos do portfólio. Pode desenvolver e testar o app, consultar números e modelos e usar mensagens do número virtual. A conta do fixo permanece separada. A chave foi emitida por 60 dias. Renovar antes de 10/02/2027, testar a nova credencial e só então retirar a anterior. Nunca registrar chaves no código, nas notas ou nas capturas de tela.

O Supabase recebeu os sete parâmetros de conexão e bloqueio da etapa 4. A Meta confirmou o endereço, o campo `messages` na v27.0 e a inscrição da conta de mensagens de produção. O Supabase registrou HTTP 200 no desafio de verificação às 20h19 e no evento assinado de exemplo às 20h28, no horário de Brasília. O evento fictício não deixou mensagem na caixa de entrada. A conferência encontrou zero tentativas, pausa ativa e nenhuma data de início.

A política de privacidade e as instruções de exclusão foram publicadas. O app da Meta está publicado. Teste anterior pelo painel sem entrega confirmada. Em 12/12/2026, o Pontal recebeu o teste às 21h23 e a Meta confirmou a entrega da resposta de serviço às 21h33min50s de Brasília, com billable=false. Recebimento confirmado no aparelho. O procedimento temporário foi retirado, a função original restaurada e a pausa conferida. A reserva do piloto permanece para impedir repetição. Os três modelos de utilidade estão aprovados. Em teste técnico separado, a Meta marcou a entrega do modelo de fatura como faturável dentro da janela de atendimento. A janela de 24 horas não garante isenção. O teste com anexo JPEG real validou o acesso ao arquivo na Meta sem gravar cópia no Pontal.

## Lembrete com saldos anteriores · 0.3.59

Atualizar somente pontal_wa.source(text) do arquivo whatsapp_117.sql antes de publicar o pacote da função. Conferir a pausa antes e depois. Não alterar as tabelas financeiras. O segundo campo do lembrete continua exclusivo para o saldo da fatura que vence amanhã. O terceiro campo traz AMANHÃ, a data e, se aplicável, o resumo dos saldos por competência e o total até a fatura. O vencimento informado se refere apenas à fatura atual. Saldos em revisão não entram na soma. Quando o detalhamento ultrapassa 300 caracteres, exibir o subtotal anterior e remeter a Faturas. O cálculo usa a mesma reserva de envio. Validar a apresentação no WhatsApp antes de ativar os envios gerais.

## Adesão pelo aplicativo · 0.3.57

Depois de whatsapp_117.sql, aplicar whatsapp_preferencia_117.sql. Manter os envios suspensos. O aplicativo oferece a escolha ao contato financeiro elegível ainda sem decisão, inclusive em cadastros anteriores. Textos da versão finance-v1 abrangem faturas, lembretes de vencimento e confirmações de pagamento. A escolha é opcional e pode ser alterada em Faturas → Avisos pelo WhatsApp. Fechar a janela sem responder não autoriza nada. A função não recebe um telefone indicado pelo cliente e exige uma revisão atual para gravar decisões. Os registros app:finance-v1 permitem distinguir a origem. Para reverter, recolocar a interface anterior e revogar o acesso às funções de preferência, sem remover o histórico. Manter um canal para cancelamento.

## Atendimento e vencimento · 0.3.56

Pedidos claros como “não quero mais receber avisos” interrompem os avisos. Respostas incertas ficam em conferência com pausa. A administração pode registrar a saída pelo telefone mesmo quando o pedido chegou por outro canal. Uma nova adesão exige autorização.

Em 12/12/2026, os três modelos v1 permaneciam aprovados. As seis variantes v2 estavam em análise. O serviço só usa as variantes quando as seis constarem como aprovadas em pt_BR na categoria UTILITY e a instrução de saída estiver apenas nas versões iniciais. A confirmação de entrega ou leitura libera os avisos regulares da mesma adesão. O campo de vencimento do lembrete recebe AMANHÃ seguido da data numérica entre parênteses.

Para atualizar uma instalação anterior, aplicar as novas colunas e índices de whatsapp_117.sql, a visão pontal_wa.candidates e a rotina pontal_wa.run na ordem do arquivo. Preservar as permissões e o histórico. Conferir a pausa antes e depois da publicação. As alterações de calendário não atualizam períodos, faturas nem pagamentos.

## O que o painel mostra

Em Avisos, use **Acompanhar WhatsApp**. O acesso exige sessão administrativa. A reserva soma R$ 0,035 por tentativa registrada, inclusive falhas e respostas incertas. O painel avisa a partir de R$ 7,00. O máximo de 285 reservas usa R$ 9,975, sem arredondamento por mensagem. O cálculo vale por mês de reserva em Brasília, somente nesta função. Não inclui impostos, variações de tarifa, outros serviços, mensagens manuais ou automações independentes. Conferir o extrato da Meta. A estimativa inclui a reserva técnica do piloto gratuito. O campo de gasto estimado exclui entregas confirmadas como gratuitas.

A administração pode registrar a cobrança efetiva ou o reembolso em Contas a pagar. O atalho reaproveita a descrição do mês, verifica se ela já consta no Caixa e deixa o valor em branco para conferência. Se uma pessoa adiantou o valor, registrar apenas a obrigação de reembolsá-la e usar o comprovante na baixa. Não lançar duas despesas. O botão de atendimento abre o WhatsApp do aparelho para resposta manual. A integração registra texto ou aviso de mídia e não baixa anexos.

## Instalação controlada

1. Verificar a versão de origem, backup, autorização de mudança e testes. Aplicar exclusivamente o SQL desta melhoria. A migração não toca nos lançamentos nem nos cadastros. Novas tabelas estão isoladas em `pontal_wa`. Uma função privada de privilégios restritos confere o papel e rejeita sessões individuais. A RPC pública exige `service_role`. Nenhum acesso direto às tabelas financeiras foi concedido.
2. Empacotar a função com o mesmo empacotador do app. Na raiz, executar `./node_modules/.bin/esbuild supabase/functions/whatsapp-batch/index.ts --bundle --format=esm --platform=neutral --target=es2022 --outfile=/tmp/pontal-wa/index.js`. Publicar o módulo resultante como ponto de entrada. O gateway usa `verify_jwt=false` para o webhook. A função valida a assinatura sobre o corpo bruto, verifica o usuário com Auth e consulta perfil administrativo no banco, ou exige segredo próprio do agendador. Conferir o arquivo implantado contra o pacote.
3. Manter `paused=true` e `live_from=null`. Sem sessão, o resumo deve retornar 401. Assinatura inválida e desafio incorreto devem retornar 403. Em sessão de serviço, consultar `public.pontal_wa_run('summary')`. Conferir os assessores de segurança e a ausência de novos disparos em `pontal_wa.dispatch`.
4. Configurar somente no cofre de segredos das funções `PONTAL_WA_ACCOUNT_ID`, `PONTAL_WA_PHONE_ID`, `PONTAL_WA_GRAPH_VERSION` (versão suportada na forma vNN.0), `PONTAL_WA_TOKEN` (leitura dos modelos e envio no ativo correto), `PONTAL_WA_APP_SECRET`, `PONTAL_WA_VERIFY_TOKEN`, `PONTAL_WA_MODE` (off). Usar segredos distintos. Nunca usar credenciais no chat, cliente ou repositório. Limitar os ativos da integração ao necessário. Confirmar antes de dar autorização persistente.
5. Registrar a URL da função no aplicativo Meta, validar o desafio, assinar o campo messages da conta de produção e conferir o vínculo com o número virtual. Confirmar capacidade de receber respostas e cancelamentos, limites, nome, preço e classificação. Um evento assinado de um ativo diferente é ignorado.
6. Piloto concluído pela resposta de serviço. Não repetir nem excluir a reserva. Uma nova tentativa com modelo exige autorização específica.
7. A ativação geral exige nova decisão. Validar consentimento pelo número de cobrança com AUTORIZO PONTAL e cancelamento por pedido claro, inclusive SAIR. Conferir também entrega, suporte às respostas, proteção do cadastro, trocas de contato, tratamento de telefone compartilhado e política de retenção. A pessoa precisa ter perfil ativo, maioridade comprovada pelo cadastro e vínculo de cobrança. Cada telefone autoriza uma conta de cobrança inequívoca. Não usar o campo legado como autorização.
8. Só depois desses controles, configurar `PONTAL_WA_MODE=live`, `PONTAL_WA_CRON_SECRET` e um agendador privado para POST vazio com cabeçalho x-cron-secret a cada cinco minutos. Restringir o destino à função do Pontal. Na ativação, definir `live_from=now()` e `paused=false`. Não foram instalados agendamentos. Os registros de origem persistentes são lidos após a confirmação financeira. Faturas novas e pagamentos devem estar nas últimas 24 h e após a ativação e a autorização. Verificar interrupções que excedam a janela. Lembrete somente das 8h às 19h59 da véspera do vencimento efetivo da fatura com saldo. Para as próximas competências, se o dia 20 cair no fim de semana, considerar a segunda-feira seguinte. Não há envio automático de correções de meses reabertos, avisos genéricos ou marketing. Não ativar demais funções de mensagens com o orçamento desta integração.
9. Em caso de anomalia, pausar imediatamente com `update pontal_wa.settings set paused=true,live_from=null;`, desligar o agendador e mudar o modo para off. Uma mensagem já entregue à rede pode terminar em trânsito. Preservar registros, reconciliar aceites incertos pelos eventos e conferir saldo real. Se necessário, retirar a função e voltar à interface anterior. Não restaurar o cálculo antigo de saldos.

## Recebimento sem o nono dígito

Para mensagens comuns, a caixa de entrada também aceita um remetente de 12 dígitos com 55, DDD e oito dígitos iniciados de 6 a 9. A inclusão do 9 depois do DDD deve apontar para um único contato elegível. Um cadastro com o número curto impede a associação. O sistema conserva os dígitos que chegaram, sem atribuir titularidade. O número curto também permite cancelar por SAIR, CANCELAR ou STOP quando há um contato ou autorização correspondente. Não habilita consentimento, seleção de destinatários nem confirmação de entrega. Antes da ativação geral, validar separadamente como tratar solicitações de cancelamento nesse formato.

Em instalações com a base 117 já aplicada, adicionar as colunas media_id e media_type ao inbox e atualizar a definição de `pontal_wa.run(text,jsonb)` em `whatsapp_117.sql`. Conferir as permissões e a pausa após a atualização. A validação real requer nova mensagem de entrada. Nenhuma resposta automática é gerada.

## Comprovantes

O painel permite baixar JPEG, PNG ou PDF até 5 MiB por até sete dias, se ainda disponível na Meta e pendente de atendimento. Somente a administração autenticada pode solicitar o arquivo. A função não salva uma cópia do conteúdo. O identificador é removido ao marcar a resposta como atendida. Nenhum pagamento é lançado ao receber um anexo. Não solicitar documentos pessoais. Validar com um arquivo sem dados reais antes de habilitar lembretes.

## Verificação

Executar `npm ci`, `npm run check`, `npm test` e `deno check supabase/functions/whatsapp-batch/index.ts`. Os testes usam PostgreSQL local, perfis e telefones fictícios e transporte simulado. O build do instalador geral nesta base omite trechos existentes de ronda. Não substituir por ele o instalador versionado sem revisão. A integração de produção utiliza a migração isolada e não depende da regeneração desse instalador.
