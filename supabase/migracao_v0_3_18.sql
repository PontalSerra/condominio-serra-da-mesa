BEGIN;

ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS manual_billing jsonb;
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS revision_open boolean NOT NULL DEFAULT false;

-- Os IDs das cobranças são mantidos durante e após a retificação. O evento guarda
-- as faturas originais completas; pagamentos, alocações, estornos e comprovantes
-- continuam associados aos mesmos IDs.
CREATE OR REPLACE FUNCTION public.pontal_reopen_revisable_month(p_period text,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.periods; bills jsonb; event_id uuid;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF length(trim(coalesce(p_reason,''))) NOT BETWEEN 10 AND 1000 THEN RAISE EXCEPTION 'Informe o motivo da reabertura'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 SELECT * INTO p FROM public.periods WHERE id=p_period FOR UPDATE;
 IF NOT FOUND OR p.status<>'closed' OR p.closed_at IS NULL THEN RAISE EXCEPTION 'Selecione um mês fechado'; END IF;
 IF EXISTS(SELECT 1 FROM public.periods WHERE id>p_period AND status='closed') OR EXISTS(SELECT 1 FROM public.invoices WHERE period_id>p_period)
 THEN RAISE EXCEPTION 'Há mês posterior fechado. Reabra do mais recente para o mais antigo.'; END IF;
 IF EXISTS(SELECT 1 FROM public.employee_payouts WHERE period_id>=p_period) THEN RAISE EXCEPTION 'Há baixa de provisão registrada para este mês ou depois dele'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY i.id),'[]') INTO bills FROM public.invoices i WHERE i.period_id=p_period;
 IF jsonb_array_length(bills)=0 THEN RAISE EXCEPTION 'Nenhuma fatura emitida neste mês'; END IF;
 INSERT INTO public.month_reopen_events(period_id,reason,reopened_by,old_period,old_invoices)
 VALUES(p_period,trim(p_reason),auth.uid(),to_jsonb(p),bills) RETURNING id INTO event_id;
 PERFORM set_config('pontal.reopening',p_period,true);
 UPDATE public.periods SET status='draft',closed_at=NULL,revision_open=true WHERE id=p_period;
 PERFORM set_config('pontal.reopening','',true);
 RETURN jsonb_build_object('ok',true,'event_id',event_id);
END $$;

CREATE OR REPLACE FUNCTION public.pontal_manual_owners(p_month text)
RETURNS SETOF uuid LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT i.owner_id FROM public.invoices i JOIN public.periods p ON p.id=i.period_id WHERE i.period_id=p_month AND p.revision_open
 UNION ALL
 SELECT o.id FROM public.owners o JOIN public.periods p ON p.id=p_month AND NOT p.revision_open
 WHERE o.active AND (EXISTS(SELECT 1 FROM public.lots l WHERE l.owner_id=o.id)
  OR EXISTS(SELECT 1 FROM public.financial_links l WHERE l.owner_id=o.id));
$$;

CREATE OR REPLACE FUNCTION public.pontal_validate_manual_rows(p_month text,p_rows jsonb) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE row_entry record; value_entry record; expected integer;
 fields text[]:=ARRAY['energy','water','fee','salary','caretakerUtilities','lighting','provision13','vacation','legacyExtra','solar'];
BEGIN
 IF jsonb_typeof(p_rows) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Planilha manual inválida'; END IF;
 SELECT count(*) INTO expected FROM public.pontal_manual_owners(p_month);
 IF expected=0 OR expected<>(SELECT count(*) FROM jsonb_object_keys(p_rows)) THEN RAISE EXCEPTION 'Preencha todos os responsáveis da competência'; END IF;
 FOR row_entry IN SELECT key,value FROM jsonb_each(p_rows) LOOP
  IF NOT EXISTS(SELECT 1 FROM public.pontal_manual_owners(p_month) u WHERE u::text=row_entry.key)
    OR jsonb_typeof(row_entry.value) IS DISTINCT FROM 'object' OR NOT(row_entry.value ?& fields)
    OR (SELECT count(*) FROM jsonb_object_keys(row_entry.value))<>cardinality(fields)
  THEN RAISE EXCEPTION 'Responsável ou rubricas da planilha inválidos'; END IF;
  FOR value_entry IN SELECT key,value FROM jsonb_each(row_entry.value) LOOP
   IF jsonb_typeof(value_entry.value) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Preencha todos os valores, inclusive os zeros'; END IF;
   IF (value_entry.value::text)::numeric NOT BETWEEN 0 AND 99999999.99
      OR (value_entry.value::text)::numeric<>round((value_entry.value::text)::numeric,2) THEN RAISE EXCEPTION 'Informe valores em reais, com até dois centavos'; END IF;
  END LOOP;
 END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_save_manual_billing(p_month text,p_rows jsonb,p_reason text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE plan jsonb;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 PERFORM 1 FROM public.periods WHERE id=p_month AND status='draft' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Selecione uma competência em rascunho'; END IF;
 IF p_rows IS NULL THEN
  IF EXISTS(SELECT 1 FROM public.periods WHERE id=p_month AND revision_open) THEN RAISE EXCEPTION 'A retificação deve usar a planilha manual'; END IF;
  PERFORM set_config('pontal.manual_save',p_month,true);
  UPDATE public.periods SET manual_billing=NULL WHERE id=p_month;
  PERFORM set_config('pontal.manual_save','',true);
  RETURN '{}'::jsonb;
 END IF;
 IF length(trim(coalesce(p_reason,''))) NOT BETWEEN 10 AND 1000 THEN RAISE EXCEPTION 'Informe de onde vieram os valores manuais'; END IF;
 PERFORM public.pontal_validate_manual_rows(p_month,p_rows);
 plan:=jsonb_build_object('rows',p_rows,'reason',trim(p_reason),'author',auth.uid(),
  'author_label',coalesce((SELECT nullif(btrim(full_name),'') FROM public.pontal_personal_profiles WHERE user_id=auth.uid()),'Administração'),'saved_at',now());
 PERFORM set_config('pontal.manual_save',p_month,true);
 UPDATE public.periods SET manual_billing=plan WHERE id=p_month;
 PERFORM set_config('pontal.manual_save','',true);
 RETURN plan;
END $$;

-- Mantém a trava original para faturas emitidas. A função de emissão manual
-- pode retificar a fatura no mesmo ID, sob bloqueio e após guardar a versão antiga.
DO $$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.pontal_guard_financial_history()'::regprocedure) INTO definition;
 IF position('pontal.manual_close' IN definition)=0 THEN
  definition:=replace(definition,' IF permitted THEN', E' IF TG_TABLE_NAME=\'invoices\' AND TG_OP=\'UPDATE\' AND current_setting(\'pontal.manual_close\',true)=month_id\n  AND current_user=(SELECT pg_catalog.pg_get_userbyid(p.proowner) FROM pg_catalog.pg_proc p WHERE p.oid=\'public.pontal_close_manual_month(text,jsonb,jsonb,jsonb)\'::pg_catalog.regprocedure)\n  AND (to_jsonb(OLD)->>\'id\',to_jsonb(OLD)->>\'owner_id\',to_jsonb(OLD)->>\'period_id\')=(to_jsonb(NEW)->>\'id\',to_jsonb(NEW)->>\'owner_id\',to_jsonb(NEW)->>\'period_id\') THEN RETURN NEW; END IF;\n IF permitted THEN');
  IF position('pontal.manual_close' IN definition)=0 THEN RAISE EXCEPTION 'Proteção do histórico incompatível'; END IF;
  EXECUTE definition;
 END IF;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_close_manual_month(p_period text,p_invoices jsonb,p_summary jsonb,p_source jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.periods; plan jsonb; item jsonb; bill jsonb; entries jsonb; owner uuid; total numeric; prior_credit numeric;
 issued timestamptz:=now(); expected integer; author jsonb; base_total numeric;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 LOCK TABLE public.owners,public.lots,public.meter_readings,public.payments,public.financial_links,public.fee_rules,public.allocation_rules,public.expenses IN SHARE MODE;
 SELECT * INTO p FROM public.periods WHERE id=p_period FOR UPDATE;
 IF NOT FOUND OR p.status<>'draft' OR p.manual_billing IS NULL THEN RAISE EXCEPTION 'Salve a planilha manual do mês primeiro'; END IF;
 IF p_source IS DISTINCT FROM public.pontal_source_snapshot() THEN RAISE EXCEPTION 'Os dados mudaram. Confira novamente'; END IF;
 IF EXISTS(SELECT 1 FROM public.invoices WHERE period_id>p_period OR (period_id=p_period AND NOT p.revision_open))
   OR EXISTS(SELECT 1 FROM public.periods WHERE id>p_period AND status='closed') THEN RAISE EXCEPTION 'Há uma competência emitida incompatível'; END IF;
 IF EXISTS(SELECT 1 FROM public.owners o WHERE o.id IN(SELECT public.pontal_manual_owners(p_period)) AND NOT o.opening_balance_reviewed)
 THEN RAISE EXCEPTION 'Confira os saldos de abertura'; END IF;
 plan:=p.manual_billing->'rows';
 PERFORM public.pontal_validate_manual_rows(p_period,plan);
 SELECT count(*) INTO expected FROM jsonb_object_keys(plan);
 IF jsonb_typeof(p_invoices) IS DISTINCT FROM 'array' OR jsonb_array_length(p_invoices)<>expected
  OR (SELECT count(DISTINCT x->>'owner_id') FROM jsonb_array_elements(p_invoices) x)<>expected THEN RAISE EXCEPTION 'Confira todos os responsáveis'; END IF;
 author:=p.manual_billing-'rows';
 PERFORM set_config('pontal.manual_close',p_period,true);
 FOR bill IN SELECT * FROM jsonb_array_elements(p_invoices) LOOP
  owner:=(bill->>'owner_id')::uuid;
  item:=plan->owner::text;
  IF item IS NULL OR jsonb_typeof(bill->'items') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Fatura fora da planilha manual'; END IF;
  entries:=bill->'items';
  IF EXISTS(SELECT 1 FROM jsonb_each(item) x WHERE
     (SELECT count(*) FROM jsonb_array_elements(entries) e WHERE e->>'code'=x.key AND (e->>'amount')::numeric=(x.value::text)::numeric)<>1)
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(entries) e WHERE NOT (coalesce(e->>'code','')=ANY(ARRAY['energy','water','fee','salary','caretakerUtilities','lighting','provision13','vacation','legacyExtra','solar','rounding_discount','rounding_carry'])))
   OR (SELECT count(*) FROM jsonb_array_elements(entries))<>(SELECT count(DISTINCT e->>'code') FROM jsonb_array_elements(entries) e)
  THEN RAISE EXCEPTION 'Rubricas diferentes dos valores manuais salvos'; END IF;
  SELECT coalesce(sum((e->>'amount')::numeric),0) INTO prior_credit FROM
   (SELECT i.items FROM public.invoices i WHERE i.owner_id=owner AND i.period_id<p_period ORDER BY i.period_id DESC LIMIT 1) prev
   CROSS JOIN LATERAL jsonb_array_elements(prev.items) e WHERE e->>'code' IN ('rounding','rounding_carry');
  SELECT sum((x.value::text)::numeric) INTO base_total FROM jsonb_each(item) x;
  SELECT sum((e->>'amount')::numeric) INTO total FROM jsonb_array_elements(entries) e;
  IF total IS DISTINCT FROM greatest(base_total-prior_credit,0) OR total IS DISTINCT FROM (bill->>'current_amount')::numeric
   OR (SELECT coalesce(sum((e->>'amount')::numeric),0) FROM jsonb_array_elements(entries) e WHERE e->>'code'='rounding_discount')<>-prior_credit
   OR (SELECT coalesce(sum((e->>'amount')::numeric),0) FROM jsonb_array_elements(entries) e WHERE e->>'code'='rounding_carry')<>greatest(prior_credit-base_total,0)
  THEN RAISE EXCEPTION 'Total da fatura manual incompatível'; END IF;
  IF p.revision_open THEN
   UPDATE public.invoices i SET items=entries,current_amount=total,snapshot=coalesce(bill->'snapshot','{}')||jsonb_build_object('manual_billing',author,'revised_at',issued,'revised_by',auth.uid())
    WHERE i.period_id=p_period AND i.owner_id=owner;
   IF NOT FOUND THEN RAISE EXCEPTION 'Fatura original da retificação não localizada'; END IF;
  ELSE
   INSERT INTO public.invoices(id,period_id,owner_id,due_date,items,current_amount,previous_balance_at_issue,issued_at,snapshot)
   VALUES((bill->>'id')::uuid,p_period,owner,p.due_date,entries,total,0,issued,coalesce(bill->'snapshot','{}')||jsonb_build_object('manual_billing',author));
  END IF;
 END LOOP;
 UPDATE public.periods SET status='closed',closed_at=issued,revision_open=false,
  financial_snapshot=coalesce(p_summary,'{}')||jsonb_build_object('manual_billing',author) WHERE id=p_period;
 PERFORM set_config('pontal.manual_close','',true);
 RETURN jsonb_build_object('ok',true,'invoices',expected);
END $$;

CREATE OR REPLACE FUNCTION public.pontal_guard_manual_billing() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE is_owner boolean:=current_user=(SELECT pg_catalog.pg_get_userbyid(p.proowner) FROM pg_catalog.pg_proc p WHERE p.oid='public.pontal_close_manual_month(text,jsonb,jsonb,jsonb)'::pg_catalog.regprocedure);
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.manual_billing IS NOT NULL OR NEW.revision_open THEN RAISE EXCEPTION 'Use a operação da planilha manual'; END IF;
  RETURN NEW;
 END IF;
 IF OLD.manual_billing IS DISTINCT FROM NEW.manual_billing AND (NOT is_owner OR current_setting('pontal.manual_save',true) IS DISTINCT FROM OLD.id)
 THEN RAISE EXCEPTION 'Use a operação da planilha manual'; END IF;
 IF OLD.revision_open IS DISTINCT FROM NEW.revision_open AND (NOT is_owner OR
  current_setting(CASE WHEN NEW.revision_open THEN 'pontal.reopening' ELSE 'pontal.manual_close' END,true) IS DISTINCT FROM OLD.id)
 THEN RAISE EXCEPTION 'Use a operação de retificação do mês'; END IF;
 IF OLD.status='draft' AND NEW.status='closed' AND (OLD.manual_billing IS NOT NULL OR OLD.revision_open)
  AND (current_setting('pontal.manual_close',true) IS DISTINCT FROM OLD.id OR
    current_user<>(SELECT pg_catalog.pg_get_userbyid(p.proowner) FROM pg_catalog.pg_proc p WHERE p.oid='public.pontal_close_manual_month(text,jsonb,jsonb,jsonb)'::pg_catalog.regprocedure))
 THEN RAISE EXCEPTION 'Emita este mês pela planilha manual'; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS pontal_guard_manual_billing ON public.periods;
CREATE TRIGGER pontal_guard_manual_billing BEFORE INSERT OR UPDATE OF status,manual_billing,revision_open ON public.periods FOR EACH ROW EXECUTE FUNCTION public.pontal_guard_manual_billing();

CREATE OR REPLACE FUNCTION public.pontal_guard_pix_revision() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(175471,31);
 IF EXISTS(SELECT 1 FROM public.invoices i JOIN public.periods p ON p.id=i.period_id WHERE p.revision_open AND i.id::text=ANY(NEW.debt_targets))
 THEN RAISE EXCEPTION 'Há fatura em retificação. Aguarde o novo fechamento.'; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS pontal_guard_pix_revision ON public.payment_requests;
CREATE TRIGGER pontal_guard_pix_revision BEFORE INSERT ON public.payment_requests FOR EACH ROW EXECUTE FUNCTION public.pontal_guard_pix_revision();

REVOKE ALL ON FUNCTION public.pontal_manual_owners(text),public.pontal_validate_manual_rows(text,jsonb),public.pontal_guard_manual_billing(),public.pontal_guard_pix_revision() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.pontal_reopen_revisable_month(text,text),public.pontal_save_manual_billing(text,jsonb,text),public.pontal_close_manual_month(text,jsonb,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_reopen_revisable_month(text,text),public.pontal_save_manual_billing(text,jsonb,text),public.pontal_close_manual_month(text,jsonb,jsonb,jsonb) TO authenticated;

CREATE TABLE IF NOT EXISTS pontal_ronda.caretaker_accounts (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 assigned_by uuid REFERENCES auth.users(id), assigned_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz
);
ALTER TABLE pontal_ronda.caretaker_accounts ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS pontal_one_caretaker ON pontal_ronda.caretaker_accounts((1)) WHERE revoked_at IS NULL;

CREATE OR REPLACE FUNCTION pontal_ronda.is_caretaker() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM pontal_ronda.caretaker_accounts c WHERE c.user_id=auth.uid() AND c.revoked_at IS NULL);
$$;
REVOKE ALL ON FUNCTION pontal_ronda.is_caretaker() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION pontal_ronda.collector() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT pontal_ronda.is_caretaker() OR EXISTS(SELECT 1 FROM pontal_ronda.delegations d WHERE d.user_id=auth.uid()
  AND d.revoked_at IS NULL AND d.starts_at<=now() AND (d.ends_at IS NULL OR now()<d.ends_at));
$$;

CREATE OR REPLACE FUNCTION public.pontal_ronda_access() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('manager',pontal_ronda.manager(),'collector',pontal_ronda.collector(),'caretaker',pontal_ronda.is_caretaker(),
  'expires_at',CASE WHEN pontal_ronda.is_caretaker() OR EXISTS(SELECT 1 FROM pontal_ronda.delegations d WHERE d.user_id=auth.uid()
    AND d.revoked_at IS NULL AND d.starts_at<=now() AND d.ends_at IS NULL) THEN NULL
    ELSE (SELECT max(d.ends_at) FROM pontal_ronda.delegations d WHERE d.user_id=auth.uid() AND d.revoked_at IS NULL AND d.starts_at<=now()) END);
$$;

CREATE OR REPLACE FUNCTION public.pontal_caretaker_account(p_action text DEFAULT 'read',p_email text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE account uuid; current_email text;
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF p_action NOT IN ('read','set','revoke') THEN RAISE EXCEPTION 'Ação inválida'; END IF;
 IF p_action<>'read' THEN
  PERFORM pg_advisory_xact_lock(175471,41);
  IF p_action='set' THEN
   SELECT id INTO account FROM auth.users WHERE lower(email)=lower(trim(p_email)) AND email_confirmed_at IS NOT NULL;
   IF account IS NULL THEN RAISE EXCEPTION 'Peça ao caseiro para criar a conta e confirmar o e-mail primeiro'; END IF;
   IF EXISTS(SELECT 1 FROM public.owners WHERE login_user_id=account) OR EXISTS(SELECT 1 FROM public.owner_members WHERE user_id=account)
    OR EXISTS(SELECT 1 FROM public.app_admins WHERE user_id=account)
    OR EXISTS(SELECT 1 FROM public.pontal_technical_admins WHERE user_id=account)
    OR EXISTS(SELECT 1 FROM public.pontal_management_terms t WHERE t.syndic_account_id=account OR account=ANY(t.council_accounts))
   THEN RAISE EXCEPTION 'Escolha uma conta exclusiva para o caseiro, sem vínculo de morador ou gestão'; END IF;
  END IF;
  UPDATE pontal_ronda.caretaker_accounts SET revoked_at=now() WHERE revoked_at IS NULL AND user_id IS DISTINCT FROM account;
  IF account IS NOT NULL THEN
   INSERT INTO pontal_ronda.caretaker_accounts(user_id,assigned_by) VALUES(account,auth.uid())
   ON CONFLICT(user_id) DO UPDATE SET revoked_at=NULL,assigned_at=now(),assigned_by=auth.uid();
  END IF;
 END IF;
 SELECT u.email INTO current_email FROM pontal_ronda.caretaker_accounts c JOIN auth.users u ON u.id=c.user_id WHERE c.revoked_at IS NULL;
 RETURN jsonb_build_object('email',current_email);
END $$;

CREATE OR REPLACE FUNCTION pontal_ronda.prevent_caretaker_owner_link() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE account uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(175471,41);
 IF TG_TABLE_NAME='owners' THEN account:=NEW.login_user_id; ELSE account:=NEW.user_id; END IF;
 IF EXISTS(SELECT 1 FROM pontal_ronda.caretaker_accounts WHERE user_id=account AND revoked_at IS NULL)
 THEN RAISE EXCEPTION 'A conta do caseiro é exclusiva e não pode ser vinculada a lote'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION pontal_ronda.prevent_caretaker_owner_link() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS pontal_no_caretaker_owner ON public.owners;
CREATE TRIGGER pontal_no_caretaker_owner BEFORE INSERT OR UPDATE OF login_user_id ON public.owners
FOR EACH ROW EXECUTE FUNCTION pontal_ronda.prevent_caretaker_owner_link();
DROP TRIGGER IF EXISTS pontal_no_caretaker_member ON public.owner_members;
CREATE TRIGGER pontal_no_caretaker_member BEFORE INSERT OR UPDATE OF user_id ON public.owner_members
FOR EACH ROW EXECUTE FUNCTION pontal_ronda.prevent_caretaker_owner_link();

CREATE OR REPLACE FUNCTION public.pontal_caretaker_consumption() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT pontal_ronda.is_caretaker() THEN RAISE EXCEPTION 'Consulta exclusiva da conta do caseiro'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('period',p.id,
  'energy_previous',p.caretaker_energy_prev,'energy_current',p.caretaker_energy_curr,
  'water_previous',p.caretaker_water_prev,'water_current',p.caretaker_water_curr,
  'energy',CASE WHEN p.caretaker_energy_curr>=p.caretaker_energy_prev THEN p.caretaker_energy_curr-p.caretaker_energy_prev END,
  'water',CASE WHEN p.water_unit_confirmed AND p.caretaker_water_curr>=p.caretaker_water_prev
    THEN (p.caretaker_water_curr-p.caretaker_water_prev)/nullif(p.water_divisor,0) END,
  'energy_value',CASE WHEN NOT (coalesce(p.financial_snapshot,'{}') ? 'manual_billing')
    THEN p.financial_snapshot #> '{transparency,caretaker,energy_cost}' END,
  'water_value',CASE WHEN NOT (coalesce(p.financial_snapshot,'{}') ? 'manual_billing')
    THEN p.financial_snapshot #> '{transparency,caretaker,water_cost}' END,
  'final',p.status='closed') ORDER BY p.id DESC),'[]') FROM public.periods p
  WHERE p.status='closed' OR EXISTS(SELECT 1 FROM pontal_ronda.rounds r WHERE r.period_id=p.id AND r.applied_at IS NOT NULL));
END $$;
REVOKE ALL ON FUNCTION public.pontal_caretaker_account(text,text),public.pontal_caretaker_consumption() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_caretaker_account(text,text),public.pontal_caretaker_consumption() TO authenticated;

-- As indicações ficam entre moradores vinculados. A autoria usa o ID da própria
-- conta, e só seu autor ou a administração pode retirar uma publicação.
CREATE TABLE IF NOT EXISTS public.pontal_professional_referrals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 2 AND 100), trade text NOT NULL CHECK(length(trim(trade)) BETWEEN 2 AND 60),
 phone text NOT NULL CHECK(phone ~ '^[0-9]{10,13}$'),
 area text NOT NULL DEFAULT '' CHECK(length(area)<=100), notes text NOT NULL DEFAULT '' CHECK(length(notes)<=400),
 consent boolean NOT NULL CHECK(consent), created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pontal_professional_referrals ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.pontal_can_refer_professionals() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND NOT pontal_ronda.is_caretaker() AND (public.is_admin() OR EXISTS(
  SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id)));
$$;
REVOKE ALL ON FUNCTION public.pontal_can_refer_professionals() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_can_refer_professionals() TO authenticated;
REVOKE ALL ON public.pontal_professional_referrals FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,DELETE ON public.pontal_professional_referrals TO authenticated;
DROP POLICY IF EXISTS pontal_referrals_read ON public.pontal_professional_referrals;
CREATE POLICY pontal_referrals_read ON public.pontal_professional_referrals FOR SELECT TO authenticated USING((SELECT public.pontal_can_refer_professionals()));
DROP POLICY IF EXISTS pontal_referrals_create ON public.pontal_professional_referrals;
CREATE POLICY pontal_referrals_create ON public.pontal_professional_referrals FOR INSERT TO authenticated
 WITH CHECK(created_by=(SELECT auth.uid()) AND (SELECT public.pontal_can_refer_professionals()));
DROP POLICY IF EXISTS pontal_referrals_remove ON public.pontal_professional_referrals;
CREATE POLICY pontal_referrals_remove ON public.pontal_professional_referrals FOR DELETE TO authenticated
 USING((SELECT public.pontal_can_refer_professionals()) AND (created_by=(SELECT auth.uid()) OR (SELECT public.is_admin())));

CREATE OR REPLACE FUNCTION public.pontal_upper_person_name() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_TABLE_NAME='owners' THEN NEW.name:=upper(btrim(NEW.name));
 ELSE NEW.full_name:=upper(btrim(NEW.full_name)); END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS pontal_upper_person_name ON public.owners;
CREATE TRIGGER pontal_upper_person_name BEFORE INSERT OR UPDATE OF name ON public.owners
FOR EACH ROW EXECUTE FUNCTION public.pontal_upper_person_name();
DROP TRIGGER IF EXISTS pontal_upper_person_name ON public.pontal_personal_profiles;
CREATE TRIGGER pontal_upper_person_name BEFORE INSERT OR UPDATE OF full_name ON public.pontal_personal_profiles
FOR EACH ROW EXECUTE FUNCTION public.pontal_upper_person_name();
DROP TRIGGER IF EXISTS pontal_upper_person_name ON public.pontal_owner_contacts;
CREATE TRIGGER pontal_upper_person_name BEFORE INSERT OR UPDATE OF full_name ON public.pontal_owner_contacts
FOR EACH ROW EXECUTE FUNCTION public.pontal_upper_person_name();
REVOKE ALL ON FUNCTION public.pontal_upper_person_name() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_my_revisions() RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(array_agg(DISTINCT p.id),'{}') FROM public.periods p JOIN public.invoices i ON i.period_id=p.id
 WHERE p.revision_open AND auth.uid() IS NOT NULL AND public.can_view_owner(i.owner_id);
$$;
REVOKE ALL ON FUNCTION public.pontal_my_revisions() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_revisions() TO authenticated;
-- Usa a mesma origem na submissão e na votação durante uma retificação.
CREATE OR REPLACE FUNCTION public.pontal_review_revision_source(src jsonb,month_id text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN EXISTS(SELECT 1 FROM public.periods WHERE id=month_id AND revision_open)
 THEN src||jsonb_build_object('invoices',coalesce((SELECT jsonb_agg(x ORDER BY x->>'id')
   FROM jsonb_array_elements(src->'invoices') x WHERE x->>'period_id'<>month_id),'[]'::jsonb))
 ELSE src END;
$$;
REVOKE ALL ON FUNCTION public.pontal_review_revision_source(jsonb,text) FROM PUBLIC,anon,authenticated;
DO $$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.pontal_submit_council_review(text,jsonb,jsonb)'::regprocedure) INTO definition;
 IF position('pontal_review_revision_source' IN definition)=0 THEN
  definition:=replace(definition,$old$convert_to(db_source::text,'UTF8')$old$,
   $new$convert_to(public.pontal_review_revision_source(db_source,p_period)::text,'UTF8')$new$);
  IF position('pontal_review_revision_source' IN definition)=0 THEN RAISE EXCEPTION 'Origem da conferência incompatível'; END IF;
  EXECUTE definition;
 END IF;
 SELECT pg_get_functiondef('public.pontal_council_review_decision(uuid,text,text)'::regprocedure) INTO definition;
 IF position('pontal_review_revision_source' IN definition)=0 THEN
  definition:=replace(definition,$old$convert_to(public.pontal_financial_source()::text,'UTF8')$old$,
   $new$convert_to(public.pontal_review_revision_source(public.pontal_financial_source(),review.period_id)::text,'UTF8')$new$);
  IF position('pontal_review_revision_source' IN definition)=0 THEN RAISE EXCEPTION 'Validação da votação incompatível'; END IF;
  EXECUTE definition;
 END IF;
END $$;

DO $$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.pontal_remove_homologation_internal()'::regprocedure) INTO definition;
 EXECUTE replace(definition,$old$o.name<>'Teste de Homologação'$old$,$new$upper(o.name)<>'TESTE DE HOMOLOGAÇÃO'$new$);
END $$;

CREATE TABLE IF NOT EXISTS pontal_ronda.navigation_contacts (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS pontal_ronda.navigation_plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 vessel text NOT NULL CHECK(length(vessel) BETWEEN 2 AND 80),
 destination text NOT NULL CHECK(length(destination) BETWEEN 2 AND 180),
 aboard integer NOT NULL CHECK(aboard BETWEEN 1 AND 99),
 departed_at timestamptz NOT NULL DEFAULT now(),
 expected_at timestamptz NOT NULL,
 returned_at timestamptz,
 CHECK(expected_at>departed_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS pontal_one_navigation_plan ON pontal_ronda.navigation_plans(user_id) WHERE returned_at IS NULL;
ALTER TABLE pontal_ronda.navigation_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_ronda.navigation_plans ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS pontal_ronda.navigation_recipients (
 plan_id uuid NOT NULL REFERENCES pontal_ronda.navigation_plans(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 attempted_at timestamptz,
 notified_at timestamptz,
 PRIMARY KEY(plan_id,user_id)
);
ALTER TABLE pontal_ronda.navigation_recipients ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS pontal_navigation_recipients_user ON pontal_ronda.navigation_recipients(user_id);

CREATE OR REPLACE FUNCTION pontal_ronda.navigation_resident(p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND (o.login_user_id=p_user
  OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=p_user)));
$$;
REVOKE ALL ON FUNCTION pontal_ronda.navigation_resident(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_navigation_read(p_contacts boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid();
BEGIN
 IF NOT public.pontal_can_refer_professionals() THEN RAISE EXCEPTION 'Acesso reservado aos moradores'; END IF;
 RETURN jsonb_build_object(
 'accepts_alerts',EXISTS(SELECT 1 FROM pontal_ronda.navigation_contacts WHERE user_id=uid),
 'contacts',CASE WHEN p_contacts THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.user_id,'name',p.full_name) ORDER BY p.full_name)
  FROM public.pontal_personal_profiles p WHERE p.user_id<>uid AND pontal_ronda.navigation_resident(p.user_id)),'[]') ELSE '[]'::jsonb END,
 'plans',coalesce((SELECT jsonb_agg(jsonb_build_object('id',n.id,'vessel',n.vessel,'destination',n.destination,'aboard',n.aboard,
  'departed_at',n.departed_at,'expected_at',n.expected_at,'returned_at',n.returned_at,'owner',p.full_name,'mine',n.user_id=uid,
  'late',n.returned_at IS NULL AND n.expected_at<=now()) ORDER BY n.departed_at DESC)
  FROM pontal_ronda.navigation_plans n LEFT JOIN public.pontal_personal_profiles p ON p.user_id=n.user_id
  WHERE (n.user_id=uid OR (n.expected_at<=coalesce(n.returned_at,now()) AND
   (public.is_admin() OR EXISTS(SELECT 1 FROM pontal_ronda.navigation_recipients r WHERE r.plan_id=n.id AND r.user_id=uid))))
    AND (n.returned_at IS NULL OR n.returned_at>=now()-interval '1 day')),'[]'));
END $$;

CREATE OR REPLACE FUNCTION public.pontal_navigation_opt_in(p_enabled boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.pontal_can_refer_professionals() THEN RAISE EXCEPTION 'Acesso reservado aos moradores'; END IF;
 IF p_enabled THEN
  IF NOT EXISTS(SELECT 1 FROM public.pontal_personal_profiles WHERE user_id=auth.uid() AND phone ~ '^[0-9]{10,11}$')
   THEN RAISE EXCEPTION 'Preencha seu telefone com DDD em Meu cadastro'; END IF;
  INSERT INTO pontal_ronda.navigation_contacts(user_id) VALUES(auth.uid()) ON CONFLICT DO NOTHING;
 ELSE
  DELETE FROM pontal_ronda.navigation_contacts WHERE user_id=auth.uid();
 END IF;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_navigation_depart(p_vessel text,p_destination text,p_aboard integer,p_expected_at timestamptz,p_contacts uuid[] DEFAULT '{}') RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE plan_id uuid;
BEGIN
 IF NOT public.pontal_can_refer_professionals() THEN RAISE EXCEPTION 'Acesso reservado aos moradores'; END IF;
 IF p_expected_at IS NULL OR p_expected_at<=now() OR p_expected_at>now()+interval '7 days' THEN RAISE EXCEPTION 'Informe uma previsão de volta nos próximos sete dias'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(p_contacts) c WHERE c IS NULL OR c=auth.uid() OR NOT pontal_ronda.navigation_resident(c))
 THEN RAISE EXCEPTION 'Escolha os responsáveis entre as contas vinculadas ao condomínio'; END IF;
 INSERT INTO pontal_ronda.navigation_plans(user_id,vessel,destination,aboard,expected_at)
 VALUES(auth.uid(),trim(p_vessel),trim(p_destination),p_aboard,p_expected_at) RETURNING id INTO plan_id;
 INSERT INTO pontal_ronda.navigation_recipients(plan_id,user_id)
 SELECT plan_id,c FROM (SELECT DISTINCT unnest(p_contacts) AS c) recipients;
 DELETE FROM pontal_ronda.navigation_plans WHERE user_id=auth.uid() AND returned_at<now()-interval '30 days';
 RETURN plan_id;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Confirme a volta do plano anterior antes de sair novamente';
END $$;

CREATE OR REPLACE FUNCTION public.pontal_navigation_return(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.pontal_can_refer_professionals() THEN RAISE EXCEPTION 'Acesso reservado aos moradores'; END IF;
 UPDATE pontal_ronda.navigation_plans SET returned_at=coalesce(returned_at,now()) WHERE id=p_id AND user_id=auth.uid();
 IF NOT FOUND THEN RAISE EXCEPTION 'Plano não encontrado'; END IF;
END $$;

-- A fila registra a tentativa uma vez para evitar repetir um alerta após resposta ambígua do provedor.
CREATE OR REPLACE FUNCTION public.pontal_navigation_claim_alerts() RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH due AS (
  SELECT n.id,r.user_id,p.phone FROM pontal_ronda.navigation_plans n
  JOIN pontal_ronda.navigation_recipients r ON r.plan_id=n.id
  JOIN pontal_ronda.navigation_contacts c ON c.user_id=r.user_id
  JOIN public.pontal_personal_profiles p ON p.user_id=c.user_id
  WHERE n.returned_at IS NULL AND n.expected_at<=now() AND n.expected_at>now()-interval '1 day'
    AND r.attempted_at IS NULL AND p.phone ~ '^[0-9]{10,11}$' AND pontal_ronda.navigation_resident(r.user_id)
  ORDER BY n.expected_at LIMIT 10 FOR UPDATE OF n,r SKIP LOCKED
 ), claimed AS (
  UPDATE pontal_ronda.navigation_recipients r SET attempted_at=now() FROM due
  WHERE r.plan_id=due.id AND r.user_id=due.user_id RETURNING r.plan_id,r.user_id,due.phone
 )
 SELECT coalesce(jsonb_agg(to_jsonb(claimed)),'[]') FROM claimed;
$$;
CREATE OR REPLACE FUNCTION public.pontal_navigation_alert_sent(p_id uuid,p_user uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 UPDATE pontal_ronda.navigation_recipients SET notified_at=coalesce(notified_at,now())
 WHERE plan_id=p_id AND user_id=p_user AND attempted_at IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.pontal_navigation_read(boolean),public.pontal_navigation_opt_in(boolean),
 public.pontal_navigation_depart(text,text,integer,timestamptz,uuid[]),public.pontal_navigation_return(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_navigation_read(boolean),public.pontal_navigation_opt_in(boolean),
 public.pontal_navigation_depart(text,text,integer,timestamptz,uuid[]),public.pontal_navigation_return(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.pontal_navigation_claim_alerts(),public.pontal_navigation_alert_sent(uuid,uuid) FROM PUBLIC,anon,authenticated;
DO $$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
  GRANT EXECUTE ON FUNCTION public.pontal_navigation_claim_alerts(), public.pontal_navigation_alert_sent(uuid,uuid) TO service_role;
 END IF;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
