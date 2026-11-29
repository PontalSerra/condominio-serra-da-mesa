# 0.3.12 — 29/11/2026 — publicação autorizada

- Mandatos independentes de síndico e Conselho, posse em janeiro e alternância anual, sem alterar datas históricas.
- Competência pelo mês do consumo, vencimento no dia 20 seguinte e lembrete previsto no dia 19.
- Correção pontual aplicada de novembro para outubro/2026, vencimento 20/11/2026, sem duplicar a planilha.
- Cadastro completo obrigatório no primeiro uso e para contas com pendências: nome completo, CPF, telefone e selfie.
- Fotos privadas na área pessoal, no cadastro de condôminos e em Acessos da administração, mantendo limite de 40 KB.

- Art. 39-A sobre quitação dos lotes vazios; PDF, texto, identificação da revisão e votação consistentes.
- Saldo por competência, abatimento cronológico, crédito remanescente e discriminação do saldo na emissão.
- Cancelamento justificado e devolução integral/parcial com registro original preservado.
- Campo de saldo anterior manual. Operação pontual para retirar os saldos importados, com arquivo privado e idempotência.
- Relatório administrativo de saldos por competência e atualização dos relatórios de recebimentos/saldos para considerar estornos.

# 0.3.11 — 29/11/2026 — publicação autorizada

- Quatro relatórios: conferência de totais, energia/iluminação, água e caseiro.
- Totais das etapas e diferenças visíveis; água do caseiro no primeiro rateio e repasse ao grupo caseiro.
- Decomposição demonstrativa da rubrica conjunta de energia/água, com ajuste de centavos explícito; não altera faturas.
- Memórias de meses fechados e leituras das faturas preservadas. Sem memória histórica, não inventa recálculo.
- Cabeçalhos e totais fixos na tela; todas as seções no PDF, CSV e em abas do Excel.
- Formatação do Estatuto: parágrafos justificados, títulos e tabelas à esquerda. Texto e hash intactos.
- Administração / Minha área: recurso já implementado, mantido sem mudança.

# 0.3.10 — Conferência do Conselho Fiscal

Recálculo da planilha enviada, confronto com as regras gerais e apontamentos nas fontes de cobrança. A ferramenta fica disponível para os conselheiros do mandato vigente e para a conta habilitada como administrador técnico. O banco guarda os dados financeiros necessários da versão enviada e o Conselho mantém o fluxo de aprovação existente.

# 0.3.9 — Mandato do síndico e selfie

Cada novo mandato registra o lote e a conta confirmada do síndico. Novas eleições podem usar outra conta ou outro lote, com o número registrado preservado nos mandatos anteriores. Meu cadastro agora tem os botões **Tirar selfie** e **Escolher foto** para o responsável e informa aos familiares quem deve enviar a foto.

# 0.3.8 — Estatuto

Leitura integral no aplicativo, impressão opcional e voto a partir da conta conectada, com justificativa apenas para voto contrário. Dois terços dos titulares habilitados para aprovação. Cadastros compartilhados usam uma conta principal para o voto. Dados pessoais editáveis com lotes para consulta, convites familiares e foto 3×4 compactada do responsável.

# 0.3.7 — 29/11/2026

Estatuto revisado e registro de aceitação integral, projetos e enquetes com apuração, histórico de mandatos, conferência da planilha pelo Conselho Fiscal, demonstrativo mensal de caixa e alternância Administração / Minha área. Migração incremental aditiva e atualização do cache. Preparada em homologação local.

# 0.3.6 — 24/11/2026

Notas privadas de melhorias, detalhamento das leituras próprias na explicação mensal, prévia individual publicada antes do fechamento, invalidação automática após mudanças e exclusão controlada do teste fictício. Entrega local, não publicada automaticamente.

# 0.3.5 — atualização cumulativa — 24/11/2026

Inclui 0.3.3/0.3.4. Simular fechamento sem gravação e reabrir mês com arquivo histórico e bloqueios de dependências. Documentos gerais, do mês e do investimento solar com armazenamento privado, rascunho/publicação para membros e consulta em celular. Links oficiais em Vida no Pontal. Cadastro, entrada e remoção de chaves de acesso, condicionados à ativação no Supabase e suporte do aparelho. Guia e ícone Windows. Correção solar privada separada, com auditoria e repetição segura. Novembro não foi fechado nem suas pendências resolvidas automaticamente. Sem publicação remota.

# 0.3.4 — contas vinculadas, síndico e convite — 24/11/2026

O cadastro passa a contar os usuários principais e familiares da mesma cobrança. A tela Acessos mostra contas, confirmação e permissão efetiva, além de convites individuais com destinatário e situação. Convites simultâneos da mesma família permanecem válidos e podem ser revogados individualmente. O texto de convite inclui instalação no iPhone e Android. Campo descritivo de proprietário síndico, sem concessão automática de gestão. Atualização aditiva do banco 0.3.4 e interface/cache 0.3.4; inclui a correção de navegação 0.3.3. Preparado para revisão, sem publicação automática.

# 0.3.3 — correção de navegação em janelas baixas — 24/11/2026

O rodapé absoluto da barra lateral cobria Relatórios e Configurações em janelas baixas. Agora a barra usa fluxo flexível, reserva espaço para a identificação e permite rolar os menus sem sobreposição. A identificação e Sair da conta continuam acessíveis. Versão e cache atualizados. Banco mantém a estrutura 0.3.2; nenhuma migração ou reimportação é necessária.

# 0.3.2 — 24/11/2026

Transparência mensal para o condômino, sem expor dados individuais alheios. Central de relatórios reestruturada com dez relatórios e exportação Excel/CSV/PDF, incluindo planilha mensal com todas as rubricas, agrupamento por responsável e totais. Comprovante de recebimento registrado para solicitação individual. Datas dos medidores e próxima leitura. Atualização por aviso/botão, conjunto de arquivos coerente e confirmação de alterações não salvas. Guia do morador, roteiro operacional e foto real otimizada na entrada. Migração aditiva 0.3.2 e instalador consolidado, sem publicação automática.

# Histórico

## 0.3.1 - Preparação para conferência

Regras individuais por despesa, cotas, taxa de exceção e vigência; quantidades de participantes visíveis; preservação de faturas e bloqueios retroativos. Medidores da casa do caseiro e escolha explícita de salário incluído na taxa. Criação de conta por e-mail/senha e convite privado. Importação privada transacional dos dados reais com pendências e prevenção de repetição. Atualização consolidada do banco, permissões e testes locais. Correções de navegação móvel, impressão e datas no horário de Brasília. Bibliotecas locais de autenticação, Excel e QR Code, com licenças incluídas.

Estado:implementado e testado localmente. A publicação e atualização remota não estão incluídas como realizadas.
