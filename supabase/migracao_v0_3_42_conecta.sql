-- O leitor precisa de vínculo ativo no Pontal. A participação continua sujeita
-- às verificações do cartão voluntário e da idade nas operações já existentes.
CREATE OR REPLACE FUNCTION pontal_private.conecta_access() RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND public.pontal_can_refer_professionals() IS TRUE;
$$;
CREATE OR REPLACE VIEW pontal_private.conecta_identity AS
 SELECT d.user_id,d.display_name,d.share_whatsapp FROM pontal_private.resident_directory d
 UNION ALL
 SELECT p.user_id,p.display_name,false FROM pontal_private.conecta_pilot_users p
 WHERE NOT EXISTS(SELECT FROM pontal_private.resident_directory d WHERE d.user_id=p.user_id);

CREATE OR REPLACE FUNCTION public.pontal_conecta_presence_summary(p_status text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT pontal_private.conecta_access() THEN RAISE EXCEPTION 'Acesso restrito.' USING ERRCODE='42501'; END IF;
 IF p_status IS NULL THEN
  RETURN (SELECT coalesce(jsonb_object_agg(x.status,x.n),'{}'::jsonb) FROM
   (SELECT s.status,count(*) n FROM pontal_private.conecta_presence s JOIN pontal_private.conecta_identity d USING(user_id)
   WHERE s.expires_at>now() AND pontal_private.resident_directory_can_publish(s.user_id) GROUP BY s.status)x);
 END IF;
 IF p_status NOT IN ('here','going','returning') THEN RAISE EXCEPTION 'Situação inválida.'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('name',d.display_name) ORDER BY d.display_name),'[]'::jsonb)
  FROM pontal_private.conecta_presence s JOIN pontal_private.conecta_identity d USING(user_id)
  WHERE s.status=p_status AND s.expires_at>now() AND pontal_private.resident_directory_can_publish(s.user_id));
END $$;
REVOKE ALL ON FUNCTION public.pontal_conecta_presence_summary(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_conecta_presence_summary(text) TO authenticated;
