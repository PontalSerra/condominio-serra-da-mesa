-- 0.3.117 / melhoria 178. Consulta comunitária somente da geometria e identificação dos proprietários.
-- O croqui original, seus documentos e os cadastros financeiros permanecem privados.
CREATE FUNCTION pontal_people.lot_map() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE layout jsonb; lots jsonb;
BEGIN
 IF auth.uid() IS NULL OR public.pontal_can_refer_professionals() IS NOT TRUE THEN
  RAISE EXCEPTION 'Mapa disponível apenas para moradores cadastrados e administração.' USING ERRCODE='42501';
 END IF;
 SELECT jsonb_build_object('road',c.lot_map_layout->'plan'->'road',
  'parcels',c.lot_map_layout->'plan'->'parcels',
  'lakeSide',c.lot_map_layout->'plan'->'lakeSide')
 INTO layout
 FROM public.community_items c
 WHERE c.published=false AND c.lot_map_layout IS NOT NULL
   AND c.document_path IS NOT NULL AND c.lot_map_layout->>'path'=c.document_path
   AND jsonb_typeof(c.lot_map_layout->'plan')='object'
 ORDER BY c.updated_at DESC,c.id LIMIT 1;

 WITH associations AS (
  SELECT l.id lot_id,l.owner_id FROM public.lots l
  UNION SELECT a.lot_id,a.owner_id FROM public.lot_access a
 ), named AS (
  SELECT a.lot_id,o.login_user_id AS uid, 'owner:'||o.id::text AS fallback_key,
    coalesce(nullif(btrim(o.name),''),'Proprietário sem nome cadastrado') AS name, 0 AS priority
  FROM associations a JOIN public.owners o ON o.id=a.owner_id AND o.active
  UNION ALL
  SELECT a.lot_id,m.user_id,'member:'||m.user_id::text,
    coalesce(nullif(btrim(p.full_name),''),nullif(btrim(c.full_name),''),'Coproprietário com cadastro pendente'),1
  FROM associations a
  JOIN public.owners o ON o.id=a.owner_id AND o.active
  JOIN public.owner_members m ON m.owner_id=o.id AND m.relationship='co_owner'
  LEFT JOIN public.pontal_personal_profiles p ON p.user_id=m.user_id
  LEFT JOIN LATERAL (
   SELECT full_name FROM public.pontal_owner_contacts c
   WHERE c.owner_id=o.id AND c.relationship='co_owner' AND c.linked_user_id=m.user_id
   ORDER BY c.id LIMIT 1
  ) c ON true
 ), unique_people AS (
  SELECT DISTINCT ON(lot_id,coalesce(uid::text,fallback_key)) lot_id,uid,name,priority
  FROM named ORDER BY lot_id,coalesce(uid::text,fallback_key),priority,name
 ), identified AS (
  SELECT n.lot_id,n.name,n.priority,
    CASE WHEN p.photo_path IS NOT NULL
      AND public.pontal_portrait_permission(p.photo_path,'read')
      AND NOT EXISTS(SELECT 1 FROM pontal_private.resident_directory d WHERE d.user_id=n.uid AND d.share_photo=false)
      THEN p.photo_path END AS photo_path,
    CASE WHEN r.no_name IS NOT TRUE
      AND NOT EXISTS(SELECT 1 FROM pontal_private.resident_directory d WHERE d.user_id=n.uid AND d.share_ranch=false)
      THEN nullif(btrim(r.ranch_name),'') END AS ranch
  FROM unique_people n
  LEFT JOIN public.pontal_personal_profiles p ON p.user_id=n.uid
  LEFT JOIN pontal_private.ranch_names r ON r.user_id=n.uid
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('number',l.number,'people',
    coalesce((SELECT jsonb_agg(jsonb_build_object('name',i.name,'photo_path',i.photo_path,'ranch',i.ranch)
      ORDER BY i.priority,i.name) FROM identified i WHERE i.lot_id=l.id),'[]'::jsonb)
  ) ORDER BY l.number),'[]'::jsonb)
 INTO lots FROM public.lots l;
 RETURN jsonb_build_object('plan',layout,'lots',lots);
END $$;
REVOKE ALL ON FUNCTION pontal_people.lot_map() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION pontal_people.lot_map() TO authenticated;

-- Invólucro invocador público: nenhuma tabela administrativa ou regra de Storage é ampliada.
CREATE FUNCTION public.pontal_resident_lot_map() RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$SELECT pontal_people.lot_map()$$;
REVOKE ALL ON FUNCTION public.pontal_resident_lot_map() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pontal_resident_lot_map() TO authenticated;
