BEGIN;

-- O bucket continua privado. Moradores vinculados podem ver a foto atual
-- de outra conta ativa nas listas de pessoas e nos avisos de navegação.
CREATE OR REPLACE FUNCTION public.pontal_portrait_permission(p_path text,p_action text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND CASE p_action
 WHEN 'read' THEN EXISTS(SELECT 1 FROM public.pontal_personal_profiles p WHERE p.photo_path=p_path
  AND (p.user_id=auth.uid() OR (pontal_ronda.navigation_resident(p.user_id)
    AND (public.is_admin() OR pontal_ronda.navigation_resident(auth.uid())))))
 WHEN 'upload' THEN split_part(p_path,'/',1)=auth.uid()::text AND p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
  AND EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id))
 WHEN 'delete' THEN split_part(p_path,'/',1)=auth.uid()::text AND NOT EXISTS(SELECT 1 FROM public.pontal_personal_profiles p WHERE p.photo_path=p_path)
 ELSE false END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_navigation_read(p_contacts boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid();
BEGIN
 IF NOT public.pontal_can_refer_professionals() THEN RAISE EXCEPTION 'Acesso reservado aos moradores'; END IF;
 RETURN jsonb_build_object(
 'accepts_alerts',EXISTS(SELECT 1 FROM pontal_ronda.navigation_contacts WHERE user_id=uid),
 'contacts',CASE WHEN p_contacts THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.user_id,'name',p.full_name,'photo_path',p.photo_path) ORDER BY p.full_name, p.user_id)
  FROM public.pontal_personal_profiles p WHERE p.user_id<>uid AND pontal_ronda.navigation_resident(p.user_id)),'[]') ELSE '[]'::jsonb END,
 'plans',coalesce((SELECT jsonb_agg(jsonb_build_object('id',n.id,'vessel',n.vessel,'destination',n.destination,'aboard',n.aboard,
  'departed_at',n.departed_at,'expected_at',n.expected_at,'returned_at',n.returned_at,'owner',p.full_name,'photo_path',p.photo_path,'mine',n.user_id=uid,
  'recipients',CASE WHEN n.user_id=uid THEN coalesce((
    SELECT jsonb_agg(jsonb_build_object('name',contact.full_name,'photo_path',contact.photo_path) ORDER BY contact.full_name, contact.user_id)
    FROM pontal_ronda.navigation_recipients recipient
    JOIN public.pontal_personal_profiles contact ON contact.user_id=recipient.user_id
    WHERE recipient.plan_id=n.id AND pontal_ronda.navigation_resident(recipient.user_id)
  ),'[]'::jsonb) ELSE '[]'::jsonb END,
  'late',n.returned_at IS NULL AND n.expected_at<=now()) ORDER BY n.departed_at DESC)
  FROM pontal_ronda.navigation_plans n LEFT JOIN public.pontal_personal_profiles p ON p.user_id=n.user_id
  WHERE (n.user_id=uid OR (n.expected_at<=coalesce(n.returned_at,now()) AND
   (public.is_admin() OR EXISTS(SELECT 1 FROM pontal_ronda.navigation_recipients r WHERE r.plan_id=n.id AND r.user_id=uid))))
    AND (n.returned_at IS NULL OR n.returned_at>=now()-interval '1 day')),'[]'));
END $$;

-- Retorna a foto ao lado das contas que o cadastro já tem permissão para consultar.
DO $$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.pontal_my_ownerships()'::regprocedure) INTO definition;
 IF position($photo$'photo_path',p.photo_path$photo$ IN definition)=0 THEN
  definition:=replace(definition,$from$'phone',p.phone,$from$,$to$'phone',p.phone,'photo_path',p.photo_path,$to$);
  IF position($photo$'photo_path',p.photo_path$photo$ IN definition)=0 THEN RAISE EXCEPTION 'Estrutura do cadastro incompatível'; END IF;
  EXECUTE definition;
 END IF;
END $$;

-- As imagens do documento ficam fora do bucket de retratos.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('pontal-identity-documents','pontal-identity-documents',false,2097152,ARRAY['image/jpeg'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

CREATE SCHEMA IF NOT EXISTS pontal_private;
CREATE TABLE IF NOT EXISTS pontal_private.identity_documents(
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 batch uuid NOT NULL,
 submitted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE pontal_private.identity_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_private.identity_documents FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_identity_documents(p_user uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); target uuid:=coalesce(p_user,uid); result jsonb;
BEGIN
 IF uid IS NULL OR (target<>uid AND NOT public.is_admin()) THEN
  RAISE EXCEPTION 'Acesso restrito ao cadastro autorizado' USING ERRCODE='42501';
 END IF;
 SELECT jsonb_build_object('front',target::text||'/'||batch::text||'-frente.jpg',
  'back',target::text||'/'||batch::text||'-verso.jpg') INTO result
 FROM pontal_private.identity_documents WHERE user_id=target;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_identity_storage_allowed(p_path text,p_action text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND CASE p_action
 WHEN 'read' THEN split_part(p_path,'/',1)=auth.uid()::text OR (public.is_admin() AND EXISTS(
  SELECT 1 FROM pontal_private.identity_documents d
  WHERE p_path IN (d.user_id::text||'/'||d.batch::text||'-frente.jpg',d.user_id::text||'/'||d.batch::text||'-verso.jpg')))
 WHEN 'upload' THEN split_part(p_path,'/',1)=auth.uid()::text AND p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}-(frente|verso)[.]jpg$'
  AND pontal_ronda.navigation_resident(auth.uid()) AND NOT EXISTS(
   SELECT 1 FROM pontal_private.identity_documents WHERE user_id=auth.uid())
 WHEN 'delete' THEN split_part(p_path,'/',1)=auth.uid()::text AND NOT EXISTS(
  SELECT 1 FROM pontal_private.identity_documents d WHERE d.user_id=auth.uid()
  AND p_path IN (d.user_id::text||'/'||d.batch::text||'-frente.jpg',d.user_id::text||'/'||d.batch::text||'-verso.jpg'))
 ELSE false END;
$$;

DROP POLICY IF EXISTS pontal_identity_read ON storage.objects;
CREATE POLICY pontal_identity_read ON storage.objects FOR SELECT TO authenticated USING(
 bucket_id='pontal-identity-documents' AND public.pontal_identity_storage_allowed(name,'read'));
DROP POLICY IF EXISTS pontal_identity_upload ON storage.objects;
CREATE POLICY pontal_identity_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK(
 bucket_id='pontal-identity-documents' AND public.pontal_identity_storage_allowed(name,'upload'));
DROP POLICY IF EXISTS pontal_identity_cleanup ON storage.objects;
CREATE POLICY pontal_identity_cleanup ON storage.objects FOR DELETE TO authenticated USING(
 bucket_id='pontal-identity-documents' AND public.pontal_identity_storage_allowed(name,'delete'));

CREATE OR REPLACE FUNCTION public.pontal_save_identity_documents(p_batch uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); prefix text:=uid::text||'/'||p_batch::text;
BEGIN
 IF uid IS NULL OR NOT pontal_ronda.navigation_resident(uid) OR NOT EXISTS(
  SELECT 1 FROM public.pontal_personal_profiles p WHERE p.user_id=uid AND p.photo_path IS NOT NULL
 ) THEN RAISE EXCEPTION 'Complete seus dados e a selfie primeiro' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pontal_private.identity_documents WHERE user_id=uid) THEN
  IF p_batch IS NULL OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='pontal-identity-documents' AND name=prefix||'-frente.jpg')
   OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='pontal-identity-documents' AND name=prefix||'-verso.jpg')
  THEN RAISE EXCEPTION 'Envie as fotos da frente e do verso da carteira de identidade'; END IF;
  INSERT INTO pontal_private.identity_documents(user_id,batch) VALUES(uid,p_batch) ON CONFLICT(user_id) DO NOTHING;
 END IF;
 RETURN public.pontal_identity_documents();
END $$;

REVOKE ALL ON FUNCTION public.pontal_identity_documents(uuid),public.pontal_identity_storage_allowed(text,text),
 public.pontal_save_identity_documents(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_identity_documents(uuid),public.pontal_identity_storage_allowed(text,text),
 public.pontal_save_identity_documents(uuid) TO authenticated;

CREATE TABLE IF NOT EXISTS pontal_private.ranch_names(
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 ranch_name text,
 no_name boolean NOT NULL,
 CHECK((no_name AND ranch_name IS NULL) OR (NOT no_name AND ranch_name IS NOT NULL AND length(trim(ranch_name)) BETWEEN 1 AND 100))
);
ALTER TABLE pontal_private.ranch_names ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_private.ranch_names FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pontal_my_ranch() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('name',ranch_name,'no_name',no_name)
 FROM pontal_private.ranch_names WHERE user_id=auth.uid();
$$;
CREATE OR REPLACE FUNCTION public.pontal_save_ranch(p_name text,p_no_name boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); name text:=nullif(btrim(coalesce(p_name,'')),'');
BEGIN
 IF NOT pontal_ronda.navigation_resident(uid) THEN RAISE EXCEPTION 'Conta de morador sem vínculo ativo'; END IF;
 IF p_no_name IS NULL OR (p_no_name AND name IS NOT NULL) OR (NOT p_no_name AND (name IS NULL OR char_length(name)>100))
 THEN RAISE EXCEPTION 'Informe o nome do rancho ou indique que ele não tem nome específico'; END IF;
 INSERT INTO pontal_private.ranch_names(user_id,ranch_name,no_name)
 VALUES(uid,name,p_no_name) ON CONFLICT(user_id) DO UPDATE SET ranch_name=excluded.ranch_name,no_name=excluded.no_name;
 RETURN public.pontal_my_ranch();
END $$;

-- A listagem de pessoas distingue a idade sem transmitir a data de nascimento.
DO $$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.pontal_my_ownerships()'::regprocedure) INTO definition;
 IF position($flag$'is_minor'$flag$ IN definition)=0 THEN
  definition:=replace(definition,$from$'phone',p.phone,'photo_path',p.photo_path,$from$,
   $to$'phone',p.phone,'list_whatsapp',CASE WHEN p.birth_date<=((now() AT TIME ZONE 'America/Sao_Paulo')::date-interval '18 years')::date THEN p.phone END,
   'is_minor',p.birth_date>((now() AT TIME ZONE 'America/Sao_Paulo')::date-interval '18 years')::date,'photo_path',p.photo_path,$to$);
  IF position($flag$'is_minor'$flag$ IN definition)=0 THEN RAISE EXCEPTION 'Estrutura da lista de pessoas incompatível'; END IF;
  EXECUTE definition;
 END IF;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_save_period_readings(p_period text,p_inputs jsonb,p_readings jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE current_period public.periods; v public.periods;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 SELECT * INTO current_period FROM public.periods WHERE id=p_period AND status='draft' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Selecione uma competência em rascunho'; END IF;
 v:=jsonb_populate_record(current_period,p_inputs);
 IF v.due_date IS NULL OR v.water_divisor<=0 OR v.energy_rate<0 OR v.general_invoice<0 OR v.pump_invoice<0
 OR v.general_prev<0 OR v.pump_prev<0 OR v.caretaker_energy_prev<0 OR v.caretaker_water_prev<0
 OR v.general_curr<v.general_prev OR v.pump_curr<v.pump_prev
 OR v.caretaker_energy_curr<v.caretaker_energy_prev OR v.caretaker_water_curr<v.caretaker_water_prev
 THEN RAISE EXCEPTION 'Confira o período e as leituras gerais'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_populate_recordset(NULL::public.meter_readings,p_readings) r
  WHERE r.period_id IS DISTINCT FROM p_period OR r.energy_prev<0 OR r.energy_curr<0 OR r.water_prev<0 OR r.water_curr<0
   OR r.energy_curr<r.energy_prev OR r.water_curr<r.water_prev)
 THEN RAISE EXCEPTION 'Confira as leituras individuais'; END IF;
 UPDATE public.periods SET due_date=v.due_date,general_reading_date=v.general_reading_date,
  pump_reading_date=v.general_reading_date,caretaker_reading_date=v.general_reading_date,next_reading_date=v.next_reading_date,
  energy_rate=v.energy_rate,general_prev=v.general_prev,general_curr=v.general_curr,general_invoice=v.general_invoice,
  pump_prev=v.pump_prev,pump_curr=v.pump_curr,pump_invoice=v.pump_invoice,pump_inside_general=v.pump_inside_general,
  caretaker_energy_prev=v.caretaker_energy_prev,caretaker_energy_curr=v.caretaker_energy_curr,
  caretaker_water_prev=v.caretaker_water_prev,caretaker_water_curr=v.caretaker_water_curr,
  water_divisor=v.water_divisor,water_unit_confirmed=v.water_unit_confirmed,solar_per_lot=v.solar_per_lot,
  review_flags=v.review_flags,lighting=v.lighting,provision=v.provision,notes=v.notes
 WHERE id=p_period;
 INSERT INTO public.meter_readings(id,owner_id,period_id,energy_prev,energy_curr,water_prev,water_curr)
 SELECT id,owner_id,p_period,energy_prev,energy_curr,water_prev,water_curr
 FROM jsonb_populate_recordset(NULL::public.meter_readings,p_readings)
 ON CONFLICT(period_id,owner_id) DO UPDATE SET energy_prev=excluded.energy_prev,energy_curr=excluded.energy_curr,
 water_prev=excluded.water_prev,water_curr=excluded.water_curr;
END $$;

CREATE TABLE IF NOT EXISTS pontal_private.solar_addenda(
 id uuid PRIMARY KEY,
 amount numeric(13,2) NOT NULL CHECK(amount>0),
 effective_on date NOT NULL,
 reason text NOT NULL,
 participants uuid[] NOT NULL,
 created_by uuid NOT NULL REFERENCES auth.users(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE pontal_private.solar_addenda ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_private.solar_addenda FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pontal_register_solar_addendum(p_id uuid,p_amount numeric,p_date date,p_reason text,p_participants uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE selected uuid[]; n integer; cents bigint; previous pontal_private.solar_addenda;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF p_amount IS NULL OR p_amount<=0 OR p_amount<>round(p_amount,2) OR p_amount>99999999999.99
  OR p_date IS NULL OR p_date>(now() AT TIME ZONE 'America/Sao_Paulo')::date
  OR length(btrim(coalesce(p_reason,''))) NOT BETWEEN 1 AND 240
 THEN RAISE EXCEPTION 'Confira o valor, a data e o motivo'; END IF;
 PERFORM pg_advisory_xact_lock(175471,39);
 SELECT * INTO previous FROM pontal_private.solar_addenda WHERE id=p_id;
 IF FOUND THEN
  IF (previous.amount,previous.effective_on,previous.reason,previous.participants) IS DISTINCT FROM
    (p_amount,p_date,btrim(p_reason),p_participants)
  THEN RAISE EXCEPTION 'Este identificador já pertence a outro adendo'; END IF;
  RETURN;
 END IF;
 LOCK TABLE public.owners,public.solar_participants IN SHARE MODE;
 SELECT array_agg(p.id ORDER BY p.id) INTO selected
 FROM public.solar_participants p JOIN public.owners o ON o.id=p.owner_id WHERE o.active;
 n:=coalesce(cardinality(selected),0);
 IF n=0 OR selected IS DISTINCT FROM p_participants THEN RAISE EXCEPTION 'Atualize a lista de participantes para conferir o rateio'; END IF;
 cents:=(100*p_amount)::bigint;
 INSERT INTO pontal_private.solar_addenda(id,amount,effective_on,reason,participants,created_by)
 VALUES(p_id,p_amount,p_date,btrim(p_reason),selected,auth.uid());
 INSERT INTO public.solar_transactions(participant_id,kind,amount,paid_at,reference,source_key)
 SELECT id,'adjustment',part/100.0,p_date,'Adendo: '||btrim(p_reason),'adendo:'||p_id::text||':'||id::text
 FROM (SELECT id,cents/n+CASE WHEN i<=cents%n THEN 1 ELSE 0 END AS part
  FROM unnest(selected) WITH ORDINALITY AS p(id,i)) allocations WHERE part>0;
END $$;

REVOKE ALL ON FUNCTION public.pontal_my_ranch(),public.pontal_save_ranch(text,boolean),
 public.pontal_save_period_readings(text,jsonb,jsonb),public.pontal_register_solar_addendum(uuid,numeric,date,text,uuid[])
 FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_ranch(),public.pontal_save_ranch(text,boolean),
 public.pontal_save_period_readings(text,jsonb,jsonb),public.pontal_register_solar_addendum(uuid,numeric,date,text,uuid[])
 TO authenticated;

NOTIFY pgrst,'reload schema';
COMMIT;
