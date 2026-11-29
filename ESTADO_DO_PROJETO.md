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
