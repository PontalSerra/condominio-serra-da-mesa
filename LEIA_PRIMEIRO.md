# Pontal da Serra Web 0.3.13 — carteirinha e identidade visual

Esta versão acrescenta a carteirinha e a verificação pública por código aleatório, com as três artes integradas. Os arquivos corretos já estão na pasta: consulte `assets/identidade/README.md`. Banco atualizado em 30/11; publicação da interface acompanhada no GitHub Pages.

## Carteirinha no aplicativo

Depois de salvar nome completo, CPF, telefone e foto, a conta vinculada ao lote abre **Minha carteirinha**. O acesso também fica no menu e na página inicial da área pessoal. Contas já completas recebem a carteirinha ao voltar ao aplicativo. O botão **Copiar CPF** copia o número integral formatado. Administradores com vínculo próprio abrem a carteirinha em **Minha área**. A prévia administrativa não mostra CPF ou carteirinha de outra conta.

A foto usa o mesmo arquivo privado do cadastro. O QR leva a uma página sem sessão de usuário, que consulta somente autenticidade, número e data de emissão. Não inclui nome, CPF, foto ou lotes. Falhas de conexão não confirmam validade. Mudanças cadastrais ou de lotes geram novo QR; o número da carteirinha permanece estável.

## Implantação da 0.3.13

1. Guardar backup privado atual e referência da versão 0.3.12, considerando os documentos financeiros existentes. Não reaplicar operações de retirada de saldo nem de mudança de competência.
2. Aplicar somente `supabase/migracao_v0_3_13.sql` ao projeto existente. O instalador cumulativo é destinado à instalação de estrutura e está atualizado, sem dados pessoais.
3. Publicar a interface completa e conferir o GitHub Pages, a versão 0.3.13, os ícones e a atualização do service worker.
4. Conferir com contas reais próprias: cadastro completo, foto, Copiar CPF, leitura do QR em outro aparelho e isolamento de dados. Os testes locais usam dados fictícios.

## Recursos preservados

- Nome completo, CPF válido, telefone com DDD e foto são exigidos no cadastro inicial. Os lotes vinculados são consultados e não são editados pela própria pessoa.
- A administração consulta fotos e cadastros somente pelas permissões previstas. Contas adicionais usam dados e credenciais próprios.
- Mandatos de síndico e Conselho são registrados separadamente, com alternância e histórico. Registrar mandato não concede acesso administrativo.
- A competência corresponde ao consumo; novos meses usam vencimento padrão no dia 20 seguinte. Documentos fechados são preservados.
- Débitos são discriminados por competência. Ajustes de pagamentos exigem justificativa e preservam os lançamentos originais.
- A conferência do Conselho e os relatórios existentes permanecem disponíveis às contas autorizadas.

Não repetir operações pontuais de alteração de competência ou retirada de saldos ao instalar a carteirinha. Backups e diagnósticos reais permanecem privados.
