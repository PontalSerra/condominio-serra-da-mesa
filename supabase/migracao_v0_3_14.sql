BEGIN;
CREATE TABLE IF NOT EXISTS public.historical_invoices(
 id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
 period_id text NOT NULL CHECK(period_id ~ '^\d{4}-(0[1-9]|1[0-2])$'),due_date date NOT NULL,
 original_amount numeric(13,2) NOT NULL CHECK(original_amount>=0),
 remaining_amount numeric(13,2) NOT NULL CHECK(remaining_amount>=0 AND remaining_amount<=original_amount),
 paid_date date,source_name text NOT NULL,source_key text NOT NULL UNIQUE,source_payload jsonb NOT NULL,
 items jsonb NOT NULL DEFAULT '[]',batch_id text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner_id,period_id)
);
CREATE TABLE IF NOT EXISTS public.historical_payment_links(
 payment_id uuid PRIMARY KEY REFERENCES public.payments(id) ON DELETE RESTRICT,
 id uuid GENERATED ALWAYS AS (payment_id) STORED,
 owner_id uuid NOT NULL REFERENCES public.owners(id),debt_targets text[] NOT NULL,
 source_key text NOT NULL,allocations jsonb NOT NULL DEFAULT '[]',batch_id text NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.pontal_history_batches(
 id text PRIMARY KEY,source_hash text NOT NULL,payload_hash text NOT NULL,summary jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.payment_requests(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES public.owners(id),
 code text NOT NULL UNIQUE DEFAULT ('PDS'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,20))),
 debt_targets text[] NOT NULL,amount numeric(13,2) NOT NULL CHECK(amount>0),lines jsonb NOT NULL,
 created_by uuid NOT NULL REFERENCES auth.users(id),created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS debt_targets text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS payment_request_id uuid REFERENCES public.payment_requests(id);
DO $$DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['historical_invoices','historical_payment_links','payment_requests'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT SELECT ON public.%I TO authenticated',t);
  EXECUTE format('DROP POLICY IF EXISTS own_history_read ON public.%I',t);
  EXECUTE format('CREATE POLICY own_history_read ON public.%I FOR SELECT TO authenticated USING(public.is_admin() OR public.can_view_owner(owner_id))',t);
 END LOOP;
END $$;
ALTER TABLE public.pontal_history_batches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_history_batches FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_check_debt_targets(p_owner uuid,p_targets text[]) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE target text;o public.owners;
BEGIN
 SELECT * INTO o FROM public.owners WHERE id=p_owner;
 IF NOT FOUND OR cardinality(p_targets)>120 OR cardinality(p_targets)<>(SELECT count(DISTINCT x) FROM unnest(p_targets) x) THEN RETURN false;END IF;
 FOREACH target IN ARRAY p_targets LOOP
  IF target='opening:unknown' THEN IF o.opening_balance<=0 THEN RETURN false;END IF;
  ELSIF target LIKE 'opening:%' THEN IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(o.opening_breakdown) x WHERE 'opening:'||(x->>'period')=target) THEN RETURN false;END IF;
  ELSIF target LIKE 'history:%' THEN IF NOT EXISTS(SELECT 1 FROM public.historical_invoices i WHERE 'history:'||i.id::text=target AND i.owner_id=p_owner) THEN RETURN false;END IF;
  ELSIF NOT EXISTS(SELECT 1 FROM public.invoices i WHERE i.id::text=target AND i.owner_id=p_owner) THEN RETURN false;
  END IF;
 END LOOP;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.pontal_check_debt_targets(uuid,text[]) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_create_payment_request(p_owner uuid,p_targets text[],p_amount numeric,p_lines jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE request public.payment_requests;
BEGIN
 IF auth.uid() IS NULL OR NOT(public.is_admin() OR public.can_view_owner(p_owner)) THEN RAISE EXCEPTION 'Acesso não autorizado' USING ERRCODE='42501';END IF;
 IF p_targets IS NULL OR cardinality(p_targets)=0 OR NOT public.pontal_check_debt_targets(p_owner,p_targets)
  OR p_amount IS NULL OR p_amount<=0 OR p_amount<>round(p_amount,2) OR jsonb_typeof(p_lines) IS DISTINCT FROM 'array'
  OR jsonb_array_length(p_lines)<>cardinality(p_targets) THEN RAISE EXCEPTION 'Confira as faturas selecionadas';END IF;
 IF (SELECT sum((x->>'amount')::numeric) FROM jsonb_array_elements(p_lines) x) IS DISTINCT FROM p_amount
  OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_lines) x WHERE (x->>'amount')::numeric<=0 OR NOT(x->>'id'=ANY(p_targets)))
  OR (SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(p_lines) x)<>cardinality(p_targets) THEN RAISE EXCEPTION 'Seleção inconsistente';END IF;
 INSERT INTO public.payment_requests(owner_id,debt_targets,amount,lines,created_by) VALUES(p_owner,p_targets,p_amount,p_lines,auth.uid()) RETURNING * INTO request;
 RETURN to_jsonb(request);
END $$;
REVOKE ALL ON FUNCTION public.pontal_create_payment_request(uuid,text[],numeric,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_create_payment_request(uuid,text[],numeric,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_validate_payment_target() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.pontal_check_debt_targets(NEW.owner_id,NEW.debt_targets) THEN RAISE EXCEPTION 'Fatura de outro cadastro ou indicação inválida';END IF;
 IF NEW.payment_request_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.payment_requests r WHERE r.id=NEW.payment_request_id AND r.owner_id=NEW.owner_id AND r.debt_targets=NEW.debt_targets) THEN RAISE EXCEPTION 'Solicitação de pagamento incompatível';END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS pontal_validate_payment_target ON public.payments;
CREATE TRIGGER pontal_validate_payment_target BEFORE INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION public.pontal_validate_payment_target();

CREATE OR REPLACE FUNCTION public.pontal_record_payment(p_id uuid,p_owner uuid,p_date date,p_amount numeric,p_method text,p_reference text,p_targets text[] DEFAULT '{}',p_request uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE prior public.payments;request public.payment_requests;targets text[]:=coalesce(p_targets,'{}');
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501';END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 IF p_date IS NULL OR p_date>(now() AT TIME ZONE 'America/Sao_Paulo')::date OR p_amount IS NULL OR p_amount<=0 OR p_amount<>round(p_amount,2) THEN RAISE EXCEPTION 'Confira data e valor recebidos';END IF;
 IF p_request IS NOT NULL THEN
  SELECT * INTO request FROM public.payment_requests WHERE id=p_request AND owner_id=p_owner;
  IF NOT FOUND THEN RAISE EXCEPTION 'Solicitação não encontrada para este cadastro';END IF;
  targets:=request.debt_targets;
 END IF;
 SELECT * INTO prior FROM public.payments WHERE id=p_id;
 IF FOUND THEN
  IF prior.owner_id=p_owner AND prior.amount=p_amount AND prior.paid_at=p_date AND prior.method=p_method
   AND coalesce(prior.reference,'')=coalesce(p_reference,'') AND prior.debt_targets=targets AND prior.payment_request_id IS NOT DISTINCT FROM p_request THEN RETURN jsonb_build_object('ok',true,'already_recorded',true);END IF;
  RAISE EXCEPTION 'Identificador já utilizado com outros dados';
 END IF;
 INSERT INTO public.payments(id,owner_id,paid_at,amount,method,reference,debt_targets,payment_request_id)
 VALUES(p_id,p_owner,p_date,p_amount,p_method,p_reference,targets,p_request);
 RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.pontal_record_payment(uuid,uuid,date,numeric,text,text,text[],uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_record_payment(uuid,uuid,date,numeric,text,text,text[],uuid) TO authenticated;

DO $$BEGIN
 IF to_regprocedure('public.pontal_my_area_v0313()') IS NULL THEN ALTER FUNCTION public.pontal_my_area() RENAME TO pontal_my_area_v0313;END IF;
END $$;
REVOKE ALL ON FUNCTION public.pontal_my_area_v0313() FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pontal_my_area() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE payload jsonb;BEGIN
 payload:=public.pontal_my_area_v0313();
 RETURN payload||jsonb_build_object(
 'historical_invoices',coalesce((SELECT jsonb_agg(to_jsonb(i)) FROM public.historical_invoices i WHERE EXISTS(SELECT 1 FROM jsonb_array_elements(payload->'owners') o WHERE o->>'id'=i.owner_id::text)),'[]'::jsonb),
 'historical_payment_links',coalesce((SELECT jsonb_agg(to_jsonb(i)) FROM public.historical_payment_links i WHERE EXISTS(SELECT 1 FROM jsonb_array_elements(payload->'owners') o WHERE o->>'id'=i.owner_id::text)),'[]'::jsonb),
 'payment_requests',coalesce((SELECT jsonb_agg(to_jsonb(i)) FROM public.payment_requests i WHERE EXISTS(SELECT 1 FROM jsonb_array_elements(payload->'owners') o WHERE o->>'id'=i.owner_id::text)),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.pontal_my_area() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_area() TO authenticated;
NOTIFY pgrst,'reload schema';
DO $$DECLARE definition text;name text;BEGIN
 FOREACH name IN ARRAY ARRAY['pontal_source_snapshot','pontal_financial_source'] LOOP
  SELECT pg_get_functiondef(('public.'||name||'()')::regprocedure) INTO definition;
  IF definition NOT LIKE '%historical_invoices%' THEN
   definition:=replace(definition,'''payment_adjustments''','''payment_adjustments'',''historical_invoices'',''historical_payment_links''');EXECUTE definition;
  END IF;
 END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.pontal_invoice_without_rollover() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$BEGIN NEW.previous_balance_at_issue:=0;RETURN NEW;END $$;
DROP TRIGGER IF EXISTS pontal_invoice_without_rollover ON public.invoices;
CREATE TRIGGER pontal_invoice_without_rollover BEFORE INSERT ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.pontal_invoice_without_rollover();
DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_council_audit_source(jsonb,text)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%historical_invoices%' THEN
  definition:=replace(definition,'(''payments'', ARRAY[''id'',''owner_id'',''paid_at'',''amount''])',
   '(''payments'', ARRAY[''id'',''owner_id'',''paid_at'',''amount'',''debt_targets'',''payment_request_id'']),(''historical_invoices'', ARRAY[''id'',''owner_id'',''period_id'',''due_date'',''original_amount'',''remaining_amount'',''paid_date'']),(''historical_payment_links'', ARRAY[''id'',''payment_id'',''owner_id'',''debt_targets'',''allocations''])');
  definition:=replace(definition,'(''invoices'', ARRAY[''owner_id'',''period_id'',''current_amount''])','(''invoices'', ARRAY[''id'',''owner_id'',''period_id'',''due_date'',''current_amount''])');
  definition:=replace(definition,'''opening_balance'',''opening_balance_reviewed'']','''opening_balance'',''opening_balance_reviewed'',''opening_breakdown'',''opening_balance_source'']');
  EXECUTE definition;
 END IF;
END $$;
COMMIT;
