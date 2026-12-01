# Pontal da Serra Web 0.3.16

A versão 0.3.16 inclui situação e data de quitação por fatura, arredondamento mensal com desconto, acompanhamento numerado das melhorias, autorização de alterações cadastrais e quatro vagas de convite por cadastro. A atualização usa a migração incremental de mesmo número e a interface correspondente.

A versão 0.3.15 distingue o mês dos recebimentos da competência das faturas no painel e no relatório. O mês de recebimentos abre no mês atual, permite seleção independente e identifica cancelamentos e devoluções.

Aplicativo de gestão condominial com acesso individual, faturas, consumo, pagamentos, comunicação e governança.

Esta versão mantém faturas e histórico separados, permite selecionar cobranças para Pix, destaca o vencimento, amplia o cadastro obrigatório e oferece ordenação por nome ou lote. A carteirinha pessoal usa o modelo moderno aprovado, identifica titulares e parentesco e abre na horizontal, com foto, nome, CPF integral, lotes e Copiar CPF. A verificação pública do QR retorna somente autenticidade, número cadastral e data de emissão. Os dados pessoais permanecem na área autenticada.

Identidade visual integrada: Tucunaré nos ícones e atalhos, lago na abertura/entrada/cabeçalho e canoa no convite público e primeiro acesso. Arquivos e atualização dos tamanhos em [assets/identidade/README.md](assets/identidade/README.md).

Uso e implantação: [LEIA_PRIMEIRO.md](LEIA_PRIMEIRO.md). Validação: [TESTES_DE_HOMOLOGACAO.md](TESTES_DE_HOMOLOGACAO.md). Decisões técnicas: [DECISOES_TECNICAS.md](DECISOES_TECNICAS.md).

A migração é aditiva e mantém os documentos existentes. Aplicar somente a migração incremental em instalações atualizadas; não repetir operações pontuais de dados. Diagnósticos operacionais e backups permanecem privados.

Validação local: `npm run check`, `npm test` e `npm run build`. O build dos ícones requer Python 3 e Pillow. Chaves de acesso dependem do cadastro no aparelho; WhatsApp automático depende de integração externa.
