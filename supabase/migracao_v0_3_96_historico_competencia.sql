-- Histórico documental: o arquivo original permanece intacto. Sem efeitos no razão.
-- A carga privada é conferida por competência e conjunto de lotes, antes da versão da interface.
alter table public.lot_archive_2025 add column if not exists period_amount integer;
comment on column public.lot_archive_2025.period_amount is 'Centavos da competência isolada para exibição histórica. Em maio exclui a diferença de abril, sem transferi-la. Não integra o caixa.';
notify pgrst, 'reload schema';
