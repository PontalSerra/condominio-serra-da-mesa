-- O coletor recebe apenas os campos necessários para fotografar os medidores,
-- inclusive quando a pessoa que abriu a tela também administra o condomínio.
CREATE OR REPLACE FUNCTION public.pontal_ronda_collection_feed()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE selected_period text;
BEGIN
 IF NOT (pontal_ronda.manager() OR pontal_ronda.collector()) THEN
  RAISE EXCEPTION 'Acesso à ronda indisponível.';
 END IF;
 SELECT r.period_id INTO selected_period FROM pontal_ronda.rounds r JOIN public.periods p ON p.id=r.period_id
 WHERE r.applied_at IS NULL AND p.status='draft' ORDER BY r.period_id DESC LIMIT 1;
 RETURN jsonb_build_object('period',selected_period,'targets',coalesce((
  SELECT jsonb_agg(jsonb_build_object('meter_id',t.meter_id,'lot_number',t.lot_number,'kind',t.kind,
   'label',t.label,'spoken_name',t.spoken_name,'code',t.code,'absence_reason',t.absence_reason,
   'photo',CASE WHEN f.received_at IS NOT NULL THEN jsonb_build_object('received_at',f.received_at) END) ORDER BY t.lot_number,t.label)
  FROM pontal_ronda.targets t LEFT JOIN pontal_ronda.photos f ON f.period_id=t.period_id AND f.meter_id=t.meter_id AND f.retired_at IS NULL
  WHERE t.period_id=selected_period),'[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.pontal_ronda_capture_authors(p_period text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo necessário.'; END IF;
 RETURN (SELECT coalesce(jsonb_object_agg(f.id,coalesce(nullif(btrim(p.full_name),''),
  nullif(btrim(c.full_name),''),nullif(btrim(u.raw_user_meta_data->>'full_name'),''),u.email,f.captured_by::text)),'{}'::jsonb)
  FROM pontal_ronda.photos f LEFT JOIN auth.users u ON u.id=f.captured_by
  LEFT JOIN public.pontal_personal_profiles p ON p.user_id=f.captured_by
  LEFT JOIN pontal_ronda.caretaker_profiles c ON c.user_id=f.captured_by
  WHERE f.period_id=p_period AND f.retired_at IS NULL);
END $$;
REVOKE ALL ON FUNCTION public.pontal_ronda_collection_feed(),public.pontal_ronda_capture_authors(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_ronda_collection_feed(),public.pontal_ronda_capture_authors(text) TO authenticated;
