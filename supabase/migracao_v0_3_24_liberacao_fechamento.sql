CREATE TABLE IF NOT EXISTS pontal_private.monthly_closing_release (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  released boolean NOT NULL DEFAULT false
);
ALTER TABLE pontal_private.monthly_closing_release ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_private.monthly_closing_release FROM PUBLIC, anon, authenticated, service_role;
INSERT INTO pontal_private.monthly_closing_release (singleton, released)
VALUES (true, false) ON CONFLICT (singleton) DO NOTHING;

CREATE OR REPLACE FUNCTION public.pontal_monthly_closing_is_released() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT coalesce((SELECT released FROM pontal_private.monthly_closing_release WHERE singleton), false);
$$;
REVOKE ALL ON FUNCTION public.pontal_monthly_closing_is_released() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_monthly_closing_is_released() TO authenticated;

DO $$
BEGIN
  IF to_regprocedure('pontal_private.pontal_monthly_closing_source()') IS NULL THEN
    ALTER FUNCTION public.pontal_monthly_closing_source() SET SCHEMA pontal_private;
  END IF;
END $$;
REVOKE ALL ON FUNCTION pontal_private.pontal_monthly_closing_source() FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.pontal_monthly_closing_source() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT public.pontal_monthly_closing_is_released() THEN
    RETURN NULL;
  END IF;
  RETURN pontal_private.pontal_monthly_closing_source();
END;
$$;
REVOKE ALL ON FUNCTION public.pontal_monthly_closing_source() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pontal_monthly_closing_source() TO service_role;
NOTIFY pgrst, 'reload schema';
