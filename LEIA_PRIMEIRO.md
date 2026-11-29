# Pontal da Serra Web 0.3.12 — atualização integrada

Versão testada localmente e com publicação autorizada em 29/11/2026. Banco atualizado; confirmação da interface pelo GitHub Pages. Inclui os trabalhos anteriores de saldos por competência, estornos/devoluções e revisão do Estatuto.

## No aplicativo

- **Primeiro uso:** depois de entrar e vincular o convite, complete nome com sobrenome, CPF válido, telefone com DDD e foto. Contas antigas com dados incompletos também passam por esta etapa. Os lotes são exibidos para conferência e não podem ser alterados no cadastro pessoal.
- **Foto:** use Tirar selfie ou Escolher foto, de frente, sem chapéu e com rosto visível. A imagem é reduzida no aparelho até 40 KB, exibida na própria área e no Meu cadastro. Administração consulta a foto em Cadastros e Acessos, além dos dados cadastrais individuais.
- **Gestão:** use Cadastrar síndico ou Cadastrar Conselho Fiscal. Informe o ano da posse e a ata. O mandato vai de 1º de janeiro a 31 de dezembro do segundo ano; posses e términos dos dois órgãos ocorrem em anos alternados. Para o síndico, selecione conta e lote confirmados; para o Conselho, os três nomes, contas e mínimo de aprovações. Registrar mandato não concede permissão administrativa automaticamente.
- **Competência:** o mês identifica o consumo. Outubro/2026 tem pagamento em 20/11/2026. Novos meses usam vencimento padrão no dia 20 seguinte.
- **Conselho Fiscal:** o fluxo de envio, recálculo e aprovação da planilha é mantido. A ferramenta de conferência continua reservada aos conselheiros autorizados e à conta técnica expressamente habilitada.
- **Saldos:** a área individual e a fatura discriminam débitos por competência; pagamentos abatem primeiro o mais antigo. Cancelamentos e devoluções mantêm o lançamento original e exigem justificativa.

## Implantação pela manutenção

1. Guardar backup privado do banco e referência do código 0.3.11. Verificar ausência de novas faturas, pagamentos e mandatos antes de aplicar operações pontuais.
2. Aplicar, após a 0.3.10, `supabase/migracao_v0_3_12.sql`, `supabase/migracao_v0_3_12_mandatos.sql` e `supabase/migracao_v0_3_12_perfis.sql`, nesta ordem. O instalador cumulativo também está atualizado, sem dados pessoais.
3. Aplicar separadamente as operações específicas aprovadas em `operations`: retirada dos saldos anteriores e correção da competência para outubro. São idempotentes e mantêm arquivos privados. Não fazem parte da instalação automática de estrutura.
4. Publicar os arquivos da interface no endereço existente e verificar a conclusão do GitHub Pages. Atualizar o aplicativo e confirmar 0.3.12; conferir também a nova revisão do Estatuto. Nenhum voto antigo é transferido à revisão nova.
5. Conferir com conta individual e administrativa: cadastro obrigatório, envio/visualização da foto, isolamento de CPF/foto, dois lotes preservados, competência outubro e vencimento 20/11, registro de mandatos alternados e funcionamento da conferência do Conselho.

Não fechar a competência nem emitir cobranças enquanto houver pendências de conferência. Não reimportar a planilha antiga. WhatsApp automático e biometria continuam dependentes da configuração e de validação nos aparelhos. O código do lembrete foi alinhado ao dia 19; isso não ativa envio automático.
