BEGIN;

-- A escolha de um cargo usa o cadastro confirmado. Somente a administração vê o final do CPF.
CREATE OR REPLACE FUNCTION public.pontal_management_candidates()
RETURNS TABLE(user_id uuid, full_name text, cpf_tail text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT p.user_id, btrim(p.full_name), right(p.cpf,4)
 FROM public.pontal_personal_profiles p JOIN auth.users u ON u.id=p.user_id
 WHERE auth.uid() IS NOT NULL AND public.is_admin() IS TRUE
  AND pontal_ronda.navigation_resident(p.user_id) AND u.email_confirmed_at IS NOT NULL
  AND length(btrim(p.full_name)) BETWEEN 3 AND 160
  AND p.full_name ~ '[^[:space:]]+[[:space:]]+[^[:space:]]+'
  AND p.cpf ~ '^[0-9]{11}$' AND p.cpf<>repeat(left(p.cpf,1),11)
  AND NOT EXISTS(
    SELECT 1 FROM generate_series(9,10) n WHERE
    (SELECT sum((ascii(substr(p.cpf,i,1))-48)*(n+2-i)) FROM generate_series(1,n) i)*10%11%10
       <> ascii(substr(p.cpf,n+1,1))-48
  )
 ORDER BY p.full_name,p.user_id;
$$;
REVOKE ALL ON FUNCTION public.pontal_management_candidates() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_management_candidates() TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_initial_council_save(
  p_seat integer, p_name text, p_revision integer, p_account uuid
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  uid uuid := auth.uid();
  clean_name text;
  duplicate_constraint text;
BEGIN
  IF uid IS NULL OR public.is_admin() IS NOT TRUE THEN
    RAISE EXCEPTION 'Acesso administrativo necessário.' USING ERRCODE = '42501';
  END IF;
  IF p_seat IS NULL OR p_seat NOT BETWEEN 1 AND 3 THEN
    RAISE EXCEPTION 'Escolha uma vaga do Conselho Fiscal.';
  END IF;
  SELECT c.full_name INTO clean_name FROM public.pontal_management_candidates() c WHERE c.user_id=p_account;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selecione uma pessoa cadastrada com nome completo e CPF.';
  END IF;

  IF p_revision IS NULL THEN
    INSERT INTO public.pontal_initial_council_members (seat, full_name, account_id, registered_by, updated_by)
    VALUES (p_seat, clean_name, p_account, uid, uid)
    ON CONFLICT (seat) DO NOTHING;
  ELSE
    UPDATE public.pontal_initial_council_members
    SET full_name = clean_name, account_id = p_account, revision = revision + 1,
        updated_at = now(), updated_by = uid
    WHERE seat = p_seat AND revision = p_revision;
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta vaga foi alterada em outra sessão. Abra Gestão novamente para ver o cadastro atual.';
  END IF;
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS duplicate_constraint = CONSTRAINT_NAME;
  IF duplicate_constraint = 'pontal_initial_council_account_unique' THEN
    RAISE EXCEPTION 'Esta conta já está vinculada a outra vaga do Conselho Fiscal.';
  END IF;
  RAISE EXCEPTION 'Este nome já está cadastrado em outra vaga do Conselho Fiscal.';
END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_record_term(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry uuid; starts date:=(p_data->>'starts_on')::date; ends date:=(p_data->>'ends_on')::date;
 v_kind text:=p_data->>'kind'; names text[]:='{}';accounts uuid[]:='{}';
 lot_id uuid;account_id uuid;lot_number text;syndic_name text;required integer;
BEGIN
 IF auth.uid() IS NULL OR public.is_admin() IS NOT TRUE THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 IF v_kind IS NULL OR v_kind NOT IN('syndic','council') THEN RAISE EXCEPTION 'Escolha síndico ou Conselho Fiscal';END IF;
 IF starts IS NULL OR ends IS NULL OR extract(month FROM starts)<>1 OR extract(day FROM starts)<>1
  OR ends<>(starts+interval '2 years')::date THEN RAISE EXCEPTION 'Posse em 1º de janeiro, com mandato de dois anos';END IF;
 IF coalesce(length(trim(p_data->>'minutes_ref')),0) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Informe a ata de eleição';END IF;
 PERFORM pg_advisory_xact_lock(175471,38);
 IF EXISTS(SELECT 1 FROM public.pontal_management_terms t WHERE t.kind=v_kind AND t.starts_on<ends AND t.ends_on>starts) THEN
  RAISE EXCEPTION 'Já existe mandato desse órgão nesse intervalo';END IF;
 IF EXISTS(SELECT 1 FROM public.pontal_management_terms t WHERE t.kind IN('syndic','council')
  AND (mod(extract(year FROM t.starts_on)::integer-extract(year FROM starts)::integer,2)=0)<>(t.kind=v_kind)) THEN
  RAISE EXCEPTION 'Síndico e Conselho Fiscal devem tomar posse em anos alternados';END IF;
 IF v_kind='council' THEN
  accounts:=ARRAY[nullif(p_data->>'account_1','')::uuid,nullif(p_data->>'account_2','')::uuid,nullif(p_data->>'account_3','')::uuid];
  required:=nullif(p_data->>'approval_required','')::integer;
  IF required IS NULL OR required NOT BETWEEN 1 AND 3 THEN RAISE EXCEPTION 'Informe o mínimo de aprovações do Conselho';END IF;
  IF (SELECT count(DISTINCT id) FROM unnest(accounts) id)<>3 THEN
    RAISE EXCEPTION 'Selecione três conselheiros distintos.';
  END IF;
  SELECT array_agg(c.full_name ORDER BY a.seat) INTO names
    FROM unnest(accounts) WITH ORDINALITY a(id,seat)
    JOIN public.pontal_management_candidates() c ON c.user_id=a.id;
  IF cardinality(names) IS DISTINCT FROM 3 THEN
    RAISE EXCEPTION 'Escolha três pessoas cadastradas com nome completo e CPF.';
  END IF;
 ELSE
  lot_id:=nullif(p_data->>'syndic_lot_id','')::uuid;account_id:=nullif(p_data->>'syndic_account_id','')::uuid;
  SELECT c.full_name INTO syndic_name FROM public.pontal_management_candidates() c WHERE c.user_id=account_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Escolha um síndico cadastrado com nome completo e CPF.';END IF;
  LOCK TABLE public.owners,public.lots,public.lot_access,public.financial_links,public.owner_members IN SHARE MODE;
  SELECT l.number INTO lot_number FROM public.lots l WHERE l.id=lot_id AND EXISTS(
   SELECT 1 FROM auth.users u WHERE u.id=account_id AND u.email_confirmed_at IS NOT NULL AND EXISTS(
    SELECT 1 FROM public.owners o WHERE o.active
     AND(o.login_user_id=u.id OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=u.id))
     AND(l.owner_id=o.id OR EXISTS(SELECT 1 FROM public.lot_access a WHERE a.lot_id=l.id AND a.owner_id=o.id)
      OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=o.id))));
  IF NOT FOUND THEN RAISE EXCEPTION 'Selecione uma conta confirmada vinculada ao lote do síndico';END IF;
 END IF;
 INSERT INTO public.pontal_management_terms(kind,starts_on,ends_on,syndic,syndic_lot_id,syndic_account_id,syndic_lot_number,
  council,council_accounts,approval_required,minutes_ref,created_by)
 VALUES(v_kind,starts,ends,syndic_name,lot_id,account_id,lot_number,names,accounts,required,trim(p_data->>'minutes_ref'),auth.uid()) RETURNING id INTO entry;
 RETURN entry;
END $$;

-- Cargos de identificação da gestão não concedem acesso, voto ou poderes financeiros.
CREATE TABLE IF NOT EXISTS public.pontal_board_posts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 60),
 deputy boolean NOT NULL DEFAULT false,
 account_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 revision integer NOT NULL DEFAULT 1,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS pontal_board_title ON public.pontal_board_posts
 (translate(lower(title),'áàãâéêíóõôúç','aaaaeeiooouc'));
CREATE UNIQUE INDEX IF NOT EXISTS pontal_one_deputy ON public.pontal_board_posts(deputy) WHERE deputy;
CREATE TABLE IF NOT EXISTS public.pontal_board_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 changed_at timestamptz NOT NULL DEFAULT now(),
 changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 previous_entry jsonb, new_entry jsonb NOT NULL
);
ALTER TABLE public.pontal_board_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_board_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_board_posts, public.pontal_board_history FROM PUBLIC,anon,authenticated;
INSERT INTO public.pontal_board_posts(title,deputy) VALUES('Subsíndico',true) ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.pontal_board_post_save(p_id uuid,p_revision integer,p_title text,p_account uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 uid uuid:=auth.uid();
 label text:=btrim(regexp_replace(p_title,'[[:space:]]+',' ','g'));
 before_row public.pontal_board_posts;
 after_row public.pontal_board_posts;
BEGIN
 IF uid IS NULL OR public.is_admin() IS NOT TRUE THEN
   RAISE EXCEPTION 'Acesso administrativo necessário.' USING ERRCODE='42501';
 END IF;
 IF p_id IS NOT NULL THEN
   SELECT * INTO before_row FROM public.pontal_board_posts WHERE id=p_id FOR UPDATE;
   IF NOT FOUND OR before_row.revision IS DISTINCT FROM p_revision THEN
     RAISE EXCEPTION 'O cargo mudou. Reabra Gestão para atualizar.';
   END IF;
   IF before_row.deputy THEN label:=before_row.title; END IF;
 END IF;
 IF label IS NULL OR char_length(label) NOT BETWEEN 2 AND 60 OR label !~ '[[:alpha:]]' THEN
   RAISE EXCEPTION 'Informe o nome do cargo.';
 END IF;
 IF before_row.deputy IS NOT TRUE AND
   regexp_replace(translate(lower(label),'áàãâéêíóõôúç','aaaaeeiooouc'),'[^a-z]','','g')
     ~ '^((sub)?sindic[oa]|conselhofiscal|conselheir[oa]s?(fisc(al|ais))?)$' THEN
   RAISE EXCEPTION 'Use a seção própria deste cargo.';
 END IF;
 IF p_account IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.pontal_management_candidates() c WHERE c.user_id=p_account) THEN
   RAISE EXCEPTION 'Selecione uma pessoa cadastrada com nome completo e CPF.';
 END IF;
 IF p_id IS NULL THEN
   INSERT INTO public.pontal_board_posts(title,account_id,updated_by) VALUES(label,p_account,uid) RETURNING * INTO after_row;
 ELSE
   UPDATE public.pontal_board_posts SET title=label,account_id=p_account,revision=revision+1,updated_at=now(),updated_by=uid
    WHERE id=p_id RETURNING * INTO after_row;
 END IF;
 INSERT INTO public.pontal_board_history(changed_by,previous_entry,new_entry)
 VALUES(uid,CASE WHEN p_id IS NOT NULL THEN to_jsonb(before_row) END,to_jsonb(after_row));
 RETURN after_row.id;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Este cargo já está cadastrado.';
END;
$$;
REVOKE ALL ON FUNCTION public.pontal_board_post_save(uuid,integer,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_board_post_save(uuid,integer,text,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_initial_council_read() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
  uid uuid := auth.uid();
  manager boolean := public.is_admin() IS TRUE;
BEGIN
  IF uid IS NULL OR NOT (manager OR public.pontal_has_my_area() OR EXISTS (
    SELECT 1 FROM public.pontal_electorate e WHERE e.voter_id = uid
  )) THEN
    RETURN '{}'::jsonb;
  END IF;

  RETURN jsonb_build_object(
    'manager', manager,
    'portrait_linking', manager,
    'posts', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id',b.id,'title',b.title,'deputy',b.deputy,'name',p.full_name)
        || CASE WHEN manager THEN jsonb_build_object('account_id',b.account_id,'revision',b.revision)
           ELSE '{}'::jsonb END ORDER BY b.deputy DESC,b.title)
      FROM public.pontal_board_posts b LEFT JOIN public.pontal_personal_profiles p ON p.user_id=b.account_id
    ),'[]'::jsonb),
    'members', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object('seat', seat, 'name', full_name)
        || CASE WHEN manager THEN jsonb_build_object('revision', revision, 'account_id', account_id)
           ELSE '{}'::jsonb END ORDER BY seat
      )
      FROM public.pontal_initial_council_members
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_management_portraits()
RETURNS TABLE (person_key text, photo_path text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  WITH assignments AS (
    SELECT 'post:' || b.id AS person_key, b.account_id FROM public.pontal_board_posts b
    UNION ALL
    SELECT 'initial:' || c.seat AS person_key, c.account_id
    FROM public.pontal_initial_council_members c
    UNION ALL
    SELECT 'term:' || t.id || ':0', t.syndic_account_id
    FROM public.pontal_management_terms t WHERE t.kind <> 'council'
    UNION ALL
    SELECT 'term:' || t.id || ':' || member.seat, member.account_id
    FROM public.pontal_management_terms t
    CROSS JOIN LATERAL unnest(t.council_accounts) WITH ORDINALITY AS member(account_id, seat)
    WHERE t.kind <> 'syndic'
  )
  SELECT a.person_key, p.photo_path
  FROM assignments a JOIN public.pontal_personal_profiles p ON p.user_id = a.account_id
  WHERE auth.uid() IS NOT NULL AND (
    public.is_admin() OR public.pontal_has_my_area() OR EXISTS (
      SELECT 1 FROM public.pontal_electorate e WHERE e.voter_id = auth.uid()
    )
  ) AND p.photo_path IS NOT NULL AND public.pontal_portrait_permission(p.photo_path, 'read');
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
