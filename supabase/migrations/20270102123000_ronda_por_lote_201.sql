-- 201. Uma posição é uma pergunta em aberto. Não é medidor, ausência nem consumo.
-- O mesmo UUID acompanha os dois aparelhos até a confirmação ou o reenvio.
CREATE TABLE IF NOT EXISTS pontal_ronda.field_slots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 period_id text NOT NULL REFERENCES pontal_ronda.rounds(period_id),
 lot_id uuid NOT NULL REFERENCES public.lots(id),
 lot_number text NOT NULL,
 lot_ids uuid[] NOT NULL,
 owner_id uuid NOT NULL REFERENCES public.owners(id),
 kind text NOT NULL CHECK (kind IN ('water','energy')),
 UNIQUE(period_id,lot_id,kind)
);
CREATE INDEX IF NOT EXISTS field_slots_owner ON pontal_ronda.field_slots(owner_id);
CREATE INDEX IF NOT EXISTS field_slots_lot ON pontal_ronda.field_slots(lot_id);
ALTER TABLE pontal_ronda.field_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_ronda.field_slots FROM PUBLIC,anon,authenticated;

-- Só as três entradas validadas têm permissão de execução. O esquema de dados
-- continua fechado. Os pontos públicos da API rodam com os direitos do chamador.
CREATE SCHEMA IF NOT EXISTS pontal_campo;
REVOKE ALL ON SCHEMA pontal_campo FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA pontal_campo TO authenticated;
-- Uma unidade de coleta por responsável único. O primeiro ID serve apenas de
-- referência de vínculo. O nome e a lista completa de lotes ficam na ronda.
-- Vínculos ambíguos nunca são combinados e aparelhos físicos já cadastrados
-- não são descartados, mesmo que haja mais de um do mesmo tipo.
CREATE OR REPLACE FUNCTION pontal_campo.grupos()
RETURNS TABLE(lot_id uuid,lot_ids uuid[],lot_number text,owner_id uuid)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 WITH locais AS (
  SELECT l.id,l.number,substring(l.number FROM '^[0-9]+')::numeric AS ordem,
   CASE WHEN cardinality(v.ids)=1 THEN v.ids[1] END AS titular
  FROM public.lots l CROSS JOIN LATERAL (
   SELECT array_agg(o.id) AS ids FROM public.owners o WHERE o.active AND (o.id=l.owner_id OR
    EXISTS(SELECT FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=o.id))
  ) v
 )
 SELECT (array_agg(id ORDER BY ordem,number,id))[1],array_agg(id ORDER BY ordem,number,id),
  string_agg(number,'/' ORDER BY ordem,number,id),titular
 FROM locais GROUP BY titular,CASE WHEN titular IS NULL THEN id END;
$$;
REVOKE ALL ON FUNCTION pontal_campo.grupos() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION pontal_campo.abrir(p_period text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL OR pontal_ronda.manager() IS NOT TRUE THEN
  RAISE EXCEPTION 'Só a administração pode abrir a ronda.' USING ERRCODE='42501';
 END IF;
 PERFORM pg_advisory_xact_lock(175471,41);
 PERFORM 1 FROM public.periods WHERE id=p_period AND status='draft' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Selecione um mês em rascunho.'; END IF;
 IF pontal_ronda.manager() IS NOT TRUE THEN RAISE EXCEPTION 'Acesso encerrado.' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT FROM pontal_ronda.rounds r JOIN public.periods p ON p.id=r.period_id
   WHERE r.period_id<>p_period AND p.status='draft' AND r.applied_at IS NULL)
 THEN RAISE EXCEPTION 'Já existe uma ronda aberta. Confira o mês antes de continuar.'; END IF;
 IF EXISTS(SELECT FROM pontal_ronda.rounds WHERE period_id=p_period) THEN
  IF EXISTS(SELECT FROM pontal_ronda.rounds WHERE period_id=p_period AND applied_at IS NULL AND published_at IS NULL)
   THEN RETURN jsonb_build_object('period',p_period); END IF;
  RAISE EXCEPTION 'A ronda deste mês já foi encerrada.';
 END IF;
 IF EXISTS(SELECT FROM (VALUES ('general'),('pump'),('caretaker_water'),('caretaker_energy')) AS k(kind)
  WHERE NOT EXISTS(SELECT FROM pontal_ronda.meters m WHERE m.kind=k.kind AND
   (m.status='active' OR (k.kind<>'general' AND m.status='absent'))))
 THEN RAISE EXCEPTION 'Confira os medidores comuns em Medidores.'; END IF;
 -- Um vínculo ambíguo exige que a gestão escolha o responsável. Nunca adivinhar.
 IF EXISTS(SELECT FROM pontal_campo.grupos() g CROSS JOIN (VALUES ('water'),('energy')) k(kind)
  WHERE g.owner_id IS NULL AND NOT EXISTS(SELECT FROM pontal_ronda.meters m WHERE m.lot_id=ANY(g.lot_ids)
   AND m.kind=k.kind AND m.status IN ('active','absent')))
 THEN RAISE EXCEPTION 'Confira em Medidores os lotes sem responsável único antes de abrir a ronda.'; END IF;
 INSERT INTO pontal_ronda.rounds(period_id,opened_by) VALUES(p_period,auth.uid());
 INSERT INTO pontal_ronda.targets(period_id,meter_id,lot_id,lot_number,owner_id,kind,label,spoken_name,code)
  SELECT p_period,m.id,m.lot_id,g.lot_number,m.owner_id,m.kind,m.label,m.spoken_name,m.code
  FROM pontal_ronda.meters m LEFT JOIN pontal_campo.grupos() g ON m.lot_id=ANY(g.lot_ids) WHERE m.status='active';
 INSERT INTO pontal_ronda.field_slots(period_id,lot_id,lot_number,lot_ids,owner_id,kind)
  SELECT p_period,g.lot_id,g.lot_number,g.lot_ids,g.owner_id,k.kind
  FROM pontal_campo.grupos() g CROSS JOIN (VALUES('water'),('energy')) k(kind)
  WHERE NOT EXISTS (SELECT FROM pontal_ronda.meters m WHERE m.lot_id=ANY(g.lot_ids) AND m.kind=k.kind
   AND m.status IN ('active','absent'));
 RETURN jsonb_build_object('period',p_period);
END $$;

-- A mesma visão mínima é usada na abertura, no retorno da rede e depois de cada envio.
CREATE OR REPLACE FUNCTION pontal_campo.listar()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_feed jsonb; v_slots jsonb;
BEGIN
 IF auth.uid() IS NULL OR (pontal_ronda.manager() OR pontal_ronda.is_caretaker()) IS NOT TRUE
 THEN RAISE EXCEPTION 'Acesso à coleta por lote indisponível.' USING ERRCODE='42501'; END IF;
 v_feed:=public.pontal_ronda_collection_feed();
 SELECT coalesce(jsonb_agg(jsonb_build_object('meter_id',s.id,'lot_number',s.lot_number,
     'kind',s.kind,'pending_slot',true,'label',CASE WHEN cardinality(s.lot_ids)>1 THEN 'Lotes ' ELSE 'Lote ' END||s.lot_number||' · '||
     CASE WHEN s.kind='water' THEN 'Hidrômetro' ELSE 'Medidor de energia' END)), '[]'::jsonb)
 INTO v_slots FROM pontal_ronda.field_slots s
 WHERE s.period_id=(v_feed->>'period') AND NOT EXISTS(SELECT FROM pontal_ronda.meters m WHERE m.id=s.id);
 RETURN jsonb_set(v_feed,'{targets}',(v_feed->'targets') || v_slots);
END $$;

-- Nenhum nome, titular, lote, código ou valor financeiro é escolhido pelo coletor.
-- Para uma foto, cadastrar e reservar o envio são uma transação. A série continua
-- sendo vinculada somente após o recebimento da imagem da própria conta.
CREATE OR REPLACE FUNCTION pontal_campo.registrar(
 p_period text,p_meter uuid,p_id uuid,p_captured timestamptz,p_offset integer,p_absent boolean DEFAULT false
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 s pontal_ronda.field_slots%ROWTYPE; m pontal_ronda.meters%ROWTYPE;
 v_label text;
BEGIN
 IF auth.uid() IS NULL OR (pontal_ronda.manager() OR pontal_ronda.is_caretaker()) IS NOT TRUE
 THEN RAISE EXCEPTION 'Cadastro em campo não autorizado.' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(175471,41);
 PERFORM 1 FROM public.periods WHERE id=p_period AND status='draft' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Competência indisponível.'; END IF;
 PERFORM 1 FROM pontal_ronda.rounds WHERE period_id=p_period AND applied_at IS NULL AND published_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Ronda encerrada ou indisponível.'; END IF;
 IF (pontal_ronda.manager() OR pontal_ronda.is_caretaker()) IS NOT TRUE
 THEN RAISE EXCEPTION 'Acesso à coleta encerrado.' USING ERRCODE='42501'; END IF;
 SELECT x.* INTO STRICT s FROM pontal_ronda.field_slots x WHERE x.period_id=p_period AND x.id=p_meter;
 PERFORM 1 FROM public.lots l WHERE l.id=ANY(s.lot_ids) ORDER BY l.id FOR SHARE;
 IF NOT EXISTS(SELECT FROM pontal_campo.grupos() g WHERE g.lot_id=s.lot_id AND g.lot_ids=s.lot_ids
   AND g.lot_number=s.lot_number AND g.owner_id=s.owner_id)
 THEN RAISE EXCEPTION 'Os vínculos dos lotes mudaram. Confira com a administração.'; END IF;
 IF p_absent IS NULL OR (p_absent AND (p_id IS NOT NULL OR p_captured IS NOT NULL OR p_offset IS NOT NULL))
   OR (NOT p_absent AND (p_id IS NULL OR p_captured IS NULL OR p_offset IS NULL OR p_offset NOT BETWEEN -840 AND 840))
 THEN RAISE EXCEPTION 'Confira a foto ou a ausência.'; END IF;
 SELECT * INTO m FROM pontal_ronda.meters WHERE id=s.id;
 IF FOUND THEN
  IF m.kind<>s.kind OR m.lot_id IS DISTINCT FROM s.lot_id OR m.status='retired'
   OR (m.status='active' AND m.owner_id IS DISTINCT FROM s.owner_id) OR (m.status='absent') IS DISTINCT FROM p_absent
  THEN RAISE EXCEPTION 'O cadastro mudou. Atualize a ronda e confira o local.'; END IF;
 ELSE
  IF EXISTS(SELECT FROM pontal_ronda.meters WHERE lot_id=ANY(s.lot_ids) AND kind=s.kind AND status IN ('active','absent'))
  THEN RAISE EXCEPTION 'Outro cadastro foi feito para este local. Confira com a administração.'; END IF;
  v_label:=CASE WHEN cardinality(s.lot_ids)>1 THEN 'Lotes ' ELSE 'Lote ' END||s.lot_number||' · '||CASE WHEN s.kind='water' THEN 'Hidrômetro' ELSE 'Medidor de energia' END;
  INSERT INTO pontal_ronda.meters(id,lot_id,owner_id,kind,label,status,code,created_by)
   VALUES(s.id,s.lot_id,CASE WHEN NOT p_absent THEN s.owner_id END,s.kind,v_label,CASE WHEN p_absent THEN 'absent' ELSE 'active' END,
    CASE WHEN NOT p_absent THEN 'PONTAL-'||upper(s.id::text) END,auth.uid()) RETURNING * INTO m;
  IF NOT p_absent THEN
   INSERT INTO pontal_ronda.targets(period_id,meter_id,lot_id,lot_number,owner_id,kind,label,spoken_name,code)
    VALUES(p_period,m.id,s.lot_id,s.lot_number,m.owner_id,m.kind,m.label,m.spoken_name,m.code);
  END IF;
 END IF;
 IF p_absent THEN RETURN jsonb_build_object('absent',true); END IF;
 RETURN public.pontal_ronda_receive(p_id,p_period,p_meter,p_captured,p_offset,false);
EXCEPTION WHEN no_data_found THEN RAISE EXCEPTION 'Local fora da ronda. Confira a lista atualizada.';
END $$;

-- Impede que uma tela antiga crie avulso um aparelho cujo cadastro está reservado na coleta.
CREATE OR REPLACE FUNCTION pontal_ronda.check_field_meter()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT FROM pontal_ronda.field_slots s JOIN pontal_ronda.rounds r USING(period_id)
  WHERE r.applied_at IS NULL AND s.kind=NEW.kind AND NEW.lot_id=ANY(s.lot_ids) AND s.id<>NEW.id)
 THEN RAISE EXCEPTION 'Este ponto já está na ronda. Use Fazer leituras para confirmar o cadastro.'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION pontal_ronda.check_field_meter() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS check_field_meter ON pontal_ronda.meters;
CREATE TRIGGER check_field_meter BEFORE INSERT ON pontal_ronda.meters
 FOR EACH ROW WHEN (NEW.lot_id IS NOT NULL AND NEW.status IN ('active','absent'))
 EXECUTE FUNCTION pontal_ronda.check_field_meter();

-- Nenhum cliente, mesmo antigo, pode aplicar um subconjunto sem resolver as posições.
CREATE OR REPLACE FUNCTION pontal_ronda.check_field_slots()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT FROM pontal_ronda.field_slots s WHERE s.period_id=NEW.period_id AND
  (NOT EXISTS(SELECT FROM pontal_campo.grupos() g WHERE g.lot_ids=s.lot_ids AND g.lot_number=s.lot_number AND g.owner_id=s.owner_id)
   OR NOT EXISTS(SELECT FROM pontal_ronda.meters m WHERE m.id=s.id AND m.lot_id=s.lot_id AND m.kind=s.kind AND
    (m.status='absent' OR (m.status='active' AND EXISTS(SELECT FROM pontal_ronda.targets t
     WHERE t.period_id=s.period_id AND t.meter_id=s.id AND t.kind=s.kind AND t.lot_id=s.lot_id AND t.owner_id=m.owner_id AND t.owner_id=s.owner_id))))))
 THEN RAISE EXCEPTION 'Ainda há posições a conferir na ronda por lote.'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION pontal_ronda.check_field_slots() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS check_field_slots ON pontal_ronda.rounds;
CREATE TRIGGER check_field_slots BEFORE UPDATE OF applied_at ON pontal_ronda.rounds
 FOR EACH ROW WHEN (OLD.applied_at IS NULL AND NEW.applied_at IS NOT NULL) EXECUTE FUNCTION pontal_ronda.check_field_slots();

REVOKE ALL ON FUNCTION pontal_campo.abrir(text),pontal_campo.listar(),
 pontal_campo.registrar(text,uuid,uuid,timestamptz,integer,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION pontal_campo.abrir(text),pontal_campo.listar(),
 pontal_campo.registrar(text,uuid,uuid,timestamptz,integer,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_ronda_field_open(p_period text)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT pontal_campo.abrir(p_period);
$$;
CREATE OR REPLACE FUNCTION public.pontal_ronda_field_feed()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT pontal_campo.listar();
$$;
CREATE OR REPLACE FUNCTION public.pontal_ronda_field_record(
 p_period text,p_meter uuid,p_id uuid,p_captured timestamptz,p_offset integer,p_absent boolean DEFAULT false
) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT pontal_campo.registrar(p_period,p_meter,p_id,p_captured,p_offset,p_absent);
$$;
REVOKE ALL ON FUNCTION public.pontal_ronda_field_open(text),public.pontal_ronda_field_feed(),
 public.pontal_ronda_field_record(text,uuid,uuid,timestamptz,integer,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_ronda_field_open(text),public.pontal_ronda_field_feed(),
 public.pontal_ronda_field_record(text,uuid,uuid,timestamptz,integer,boolean) TO authenticated;
NOTIFY pgrst,'reload schema';
