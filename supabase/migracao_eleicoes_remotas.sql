-- Aplicar depois de migracao_eleicoes_oficiais.sql.
BEGIN;
ALTER TABLE public.pontal_official_elections ADD COLUMN IF NOT EXISTS remote_vote boolean NOT NULL DEFAULT false;

-- Uma linha por titular habilitado. Guarda somente a participação.
CREATE TABLE IF NOT EXISTS public.pontal_remote_election_seats (
 election_id uuid NOT NULL REFERENCES public.pontal_official_elections(id),
 owner_id uuid NOT NULL REFERENCES public.owners(id),
 voted_at timestamptz,
 voted_by uuid,
 CHECK ((voted_at IS NULL) = (voted_by IS NULL)),
 PRIMARY KEY(election_id,owner_id)
);
ALTER TABLE public.pontal_remote_election_seats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_remote_election_seats FROM PUBLIC, anon, authenticated;

-- Vínculo designado para voto. Ser familiar ou pagador, por si só, não autoriza votar.
CREATE OR REPLACE VIEW public.pontal_remote_voter_registry AS
 SELECT o.id AS owner_id,o.name,u.id AS voter_id
 FROM public.owners o
 LEFT JOIN auth.users u ON u.id=coalesce(o.voting_contact_user_id,o.login_user_id)
  AND u.email_confirmed_at IS NOT NULL
  AND (u.id=o.login_user_id OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=u.id))
 WHERE o.active AND (EXISTS(SELECT 1 FROM public.lots l WHERE l.owner_id=o.id)
  OR EXISTS(SELECT 1 FROM public.lot_access a WHERE a.owner_id=o.id)
  OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.owner_id=o.id));
REVOKE ALL ON public.pontal_remote_voter_registry FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.pontal_remote_election_roster()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.pontal_election_pilot_access() THEN RAISE EXCEPTION 'Acesso exclusivo da gestão eleitoral.'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',owner_id,'name',name,'ready',voter_id IS NOT NULL) ORDER BY name,owner_id),'[]')
  FROM public.pontal_remote_voter_registry);
END $$;

-- Preserva a apuração, as candidaturas, a aclamação e as urnas antigas em andamento.
DO $$BEGIN
 IF to_regprocedure('public.pontal_election_manage_before_remote(text,uuid,jsonb)') IS NULL THEN
  ALTER FUNCTION public.pontal_official_election_manage(text,uuid,jsonb) RENAME TO pontal_election_manage_before_remote;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.pontal_election_manage_before_remote(text,uuid,jsonb) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_official_election_manage(p_action text,p_id uuid,p_data jsonb DEFAULT '{}'::jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.pontal_official_elections; seats uuid[]; finish timestamptz; rules text; enrolled integer; present_count integer;
BEGIN
 IF NOT public.pontal_election_pilot_access() THEN RAISE EXCEPTION 'Acesso exclusivo da gestão eleitoral.'; END IF;
 IF p_action='open' THEN RAISE EXCEPTION 'Atualize o aplicativo para abrir a votação a distância.'; END IF;
 IF p_action IS DISTINCT FROM 'open_remote' THEN
  RETURN public.pontal_election_manage_before_remote(p_action,p_id,p_data);
 END IF;
 SELECT * INTO e FROM public.pontal_official_elections WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR e.state<>'draft' OR NOT public.pontal_official_election_rules_ready()
  OR e.applications_end>clock_timestamp() OR cardinality(e.candidates)<(CASE WHEN e.office='syndic' THEN 1 ELSE 3 END)
  OR EXISTS(SELECT 1 FROM public.pontal_official_election_applications WHERE election_id=p_id AND status='pending')
 THEN RAISE EXCEPTION 'Confira o Estatuto, as candidaturas e o prazo de inscrição.'; END IF;
 finish:=(p_data->>'vote_ends_at')::timestamptz;
 present_count:=(p_data->>'present')::integer;
 rules:=nullif(btrim(p_data->>'rules_ref'),'');
 SELECT array_agg(value::uuid) INTO seats FROM jsonb_array_elements_text(p_data->'owner_ids');
 IF coalesce(cardinality(seats),0)<e.minimum_present OR present_count IS NULL
  OR present_count NOT BETWEEN e.minimum_present AND cardinality(seats) OR rules IS NULL OR finish IS NULL OR finish<=clock_timestamp()
  OR p_data->>'assembly_confirmed' IS DISTINCT FROM 'yes'
 THEN RAISE EXCEPTION 'Confira os participantes habilitados, o quórum, o prazo e a convocação.'; END IF;
 INSERT INTO public.pontal_remote_election_seats(election_id,owner_id)
 SELECT p_id,owner_id FROM public.pontal_remote_voter_registry WHERE owner_id=ANY(seats) AND voter_id IS NOT NULL;
 GET DIAGNOSTICS enrolled=ROW_COUNT;
 IF enrolled<>cardinality(seats) THEN RAISE EXCEPTION 'A lista de eleitores mudou. Confira os vínculos antes de abrir.'; END IF;
 UPDATE public.pontal_official_elections SET state='open',remote_vote=true,vote_ends_at=finish,
  totals=array_fill(0,ARRAY[cardinality(candidates)]),
  result=jsonb_build_object('rules_ref',rules,'present',present_count,'assembly_day',(now() AT TIME ZONE 'America/Sao_Paulo')::date)
 WHERE id=p_id;
 RETURN p_id;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_remote_election_cast(p_id uuid,p_owner uuid,p_choices integer[])
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.pontal_official_elections; seat public.pontal_remote_election_seats; picked integer; uid uuid:=auth.uid();
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta do Pontal.'; END IF;
 SELECT * INTO e FROM public.pontal_official_elections WHERE id=p_id AND remote_vote FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Urna indisponível.'; END IF;
 SELECT * INTO seat FROM public.pontal_remote_election_seats WHERE election_id=p_id AND owner_id=p_owner;
 IF NOT FOUND THEN RAISE EXCEPTION 'Voto indisponível para este cadastro.'; END IF;
 IF seat.voted_by=uid THEN RETURN true; END IF;
 PERFORM 1 FROM public.owners WHERE id=p_owner FOR SHARE;
 IF NOT EXISTS(SELECT 1 FROM public.pontal_remote_voter_registry WHERE owner_id=p_owner AND voter_id=uid)
 THEN RAISE EXCEPTION 'Voto indisponível para este cadastro.'; END IF;
 IF seat.voted_at IS NOT NULL THEN RETURN true; END IF;
 IF e.state<>'open' OR e.vote_ends_at<=clock_timestamp() THEN RAISE EXCEPTION 'O prazo da votação terminou.'; END IF;
 IF p_choices IS NULL OR coalesce(array_ndims(p_choices),1)<>1
  OR cardinality(p_choices)>(CASE WHEN e.office='syndic' THEN 1 ELSE 3 END)
  OR cardinality(p_choices)<>(SELECT count(DISTINCT n) FROM unnest(p_choices) n)
  OR EXISTS(SELECT 1 FROM unnest(p_choices) n WHERE n NOT BETWEEN 1 AND cardinality(e.candidates))
 THEN RAISE EXCEPTION 'Confira as opções da cédula.'; END IF;
 FOREACH picked IN ARRAY p_choices LOOP e.totals[picked]:=e.totals[picked]+1; END LOOP;
 UPDATE public.pontal_remote_election_seats SET voted_at=clock_timestamp(),voted_by=uid
 WHERE election_id=p_id AND owner_id=p_owner;
 UPDATE public.pontal_official_elections SET totals=e.totals,ballots=ballots+1,
  blank=blank+CASE WHEN cardinality(p_choices)=0 THEN 1 ELSE 0 END WHERE id=p_id;
 RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_official_elections_read()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
 WITH viewer AS (
   SELECT public.pontal_election_pilot_access() AS manager,
    EXISTS (SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id)) AS resident
 )
 SELECT jsonb_build_object(
   'manager', v.manager,
   'rules_ready', v.manager AND public.pontal_official_election_rules_ready(),
   'elections', coalesce((SELECT jsonb_agg(
     (to_jsonb(e)-'totals'-'blank'-'ballots'-'issuance_digest')||jsonb_build_object(
      'my_seats',coalesce((SELECT jsonb_agg(jsonb_build_object('owner_id',s.owner_id,'name',o.name,'voted',s.voted_at IS NOT NULL) ORDER BY o.name)
       FROM public.pontal_remote_election_seats s JOIN public.owners o ON o.id=s.owner_id
       LEFT JOIN public.pontal_remote_voter_registry vreg ON vreg.owner_id=s.owner_id
       WHERE s.election_id=e.id AND (s.voted_by=auth.uid() OR vreg.voter_id=auth.uid())),'[]'::jsonb),
      'applications',coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'status',a.status,'review_note',a.review_note))
       FROM public.pontal_official_election_applications a WHERE a.election_id=e.id
        AND (v.manager OR EXISTS(SELECT 1 FROM public.owners o WHERE o.id=a.owner_id AND o.login_user_id=auth.uid()))),'[]'::jsonb)
      ) ORDER BY e.applications_end DESC
   ) FROM public.pontal_official_elections e WHERE v.manager OR (v.resident AND
     (e.state='closed' OR (e.remote_vote AND e.state='open') OR (e.state='draft' AND e.applications_opened_at IS NOT NULL)))), '[]'::jsonb)
 ) FROM viewer v;
$$;

REVOKE ALL ON FUNCTION public.pontal_remote_election_roster(),public.pontal_remote_election_cast(uuid,uuid,integer[]),
 public.pontal_official_election_manage(text,uuid,jsonb),public.pontal_official_elections_read() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pontal_remote_election_roster(),public.pontal_remote_election_cast(uuid,uuid,integer[]),
 public.pontal_official_election_manage(text,uuid,jsonb),public.pontal_official_elections_read() TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
