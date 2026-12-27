-- Complemento da 0.3.129. Instalar depois da liberação da 0.3.24 e da Ronda.
-- Não liga o relatório nem altera vínculos. A tela e o servidor usam a mesma regra.
CREATE OR REPLACE FUNCTION pontal_private.monthly_closing_allowed(p_viewer uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT p_viewer IS NOT NULL
    AND coalesce((SELECT released FROM pontal_private.monthly_closing_release WHERE singleton), false)
    AND NOT EXISTS (
      SELECT 1 FROM pontal_ronda.caretaker_accounts c
      WHERE c.user_id = p_viewer AND c.revoked_at IS NULL
    )
    AND EXISTS (
      SELECT 1 FROM public.owners o
      WHERE o.active AND (
        o.login_user_id = p_viewer OR EXISTS (
          SELECT 1 FROM public.owner_members m
          WHERE m.owner_id = o.id AND m.user_id = p_viewer AND m.relationship = 'co_owner'
        )
      )
    );
$$;
REVOKE ALL ON FUNCTION pontal_private.monthly_closing_allowed(uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.pontal_monthly_closing_is_released()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT pontal_private.monthly_closing_allowed(auth.uid());
$$;
REVOKE ALL ON FUNCTION public.pontal_monthly_closing_is_released() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.pontal_monthly_closing_is_released() TO authenticated;

-- Nenhuma leitura sem a identidade validada pela função monthly-closing.
REVOKE ALL ON FUNCTION public.pontal_monthly_closing_source() FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION public.pontal_monthly_closing_source(p_viewer uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF pontal_private.monthly_closing_allowed(p_viewer) IS NOT TRUE THEN
    RETURN NULL;
  END IF;
  RETURN pontal_private.pontal_monthly_closing_source();
END;
$$;
REVOKE ALL ON FUNCTION public.pontal_monthly_closing_source(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pontal_monthly_closing_source(uuid) TO service_role;
NOTIFY pgrst, 'reload schema';
