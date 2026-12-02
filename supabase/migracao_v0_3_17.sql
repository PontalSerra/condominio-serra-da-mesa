BEGIN;
CREATE SCHEMA IF NOT EXISTS pontal_ronda;
REVOKE ALL ON SCHEMA pontal_ronda FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS pontal_ronda.delegations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 label text NOT NULL, starts_at timestamptz NOT NULL DEFAULT now(), ends_at timestamptz,
 granted_by uuid NOT NULL, revoked_at timestamptz, revoked_by uuid,
 CHECK (ends_at IS NULL OR ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS ronda_delegated_user ON pontal_ronda.delegations(user_id) WHERE revoked_at IS NULL;
CREATE TABLE IF NOT EXISTS pontal_ronda.meters (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), lot_id uuid REFERENCES public.lots(id),
 owner_id uuid REFERENCES public.owners(id), kind text NOT NULL CHECK(kind IN
 ('water','energy','general','pump','caretaker_water','caretaker_energy','common')),
 label text NOT NULL, spoken_name text NOT NULL DEFAULT '', serial_number text NOT NULL DEFAULT '',
 code text, status text NOT NULL CHECK(status IN ('active','absent','retired')),
 CHECK ((kind IN ('water','energy')) = (lot_id IS NOT NULL)),
 CHECK ((status <> 'active') OR (code IS NOT NULL AND (lot_id IS NULL OR owner_id IS NOT NULL))),
 created_at timestamptz NOT NULL DEFAULT now(), created_by uuid NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ronda_unique_code ON pontal_ronda.meters(code) WHERE status='active';
CREATE UNIQUE INDEX IF NOT EXISTS ronda_unique_common ON pontal_ronda.meters(kind)
 WHERE status='active' AND kind IN ('general','pump','caretaker_water','caretaker_energy');
CREATE TABLE IF NOT EXISTS pontal_ronda.rounds (
 period_id text PRIMARY KEY REFERENCES public.periods(id), opened_at timestamptz NOT NULL DEFAULT now(),
 opened_by uuid NOT NULL, applied_at timestamptz, applied_by uuid, published_at timestamptz, published_by uuid
);
CREATE TABLE IF NOT EXISTS pontal_ronda.targets (
 period_id text REFERENCES pontal_ronda.rounds(period_id), meter_id uuid REFERENCES pontal_ronda.meters(id),
 lot_id uuid REFERENCES public.lots(id), lot_number text, owner_id uuid REFERENCES public.owners(id), kind text NOT NULL,
 label text NOT NULL, spoken_name text NOT NULL, code text NOT NULL, absence_reason text, skipped_at timestamptz, skipped_by uuid,
 PRIMARY KEY(period_id,meter_id), UNIQUE(period_id,code)
);
CREATE TABLE IF NOT EXISTS pontal_ronda.photos (
 id uuid PRIMARY KEY, period_id text NOT NULL, meter_id uuid NOT NULL,
 FOREIGN KEY(period_id,meter_id) REFERENCES pontal_ronda.targets(period_id,meter_id),
 path text UNIQUE NOT NULL, captured_by uuid NOT NULL, captured_at timestamptz NOT NULL,
 captured_offset integer NOT NULL CHECK(captured_offset BETWEEN -840 AND 840), reserved_at timestamptz NOT NULL DEFAULT now(),
 received_at timestamptz, previous_value numeric, approved_value numeric, reviewed_by uuid, reviewed_at timestamptz,
 retired_at timestamptz, retired_by uuid, review_note text, deleted_at timestamptz,
 CHECK (approved_value IS NULL OR (approved_value >= previous_value AND previous_value >= 0))
);
CREATE UNIQUE INDEX IF NOT EXISTS ronda_current_photo ON pontal_ronda.photos(period_id,meter_id) WHERE retired_at IS NULL;
ALTER TABLE pontal_ronda.delegations ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_ronda.meters ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_ronda.rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_ronda.targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_ronda.photos ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION pontal_ronda.manager() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND (
  public.is_admin() OR EXISTS(SELECT 1 FROM public.pontal_technical_admins a WHERE a.user_id=auth.uid()) OR EXISTS(
   SELECT 1 FROM public.pontal_management_terms t WHERE t.kind IN ('syndic','legacy') AND t.syndic_account_id=auth.uid()
    AND (now() AT TIME ZONE 'America/Sao_Paulo')::date >= t.starts_on AND (now() AT TIME ZONE 'America/Sao_Paulo')::date < t.ends_on));
$$;
CREATE OR REPLACE FUNCTION pontal_ronda.collector() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM pontal_ronda.delegations d WHERE d.user_id=auth.uid()
  AND d.revoked_at IS NULL AND d.starts_at<=now() AND (d.ends_at IS NULL OR now()<d.ends_at));
$$;
CREATE OR REPLACE FUNCTION pontal_ronda.can_see_lot(p_lot uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM public.lots l WHERE l.id=p_lot AND (
  public.can_view_owner(l.owner_id) OR EXISTS(SELECT 1 FROM public.lot_access a WHERE a.lot_id=l.id AND public.can_view_owner(a.owner_id))
  OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND public.can_view_owner(f.owner_id))));
$$;
CREATE OR REPLACE FUNCTION public.pontal_ronda_access() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('manager',pontal_ronda.manager(),'collector',pontal_ronda.collector(),
  'expires_at',CASE WHEN EXISTS(SELECT 1 FROM pontal_ronda.delegations d WHERE d.user_id=auth.uid()
    AND d.revoked_at IS NULL AND d.starts_at<=now() AND d.ends_at IS NULL) THEN NULL
    ELSE (SELECT max(d.ends_at) FROM pontal_ronda.delegations d WHERE d.user_id=auth.uid() AND d.revoked_at IS NULL AND d.starts_at<=now()) END);
$$;
CREATE OR REPLACE FUNCTION public.pontal_ronda_manage(p_operation text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_id uuid; v_lot uuid; v_owner uuid; v_email text; v_kind text; v_status text; v_code text; v_label text;
 v_period text:=p_data->>'period'; v_end timestamptz; v_prev numeric; v_curr numeric; v_note text;
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'A gestão da ronda é reservada ao síndico e ao técnico.'; END IF;
 IF p_operation IN ('delegate','revoke','meter','open') THEN PERFORM pg_advisory_xact_lock(175471,41); END IF;
 IF p_operation='delegate' THEN
  v_email:=lower(trim(p_data->>'email')); v_label:=trim(p_data->>'label'); v_end:=nullif(p_data->>'ends_at','')::timestamptz;
  IF coalesce(length(v_email),0) NOT BETWEEN 3 AND 320 OR coalesce(length(v_label),0) NOT BETWEEN 1 AND 100 OR (v_end IS NOT NULL AND v_end<=now()) THEN RAISE EXCEPTION 'Informe o nome e uma data de término futura.'; END IF;
  SELECT u.id INTO v_id FROM auth.users u WHERE lower(u.email)=v_email AND u.email_confirmed_at IS NOT NULL;
  IF v_id IS NULL THEN RAISE EXCEPTION 'Essa pessoa precisa entrar com uma conta própria e confirmar o e-mail.'; END IF;
  UPDATE pontal_ronda.delegations SET revoked_at=now(),revoked_by=auth.uid() WHERE user_id=v_id AND revoked_at IS NULL;
  INSERT INTO pontal_ronda.delegations(user_id,label,ends_at,granted_by) VALUES(v_id,v_label,v_end,auth.uid());
 ELSIF p_operation='revoke' THEN
  UPDATE pontal_ronda.delegations SET revoked_at=now(),revoked_by=auth.uid()
   WHERE id=(p_data->>'id')::uuid AND revoked_at IS NULL;
 ELSIF p_operation='meter' THEN
  v_id:=coalesce(nullif(p_data->>'id','')::uuid,gen_random_uuid()); v_lot:=nullif(p_data->>'lot_id','')::uuid;
  v_owner:=nullif(p_data->>'owner_id','')::uuid; v_kind:=p_data->>'kind'; v_status:=p_data->>'status';
  v_code:=nullif(trim(p_data->>'code'),''); v_label:=trim(p_data->>'label');
  IF v_kind IS NULL OR v_status IS NULL OR coalesce(length(v_label),0) NOT BETWEEN 1 AND 100 OR
     length(coalesce(v_code,''))>160 OR length(coalesce(p_data->>'spoken_name',''))>100 OR length(coalesce(p_data->>'serial_number',''))>100
  THEN RAISE EXCEPTION 'Confira o nome, o código e o tipo do medidor.'; END IF;
  IF v_lot IS NOT NULL AND v_status='active' AND NOT EXISTS(SELECT 1 FROM public.lots l JOIN public.owners o ON o.id=v_owner AND o.active
    WHERE l.id=v_lot AND (l.owner_id=v_owner OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=v_owner)))
  THEN RAISE EXCEPTION 'Escolha um responsável financeiro deste lote.'; END IF;
  IF EXISTS(SELECT 1 FROM pontal_ronda.meters m WHERE m.id=v_id AND (m.lot_id IS DISTINCT FROM v_lot OR m.kind<>v_kind
     OR (m.serial_number<>coalesce(trim(p_data->>'serial_number'),'') AND m.serial_number<>'' AND EXISTS(SELECT 1 FROM pontal_ronda.targets t WHERE t.meter_id=m.id))))
  THEN RAISE EXCEPTION 'Para trocar o medidor físico, aposente este cadastro e crie outro.'; END IF;
  INSERT INTO pontal_ronda.meters(id,lot_id,owner_id,kind,label,spoken_name,serial_number,code,status,created_by)
   VALUES(v_id,v_lot,CASE WHEN v_lot IS NOT NULL AND v_status='active' THEN v_owner END,v_kind,v_label,
    coalesce(trim(p_data->>'spoken_name'),''),coalesce(trim(p_data->>'serial_number'),''),v_code,v_status,auth.uid())
   ON CONFLICT(id) DO UPDATE SET owner_id=excluded.owner_id,label=excluded.label,spoken_name=excluded.spoken_name,
    serial_number=excluded.serial_number,code=excluded.code,status=excluded.status;
 ELSIF p_operation='open' THEN
  IF NOT EXISTS(SELECT 1 FROM public.periods p WHERE p.id=v_period AND p.status='draft' FOR UPDATE) THEN RAISE EXCEPTION 'Selecione uma competência em rascunho.'; END IF;
  IF EXISTS(SELECT 1 FROM pontal_ronda.rounds r WHERE r.period_id=v_period) THEN RETURN jsonb_build_object('ok',true); END IF;
  IF EXISTS(SELECT 1 FROM public.lots l CROSS JOIN (VALUES('water'),('energy')) k(kind)
    WHERE NOT EXISTS(SELECT 1 FROM pontal_ronda.meters m WHERE m.lot_id=l.id AND m.kind=k.kind AND m.status IN ('active','absent')))
  THEN RAISE EXCEPTION 'Cadastre água e energia de todos os lotes ou marque os lotes sem medidor.'; END IF;
  IF EXISTS(SELECT 1 FROM (VALUES('general'),('pump'),('caretaker_water'),('caretaker_energy')) k(kind)
    WHERE NOT EXISTS(SELECT 1 FROM pontal_ronda.meters m WHERE m.kind=k.kind AND m.status IN ('active','absent')))
    OR NOT EXISTS(SELECT 1 FROM pontal_ronda.meters m WHERE m.kind='general' AND m.status='active')
  THEN RAISE EXCEPTION 'Cadastre o relógio geral e defina os medidores da bomba e da casa do caseiro.'; END IF;
  INSERT INTO pontal_ronda.rounds(period_id,opened_by) VALUES(v_period,auth.uid());
  INSERT INTO pontal_ronda.targets(period_id,meter_id,lot_id,lot_number,owner_id,kind,label,spoken_name,code)
   SELECT v_period,m.id,m.lot_id,l.number,m.owner_id,m.kind,m.label,m.spoken_name,m.code
   FROM pontal_ronda.meters m LEFT JOIN public.lots l ON l.id=m.lot_id WHERE m.status='active';
 ELSIF p_operation IN ('review','redo','exempt','restore') THEN
  PERFORM 1 FROM pontal_ronda.rounds r WHERE r.period_id=v_period AND r.applied_at IS NULL AND r.published_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ronda indisponível para alteração.'; END IF;
  v_id:=(p_data->>'id')::uuid; v_note:=nullif(trim(p_data->>'note'),'');
  IF length(v_note)>500 THEN RAISE EXCEPTION 'A observação deve ter até 500 caracteres.'; END IF;
  IF p_operation='review' THEN
   v_prev:=(p_data->>'previous')::numeric; v_curr:=(p_data->>'current')::numeric;
   IF v_prev IS NULL OR v_curr IS NULL OR NOT(v_prev BETWEEN 0 AND 999999999999 AND v_curr BETWEEN v_prev AND 999999999999)
     OR scale(v_prev)>3 OR scale(v_curr)>3 THEN RAISE EXCEPTION 'Informe leituras válidas. A atual deve ser igual ou maior que a anterior.'; END IF;
   UPDATE pontal_ronda.photos SET previous_value=v_prev,approved_value=v_curr,reviewed_at=now(),reviewed_by=auth.uid(),review_note=v_note
    WHERE id=v_id AND period_id=v_period AND retired_at IS NULL AND received_at IS NOT NULL;
  ELSIF p_operation='redo' THEN
   IF v_note IS NULL THEN RAISE EXCEPTION 'Informe o motivo de pedir uma nova foto.'; END IF;
   UPDATE pontal_ronda.photos SET retired_at=now(),retired_by=auth.uid(),review_note=v_note WHERE id=v_id AND period_id=v_period AND retired_at IS NULL;
  ELSE
   IF p_operation='exempt' AND v_note IS NULL THEN RAISE EXCEPTION 'Informe por que este medidor ficará fora da ronda.'; END IF;
   UPDATE pontal_ronda.targets SET absence_reason=CASE WHEN p_operation='exempt' THEN v_note END,
    skipped_at=now(),skipped_by=auth.uid()
    WHERE period_id=v_period AND meter_id=v_id AND NOT EXISTS(SELECT 1 FROM pontal_ronda.photos f
     WHERE f.period_id=v_period AND f.meter_id=v_id AND f.retired_at IS NULL);
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Registro indisponível. Atualize a ronda.'; END IF;
 ELSE RAISE EXCEPTION 'Operação da ronda inválida.';
 END IF;
 RETURN jsonb_build_object('ok',true);
END $$;

CREATE OR REPLACE FUNCTION public.pontal_ronda_feed(p_period text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_manager boolean:=pontal_ronda.manager(); v_collector boolean:=pontal_ronda.collector();
 v_period text:=p_period;
BEGIN
 IF NOT(v_manager OR v_collector) THEN RAISE EXCEPTION 'Acesso à ronda indisponível.'; END IF;
 IF v_period IS NULL THEN SELECT r.period_id INTO v_period FROM pontal_ronda.rounds r
  WHERE v_manager OR r.applied_at IS NULL ORDER BY r.period_id DESC LIMIT 1; END IF;
 RETURN jsonb_build_object(
  'period',v_period,'round',(SELECT to_jsonb(r) FROM pontal_ronda.rounds r WHERE r.period_id=v_period AND (v_manager OR r.applied_at IS NULL)),
  'targets',coalesce((SELECT jsonb_agg(
    CASE WHEN v_manager THEN to_jsonb(t) ELSE jsonb_build_object('meter_id',t.meter_id,'lot_number',t.lot_number,
     'kind',t.kind,'label',t.label,'spoken_name',t.spoken_name,'code',t.code,'absence_reason',t.absence_reason) END
    ||jsonb_build_object('photo',CASE WHEN f.id IS NULL THEN NULL WHEN v_manager THEN to_jsonb(f)||jsonb_build_object('reviewer',
       (SELECT coalesce(nullif(u.raw_user_meta_data->>'full_name',''),u.email,u.id::text) FROM auth.users u WHERE u.id=f.reviewed_by))
       ELSE jsonb_build_object('received_at',f.received_at) END,
      'previous',CASE WHEN v_manager THEN (SELECT old.approved_value FROM pontal_ronda.photos old
       WHERE old.meter_id=t.meter_id AND old.period_id<v_period AND old.approved_value IS NOT NULL AND old.retired_at IS NULL ORDER BY old.period_id DESC LIMIT 1) END)
   ORDER BY t.lot_number,t.label)
   FROM pontal_ronda.targets t JOIN pontal_ronda.rounds r USING(period_id)
   LEFT JOIN pontal_ronda.photos f ON f.period_id=t.period_id AND f.meter_id=t.meter_id AND f.retired_at IS NULL
   WHERE t.period_id=v_period AND (v_manager OR r.applied_at IS NULL)),'[]'::jsonb),
  'meters',CASE WHEN v_manager THEN coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.label) FROM pontal_ronda.meters m),'[]'::jsonb) END,
  'lots',CASE WHEN v_manager THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',l.id,'number',l.number,'owners',
    (SELECT jsonb_agg(jsonb_build_object('id',o.id,'name',o.name) ORDER BY o.name) FROM public.owners o
     WHERE o.active AND (o.id=l.owner_id OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=o.id))))
    ORDER BY l.number) FROM public.lots l),'[]'::jsonb) END,
  'delegations',CASE WHEN v_manager THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',d.id,'label',d.label,
    'ends_at',d.ends_at,'revoked_at',d.revoked_at) ORDER BY d.starts_at DESC) FROM pontal_ronda.delegations d),'[]'::jsonb) END);
END $$;

-- A reserva dá à imagem um endereço único e mantém a tentativa rastreável se a conexão cair.
CREATE OR REPLACE FUNCTION public.pontal_ronda_receive(p_id uuid,p_period text,p_meter uuid,p_captured timestamptz,p_offset integer,p_confirm boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE f pontal_ronda.photos%ROWTYPE; v_path text:=p_period||'/'||p_id||'.jpg';
BEGIN
 IF NOT(pontal_ronda.manager() OR pontal_ronda.collector()) THEN RAISE EXCEPTION 'A autorização para coletar leituras expirou ou foi retirada.'; END IF;
 PERFORM 1 FROM pontal_ronda.rounds r JOIN public.periods p ON p.id=r.period_id
  WHERE r.period_id=p_period AND r.applied_at IS NULL AND p.status='draft' FOR UPDATE OF r;
 IF NOT FOUND THEN RAISE EXCEPTION 'Esta ronda já foi encerrada ou está indisponível.'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pontal_ronda.targets t WHERE t.period_id=p_period AND t.meter_id=p_meter AND t.absence_reason IS NULL)
 THEN RAISE EXCEPTION 'Medidor fora desta ronda.'; END IF;
 SELECT * INTO f FROM pontal_ronda.photos WHERE period_id=p_period AND meter_id=p_meter AND retired_at IS NULL;
 IF FOUND THEN
  IF f.id<>p_id OR f.captured_by<>auth.uid() THEN
   IF f.received_at IS NOT NULL THEN RETURN jsonb_build_object('received',true,'other',true); END IF;
   RAISE EXCEPTION 'Há um envio pendente para este medidor. A administração pode solicitar nova foto.';
  END IF;
 ELSIF p_confirm THEN RAISE EXCEPTION 'Prepare o envio antes de confirmá-lo.';
 ELSE
  IF p_captured IS NULL OR p_captured>now()+interval '15 minutes' OR p_captured<now()-interval '180 days' THEN
   RAISE EXCEPTION 'Confira o dia e o horário do aparelho.'; END IF;
  INSERT INTO pontal_ronda.photos(id,period_id,meter_id,path,captured_by,captured_at,captured_offset)
   VALUES(p_id,p_period,p_meter,v_path,auth.uid(),p_captured,p_offset) RETURNING * INTO f;
 END IF;
 IF p_confirm AND f.received_at IS NULL THEN
  IF NOT EXISTS(SELECT 1 FROM storage.objects s WHERE s.bucket_id='ronda-medidores' AND s.name=f.path)
  THEN RAISE EXCEPTION 'A foto ainda não foi recebida.'; END IF;
  UPDATE pontal_ronda.photos SET received_at=now() WHERE id=f.id RETURNING * INTO f;
 END IF;
 RETURN jsonb_build_object('received',f.received_at IS NOT NULL,'path',f.path);
END $$;

CREATE OR REPLACE FUNCTION public.pontal_ronda_photo_access(p_path text,p_upload boolean) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS(
  SELECT 1 FROM pontal_ronda.photos f JOIN pontal_ronda.rounds r USING(period_id)
   JOIN pontal_ronda.targets t ON t.period_id=f.period_id AND t.meter_id=f.meter_id
   WHERE f.path=p_path AND f.retired_at IS NULL AND f.deleted_at IS NULL AND (
    (p_upload AND f.received_at IS NULL AND r.applied_at IS NULL AND t.absence_reason IS NULL AND f.captured_by=auth.uid()
      AND (pontal_ronda.manager() OR pontal_ronda.collector()) AND f.reserved_at>now()-interval '48 hours'
      AND EXISTS(SELECT 1 FROM public.periods p WHERE p.id=r.period_id AND p.status='draft'))
    OR (NOT p_upload AND f.received_at IS NOT NULL AND (r.published_at IS NULL OR now()<r.published_at+interval '720 hours')
      AND (pontal_ronda.manager() OR (f.reviewed_at IS NOT NULL AND r.published_at IS NOT NULL AND pontal_ronda.can_see_lot(t.lot_id))))));
$$;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES('ronda-medidores','ronda-medidores',false,450000,ARRAY['image/jpeg'])
 ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=450000,allowed_mime_types=ARRAY['image/jpeg'];
DROP POLICY IF EXISTS pontal_ronda_photo_upload ON storage.objects;
CREATE POLICY pontal_ronda_photo_upload ON storage.objects FOR INSERT TO authenticated
 WITH CHECK(bucket_id='ronda-medidores' AND public.pontal_ronda_photo_access(name,true));
DROP POLICY IF EXISTS pontal_ronda_photo_read ON storage.objects;
CREATE POLICY pontal_ronda_photo_read ON storage.objects FOR SELECT TO authenticated
 USING(bucket_id='ronda-medidores' AND public.pontal_ronda_photo_access(name,false));

CREATE OR REPLACE FUNCTION public.pontal_ronda_my_photos() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('period',f.period_id,'meter',t.label,'lot_number',t.lot_number,
  'kind',t.kind,'captured_at',f.captured_at,'captured_offset',f.captured_offset,'path',f.path,
  'previous',f.previous_value,'current',f.approved_value,'expires_at',r.published_at+interval '720 hours')
  ORDER BY f.period_id DESC,t.lot_number,t.kind),'[]'::jsonb)
 FROM pontal_ronda.photos f JOIN pontal_ronda.rounds r USING(period_id)
 JOIN pontal_ronda.targets t ON t.period_id=f.period_id AND t.meter_id=f.meter_id
 WHERE f.retired_at IS NULL AND f.deleted_at IS NULL AND f.reviewed_at IS NOT NULL
  AND r.published_at IS NOT NULL AND now()<r.published_at+interval '720 hours' AND pontal_ronda.can_see_lot(t.lot_id);
$$;

CREATE OR REPLACE FUNCTION public.pontal_ronda_transfer(p_period text,p_operation text DEFAULT 'preview',p_expected jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_round pontal_ronda.rounds%ROWTYPE; v_period public.periods%ROWTYPE;
 v_rows jsonb; v_common jsonb; v_payload jsonb; v_row record;
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo à ronda necessário.'; END IF;
 IF p_operation NOT IN ('preview','apply','publish') THEN RAISE EXCEPTION 'Operação inválida.'; END IF;
 SELECT * INTO v_period FROM public.periods WHERE id=p_period FOR UPDATE;
 SELECT * INTO v_round FROM pontal_ronda.rounds WHERE period_id=p_period FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Abra a ronda primeiro.'; END IF;
 IF p_operation='publish' THEN
  IF v_round.applied_at IS NULL THEN RAISE EXCEPTION 'Aplique primeiro as leituras conferidas.'; END IF;
  UPDATE pontal_ronda.rounds SET published_at=now(),published_by=auth.uid() WHERE period_id=p_period AND published_at IS NULL;
  RETURN jsonb_build_object('ok',true);
 END IF;
 IF v_round.applied_at IS NOT NULL OR v_period.status<>'draft' THEN RAISE EXCEPTION 'Selecione uma ronda ainda não aplicada, de um mês em rascunho.'; END IF;
 IF EXISTS(SELECT 1 FROM pontal_ronda.targets t LEFT JOIN pontal_ronda.photos f
    ON f.period_id=t.period_id AND f.meter_id=t.meter_id AND f.retired_at IS NULL AND f.reviewed_at IS NOT NULL
    WHERE t.period_id=p_period AND t.absence_reason IS NULL AND f.id IS NULL)
 THEN RAISE EXCEPTION 'Confira todos os medidores ou justifique as ausências antes de aplicar.'; END IF;
 IF EXISTS(SELECT 1 FROM pontal_ronda.targets t JOIN public.lots l ON l.id=t.lot_id
   WHERE t.period_id=p_period AND t.absence_reason IS NULL AND NOT EXISTS(SELECT 1 FROM public.owners o
    WHERE o.id=t.owner_id AND o.active AND (l.owner_id=o.id OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=o.id))))
 THEN RAISE EXCEPTION 'O responsável financeiro de um medidor mudou. Confira o vínculo antes de aplicar.'; END IF;
 -- Se faltar um dos medidores físicos de um responsável, o grupo inteiro fica para lançamento manual.
 WITH collected AS (
  SELECT t.owner_id,t.kind,sum(f.previous_value) AS previous,sum(f.approved_value) AS current,
   bool_and(t.absence_reason IS NULL) AS complete
  FROM pontal_ronda.targets t LEFT JOIN pontal_ronda.photos f
   ON f.period_id=t.period_id AND f.meter_id=t.meter_id AND f.retired_at IS NULL AND f.reviewed_at IS NOT NULL
  WHERE t.period_id=p_period AND t.owner_id IS NOT NULL GROUP BY t.owner_id,t.kind
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('owner',o.name,'owner_id',c.owner_id,'kind',c.kind,
  'previous',c.previous,'current',c.current,'complete',c.complete,
  'old_previous',CASE WHEN c.kind='energy' THEN m.energy_prev ELSE m.water_prev END,
  'old_current',CASE WHEN c.kind='energy' THEN m.energy_curr ELSE m.water_curr END)
  ORDER BY o.name,c.owner_id,c.kind),'[]'::jsonb)
 INTO v_rows FROM collected c JOIN public.owners o ON o.id=c.owner_id
 LEFT JOIN public.meter_readings m ON m.owner_id=c.owner_id AND m.period_id=p_period;
 SELECT coalesce(jsonb_agg(jsonb_build_object('label',t.label,'kind',t.kind,'previous',f.previous_value,'current',f.approved_value,
  'date',(f.captured_at AT TIME ZONE 'America/Sao_Paulo')::date,
  'old_previous',CASE t.kind WHEN 'general' THEN v_period.general_prev WHEN 'pump' THEN v_period.pump_prev
   WHEN 'caretaker_energy' THEN v_period.caretaker_energy_prev ELSE v_period.caretaker_water_prev END,
  'old_current',CASE t.kind WHEN 'general' THEN v_period.general_curr WHEN 'pump' THEN v_period.pump_curr
   WHEN 'caretaker_energy' THEN v_period.caretaker_energy_curr ELSE v_period.caretaker_water_curr END)
  ORDER BY t.kind),'[]'::jsonb)
 INTO v_common FROM pontal_ronda.targets t JOIN pontal_ronda.photos f ON f.period_id=t.period_id AND f.meter_id=t.meter_id
 WHERE t.period_id=p_period AND t.kind IN ('general','pump','caretaker_water','caretaker_energy')
  AND t.absence_reason IS NULL AND f.reviewed_at IS NOT NULL AND f.retired_at IS NULL;
 v_payload:=jsonb_build_object('individual',v_rows,'common',v_common);
 IF p_operation='preview' THEN RETURN v_payload; END IF;
 IF p_expected IS DISTINCT FROM v_payload THEN RAISE EXCEPTION 'As leituras mudaram. Confira a prévia novamente.'; END IF;
 -- O fechamento e os lançamentos manuais preservam as colunas que não pertencem a esta ronda.
 LOCK TABLE public.meter_readings IN SHARE ROW EXCLUSIVE MODE;
 -- Revalida a origem sob o bloqueio, antes da primeira gravação.
 IF public.pontal_ronda_transfer(p_period,'preview') IS DISTINCT FROM v_payload THEN
  RAISE EXCEPTION 'As leituras mudaram. Confira a prévia novamente.';
 END IF;
 FOR v_row IN SELECT * FROM jsonb_to_recordset(v_rows) AS r(owner_id uuid,kind text,previous numeric,current numeric,complete boolean) WHERE complete
 LOOP
  IF v_row.kind='energy' THEN
   INSERT INTO public.meter_readings(period_id,owner_id,energy_prev,energy_curr)
    VALUES(p_period,v_row.owner_id,v_row.previous,v_row.current)
    ON CONFLICT(period_id,owner_id) DO UPDATE SET energy_prev=excluded.energy_prev,energy_curr=excluded.energy_curr;
  ELSE
   INSERT INTO public.meter_readings(period_id,owner_id,water_prev,water_curr)
    VALUES(p_period,v_row.owner_id,v_row.previous,v_row.current)
    ON CONFLICT(period_id,owner_id) DO UPDATE SET water_prev=excluded.water_prev,water_curr=excluded.water_curr;
  END IF;
 END LOOP;
 FOR v_row IN SELECT * FROM jsonb_to_recordset(v_common) AS r(kind text,previous numeric,current numeric,date date)
 LOOP
  CASE v_row.kind
   WHEN 'general' THEN UPDATE public.periods SET general_prev=v_row.previous,general_curr=v_row.current,general_reading_date=v_row.date WHERE id=p_period;
   WHEN 'pump' THEN UPDATE public.periods SET pump_prev=v_row.previous,pump_curr=v_row.current,pump_reading_date=v_row.date WHERE id=p_period;
   WHEN 'caretaker_energy' THEN UPDATE public.periods SET caretaker_energy_prev=v_row.previous,caretaker_energy_curr=v_row.current,
    caretaker_reading_date=greatest(caretaker_reading_date,v_row.date) WHERE id=p_period;
   WHEN 'caretaker_water' THEN UPDATE public.periods SET caretaker_water_prev=v_row.previous,caretaker_water_curr=v_row.current,
    caretaker_reading_date=greatest(caretaker_reading_date,v_row.date) WHERE id=p_period;
  END CASE;
 END LOOP;
 UPDATE pontal_ronda.rounds SET applied_at=now(),applied_by=auth.uid() WHERE period_id=p_period;
 RETURN jsonb_build_object('ok',true);
END $$;

-- Usado exclusivamente pela função agendada, que remove os bytes pela API do Storage.
CREATE OR REPLACE FUNCTION public.pontal_ronda_cleanup(p_deleted text[] DEFAULT NULL) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE paths text[];
BEGIN
 IF p_deleted IS NULL THEN
  WITH expired AS (SELECT f.id FROM pontal_ronda.photos f WHERE f.received_at IS NULL
    AND f.retired_at IS NULL AND f.reserved_at<=now()-interval '48 hours' LIMIT 100 FOR UPDATE SKIP LOCKED)
  UPDATE pontal_ronda.photos f SET retired_at=now(),review_note='Reserva de envio vencida'
   FROM expired e WHERE f.id=e.id;
 END IF;
 SELECT coalesce(array_agg(path),'{}') INTO paths FROM (
  SELECT f.path FROM pontal_ronda.photos f JOIN pontal_ronda.rounds r USING(period_id)
   WHERE f.deleted_at IS NULL AND (f.retired_at IS NOT NULL OR now()>=r.published_at+interval '720 hours')
   AND (p_deleted IS NULL OR f.path=ANY(p_deleted)) ORDER BY f.reserved_at LIMIT 100
 ) eligible;
 IF p_deleted IS NOT NULL THEN
  UPDATE pontal_ronda.photos f SET deleted_at=now() WHERE f.path=ANY(paths)
    AND NOT EXISTS(SELECT 1 FROM storage.objects s WHERE s.bucket_id='ronda-medidores' AND s.name=f.path);
 END IF;
 RETURN paths;
END $$;

REVOKE ALL ON FUNCTION pontal_ronda.manager(),pontal_ronda.collector(),pontal_ronda.can_see_lot(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.pontal_ronda_access(),public.pontal_ronda_manage(text,jsonb),public.pontal_ronda_feed(text),
 public.pontal_ronda_receive(uuid,text,uuid,timestamptz,integer,boolean),public.pontal_ronda_photo_access(text,boolean),
 public.pontal_ronda_my_photos(),public.pontal_ronda_transfer(text,text,jsonb),public.pontal_ronda_cleanup(text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pontal_ronda_access(),public.pontal_ronda_manage(text,jsonb),public.pontal_ronda_feed(text),
 public.pontal_ronda_receive(uuid,text,uuid,timestamptz,integer,boolean),public.pontal_ronda_photo_access(text,boolean),
 public.pontal_ronda_my_photos(),public.pontal_ronda_transfer(text,text,jsonb) TO authenticated;
DO $$BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
  GRANT EXECUTE ON FUNCTION public.pontal_ronda_cleanup(text[]) TO service_role;
 END IF;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
