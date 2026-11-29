# Verificações 0.3.6 — locais

63 testes Node/PGlite aprovados. Incluem RLS das notas, conclusão com versão/motivo, publicação administrativa de prévias, origem alterada, isolamento entre famílias e coproprietário autorizado, proibição de escrita pelo morador, invalidação de prévia, ausência de fatura gerada e exclusão exata do teste com vínculos bloqueados e auditoria. Testes financeiros anteriores preservados.

Interface automatizada: explicação provisória acessada por login de condômino simulado, oito seções, leituras próprias e tela de 390 px sem transbordamento; regressão de 50 cliques de navegação em cinco tamanhos e dez relatórios com Excel. botão no perfil administrativo, criar/editar/copiar estrutura de nota, persistência após recarregar, status e validação, botão oculto ao condômino, layout móvel. Fluxo de explicação usa provedor de autenticação simulado; segurança efetiva também testada no PostgreSQL local. Não houve operação de escrita no Supabase ou GitHub remoto. Não foram testados aparelhos físicos nem ativadas integrações externas.

# Validação local 0.3.5 — 24/11/2026

## Testes automatizados

58 testes Node/PostgreSQL passaram. Cobertura financeira anterior preservada: tarifas, bomba incluída ou externa ao geral, caseiro integralmente rateado, água proporcional, provisão 7/36, participação/cotas, regras por vigência e arredondamento em centavos. Testes de faturas, relatórios, Excel, convites e RLS mantidos.

Novos testes: simulação sem alteração de dados; reabertura administrativa com motivo, arquivo integral das faturas, retirada do saldo ativo e novo fechamento; bloqueios por pagamentos, competência posterior, baixa de reserva e envio registrado; proteção contra variável de sessão forjada e contra reutilização de IDs arquivados. Documentos gerais, mensais e do solar publicados somente para membros; rascunhos e arquivos sem publicação visível não são expostos. Usuários comuns não publicam documentos nem alteram permissões.

Passkeys: suporte do navegador, confirmação de sessão pelo servidor, cadastro, remoção, cancelamento e mensagens de recurso desabilitado. Esses testes usam chamadas simuladas; não representam homologação da biometria física.

## Instalação e dados

Instalador completo aplicado e reaplicado em PostgreSQL local. Importação privada repetida sem duplicação. Correção solar aplicada duas vezes: mesmo valor final e um único ajuste identificado na auditoria. Fechamento de cópia local com 31 responsáveis conciliou o cálculo e o demonstrativo agregado do servidor; a reabertura arquivou as 31 faturas e retirou-as do razão ativo. Nenhuma dessas operações foi executada no projeto real nesta preparação. As pendências só foram resolvidas na cópia local para testar o ciclo.

## Interface e relatórios

Chromium: dez menus administrativos em 1280×900, 1366×768, 1024×600, 1024×480 e 800×360. Sem sobreposição do rodapé, incluindo Relatórios/Configurações. Texto ampliado e navegação móvel 390×844. Dez relatórios abertos e dez exportações Excel. Sem erros JavaScript nesses fluxos.

Simular, conferir faturas, fechar, reabrir com motivo e ciência e fechar novamente: faturas não duplicadas, novos identificadores e histórico preservado. Documentos publicados e rascunhos persistiram após recarregar; a visão do condômino ocultou rascunhos e mostrou documentos mensais/solares.

Fluxo conectado com provedor simulado: criar/remover chave e entrar novamente; enviar PDF mensal e do investimento no bucket privado; abrir link temporário de 90 segundos. Não houve upload real de documentos pessoais nesses testes.

Atualização real de cache de 0.3.2 diretamente para 0.3.5 em HTTPS local: aviso, aplicação e preservação dos dados fictícios salvos; menu Relatórios acessível após atualizar.

Guia do morador gerado da fonte HTML distribuída e revisado visualmente em três páginas, sem cortes ou sobreposição.

## Conferência depois da implantação

Aplicar o SQL cumulativo e a correção privada; atualizar a interface; conferir 0.3.5. Testar conta real não administrativa, acesso do síndico, entrega de e-mails, confirmação/recuperação de senha e upload/download efetivo dos documentos. Ativar passkeys no Supabase e testar iPhone/Safari e Android/Chrome antes de divulgar a função como pronta para todos.

Fontes ambientais são acessadas por links externos oficiais, sem dados de clima, lua ou pesca inventados. Documentos do estatuto, atas, contas e fotos precisam ser anexados pelo síndico.
# Versão 0.3.9

- Banco local com dados fictícios: dois mandatos sucessivos com lotes e contas distintos, preservação do histórico, bloqueio de vínculo incorreto e ausência de concessão automática de permissão administrativa.
- Chromium com tela móvel: cadastro de dois mandatos, seleção de selfie e galeria, foto obrigatória para o responsável, orientação para conta familiar e compressão JPEG 3×4 abaixo de 40 KB. A abertura da câmera em iPhone físico ainda precisa ser testada.
- Conselho Fiscal na 0.3.10. Testes cobrem taxa de R$ 50 diante de R$ 75, titular com dois lotes, regras individuais, saldos e divergências da planilha, leituras e tarifas. O banco testa o conselheiro do mandato, o técnico explicitamente cadastrado, o síndico, o condômino comum e o prazo do mandato. A cópia usada no recálculo continua igual após alterações posteriores no rascunho.

## 0.3.11 — validação local

`npm run check` e `npm test`: 77 testes aprovados, incluindo 9 novos testes de conferência. Casos: rateio da bomba incluindo caseiro, repasse em duas etapas sem duplicidade, proporções invariantes por conversão comum, totais de energia/iluminação, leituras ausentes, memória histórica imutável, divergência em fatura, cotas históricas ausentes, centavos e exportação das seções no Excel/CSV/HTML.

Nenhuma publicação, emissão, alteração de dados financeiros ou fechamento de mês foi executado. A verificação das fontes reais de novembro e das leituras pendentes continua necessária.


Limite de validação visual: a prévia offline foi gerada, mas a execução visual automatizada não pôde ser concluída porque o navegador local não está instalado e o download foi bloqueado. Cabeçalhos fixos e formatação de impressão devem ser conferidos visualmente antes da publicação.

## 0.3.12 — testes locais da atualização integrada

`npm run check` aprovado e `npm test` com 94 testes aprovados. Cobertura: saldos discriminados por competência, pagamentos parciais, prioridade do mês mais antigo, crédito, devolução parcial, cancelamento, datas de corte, composição inicial, preservação de centavos, RLS, limites e idempotência. A retirada dos saldos tem teste de preservação do arquivo privado, manutenção de créditos e não reaplicação sobre saldo manual posterior.

A correção de competência foi executada contra PostgreSQL local (PGlite) com o instalador completo e dados fictícios: 31 leituras e 31 regras transferidas para outubro, valores preservados, vencimento 20/11, destino existente bloqueado, repetição segura e reinstalação estrutural sem desfazer a correção. Nenhuma fatura gerada.

Mandatos: datas válidas de janeiro, duração de dois anos, sobreposição por órgão e coincidência de anos bloqueadas no banco e interface; permissões do Conselho independem do intervalo do síndico e a conta técnica mantém habilitação expressa. Datas históricas não são alteradas automaticamente.

Cadastro: foto exigida em todas as contas vinculadas, CPF válido, nome com sobrenome, telefone com DDD, preservação dos lotes, leitura própria e administrativa e recusa a outros usuários. RPC de miniaturas não expõe CPF/telefone. Reaplicação das migrações preserva os cadastros.

Chromium local com respostas de servidor simuladas e dados fictícios: primeiro acesso em tela móvel, impedimento de seguir sem foto, seleção/compressão e gravação do cadastro, exibição da foto na área própria e no Meu cadastro, cadastro obrigatório da conta administrativa vinculada, miniaturas em Cadastros e Acessos, formulário independente do Conselho e prévia de outubro com aviso de vencimento dia 20. Sem erros JavaScript. Inspeção visual das telas móvel/administrativa concluída.

PDF gerado do mesmo HTML identificado pelo hash da revisão; extração verificou Art. 39-A, mandatos em anos alternados e vencimento dia 20. Páginas dos mandatos e vencimento inspecionadas visualmente. Texto e identificador da nova votação estão alinhados no código e migração, sem transferência de votos antigos.

Limites: nenhum teste de login, câmera ou upload foi feito em iPhone/Android físico nesta entrega. O teste visual simula o servidor; o teste SQL usa banco local. Banco real só foi consultado: novembro em rascunho, 31 leituras/regras, sem mandatos, faturas, pagamentos ou votos. Migrações, operações pontuais e publicação 0.3.12 permanecem pendentes de implantação autorizada.

## Implantação autorizada — 29/11/2026

Backup privado de 35 tabelas e definições das funções, com reconstituição dos registros conferida no banco antes da alteração. Migrações de saldos, mandatos e perfis aplicadas. Correção para outubro com 31 leituras/regras preservadas e vencimento 20/11/2026. Retirada de 30 saldos positivos importados com autorização específica e arquivo privado dos valores originais. Cadastros, lotes e valores de consumos preservados; nenhuma fatura ou pagamento criado. Não foram feitos testes com câmera em aparelho físico ou login de terceiros.
