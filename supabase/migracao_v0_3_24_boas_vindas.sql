CREATE TABLE IF NOT EXISTS pontal_private.opening_notices (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  announcement_id uuid REFERENCES public.announcements(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL DEFAULT now(),
  retired_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS opening_welcome_once
 ON pontal_private.opening_notices ((announcement_id IS NULL)) WHERE announcement_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS opening_notice_active
 ON pontal_private.opening_notices (announcement_id) WHERE retired_at IS NULL;
CREATE TABLE IF NOT EXISTS pontal_private.opening_notice_receipts (
  notice_id bigint NOT NULL REFERENCES pontal_private.opening_notices(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (notice_id, user_id)
);
CREATE TABLE IF NOT EXISTS pontal_private.opening_greetings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  greeting text NOT NULL CHECK (char_length(btrim(greeting)) BETWEEN 2 AND 96)
);
ALTER TABLE pontal_private.opening_greetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_private.opening_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_private.opening_notice_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_private.opening_notices, pontal_private.opening_notice_receipts, pontal_private.opening_greetings FROM PUBLIC, anon, authenticated;
INSERT INTO pontal_private.opening_notices(announcement_id, starts_at)
VALUES (NULL, '2026-12-05 00:00:00 America/Sao_Paulo') ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION pontal_private.can_view_opening_notice(p_announcement_id uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
  SELECT auth.uid() IS NOT NULL AND NOT pontal_ronda.is_caretaker() AND EXISTS (
    SELECT FROM public.owners o
    WHERE o.active AND public.can_view_owner(o.id) AND (
      p_announcement_id IS NULL OR EXISTS (
        SELECT FROM public.announcements a WHERE a.id=p_announcement_id
          AND (a.audience='all' OR o.id::text=ANY(a.target_owner_ids))
      )
    )
  );
$$;
REVOKE ALL ON FUNCTION pontal_private.can_view_opening_notice(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.pontal_opening_notice_next() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT jsonb_build_object(
    'id',n.id, 'welcome',n.announcement_id IS NULL,
    'name', CASE WHEN n.announcement_id IS NULL THEN (
      SELECT array_to_string((regexp_split_to_array(btrim(p.full_name), '[[:space:]]+'))[1:2], ' ')
      FROM public.pontal_personal_profiles p WHERE p.user_id=auth.uid()
    ) END,
    'greeting', CASE WHEN n.announcement_id IS NULL THEN (
      SELECT g.greeting FROM pontal_private.opening_greetings g WHERE g.user_id=auth.uid()
    ) END,
    'title',a.title,'body',a.body
  )
  FROM pontal_private.opening_notices n
  LEFT JOIN public.announcements a ON a.id=n.announcement_id
  WHERE n.starts_at<=now() AND n.retired_at IS NULL
    AND NOT EXISTS (SELECT FROM pontal_private.opening_notice_receipts r WHERE r.notice_id=n.id AND r.user_id=auth.uid())
    AND pontal_private.can_view_opening_notice(n.announcement_id)
  ORDER BY (n.announcement_id IS NULL) DESC, n.starts_at DESC, n.id DESC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.pontal_opening_notice_ack(p_id bigint) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
  INSERT INTO pontal_private.opening_notice_receipts (notice_id, user_id)
  SELECT n.id, auth.uid() FROM pontal_private.opening_notices n
  WHERE n.id=p_id AND n.starts_at<=now() AND pontal_private.can_view_opening_notice(n.announcement_id)
  ON CONFLICT DO NOTHING;
$$;

CREATE OR REPLACE FUNCTION public.pontal_opening_notice_admin(p_announcement_id uuid DEFAULT NULL, p_featured boolean DEFAULT NULL)
RETURNS uuid[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso administrativo necessário.' USING ERRCODE='42501';
  END IF;
  IF p_announcement_id IS NOT NULL THEN
    IF p_featured IS TRUE THEN
      INSERT INTO pontal_private.opening_notices(announcement_id)
      VALUES (p_announcement_id)
      ON CONFLICT (announcement_id) WHERE retired_at IS NULL DO NOTHING;
    ELSIF p_featured IS FALSE THEN
      UPDATE pontal_private.opening_notices SET retired_at=now()
      WHERE announcement_id=p_announcement_id AND retired_at IS NULL;
    END IF;
  END IF;
  RETURN ARRAY(SELECT n.announcement_id FROM pontal_private.opening_notices n
    WHERE n.announcement_id IS NOT NULL AND n.retired_at IS NULL ORDER BY n.id);
END;
$$;
REVOKE ALL ON FUNCTION public.pontal_opening_notice_next(), public.pontal_opening_notice_ack(bigint),
 public.pontal_opening_notice_admin(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_opening_notice_next(), public.pontal_opening_notice_ack(bigint),
 public.pontal_opening_notice_admin(uuid, boolean) TO authenticated;
NOTIFY pgrst, 'reload schema';
