-- 199. Apenas cópias temporárias que o dono escolheu compartilhar.
-- Nomes e marcações de pesca ficam exclusivamente no aparelho.
CREATE TABLE IF NOT EXISTS pontal_ronda.navigation_tracks (
 plan_id uuid PRIMARY KEY REFERENCES pontal_ronda.navigation_plans(id) ON DELETE CASCADE,
 mode text NOT NULL CHECK (mode IN ('live','late','off')),
 source_id uuid,
 total integer NOT NULL DEFAULT 0,
 last_ms bigint NOT NULL DEFAULT 0,
 last_segment integer NOT NULL DEFAULT 0,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS pontal_ronda.navigation_track_chunks (
 plan_id uuid NOT NULL REFERENCES pontal_ronda.navigation_tracks(plan_id) ON DELETE CASCADE,
 first_idx integer NOT NULL,
 samples jsonb NOT NULL,
 PRIMARY KEY(plan_id,first_idx)
);
ALTER TABLE pontal_ronda.navigation_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_ronda.navigation_track_chunks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_ronda.navigation_tracks,pontal_ronda.navigation_track_chunks FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_navigation_track_sync(
 p_id uuid,p_mode text,p_source uuid,p_offset integer,p_points jsonb
) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 uid uuid:=auth.uid();
 plan pontal_ronda.navigation_plans%ROWTYPE;
 track pontal_ronda.navigation_tracks%ROWTYPE;
 sample jsonb;
 t numeric;
 seg numeric;
 count_new integer;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Entre novamente no aplicativo.'; END IF;
 SELECT * INTO plan FROM pontal_ronda.navigation_plans
 WHERE id=p_id AND user_id=uid AND returned_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Plano de navegação indisponível.'; END IF;

 -- A revogação pode vir de outro aparelho. Impede reenvio de filas antigas.
 IF p_mode='off' THEN
  DELETE FROM pontal_ronda.navigation_tracks WHERE plan_id=p_id;
  INSERT INTO pontal_ronda.navigation_tracks(plan_id,mode) VALUES(p_id,'off');
  RETURN 0;
 END IF;
 IF public.pontal_can_refer_professionals() IS NOT TRUE OR pontal_ronda.navigation_resident(uid) IS NOT TRUE
  OR plan.expected_at + interval '24 hours' <= now()
  OR NOT EXISTS (SELECT FROM pontal_ronda.navigation_recipients r WHERE r.plan_id=p_id
    AND r.user_id<>uid AND pontal_ronda.navigation_resident(r.user_id))
 THEN RAISE EXCEPTION 'Compartilhamento indisponível para este plano.'; END IF;
 IF p_mode IS NULL OR p_mode NOT IN ('live','late') OR p_source IS NULL OR p_offset IS NULL OR p_offset<0
  OR jsonb_typeof(p_points) IS DISTINCT FROM 'array' OR pg_column_size(p_points)>65536
 THEN RAISE EXCEPTION 'Lote de posições inválido.'; END IF;
 count_new:=jsonb_array_length(p_points);
 IF count_new NOT BETWEEN 1 AND 180 THEN RAISE EXCEPTION 'Quantidade inválida.'; END IF;
 INSERT INTO pontal_ronda.navigation_tracks(plan_id,mode,source_id) VALUES(p_id,p_mode,p_source)
 ON CONFLICT (plan_id) DO NOTHING;
 SELECT * INTO track FROM pontal_ronda.navigation_tracks WHERE plan_id=p_id;
 IF track.mode<>p_mode OR track.source_id IS DISTINCT FROM p_source
 THEN RAISE EXCEPTION 'Compartilhamento encerrado ou iniciado em outro aparelho.'; END IF;
 IF p_offset<>track.total THEN
  IF EXISTS (SELECT FROM pontal_ronda.navigation_track_chunks c WHERE c.plan_id=p_id
   AND c.first_idx=p_offset AND c.samples=p_points) THEN RETURN p_offset+count_new; END IF;
  RAISE EXCEPTION 'Sequência da trilha inválida.';
 END IF;
 IF track.total+count_new>40000 THEN RAISE EXCEPTION 'Limite de posições compartilhadas atingido.'; END IF;

 -- [instante em ms, latitude, longitude, precisão em metros, trecho]
 FOR sample IN SELECT value FROM jsonb_array_elements(p_points) LOOP
  IF jsonb_typeof(sample)<>'array' OR jsonb_array_length(sample)<>5 OR EXISTS (
    SELECT FROM jsonb_array_elements(sample) v WHERE jsonb_typeof(v)<>'number' OR length(v::text)>20)
  THEN RAISE EXCEPTION 'Formato de posição inválido.'; END IF;
  t:=(sample->>0)::numeric;
  seg:=(sample->>4)::numeric;
  IF trunc(t)<>t OR t<=track.last_ms OR t<extract(epoch FROM plan.departed_at)*1000-60000
    OR t>extract(epoch FROM now())*1000+60000 OR abs((sample->>1)::numeric)>90
    OR abs((sample->>2)::numeric)>180 OR (sample->>3)::numeric NOT BETWEEN 0 AND 40
    OR trunc(seg)<>seg OR seg NOT BETWEEN track.last_segment AND 1000000
  THEN RAISE EXCEPTION 'Posição inválida ou fora do passeio.'; END IF;
  track.last_ms:=t;
  track.last_segment:=seg;
 END LOOP;
 INSERT INTO pontal_ronda.navigation_track_chunks(plan_id,first_idx,samples) VALUES(p_id,p_offset,p_points);
 UPDATE pontal_ronda.navigation_tracks SET total=total+count_new,last_ms=track.last_ms,
  last_segment=track.last_segment,updated_at=now() WHERE plan_id=p_id;
 RETURN p_offset+count_new;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_navigation_tracks(p_after jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object(
  'id',n.id,'mine',n.user_id=auth.uid(),'mode',t.mode,'vessel',n.vessel,'owner',p.full_name,
  'total',t.total,'updated_at',t.updated_at,'expires_at',n.expected_at+interval '24 hours',
  'chunks',CASE WHEN n.user_id=auth.uid() THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(c.samples ORDER BY c.first_idx) FROM pontal_ronda.navigation_track_chunks c
    WHERE c.plan_id=t.plan_id AND c.first_idx>=CASE WHEN (p_after->>n.id::text) ~ '^[0-9]{1,5}$'
      THEN (p_after->>n.id::text)::integer ELSE 0 END
  ),'[]'::jsonb) END) ORDER BY n.departed_at DESC),'[]'::jsonb)
 FROM pontal_ronda.navigation_tracks t JOIN pontal_ronda.navigation_plans n ON n.id=t.plan_id
 LEFT JOIN public.pontal_personal_profiles p ON p.user_id=n.user_id
 WHERE n.returned_at IS NULL AND n.expected_at+interval '24 hours'>now()
 AND auth.uid() IS NOT NULL AND public.pontal_can_refer_professionals() IS TRUE
 AND pontal_ronda.navigation_resident(auth.uid()) AND pontal_ronda.navigation_resident(n.user_id)
 AND (n.user_id=auth.uid() OR (
   (t.mode='live' OR (t.mode='late' AND now()>=n.expected_at))
   AND EXISTS(SELECT FROM pontal_ronda.navigation_recipients r WHERE r.plan_id=t.plan_id AND r.user_id=auth.uid())
 ));
$$;
REVOKE ALL ON FUNCTION public.pontal_navigation_track_sync(uuid,text,uuid,integer,jsonb),public.pontal_navigation_tracks(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pontal_navigation_track_sync(uuid,text,uuid,integer,jsonb),public.pontal_navigation_tracks(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION pontal_ronda.navigation_forget_track() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 DELETE FROM pontal_ronda.navigation_tracks WHERE plan_id=NEW.id;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION pontal_ronda.navigation_forget_track() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS navigation_forget_track ON pontal_ronda.navigation_plans;
CREATE TRIGGER navigation_forget_track AFTER UPDATE OF returned_at ON pontal_ronda.navigation_plans
 FOR EACH ROW WHEN (NEW.returned_at IS NOT NULL) EXECUTE FUNCTION pontal_ronda.navigation_forget_track();

-- A consulta expira imediatamente pelo relógio do servidor, mesmo sem agendador.
DO $$
BEGIN
 IF EXISTS (SELECT FROM pg_extension WHERE extname='pg_cron') THEN
  PERFORM cron.schedule('pontal-expira-trilhas-199','12 * * * *',
    $job$DELETE FROM pontal_ronda.navigation_tracks t USING pontal_ronda.navigation_plans n
    WHERE n.id=t.plan_id AND (n.returned_at IS NOT NULL OR n.expected_at+interval '24 hours'<=now())$job$);
 END IF;
END $$;
NOTIFY pgrst, 'reload schema';
