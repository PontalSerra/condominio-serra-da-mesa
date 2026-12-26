-- Requer 20261220122000_vida_pontal_fotos_comentarios.sql.
-- Somente o ramo de Achados e perdidos muda. Preserva a função instalada,
-- inclusive autorizações, versão, recursos guardados, privilégios e RLS.
-- Para reverter, execute uma cópia com reverter = true.
-- Nenhuma linha ou foto é alterada pela migração ou pela reversão.
DO $foto$
DECLARE
 reverter CONSTANT boolean:=false;
 assinatura regprocedure:='public.pontal_community_save(uuid,integer,jsonb)'::regprocedure;
 definicao text:=pg_get_functiondef(assinatura);
 anterior text:=$antes$ IF k='achado' THEN
  IF nullif(p_data->>'objeto','') IS NOT NULL THEN
   INSERT INTO public.pontal_community_images(record_id,phase,jpeg) VALUES(p_id,'objeto',p_data->>'objeto')
    ON CONFLICT(record_id,phase) DO UPDATE SET jpeg=excluded.jpeg;
  ELSIF p_data->>'remove_photo'='true' THEN
   DELETE FROM public.pontal_community_images WHERE record_id=p_id AND phase='objeto';
  END IF;
 END IF;$antes$;
 novo text:=$depois$ IF k='achado' THEN
  DECLARE nova_foto text:=nullif(p_data->>'objeto',''); foto text:=nova_foto; imagem bytea;
  BEGIN
   IF p_data->>'remove_photo'='true' THEN
    RAISE EXCEPTION 'A foto é obrigatória. Você pode substituí-la ou excluir o aviso.';
   END IF;
   -- Omissão, nulo ou vazio em versões anteriores mantêm a imagem já salva.
   IF nova_foto IS NULL THEN
    SELECT i.jpeg INTO foto FROM public.pontal_community_images i WHERE i.record_id=rec.id AND i.phase='objeto';
   END IF;
   IF nullif(foto,'') IS NULL THEN
    RAISE EXCEPTION 'Adicione uma foto do objeto para salvar o aviso.';
   END IF;
   -- Mesmo limite do cliente (150 kB), Base64 e marcadores de varredura e fim do JPEG.
   IF octet_length(foto)>200023 OR (length(foto)-23)%4<>0 OR foto !~ '^data:image/jpeg;base64,/9j/[a-zA-Z0-9+/]+={0,2}$' THEN
    RAISE EXCEPTION 'Foto inválida. Escolha outra imagem.';
   END IF;
   imagem:=decode(substr(foto,24),'base64');
   IF position(decode('ffda','hex') IN imagem)=0 OR substr(imagem,length(imagem)-1)<>decode('ffd9','hex') THEN
    RAISE EXCEPTION 'Foto inválida. Escolha outra imagem.';
   END IF;
   IF nova_foto IS NOT NULL THEN
    INSERT INTO public.pontal_community_images(record_id,phase,jpeg) VALUES(p_id,'objeto',foto)
     ON CONFLICT(record_id,phase) DO UPDATE SET jpeg=excluded.jpeg;
   END IF;
  END;
 END IF;$depois$;
 origem text:=CASE WHEN reverter THEN novo ELSE anterior END;
 destino text:=CASE WHEN reverter THEN anterior ELSE novo END;
BEGIN
 IF strpos(definicao,'pontal_guard_067')=0 THEN
  RAISE EXCEPTION 'Confira a instalação dos recursos guardados antes de prosseguir.';
 END IF;
 IF strpos(definicao,destino)>0 THEN RETURN; END IF;
 IF strpos(definicao,origem)=0 THEN
  RAISE EXCEPTION 'Versão inesperada de pontal_community_save. Confira a migração de fotos e comentários.';
 END IF;
 EXECUTE replace(definicao,origem,destino);
END $foto$;
