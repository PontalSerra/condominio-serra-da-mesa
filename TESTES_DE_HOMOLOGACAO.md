# Validação 0.3.13 — 30/11/2026

99 testes Node/PGlite aprovados; verificação de sintaxe e builds aprovados. Cobertura inclui emissão da própria carteirinha, repetição sem duplicar, contas familiares, identidade diferente entre contas, CPF protegido, ACLs, vínculo ativo, QR inválido, correção de nome com troca de token e número estável, desvinculação, suspensão e preservação de faturas/pagamentos. O QR gerado foi decodificado e conferido. O pacote contém todos os arquivos anunciados pelo service worker e os tamanhos de ícone do manifesto.

Chromium com provedor de autenticação simulado: cadastro incompleto bloqueia o uso e abre a carteirinha após foto/dados; Minha área do administrador mostra só a própria carteirinha; prévia administrativa oculta CPF; foto, CPF, Copiar CPF e QR funcionam; saída remove os dados da interface. Layouts de 1280, 390 e 320 px sem transbordamento horizontal. Convite público, entrada e primeiro acesso exibem as artes; sobreposição móvel corrigida e conferida visualmente. Consulta pública não mostra nome, CPF, foto ou lotes, não persiste sessão e não confirma validade com erro/conexão perdida. Sem erros JavaScript nos fluxos.

Produção Supabase: backup privado das tabelas e definições de funções, com restauração tipada dos JSONs verificada. Migração incremental aplicada; comparação das tabelas anteriores confirmou igualdade. ACLs conferidas no servidor: emissão privada só para authenticated, tabela e função interna sem acesso direto; consulta pública somente ao token. Nenhum dado de teste ou carteirinha real foi criado pela manutenção.

Limites: não foi feito login de um condômino real, nem teste físico de iPhone/Android ou instalação dos atalhos em aparelhos reais. Esses testes locais não substituem o teste da câmera/chave de acesso no aparelho. A conclusão da publicação é conferida pelo marcador 0.3.13 e pelo deploy do GitHub Pages.

