CREATE TABLE IF NOT EXISTS pontal_private.resident_directory (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 100),
  share_photo boolean NOT NULL,
  share_whatsapp boolean NOT NULL,
  share_ranch boolean NOT NULL
);
ALTER TABLE pontal_private.resident_directory ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_private.resident_directory FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION pontal_private.resident_directory_lots(p_user uuid) RETURNS text[]
LANGUAGE sql STABLE SET search_path='' AS $$
  SELECT ARRAY(
    SELECT DISTINCT l.number
    FROM public.owners o
    JOIN public.lots l ON l.owner_id = o.id
      OR EXISTS (SELECT FROM public.lot_access a WHERE a.owner_id = o.id AND a.lot_id = l.id)
      OR EXISTS (SELECT FROM public.financial_links f WHERE f.owner_id = o.id AND f.lot_id = l.id)
    WHERE o.active AND (o.login_user_id = p_user OR EXISTS (
      SELECT FROM public.owner_members m WHERE m.owner_id = o.id AND m.user_id = p_user
    ))
    ORDER BY l.number
  );
$$;

CREATE OR REPLACE FUNCTION pontal_private.resident_directory_can_publish(p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
  SELECT pontal_ronda.navigation_resident(p_user) AND EXISTS (
    SELECT FROM public.pontal_personal_profiles p
    WHERE p.user_id = p_user
      AND p.birth_date <= (now() AT TIME ZONE 'America/Sao_Paulo')::date - interval '18 years'
  );
$$;

CREATE OR REPLACE FUNCTION public.pontal_resident_directory_read() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR public.pontal_can_refer_professionals() IS NOT TRUE THEN
    RETURN '{}'::jsonb;
  END IF;
  RETURN jsonb_build_object(
    'can_publish', pontal_private.resident_directory_can_publish(uid),
    'mine', (
      SELECT to_jsonb(d) - 'user_id' FROM pontal_private.resident_directory d WHERE d.user_id = uid
    ),
    'available_fields', (
      SELECT jsonb_build_object(
        'photo', p.photo_path IS NOT NULL,
        'whatsapp', coalesce(p.phone ~ '^[0-9]{10,11}$', false),
        'ranch', nullif(r.ranch_name, '') IS NOT NULL
      )
      FROM public.pontal_personal_profiles p
      LEFT JOIN pontal_private.ranch_names r ON r.user_id = p.user_id
      WHERE p.user_id = uid
    ),
    'entries', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'name', d.display_name,
        'lots', pontal_private.resident_directory_lots(d.user_id),
        'photo', CASE WHEN d.share_photo THEN p.photo_path END,
        'whatsapp', CASE WHEN d.share_whatsapp AND p.phone ~ '^[0-9]{10,11}$' THEN p.phone END,
        'ranch', CASE WHEN d.share_ranch THEN r.ranch_name END
      ) ORDER BY d.display_name)
      FROM pontal_private.resident_directory d
      JOIN public.pontal_personal_profiles p ON p.user_id = d.user_id
      LEFT JOIN pontal_private.ranch_names r ON r.user_id = d.user_id
      WHERE pontal_private.resident_directory_can_publish(d.user_id)
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_resident_directory_save(
  p_name text, p_photo boolean, p_whatsapp boolean, p_ranch boolean
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  uid uuid := auth.uid();
  clean_name text := btrim(regexp_replace(p_name, '[[:space:]]+', ' ', 'g'));
BEGIN
  IF uid IS NULL OR public.pontal_can_refer_professionals() IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso reservado a moradores com vínculo ativo.' USING ERRCODE = '42501';
  END IF;
  IF p_name IS NULL THEN
    DELETE FROM pontal_private.resident_directory WHERE user_id = uid;
    RETURN;
  END IF;
  IF NOT pontal_private.resident_directory_can_publish(uid) THEN
    RAISE EXCEPTION 'O cartão exige uma conta de morador adulto com cadastro pessoal preenchido.';
  END IF;
  IF char_length(clean_name) NOT BETWEEN 2 AND 100 THEN
    RAISE EXCEPTION 'Informe o nome que você quer mostrar, com 2 a 100 caracteres.';
  END IF;
  INSERT INTO pontal_private.resident_directory (user_id, display_name, share_photo, share_whatsapp, share_ranch)
  VALUES (uid, clean_name, coalesce(p_photo, false), coalesce(p_whatsapp, false), coalesce(p_ranch, false))
  ON CONFLICT (user_id) DO UPDATE SET
    display_name = excluded.display_name, share_photo = excluded.share_photo,
    share_whatsapp = excluded.share_whatsapp, share_ranch = excluded.share_ranch;
END;
$$;

REVOKE ALL ON FUNCTION pontal_private.resident_directory_lots(uuid),
  pontal_private.resident_directory_can_publish(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pontal_resident_directory_read(),
  public.pontal_resident_directory_save(text, boolean, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_resident_directory_read(),
  public.pontal_resident_directory_save(text, boolean, boolean, boolean) TO authenticated;
