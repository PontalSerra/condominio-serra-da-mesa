CREATE OR REPLACE FUNCTION public.pontal_election_pilot_access()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
 SELECT auth.uid() IS NOT NULL AND (
  EXISTS(SELECT 1 FROM public.pontal_technical_admins a WHERE a.user_id=auth.uid()) OR
  EXISTS(SELECT 1 FROM public.pontal_management_terms t WHERE t.kind IN ('syndic','legacy')
   AND t.syndic_account_id=auth.uid()
   AND t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date
   AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date)
 );
$$;

REVOKE ALL ON FUNCTION public.pontal_election_pilot_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_election_pilot_access() TO authenticated;
