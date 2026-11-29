# Versão 0.3.12 — publicação autorizada em 29/11/2026

Novas solicitações de 29/11: síndico e Conselho Fiscal com registros independentes e mandatos de dois anos, de 1º/1 a 31/12 do segundo ano, em anos alternados. O ano inicial é informado conforme a ata; não foi inventada uma data da gestão real. O Conselho continua fiscalizando durante a troca de síndico.

Competência corresponde ao mês do consumo; vencimento padrão em 20 do mês seguinte. A planilha atualmente identificada como novembro é outubro/2026, vencimento 20/11/2026. Operação pontual preparada em `operations/corrigir_competencia_outubro_20261129.sql`: preserva leituras e valores das regras, arquiva o antes/depois e bloqueia duplicidade ou documentos posteriores. Aplicada no banco em 29/11/2026, com conferência dos valores e da preservação das 31 leituras e regras.

Cada conta de condômino vinculada completa nome com sobrenome, CPF válido, telefone com DDD e foto antes de usar a interface. Contas existentes incompletas também passam pela etapa. A solicitação atual torna a foto obrigatória também para contas familiares vinculadas. O cadastro pessoal preserva os lotes. Foto compactada continua privada, visível na área própria e nos cadastros e acessos administrativos por URLs temporárias.

Publicação 0.3.12 autorizada expressamente por Fábio em 29/11/2026, inclusive as alterações financeiras. Supabase atualizado: saldos, mandatos e perfis; competência outubro/2026 com vencimento 20/11/2026. Saldos positivos anteriores retirados com arquivo privado. Backup integral privado das 35 tabelas anteriores e definições das funções preservado e verificado antes da migração. A confirmação da interface deve ser feita no GitHub Pages e no marcador de versão do aplicativo. Não foram emitidas faturas nem inseridos pagamentos.

Estatuto revisado com Art. 39-A: quitação dos débitos vencidos dos lotes vazios antes da primeira ligação aos sistemas coletivos e antes de venda, cessão ou transferência. A cláusula explicita o procedimento de conferência, a quitação integral e os limites legais. O art. 41 e o anexo de cobrança foram harmonizados com a vedação de corte coercitivo de serviços essenciais. Nova revisão e hash não reaproveitam votos; nenhuma votação existia no banco durante a conferência.

Saldos por competência na área individual e na fatura. Abatimentos começam pelo débito mais antigo. Pagamentos originais são imutáveis; devoluções totais/parciais e cancelamentos são eventos vinculados com justificativa, autoria e data. O saldo líquido usa os movimentos e conserva as parcelas efetivamente retidas. As faturas novas guardam a composição do saldo anterior na emissão.

Por solicitação expressa de Fábio, retirar os saldos anteriores importados antes da primeira emissão. A operação específica em operations/zerar_saldos_anteriores_20261129.sql foi aplicada com a autorização específica de Fábio: arquiva a origem de forma privada, zera apenas saldos positivos e não reaplica sobre valores manuais posteriores. O campo de saldo anterior fica disponível para preenchimento manual pelo síndico. Não confundir esse script pontual com o instalador de estrutura.

Migração 0.3.12 prepara ajustes, auditoria, composição manual e revisão do Estatuto. Nenhum pagamento real é inserido pelos testes.

# Versão 0.3.11 — relatórios de conferência

Relatórios de conferência com totais apurados, valores distribuídos e diferenças. Energia detalha medidores, tarifa, bomba, caseiro, residual de iluminação e parcelas por responsável. Água mostra o rateio da bomba incluindo o caseiro e o repasse da parcela dele. Despesas do caseiro mostram a composição da rubrica conjunta e ajustes de centavos, preservando as cobranças existentes.

Cabeçalhos e rodapés de totais ficam fixos na rolagem das tabelas dos relatórios. PDF e Excel incluem todas as seções. O Estatuto usa parágrafos justificados e títulos/tabelas alinhados à esquerda, sem alteração do texto ou identificador da votação.

A alternância Administração / Minha área já existe na 0.3.10 e foi preservada. Depende de vínculo da conta autenticada ao cadastro pessoal. Não foi substituída pela prévia administrativa.

Não há migração de banco ou mudança nas regras financeiras. Nenhum dado real, fatura ou mês fechado foi alterado. Publicação da interface autorizada por Fábio em 29/11/2026. Não requer atualização do banco. A confirmação do deploy deve ser feita no GitHub Pages e no marcador de versão do site.

# Versão 0.3.10 — Homologação

Conferência da planilha do Conselho Fiscal com recálculo dos valores registrados, comparação da taxa e dos rateios pelas regras gerais e verificação das leituras, tarifas, despesas, provisões e saldos. A migração autoriza a conferência por mandato e prevê a habilitação expressa da conta técnica. A prévia mensal continua sendo invalidada por competência, conforme a correção já aplicada em produção.

# Versão 0.3.9 — Homologação

Cada novo mandato registra a conta confirmada do síndico e o lote a que ela está vinculada. O histórico conserva o número do lote registrado em cada eleição. O mandato identifica o síndico na Gestão. As permissões administrativas continuam sendo definidas pelo controle de acessos.

Em **Meu cadastro**, o responsável pode usar **Tirar selfie** ou **Escolher foto**. Para indicar a conta principal de um cadastro que ainda não a possui, abra **Administração › Cadastros › Acessos › Definir como responsável**. A indicação vale para todos os lotes associados ao mesmo cadastro.

# Estado da versão 0.3.7 — 29/11/2026

Testes locais com dados fictícios. A interface 0.3.7 usa a migração incremental com o mesmo número. O Estatuto revisado foi incluído no pacote e o registro de aceitação começa vazio. O demonstrativo mensal guarda valores e observações, com consulta externa dos comprovantes.

A aprovação mensal usa a planilha enviada, vinculada à versão das fontes financeiras. A vigência da exigência depende do registro da aceitação integral do Estatuto e da data da ata. A configuração do mínimo de aprovações deve seguir o que for deliberado pelo condomínio.

# Estado da versão 0.3.6 — 24/11/2026

Código 0.3.6 consolidado no repositório existente. O banco recebeu as estruturas de melhorias e explicação provisória; a troca do marcador de versão acompanha a publicação do site. O resultado de cada publicação pode ser conferido em Actions / GitHub Pages.

O cadastro fictício, lote de teste e sua leitura zerada foram removidos com auditoria. Comparação de contagens e hashes em 18 tabelas confirmou preservação dos dados reais. Novembro permanece em rascunho e não houve emissão de faturas.

Botão Anotar melhoria privado por conta administrativa, detalhamento de consumos próprios e publicação opcional de explicações provisórias incluídos. Mudanças nas fontes de cálculo invalidam as prévias, que devem ser publicadas novamente. As regras financeiras e permissões administrativas foram preservadas.

Pendentes: ativação externa e teste físico de chaves de acesso; informações ambientais são links; WhatsApp automático, conciliação bancária e acompanhamento de solicitações não estão implementados. Não reimportar os dados antigos nem repetir a correção privada solar já concluída.
