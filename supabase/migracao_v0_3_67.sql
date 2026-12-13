-- 132. Sem exclusão de dados. Preserva o filtro de audiência já existente.
DROP POLICY IF EXISTS pontal_recursos_guardados ON public.pontal_community_records;
CREATE POLICY pontal_recursos_guardados ON public.pontal_community_records AS RESTRICTIVE
 FOR SELECT TO authenticated USING (kind IN ('achado','ocorrencia') OR (SELECT public.pontal_minha_conta_tecnica()));

-- A função original continua verificando vínculo, versão, autoria e audiência.
-- Inserir a condição também no servidor para bloquear versões antigas do app.
DO $guard$
DECLARE entry record; definition text; updated text;
BEGIN
 FOR entry IN SELECT * FROM (VALUES
  ('public.pontal_community_save(uuid,integer,jsonb)', $a$IF coalesce(p_data->>'kind','') NOT IN ('achado','ocorrencia') AND NOT public.pontal_minha_conta_tecnica() THEN RAISE EXCEPTION 'Recurso guardado pela administração técnica.' USING ERRCODE='42501'; END IF;$a$),
  ('public.pontal_resident_directory_read()', $b$IF NOT public.pontal_minha_conta_tecnica() THEN RETURN '{}'::jsonb; END IF;$b$),
  ('public.pontal_resident_directory_save(text,boolean,boolean,boolean)', $c$IF p_name IS NOT NULL AND NOT public.pontal_minha_conta_tecnica() THEN RAISE EXCEPTION 'Recurso guardado pela administração técnica.' USING ERRCODE='42501'; END IF;$c$)
 ) AS work(signature,guard_sql) LOOP
  IF to_regprocedure(entry.signature) IS NULL THEN
   IF entry.signature LIKE '%community_save%' THEN RAISE EXCEPTION 'Instale a Comunidade primeiro.'; END IF;
   CONTINUE;
  END IF;
  definition:=pg_get_functiondef(to_regprocedure(entry.signature));
  IF position('pontal_guard_067' IN definition)>0 THEN CONTINUE; END IF;
  updated:=regexp_replace(definition,'[[:<:]]BEGIN[[:>:]]','BEGIN /*pontal_guard_067*/ '||entry.guard_sql||chr(10),'i');
  IF updated=definition THEN RAISE EXCEPTION 'Formato inesperado em %',entry.signature; END IF;
  EXECUTE updated;
 END LOOP;
 -- O Conecta pode não estar instalado em bases locais.
 IF to_regprocedure('pontal_private.conecta_access()') IS NOT NULL THEN
  EXECUTE $q$CREATE OR REPLACE FUNCTION pontal_private.conecta_access() RETURNS boolean
   LANGUAGE sql STABLE SET search_path='' AS $fn$
    SELECT public.pontal_minha_conta_tecnica() IS TRUE AND public.pontal_can_refer_professionals() IS TRUE
   $fn$ $q$;
 END IF;
END
$guard$;
