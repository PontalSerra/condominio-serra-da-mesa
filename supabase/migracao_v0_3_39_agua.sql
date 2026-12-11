-- Metadados de conversão para as leituras que a pessoa pode consultar.
CREATE OR REPLACE FUNCTION public.pontal_unidades_agua()
RETURNS TABLE(period_id text, divisor numeric, confirmed boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT p.id,p.water_divisor,p.water_unit_confirmed FROM public.periods p
 WHERE auth.uid() IS NOT NULL AND (
   pontal_ronda.manager()
   OR (pontal_ronda.is_caretaker() AND (p.status='closed' OR EXISTS (SELECT 1 FROM pontal_ronda.rounds r WHERE r.period_id=p.id AND r.applied_at IS NOT NULL)))
   OR EXISTS (SELECT 1 FROM public.meter_readings r
     WHERE r.period_id=p.id AND public.can_view_owner(r.owner_id))
   OR EXISTS (SELECT 1 FROM pontal_ronda.targets t JOIN pontal_ronda.rounds rd USING(period_id)
     WHERE t.period_id=p.id AND t.kind='water' AND rd.published_at IS NOT NULL
       AND pontal_ronda.can_see_lot(t.lot_id)));
$$;
REVOKE ALL ON FUNCTION public.pontal_unidades_agua() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_unidades_agua() TO authenticated;
