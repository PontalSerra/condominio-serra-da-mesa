# Atualização 0.3.15 — recebimentos

O endereço público do condomínio aparece na abertura/entrada, no cabeçalho do aplicativo, nas faturas e na carteirinha existente. O novo modelo visual de carteirinha foi aprovado e integra esta versão.

O painel abre os recebimentos no mês atual, pela data do pagamento. O campo Mês dos recebimentos permite consultar outros meses, independentemente da competência das faturas. O botão Ver recebimentos abre o relatório com o mesmo filtro e total. O balancete exportado informa separadamente competência das faturas e mês dos recebimentos.

Cancelamento de registro equivocado corrige o depósito original, sem simular saída de dinheiro no mês da correção. Devolução efetiva é descontada no mês em que ocorreu. Depósitos, estornos, faturas e saldos armazenados são preservados. A correção do painel não altera valores financeiros; a migração 0.3.15 atende aos campos da carteirinha e aos convites familiares. A demonstração offline disponível continua identificada como 0.3.14; a correção se aplica ao aplicativo online. Atualize o conjunto da interface e o cache v0315.

# Pontal da Serra Web 0.3.14

As faturas ficam abertas na própria competência. O vencimento recebe destaque, com o mês em maiúsculas; a competência continua visível. Em Faturas, o associado escolhe uma cobrança ou várias para gerar um Pix. Gerar o código não confirma recebimento: a administração confere o extrato e registra a baixa nas faturas indicadas.

O histórico é transcrito de planilhas consolidadas, sem passar pelo cálculo mensal. Datas de pagamento ausentes são exibidas como não informadas. O débito anterior não individualizado permanece em conta própria. Recebimentos já reconhecidos na origem são vinculados, sem duplicação do caixa. Arquivos e operações com dados reais permanecem privados.

Cadastro obrigatório para contas novas e existentes: nome completo, CPF, telefone, foto, nascimento e endereço residencial com CEP, endereço, número (ou s/n), bairro, cidade e UF. Complemento é opcional. A busca de CEP usa ViaCEP, com preenchimento manual disponível. Coproprietários podem ser informados inicialmente por nome e celular; cada conta completa seus próprios dados. Contatos de cobrança e votação podem ser diferentes. A escolha não altera a responsabilidade financeira; consultas já abertas conservam os representantes anteriores.

A carteirinha tem formato de clube antigo e abre na horizontal, ocupando a tela. Exibe foto, CPF, nome, lotes e vínculo. O QR público confirma autenticidade sem revelar os dados pessoais. O acesso fica em Minha carteirinha; administradores usam Minha área.

A ordenação por nome ou lote fica no topo da gestão e nos relatórios; as exportações mantêm a escolha. Formulários com alterações precisam ser salvos antes de trocar a ordenação.

## Implantação

1. Preservar cópia privada do estado atual e a referência do código publicado.
2. Em instalações na 0.3.13, aplicar, nesta ordem: `supabase/migracao_v0_3_14.sql`, `supabase/migracao_v0_3_14_perfis.sql` e `supabase/migracao_v0_3_14_historico.sql`. O instalador cumulativo contém apenas estrutura, sem dados pessoais.
3. A importação histórica exige uma operação administrativa separada, validada e idempotente; o instalador não importa nem modifica cobranças reais por conta própria.
4. Publicar o conjunto completo, conferir o deploy e o cache `pontal-serra-app-v0314`. Testar cadastro e acesso com a própria conta.

## Ícone já instalado

Os arquivos referenciados pelo manifesto e pelo iPhone têm novos nomes com `-v0314`, mantendo o endereço e a identidade do app. No iPhone, adicione novamente pelo Safari e confira o novo ícone antes de retirar o atalho antigo. No Chrome para Windows, feche/reabra e procure a revisão de atualização do app no menu; se indisponível, reinstale pelo navegador. Atalhos comuns do Windows precisam receber o novo `.ico` em Propriedades → Alterar ícone. Consulte `instalar.html`. Os arquivos de identidade já estão incluídos; não é preciso reenviá-los.

## Carteira digital aprovada

Título: CARTEIRA DIGITAL DO ASSOCIADO. Proprietário e coproprietário aparecem como TITULAR. Familiares são identificados pelo parentesco informado no convite, sem alteração das permissões de acesso ou votação. Cada pessoa usa seu próprio cadastro. Nome, CPF, nascimento, telefone, endereço residencial e lotes aparecem na própria carteirinha; entre os números de lotes há a conjunção “e”. O endereço do Pontal aparece separado no rodapé. A fonte Manrope é distribuída com licença em `assets/fonts/Manrope-OFL.txt`.

Em instalações na 0.3.14, aplicar `supabase/migracao_v0_3_15.sql` e publicar o conjunto da interface. As funções de dados pessoais continuam restritas à própria conta. A consulta pública do QR não revela endereço, nascimento, telefone, CPF nem parentesco.
