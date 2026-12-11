CREATE OR REPLACE FUNCTION public.pontal_minha_conta_tecnica()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS (SELECT 1 FROM public.pontal_technical_admins t
   WHERE t.user_id=(SELECT auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.pontal_minha_conta_tecnica() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_minha_conta_tecnica() TO authenticated;

ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS urgent_until date;
