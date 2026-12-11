BEGIN;

CREATE OR REPLACE FUNCTION public.pontal_aniversariantes_mes()
RETURNS TABLE(nome text,dia integer,mes integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH membros AS (
  SELECT login_user_id AS usuario FROM public.owners WHERE active
  UNION SELECT m.user_id FROM public.owner_members m JOIN public.owners o ON o.id=m.owner_id WHERE o.active
 )
 SELECT trim(p.full_name),extract(day FROM p.birth_date)::int,extract(month FROM p.birth_date)::int
 FROM membros m JOIN public.pontal_personal_profiles p ON p.user_id=m.usuario
 WHERE (public.is_admin() OR public.pontal_has_my_area())
 AND extract(month FROM p.birth_date)=extract(month FROM now() AT TIME ZONE 'America/Sao_Paulo')
 AND nullif(trim(p.full_name),'') IS NOT NULL
 ORDER BY 2,1;
$$;

CREATE OR REPLACE FUNCTION public.pontal_finance_due_date(p_id uuid,p_previous date,p_due date)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry public.finance_entries;
BEGIN
 IF public.is_admin() IS NOT TRUE THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 SELECT * INTO entry FROM public.finance_entries WHERE id=p_id AND direction='payable' FOR UPDATE;
 IF NOT FOUND OR entry.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Conta a pagar indisponível'; END IF;
 IF p_due IS NULL OR p_due<entry.issued_on THEN RAISE EXCEPTION 'O vencimento deve ser igual ou posterior à emissão'; END IF;
 IF p_due=entry.due_on THEN RETURN; END IF;
 IF p_previous IS DISTINCT FROM entry.due_on THEN RAISE EXCEPTION 'O vencimento mudou. Reabra a conta e confira a nova data.'; END IF;
 UPDATE public.finance_entries SET due_on=p_due WHERE id=p_id;
END $$;

REVOKE ALL ON FUNCTION public.pontal_aniversariantes_mes(),public.pontal_finance_due_date(uuid,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_aniversariantes_mes(),public.pontal_finance_due_date(uuid,date,date) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
