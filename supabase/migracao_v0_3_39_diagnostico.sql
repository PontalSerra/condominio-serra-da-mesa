CREATE OR REPLACE FUNCTION public.pontal_diagnostico_tecnico()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.pontal_minha_conta_tecnica() THEN RAISE EXCEPTION 'Consulta exclusiva da administração técnica' USING ERRCODE='42501'; END IF;
 WITH linked AS (
   SELECT login_user_id AS id FROM public.owners WHERE active AND login_user_id IS NOT NULL
   UNION SELECT m.user_id FROM public.owner_members m JOIN public.owners o ON o.id=m.owner_id WHERE o.active
 ), registered AS (
   SELECT u.id FROM linked u LEFT JOIN public.pontal_personal_profiles p ON p.user_id=u.id
   LEFT JOIN pontal_private.identity_documents d ON d.user_id=u.id LEFT JOIN pontal_private.ranch_names r ON r.user_id=u.id
   WHERE p.user_id IS NULL OR p.photo_path IS NULL OR p.birth_date IS NULL OR p.address='{}'::jsonb OR d.user_id IS NULL OR r.user_id IS NULL
 ), files AS (SELECT to_jsonb(o)->'metadata'->>'size' AS bytes FROM storage.objects o)
 SELECT jsonb_build_object('linked',(SELECT count(*) FROM linked),'missing_fields',(SELECT count(*) FROM registered),
   'file_bytes',(SELECT coalesce(sum(CASE WHEN bytes ~ '^[0-9]+$' THEN bytes::numeric END),0) FROM files),
   'unknown_sizes',(SELECT count(*) FROM files WHERE bytes IS NULL OR bytes !~ '^[0-9]+$'),
   'checked_at',statement_timestamp()) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pontal_diagnostico_tecnico() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_diagnostico_tecnico() TO authenticated;
