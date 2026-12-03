BEGIN;

-- A conta do caseiro entra diretamente na coleta. A função antiga fica sem
-- permissão de execução para as contas do aplicativo.
REVOKE EXECUTE ON FUNCTION public.pontal_caretaker_consumption() FROM PUBLIC,anon,authenticated;

CREATE TABLE IF NOT EXISTS pontal_ronda.caretaker_profiles(
 user_id uuid PRIMARY KEY REFERENCES pontal_ronda.caretaker_accounts(user_id) ON DELETE CASCADE,
 full_name text NOT NULL CHECK(char_length(btrim(full_name)) BETWEEN 3 AND 160),
 photo_path text NOT NULL,
 front_path text NOT NULL,
 back_path text NOT NULL,
 updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE pontal_ronda.caretaker_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_ronda.caretaker_profiles FROM PUBLIC,anon,authenticated;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('pontal-caretaker-documents','pontal-caretaker-documents',false,2097152,ARRAY['image/jpeg'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

CREATE OR REPLACE FUNCTION public.pontal_caretaker_file_access(p_path text,p_action text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT pontal_ronda.manager()
 AND p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}-(foto|frente|verso)[.]jpg$'
 AND EXISTS(
  SELECT 1 FROM pontal_ronda.caretaker_accounts a
  WHERE a.user_id::text=split_part(p_path,'/',1)
  AND CASE p_action
   WHEN 'read' THEN true
   WHEN 'upload' THEN a.revoked_at IS NULL
   WHEN 'delete' THEN NOT EXISTS(SELECT 1 FROM pontal_ronda.caretaker_profiles p WHERE p.user_id=a.user_id
      AND p_path IN(p.photo_path,p.front_path,p.back_path))
   ELSE false END);
$$;

DROP POLICY IF EXISTS pontal_caretaker_file_read ON storage.objects;
CREATE POLICY pontal_caretaker_file_read ON storage.objects FOR SELECT TO authenticated
 USING(bucket_id='pontal-caretaker-documents' AND public.pontal_caretaker_file_access(name,'read'));
DROP POLICY IF EXISTS pontal_caretaker_file_upload ON storage.objects;
CREATE POLICY pontal_caretaker_file_upload ON storage.objects FOR INSERT TO authenticated
 WITH CHECK(bucket_id='pontal-caretaker-documents' AND public.pontal_caretaker_file_access(name,'upload'));
DROP POLICY IF EXISTS pontal_caretaker_file_delete ON storage.objects;
CREATE POLICY pontal_caretaker_file_delete ON storage.objects FOR DELETE TO authenticated
 USING(bucket_id='pontal-caretaker-documents' AND public.pontal_caretaker_file_access(name,'delete'));

CREATE OR REPLACE FUNCTION public.pontal_caretaker_profile() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 RETURN (SELECT jsonb_build_object('user_id',a.user_id,'email',u.email,'full_name',p.full_name,
  'photo_path',p.photo_path,'front_path',p.front_path,'back_path',p.back_path)
 FROM pontal_ronda.caretaker_accounts a JOIN auth.users u ON u.id=a.user_id
 LEFT JOIN pontal_ronda.caretaker_profiles p ON p.user_id=a.user_id WHERE a.revoked_at IS NULL);
END $$;

CREATE OR REPLACE FUNCTION public.pontal_save_caretaker_profile(p_user uuid,p_name text,p_batch uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old pontal_ronda.caretaker_profiles%ROWTYPE;
 prefix text:=p_user::text||'/'||p_batch::text;
 full_name text:=btrim(coalesce(p_name,''));
 photo text; front text; back text;
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 IF char_length(full_name) NOT BETWEEN 3 AND 160 OR full_name !~ '[^[:space:]]+[[:space:]]+[^[:space:]]+'
 THEN RAISE EXCEPTION 'Informe o nome completo do caseiro'; END IF;
 PERFORM pg_advisory_xact_lock(175471,41);
 IF NOT EXISTS(SELECT 1 FROM pontal_ronda.caretaker_accounts WHERE user_id=p_user AND revoked_at IS NULL)
 THEN RAISE EXCEPTION 'A conta do caseiro mudou. Reabra o cadastro'; END IF;

 SELECT * INTO old FROM pontal_ronda.caretaker_profiles WHERE user_id=p_user;
 SELECT coalesce(max(name) FILTER (WHERE name=prefix||'-foto.jpg'),old.photo_path),
        coalesce(max(name) FILTER (WHERE name=prefix||'-frente.jpg'),old.front_path),
        coalesce(max(name) FILTER (WHERE name=prefix||'-verso.jpg'),old.back_path)
 INTO photo,front,back FROM storage.objects
 WHERE bucket_id='pontal-caretaker-documents' AND name IN(prefix||'-foto.jpg',prefix||'-frente.jpg',prefix||'-verso.jpg');
 IF photo IS NULL OR front IS NULL OR back IS NULL
 THEN RAISE EXCEPTION 'Inclua a foto de identificação e as duas páginas do documento'; END IF;
 INSERT INTO pontal_ronda.caretaker_profiles(user_id,full_name,photo_path,front_path,back_path,updated_by)
 VALUES(p_user,full_name,photo,front,back,auth.uid())
 ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name,photo_path=excluded.photo_path,
  front_path=excluded.front_path,back_path=excluded.back_path,updated_by=excluded.updated_by,updated_at=now();
 RETURN jsonb_build_object('photo_path',photo,'front_path',front,'back_path',back,
  'replaced_paths',(SELECT coalesce(jsonb_agg(path),'[]') FROM unnest(ARRAY[old.photo_path,old.front_path,old.back_path]) AS old_file(path)
    WHERE path IS NOT NULL AND path NOT IN(photo,front,back)));
END $$;

REVOKE ALL ON FUNCTION public.pontal_caretaker_file_access(text,text),public.pontal_caretaker_profile(),
 public.pontal_save_caretaker_profile(uuid,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_caretaker_file_access(text,text),public.pontal_caretaker_profile(),
 public.pontal_save_caretaker_profile(uuid,text,uuid) TO authenticated;

NOTIFY pgrst,'reload schema';
COMMIT;
