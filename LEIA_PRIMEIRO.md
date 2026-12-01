# Atualização 0.3.16

Aplique a migração incremental `supabase/migracao_v0_3_16.sql` em uma base já atualizada para a versão 0.3.15. Para uma instalação nova, utilize `supabase/INSTALAR_OU_ATUALIZAR.sql`. Homologue a base e a interface juntas antes de publicar. Faturas e pagamentos já registrados são consultados pelos registros existentes, sem cobrança adicional.

No primeiro fechamento com a versão 0.3.16, confira no cálculo individual as rubricas **Desconto do arredondamento anterior** e **Arredondamento do mês**. Se um rascunho já foi enviado ao Conselho, envie a versão recalculada para nova conferência.

Em **Cadastros**, consulte os pedidos de alteração. Em **Dados cadastrais**, a administração pode autorizar um salvamento e consultar o histórico. Em **Meu cadastro**, titulares e coproprietários consultam as quatro vagas compartilhadas, que incluem contas adicionais vinculadas e convites ativos.

Em **Melhorias**, abra **Entregas da versão 0.3.16** para consultar o que entrou na atualização. Use **Copiar pendentes para o ChatGPT**. Para uma nova versão registrar o resultado automaticamente, mantenha no texto o ID da solicitação e inclua-o na lista de resultados da versão.

Conserve uma cópia de segurança antes de atualizar a base existente. Se precisar voltar à interface anterior, a migração também deve ser revertida a partir dessa cópia ou por uma migração compatível, pois a versão anterior não envia as novas rubricas nem os dados de conferência exigidos pelo fechamento.
