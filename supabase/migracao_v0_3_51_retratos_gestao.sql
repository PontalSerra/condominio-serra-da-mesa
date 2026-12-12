BEGIN;

ALTER TABLE public.pontal_initial_council_members
  ADD COLUMN IF NOT EXISTS account_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS pontal_initial_council_account_unique
  ON public.pontal_initial_council_members(account_id);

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
    'portrait_linking', manager,
    'members', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object('seat', seat, 'name', full_name)
        || CASE WHEN manager THEN jsonb_build_object('revision', revision, 'account_id', account_id)
           ELSE '{}'::jsonb END ORDER BY seat
      )
      FROM public.pontal_initial_council_members
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_initial_council_save(
  p_seat integer, p_name text, p_revision integer, p_account uuid
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  uid uuid := auth.uid();
  clean_name text := btrim(regexp_replace(p_name, '[[:space:]]+', ' ', 'g'));
  duplicate_constraint text;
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
  IF p_account IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.pontal_personal_profiles p
    WHERE p.user_id = p_account AND pontal_ronda.navigation_resident(p.user_id)
  ) THEN
    RAISE EXCEPTION 'Escolha uma conta ativa com cadastro pessoal ou deixe sem vínculo.';
  END IF;

  IF p_revision IS NULL THEN
    INSERT INTO public.pontal_initial_council_members (seat, full_name, account_id, registered_by, updated_by)
    VALUES (p_seat, clean_name, p_account, uid, uid)
    ON CONFLICT (seat) DO NOTHING;
  ELSE
    UPDATE public.pontal_initial_council_members
    SET full_name = clean_name, account_id = p_account, revision = revision + 1,
        updated_at = now(), updated_by = uid
    WHERE seat = p_seat AND revision = p_revision;
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta vaga foi alterada em outra sessão. Abra Gestão novamente para ver o cadastro atual.';
  END IF;
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS duplicate_constraint = CONSTRAINT_NAME;
  IF duplicate_constraint = 'pontal_initial_council_account_unique' THEN
    RAISE EXCEPTION 'Esta conta já está vinculada a outra vaga do Conselho Fiscal.';
  END IF;
  RAISE EXCEPTION 'Este nome já está cadastrado em outra vaga do Conselho Fiscal.';
END;
$$;

-- Mantém os aplicativos instalados de versões anteriores operando durante a atualização.
CREATE OR REPLACE FUNCTION public.pontal_initial_council_save(
  p_seat integer, p_name text, p_revision integer
) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
  SELECT public.pontal_initial_council_save(p_seat, p_name, p_revision, (
    SELECT c.account_id FROM public.pontal_initial_council_members c
    WHERE c.seat = p_seat AND c.revision = p_revision
      AND lower(c.full_name) = lower(btrim(regexp_replace(p_name, '[[:space:]]+', ' ', 'g')))
      AND pontal_ronda.navigation_resident(c.account_id)
  ));
$$;

CREATE OR REPLACE FUNCTION public.pontal_management_portraits()
RETURNS TABLE (person_key text, photo_path text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  WITH assignments AS (
    SELECT 'initial:' || c.seat AS person_key, c.account_id
    FROM public.pontal_initial_council_members c
    UNION ALL
    SELECT 'term:' || t.id || ':0', t.syndic_account_id
    FROM public.pontal_management_terms t WHERE t.kind <> 'council'
    UNION ALL
    SELECT 'term:' || t.id || ':' || member.seat, member.account_id
    FROM public.pontal_management_terms t
    CROSS JOIN LATERAL unnest(t.council_accounts) WITH ORDINALITY AS member(account_id, seat)
    WHERE t.kind <> 'syndic'
  )
  SELECT a.person_key, p.photo_path
  FROM assignments a JOIN public.pontal_personal_profiles p ON p.user_id = a.account_id
  WHERE auth.uid() IS NOT NULL AND (
    public.is_admin() OR public.pontal_has_my_area() OR EXISTS (
      SELECT 1 FROM public.pontal_electorate e WHERE e.voter_id = auth.uid()
    )
  ) AND p.photo_path IS NOT NULL AND public.pontal_portrait_permission(p.photo_path, 'read');
$$;

REVOKE ALL ON FUNCTION public.pontal_initial_council_save(integer, text, integer, uuid),
  public.pontal_management_portraits() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_initial_council_save(integer, text, integer, uuid),
  public.pontal_management_portraits() TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
