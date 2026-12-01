# 0.3.16 — cadastro geral de condôminos

- Consulta administrativa por nome ou lote, com uma ficha por conta vinculada e identificação dos contatos informados que ainda não têm conta.
- A ficha mostra nome, CPF, telefone, e-mail, nascimento, endereço residencial, foto e vínculos. Campos futuros retornados pelo perfil pessoal também aparecem na consulta.
- A interface usa os dados e permissões existentes no Supabase.
- O resumo administrativo mostra o custo calculado da bomba, o saldo de energia ainda sujeito a conferência no rascunho e o salário que já está nas taxas.

# 0.3.13 — 30/11/2026 — carteirinha e identidade visual

- Carteirinha pessoal gerada a partir do cadastro completo: foto, nome, CPF integral, lotes e número estável. Botão Copiar CPF na área autenticada.
- QR com código aleatório; consulta pública confirma apenas número e vigência. Troca da identidade/lotes invalida o QR anterior. Sem vínculo ativo ou com cadastro incompleto, não confirma.
- Ícone oficial do Tucunaré sem borda clara: favicon, iPhone, Android/PWA e atalho Windows. Versão maskable separada.
- Arte do lago na abertura, entrada e cabeçalho. Canoa no convite público e no primeiro acesso; convite privado continua separado da página pública.
- Três PNGs de aplicação, versões otimizadas e geração automática dos tamanhos pelo build.
- Migração incremental aplicada ao Supabase com backup privado das tabelas e funções anteriores, restauração tipada verificada e igualdade das tabelas anteriores preservada. Faturas e pagamentos foram preservados.
- 99 testes locais aprovados e telas verificadas em 1280, 390 e 320 px com autenticação simulada. Publicação da interface acompanhada no GitHub Pages.

# Versões anteriores — recursos do software

- 0.3.12: mandatos alternados, cadastro completo, fotos privadas, competência por consumo e vencimento padrão no dia 20, saldos por competência e estornos justificados.
- 0.3.11: relatórios de conferência, totais fixos na rolagem e impressão do Estatuto.
- 0.3.10: conferência de cálculos pelo Conselho Fiscal e acesso técnico separado.
- 0.3.9: vínculo de mandato à conta e ao lote, com histórico de gestão.
- 0.3.8: cadastro pessoal e fotos compactadas em armazenamento privado.
- 0.3.6: melhorias privadas e explicações mensais publicadas pela administração.
- 0.3.5: simulação e reabertura com bloqueios, anexos e chaves de acesso.

Este histórico público descreve funcionalidades. Informações sobre a operação real do condomínio permanecem no ambiente privado.
