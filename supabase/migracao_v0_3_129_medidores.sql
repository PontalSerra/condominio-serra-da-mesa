-- 0.3.129 · Série do medidor individual confirmada na coleta.
-- A origem continua sendo meters.serial_number. Uma série válida já repetida
-- impede criar o índice. Conferir o cadastro sem escolher um lote arbitrário.
BEGIN;
CREATE OR REPLACE FUNCTION pontal_ronda.serial_key(p_input text)
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT upper(regexp_replace(p_input COLLATE "C",'^[[:space:]]+|[[:space:]]+$','','g'))
$$;
REVOKE ALL ON FUNCTION pontal_ronda.serial_key(text) FROM PUBLIC,anon,authenticated;

CREATE UNIQUE INDEX IF NOT EXISTS ronda_unique_meter_serial_129
 ON pontal_ronda.meters (pontal_ronda.serial_key(serial_number) COLLATE "C")
 WHERE pontal_ronda.serial_key(serial_number) COLLATE "C" ~ '^[A-Z0-9][A-Z0-9._/-]{4,39}$'
 AND pontal_ronda.serial_key(serial_number) ~ '[0-9]';

-- Só os dois identificadores da rota. Série vazia indica cadastro disponível.
-- Um texto legado inválido ou uma série ambígua não serve para reconhecimento.
CREATE OR REPLACE FUNCTION public.pontal_ronda_meter_ids(p_period text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL OR (pontal_ronda.collector() OR pontal_ronda.manager()) IS NOT TRUE THEN
  RAISE EXCEPTION 'Acesso à ronda indisponível.' USING ERRCODE='42501';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pontal_ronda.rounds r JOIN public.periods p ON p.id=r.period_id
  WHERE r.period_id=p_period AND p.status='draft' AND r.applied_at IS NULL AND r.published_at IS NULL)
 THEN RAISE EXCEPTION 'Ronda encerrada ou indisponível.'; END IF;

 RETURN (WITH eligible AS (
  SELECT t.meter_id,pontal_ronda.serial_key(m.serial_number) AS serial
  FROM pontal_ronda.targets t JOIN pontal_ronda.meters m ON m.id=t.meter_id
  WHERE t.period_id=p_period AND t.absence_reason IS NULL AND m.status='active'
   AND t.kind IN ('water','energy') AND m.kind=t.kind AND m.lot_id=t.lot_id
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('meter_id',e.meter_id,'serial_number',e.serial)
   ORDER BY e.meter_id),'[]'::jsonb)
 FROM eligible e WHERE e.serial='' OR (
  e.serial COLLATE "C" ~ '^[A-Z0-9][A-Z0-9._/-]{4,39}$' AND e.serial ~ '[0-9]'
  AND NOT EXISTS(SELECT 1 FROM pontal_ronda.meters m WHERE m.id<>e.meter_id
    AND m.status='active' AND pontal_ronda.serial_key(m.code)=e.serial)
  AND NOT EXISTS(SELECT 1 FROM pontal_ronda.targets t WHERE t.period_id=p_period
    AND t.meter_id<>e.meter_id AND pontal_ronda.serial_key(t.code)=e.serial)
 ));
END $$;

CREATE OR REPLACE FUNCTION public.pontal_ronda_learn_meter(p_period text,p_meter uuid,p_photo uuid,p_serial text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_user uuid:=auth.uid();
 v_serial text:=pontal_ronda.serial_key(p_serial);
 v_existing text;
BEGIN
 IF v_user IS NULL OR (pontal_ronda.collector() OR pontal_ronda.manager()) IS NOT TRUE THEN
  RAISE EXCEPTION 'Acesso à ronda indisponível.' USING ERRCODE='42501';
 END IF;
 IF v_serial IS NULL OR v_serial COLLATE "C" !~ '^[A-Z0-9][A-Z0-9._/-]{4,39}$' OR v_serial !~ '[0-9]' THEN
  RAISE EXCEPTION 'Confira o número de série do medidor.' USING ERRCODE='22023';
 END IF;

 -- Mesma trava de pontal_ronda_manage para cadastro, delegação e abertura.
 -- A transferência bloqueia primeiro a competência e depois a ronda.
 PERFORM pg_advisory_xact_lock(175471,41);
 PERFORM 1 FROM public.periods p WHERE p.id=p_period AND p.status='draft' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Ronda encerrada ou indisponível.'; END IF;
 PERFORM 1 FROM pontal_ronda.rounds r WHERE r.period_id=p_period
  AND r.applied_at IS NULL AND r.published_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Ronda encerrada ou indisponível.'; END IF;
 IF (pontal_ronda.collector() OR pontal_ronda.manager()) IS NOT TRUE THEN
  RAISE EXCEPTION 'Acesso à ronda indisponível.' USING ERRCODE='42501';
 END IF;

 SELECT pontal_ronda.serial_key(m.serial_number) INTO v_existing
 FROM pontal_ronda.targets t
 JOIN pontal_ronda.meters m ON m.id=t.meter_id
 JOIN pontal_ronda.photos f ON f.period_id=t.period_id AND f.meter_id=t.meter_id
 WHERE t.period_id=p_period AND t.meter_id=p_meter AND t.absence_reason IS NULL
  AND t.kind IN ('water','energy') AND m.kind=t.kind AND m.lot_id=t.lot_id AND m.status='active'
  AND f.id=p_photo AND f.captured_by=v_user AND f.received_at IS NOT NULL
  AND f.retired_at IS NULL AND f.deleted_at IS NULL
 FOR UPDATE OF m FOR SHARE OF t,f;
 IF NOT FOUND THEN
  RAISE EXCEPTION 'Confira o medidor e a foto recebida desta conta na ronda.' USING ERRCODE='42501';
 END IF;
 IF v_existing<>'' AND v_existing<>v_serial THEN
  RAISE EXCEPTION 'O medidor já tem outra série cadastrada. Avise a administração.';
 END IF;
 IF EXISTS(SELECT 1 FROM pontal_ronda.meters m WHERE m.id<>p_meter AND
   (pontal_ronda.serial_key(m.serial_number)=v_serial OR (m.status='active' AND pontal_ronda.serial_key(m.code)=v_serial)))
 OR EXISTS(SELECT 1 FROM pontal_ronda.targets t WHERE t.period_id=p_period
   AND t.meter_id<>p_meter AND pontal_ronda.serial_key(t.code)=v_serial)
 THEN RAISE EXCEPTION 'Identificação já usada por outro medidor. Confira a série.' USING ERRCODE='23505'; END IF;

 IF v_existing='' THEN
  UPDATE pontal_ronda.meters SET serial_number=v_serial
   WHERE id=p_meter AND pontal_ronda.serial_key(serial_number)='';
  IF NOT FOUND THEN RAISE EXCEPTION 'Cadastro alterado. Atualize a ronda.'; END IF;
 END IF;
 RETURN jsonb_build_object('meter_id',p_meter,'serial_number',v_serial);
END $$;

REVOKE ALL ON FUNCTION public.pontal_ronda_meter_ids(text),
 public.pontal_ronda_learn_meter(text,uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_ronda_meter_ids(text),
 public.pontal_ronda_learn_meter(text,uuid,uuid,text) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
