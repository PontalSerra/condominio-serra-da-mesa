# Lembrete de vencimento

A rotina independente de lembretes usa o saldo do Pontal e os modelos Utility v3. O lote geral permanece pausado. O horário é 12h de Brasília no dia útil anterior, com fins de semana e feriados nacionais. Inclua datas locais em pontal_wa.noon_holiday. As datas móveis estão carregadas até 2045.

A função recebe desafio de uso único gerado pelo banco e confere a permissão antes de reservar cada envio. Publicação com verify_jwt=false e validação interna. O limite é de 31 reservas por mês, estimadas a R$ 0,035 cada. Acompanhar a tarifa efetiva da Meta. A tabela de autorizações verbais é uma fotografia do cadastro no momento da implantação. Não replicar permissões por ocasião de uma reinstalação.

Para simular, execute `select pontal_wa.noon_start(true)` e consulte report em pontal_wa.noon_runs. Para suspender, execute `update pontal_wa.noon_control set enabled=false`. O painel antigo controla o lote geral. A retomada exige conferir as últimas reservas em pontal_wa.dispatch. A função não retenta uma reserva ambígua.

O vencimento apresentado considera a prorrogação para dia útil. As faturas históricas permanecem como emitidas.
