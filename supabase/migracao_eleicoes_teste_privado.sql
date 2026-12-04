BEGIN;

CREATE TABLE IF NOT EXISTS public.pontal_election_rehearsal_members (
  account_id uuid PRIMARY KEY REFERENCES public.pontal_technical_admins(user_id) ON DELETE CASCADE
);

ALTER TABLE public.pontal_election_rehearsal_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_election_rehearsal_members FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.pontal_election_rehearsal_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
 SELECT EXISTS (
   SELECT 1 FROM public.pontal_election_rehearsal_members m WHERE m.account_id=auth.uid()
 );
$$;

REVOKE ALL ON FUNCTION public.pontal_election_rehearsal_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_election_rehearsal_access() TO authenticated;

COMMIT;
