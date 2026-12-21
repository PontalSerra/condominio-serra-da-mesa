-- Melhoria 180: o destino adicional usa a mesma rota comunitária e as mesmas permissões.
-- Mantém a lista de destinos anterior e não modifica registros existentes.
ALTER TABLE public.pontal_home_features
  DROP CONSTRAINT pontal_home_features_destination_check,
  ADD CONSTRAINT pontal_home_features_destination_check
    CHECK (destination IN ('conecta','avisos','vida','solar','consumo','relatorios','faturas','carteirinha','explicacao','pagamentos','estatuto','gestao','projetos','cobrancas','cadastros','financeiro','leituras','mensagens','ajustes','eleicoes','mapalotes'));
