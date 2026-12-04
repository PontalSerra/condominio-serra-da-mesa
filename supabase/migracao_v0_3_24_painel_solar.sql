CREATE OR REPLACE FUNCTION public.pontal_solar_overview() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NULL OR pontal_ronda.is_caretaker()
    OR NOT (public.is_admin() OR public.pontal_has_my_area()) THEN
    RAISE EXCEPTION 'Consulta disponível às contas vinculadas ao Pontal.' USING ERRCODE = '42501';
  END IF;

  RETURN coalesce((
    WITH movements AS (
      SELECT participant_id,
        sum(amount) FILTER (WHERE kind = 'adjustment') AS adjustments,
        sum(CASE WHEN kind IN ('refund','reversal') THEN -amount ELSE amount END)
          FILTER (WHERE kind <> 'adjustment') AS received,
        bool_or(coalesce(source_reported, false)) AS has_source
      FROM public.solar_transactions
      GROUP BY participant_id
    )
    SELECT jsonb_agg(jsonb_build_object(
      'name', o.name,
      'lots', ARRAY(SELECT l.number FROM unnest(p.lot_ids) WITH ORDINALITY AS assigned(id, position)
        JOIN public.lots l ON l.id = assigned.id ORDER BY assigned.position),
      'due', p.quota + coalesce(m.adjustments, 0),
      'paid', coalesce(m.received, 0),
      'source_reported', coalesce(m.has_source, false)
    ) ORDER BY o.name, p.id)
    FROM public.solar_participants p
    JOIN public.owners o ON o.id = p.owner_id
    LEFT JOIN movements m ON m.participant_id = p.id
  ), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.pontal_solar_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_solar_overview() TO authenticated;
