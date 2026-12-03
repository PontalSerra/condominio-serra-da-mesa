BEGIN;

-- O cadastro de identificação pode existir antes da conta de acesso.
DO $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM information_schema.columns
  WHERE table_schema='pontal_ronda' AND table_name='caretaker_profiles' AND column_name='id') THEN
  ALTER TABLE pontal_ronda.caretaker_profiles ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid();
  ALTER TABLE pontal_ronda.caretaker_profiles DROP CONSTRAINT caretaker_profiles_pkey;
  ALTER TABLE pontal_ronda.caretaker_profiles ADD CONSTRAINT caretaker_profiles_pkey PRIMARY KEY(id);
 END IF;
END $$;

ALTER TABLE pontal_ronda.caretaker_profiles
 ALTER COLUMN user_id DROP NOT NULL, ALTER COLUMN photo_path DROP NOT NULL,
 ALTER COLUMN front_path DROP NOT NULL, ALTER COLUMN back_path DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS pontal_caretaker_profile_user
 ON pontal_ronda.caretaker_profiles(user_id) NULLS NOT DISTINCT;

CREATE OR REPLACE FUNCTION pontal_ronda.link_caretaker_identification() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.revoked_at IS NULL AND NOT EXISTS(
  SELECT 1 FROM pontal_ronda.caretaker_profiles WHERE user_id=NEW.user_id) THEN
  UPDATE pontal_ronda.caretaker_profiles SET user_id=NEW.user_id,updated_at=now()
  WHERE user_id IS NULL;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION pontal_ronda.link_caretaker_identification() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS pontal_link_caretaker_identification ON pontal_ronda.caretaker_accounts;
CREATE TRIGGER pontal_link_caretaker_identification
 AFTER INSERT OR UPDATE OF revoked_at ON pontal_ronda.caretaker_accounts
 FOR EACH ROW EXECUTE FUNCTION pontal_ronda.link_caretaker_identification();

CREATE OR REPLACE FUNCTION public.pontal_caretaker_identification() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 RETURN (WITH active AS (
   SELECT a.user_id,u.email FROM pontal_ronda.caretaker_accounts a
   JOIN auth.users u ON u.id=a.user_id WHERE a.revoked_at IS NULL
  )
  SELECT jsonb_build_object('user_id',a.user_id,'email',a.email,'full_name',p.full_name,
   'photo_path',p.photo_path,'front_path',p.front_path,'back_path',p.back_path)
   FROM (VALUES(1)) AS only_row(n) LEFT JOIN active a ON true
   LEFT JOIN pontal_ronda.caretaker_profiles p ON p.user_id IS NOT DISTINCT FROM a.user_id);
END $$;
REVOKE ALL ON FUNCTION public.pontal_caretaker_identification() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_caretaker_identification() TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_caretaker_file_access(p_path text,p_action text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH candidate AS (SELECT split_part(p_path,'/',1) AS prefix)
 SELECT pontal_ronda.manager()
  AND p_path ~ '^([0-9a-f-]{36}|pre-cadastro)/[0-9a-f-]{36}-(foto|frente|verso)[.]jpg$'
  AND (prefix='pre-cadastro' OR EXISTS(SELECT 1 FROM pontal_ronda.caretaker_accounts a WHERE a.user_id::text=prefix))
  AND CASE p_action
   WHEN 'read' THEN true
   WHEN 'upload' THEN
    (prefix='pre-cadastro' AND NOT EXISTS(SELECT 1 FROM pontal_ronda.caretaker_accounts WHERE revoked_at IS NULL))
    OR EXISTS(SELECT 1 FROM pontal_ronda.caretaker_accounts a WHERE a.user_id::text=prefix AND a.revoked_at IS NULL)
   WHEN 'delete' THEN NOT EXISTS(SELECT 1 FROM pontal_ronda.caretaker_profiles p
      WHERE p_path IN(p.photo_path,p.front_path,p.back_path))
   ELSE false END
 FROM candidate;
$$;

CREATE OR REPLACE FUNCTION public.pontal_save_caretaker_profile(p_user uuid,p_name text,p_batch uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous pontal_ronda.caretaker_profiles%ROWTYPE;
 active_user uuid;
 prefix text:=coalesce(p_user::text,'pre-cadastro')||'/'||p_batch::text;
 full_name text:=btrim(coalesce(p_name,''));
 photo text; front text; back text;
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 IF char_length(full_name) NOT BETWEEN 3 AND 160 OR full_name !~ '[^[:space:]]+[[:space:]]+[^[:space:]]+'
 THEN RAISE EXCEPTION 'Informe o nome completo do caseiro'; END IF;
 PERFORM pg_advisory_xact_lock(175471,41);
 SELECT user_id INTO active_user FROM pontal_ronda.caretaker_accounts WHERE revoked_at IS NULL;
 IF active_user IS DISTINCT FROM p_user THEN RAISE EXCEPTION 'A conta do caseiro mudou. Reabra o cadastro'; END IF;

 SELECT * INTO previous FROM pontal_ronda.caretaker_profiles WHERE user_id IS NOT DISTINCT FROM p_user;
 SELECT coalesce(max(name) FILTER (WHERE name=prefix||'-foto.jpg'),previous.photo_path),
        coalesce(max(name) FILTER (WHERE name=prefix||'-frente.jpg'),previous.front_path),
        coalesce(max(name) FILTER (WHERE name=prefix||'-verso.jpg'),previous.back_path)
 INTO photo,front,back FROM storage.objects
 WHERE bucket_id='pontal-caretaker-documents' AND name IN(prefix||'-foto.jpg',prefix||'-frente.jpg',prefix||'-verso.jpg');

 INSERT INTO pontal_ronda.caretaker_profiles(user_id,full_name,photo_path,front_path,back_path,updated_by)
 VALUES(p_user,full_name,photo,front,back,auth.uid())
 ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name,photo_path=excluded.photo_path,
  front_path=excluded.front_path,back_path=excluded.back_path,updated_by=excluded.updated_by,updated_at=now();
 RETURN jsonb_build_object('photo_path',photo,'front_path',front,'back_path',back,
  'replaced_paths',(SELECT coalesce(jsonb_agg(path),'[]') FROM unnest(ARRAY[previous.photo_path,previous.front_path,previous.back_path]) AS old_file(path)
    WHERE path IS NOT NULL AND path IS DISTINCT FROM photo AND path IS DISTINCT FROM front AND path IS DISTINCT FROM back));
END $$;

NOTIFY pgrst,'reload schema';
COMMIT;
