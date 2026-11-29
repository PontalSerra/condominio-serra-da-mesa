-- Vínculo do síndico por mandato, com o número do lote preservado no histórico.
BEGIN;

ALTER TABLE public.pontal_management_terms
 ADD COLUMN IF NOT EXISTS syndic_lot_id uuid REFERENCES public.lots(id) ON DELETE SET NULL,
 ADD COLUMN IF NOT EXISTS syndic_account_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 ADD COLUMN IF NOT EXISTS syndic_lot_number text;

CREATE OR REPLACE FUNCTION public.pontal_record_term(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry uuid; starts date:=(p_data->>'starts_on')::date; ends date:=(p_data->>'ends_on')::date;
 names text[]:=ARRAY[trim(p_data->>'member_1'),trim(p_data->>'member_2'),trim(p_data->>'member_3')];
 accounts uuid[]:=ARRAY[nullif(p_data->>'account_1','')::uuid,nullif(p_data->>'account_2','')::uuid,nullif(p_data->>'account_3','')::uuid];
 lot_id uuid:=nullif(p_data->>'syndic_lot_id','')::uuid;
 account_id uuid:=nullif(p_data->>'syndic_account_id','')::uuid;
 lot_number text;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF (SELECT count(DISTINCT lower(n)) FROM unnest(names) n WHERE char_length(n) BETWEEN 1 AND 160)<>3 THEN
  RAISE EXCEPTION 'Informe três conselheiros distintos'; END IF;
 IF (SELECT count(u)-count(DISTINCT u) FROM unnest(accounts) u)<>0 OR EXISTS(
  SELECT 1 FROM unnest(accounts) u WHERE u IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users a WHERE a.id=u)
 ) THEN RAISE EXCEPTION 'Confira as contas dos conselheiros'; END IF;
 PERFORM pg_advisory_xact_lock(175471,38);
 LOCK TABLE public.owners, public.lots, public.lot_access, public.financial_links, public.owner_members IN SHARE MODE;
 SELECT l.number INTO lot_number
 FROM public.lots l
 WHERE l.id=lot_id AND EXISTS (
   SELECT 1 FROM auth.users u
   WHERE u.id=account_id AND u.email_confirmed_at IS NOT NULL AND EXISTS (
     SELECT 1 FROM public.owners o
     WHERE o.active
       AND (o.login_user_id=u.id OR EXISTS (
         SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=u.id))
       AND (l.owner_id=o.id OR EXISTS (
         SELECT 1 FROM public.lot_access a WHERE a.lot_id=l.id AND a.owner_id=o.id) OR EXISTS (
         SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=o.id))
   )
 );
 IF NOT FOUND THEN RAISE EXCEPTION 'Selecione uma conta confirmada vinculada ao lote do síndico'; END IF;
 IF EXISTS(SELECT 1 FROM public.pontal_management_terms WHERE starts_on<ends AND ends_on>starts) THEN
  RAISE EXCEPTION 'Já existe mandato nesse intervalo'; END IF;
 INSERT INTO public.pontal_management_terms(
  starts_on, ends_on, syndic, syndic_lot_id, syndic_account_id, syndic_lot_number,
  council, council_accounts, approval_required, minutes_ref, created_by
 )
 VALUES(starts, ends, trim(p_data->>'syndic'), lot_id, account_id, lot_number,
  names, accounts, nullif(p_data->>'approval_required','')::integer, trim(p_data->>'minutes_ref'), auth.uid()
 ) RETURNING id INTO entry;
 RETURN entry;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_governance_read() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); admin boolean:=public.is_admin();
BEGIN
 IF uid IS NULL OR NOT (admin OR EXISTS(
  SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id)
 ) OR EXISTS(
  SELECT 1 FROM public.pontal_electorate e WHERE e.voter_id=uid
 )) THEN RETURN '{}'::jsonb; END IF;

 RETURN jsonb_build_object(
  'cash_reports',coalesce((SELECT jsonb_agg(to_jsonb(r)-'created_by' ORDER BY r.period_id DESC,r.created_at DESC)
   FROM (SELECT DISTINCT ON (period_id) * FROM public.pontal_cash_reports ORDER BY period_id,created_at DESC) r),'[]'::jsonb),
  'terms',coalesce((SELECT jsonb_agg(
    (to_jsonb(t)-'council_accounts'-'created_by'-'syndic_lot_id'-'syndic_account_id')
    || jsonb_build_object('my_syndic_term',coalesce(t.syndic_account_id=uid,false))
    ORDER BY t.starts_on DESC)
   FROM public.pontal_management_terms t),'[]'::jsonb),
  'deliberations',coalesce((
   SELECT jsonb_agg(to_jsonb(d)-'created_by'-'closed_by' || jsonb_build_object(
    'eligible',(SELECT count(*) FROM public.pontal_electorate e WHERE e.deliberation_id=d.id),
    'my_seats',coalesce((SELECT jsonb_agg(jsonb_build_object('owner_id',e.owner_id,'name',e.owner_name,
      'receipt',b.receipt,'vote',b.vote,'recorded_at',b.recorded_at))
      FROM public.pontal_electorate e LEFT JOIN public.pontal_ballots b USING(deliberation_id,owner_id)
      WHERE e.deliberation_id=d.id AND e.voter_id=uid),'[]'::jsonb),
    'statute_objections',CASE WHEN admin AND d.kind='statute' THEN coalesce((
       SELECT jsonb_agg(jsonb_build_object('name',e.owner_name,'reason',b.reason,'date',b.recorded_at))
       FROM public.pontal_electorate e JOIN public.pontal_ballots b USING(deliberation_id,owner_id)
       WHERE e.deliberation_id=d.id AND b.vote='no'
      ),'[]'::jsonb) ELSE '[]'::jsonb END,
    'assisted_seats',CASE WHEN admin AND d.closed_at IS NULL THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object('owner_id',e.owner_id,'name',e.owner_name) ORDER BY e.owner_name)
      FROM public.pontal_electorate e WHERE e.deliberation_id=d.id AND NOT EXISTS(
       SELECT 1 FROM public.pontal_ballots b WHERE b.deliberation_id=d.id AND b.owner_id=e.owner_id)
     ),'[]'::jsonb) ELSE '[]'::jsonb END
   ) ORDER BY d.opened_at DESC) FROM public.pontal_deliberations d
  ),'[]'::jsonb));
END $$;

COMMIT;
