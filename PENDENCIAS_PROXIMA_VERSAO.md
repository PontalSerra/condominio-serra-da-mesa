# Pendências para a próxima versão do Pontal da Serra

Registradas em 29/11/2026 por solicitação de Fábio. Situação: PENDENTE DE IMPLEMENTAÇÃO. Base publicada: 0.3.11. Este registro não publica alterações nem modifica o banco.

## Discriminar os saldos anteriores por competência

Quando valores de meses anteriores forem acrescentados à fatura, a tela do condômino e a fatura devem mostrar cada mês separadamente: competência, valor originalmente cobrado, pagamentos e créditos abatidos, saldo ainda pendente. A soma deve coincidir exatamente com o saldo anterior transportado e com o total a pagar.

## Ordem obrigatória dos abatimentos

Decisão expressa de Fábio: pagamentos e créditos destinados à quitação devem abater PRIMEIRO o débito MAIS ANTIGO. Quitado esse débito, aplicar o restante ao mês seguinte, até alcançar os mais recentes. Pagamentos parciais deixam saldo apenas na competência em que o valor se esgotar e nas competências seguintes; não distribuir o pagamento proporcionalmente entre meses.

A implementação deverá registrar os vínculos entre cada pagamento e as competências abatidas, permitindo demonstrar os valores aplicados por mês, pagamentos parciais, quitações e eventual crédito remanescente. Correções e estornos precisam preservar a rastreabilidade. Não duplicar o saldo anterior carregado nas faturas.

## Saldos históricos importados

Enquanto não houver discriminação documental por mês, apresentar 'Saldo anterior importado — composição pendente de conferência'. Não inventar a origem mensal nem atribuir pagamentos a competências históricas por suposição. Registrar a composição e conferir a conciliação antes de apresentar o histórico como validado. O saldo importado deve participar do controle cronológico sem ser cobrado novamente como fatura adicional.

## Cancelamento excepcional e devolução de pagamento

Decisão de Fábio: o síndico poderá, excepcionalmente, cancelar um registro de pagamento mediante justificativa obrigatória, inclusive quando houver devolução de depósito ao condômino.

- Ação restrita ao síndico e aos perfis já autorizados para essa operação, com confirmação clara do impacto nos saldos.
- Preservar o lançamento original e registrar o cancelamento/estorno vinculado, com motivo, autor, data e hora; o histórico deve continuar disponível para conferência.
- Distinguir correção de registro lançado por engano de devolução efetiva de dinheiro. Na devolução, registrar o valor devolvido, a data e a referência/comprovante; o cancelamento no aplicativo é um registro administrativo e não executa transferência bancária.
- Suportar devolução parcial: preservar o depósito original, registrar a saída parcial e considerar como pagamento líquido somente o valor efetivamente retido. Cancelar integralmente o pagamento não deve apagar a parte que permaneceu paga.
- Recalcular os saldos por competência e os abatimentos afetados, preservando a regra de quitar os débitos mais antigos primeiro. Mostrar ao condômino o efeito do cancelamento ou da devolução, com a discriminação por mês.
- Evitar cancelamento ou devolução em duplicidade. Estornos de faturas e fotografias de emissão permanecem auditáveis, sem reescrever silenciosamente documentos históricos.
- Testar cancelamento por erro, devolução integral, devolução parcial do excedente, crédito remanescente e reversão de pagamento distribuído em várias competências.

## Critérios de aceitação

- Condômino confere quanto deve de cada mês e quanto foi abatido em cada competência.
- Um pagamento que cobre o mês mais antigo e parte do seguinte quita o primeiro e deixa o saldo correto no segundo.
- Os meses mais novos só recebem abatimento após os anteriores estarem quitados.
- A soma dos abatimentos não excede o pagamento; eventual sobra aparece como crédito.
- Totais por mês conciliam com o saldo do responsável, sem repetir saldos transportados.
- Conferir migração dos registros existentes e não alterar silenciosamente o retrato de faturas emitidas.

## Próximo trabalho

Implementar na próxima versão, com testes de pagamentos parciais, múltiplas competências, crédito, estorno e saldo importado sem composição. Publicação dependerá da autorização aplicável à próxima entrega.
