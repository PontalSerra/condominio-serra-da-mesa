-- 188 · A data de fim encerra o destaque, preservando a consulta no mural.
-- Aplicar em uma transação. Os avisos anteriores mantêm a data e os destinatários originais.
SET LOCAL lock_timeout = '4s';
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS publish_on date;
DO $period$
BEGIN
 IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='public.announcements'::regclass AND conname='announcements_period_check') THEN
  ALTER TABLE public.announcements ADD CONSTRAINT announcements_period_check
   CHECK (publish_on IS NULL OR urgent_until IS NULL OR urgent_until >= publish_on);
 END IF;
END
$period$;

-- Esta condição é cumulativa com as regras originais de destinatários.
DROP POLICY IF EXISTS announcements_publication_window ON public.announcements;
CREATE POLICY announcements_publication_window ON public.announcements
 AS RESTRICTIVE FOR SELECT TO authenticated
 USING ((SELECT public.is_admin()) OR publish_on IS NULL OR publish_on <= (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date);

-- A consulta de Minha área é SECURITY DEFINER e precisa do mesmo filtro.
CREATE OR REPLACE FUNCTION public.pontal_my_area_v0311()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE ids uuid[];
BEGIN
 SELECT coalesce(array_agg(o.id),'{}') INTO ids FROM public.owners o WHERE o.active AND public.can_view_owner(o.id);
 IF cardinality(ids)=0 THEN RETURN '{}'::jsonb; END IF;
 RETURN jsonb_build_object(
  'owners',(SELECT coalesce(jsonb_agg(to_jsonb(o)),'[]') FROM public.owners o WHERE o.id=ANY(ids)),
  'lots',(SELECT coalesce(jsonb_agg(to_jsonb(l)),'[]') FROM public.lots l WHERE l.owner_id=ANY(ids)
    OR EXISTS(SELECT 1 FROM public.lot_access a WHERE a.lot_id=l.id AND a.owner_id=ANY(ids))
    OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=ANY(ids))),
  'lot_access',(SELECT coalesce(jsonb_agg(to_jsonb(a)),'[]') FROM public.lot_access a WHERE a.owner_id=ANY(ids)),
  'owner_members',(SELECT coalesce(jsonb_agg(to_jsonb(m)),'[]') FROM public.owner_members m WHERE m.owner_id=ANY(ids) AND m.user_id=auth.uid()),
  'financial_links',(SELECT coalesce(jsonb_agg(to_jsonb(f)),'[]') FROM public.financial_links f WHERE f.owner_id=ANY(ids)),
  'meter_readings',(SELECT coalesce(jsonb_agg(to_jsonb(m)),'[]') FROM public.meter_readings m WHERE m.owner_id=ANY(ids)),
  'invoices',(SELECT coalesce(jsonb_agg(to_jsonb(i)),'[]') FROM public.invoices i WHERE i.owner_id=ANY(ids)),
  'payments',(SELECT coalesce(jsonb_agg(to_jsonb(p)),'[]') FROM public.payments p WHERE p.owner_id=ANY(ids)),
  'announcements',(SELECT coalesce(jsonb_agg(to_jsonb(a)),'[]') FROM public.announcements a WHERE (a.publish_on IS NULL OR a.publish_on <= (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date)
    AND (a.audience='all' OR EXISTS(SELECT 1 FROM unnest(ids) x WHERE x::text=ANY(a.target_owner_ids)))),
  'payment_config',(SELECT coalesce(jsonb_agg(to_jsonb(p)),'[]') FROM public.payment_config p),
  'solar_participants',(SELECT coalesce(jsonb_agg(to_jsonb(s)),'[]') FROM public.solar_participants s WHERE s.owner_id=ANY(ids)),
  'solar_transactions',(SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') FROM public.solar_transactions t
    JOIN public.solar_participants s ON s.id=t.participant_id WHERE s.owner_id=ANY(ids)),
  'community_items',(SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]') FROM public.community_items c WHERE c.published),
  'month_explanations',(SELECT coalesce(jsonb_agg(to_jsonb(m)),'[]') FROM public.month_explanations m WHERE m.owner_id=ANY(ids))
 );
END $function$;
REVOKE ALL ON FUNCTION public.pontal_my_area_v0311() FROM PUBLIC, anon, authenticated;

-- Os dois fluxos de abertura consultam esta função inclusive ao retomar uma entrada.
CREATE OR REPLACE FUNCTION pontal_private.can_view_opening_notice(p_announcement_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT auth.uid() IS NOT NULL AND NOT pontal_ronda.is_caretaker() AND EXISTS (
    SELECT FROM public.owners o
    WHERE o.active AND public.can_view_owner(o.id) AND (
      p_announcement_id IS NULL OR EXISTS (
        SELECT FROM public.announcements a WHERE a.id=p_announcement_id
          AND (a.publish_on IS NULL OR a.publish_on <= (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date)
          AND (a.urgent_until IS NULL OR a.urgent_until >= (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date)
          AND (a.audience='all' OR o.id::text=ANY(a.target_owner_ids))
      )
    )
  );
$function$;
REVOKE ALL ON FUNCTION pontal_private.can_view_opening_notice(uuid) FROM PUBLIC, anon, authenticated;
NOTIFY pgrst, 'reload schema';
