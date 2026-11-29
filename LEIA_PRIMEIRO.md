# Pontal da Serra Web 0.3.8

Versão 0.3.8 com demonstração local. Abra `PREVIA_OFFLINE.html` após extrair todo o ZIP para testar com dados fictícios. O PDF do Estatuto fica na pasta `assets`. A prévia salva registros apenas no navegador. O acesso individual real e as decisões do Conselho exigem um banco de homologação e contas de teste.

- **Estatuto**. Texto integral de 29/11/2026, incluindo o art. 15 atualizado e a cota solar por responsável financeiro participante. A administração abre o registro depois de conferir os proprietários cadastrados. Exige justificativa escrita para uma manifestação contrária. O texto integral abre dentro do app. O voto usa a conta conectada e a impressão é opcional. O aplicativo apura dois terços dos titulares habilitados. Cadastros compartilhados têm um voto pela conta principal, ou pela única conta vinculada quando não houver principal. A vigência segue a data registrada na ata.
- **Gestão**. Nomes e mandatos do síndico e dos três conselheiros. A administração pode publicar um demonstrativo mensal de caixa e orientar a consulta externa aos comprovantes. O valor recebido é sugerido a partir dos relatórios e deve ser conciliado. O saldo inicial e os pagamentos efetivos são informados após conferência.
- **Conselho Fiscal**. Selecione o mês em rascunho e abra **Gestão > Enviar mês selecionado ao Conselho**. Informe o mínimo de aprovações definido pelo condomínio no cadastro do mandato e vincule as contas dos conselheiros. Eles consultam a versão enviada, aprovam ou devolvem com observação. A exigência para emissão começa na vigência registrada do Estatuto.
- **Projetos**. A administração apresenta projetos, abre a votação, registra manifestações recebidas por outro meio com referência escrita e arquiva resultados e atas. A opção **Nova enquete** registra consultas sem deliberação. As votações no aplicativo são nominais.
- **Minha área**. A alternância aparece quando a conta administrativa também está vinculada ao cadastro de um condômino. O banco retorna os dados individuais desse vínculo.
- **Meu cadastro**. Após vincular o convite, cada pessoa pode corrigir nome, CPF e telefone. Os lotes vinculados aparecem para consulta. A administração pode indicar a conta do responsável em **Cadastros > Acessos**. A foto 3×4 é obrigatória para o responsável ao completar os dados. A imagem é recortada e reduzida no aparelho, com limite de 40 KB. CPF e foto ficam no cadastro privado.
- **Convite para familiar**. O responsável indica nome e telefone e envia o convite em particular. O familiar entra com conta própria, preenche o próprio CPF e telefone e consulta os dados vinculados. O convite não habilita voto em nome do responsável.


## Homologação e instalação

1. Para testar com autenticação e perfis distintos, use um projeto de homologação com dados fictícios. Para uma base já instalada em 0.3.7, use `supabase/migracao_v0_3_8.sql` antes de abrir uma votação do Estatuto. Para uma instalação limpa de homologação, use `supabase/INSTALAR_OU_ATUALIZAR.sql`.
2. Configure uma cópia do site com a URL e a chave pública do ambiente de teste. Teste o acesso de um proprietário, um conselheiro e um administrador com vínculo próprio. Confirme a lista de titulares, a convocação, as regras de votação e os vínculos das contas antes de abrir a primeira deliberação.
3. A promoção para produção depende de autorização e da conferência no ambiente real. Na base 0.3.7, use a migração incremental e publique os arquivos da interface no endereço existente após a migração. Se for necessário reverter o front-end, mantenha a 0.3.7 disponível para o fechamento enquanto a exigência do Conselho estiver em vigor. A migração protege esse fechamento também contra chamadas da versão antiga.

Continuam pendentes a automação de juros e multas, a cobrança formal aos 90 dias e o registro de infrações. A ativação do WhatsApp, o teste de biometria e a conferência do mês de novembro dependem do ambiente ou dos documentos reais.
