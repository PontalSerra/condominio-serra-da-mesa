CREATE TABLE IF NOT EXISTS public.pontal_initial_council_members (
  seat integer PRIMARY KEY CHECK (seat BETWEEN 1 AND 3),
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 160),
  revision integer NOT NULL DEFAULT 1,
  registered_at timestamptz NOT NULL DEFAULT now(),
  registered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS pontal_initial_council_name_unique
  ON public.pontal_initial_council_members (lower(full_name));
ALTER TABLE public.pontal_initial_council_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pontal_initial_council_members FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.pontal_initial_council_read() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
  uid uuid := auth.uid();
  manager boolean := public.is_admin() IS TRUE;
BEGIN
  IF uid IS NULL OR NOT (manager OR public.pontal_has_my_area() OR EXISTS (
    SELECT 1 FROM public.pontal_electorate e WHERE e.voter_id = uid
  )) THEN
    RETURN '{}'::jsonb;
  END IF;

  RETURN jsonb_build_object(
    'manager', manager,
    'members', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object('seat', seat, 'name', full_name)
        || CASE WHEN manager THEN jsonb_build_object('revision', revision) ELSE '{}'::jsonb END
        ORDER BY seat
      )
      FROM public.pontal_initial_council_members
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_initial_council_save(
  p_seat integer, p_name text, p_revision integer
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  uid uuid := auth.uid();
  clean_name text := btrim(regexp_replace(p_name, '[[:space:]]+', ' ', 'g'));
BEGIN
  IF uid IS NULL OR public.is_admin() IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso administrativo necessário.' USING ERRCODE = '42501';
  END IF;
  IF p_seat IS NULL OR p_seat NOT BETWEEN 1 AND 3 THEN
    RAISE EXCEPTION 'Escolha uma vaga do Conselho Fiscal.';
  END IF;
  IF clean_name IS NULL OR char_length(clean_name) NOT BETWEEN 2 AND 160 THEN
    RAISE EXCEPTION 'Digite o nome completo do conselheiro.';
  END IF;

  IF p_revision IS NULL THEN
    INSERT INTO public.pontal_initial_council_members (seat, full_name, registered_by, updated_by)
    VALUES (p_seat, clean_name, uid, uid)
    ON CONFLICT (seat) DO NOTHING;
  ELSE
    UPDATE public.pontal_initial_council_members
    SET full_name = clean_name, revision = revision + 1, updated_at = now(), updated_by = uid
    WHERE seat = p_seat AND revision = p_revision;
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta vaga foi alterada em outra sessão. Abra Gestão novamente para ver o cadastro atual.';
  END IF;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Este nome já está cadastrado em outra vaga do Conselho Fiscal.';
END;
$$;

REVOKE ALL ON FUNCTION public.pontal_initial_council_read(),
  public.pontal_initial_council_save(integer, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_initial_council_read(),
  public.pontal_initial_council_save(integer, text, integer) TO authenticated;
