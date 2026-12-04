BEGIN;

CREATE TABLE IF NOT EXISTS public.finance_suppliers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK(char_length(btrim(name)) BETWEEN 2 AND 160),
 contact text NOT NULL DEFAULT '' CHECK(char_length(contact)<=160),
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS finance_supplier_name ON public.finance_suppliers(lower(btrim(name)));

CREATE TABLE IF NOT EXISTS public.finance_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 direction text NOT NULL CHECK(direction IN('payable','receivable')),
 supplier_id uuid REFERENCES public.finance_suppliers(id),
 description text NOT NULL CHECK(char_length(btrim(description)) BETWEEN 3 AND 200),
 category text NOT NULL CHECK(char_length(btrim(category)) BETWEEN 2 AND 80),
 issued_on date NOT NULL,
 due_on date NOT NULL CHECK(due_on>=issued_on),
 amount numeric(12,2) NOT NULL CHECK(amount>0),
 created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 cancelled_at timestamptz,
 cancelled_by uuid REFERENCES auth.users(id),
 cancellation_reason text,
 CHECK(direction='payable' OR supplier_id IS NULL)
);

CREATE TABLE IF NOT EXISTS public.finance_settlements (
 id uuid PRIMARY KEY,
 entry_id uuid NOT NULL REFERENCES public.finance_entries(id),
 settled_on date NOT NULL,
 amount numeric(12,2) NOT NULL CHECK(amount>0),
 reference text NOT NULL DEFAULT '' CHECK(char_length(reference)<=200),
 receipt_path text,
 receipt_name text CHECK(char_length(receipt_name)<=255),
 created_by uuid NOT NULL REFERENCES auth.users(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 reversed_at timestamptz,
 reversed_by uuid REFERENCES auth.users(id),
 reversal_reason text,
 CHECK((receipt_path IS NULL)=(receipt_name IS NULL))
);
CREATE INDEX IF NOT EXISTS finance_settlement_entry ON public.finance_settlements(entry_id);
CREATE INDEX IF NOT EXISTS finance_settlement_date ON public.finance_settlements(settled_on);

ALTER TABLE public.finance_suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_settlements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_suppliers,public.finance_entries,public.finance_settlements FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.finance_suppliers TO authenticated;
GRANT SELECT,INSERT ON public.finance_entries TO authenticated;
GRANT SELECT ON public.finance_settlements TO authenticated;

DROP POLICY IF EXISTS finance_supplier_admin ON public.finance_suppliers;
CREATE POLICY finance_supplier_admin ON public.finance_suppliers TO authenticated
 USING(public.is_admin()) WITH CHECK(public.is_admin());
DROP POLICY IF EXISTS finance_entry_read ON public.finance_entries;
CREATE POLICY finance_entry_read ON public.finance_entries FOR SELECT TO authenticated USING(public.is_admin());
DROP POLICY IF EXISTS finance_entry_create ON public.finance_entries;
CREATE POLICY finance_entry_create ON public.finance_entries FOR INSERT TO authenticated
 WITH CHECK(public.is_admin() AND created_by=auth.uid() AND cancelled_at IS NULL AND cancelled_by IS NULL AND cancellation_reason IS NULL
 AND issued_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date
 AND (supplier_id IS NULL OR EXISTS(SELECT 1 FROM public.finance_suppliers s WHERE s.id=supplier_id AND s.active)));
DROP POLICY IF EXISTS finance_settlement_read ON public.finance_settlements;
CREATE POLICY finance_settlement_read ON public.finance_settlements FOR SELECT TO authenticated USING(public.is_admin());

CREATE OR REPLACE FUNCTION public.pontal_finance_settle(
 p_id uuid,p_entry uuid,p_date date,p_amount numeric,p_reference text DEFAULT '',
 p_receipt_path text DEFAULT NULL,p_receipt_name text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry public.finance_entries; previous public.finance_settlements;
 reference_value text:=btrim(coalesce(p_reference,'')); paid numeric;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 IF p_id IS NULL OR p_date IS NULL OR p_date>(now() AT TIME ZONE 'America/Sao_Paulo')::date
  OR p_amount IS NULL OR p_amount<=0 OR p_amount<>round(p_amount,2) OR p_amount>9999999999.99 OR char_length(reference_value)>200
 THEN RAISE EXCEPTION 'Confira a data, o valor e a referência da baixa'; END IF;
 IF (p_receipt_path IS NULL)<>(p_receipt_name IS NULL) OR char_length(p_receipt_name)>255
  OR (p_receipt_path IS NOT NULL AND NOT EXISTS(
   SELECT 1 FROM storage.objects WHERE bucket_id='expense-receipts' AND name=p_receipt_path))
 THEN RAISE EXCEPTION 'Comprovante indisponível'; END IF;

 SELECT * INTO entry FROM public.finance_entries WHERE id=p_entry FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Conta financeira não encontrada'; END IF;
 SELECT * INTO previous FROM public.finance_settlements WHERE id=p_id;
 IF FOUND THEN
  IF (previous.entry_id,previous.settled_on,previous.amount,previous.reference,previous.receipt_path)
   IS DISTINCT FROM (p_entry,p_date,p_amount,reference_value,p_receipt_path)
  THEN RAISE EXCEPTION 'O identificador já foi utilizado em outra baixa'; END IF;
  RETURN;
 END IF;
 IF entry.cancelled_at IS NOT NULL OR p_date<entry.issued_on THEN
  RAISE EXCEPTION 'Confira a situação da conta e a data do lançamento'; END IF;
 SELECT coalesce(sum(amount),0) INTO paid FROM public.finance_settlements WHERE entry_id=p_entry AND reversed_at IS NULL;
 IF p_amount>entry.amount-paid THEN RAISE EXCEPTION 'O valor da baixa supera o saldo da conta'; END IF;
 INSERT INTO public.finance_settlements(id,entry_id,settled_on,amount,reference,receipt_path,receipt_name,created_by)
 VALUES(p_id,p_entry,p_date,p_amount,reference_value,p_receipt_path,p_receipt_name,auth.uid());
END $$;

CREATE OR REPLACE FUNCTION public.pontal_finance_cancel(p_kind text,p_id uuid,p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry_id uuid; reason_value text:=btrim(coalesce(p_reason,''));
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 IF char_length(reason_value) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Informe o motivo da correção'; END IF;
 IF p_kind='entry' THEN
  PERFORM 1 FROM public.finance_entries WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conta financeira não encontrada'; END IF;
  IF EXISTS(SELECT 1 FROM public.finance_settlements WHERE finance_settlements.entry_id=p_id AND reversed_at IS NULL)
  THEN RAISE EXCEPTION 'Corrija as baixas ativas antes de cancelar a conta'; END IF;
  UPDATE public.finance_entries SET cancelled_at=now(),cancelled_by=auth.uid(),cancellation_reason=reason_value
  WHERE id=p_id AND cancelled_at IS NULL;
 ELSIF p_kind='settlement' THEN
  SELECT s.entry_id INTO entry_id FROM public.finance_settlements s WHERE s.id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Baixa não encontrada'; END IF;
  PERFORM 1 FROM public.finance_entries WHERE id=entry_id FOR UPDATE;
  UPDATE public.finance_settlements SET reversed_at=now(),reversed_by=auth.uid(),reversal_reason=reason_value
  WHERE id=p_id AND reversed_at IS NULL;
 ELSE
  RAISE EXCEPTION 'Tipo de correção inválido';
 END IF;
END $$;

REVOKE ALL ON FUNCTION public.pontal_finance_settle(uuid,uuid,date,numeric,text,text,text),
 public.pontal_finance_cancel(text,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_finance_settle(uuid,uuid,date,numeric,text,text,text),
 public.pontal_finance_cancel(text,uuid,text) TO authenticated;

NOTIFY pgrst,'reload schema';
COMMIT;
