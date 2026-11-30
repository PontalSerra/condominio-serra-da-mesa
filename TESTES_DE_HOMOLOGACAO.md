Validação adicional da 0.3.15: título aprovado; dois lotes separados por “e”; titular e familiar; nascimento/endereço na própria carteira; parentesco recebido no convite sem conceder permissão de titular; consulta pública sem dados pessoais; endereço do Pontal na abertura, fatura e carteirinha.

# Validação dos recebimentos — 0.3.15

Casos: depósito atual quitando fatura antiga; consulta independente do mês do pagamento; cancelamento posterior sem nova saída; devolução efetiva pela data da saída; datas futuras; ausência de depósitos fictícios para baixas históricas; conciliação entre resumo e relatório. As funções do razão e os dados financeiros permanecem preservados.

# Validação — 0.3.14

Verificações automatizadas: `npm run check`, `npm test` e `npm run build`. A suíte cobre cálculos existentes, isolamento de dados, documentos, mandatos, carteirinha e autenticação, além de importação histórica atômica/idempotente, faturas preservadas, pagamentos indicados, estornos de recebimentos já vinculados ao histórico e representantes distintos.

A conferência local de interface usa dados fictícios: Pix de uma ou várias faturas; vencimento em destaque; ausência de nova cobrança do saldo transportado; carteirinha horizontal nas telas 320×568, 390×844 e 844×390; QR; cadastro obrigatório; busca e edição de endereço; vínculo de coproprietário; ordenação por nome e lote.

Verificações após publicar: versão 0.3.14 no rodapé, deploy concluído, arquivos publicados correspondentes ao código, manifesto e ícones disponíveis, atualização do cache e consulta pública de token inválido sem dados pessoais. Câmera, Face ID, instalação, leitura do QR em outro aparelho e atualização do ícone dependem também dos dispositivos reais. Nenhum teste local é apresentado como teste em um iPhone físico.

Dados reais, planilhas, diagnósticos de importação e cópias de segurança não pertencem ao repositório público. As planilhas consolidadas são lidas sem recalcular fórmulas; a validação da importação verifica preservação, vínculos e conciliação dos registros.
