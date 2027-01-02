-- Pontal da Serra 0.3.23: atualização completa sem dados reais.
-- Uma transação, reaplicável no projeto existente.
BEGIN;
-- Pontal da Serra Web | Esquema inicial para Supabase Postgres
-- Rodar no SQL Editor do projeto. Criar o primeiro síndico com SQL conforme README.
create extension if not exists pgcrypto;

create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.owners (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 whatsapp text,
 whatsapp_opt_in boolean not null default false,
 login_user_id uuid unique references auth.users(id) on delete set null,
 opening_balance numeric(13,2) not null default 0 check (opening_balance >= 0),
 created_at timestamptz not null default now()
);
create table if not exists public.lots (
 id uuid primary key default gen_random_uuid(),
 number text not null unique,
 owner_id uuid not null references public.owners(id) on delete restrict,
 built boolean not null default false,
 solar_opt_in boolean not null default false,
 created_at timestamptz not null default now()
);
-- Informações de outro coproprietário: acesso ao lote, não à cobrança do titular principal.
create table if not exists public.lot_access (
 lot_id uuid not null references public.lots(id) on delete cascade,
 owner_id uuid not null references public.owners(id) on delete cascade,
 primary key (lot_id, owner_id)
);
-- Várias contas de login podem acessar o mesmo titular de cobrança (ex.: coproprietários).
create table if not exists public.owner_members (
  owner_id uuid not null references public.owners(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key(owner_id,user_id)
);
create or replace function public.can_view_owner(p_owner uuid) returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.owners o where o.id=p_owner and
   (o.login_user_id=(select auth.uid()) or exists(select 1 from public.owner_members m where m.owner_id=o.id and m.user_id=(select auth.uid()))));
$$;
revoke all on function public.can_view_owner(uuid) from public;
grant execute on function public.can_view_owner(uuid) to authenticated;
create table if not exists public.periods (
 id text primary key check (id ~ '^[0-9]{4}-[0-9]{2}$'),
 due_date date not null,
 status text not null default 'draft' check (status in ('draft','closed')),
 energy_rate numeric(13,6) not null default 0,
 general_prev numeric(15,3) not null default 0,
 general_curr numeric(15,3) not null default 0,
 general_invoice numeric(13,2) not null default 0,
 pump_prev numeric(15,3) not null default 0,
 pump_curr numeric(15,3) not null default 0,
 pump_invoice numeric(13,2) not null default 0,
 water_divisor numeric(13,3) not null default 1000 check (water_divisor > 0),
 caretaker numeric(13,2) not null default 0,
 lighting numeric(13,2) not null default 0,
 provision numeric(13,2) not null default 0,
 extra_amount numeric(13,2) not null default 0,
 extra_scope text not null default 'built' check (extra_scope in ('built','all','lot')),
 solar_per_lot numeric(13,2) not null default 0,
 notes text,
 closed_at timestamptz,
 created_at timestamptz not null default now(),
 check (general_curr >= general_prev and pump_curr >= pump_prev)
);
create table if not exists public.meter_readings (
 id uuid primary key default gen_random_uuid(),
 period_id text not null references public.periods(id) on delete cascade,
 owner_id uuid not null references public.owners(id) on delete cascade,
 energy_prev numeric(15,3), energy_curr numeric(15,3),
 water_prev numeric(15,3), water_curr numeric(15,3),
 unique (period_id, owner_id),
 check ((energy_prev is null or energy_curr is null) or energy_curr >= energy_prev),
 check ((water_prev is null or water_curr is null) or water_curr >= water_prev)
);
create table if not exists public.invoices (
 id uuid primary key default gen_random_uuid(),
 period_id text not null references public.periods(id) on delete restrict,
 owner_id uuid not null references public.owners(id) on delete restrict,
 due_date date not null,
 items jsonb not null default '[]'::jsonb,
 current_amount numeric(13,2) not null default 0 check (current_amount >= 0),
 previous_balance_at_issue numeric(13,2) not null default 0,
 issued_at timestamptz not null default now(),
 unique(period_id, owner_id)
);
create table if not exists public.payments (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.owners(id) on delete restrict,
 paid_at date not null,
 amount numeric(13,2) not null check (amount > 0),
 method text not null default 'pix',
 reference text,
 created_at timestamptz not null default now()
);
create table if not exists public.announcements (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 body text not null,
 category text not null default 'geral',
 audience text not null default 'all' check (audience in ('all','selected')),
 target_owner_ids text[] not null default '{}',
 created_at timestamptz not null default now()
);
create table if not exists public.payment_config (
 id integer primary key default 1 check (id=1),
 pix_key text not null default '',
 pix_name text not null default 'CONDOMINIO PONTAL DA SERRA',
 pix_city text not null default 'NIQUELANDIA',
 pix_enabled boolean not null default false
);
insert into public.payment_config(id) values(1) on conflict do nothing;
create table if not exists public.whatsapp_log (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.owners(id) on delete restrict,
 period_id text not null,
 kind text not null check(kind in ('invoice','reminder')),
 sent_at timestamptz not null default now(),
 provider_message_id text,
 unique(owner_id,period_id,kind)
);

alter table public.app_admins enable row level security;
alter table public.owners enable row level security;
alter table public.lots enable row level security;
alter table public.lot_access enable row level security;
alter table public.owner_members enable row level security;
alter table public.periods enable row level security;
alter table public.meter_readings enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.announcements enable row level security;
alter table public.payment_config enable row level security;
alter table public.whatsapp_log enable row level security;

DROP POLICY IF EXISTS admins_self_select ON public.app_admins;
create policy admins_self_select on public.app_admins for select to authenticated using (user_id = (select auth.uid()));

DROP POLICY IF EXISTS owners_select ON public.owners;
create policy owners_select on public.owners for select to authenticated
using (public.is_admin() or public.can_view_owner(owners.id));
DROP POLICY IF EXISTS owners_admin_insert ON public.owners;
create policy owners_admin_insert on public.owners for insert to authenticated with check(public.is_admin());
DROP POLICY IF EXISTS owners_admin_update ON public.owners;
create policy owners_admin_update on public.owners for update to authenticated using(public.is_admin()) with check(public.is_admin());
DROP POLICY IF EXISTS owners_admin_delete ON public.owners;
create policy owners_admin_delete on public.owners for delete to authenticated using(public.is_admin());

DROP POLICY IF EXISTS lots_select ON public.lots;
create policy lots_select on public.lots for select to authenticated using (
 public.is_admin() or public.can_view_owner(lots.owner_id)
 or exists(select 1 from public.lot_access a where a.lot_id=lots.id and public.can_view_owner(a.owner_id))
);
DROP POLICY IF EXISTS lots_admin_manage ON public.lots;
create policy lots_admin_manage on public.lots for all to authenticated using (public.is_admin()) with check(public.is_admin());
DROP POLICY IF EXISTS lot_access_select ON public.lot_access;
create policy lot_access_select on public.lot_access for select to authenticated using (
 public.is_admin() or public.can_view_owner(lot_access.owner_id)
);
DROP POLICY IF EXISTS lot_access_admin_manage ON public.lot_access;
create policy lot_access_admin_manage on public.lot_access for all to authenticated using(public.is_admin()) with check(public.is_admin());

DROP POLICY IF EXISTS owner_members_read ON public.owner_members;
create policy owner_members_read on public.owner_members for select to authenticated using (public.is_admin() or user_id=(select auth.uid()));
DROP POLICY IF EXISTS owner_members_admin_manage ON public.owner_members;
create policy owner_members_admin_manage on public.owner_members for all to authenticated using(public.is_admin()) with check(public.is_admin());
DROP POLICY IF EXISTS periods_admin_only ON public.periods;
create policy periods_admin_only on public.periods for all to authenticated using(public.is_admin()) with check(public.is_admin());
DROP POLICY IF EXISTS readings_select ON public.meter_readings;
create policy readings_select on public.meter_readings for select to authenticated using (
 public.is_admin() or public.can_view_owner(meter_readings.owner_id)
);
DROP POLICY IF EXISTS readings_admin_manage ON public.meter_readings;
create policy readings_admin_manage on public.meter_readings for all to authenticated using(public.is_admin()) with check(public.is_admin());
DROP POLICY IF EXISTS invoices_select ON public.invoices;
create policy invoices_select on public.invoices for select to authenticated using (
 public.is_admin() or public.can_view_owner(invoices.owner_id)
);
DROP POLICY IF EXISTS invoices_admin_manage ON public.invoices;
create policy invoices_admin_manage on public.invoices for all to authenticated using(public.is_admin()) with check(public.is_admin());
DROP POLICY IF EXISTS payments_select ON public.payments;
create policy payments_select on public.payments for select to authenticated using (
 public.is_admin() or public.can_view_owner(payments.owner_id)
);
DROP POLICY IF EXISTS payments_admin_manage ON public.payments;
create policy payments_admin_manage on public.payments for all to authenticated using(public.is_admin()) with check(public.is_admin());
DROP POLICY IF EXISTS announcements_select ON public.announcements;
create policy announcements_select on public.announcements for select to authenticated using (
 public.is_admin() or exists(select 1 from public.owners o where public.can_view_owner(o.id) and
 (announcements.audience='all' or o.id::text=any(announcements.target_owner_ids)))
);
DROP POLICY IF EXISTS announcements_admin_manage ON public.announcements;
create policy announcements_admin_manage on public.announcements for all to authenticated using(public.is_admin()) with check(public.is_admin());
DROP POLICY IF EXISTS payment_config_select ON public.payment_config;
create policy payment_config_select on public.payment_config for select to authenticated using(true);
DROP POLICY IF EXISTS payment_config_admin_manage ON public.payment_config;
create policy payment_config_admin_manage on public.payment_config for all to authenticated using(public.is_admin()) with check(public.is_admin());
DROP POLICY IF EXISTS whatsapp_log_admin_only ON public.whatsapp_log;
create policy whatsapp_log_admin_only on public.whatsapp_log for all to authenticated using(public.is_admin()) with check(public.is_admin());

-- SEGURANÇA: nunca usar a chave service_role no navegador ou no GitHub.
-- O lote compartilhado não concede acesso automático a outras cobranças do titular.


-- Pontal da Serra Web v0.2: executar no SQL Editor do Supabase após schema.sql v0.1.
-- Idempotente nas estruturas; apenas o usuário síndico pode lançar gastos e acessar anexos.
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS monthly_fee numeric(13,2) CHECK (monthly_fee >= 0);
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS pump_inside_general boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.expenses (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 kind text not null check (kind in ('expense','fee')),
 amount numeric(13,2) not null check (amount > 0),
 scope text not null check (scope in ('built','all','lot')),
 start_period text not null check (start_period ~ '^[0-9]{4}-[0-9]{2}$'),
 end_period text not null check (end_period ~ '^[0-9]{4}-[0-9]{2}$' and end_period >= start_period),
 notes text,
 receipt_path text,
 receipt_name text,
 created_at timestamptz not null default now()
);
CREATE TABLE IF NOT EXISTS public.employee_payouts (
 id uuid primary key default gen_random_uuid(),
 type text not null check (type in ('13','vacation')),
 amount numeric(13,2) not null check (amount > 0),
 paid_at date not null,
 period_id text not null check (period_id ~ '^[0-9]{4}-[0-9]{2}$'),
 notes text,
 receipt_path text,
 receipt_name text,
 created_at timestamptz not null default now()
);
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_payouts ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='expenses' AND policyname='expenses_admin_manage') THEN
    CREATE POLICY expenses_admin_manage ON public.expenses FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
  END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='employee_payouts' AND policyname='employee_payouts_admin_manage') THEN
    CREATE POLICY employee_payouts_admin_manage ON public.employee_payouts FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
  END IF;
END $$;

-- Armazenamento PRIVADO de fotos, recibos e notas fiscais.
INSERT INTO storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
VALUES('expense-receipts','expense-receipts',false,5242880,ARRAY['image/jpeg','image/png','image/webp','application/pdf'])
ON CONFLICT(id) DO UPDATE SET public=false, file_size_limit=5242880, allowed_mime_types=EXCLUDED.allowed_mime_types;
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='pontal_receipts_admin_select') THEN
    CREATE POLICY pontal_receipts_admin_select ON storage.objects FOR SELECT TO authenticated USING(bucket_id='expense-receipts' AND public.is_admin());
  END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='pontal_receipts_admin_insert') THEN
    CREATE POLICY pontal_receipts_admin_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='expense-receipts' AND public.is_admin());
  END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='pontal_receipts_admin_update') THEN
    CREATE POLICY pontal_receipts_admin_update ON storage.objects FOR UPDATE TO authenticated USING(bucket_id='expense-receipts' AND public.is_admin()) WITH CHECK(bucket_id='expense-receipts' AND public.is_admin());
  END IF;
END $$;


-- Pontal da Serra 0.3.1. Aplicar depois do esquema inicial. Transação idempotente.

ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS monthly_fee numeric(13,2) CHECK(monthly_fee>=0);
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS opening_balance_reviewed boolean NOT NULL DEFAULT true;
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS opening_balance_source text;
ALTER TABLE public.owners DROP CONSTRAINT IF EXISTS owners_opening_balance_check;
ALTER TABLE public.lots ADD COLUMN IF NOT EXISTS monthly_fee numeric(13,2) CHECK(monthly_fee>=0);
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS pump_inside_general boolean;
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS water_unit_confirmed boolean NOT NULL DEFAULT false;
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS financial_snapshot jsonb;
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS caretaker_salary_in_fee boolean NOT NULL DEFAULT false;
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS caretaker_energy_prev numeric(15,3) NOT NULL DEFAULT 0;
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS caretaker_energy_curr numeric(15,3) NOT NULL DEFAULT 0;
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS caretaker_water_prev numeric(15,3) NOT NULL DEFAULT 0;
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS caretaker_water_curr numeric(15,3) NOT NULL DEFAULT 0;
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS review_flags jsonb NOT NULL DEFAULT '[]';
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS snapshot jsonb NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS public.financial_links(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),lot_id uuid NOT NULL REFERENCES public.lots(id) ON DELETE RESTRICT,
 owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,built boolean NOT NULL DEFAULT true,
 monthly_fee numeric(13,2) NOT NULL CHECK(monthly_fee>=0),created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(lot_id,owner_id));
CREATE TABLE IF NOT EXISTS public.fee_rules(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
 amount numeric(13,2) NOT NULL CHECK(amount>=0),start_period text NOT NULL CHECK(start_period~'^\d{4}-(0[1-9]|1[0-2])$'),
 end_period text CHECK(end_period IS NULL OR (end_period~'^\d{4}-(0[1-9]|1[0-2])$' AND end_period>=start_period)),
 reason text NOT NULL DEFAULT '',created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(owner_id,start_period));
CREATE TABLE IF NOT EXISTS public.allocation_rules(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
 start_period text NOT NULL CHECK(start_period~'^\d{4}-(0[1-9]|1[0-2])$'),
 end_period text CHECK(end_period IS NULL OR (end_period~'^\d{4}-(0[1-9]|1[0-2])$' AND end_period>=start_period)),
 settings jsonb NOT NULL,fee_override numeric(13,2) CHECK(fee_override>=0),reason text NOT NULL CHECK(length(trim(reason))>0),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(owner_id,start_period));
CREATE INDEX IF NOT EXISTS allocation_rules_owner_period ON public.allocation_rules(owner_id,start_period);
CREATE TABLE IF NOT EXISTS public.expenses(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),title text NOT NULL,kind text NOT NULL CHECK(kind IN('expense','fee')),
 amount numeric(13,2) NOT NULL CHECK(amount>0),scope text NOT NULL,
 start_period text NOT NULL CHECK(start_period~'^\d{4}-(0[1-9]|1[0-2])$'),
 end_period text NOT NULL CHECK(end_period>=start_period AND end_period~'^\d{4}-(0[1-9]|1[0-2])$'),
 notes text,receipt_path text,receipt_name text,created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'monthly';
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS target_owner_ids uuid[] NOT NULL DEFAULT '{}';
ALTER TABLE public.expenses DROP CONSTRAINT IF EXISTS expenses_scope_check;
ALTER TABLE public.expenses ADD CONSTRAINT expenses_scope_check CHECK(scope IN('built','all','lot','selected'));
ALTER TABLE public.expenses DROP CONSTRAINT IF EXISTS expenses_mode_check;
ALTER TABLE public.expenses ADD CONSTRAINT expenses_mode_check CHECK(mode IN('monthly','installments'));
CREATE TABLE IF NOT EXISTS public.employee_payouts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),type text NOT NULL CHECK(type IN('13','vacation')),
 amount numeric(13,2) NOT NULL CHECK(amount>0),paid_at date NOT NULL,
 period_id text NOT NULL CHECK(period_id~'^\d{4}-(0[1-9]|1[0-2])$'),notes text,receipt_path text,receipt_name text,
 created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.solar_participants(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL UNIQUE REFERENCES public.owners(id) ON DELETE RESTRICT,
 quota numeric(13,2) NOT NULL CHECK(quota>0),lot_ids uuid[] NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.solar_transactions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),participant_id uuid NOT NULL REFERENCES public.solar_participants(id) ON DELETE RESTRICT,
 kind text NOT NULL CHECK(kind IN('payment','refund','reversal','adjustment')),
 amount numeric(13,2) NOT NULL CHECK(amount<>0 AND(kind='adjustment' OR amount>0)),paid_at date NOT NULL,
 reference text NOT NULL CHECK(length(trim(reference))>0),source_key text NOT NULL UNIQUE,
 receipt_path text,receipt_name text,source_reported boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.import_batches(
 id text PRIMARY KEY,source_name text NOT NULL,payload jsonb NOT NULL,report jsonb NOT NULL DEFAULT '{}',
 imported_by uuid REFERENCES auth.users(id),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.access_invites(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
 token_hash text NOT NULL UNIQUE CHECK(token_hash~'^[a-f0-9]{64}$'),expires_at timestamptz NOT NULL,
 created_by uuid NOT NULL REFERENCES auth.users(id),created_at timestamptz NOT NULL DEFAULT now(),
 redeemed_by uuid REFERENCES auth.users(id),redeemed_at timestamptz,revoked boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS public.audit_log(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,table_name text NOT NULL,record_id text,operation text NOT NULL,
 actor uuid,old_data jsonb,new_data jsonb,created_at timestamptz NOT NULL DEFAULT now());

REVOKE ALL ON public.app_admins FROM anon;
GRANT SELECT ON public.app_admins TO authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.app_admins FROM authenticated;

-- Regras administrativas são privadas; condôminos recebem apenas suas faturas.
DO $$DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['owners','lots','periods','meter_readings','invoices','payments','announcements','lot_access','owner_members','payment_config','whatsapp_log','financial_links','fee_rules','allocation_rules','expenses','employee_payouts','solar_participants','solar_transactions','import_batches','access_invites','audit_log'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM anon',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO authenticated',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['financial_links','fee_rules','allocation_rules','expenses','employee_payouts','solar_participants','solar_transactions','import_batches'] LOOP
  EXECUTE format('DROP POLICY IF EXISTS pontal_admin_manage ON public.%I',t);
  EXECUTE format('CREATE POLICY pontal_admin_manage ON public.%I FOR ALL TO authenticated USING(public.is_admin()) WITH CHECK(public.is_admin())',t);
 END LOOP;
END$$;
REVOKE INSERT,UPDATE,DELETE ON public.audit_log,public.access_invites FROM authenticated;
DROP POLICY IF EXISTS pontal_audit_admin_read ON public.audit_log;
CREATE POLICY pontal_audit_admin_read ON public.audit_log FOR SELECT TO authenticated USING(public.is_admin());
DROP POLICY IF EXISTS pontal_invites_admin_read ON public.access_invites;
CREATE POLICY pontal_invites_admin_read ON public.access_invites FOR SELECT TO authenticated USING(public.is_admin());
DROP POLICY IF EXISTS pontal_financial_link_owner_read ON public.financial_links;
CREATE POLICY pontal_financial_link_owner_read ON public.financial_links FOR SELECT TO authenticated USING(public.can_view_owner(owner_id));
DROP POLICY IF EXISTS pontal_solar_owner_read ON public.solar_participants;
CREATE POLICY pontal_solar_owner_read ON public.solar_participants FOR SELECT TO authenticated USING(public.can_view_owner(owner_id));
DROP POLICY IF EXISTS pontal_solar_transaction_owner_read ON public.solar_transactions;
CREATE POLICY pontal_solar_transaction_owner_read ON public.solar_transactions FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.solar_participants p WHERE p.id=participant_id AND public.can_view_owner(p.owner_id)));
DROP POLICY IF EXISTS lots_select ON public.lots;
CREATE POLICY lots_select ON public.lots FOR SELECT TO authenticated USING(public.is_admin() OR public.can_view_owner(owner_id) OR EXISTS(SELECT 1 FROM public.lot_access a WHERE a.lot_id=lots.id AND public.can_view_owner(a.owner_id)) OR EXISTS(SELECT 1 FROM public.financial_links a WHERE a.lot_id=lots.id AND public.can_view_owner(a.owner_id)));

-- Uma conta recém-criada sem convite ainda não é integrante do condomínio.
DROP POLICY IF EXISTS payment_config_select ON public.payment_config;
CREATE POLICY payment_config_select ON public.payment_config FOR SELECT TO authenticated USING(public.is_admin() OR EXISTS(SELECT 1 FROM public.owners o WHERE public.can_view_owner(o.id)));
DROP POLICY IF EXISTS announcements_select ON public.announcements;
CREATE POLICY announcements_select ON public.announcements FOR SELECT TO authenticated USING(public.is_admin() OR EXISTS(SELECT 1 FROM public.owners o WHERE public.can_view_owner(o.id) AND(announcements.audience='all' OR o.id::text=ANY(announcements.target_owner_ids))));

CREATE OR REPLACE FUNCTION public.pontal_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.audit_log(table_name,record_id,operation,actor,old_data,new_data)
 VALUES(TG_TABLE_NAME,coalesce(to_jsonb(NEW)->>'id',to_jsonb(OLD)->>'id'),TG_OP,auth.uid(),CASE WHEN TG_OP<>'INSERT' THEN to_jsonb(OLD) END,CASE WHEN TG_OP<>'DELETE' THEN to_jsonb(NEW) END);
 RETURN coalesce(NEW,OLD);
END$$;
CREATE OR REPLACE FUNCTION public.pontal_guard_rule() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE r record;k text;v jsonb;candidate jsonb;
BEGIN
 -- O mesmo bloqueio é usado no fechamento para serializar regra e emissão.
 PERFORM pg_advisory_xact_lock(175471,31);
 FOR candidate IN SELECT x FROM jsonb_array_elements(jsonb_build_array(CASE WHEN TG_OP<>'INSERT' THEN to_jsonb(OLD) END,CASE WHEN TG_OP<>'DELETE' THEN to_jsonb(NEW) END)) x WHERE x<>'null'::jsonb LOOP
  IF EXISTS(SELECT 1 FROM public.periods p WHERE p.status='closed' AND p.id>=candidate->>'start_period' AND(candidate->>'end_period' IS NULL OR p.id<=candidate->>'end_period')) THEN RAISE EXCEPTION 'A regra alcança competência fechada. Crie nova vigência.';END IF;
 END LOOP;
 IF TG_OP<>'DELETE' AND TG_TABLE_NAME='allocation_rules' THEN
  IF jsonb_typeof(NEW.settings)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(NEW.settings))<>4 THEN RAISE EXCEPTION 'Configuração de rateio inválida';END IF;
  FOREACH k IN ARRAY ARRAY['caretaker','lighting','provision','extra'] LOOP
   v:=NEW.settings->k;
   IF v IS NULL OR jsonb_typeof(v)<>'object' OR coalesce(v->>'mode','') NOT IN('auto','include','exclude') OR jsonb_typeof(v->'shares')<>'number' THEN RAISE EXCEPTION 'Participação ou cotas inválidas: %',k;END IF;
   IF (v->>'shares')::numeric<0.01 OR (v->>'shares')::numeric>1000 OR round((v->>'shares')::numeric,2)<>(v->>'shares')::numeric THEN RAISE EXCEPTION 'Número de cotas inválido: %',k;END IF;
  END LOOP;
  NEW.updated_at:=now();
 END IF;
 RETURN coalesce(NEW,OLD);
END$$;
CREATE OR REPLACE FUNCTION public.pontal_guard_financial_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_TABLE_NAME='periods' THEN
  IF TG_OP<>'INSERT' AND OLD.status='closed' THEN RAISE EXCEPTION 'Competência fechada: lançamentos preservados';END IF;
 ELSIF TG_TABLE_NAME='meter_readings' THEN
  IF EXISTS(SELECT 1 FROM public.periods WHERE status='closed' AND id IN(coalesce(to_jsonb(OLD)->>'period_id',''),coalesce(to_jsonb(NEW)->>'period_id',''))) THEN RAISE EXCEPTION 'Leitura de competência fechada';END IF;
 ELSIF TG_TABLE_NAME='invoices' THEN
  IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Fatura emitida: use retificação auditável';END IF;
 ELSIF TG_TABLE_NAME='owners' AND TG_OP='UPDATE' THEN
  IF NEW.opening_balance IS DISTINCT FROM OLD.opening_balance AND EXISTS(SELECT 1 FROM public.invoices WHERE owner_id=OLD.id) THEN RAISE EXCEPTION 'Saldo inicial já utilizado em fatura. Registre um ajuste identificado.';END IF;
 END IF;
 RETURN coalesce(NEW,OLD);
END$$;
DO $$DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['allocation_rules','fee_rules'] LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS pontal_guard_rule ON public.%I',t);
  EXECUTE format('CREATE TRIGGER pontal_guard_rule BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.pontal_guard_rule()',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['periods','meter_readings','invoices','owners'] LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS pontal_guard_history ON public.%I',t);
  EXECUTE format('CREATE TRIGGER pontal_guard_history BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.pontal_guard_financial_history()',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['allocation_rules','fee_rules','financial_links','periods','invoices','owners','payments','solar_transactions','owner_members'] LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS pontal_audit_change ON public.%I',t);
  EXECUTE format('CREATE TRIGGER pontal_audit_change AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.pontal_audit()',t);
 END LOOP;
END$$;

CREATE OR REPLACE FUNCTION public.pontal_capabilities() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;RETURN jsonb_build_object('version','0.3.1');END$$;
CREATE OR REPLACE FUNCTION public.pontal_source_snapshot() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t text;value jsonb;result jsonb:='{}';BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 FOREACH t IN ARRAY ARRAY['owners','lots','periods','meter_readings','invoices','payments','expenses','financial_links','fee_rules','solar_participants','allocation_rules'] LOOP
  EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(r)-''created_at''-''closed_at''-''issued_at''-''updated_at'' ORDER BY r.id),''[]''::jsonb) FROM public.%I r',t) INTO value;
  result:=jsonb_set(result,ARRAY[t],value);
 END LOOP;RETURN result;
END$$;
CREATE OR REPLACE FUNCTION public.pontal_close_month(p_period text,p_invoices jsonb,p_summary jsonb,p_source jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.periods;item jsonb;v numeric;target integer;issued timestamptz:=now();BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 -- A fotografia da origem deve ser exatamente a que o administrador conferiu.
 LOCK TABLE public.owners,public.lots,public.meter_readings,public.payments,public.financial_links,public.fee_rules,public.allocation_rules,public.expenses IN SHARE MODE;
 SELECT * INTO p FROM public.periods WHERE id=p_period FOR UPDATE;
 IF NOT FOUND OR p.status<>'draft' THEN RAISE EXCEPTION 'Competência inexistente ou já fechada';END IF;
 IF p_source IS DISTINCT FROM public.pontal_source_snapshot() THEN RAISE EXCEPTION 'Dados alterados desde a conferência. Recarregue e confira novamente.';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p.review_flags) x WHERE NOT coalesce((x->>'resolved')::boolean,false)) THEN RAISE EXCEPTION 'Há pendências de importação a conferir';END IF;
 IF NOT p.water_unit_confirmed OR p.pump_inside_general IS NULL THEN RAISE EXCEPTION 'Confira medidores e unidade da água';END IF;
 IF EXISTS(SELECT 1 FROM public.owners WHERE active AND NOT opening_balance_reviewed) THEN RAISE EXCEPTION 'Confira os saldos de abertura';END IF;
 IF abs(coalesce((p_summary->>'energyDifference')::numeric,999999))>0.01 THEN RAISE EXCEPTION 'Energia não conciliada';END IF;
 IF EXISTS(SELECT 1 FROM public.invoices WHERE period_id>=p_period) THEN RAISE EXCEPTION 'Já há faturas neste mês ou em mês posterior';END IF;
 IF jsonb_typeof(p_invoices)<>'array' OR jsonb_array_length(p_invoices)=0 THEN RAISE EXCEPTION 'Faturas não informadas';END IF;
 SELECT count(*) INTO target FROM public.owners o WHERE o.active AND(EXISTS(SELECT 1 FROM public.lots l WHERE l.owner_id=o.id) OR EXISTS(SELECT 1 FROM public.financial_links l WHERE l.owner_id=o.id));
 IF jsonb_array_length(p_invoices)<>target OR (SELECT count(DISTINCT x->>'owner_id') FROM jsonb_array_elements(p_invoices) x)<>target THEN RAISE EXCEPTION 'Confira a lista de responsáveis a faturar';END IF;
 FOR item IN SELECT * FROM jsonb_array_elements(p_invoices) LOOP
  IF item->>'period_id'<>p_period OR NOT EXISTS(SELECT 1 FROM public.owners o WHERE o.id=(item->>'owner_id')::uuid AND o.active) THEN RAISE EXCEPTION 'Responsável ou competência inválidos';END IF;
  SELECT coalesce(sum((x->>'amount')::numeric),0) INTO v FROM jsonb_array_elements(item->'items') x;
  IF round(v,2)<>(item->>'current_amount')::numeric OR v<0 THEN RAISE EXCEPTION 'Total da fatura não corresponde aos itens';END IF;
  INSERT INTO public.invoices(id,period_id,owner_id,due_date,items,current_amount,previous_balance_at_issue,issued_at,snapshot)
  VALUES((item->>'id')::uuid,p_period,(item->>'owner_id')::uuid,p.due_date,item->'items',round(v,2),(item->>'previous_balance_at_issue')::numeric,issued,item->'snapshot');
 END LOOP;
 UPDATE public.periods SET status='closed',closed_at=issued,financial_snapshot=p_summary WHERE id=p_period;
 RETURN jsonb_build_object('ok',true,'invoices',target);
END$$;

CREATE OR REPLACE FUNCTION public.pontal_issue_invite(p_owner uuid,p_token_hash text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 IF p_token_hash!~'^[a-f0-9]{64}$' OR NOT EXISTS(SELECT 1 FROM public.owners WHERE id=p_owner AND active) THEN RAISE EXCEPTION 'Convite inválido';END IF;
 UPDATE public.access_invites SET revoked=true WHERE owner_id=p_owner AND redeemed_at IS NULL AND NOT revoked;
 INSERT INTO public.access_invites(owner_id,token_hash,expires_at,created_by)VALUES(p_owner,p_token_hash,now()+interval '30 days',auth.uid());
 RETURN jsonb_build_object('ok',true);
END$$;
CREATE OR REPLACE FUNCTION public.pontal_redeem_invite(p_code text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE invitation public.access_invites;uid uuid:=auth.uid();BEGIN
 IF uid IS NULL THEN RETURN jsonb_build_object('ok',false,'message','Entre na sua conta antes de informar o convite.');END IF;
 IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=uid AND email_confirmed_at IS NOT NULL) THEN RETURN jsonb_build_object('ok',false,'message','Confirme seu e-mail antes de vincular o acesso.');END IF;
 IF p_code!~'^[a-f0-9]{64}$' THEN RETURN jsonb_build_object('ok',false,'message','Convite inválido, utilizado ou expirado.');END IF;
 SELECT * INTO invitation FROM public.access_invites WHERE token_hash=encode(sha256(convert_to(p_code,'UTF8')),'hex') FOR UPDATE;
 IF NOT FOUND OR invitation.revoked OR invitation.redeemed_at IS NOT NULL OR invitation.expires_at<=now() OR NOT EXISTS(SELECT 1 FROM public.owners WHERE id=invitation.owner_id AND active) THEN RETURN jsonb_build_object('ok',false,'message','Convite inválido, utilizado ou expirado. Solicite outro ao síndico.');END IF;
 INSERT INTO public.owner_members(owner_id,user_id)VALUES(invitation.owner_id,uid) ON CONFLICT DO NOTHING;
 UPDATE public.access_invites SET redeemed_by=uid,redeemed_at=now() WHERE id=invitation.id;
 RETURN jsonb_build_object('ok',true);
END$$;

CREATE OR REPLACE FUNCTION public.pontal_import_solar(p_participants jsonb,p_transactions jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE x jsonb;old public.solar_transactions;BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 PERFORM pg_advisory_xact_lock(175471,32);
 FOR x IN SELECT * FROM jsonb_array_elements(p_participants) LOOP
  IF EXISTS(SELECT 1 FROM public.solar_participants WHERE owner_id=(x->>'owner_id')::uuid AND quota<>(x->>'quota')::numeric) THEN RAISE EXCEPTION 'Cota já cadastrada com outro valor';END IF;
  INSERT INTO public.solar_participants(id,owner_id,quota,lot_ids)VALUES((x->>'id')::uuid,(x->>'owner_id')::uuid,(x->>'quota')::numeric,ARRAY(SELECT value::uuid FROM jsonb_array_elements_text(x->'lot_ids'))) ON CONFLICT(owner_id) DO NOTHING;
 END LOOP;
 FOR x IN SELECT * FROM jsonb_array_elements(p_transactions) LOOP
  SELECT * INTO old FROM public.solar_transactions WHERE source_key=x->>'source_key';
  IF FOUND THEN
   IF old.participant_id<>(x->>'participant_id')::uuid OR old.kind<>x->>'kind' OR old.amount<>(x->>'amount')::numeric OR old.paid_at<>(x->>'paid_at')::date OR old.reference<>x->>'reference' THEN RAISE EXCEPTION 'Chave de importação repetida com dados diferentes';END IF;
  ELSE
   INSERT INTO public.solar_transactions(id,participant_id,kind,amount,paid_at,reference,source_key,receipt_path,receipt_name,source_reported)
   VALUES((x->>'id')::uuid,(x->>'participant_id')::uuid,x->>'kind',(x->>'amount')::numeric,(x->>'paid_at')::date,x->>'reference',x->>'source_key',x->>'receipt_path',x->>'receipt_name',coalesce((x->>'source_reported')::boolean,false));
  END IF;
 END LOOP;RETURN jsonb_build_object('ok',true);
END$$;

-- Funções de gatilho não são pontos de entrada da API.
REVOKE ALL ON FUNCTION public.pontal_audit(),public.pontal_guard_rule(),public.pontal_guard_financial_history() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.pontal_capabilities(),public.pontal_source_snapshot(),public.pontal_close_month(text,jsonb,jsonb,jsonb),public.pontal_issue_invite(uuid,text),public.pontal_redeem_invite(text),public.pontal_import_solar(jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_capabilities(),public.pontal_source_snapshot(),public.pontal_close_month(text,jsonb,jsonb,jsonb),public.pontal_issue_invite(uuid,text),public.pontal_redeem_invite(text),public.pontal_import_solar(jsonb,jsonb) TO authenticated;



-- Função administrativa de importação. O arquivo público contém somente código,
-- nunca nomes, saldos, contatos ou dados reais do condomínio.

CREATE OR REPLACE FUNCTION public.pontal_import_real_data(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d jsonb;x jsonb;o public.owners;l public.lots;s public.solar_participants;key text;existing jsonb;
 owner_map jsonb:='{}';lot_map jsonb:='{}';solar_map jsonb:='{}';v_owner uuid;lot_id uuid;sid uuid;count_new integer:=0;count_preserved integer:=0;extra_owners integer:=0;extra_names text;extra_flags jsonb;report jsonb;
BEGIN
 IF NOT public.is_admin() AND NOT(session_user='postgres' AND current_setting('role',true)='none' AND auth.uid() IS NULL) THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 PERFORM pg_advisory_xact_lock(175471,31);PERFORM pg_advisory_xact_lock(175471,32);
 IF p_payload->>'format'<>'pontal-serra-import-v1' OR coalesce(p_payload->>'batch_id','')!~'^[a-f0-9]{64}$' OR pg_column_size(p_payload)>10485760 THEN RAISE EXCEPTION 'Arquivo de importação inválido';END IF;
 SELECT payload INTO existing FROM public.import_batches WHERE id=p_payload->>'batch_id';
 IF FOUND THEN
  IF existing IS DISTINCT FROM p_payload THEN RAISE EXCEPTION 'A identificação da importação já existe com outros dados';END IF;
  RETURN jsonb_build_object('ok',true,'already_imported',true);
 END IF;
 d:=p_payload->'data';
 IF jsonb_typeof(d->'owners')<>'array' OR jsonb_array_length(d->'owners')=0 OR jsonb_array_length(d->'owners')>1000 THEN RAISE EXCEPTION 'Lista de responsáveis inválida';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(d->'periods') AS entry(value) JOIN public.periods p ON p.id=entry.value->>'id' WHERE p.status='closed') THEN RAISE EXCEPTION 'A importação inclui competência fechada; os lançamentos foram preservados';END IF;
 FOR x IN SELECT * FROM jsonb_array_elements(d->'owners') LOOP
  SELECT * INTO o FROM public.owners WHERE id=(x->>'id')::uuid;
  IF NOT FOUND THEN
   IF (SELECT count(*) FROM public.owners WHERE upper(trim(name))=upper(trim(x->>'name')))>1 THEN RAISE EXCEPTION 'Há responsáveis com mesmo nome. Confira o cadastro antes de importar';END IF;
   SELECT * INTO o FROM public.owners WHERE upper(trim(name))=upper(trim(x->>'name'));
  END IF;
  IF o.id IS NULL THEN
   INSERT INTO public.owners(id,name,whatsapp,opening_balance,monthly_fee,active,opening_balance_reviewed,opening_balance_source)
   VALUES((x->>'id')::uuid,trim(x->>'name'),coalesce(x->>'whatsapp',''),(x->>'opening_balance')::numeric,(x->>'monthly_fee')::numeric,true,false,x->>'opening_balance_source') RETURNING * INTO o;
   count_new:=count_new+1;
  ELSE
   -- Não alterar titularidade de login, saldo ou taxa já cadastrados.
   count_preserved:=count_preserved+1;
  END IF;
  owner_map:=jsonb_set(owner_map,ARRAY[x->>'id'],to_jsonb(o.id::text));
 END LOOP;
 FOR x IN SELECT * FROM jsonb_array_elements(d->'lots') LOOP
  v_owner:=(owner_map->>(x->>'owner_id'))::uuid;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Lote sem responsável válido';END IF;
  SELECT * INTO l FROM public.lots WHERE number=x->>'number';
  IF FOUND AND l.owner_id<>v_owner THEN RAISE EXCEPTION 'O lote % já pertence a outro cadastro. Confira a titularidade antes de importar',l.number;END IF;
  IF NOT FOUND THEN
   INSERT INTO public.lots(id,number,owner_id,built,solar_opt_in)VALUES((x->>'id')::uuid,x->>'number',v_owner,coalesce((x->>'built')::boolean,false),coalesce((x->>'solar_opt_in')::boolean,false)) RETURNING * INTO l;
  END IF;
  lot_map:=jsonb_set(lot_map,ARRAY[x->>'id'],to_jsonb(l.id::text));
 END LOOP;
 SELECT count(*),string_agg(extra_owner.name,', ' ORDER BY extra_owner.name) INTO extra_owners,extra_names FROM public.owners extra_owner WHERE extra_owner.active AND NOT EXISTS(SELECT 1 FROM jsonb_each_text(owner_map) mapped WHERE mapped.value=extra_owner.id::text);
 extra_flags:=CASE WHEN extra_owners>0 THEN jsonb_build_array(jsonb_build_object('id','cadastros-adicionais','detail','Cadastros ativos fora desta planilha: '||extra_names||'. Confira se devem continuar ativos; inative os registros fictícios antes de emitir.','resolved',false)) ELSE '[]'::jsonb END;
 FOR x IN SELECT * FROM jsonb_array_elements(d->'periods') LOOP
  INSERT INTO public.periods(id,due_date,status,energy_rate,general_prev,general_curr,general_invoice,pump_prev,pump_curr,pump_invoice,pump_inside_general,water_divisor,water_unit_confirmed,caretaker,caretaker_salary_in_fee,caretaker_energy_prev,caretaker_energy_curr,caretaker_water_prev,caretaker_water_curr,lighting,provision,extra_amount,extra_scope,solar_per_lot,review_flags,notes)
  VALUES(x->>'id',(x->>'due_date')::date,'draft',(x->>'energy_rate')::numeric,(x->>'general_prev')::numeric,(x->>'general_curr')::numeric,(x->>'general_invoice')::numeric,(x->>'pump_prev')::numeric,(x->>'pump_curr')::numeric,(x->>'pump_invoice')::numeric,(x->>'pump_inside_general')::boolean,(x->>'water_divisor')::numeric,false,(x->>'caretaker')::numeric,coalesce((x->>'caretaker_salary_in_fee')::boolean,false),coalesce((x->>'caretaker_energy_prev')::numeric,0),coalesce((x->>'caretaker_energy_curr')::numeric,0),coalesce((x->>'caretaker_water_prev')::numeric,0),coalesce((x->>'caretaker_water_curr')::numeric,0),0,0,coalesce((x->>'extra_amount')::numeric,0),coalesce(x->>'extra_scope','built'),coalesce((x->>'solar_per_lot')::numeric,0),coalesce(x->'review_flags','[]')||extra_flags,x->>'notes')
  ON CONFLICT(id) DO UPDATE SET due_date=excluded.due_date,energy_rate=excluded.energy_rate,general_prev=excluded.general_prev,general_curr=excluded.general_curr,general_invoice=excluded.general_invoice,pump_prev=excluded.pump_prev,pump_curr=excluded.pump_curr,pump_invoice=excluded.pump_invoice,pump_inside_general=excluded.pump_inside_general,water_divisor=excluded.water_divisor,water_unit_confirmed=false,caretaker=excluded.caretaker,caretaker_salary_in_fee=excluded.caretaker_salary_in_fee,caretaker_energy_prev=excluded.caretaker_energy_prev,caretaker_energy_curr=excluded.caretaker_energy_curr,caretaker_water_prev=excluded.caretaker_water_prev,caretaker_water_curr=excluded.caretaker_water_curr,lighting=0,provision=0,review_flags=excluded.review_flags,notes=excluded.notes;
 END LOOP;
 FOR x IN SELECT * FROM jsonb_array_elements(d->'meter_readings') LOOP
  INSERT INTO public.meter_readings(id,period_id,owner_id,energy_prev,energy_curr,water_prev,water_curr)
  VALUES((x->>'id')::uuid,x->>'period_id',(owner_map->>(x->>'owner_id'))::uuid,(x->>'energy_prev')::numeric,(x->>'energy_curr')::numeric,(x->>'water_prev')::numeric,(x->>'water_curr')::numeric)
  ON CONFLICT(period_id,owner_id) DO UPDATE SET energy_prev=excluded.energy_prev,energy_curr=excluded.energy_curr,water_prev=excluded.water_prev,water_curr=excluded.water_curr;
 END LOOP;
 FOR x IN SELECT * FROM jsonb_array_elements(d->'allocation_rules') LOOP
  INSERT INTO public.allocation_rules(id,owner_id,start_period,end_period,settings,fee_override,reason)
  VALUES((x->>'id')::uuid,(owner_map->>(x->>'owner_id'))::uuid,x->>'start_period',x->>'end_period',x->'settings',(x->>'fee_override')::numeric,x->>'reason') ON CONFLICT(owner_id,start_period) DO NOTHING;
 END LOOP;
 FOR x IN SELECT * FROM jsonb_array_elements(d->'solar_participants') LOOP
  v_owner:=(owner_map->>(x->>'owner_id'))::uuid;
  SELECT * INTO s FROM public.solar_participants WHERE solar_participants.owner_id=v_owner;
  IF FOUND AND s.quota<>(x->>'quota')::numeric THEN RAISE EXCEPTION 'Cota solar já cadastrada com outro valor. Use ajuste explícito';END IF;
  IF NOT FOUND THEN
   INSERT INTO public.solar_participants(id,owner_id,quota,lot_ids)VALUES((x->>'id')::uuid,v_owner,(x->>'quota')::numeric,ARRAY(SELECT (lot_map->>value)::uuid FROM jsonb_array_elements_text(x->'lot_ids'))) RETURNING * INTO s;
  END IF;
  solar_map:=jsonb_set(solar_map,ARRAY[x->>'id'],to_jsonb(s.id::text));
 END LOOP;
 FOR x IN SELECT * FROM jsonb_array_elements(d->'solar_transactions') LOOP
  sid:=(solar_map->>(x->>'participant_id'))::uuid;
  IF EXISTS(SELECT 1 FROM public.solar_transactions WHERE source_key=x->>'source_key' AND (participant_id<>sid OR amount<>(x->>'amount')::numeric OR kind<>x->>'kind' OR paid_at<>(x->>'paid_at')::date)) THEN RAISE EXCEPTION 'Lançamento solar já importado com outros dados';END IF;
  INSERT INTO public.solar_transactions(id,participant_id,kind,amount,paid_at,reference,source_key,source_reported)
  VALUES((x->>'id')::uuid,sid,x->>'kind',(x->>'amount')::numeric,(x->>'paid_at')::date,x->>'reference',x->>'source_key',true) ON CONFLICT(source_key) DO NOTHING;
 END LOOP;
 report:=jsonb_build_object('owners_new',count_new,'owners_preserved',count_preserved,'extra_active_owners',extra_owners,'notes',p_payload->'notes','source_totals',p_payload->'source_totals');
 INSERT INTO public.import_batches(id,source_name,payload,report,imported_by)VALUES(p_payload->>'batch_id',p_payload->>'source_name',p_payload,report,auth.uid());
 RETURN jsonb_build_object('ok',true,'report',report);
END$$;
REVOKE ALL ON FUNCTION public.pontal_import_real_data(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_import_real_data(jsonb) TO authenticated;



-- Transparência coletiva: somente meses encerrados com fatura própria.
-- Não concede SELECT de períodos, submedidores ou regras alheias aos condôminos.
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS general_reading_date date;
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS pump_reading_date date;
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS caretaker_reading_date date;
ALTER TABLE public.periods ADD COLUMN IF NOT EXISTS next_reading_date date;

CREATE OR REPLACE FUNCTION public.pontal_capabilities() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;RETURN jsonb_build_object('version','0.3.2','monthly_reports',true);END$$;

CREATE OR REPLACE FUNCTION public.pontal_month_reports() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.periods;r jsonb;output jsonb:='[]';g jsonb;groups jsonb;totals jsonb;extra jsonb;item jsonb;
 k text;weights jsonb;n integer;q numeric;rate numeric;general_kwh numeric;pump_kwh numeric;individual_kwh numeric;
 caretaker_kwh numeric;caretaker_water numeric;water_total numeric;lighting_kwh numeric;pump_cost numeric;
 salary numeric;ce numeric;cw numeric;prov13 numeric;vac numeric;expected numeric;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Autenticação necessária';END IF;
 FOR p IN SELECT z.* FROM public.periods z WHERE z.status='closed' AND
 (public.is_admin() OR EXISTS(SELECT 1 FROM public.invoices i WHERE i.period_id=z.id AND public.can_view_owner(i.owner_id))) ORDER BY z.id DESC LOOP
  SELECT coalesce(jsonb_object_agg(code,amount),'{}') INTO totals FROM
   (SELECT x->>'code' code,sum((x->>'amount')::numeric) amount FROM public.invoices i CROSS JOIN LATERAL jsonb_array_elements(i.items) x WHERE i.period_id=p.id AND x ? 'code' GROUP BY x->>'code') s;
  totals:=totals||jsonb_build_object('other',(SELECT coalesce(sum((x->>'amount')::numeric),0) FROM public.invoices i CROSS JOIN LATERAL jsonb_array_elements(i.items) x WHERE i.period_id=p.id AND NOT coalesce(x->>'code' = ANY(ARRAY['energy','water','fee','salary','lighting','provision13','vacation','caretakerUtilities','legacyExtra','solar']) OR x->>'code' LIKE 'expense:%',false)),'monthly',(SELECT coalesce(sum(current_amount),0) FROM public.invoices WHERE period_id=p.id),
    'expenses',(SELECT coalesce(sum((x->>'amount')::numeric),0) FROM public.invoices i CROSS JOIN LATERAL jsonb_array_elements(i.items) x WHERE i.period_id=p.id AND x->>'code' LIKE 'expense:%'));
  general_kwh:=p.general_curr-p.general_prev;pump_kwh:=p.pump_curr-p.pump_prev;
  rate:=coalesce((p.financial_snapshot->>'rate')::numeric,nullif(p.energy_rate,0),p.general_invoice/nullif(general_kwh,0),0);
  SELECT coalesce(sum(energy_curr-energy_prev),0),coalesce(sum((water_curr-water_prev)/p.water_divisor),0) INTO individual_kwh,water_total FROM public.meter_readings m WHERE m.period_id=p.id AND EXISTS(SELECT 1 FROM public.invoices i WHERE i.period_id=p.id AND i.owner_id=m.owner_id);
  caretaker_kwh:=coalesce(p.caretaker_energy_curr-p.caretaker_energy_prev,0);
  caretaker_water:=coalesce((p.caretaker_water_curr-p.caretaker_water_prev)/p.water_divisor,0);
  water_total:=water_total+caretaker_water;
  lighting_kwh:=general_kwh-individual_kwh-caretaker_kwh-CASE WHEN p.pump_inside_general THEN pump_kwh ELSE 0 END;
  ce:=coalesce((p.financial_snapshot->'transparency'->'caretaker'->>'energy_cost')::numeric,round(caretaker_kwh*rate,2));
  cw:=coalesce((p.financial_snapshot->'transparency'->'caretaker'->>'water_cost')::numeric,round((CASE WHEN p.pump_invoice>0 THEN p.pump_invoice ELSE pump_kwh*rate END)*caretaker_water/nullif(water_total,0),2),0);
  pump_cost:=coalesce((p.financial_snapshot->'transparency'->'energy'->>'pump_cost')::numeric,CASE WHEN p.pump_invoice>0 THEN p.pump_invoice ELSE round(pump_kwh*rate,2) END);
  prov13:=coalesce((p.financial_snapshot->'provisions'->>'thirteenth')::numeric,round(p.caretaker/12,2));
  vac:=coalesce((p.financial_snapshot->'provisions'->>'vacation')::numeric,round(p.caretaker*7/36,2)-prov13);
  salary:=CASE WHEN p.caretaker_salary_in_fee THEN 0 ELSE p.caretaker END;
  expected:=round(individual_kwh*rate+lighting_kwh*rate+caretaker_kwh*rate+CASE WHEN p.pump_inside_general THEN pump_cost ELSE 0 END,2);
  groups:='{}';
  FOREACH k IN ARRAY ARRAY['caretaker','lighting','provision','extra'] LOOP
   weights:=p.financial_snapshot->'allocations'->'groups'->k->'weights';n:=NULL;q:=NULL;
   IF jsonb_typeof(weights)='object' THEN SELECT count(*) FILTER(WHERE value::numeric>0),coalesce(sum(value::numeric),0) INTO n,q FROM jsonb_each_text(weights);END IF;
   g:=jsonb_build_object('count',n,'quotas',q,'amount',CASE k WHEN 'caretaker' THEN coalesce((totals->>'salary')::numeric,0)+coalesce((totals->>'caretakerUtilities')::numeric,0) WHEN 'lighting' THEN coalesce((totals->>'lighting')::numeric,0) WHEN 'provision' THEN coalesce((totals->>'provision13')::numeric,0)+coalesce((totals->>'vacation')::numeric,0) ELSE coalesce((totals->>'legacyExtra')::numeric,0) END);
   groups:=jsonb_set(groups,ARRAY[k],g);
  END LOOP;
  extra:='[]';
  -- Somente descrições de despesas e critérios públicos já congelados no fechamento.
  FOR item IN SELECT x FROM jsonb_array_elements(coalesce(p.financial_snapshot->'transparency'->'expenses','[]')) x LOOP
   extra:=extra||jsonb_build_array(jsonb_build_object('label',item->>'label','amount',(item->>'amount')::numeric,'scope',item->>'scope','mode',item->>'mode','start_period',item->>'start_period','end_period',item->>'end_period','count',(item->>'count')::integer,'quotas',(item->>'quotas')::numeric));
  END LOOP;
  IF jsonb_array_length(extra)=0 THEN
   SELECT coalesce(jsonb_agg(jsonb_build_object('label',label,'amount',amount,'scope','Não registrado','mode','monthly','start_period',p.id,'end_period',p.id)),'[]') INTO extra FROM
    (SELECT min(x->>'label') label,sum((x->>'amount')::numeric) amount FROM public.invoices i CROSS JOIN LATERAL jsonb_array_elements(i.items) x WHERE i.period_id=p.id AND x->>'code' LIKE 'expense:%' GROUP BY x->>'code') s;
  END IF;
  r:=jsonb_build_object('version',1,'period_id',p.id,'status','closed','due_date',p.due_date,'closed_at',p.closed_at,
   'dates',jsonb_build_object('general',p.general_reading_date,'pump',p.pump_reading_date,'caretaker',p.caretaker_reading_date,'next',p.next_reading_date),
   'energy',jsonb_build_object('previous',p.general_prev,'current',p.general_curr,'kwh',general_kwh,'invoice',p.general_invoice,'rate',rate,'individual_kwh',individual_kwh,'individual_cost',coalesce(totals->'energy','0'),'pump_inside',p.pump_inside_general,'pump_previous',p.pump_prev,'pump_current',p.pump_curr,'pump_kwh',pump_kwh,'pump_cost',pump_cost,'lighting_kwh',lighting_kwh,'lighting_cost',coalesce(totals->'lighting','0'),'expected',expected,'difference',p.general_invoice-expected),
   'water',jsonb_build_object('divisor',p.water_divisor,'confirmed',p.water_unit_confirmed,'total',water_total,'ranches',water_total-caretaker_water,'caretaker',caretaker_water,'rate',coalesce(pump_cost/nullif(water_total,0),0)),
   'caretaker',jsonb_build_object('salary',p.caretaker,'salary_in_fee',p.caretaker_salary_in_fee,'energy_previous',p.caretaker_energy_prev,'energy_current',p.caretaker_energy_curr,'energy_kwh',caretaker_kwh,'energy_cost',ce,'water_previous',p.caretaker_water_prev,'water_current',p.caretaker_water_curr,'water_m3',caretaker_water,'water_cost',cw,'utilities',ce+cw,'provisions',jsonb_build_object('thirteenth',prov13,'vacation',vac,'total',prov13+vac)),
   'groups',groups,'expenses',extra,'totals',totals);
  output:=output||jsonb_build_array(r);
 END LOOP;
 RETURN output;
END$$;
REVOKE ALL ON FUNCTION public.pontal_month_reports() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_month_reports() TO authenticated;


-- Identificação de síndico é cadastral; não concede privilégios aos membros do lote.
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS is_syndic boolean NOT NULL DEFAULT false;
ALTER TABLE public.access_invites ADD COLUMN IF NOT EXISTS recipient_label text NOT NULL DEFAULT '';

CREATE OR REPLACE FUNCTION public.pontal_capabilities() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;RETURN jsonb_build_object('version','0.3.4','monthly_reports',true,'access_overview',true);END$$;

CREATE OR REPLACE FUNCTION public.pontal_access_overview() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('owner_id',o.id,
  'users',coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',u.id,'email',u.email,'name',coalesce(nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),u.email),'confirmed',u.email_confirmed_at IS NOT NULL,'is_admin',EXISTS(SELECT 1 FROM public.app_admins a WHERE a.user_id=u.id)) ORDER BY u.email) FROM auth.users u WHERE u.id=o.login_user_id OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=u.id)),'[]'),
  'invites',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'recipient_label',i.recipient_label,'created_at',i.created_at,'expires_at',i.expires_at,'redeemed_at',i.redeemed_at,'revoked',i.revoked) ORDER BY i.created_at DESC) FROM public.access_invites i WHERE i.owner_id=o.id),'[]'))),'[]') INTO result FROM public.owners o;
 RETURN result;
END$$;

CREATE OR REPLACE FUNCTION public.pontal_issue_personal_invite(p_owner uuid,p_token_hash text,p_recipient_label text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 IF p_token_hash!~'^[a-f0-9]{64}$' OR NOT EXISTS(SELECT 1 FROM public.owners WHERE id=p_owner AND active) OR length(coalesce(p_recipient_label,''))>100 THEN RAISE EXCEPTION 'Convite inválido';END IF;
 -- Cada pessoa recebe convite próprio; criar o do pai não invalida o do filho.
 INSERT INTO public.access_invites(owner_id,token_hash,expires_at,created_by,recipient_label)VALUES(p_owner,p_token_hash,now()+interval '30 days',auth.uid(),trim(coalesce(p_recipient_label,'')));
 RETURN jsonb_build_object('ok',true);
END$$;
-- Compatível com janelas anteriores, sem revogar os demais convites do mesmo lote.
CREATE OR REPLACE FUNCTION public.pontal_issue_invite(p_owner uuid,p_token_hash text) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$SELECT public.pontal_issue_personal_invite(p_owner,p_token_hash,'')$$;

CREATE OR REPLACE FUNCTION public.pontal_revoke_invite(p_invite uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 UPDATE public.access_invites SET revoked=true WHERE id=p_invite AND redeemed_at IS NULL AND NOT revoked;
END$$;
REVOKE ALL ON FUNCTION public.pontal_access_overview(),public.pontal_issue_personal_invite(uuid,text,text),public.pontal_revoke_invite(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_access_overview(),public.pontal_issue_personal_invite(uuid,text,text),public.pontal_revoke_invite(uuid) TO authenticated;


-- 0.3.5: reabertura auditada e documentos privados do condomínio.

CREATE TABLE IF NOT EXISTS public.month_reopen_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),period_id text NOT NULL,
 reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 10 AND 1000),
 reopened_by uuid REFERENCES auth.users(id),reopened_at timestamptz NOT NULL DEFAULT now(),
 old_period jsonb NOT NULL,old_invoices jsonb NOT NULL
);
ALTER TABLE public.month_reopen_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.month_reopen_events FROM anon,authenticated;
GRANT SELECT ON public.month_reopen_events TO authenticated;
DROP POLICY IF EXISTS reopen_admin_read ON public.month_reopen_events;
CREATE POLICY reopen_admin_read ON public.month_reopen_events FOR SELECT TO authenticated USING(public.is_admin());

CREATE OR REPLACE FUNCTION public.pontal_guard_financial_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE permitted boolean:=false;month_id text;
BEGIN
 month_id:=CASE WHEN TG_TABLE_NAME='periods' THEN coalesce(to_jsonb(OLD)->>'id',to_jsonb(NEW)->>'id') ELSE coalesce(to_jsonb(OLD)->>'period_id',to_jsonb(NEW)->>'period_id') END;
 -- Só a função privilegiada pode atravessar esta proteção. Um usuário que definir
 -- a variável por conta própria continua sem o papel proprietário da função.
 permitted:=TG_TABLE_NAME IN('periods','invoices') AND current_setting('pontal.reopening',true)=month_id
 AND current_user=(SELECT pg_catalog.pg_get_userbyid(p.proowner) FROM pg_catalog.pg_proc p WHERE p.oid='public.pontal_reopen_month(text,text)'::pg_catalog.regprocedure);
 IF permitted THEN
  IF TG_TABLE_NAME='invoices' AND TG_OP='DELETE' THEN RETURN OLD;END IF;
  IF TG_TABLE_NAME='periods' AND TG_OP='UPDATE' THEN IF OLD.status='closed' AND NEW.status='draft' THEN RETURN NEW;END IF;END IF;
 END IF;
 IF TG_TABLE_NAME='periods' THEN
  IF TG_OP<>'INSERT' AND OLD.status='closed' THEN RAISE EXCEPTION 'Competência fechada: lançamentos preservados';END IF;
 ELSIF TG_TABLE_NAME='meter_readings' THEN
  IF EXISTS(SELECT 1 FROM public.periods WHERE status='closed' AND id IN(coalesce(to_jsonb(OLD)->>'period_id',''),coalesce(to_jsonb(NEW)->>'period_id',''))) THEN RAISE EXCEPTION 'Leitura de competência fechada';END IF;
 ELSIF TG_TABLE_NAME='invoices' THEN
  IF TG_OP='INSERT' AND EXISTS(SELECT 1 FROM public.month_reopen_events e CROSS JOIN LATERAL jsonb_array_elements(e.old_invoices) i WHERE i->>'id'=NEW.id::text) THEN RAISE EXCEPTION 'Identificador de fatura arquivada não pode ser reutilizado';END IF;
  IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Fatura emitida: use a reabertura auditada';END IF;
 ELSIF TG_TABLE_NAME='owners' AND TG_OP='UPDATE' THEN
  IF NEW.opening_balance IS DISTINCT FROM OLD.opening_balance AND EXISTS(SELECT 1 FROM public.invoices WHERE owner_id=OLD.id) THEN RAISE EXCEPTION 'Saldo inicial já utilizado em fatura. Registre um ajuste identificado.';END IF;
 END IF;
 RETURN coalesce(NEW,OLD);
END$$;

CREATE OR REPLACE FUNCTION public.pontal_reopen_month(p_period text,p_reason text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.periods;old_bills jsonb;event_id uuid;BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 IF length(trim(coalesce(p_reason,''))) NOT BETWEEN 10 AND 1000 THEN RAISE EXCEPTION 'Informe um motivo de 10 a 1.000 caracteres';END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 LOCK TABLE public.periods,public.invoices,public.payments,public.employee_payouts,public.whatsapp_log IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO p FROM public.periods WHERE id=p_period FOR UPDATE;
 IF NOT FOUND OR p.status<>'closed' THEN RAISE EXCEPTION 'O mês não está fechado';END IF;
 IF p.closed_at IS NULL THEN RAISE EXCEPTION 'Fechamento sem data: precisa de conferência administrativa';END IF;
 IF EXISTS(SELECT 1 FROM public.periods WHERE id>p_period AND status='closed') OR EXISTS(SELECT 1 FROM public.invoices WHERE period_id>p_period) THEN RAISE EXCEPTION 'Existe mês posterior fechado ou com faturas. Reabra do mais recente para o mais antigo.';END IF;
 -- Pagamentos não têm alocação por fatura. Conservadoramente bloqueamos qualquer
 -- recebimento dos envolvidos no dia/após o fechamento ou lançado depois dele.
 IF EXISTS(SELECT 1 FROM public.payments x WHERE (x.created_at>=p.closed_at OR x.paid_at>=(p.closed_at AT TIME ZONE 'America/Sao_Paulo')::date) AND EXISTS(SELECT 1 FROM public.invoices i WHERE i.period_id=p_period AND i.owner_id=x.owner_id)) THEN RAISE EXCEPTION 'Há pagamentos que podem estar ligados às faturas. A reabertura automática está bloqueada.';END IF;
 IF EXISTS(SELECT 1 FROM public.employee_payouts WHERE period_id>=p_period) THEN RAISE EXCEPTION 'Há baixas de reservas neste mês ou depois dele. Confira antes de retificar.';END IF;
 IF EXISTS(SELECT 1 FROM public.whatsapp_log WHERE period_id=p_period AND kind='invoice') THEN RAISE EXCEPTION 'Há envio registrado de faturas. É necessária retificação acompanhada pela administração.';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY i.id),'[]') INTO old_bills FROM public.invoices i WHERE i.period_id=p_period;
 INSERT INTO public.month_reopen_events(period_id,reason,reopened_by,old_period,old_invoices) VALUES(p_period,trim(p_reason),auth.uid(),to_jsonb(p),old_bills) RETURNING id INTO event_id;
 PERFORM set_config('pontal.reopening',p_period,true);
 DELETE FROM public.invoices WHERE period_id=p_period;
 UPDATE public.periods SET status='draft',closed_at=NULL,financial_snapshot=NULL WHERE id=p_period;
 PERFORM set_config('pontal.reopening','',true);
 RETURN jsonb_build_object('ok',true,'event_id',event_id,'archived_invoices',jsonb_array_length(old_bills));
END$$;
REVOKE ALL ON FUNCTION public.pontal_reopen_month(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_reopen_month(text,text) TO authenticated;

CREATE TABLE IF NOT EXISTS public.community_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),title text NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),
 category text NOT NULL CHECK(category IN('documento','norma','aviso','contato','servico','agenda')),
 body text NOT NULL DEFAULT '' CHECK(length(body)<=12000),url text NOT NULL DEFAULT '' CHECK(url='' OR url~'^https://'),
 document_path text,document_name text,event_date date,published boolean NOT NULL DEFAULT true,
 updated_at timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.community_items ADD COLUMN IF NOT EXISTS period_id text REFERENCES public.periods(id) ON DELETE RESTRICT;
ALTER TABLE public.community_items ADD COLUMN IF NOT EXISTS context text NOT NULL DEFAULT 'condominio' CHECK(context IN('condominio','solar'));
ALTER TABLE public.community_items ADD COLUMN IF NOT EXISTS document_kind text NOT NULL DEFAULT 'geral' CHECK(document_kind IN('geral','conta_energia','leitura_geral','leitura_bomba','leitura_caseiro','leitura_individual','outro'));
ALTER TABLE public.community_items DROP CONSTRAINT IF EXISTS community_solar_no_period;
ALTER TABLE public.community_items ADD CONSTRAINT community_solar_no_period CHECK(context<>'solar' OR period_id IS NULL);
ALTER TABLE public.community_items DROP CONSTRAINT IF EXISTS community_document_period;
ALTER TABLE public.community_items ADD CONSTRAINT community_document_period CHECK(document_kind='geral' OR period_id IS NOT NULL);
ALTER TABLE public.community_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.community_items FROM anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.community_items TO authenticated;
DROP POLICY IF EXISTS community_admin ON public.community_items;
CREATE POLICY community_admin ON public.community_items FOR ALL TO authenticated USING(public.is_admin()) WITH CHECK(public.is_admin());
DROP POLICY IF EXISTS community_member_read ON public.community_items;
CREATE POLICY community_member_read ON public.community_items FOR SELECT TO authenticated USING(published AND EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id)));
DROP TRIGGER IF EXISTS pontal_audit_change ON public.community_items;
CREATE TRIGGER pontal_audit_change AFTER INSERT OR UPDATE OR DELETE ON public.community_items FOR EACH ROW EXECUTE FUNCTION public.pontal_audit();
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('condominium-documents','condominium-documents',false,5242880,ARRAY['application/pdf','image/jpeg','image/png','image/webp']) ON CONFLICT(id) DO NOTHING;
DROP POLICY IF EXISTS community_document_admin ON storage.objects;
CREATE POLICY community_document_admin ON storage.objects FOR ALL TO authenticated USING(bucket_id='condominium-documents' AND public.is_admin()) WITH CHECK(bucket_id='condominium-documents' AND public.is_admin());
DROP POLICY IF EXISTS community_document_read ON storage.objects;
CREATE POLICY community_document_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='condominium-documents' AND EXISTS(SELECT 1 FROM public.community_items c WHERE c.document_path=storage.objects.name AND c.published));
CREATE OR REPLACE FUNCTION public.pontal_capabilities() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;RETURN jsonb_build_object('version','0.3.5','monthly_reports',true,'access_overview',true,'reopen_month',true,'community',true);END$$;




CREATE TABLE IF NOT EXISTS public.improvement_notes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 title text NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),
 problem text NOT NULL CHECK(length(trim(problem)) BETWEEN 1 AND 6000),
 suggestion text NOT NULL DEFAULT '' CHECK(length(suggestion)<=6000),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','in_progress','done','not_possible')),
 app_version text NOT NULL DEFAULT '',context text NOT NULL DEFAULT '',
 resolution text NOT NULL DEFAULT '' CHECK(length(resolution)<=6000),
 resolved_version text NOT NULL DEFAULT '',created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(status NOT IN('done','not_possible') OR length(trim(resolution))>0),
 CHECK(status<>'done' OR length(trim(resolved_version))>0)
);
ALTER TABLE public.improvement_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.improvement_notes FROM anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.improvement_notes TO authenticated;
DROP POLICY IF EXISTS improvement_own_admin ON public.improvement_notes;
CREATE POLICY improvement_own_admin ON public.improvement_notes FOR ALL TO authenticated
 USING(user_id=(SELECT auth.uid()) AND public.is_admin()) WITH CHECK(user_id=(SELECT auth.uid()) AND public.is_admin());
CREATE OR REPLACE FUNCTION public.pontal_note_updated() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN NEW.updated_at:=now();NEW.created_at:=OLD.created_at;RETURN NEW;END$$;
DROP TRIGGER IF EXISTS improvement_timestamp ON public.improvement_notes;
CREATE TRIGGER improvement_timestamp BEFORE UPDATE ON public.improvement_notes FOR EACH ROW EXECUTE FUNCTION public.pontal_note_updated();
CREATE OR REPLACE FUNCTION public.pontal_capabilities() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;RETURN jsonb_build_object('version','0.3.6','monthly_reports',true,'access_overview',true,'reopen_month',true,'community',true,'improvement_notes',true,'draft_explanations',true);END$$;

-- Prévia individual publicada explicitamente pela administração; não constitui fatura.
CREATE TABLE IF NOT EXISTS public.month_explanations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 period_id text NOT NULL REFERENCES public.periods(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE CASCADE,
 report jsonb NOT NULL, own_calculation jsonb NOT NULL,
 published_at timestamptz NOT NULL DEFAULT now(), UNIQUE(period_id,owner_id)
);
ALTER TABLE public.month_explanations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.month_explanations FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.month_explanations TO authenticated;
DROP POLICY IF EXISTS explanation_read ON public.month_explanations;
CREATE POLICY explanation_read ON public.month_explanations FOR SELECT TO authenticated USING(
 public.is_admin() OR EXISTS(SELECT 1 FROM public.owners o WHERE o.id=owner_id AND o.active AND public.can_view_owner(o.id)));
CREATE OR REPLACE FUNCTION public.pontal_clear_explanations() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN DELETE FROM public.month_explanations;RETURN NULL;END$$;
REVOKE ALL ON FUNCTION public.pontal_clear_explanations() FROM PUBLIC,anon,authenticated;
DO $$DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['owners','lots','periods','meter_readings','invoices','payments','expenses','financial_links','fee_rules','allocation_rules','solar_participants'] LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS explanation_invalidate ON public.%I',t);
  EXECUTE format('CREATE TRIGGER explanation_invalidate AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.pontal_clear_explanations()',t);
 END LOOP;
END$$;
CREATE OR REPLACE FUNCTION public.pontal_publish_explanations(p_period text,p_report jsonb,p_items jsonb,p_source jsonb) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE item jsonb;oid uuid;n integer:=0;BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 LOCK TABLE public.owners,public.lots,public.periods,public.meter_readings,public.invoices,public.payments,public.expenses,public.financial_links,public.fee_rules,public.allocation_rules,public.solar_participants IN SHARE MODE;
 IF NOT EXISTS(SELECT 1 FROM public.periods WHERE id=p_period AND status='draft') THEN RAISE EXCEPTION 'A prévia exige mês em rascunho';END IF;
 IF p_source IS DISTINCT FROM public.pontal_source_snapshot() THEN RAISE EXCEPTION 'Dados alterados. Recarregue e publique novamente';END IF;
 IF p_report->>'period_id' IS DISTINCT FROM p_period OR p_report->>'status' IS DISTINCT FROM 'draft' OR jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Prévia inválida';END IF;
 DELETE FROM public.month_explanations WHERE period_id=p_period;
 FOR item IN SELECT x FROM jsonb_array_elements(p_items) x LOOP
  oid:=(item->>'owner_id')::uuid;
  IF NOT EXISTS(SELECT 1 FROM public.owners WHERE id=oid AND active) OR jsonb_typeof(item->'calculation'->'items') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Parcela inválida';END IF;
  INSERT INTO public.month_explanations(period_id,owner_id,report,own_calculation) VALUES(p_period,oid,p_report,item->'calculation');n:=n+1;
 END LOOP;
 INSERT INTO public.audit_log(table_name,record_id,operation,actor,new_data) VALUES('month_explanations',p_period,'INSERT',auth.uid(),jsonb_build_object('published_count',n,'provisional',true));
 RETURN jsonb_build_object('ok',true,'count',n);
END$$;
REVOKE ALL ON FUNCTION public.pontal_publish_explanations(text,jsonb,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_publish_explanations(text,jsonb,jsonb,jsonb) TO authenticated;

-- Exclusão limitada ao registro fictício conhecido. Nenhuma busca por nome parcial.
CREATE OR REPLACE FUNCTION public.pontal_remove_homologation_internal() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE oid uuid:='46785172-f607-463c-92ef-bf2ffa60e3ae';o public.owners;lid uuid;BEGIN
 PERFORM pg_advisory_xact_lock(175471,31);
 SELECT * INTO o FROM public.owners WHERE id=oid FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',true,'already_removed',true);END IF;
 IF upper(o.name)<>'TESTE DE HOMOLOGAÇÃO' OR o.active OR o.opening_balance<>0 OR o.login_user_id IS NOT NULL THEN RAISE EXCEPTION 'Cadastro de teste alterado ou vinculado: exclusão bloqueada';END IF;
 IF (SELECT count(*) FROM public.lots WHERE owner_id=oid)<>1 THEN RAISE EXCEPTION 'Lotes do teste alterados';END IF;
 SELECT id INTO lid FROM public.lots WHERE owner_id=oid AND number='TESTE-01' FOR UPDATE;
 IF lid IS NULL THEN RAISE EXCEPTION 'Lote de teste não confere';END IF;
 IF EXISTS(SELECT 1 FROM public.owner_members WHERE owner_id=oid)
 OR EXISTS(SELECT 1 FROM public.access_invites WHERE owner_id=oid)
 OR EXISTS(SELECT 1 FROM public.invoices WHERE owner_id=oid)
 OR EXISTS(SELECT 1 FROM public.payments WHERE owner_id=oid)
 OR EXISTS(SELECT 1 FROM public.meter_readings WHERE owner_id=oid)
 OR EXISTS(SELECT 1 FROM public.solar_participants WHERE owner_id=oid)
 OR EXISTS(SELECT 1 FROM public.financial_links WHERE owner_id=oid OR lot_id=lid)
 OR EXISTS(SELECT 1 FROM public.lot_access WHERE owner_id=oid OR lot_id=lid)
 OR EXISTS(SELECT 1 FROM public.allocation_rules WHERE owner_id=oid)
 OR EXISTS(SELECT 1 FROM public.fee_rules WHERE owner_id=oid)
 OR EXISTS(SELECT 1 FROM public.whatsapp_log WHERE owner_id=oid)
 OR EXISTS(SELECT 1 FROM public.expenses WHERE oid=ANY(target_owner_ids))
 OR EXISTS(SELECT 1 FROM public.announcements WHERE oid::text=ANY(target_owner_ids))
 THEN RAISE EXCEPTION 'Teste possui vínculos: preservado para conferência, sem apagar histórico';END IF;
 DELETE FROM public.lots WHERE id=lid;
 DELETE FROM public.owners WHERE id=oid;
 RETURN jsonb_build_object('ok',true,'removed',true);
END$$;
REVOKE ALL ON FUNCTION public.pontal_remove_homologation_internal() FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pontal_remove_homologation() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;RETURN public.pontal_remove_homologation_internal();END$$;
REVOKE ALL ON FUNCTION public.pontal_remove_homologation() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_remove_homologation() TO authenticated;
DO $$BEGIN PERFORM public.pontal_remove_homologation_internal();EXCEPTION WHEN raise_exception OR foreign_key_violation THEN RAISE WARNING 'Cadastro fictício preservado: %',SQLERRM;END$$;





-- Os votos e as permissões de gestão são acessados somente pelas funções abaixo.
CREATE TABLE IF NOT EXISTS public.pontal_deliberations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind text NOT NULL CHECK (kind IN ('statute','project','poll')),
 title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
 body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 12000),
 document_hash text,
 notice text NOT NULL CHECK (char_length(trim(notice)) BETWEEN 1 AND 4000),
 ends_at timestamptz NOT NULL,
 minimum_present integer NOT NULL CHECK (minimum_present > 0),
 minimum_yes integer NOT NULL CHECK (minimum_yes > 0),
 created_by uuid NOT NULL,
 opened_at timestamptz NOT NULL DEFAULT now(),
 closed_at timestamptz,
 closed_by uuid,
 minutes_ref text,
 effective_on date,
 result jsonb,
 CHECK ((kind='statute')=(document_hash IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS public.pontal_electorate (
 deliberation_id uuid NOT NULL REFERENCES public.pontal_deliberations(id),
 owner_id uuid NOT NULL,
 owner_name text NOT NULL,
 voter_id uuid,
 PRIMARY KEY(deliberation_id,owner_id)
);

CREATE TABLE IF NOT EXISTS public.pontal_ballots (
 receipt uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 deliberation_id uuid NOT NULL,
 owner_id uuid NOT NULL,
 vote text NOT NULL CHECK (vote IN ('yes','no','abstain')),
 reason text CHECK (char_length(reason) <= 2000),
 evidence text CHECK (char_length(evidence) <= 500),
 recorded_by uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(deliberation_id,owner_id),
 FOREIGN KEY(deliberation_id,owner_id) REFERENCES public.pontal_electorate(deliberation_id,owner_id)
);

CREATE TABLE IF NOT EXISTS public.pontal_management_terms (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 starts_on date NOT NULL,
 ends_on date NOT NULL,
 syndic text NOT NULL CHECK (char_length(trim(syndic)) BETWEEN 1 AND 160),
 council text[] NOT NULL CHECK (cardinality(council)=3),
 council_accounts uuid[] NOT NULL CHECK (cardinality(council_accounts)=3),
 approval_required integer CHECK (approval_required BETWEEN 1 AND 3),
 minutes_ref text NOT NULL CHECK (char_length(trim(minutes_ref)) BETWEEN 1 AND 500),
 created_by uuid NOT NULL,
 CHECK (ends_on > starts_on AND ends_on <= (starts_on + interval '2 years')::date)
);

ALTER TABLE public.pontal_deliberations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_electorate ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_ballots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_management_terms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_deliberations, public.pontal_electorate, public.pontal_ballots, public.pontal_management_terms FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.pontal_cash_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 period_id text NOT NULL REFERENCES public.periods(id),
 opening numeric(14,2) NOT NULL,
 receipts numeric(14,2) NOT NULL CHECK(receipts>=0),
 paid numeric(14,2) NOT NULL CHECK(paid>=0),
 notes text NOT NULL CHECK(char_length(notes)<=1500),
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS pontal_cash_reports_month ON public.pontal_cash_reports(period_id,created_at DESC);
ALTER TABLE public.pontal_cash_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_cash_reports FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_publish_cash_report(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result uuid;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 INSERT INTO public.pontal_cash_reports(period_id,opening,receipts,paid,notes,created_by)
 VALUES(p_data->>'period_id',(p_data->>'opening')::numeric,(p_data->>'receipts')::numeric,
  (p_data->>'paid')::numeric,coalesce(trim(p_data->>'notes'),''),auth.uid()) RETURNING id INTO result;
 RETURN result;
END $$;

CREATE TABLE IF NOT EXISTS public.pontal_council_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 period_id text NOT NULL REFERENCES public.periods(id),
 term_id uuid NOT NULL REFERENCES public.pontal_management_terms(id),
 required integer NOT NULL CHECK(required BETWEEN 1 AND 3),
 source_hash text NOT NULL,
 worksheet jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 created_by uuid NOT NULL
);
CREATE TABLE IF NOT EXISTS public.pontal_council_decisions (
 review_id uuid NOT NULL REFERENCES public.pontal_council_reviews(id),
 user_id uuid NOT NULL,
 decision text NOT NULL CHECK(decision IN ('approve','return')),
 note text NOT NULL CHECK(char_length(note)<=1500),
 decided_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(review_id,user_id)
);
ALTER TABLE public.pontal_council_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_council_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_council_reviews,public.pontal_council_decisions FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_financial_source() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t text; value jsonb; result jsonb:='{}';
BEGIN
 FOREACH t IN ARRAY ARRAY['owners','lots','periods','meter_readings','invoices','payments','expenses','financial_links','fee_rules','solar_participants','allocation_rules'] LOOP
  EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(r)-''created_at''-''closed_at''-''issued_at''-''updated_at'' ORDER BY r.id),''[]''::jsonb) FROM public.%I r',t) INTO value;
  result:=jsonb_set(result,ARRAY[t],value);
 END LOOP;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pontal_financial_source() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_submit_council_review(p_period text,p_source jsonb,p_worksheet jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE term public.pontal_management_terms; result uuid; v_hash text;
 today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 IF NOT EXISTS(SELECT 1 FROM public.periods WHERE id=p_period AND status='draft') THEN
  RAISE EXCEPTION 'Selecione uma competência em rascunho'; END IF;
 IF p_source IS DISTINCT FROM public.pontal_financial_source() THEN
  RAISE EXCEPTION 'Os dados mudaram. Recarregue e confira'; END IF;
 SELECT * INTO term FROM public.pontal_management_terms WHERE starts_on<=today AND ends_on>today;
 IF NOT FOUND OR term.approval_required IS NULL OR
     (SELECT count(u) FROM unnest(term.council_accounts) AS x(u))<term.approval_required THEN
  RAISE EXCEPTION 'Cadastre o mandato vigente com contas dos conselheiros e mínimo de aprovações definido'; END IF;
 IF p_worksheet IS NULL OR jsonb_typeof(p_worksheet)<>'object' OR octet_length(p_worksheet::text)>500000 THEN
  RAISE EXCEPTION 'Planilha inválida'; END IF;
 v_hash:=encode(sha256(convert_to(public.pontal_financial_source()::text,'UTF8')),'hex');
 SELECT r.id INTO result FROM public.pontal_council_reviews r WHERE r.id=(SELECT v.id FROM public.pontal_council_reviews v WHERE v.period_id=p_period AND v.term_id=term.id
   ORDER BY v.created_at DESC LIMIT 1) AND r.source_hash=v_hash AND r.worksheet=p_worksheet
   AND NOT EXISTS(SELECT 1 FROM public.pontal_council_decisions d WHERE d.review_id=r.id AND d.decision='return');
 IF result IS NOT NULL THEN RETURN result; END IF;
 INSERT INTO public.pontal_council_reviews(period_id,term_id,required,source_hash,worksheet,created_by)
 VALUES(p_period,term.id,term.approval_required,v_hash,p_worksheet,auth.uid()) RETURNING id INTO result;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_council_review_decision(p_id uuid,p_decision text,p_note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE review public.pontal_council_reviews; today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 PERFORM pg_advisory_xact_lock(175471,31);
 SELECT * INTO review FROM public.pontal_council_reviews WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.pontal_management_terms t WHERE t.id=review.term_id
    AND t.starts_on<=today AND t.ends_on>today AND auth.uid()=ANY(t.council_accounts)) THEN
  RAISE EXCEPTION 'Conta fora do Conselho Fiscal vigente'; END IF;
 IF review.source_hash<>encode(sha256(convert_to(public.pontal_financial_source()::text,'UTF8')),'hex')
 OR NOT EXISTS(SELECT 1 FROM public.periods p WHERE p.id=review.period_id AND p.status='draft')
 OR EXISTS(SELECT 1 FROM public.pontal_council_reviews r WHERE r.period_id=review.period_id AND r.created_at>review.created_at)
 THEN RAISE EXCEPTION 'Planilha desatualizada'; END IF;
 IF p_decision='return' AND coalesce(trim(p_note),'')='' THEN RAISE EXCEPTION 'Informe o ajuste necessário'; END IF;
 INSERT INTO public.pontal_council_decisions(review_id,user_id,decision,note)
 VALUES(p_id,auth.uid(),p_decision,coalesce(trim(p_note),''));
END $$;

CREATE OR REPLACE FUNCTION public.pontal_council_review_list() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'period_id',r.period_id,'required',r.required,
  'created_at',r.created_at,'worksheet',r.worksheet,'can_review',coalesce(auth.uid()=ANY(t.council_accounts),false)
    AND t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date
    AND NOT EXISTS(SELECT 1 FROM public.pontal_council_decisions d WHERE d.review_id=r.id AND d.user_id=auth.uid()),
  'decisions',coalesce((SELECT jsonb_agg(jsonb_build_object('name',t.council[array_position(t.council_accounts,d.user_id)],
      'decision',d.decision,'note',d.note,'date',d.decided_at) ORDER BY d.decided_at)
    FROM public.pontal_council_decisions d WHERE d.review_id=r.id),'[]'::jsonb)) ORDER BY r.created_at DESC),'[]'::jsonb)
 FROM public.pontal_council_reviews r JOIN public.pontal_management_terms t ON t.id=r.term_id
 WHERE public.is_admin() OR (auth.uid()=ANY(t.council_accounts) AND
 t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date);
$$;

CREATE OR REPLACE FUNCTION public.pontal_require_council_approval() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE review public.pontal_council_reviews; today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF EXISTS(SELECT 1 FROM public.pontal_deliberations d WHERE d.kind='statute' AND d.result->>'status'='approved' AND d.effective_on<=today) THEN
  SELECT r.* INTO review FROM public.pontal_council_reviews r JOIN public.pontal_management_terms t ON t.id=r.term_id
   WHERE r.period_id=NEW.id AND t.starts_on<=today AND t.ends_on>today
   ORDER BY r.created_at DESC LIMIT 1;
  -- A função de fechamento insere as faturas antes de alterar o período. A origem
  -- original é verificada pelo RPC abaixo antes de chamar o fechamento existente.
  IF NOT FOUND OR (SELECT count(*) FROM public.pontal_council_decisions WHERE review_id=review.id AND decision='approve')<review.required
    OR EXISTS(SELECT 1 FROM public.pontal_council_decisions WHERE review_id=review.id AND decision='return') THEN
    RAISE EXCEPTION 'A planilha precisa da aprovação do Conselho Fiscal'; END IF;
  IF (
   SELECT encode(sha256(convert_to((src || jsonb_build_object('invoices',
    coalesce((SELECT jsonb_agg(i ORDER BY i->>'id') FROM jsonb_array_elements(src->'invoices') i
      WHERE i->>'period_id'<>NEW.id),'[]'::jsonb)))::text,'UTF8')),'hex')
   FROM (SELECT public.pontal_financial_source() AS src) snapshot
  ) IS DISTINCT FROM review.source_hash THEN RAISE EXCEPTION 'Envie a versão atual da planilha ao Conselho Fiscal'; END IF;
 END IF;
 RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS pontal_council_close ON public.periods;
CREATE TRIGGER pontal_council_close BEFORE UPDATE OF status ON public.periods
FOR EACH ROW WHEN (OLD.status='draft' AND NEW.status='closed') EXECUTE FUNCTION public.pontal_require_council_approval();

CREATE OR REPLACE FUNCTION public.pontal_close_reviewed_month(p_period text,p_invoices jsonb,p_summary jsonb,p_source jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb; today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 IF EXISTS(SELECT 1 FROM public.pontal_deliberations d WHERE d.kind='statute' AND d.result->>'status'='approved' AND d.effective_on<=today)
  AND (SELECT r.source_hash FROM public.pontal_council_reviews r JOIN public.pontal_management_terms t ON t.id=r.term_id
   WHERE r.period_id=p_period AND t.starts_on<=today AND t.ends_on>today ORDER BY r.created_at DESC LIMIT 1)
   IS DISTINCT FROM encode(sha256(convert_to(public.pontal_financial_source()::text,'UTF8')),'hex') THEN RAISE EXCEPTION 'Envie a versão atual da planilha ao Conselho Fiscal'; END IF;
 result:=public.pontal_close_month(p_period,p_invoices,p_summary,p_source);
 RETURN result;
END $$;

REVOKE ALL ON FUNCTION public.pontal_require_council_approval(),public.pontal_publish_cash_report(jsonb),
 public.pontal_submit_council_review(text,jsonb,jsonb),public.pontal_council_review_list(),
 public.pontal_council_review_decision(uuid,text,text),public.pontal_close_reviewed_month(text,jsonb,jsonb,jsonb)
 FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_publish_cash_report(jsonb),public.pontal_submit_council_review(text,jsonb,jsonb),
 public.pontal_council_review_list(),public.pontal_council_review_decision(uuid,text,text),
 public.pontal_close_reviewed_month(text,jsonb,jsonb,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_governance_read() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); admin boolean:=public.is_admin();
BEGIN
 IF uid IS NULL OR NOT (admin OR EXISTS(
  SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id)
 ) OR EXISTS(
  SELECT 1 FROM public.pontal_electorate e WHERE e.voter_id=uid
 )) THEN RETURN '{}'::jsonb; END IF;

 RETURN jsonb_build_object(
  'cash_reports',coalesce((SELECT jsonb_agg(to_jsonb(r)-'created_by' ORDER BY r.period_id DESC,r.created_at DESC)
   FROM (SELECT DISTINCT ON (period_id) * FROM public.pontal_cash_reports ORDER BY period_id,created_at DESC) r),'[]'::jsonb),
  'terms',coalesce((SELECT jsonb_agg(to_jsonb(t)-'council_accounts'-'created_by' ORDER BY t.starts_on DESC)
   FROM public.pontal_management_terms t),'[]'::jsonb),
  'deliberations',coalesce((
   SELECT jsonb_agg(to_jsonb(d)-'created_by'-'closed_by' || jsonb_build_object(
    'eligible',(SELECT count(*) FROM public.pontal_electorate e WHERE e.deliberation_id=d.id),
    'my_seats',coalesce((SELECT jsonb_agg(jsonb_build_object('owner_id',e.owner_id,'name',e.owner_name,
      'receipt',b.receipt,'vote',b.vote,'recorded_at',b.recorded_at))
      FROM public.pontal_electorate e LEFT JOIN public.pontal_ballots b USING(deliberation_id,owner_id)
      WHERE e.deliberation_id=d.id AND e.voter_id=uid),'[]'::jsonb),
    'statute_objections',CASE WHEN admin AND d.kind='statute' THEN coalesce((
       SELECT jsonb_agg(jsonb_build_object('name',e.owner_name,'reason',b.reason,'date',b.recorded_at))
       FROM public.pontal_electorate e JOIN public.pontal_ballots b USING(deliberation_id,owner_id)
       WHERE e.deliberation_id=d.id AND b.vote='no'
      ),'[]'::jsonb) ELSE '[]'::jsonb END,
    'assisted_seats',CASE WHEN admin AND d.closed_at IS NULL THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object('owner_id',e.owner_id,'name',e.owner_name) ORDER BY e.owner_name)
      FROM public.pontal_electorate e WHERE e.deliberation_id=d.id AND NOT EXISTS(
       SELECT 1 FROM public.pontal_ballots b WHERE b.deliberation_id=d.id AND b.owner_id=e.owner_id)
     ),'[]'::jsonb) ELSE '[]'::jsonb END
   ) ORDER BY d.opened_at DESC) FROM public.pontal_deliberations d
  ),'[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.pontal_open_deliberation(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry uuid; eligible integer; yes_needed integer; present_needed integer;
 kind_code text:=p_data->>'kind'; deadline timestamptz:=(p_data->>'ends_at')::timestamptz;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF deadline IS NULL OR deadline<=now() THEN RAISE EXCEPTION 'Informe um encerramento futuro'; END IF;
 PERFORM pg_advisory_xact_lock(175471,37);
 LOCK TABLE public.owners,public.lots,public.lot_access,public.financial_links IN SHARE MODE;
 SELECT count(*) INTO eligible FROM public.owners o WHERE o.active AND (
  EXISTS(SELECT 1 FROM public.lots l WHERE l.owner_id=o.id) OR
  EXISTS(SELECT 1 FROM public.lot_access l WHERE l.owner_id=o.id) OR
  EXISTS(SELECT 1 FROM public.financial_links f WHERE f.owner_id=o.id));
 IF eligible=0 THEN RAISE EXCEPTION 'Cadastre os proprietários antes de abrir a consulta'; END IF;
 IF kind_code='statute' THEN
  IF p_data->>'electorate_checked' IS DISTINCT FROM 'on' THEN
   RAISE EXCEPTION 'Confirme que todos os proprietários estão cadastrados'; END IF;
  IF EXISTS(SELECT 1 FROM public.pontal_deliberations WHERE kind='statute' AND
      (closed_at IS NULL OR result->>'status'='approved')) THEN
   RAISE EXCEPTION 'Já há uma aceitação do Estatuto aberta ou aprovada';
  END IF;
  yes_needed:=eligible;
  present_needed:=eligible;
 ELSIF kind_code='poll' THEN
  yes_needed:=1;
  present_needed:=1;
 ELSE
  yes_needed:=(p_data->>'minimum_yes')::integer;
  present_needed:=(p_data->>'minimum_present')::integer;
  IF yes_needed IS NULL OR present_needed IS NULL OR yes_needed NOT BETWEEN 1 AND eligible
    OR present_needed NOT BETWEEN 1 AND eligible THEN RAISE EXCEPTION 'Confira os mínimos e os % titulares cadastrados',eligible; END IF;
 END IF;
 INSERT INTO public.pontal_deliberations(kind,title,body,document_hash,notice,ends_at,minimum_present,minimum_yes,created_by)
 VALUES(kind_code,CASE WHEN kind_code='statute' THEN 'Estatuto do Pontal da Serra' ELSE trim(p_data->>'title') END,
  CASE WHEN kind_code='statute' THEN 'Aceitação do texto integral do Estatuto, revisão de 29/11/2026 com ajuste de custeio solar.' ELSE trim(p_data->>'body') END,
  CASE WHEN kind_code='statute' THEN 'db1efb753544b894538b3325622b5e7d9c9904ac4accaf0cd6ab5ec9f8a073ef' END,
  trim(p_data->>'notice'),deadline,present_needed,yes_needed,auth.uid()) RETURNING id INTO entry;
 INSERT INTO public.pontal_electorate(deliberation_id,owner_id,owner_name,voter_id)
 SELECT entry,o.id,o.name,o.login_user_id FROM public.owners o WHERE o.active AND (
  EXISTS(SELECT 1 FROM public.lots l WHERE l.owner_id=o.id) OR
  EXISTS(SELECT 1 FROM public.lot_access l WHERE l.owner_id=o.id) OR
  EXISTS(SELECT 1 FROM public.financial_links f WHERE f.owner_id=o.id));
 RETURN entry;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_record_ballot(p_entry uuid,p_owner uuid,p_vote text,p_reason text,p_evidence text DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.pontal_deliberations; uid uuid:=auth.uid(); receipt_id uuid; designated uuid;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta'; END IF;
 SELECT * INTO d FROM public.pontal_deliberations WHERE id=p_entry FOR UPDATE;
 IF NOT FOUND OR d.closed_at IS NOT NULL OR d.ends_at<=clock_timestamp() THEN RAISE EXCEPTION 'Consulta encerrada ou indisponível'; END IF;
 SELECT voter_id INTO designated FROM public.pontal_electorate WHERE deliberation_id=p_entry AND owner_id=p_owner;
 IF NOT FOUND THEN RAISE EXCEPTION 'Titular fora da lista desta deliberação'; END IF;
 IF p_evidence IS NOT NULL THEN
  IF NOT public.is_admin() OR trim(p_evidence)='' THEN RAISE EXCEPTION 'Informe a referência ao registro alternativo'; END IF;
 ELSIF designated IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Conta sem direito a registrar esta manifestação';
 END IF;
 IF d.kind='statute' AND p_vote='abstain' THEN RAISE EXCEPTION 'Escolha aceitar ou não aceitar o Estatuto'; END IF;
 IF d.kind='statute' AND p_vote='no' AND coalesce(trim(p_reason),'')='' THEN
  RAISE EXCEPTION 'Escreva a justificativa para não aceitar o Estatuto'; END IF;
 INSERT INTO public.pontal_ballots(deliberation_id,owner_id,vote,reason,evidence,recorded_by)
 VALUES(p_entry,p_owner,p_vote,nullif(trim(p_reason),''),nullif(trim(p_evidence),''),uid)
 ON CONFLICT(deliberation_id,owner_id) DO NOTHING RETURNING receipt INTO receipt_id;
 IF receipt_id IS NULL THEN RAISE EXCEPTION 'Já existe manifestação deste titular'; END IF;
 RETURN receipt_id;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_close_deliberation(p_entry uuid,p_minutes text,p_effective date DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.pontal_deliberations; votes jsonb; yes_count integer; no_count integer;
 abstentions integer; eligible integer; decision text; present_count integer;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 SELECT * INTO d FROM public.pontal_deliberations WHERE id=p_entry FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Deliberação não localizada'; END IF;
 IF d.closed_at IS NOT NULL THEN RETURN d.result; END IF;
 SELECT count(*) FILTER(WHERE vote='yes'),count(*) FILTER(WHERE vote='no'),count(*) FILTER(WHERE vote='abstain')
 INTO yes_count,no_count,abstentions FROM public.pontal_ballots WHERE deliberation_id=p_entry;
 SELECT count(*) INTO eligible FROM public.pontal_electorate WHERE deliberation_id=p_entry;
 present_count:=yes_count+no_count+abstentions;
 IF d.ends_at>clock_timestamp() AND present_count<eligible THEN RAISE EXCEPTION 'Aguarde o prazo ou a manifestação de todos'; END IF;
 decision:=CASE
  WHEN d.kind='poll' THEN 'consulted'
  WHEN present_count<d.minimum_present THEN 'no_quorum'
  WHEN yes_count<d.minimum_yes OR yes_count<=no_count THEN 'rejected'
  ELSE 'approved' END;
 IF d.kind<>'poll' AND (coalesce(trim(p_minutes),'')='' OR char_length(p_minutes)>500) THEN
  RAISE EXCEPTION 'Informe a referência à ata'; END IF;
 IF d.kind='statute' AND decision='approved' AND p_effective IS NULL THEN RAISE EXCEPTION 'Informe a vigência registrada na ata'; END IF;
 votes:=jsonb_build_object('status',decision,'yes',yes_count,'no',no_count,'abstain',abstentions,
   'present',present_count,'eligible',eligible);
 UPDATE public.pontal_deliberations SET closed_at=now(),closed_by=auth.uid(),minutes_ref=nullif(trim(p_minutes),''),
  effective_on=CASE WHEN decision='approved' THEN p_effective END,result=votes WHERE id=p_entry;
 RETURN votes;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_record_term(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry uuid; starts date:=(p_data->>'starts_on')::date; ends date:=(p_data->>'ends_on')::date;
 names text[]:=ARRAY[trim(p_data->>'member_1'),trim(p_data->>'member_2'),trim(p_data->>'member_3')];
 accounts uuid[]:=ARRAY[nullif(p_data->>'account_1','')::uuid,nullif(p_data->>'account_2','')::uuid,nullif(p_data->>'account_3','')::uuid];
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF (SELECT count(DISTINCT lower(n)) FROM unnest(names) n WHERE char_length(n) BETWEEN 1 AND 160)<>3 THEN
  RAISE EXCEPTION 'Informe três conselheiros distintos'; END IF;
 IF (SELECT count(u)-count(DISTINCT u) FROM unnest(accounts) u)<>0 OR EXISTS(
  SELECT 1 FROM unnest(accounts) u WHERE u IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users a WHERE a.id=u)
 ) THEN RAISE EXCEPTION 'Confira as contas dos conselheiros'; END IF;
 PERFORM pg_advisory_xact_lock(175471,38);
 IF EXISTS(SELECT 1 FROM public.pontal_management_terms WHERE starts_on<ends AND ends_on>starts) THEN
  RAISE EXCEPTION 'Já existe mandato nesse intervalo'; END IF;
 INSERT INTO public.pontal_management_terms(starts_on,ends_on,syndic,council,council_accounts,approval_required,minutes_ref,created_by)
 VALUES(starts,ends,trim(p_data->>'syndic'),names,accounts,nullif(p_data->>'approval_required','')::integer,trim(p_data->>'minutes_ref'),auth.uid()) RETURNING id INTO entry;
 RETURN entry;
END $$;

-- A mesma conta administrativa consulta somente os seus vínculos na área individual.
CREATE OR REPLACE FUNCTION public.pontal_has_my_area() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id));
$$;
REVOKE ALL ON FUNCTION public.pontal_has_my_area() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_has_my_area() TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_my_area() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE ids uuid[];
BEGIN
 SELECT coalesce(array_agg(o.id),'{}') INTO ids FROM public.owners o WHERE o.active AND public.can_view_owner(o.id);
 IF cardinality(ids)=0 THEN RETURN '{}'::jsonb; END IF;
 RETURN jsonb_build_object(
  'owners',(SELECT coalesce(jsonb_agg(to_jsonb(o)),'[]') FROM public.owners o WHERE o.id=ANY(ids)),
  'lots',(SELECT coalesce(jsonb_agg(to_jsonb(l)),'[]') FROM public.lots l WHERE l.owner_id=ANY(ids)
    OR EXISTS(SELECT 1 FROM public.lot_access a WHERE a.lot_id=l.id AND a.owner_id=ANY(ids))
    OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=ANY(ids))),
  'lot_access',(SELECT coalesce(jsonb_agg(to_jsonb(a)),'[]') FROM public.lot_access a WHERE a.owner_id=ANY(ids)),
  'owner_members',(SELECT coalesce(jsonb_agg(to_jsonb(m)),'[]') FROM public.owner_members m WHERE m.owner_id=ANY(ids) AND m.user_id=auth.uid()),
  'financial_links',(SELECT coalesce(jsonb_agg(to_jsonb(f)),'[]') FROM public.financial_links f WHERE f.owner_id=ANY(ids)),
  'meter_readings',(SELECT coalesce(jsonb_agg(to_jsonb(m)),'[]') FROM public.meter_readings m WHERE m.owner_id=ANY(ids)),
  'invoices',(SELECT coalesce(jsonb_agg(to_jsonb(i)),'[]') FROM public.invoices i WHERE i.owner_id=ANY(ids)),
  'payments',(SELECT coalesce(jsonb_agg(to_jsonb(p)),'[]') FROM public.payments p WHERE p.owner_id=ANY(ids)),
  'announcements',(SELECT coalesce(jsonb_agg(to_jsonb(a)),'[]') FROM public.announcements a WHERE a.audience='all' OR EXISTS(SELECT 1 FROM unnest(ids) x WHERE x::text=ANY(a.target_owner_ids))),
  'payment_config',(SELECT coalesce(jsonb_agg(to_jsonb(p)),'[]') FROM public.payment_config p),
  'solar_participants',(SELECT coalesce(jsonb_agg(to_jsonb(s)),'[]') FROM public.solar_participants s WHERE s.owner_id=ANY(ids)),
  'solar_transactions',(SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') FROM public.solar_transactions t
    JOIN public.solar_participants s ON s.id=t.participant_id WHERE s.owner_id=ANY(ids)),
  'community_items',(SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]') FROM public.community_items c WHERE c.published),
  'month_explanations',(SELECT coalesce(jsonb_agg(to_jsonb(m)),'[]') FROM public.month_explanations m WHERE m.owner_id=ANY(ids))
 );
END $$;

REVOKE ALL ON FUNCTION public.pontal_my_area() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_area() TO authenticated;

REVOKE ALL ON FUNCTION public.pontal_governance_read(), public.pontal_open_deliberation(jsonb),
 public.pontal_record_ballot(uuid,uuid,text,text,text), public.pontal_close_deliberation(uuid,text,date),
 public.pontal_record_term(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_governance_read(), public.pontal_open_deliberation(jsonb),
 public.pontal_record_ballot(uuid,uuid,text,text,text), public.pontal_close_deliberation(uuid,text,date),
 public.pontal_record_term(jsonb) TO authenticated;






-- Apuração e identificação da conta em novas votações do Estatuto.
CREATE OR REPLACE FUNCTION public.pontal_open_deliberation(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry uuid; eligible integer; yes_needed integer; present_needed integer;
 kind_code text:=p_data->>'kind'; deadline timestamptz:=(p_data->>'ends_at')::timestamptz;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF deadline IS NULL OR deadline<=now() THEN RAISE EXCEPTION 'Informe um encerramento futuro'; END IF;
 PERFORM pg_advisory_xact_lock(175471,37);
 LOCK TABLE public.owners,public.lots,public.lot_access,public.financial_links,public.owner_members IN SHARE MODE;
 SELECT count(*) INTO eligible FROM public.owners o WHERE o.active AND (
  EXISTS(SELECT 1 FROM public.lots l WHERE l.owner_id=o.id) OR
  EXISTS(SELECT 1 FROM public.lot_access l WHERE l.owner_id=o.id) OR
  EXISTS(SELECT 1 FROM public.financial_links f WHERE f.owner_id=o.id));
 IF eligible=0 THEN RAISE EXCEPTION 'Cadastre os proprietários antes de abrir a consulta'; END IF;
 IF kind_code='statute' THEN
  IF p_data->>'electorate_checked' IS DISTINCT FROM 'on' THEN
   RAISE EXCEPTION 'Confirme que todos os proprietários estão cadastrados'; END IF;
  IF EXISTS(SELECT 1 FROM public.pontal_deliberations WHERE kind='statute' AND
      (closed_at IS NULL OR result->>'status'='approved')) THEN
   RAISE EXCEPTION 'Já há uma aceitação do Estatuto aberta ou aprovada';
  END IF;
  yes_needed:=ceil(eligible * 2::numeric / 3)::integer;
  present_needed:=yes_needed;
 ELSIF kind_code='poll' THEN
  yes_needed:=1;
  present_needed:=1;
 ELSE
  yes_needed:=(p_data->>'minimum_yes')::integer;
  present_needed:=(p_data->>'minimum_present')::integer;
  IF yes_needed IS NULL OR present_needed IS NULL OR yes_needed NOT BETWEEN 1 AND eligible
    OR present_needed NOT BETWEEN 1 AND eligible THEN RAISE EXCEPTION 'Confira os mínimos e os % titulares cadastrados',eligible; END IF;
 END IF;
 INSERT INTO public.pontal_deliberations(kind,title,body,document_hash,notice,ends_at,minimum_present,minimum_yes,created_by)
 VALUES(kind_code,CASE WHEN kind_code='statute' THEN 'Estatuto do Pontal da Serra' ELSE trim(p_data->>'title') END,
  CASE WHEN kind_code='statute' THEN 'Aceitação do texto integral do Estatuto, revisão de 29/11/2026 com ajuste de custeio solar.' ELSE trim(p_data->>'body') END,
  CASE WHEN kind_code='statute' THEN 'db1efb753544b894538b3325622b5e7d9c9904ac4accaf0cd6ab5ec9f8a073ef' END,
  trim(p_data->>'notice'),deadline,present_needed,yes_needed,auth.uid()) RETURNING id INTO entry;
 -- Uma conta principal vota pelo cadastro compartilhado. Se não houver
 -- principal, só é possível inferir o eleitor quando há um único vínculo.
 WITH seats AS (
  SELECT o.id,o.name,
   CASE WHEN kind_code='statute' THEN coalesce(o.login_user_id,(
    SELECT CASE WHEN count(*)=1 THEN (array_agg(m.user_id))[1] END
    FROM public.owner_members m WHERE m.owner_id=o.id
   )) ELSE o.login_user_id END AS voter
  FROM public.owners o WHERE o.active AND (
   EXISTS(SELECT 1 FROM public.lots l WHERE l.owner_id=o.id) OR
   EXISTS(SELECT 1 FROM public.lot_access l WHERE l.owner_id=o.id) OR
   EXISTS(SELECT 1 FROM public.financial_links f WHERE f.owner_id=o.id))
 ), checked AS (
  SELECT *,count(*) OVER (PARTITION BY voter) AS voter_seats FROM seats
 )
 INSERT INTO public.pontal_electorate(deliberation_id,owner_id,owner_name,voter_id)
 SELECT entry,id,name,CASE WHEN kind_code='statute' AND voter_seats>1 THEN NULL ELSE voter END FROM checked;
 RETURN entry;
END $$;


-- Dados pessoais ficam separados do cadastro financeiro e dos vínculos de lotes.
CREATE TABLE IF NOT EXISTS public.pontal_personal_profiles (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 full_name text NOT NULL CHECK(char_length(full_name) BETWEEN 3 AND 160),
 cpf text NOT NULL UNIQUE CHECK(cpf ~ '^[0-9]{11}$'),
 phone text NOT NULL CHECK(phone ~ '^[0-9]{10,11}$'),
 photo_path text,
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pontal_personal_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_personal_profiles FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_my_profile() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce((SELECT to_jsonb(p)-'user_id' FROM public.pontal_personal_profiles p WHERE p.user_id=auth.uid()),'{}'::jsonb)
$$;

CREATE OR REPLACE FUNCTION public.pontal_save_profile(p_owner uuid,p_name text,p_cpf text,p_phone text,p_photo text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); nome text:=regexp_replace(trim(coalesce(p_name,'')),'[[:space:]]+',' ','g');
 cpf_value text:=regexp_replace(coalesce(p_cpf,''),'[^0-9]','','g');
 phone_value text:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');
 digit_index integer; position_index integer; total integer; profile public.pontal_personal_profiles;
 main_account boolean; photo text;
BEGIN
 IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND o.id=p_owner AND public.can_view_owner(o.id)) THEN
  RAISE EXCEPTION 'Sua conta precisa estar vinculada ao cadastro do condomínio'; END IF;
 SELECT o.login_user_id IS NOT DISTINCT FROM uid INTO main_account FROM public.owners o WHERE o.id=p_owner;
 SELECT p.photo_path INTO photo FROM public.pontal_personal_profiles p WHERE p.user_id=uid;
 IF p_photo IS NOT NULL THEN
  IF NOT main_account OR p_photo !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
     OR split_part(p_photo,'/',1)<>uid::text
     OR NOT EXISTS(SELECT 1 FROM storage.objects z WHERE z.bucket_id='pontal-responsible-portraits' AND z.name=p_photo) THEN
   RAISE EXCEPTION 'Envie uma foto do seu próprio cadastro'; END IF;
  photo:=p_photo;
 END IF;
 IF main_account AND photo IS NULL THEN RAISE EXCEPTION 'Tire ou selecione uma foto 3×4'; END IF;
 IF char_length(nome) NOT BETWEEN 3 AND 160 THEN RAISE EXCEPTION 'Informe seu nome completo'; END IF;
 IF cpf_value !~ '^[0-9]{11}$' OR cpf_value=repeat(left(cpf_value,1),11) THEN RAISE EXCEPTION 'Confira o CPF informado'; END IF;
 FOR digit_index IN 10..11 LOOP
  total:=0;
  FOR position_index IN 1..digit_index-1 LOOP
   total:=total+substring(cpf_value from position_index for 1)::integer*(digit_index+1-position_index);
  END LOOP;
  IF (total*10 % 11) % 10 <> substring(cpf_value from digit_index for 1)::integer THEN RAISE EXCEPTION 'Confira o CPF informado'; END IF;
 END LOOP;
 IF char_length(phone_value) IN (12,13) AND left(phone_value,2)='55' THEN phone_value:=substring(phone_value from 3); END IF;
 IF phone_value !~ '^[0-9]{10,11}$' THEN RAISE EXCEPTION 'Informe um telefone com DDD'; END IF;
 BEGIN
  INSERT INTO public.pontal_personal_profiles(user_id,full_name,cpf,phone,photo_path) VALUES(uid,nome,cpf_value,phone_value,photo)
  ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name,cpf=excluded.cpf,phone=excluded.phone,photo_path=excluded.photo_path,updated_at=now()
  RETURNING * INTO profile;
 EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Esse CPF já consta em outro cadastro. Fale com a administração.';
 END;
 -- O cadastro do lote só muda de nome quando a própria conta principal o corrige.
 UPDATE public.owners SET name=nome,whatsapp=phone_value
 WHERE id=p_owner AND login_user_id=uid AND (name IS DISTINCT FROM nome OR whatsapp IS DISTINCT FROM phone_value);
 RETURN to_jsonb(profile)-'user_id';
END $$;

CREATE OR REPLACE FUNCTION public.pontal_owner_profile(p_owner uuid,p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.owners o WHERE o.id=p_owner AND
  (o.login_user_id=p_user OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=p_user))) THEN
  RAISE EXCEPTION 'Conta fora deste cadastro'; END IF;
 RETURN coalesce((SELECT to_jsonb(p)-'user_id' FROM public.pontal_personal_profiles p WHERE p.user_id=p_user),'{}'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.pontal_issue_household_invite(p_owner uuid,p_token_hash text,p_recipient_label text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); result uuid;
BEGIN
 IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM public.owners o WHERE o.id=p_owner AND o.active AND o.login_user_id=uid) THEN
  RAISE EXCEPTION 'A conta principal do lote pode gerar convites'; END IF;
 IF coalesce(p_token_hash,'') !~ '^[a-f0-9]{64}$' OR char_length(trim(coalesce(p_recipient_label,''))) NOT BETWEEN 3 AND 100 THEN
  RAISE EXCEPTION 'Informe o nome completo para gerar o convite'; END IF;
 INSERT INTO public.access_invites(owner_id,token_hash,expires_at,created_by,recipient_label)
 VALUES(p_owner,p_token_hash,now()+interval '7 days',uid,trim(p_recipient_label)) RETURNING id INTO result;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_set_primary_account(p_owner uuid,p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.owner_members m JOIN auth.users u ON u.id=m.user_id
  WHERE m.owner_id=p_owner AND m.user_id=p_user AND u.email_confirmed_at IS NOT NULL) THEN
  RAISE EXCEPTION 'Vincule uma conta confirmada a este cadastro antes de indicá-la'; END IF;
 UPDATE public.owners SET login_user_id=p_user WHERE id=p_owner AND active AND login_user_id IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'O cadastro já possui responsável ou está inativo'; END IF;
END $$;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('pontal-responsible-portraits','pontal-responsible-portraits',false,40960,ARRAY['image/jpeg'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=40960,allowed_mime_types=ARRAY['image/jpeg'];

CREATE OR REPLACE FUNCTION public.pontal_portrait_permission(p_path text,p_action text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND CASE p_action
  WHEN 'read' THEN EXISTS(SELECT 1 FROM public.pontal_personal_profiles p WHERE p.photo_path=p_path
   AND (p.user_id=auth.uid() OR (public.is_admin() AND EXISTS(
    SELECT 1 FROM public.owners o WHERE o.active AND o.login_user_id=p.user_id))))
  WHEN 'upload' THEN split_part(p_path,'/',1)=auth.uid()::text AND p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
   AND EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND o.login_user_id=auth.uid())
  WHEN 'delete' THEN split_part(p_path,'/',1)=auth.uid()::text AND NOT EXISTS(
   SELECT 1 FROM public.pontal_personal_profiles p WHERE p.photo_path=p_path)
  ELSE false END;
$$;
REVOKE ALL ON FUNCTION public.pontal_portrait_permission(text,text),public.pontal_set_primary_account(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_portrait_permission(text,text),public.pontal_set_primary_account(uuid,uuid) TO authenticated;

DROP POLICY IF EXISTS pontal_portrait_read ON storage.objects;
CREATE POLICY pontal_portrait_read ON storage.objects FOR SELECT TO authenticated
USING(bucket_id='pontal-responsible-portraits' AND (
 public.pontal_portrait_permission(name,'read') OR split_part(name,'/',1)=auth.uid()::text));
DROP POLICY IF EXISTS pontal_portrait_upload ON storage.objects;
CREATE POLICY pontal_portrait_upload ON storage.objects FOR INSERT TO authenticated
WITH CHECK(bucket_id='pontal-responsible-portraits' AND public.pontal_portrait_permission(name,'upload'));
DROP POLICY IF EXISTS pontal_portrait_delete ON storage.objects;
CREATE POLICY pontal_portrait_delete ON storage.objects FOR DELETE TO authenticated
USING(bucket_id='pontal-responsible-portraits' AND public.pontal_portrait_permission(name,'delete'));

REVOKE ALL ON FUNCTION public.pontal_my_profile(),public.pontal_save_profile(uuid,text,text,text,text),
 public.pontal_owner_profile(uuid,uuid),public.pontal_issue_household_invite(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_profile(),public.pontal_save_profile(uuid,text,text,text,text),
 public.pontal_owner_profile(uuid,uuid),public.pontal_issue_household_invite(uuid,text,text) TO authenticated;




-- Vínculo do síndico por mandato, com o número do lote preservado no histórico.


ALTER TABLE public.pontal_management_terms
 ADD COLUMN IF NOT EXISTS syndic_lot_id uuid REFERENCES public.lots(id) ON DELETE SET NULL,
 ADD COLUMN IF NOT EXISTS syndic_account_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 ADD COLUMN IF NOT EXISTS syndic_lot_number text;

CREATE OR REPLACE FUNCTION public.pontal_record_term(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry uuid; starts date:=(p_data->>'starts_on')::date; ends date:=(p_data->>'ends_on')::date;
 names text[]:=ARRAY[trim(p_data->>'member_1'),trim(p_data->>'member_2'),trim(p_data->>'member_3')];
 accounts uuid[]:=ARRAY[nullif(p_data->>'account_1','')::uuid,nullif(p_data->>'account_2','')::uuid,nullif(p_data->>'account_3','')::uuid];
 lot_id uuid:=nullif(p_data->>'syndic_lot_id','')::uuid;
 account_id uuid:=nullif(p_data->>'syndic_account_id','')::uuid;
 lot_number text;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF (SELECT count(DISTINCT lower(n)) FROM unnest(names) n WHERE char_length(n) BETWEEN 1 AND 160)<>3 THEN
  RAISE EXCEPTION 'Informe três conselheiros distintos'; END IF;
 IF (SELECT count(u)-count(DISTINCT u) FROM unnest(accounts) u)<>0 OR EXISTS(
  SELECT 1 FROM unnest(accounts) u WHERE u IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users a WHERE a.id=u)
 ) THEN RAISE EXCEPTION 'Confira as contas dos conselheiros'; END IF;
 PERFORM pg_advisory_xact_lock(175471,38);
 LOCK TABLE public.owners, public.lots, public.lot_access, public.financial_links, public.owner_members IN SHARE MODE;
 SELECT l.number INTO lot_number
 FROM public.lots l
 WHERE l.id=lot_id AND EXISTS (
   SELECT 1 FROM auth.users u
   WHERE u.id=account_id AND u.email_confirmed_at IS NOT NULL AND EXISTS (
     SELECT 1 FROM public.owners o
     WHERE o.active
       AND (o.login_user_id=u.id OR EXISTS (
         SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=u.id))
       AND (l.owner_id=o.id OR EXISTS (
         SELECT 1 FROM public.lot_access a WHERE a.lot_id=l.id AND a.owner_id=o.id) OR EXISTS (
         SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=o.id))
   )
 );
 IF NOT FOUND THEN RAISE EXCEPTION 'Selecione uma conta confirmada vinculada ao lote do síndico'; END IF;
 IF EXISTS(SELECT 1 FROM public.pontal_management_terms WHERE starts_on<ends AND ends_on>starts) THEN
  RAISE EXCEPTION 'Já existe mandato nesse intervalo'; END IF;
 INSERT INTO public.pontal_management_terms(
  starts_on, ends_on, syndic, syndic_lot_id, syndic_account_id, syndic_lot_number,
  council, council_accounts, approval_required, minutes_ref, created_by
 )
 VALUES(starts, ends, trim(p_data->>'syndic'), lot_id, account_id, lot_number,
  names, accounts, nullif(p_data->>'approval_required','')::integer, trim(p_data->>'minutes_ref'), auth.uid()
 ) RETURNING id INTO entry;
 RETURN entry;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_governance_read() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); admin boolean:=public.is_admin();
BEGIN
 IF uid IS NULL OR NOT (admin OR EXISTS(
  SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id)
 ) OR EXISTS(
  SELECT 1 FROM public.pontal_electorate e WHERE e.voter_id=uid
 )) THEN RETURN '{}'::jsonb; END IF;

 RETURN jsonb_build_object(
  'cash_reports',coalesce((SELECT jsonb_agg(to_jsonb(r)-'created_by' ORDER BY r.period_id DESC,r.created_at DESC)
   FROM (SELECT DISTINCT ON (period_id) * FROM public.pontal_cash_reports ORDER BY period_id,created_at DESC) r),'[]'::jsonb),
  'terms',coalesce((SELECT jsonb_agg(
    (to_jsonb(t)-'council_accounts'-'created_by'-'syndic_lot_id'-'syndic_account_id')
    || jsonb_build_object('my_syndic_term',coalesce(t.syndic_account_id=uid,false))
    ORDER BY t.starts_on DESC)
   FROM public.pontal_management_terms t),'[]'::jsonb),
  'deliberations',coalesce((
   SELECT jsonb_agg(to_jsonb(d)-'created_by'-'closed_by' || jsonb_build_object(
    'eligible',(SELECT count(*) FROM public.pontal_electorate e WHERE e.deliberation_id=d.id),
    'my_seats',coalesce((SELECT jsonb_agg(jsonb_build_object('owner_id',e.owner_id,'name',e.owner_name,
      'receipt',b.receipt,'vote',b.vote,'recorded_at',b.recorded_at))
      FROM public.pontal_electorate e LEFT JOIN public.pontal_ballots b USING(deliberation_id,owner_id)
      WHERE e.deliberation_id=d.id AND e.voter_id=uid),'[]'::jsonb),
    'statute_objections',CASE WHEN admin AND d.kind='statute' THEN coalesce((
       SELECT jsonb_agg(jsonb_build_object('name',e.owner_name,'reason',b.reason,'date',b.recorded_at))
       FROM public.pontal_electorate e JOIN public.pontal_ballots b USING(deliberation_id,owner_id)
       WHERE e.deliberation_id=d.id AND b.vote='no'
      ),'[]'::jsonb) ELSE '[]'::jsonb END,
    'assisted_seats',CASE WHEN admin AND d.closed_at IS NULL THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object('owner_id',e.owner_id,'name',e.owner_name) ORDER BY e.owner_name)
      FROM public.pontal_electorate e WHERE e.deliberation_id=d.id AND NOT EXISTS(
       SELECT 1 FROM public.pontal_ballots b WHERE b.deliberation_id=d.id AND b.owner_id=e.owner_id)
     ),'[]'::jsonb) ELSE '[]'::jsonb END
   ) ORDER BY d.opened_at DESC) FROM public.pontal_deliberations d
  ),'[]'::jsonb));
END $$;






-- Mantém no instalador a correção já aplicada à invalidação de prévias.
CREATE OR REPLACE FUNCTION public.pontal_clear_explanations() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  DELETE FROM public.month_explanations AS explanation
  USING public.periods AS period
  WHERE explanation.period_id = period.id;
  RETURN NULL;
END;
$$;

-- Somente manutenção do banco pode atribuir esse perfil a uma conta administrativa.
CREATE TABLE IF NOT EXISTS public.pontal_technical_admins (
  user_id uuid PRIMARY KEY REFERENCES public.app_admins(user_id) ON DELETE CASCADE
);
ALTER TABLE public.pontal_technical_admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_technical_admins FROM PUBLIC, anon, authenticated;

ALTER TABLE public.pontal_council_reviews ADD COLUMN IF NOT EXISTS audit_source jsonb;

CREATE OR REPLACE FUNCTION public.pontal_can_audit_council_review(p_term uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND (
    EXISTS(SELECT 1 FROM public.pontal_technical_admins a WHERE a.user_id=(SELECT auth.uid()))
    OR EXISTS(
      SELECT 1 FROM public.pontal_management_terms t
      WHERE t.id=p_term
        AND t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date
        AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date
        AND (SELECT auth.uid())=ANY(t.council_accounts)
        AND (SELECT auth.uid())::text IS DISTINCT FROM to_jsonb(t)->>'syndic_account_id'
    )
  );
$$;

-- Captura os campos necessarios no momento do envio, sem contatos, documentos,
-- dados de autenticacao ou referencias bancarias.
CREATE OR REPLACE FUNCTION public.pontal_council_audit_source(p_source jsonb,p_period text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 WITH keys AS (
   SELECT * FROM (VALUES
     ('owners', ARRAY['id','name','active','monthly_fee','opening_balance','opening_balance_reviewed']),
     ('lots', ARRAY['id','number','owner_id','built','monthly_fee','solar_opt_in']),
     ('periods', ARRAY[
        'id','status','energy_rate','general_prev','general_curr','general_invoice','pump_prev','pump_curr',
        'pump_invoice','pump_inside_general','water_divisor','water_unit_confirmed','caretaker','lighting',
        'provision','extra_amount','extra_scope','solar_per_lot','caretaker_salary_in_fee',
        'caretaker_energy_prev','caretaker_energy_curr','caretaker_water_prev','caretaker_water_curr','review_flags'
     ]),
     ('meter_readings', ARRAY['owner_id','period_id','energy_prev','energy_curr','water_prev','water_curr']),
     ('invoices', ARRAY['owner_id','period_id','current_amount']),
     ('payments', ARRAY['owner_id','paid_at','amount']),
     ('expenses', ARRAY['id','title','amount','start_period','end_period','mode','scope','target_owner_ids']),
     ('financial_links', ARRAY['lot_id','owner_id','built','monthly_fee']),
     ('fee_rules', ARRAY['owner_id','start_period','end_period','amount','reason']),
     ('allocation_rules', ARRAY['id','owner_id','start_period','end_period','settings','fee_override','reason']),
     ('solar_participants', ARRAY['owner_id','lot_ids','quota'])
   ) AS allowed(name, fields)
 ), periods AS (
   SELECT to_char((p_period||'-01')::date - interval '1 month','YYYY-MM') AS previous
 )
 SELECT jsonb_object_agg(k.name,coalesce((
   SELECT jsonb_agg((SELECT jsonb_object_agg(f.key,f.value) FROM jsonb_each(r.row) f WHERE f.key=ANY(k.fields)) ORDER BY r.ordinality)
   FROM jsonb_array_elements(p_source->k.name) WITH ORDINALITY AS r(row, ordinality)
   WHERE CASE k.name
     WHEN 'periods' THEN r.row->>'id' IN (p_period,pr.previous)
     WHEN 'meter_readings' THEN r.row->>'period_id' IN (p_period,pr.previous)
     WHEN 'expenses' THEN r.row->>'start_period'<=p_period AND p_period<=r.row->>'end_period'
     WHEN 'fee_rules' THEN r.row->>'start_period'<=p_period AND coalesce(r.row->>'end_period',p_period)>=p_period
     WHEN 'allocation_rules' THEN r.row->>'start_period'<=p_period AND coalesce(r.row->>'end_period',p_period)>=p_period
     ELSE true
   END
 ),'[]'::jsonb))
 FROM keys k CROSS JOIN periods pr;
$$;

REVOKE ALL ON FUNCTION public.pontal_can_audit_council_review(uuid),
  public.pontal_council_audit_source(jsonb,text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.pontal_get_council_audit(p_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE review public.pontal_council_reviews;
BEGIN
  SELECT * INTO review FROM public.pontal_council_reviews WHERE id=p_id;
  IF NOT FOUND OR NOT public.pontal_can_audit_council_review(review.term_id) THEN
    RAISE EXCEPTION 'Conferência indisponível para esta conta' USING ERRCODE='42501';
  END IF;
  RETURN jsonb_build_object(
    'period_id',review.period_id,'captured_on',(review.created_at AT TIME ZONE 'America/Sao_Paulo')::date,
    'worksheet',review.worksheet,'source',review.audit_source
  );
END;
$$;
REVOKE ALL ON FUNCTION public.pontal_get_council_audit(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pontal_get_council_audit(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_submit_council_review(p_period text,p_source jsonb,p_worksheet jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE term public.pontal_management_terms; result uuid; v_hash text; db_source jsonb;
 today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 IF NOT EXISTS(SELECT 1 FROM public.periods WHERE id=p_period AND status='draft') THEN
  RAISE EXCEPTION 'Selecione uma competência em rascunho'; END IF;
 db_source:=public.pontal_financial_source();
 IF p_source IS DISTINCT FROM db_source THEN
  RAISE EXCEPTION 'Os dados mudaram. Recarregue e confira'; END IF;
 SELECT * INTO term FROM public.pontal_management_terms WHERE starts_on<=today AND ends_on>today;
 IF NOT FOUND OR term.approval_required IS NULL OR
     (SELECT count(u) FROM unnest(term.council_accounts) AS x(u))<term.approval_required THEN
  RAISE EXCEPTION 'Cadastre o mandato vigente com contas dos conselheiros e mínimo de aprovações definido'; END IF;
 IF p_worksheet IS NULL OR jsonb_typeof(p_worksheet)<>'object' OR octet_length(p_worksheet::text)>500000 THEN
  RAISE EXCEPTION 'Planilha inválida'; END IF;
 v_hash:=encode(sha256(convert_to(db_source::text,'UTF8')),'hex');
 SELECT r.id INTO result FROM public.pontal_council_reviews r WHERE r.id=(SELECT v.id FROM public.pontal_council_reviews v WHERE v.period_id=p_period AND v.term_id=term.id
   ORDER BY v.created_at DESC LIMIT 1) AND r.source_hash=v_hash AND r.worksheet=p_worksheet AND r.audit_source IS NOT NULL
   AND NOT EXISTS(SELECT 1 FROM public.pontal_council_decisions d WHERE d.review_id=r.id AND d.decision='return');
 IF result IS NOT NULL THEN RETURN result; END IF;
 INSERT INTO public.pontal_council_reviews(period_id,term_id,required,source_hash,worksheet,created_by,audit_source)
 VALUES(p_period,term.id,term.approval_required,v_hash,p_worksheet,auth.uid(),public.pontal_council_audit_source(db_source,p_period)) RETURNING id INTO result;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_council_review_list() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'period_id',r.period_id,'required',r.required,
  'created_at',r.created_at,'worksheet',r.worksheet,'can_audit',public.pontal_can_audit_council_review(t.id),
  'can_review',coalesce(auth.uid()=ANY(t.council_accounts),false)
    AND t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date
    AND NOT EXISTS(SELECT 1 FROM public.pontal_council_decisions d WHERE d.review_id=r.id AND d.user_id=auth.uid()),
  'decisions',coalesce((SELECT jsonb_agg(jsonb_build_object('name',t.council[array_position(t.council_accounts,d.user_id)],
      'decision',d.decision,'note',d.note,'date',d.decided_at) ORDER BY d.decided_at)
    FROM public.pontal_council_decisions d WHERE d.review_id=r.id),'[]'::jsonb)) ORDER BY r.created_at DESC),'[]'::jsonb)
 FROM public.pontal_council_reviews r JOIN public.pontal_management_terms t ON t.id=r.term_id
 WHERE public.is_admin() OR (auth.uid()=ANY(t.council_accounts) AND
 t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date);
$$;





ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS opening_breakdown jsonb NOT NULL DEFAULT '[]';
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS opening_breakdown_note text;

CREATE TABLE IF NOT EXISTS public.pontal_balance_reset_log (
 id text PRIMARY KEY, request text NOT NULL, previous_values jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pontal_balance_reset_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_balance_reset_log FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.pontal_balance_reset_log TO authenticated;
DROP POLICY IF EXISTS balance_reset_admin ON public.pontal_balance_reset_log;
CREATE POLICY balance_reset_admin ON public.pontal_balance_reset_log FOR SELECT TO authenticated USING(public.is_admin());

CREATE TABLE IF NOT EXISTS public.payment_adjustments (
 id uuid PRIMARY KEY,
 payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
 owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
 kind text NOT NULL CHECK(kind IN('cancel','refund')),
 amount numeric(13,2) NOT NULL CHECK(amount>0),
 effective_on date NOT NULL,
 reason text NOT NULL CHECK(length(trim(reason))>0),
 reference text,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_adjustments_payment ON public.payment_adjustments(payment_id);
CREATE INDEX IF NOT EXISTS payment_adjustments_owner ON public.payment_adjustments(owner_id);
ALTER TABLE public.payment_adjustments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payment_adjustments FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.payment_adjustments TO authenticated;
DROP POLICY IF EXISTS payment_adjustments_read ON public.payment_adjustments;
CREATE POLICY payment_adjustments_read ON public.payment_adjustments FOR SELECT TO authenticated
 USING(public.is_admin() OR public.can_view_owner(owner_id));

CREATE OR REPLACE FUNCTION public.pontal_preserve_payment_history() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Histórico preservado: registre cancelamento ou devolução com justificativa'; END $$;
DROP TRIGGER IF EXISTS pontal_payment_immutable ON public.payments;
CREATE TRIGGER pontal_payment_immutable BEFORE UPDATE OR DELETE ON public.payments
 FOR EACH ROW EXECUTE FUNCTION public.pontal_preserve_payment_history();
DROP TRIGGER IF EXISTS pontal_adjustment_immutable ON public.payment_adjustments;
CREATE TRIGGER pontal_adjustment_immutable BEFORE UPDATE OR DELETE ON public.payment_adjustments
 FOR EACH ROW EXECUTE FUNCTION public.pontal_preserve_payment_history();
DROP TRIGGER IF EXISTS pontal_audit_change ON public.payment_adjustments;
CREATE TRIGGER pontal_audit_change AFTER INSERT ON public.payment_adjustments
 FOR EACH ROW EXECUTE FUNCTION public.pontal_audit();
DROP TRIGGER IF EXISTS pontal_clear_explanations ON public.payment_adjustments;
CREATE TRIGGER pontal_clear_explanations AFTER INSERT ON public.payment_adjustments
 FOR EACH STATEMENT EXECUTE FUNCTION public.pontal_clear_explanations();

CREATE OR REPLACE FUNCTION public.pontal_adjust_payment(p_id uuid,p_payment uuid,p_kind text,p_amount numeric,p_date date,p_reason text,p_reference text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE original public.payments; prior public.payment_adjustments; remaining numeric;today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 SELECT * INTO prior FROM public.payment_adjustments WHERE id=p_id;
 IF FOUND THEN
  IF prior.payment_id=p_payment AND prior.kind=p_kind AND prior.amount=p_amount AND prior.effective_on=p_date
   AND prior.reason=trim(p_reason) AND coalesce(prior.reference,'')=coalesce(trim(p_reference),'') THEN RETURN to_jsonb(prior); END IF;
  RAISE EXCEPTION 'Identificador já utilizado em outro ajuste';
 END IF;
 SELECT * INTO original FROM public.payments WHERE id=p_payment FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pagamento não encontrado';END IF;
 IF p_id IS NULL OR p_kind IS NULL OR p_kind NOT IN('cancel','refund') OR p_amount IS NULL OR p_amount<=0 OR round(p_amount,2)<>p_amount
  OR coalesce(length(trim(p_reason)),0)=0 THEN RAISE EXCEPTION 'Informe natureza, valor e justificativa obrigatória';END IF;
 IF p_date IS NULL OR p_date<original.paid_at OR p_date>today THEN RAISE EXCEPTION 'Data deve estar entre o pagamento e hoje';END IF;
 IF p_kind='refund' AND coalesce(length(trim(p_reference)),0)=0 THEN RAISE EXCEPTION 'Informe a referência ou comprovante da devolução efetiva';END IF;
 SELECT original.amount-coalesce(sum(amount),0) INTO remaining FROM public.payment_adjustments WHERE payment_id=p_payment;
 IF p_amount>remaining THEN RAISE EXCEPTION 'Ajuste excede o valor líquido do pagamento';END IF;
 IF p_kind='cancel' AND p_amount<>remaining THEN RAISE EXCEPTION 'Cancelamento deve estornar todo o saldo deste pagamento';END IF;
 IF EXISTS(SELECT 1 FROM public.payment_adjustments WHERE payment_id=p_payment AND effective_on>p_date) THEN RAISE EXCEPTION 'Existe ajuste posterior: confira a ordem das datas';END IF;
 INSERT INTO public.payment_adjustments(id,payment_id,owner_id,kind,amount,effective_on,reason,reference,created_by)
 VALUES(p_id,p_payment,original.owner_id,p_kind,p_amount,p_date,trim(p_reason),nullif(trim(p_reference),''),auth.uid()) RETURNING * INTO prior;
 RETURN to_jsonb(prior);
END $$;
REVOKE ALL ON FUNCTION public.pontal_adjust_payment(uuid,uuid,text,numeric,date,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_adjust_payment(uuid,uuid,text,numeric,date,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_set_opening_breakdown(p_owner uuid,p_parts jsonb,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o public.owners;part jsonb;value numeric:=0;periods text[]:='{}';first_period text;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 SELECT * INTO o FROM public.owners WHERE id=p_owner FOR UPDATE;
 IF NOT FOUND OR o.opening_balance<=0 THEN RAISE EXCEPTION 'Saldo inicial positivo não encontrado';END IF;
 IF jsonb_typeof(p_parts) IS DISTINCT FROM 'array' OR jsonb_array_length(p_parts)=0 OR coalesce(length(trim(p_reason)),0)=0 THEN RAISE EXCEPTION 'Informe as competências e a origem da conferência';END IF;
 SELECT min(period_id) INTO first_period FROM public.invoices WHERE owner_id=p_owner;
 FOR part IN SELECT * FROM jsonb_array_elements(p_parts) LOOP
  IF coalesce(part->>'period','')!~'^\d{4}-(0[1-9]|1[0-2])$' OR (part->>'period')=ANY(periods)
   OR (first_period IS NOT NULL AND part->>'period'>=first_period) OR coalesce((part->>'amount')::numeric,0)<=0
   OR round((part->>'amount')::numeric,2)<>(part->>'amount')::numeric THEN RAISE EXCEPTION 'Confira mês, valor e duplicidades do saldo inicial';END IF;
  value:=value+(part->>'amount')::numeric;periods:=array_append(periods,part->>'period');
 END LOOP;
 IF value<>o.opening_balance THEN RAISE EXCEPTION 'A composição deve somar exatamente o saldo inicial (%)',o.opening_balance;END IF;
 UPDATE public.owners SET opening_breakdown=(SELECT jsonb_agg(x ORDER BY x->>'period') FROM jsonb_array_elements(p_parts) x),opening_breakdown_note=trim(p_reason) WHERE id=p_owner;
 RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.pontal_set_opening_breakdown(uuid,jsonb,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_set_opening_breakdown(uuid,jsonb,text) TO authenticated;

-- Inclui os ajustes na fotografia usada para impedir emissão com fontes desatualizadas.
DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_source_snapshot()'::regprocedure) INTO definition;
 IF definition NOT LIKE '%payment_adjustments%' THEN
  definition:=replace(definition,'''payments'',''expenses''','''payments'',''payment_adjustments'',''expenses''');
  EXECUTE definition;
 END IF;
END $$;
-- Mantém idêntica a fotografia interna usada nas aprovações do Conselho.
DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_financial_source()'::regprocedure) INTO definition;
 IF definition NOT LIKE '%payment_adjustments%' THEN
  definition:=replace(definition,'''payments'',''expenses''','''payments'',''payment_adjustments'',''expenses''');
  EXECUTE definition;
 END IF;
END $$;
-- A mesma conta administrativa recebe somente os ajustes de seus vínculos pessoais.
DO $$BEGIN
 IF to_regprocedure('public.pontal_my_area_v0311()') IS NULL THEN ALTER FUNCTION public.pontal_my_area() RENAME TO pontal_my_area_v0311;END IF;
END $$;
REVOKE ALL ON FUNCTION public.pontal_my_area_v0311() FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pontal_my_area() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE payload jsonb;BEGIN
 payload:=public.pontal_my_area_v0311();
 RETURN payload||jsonb_build_object('payment_adjustments',coalesce((SELECT jsonb_agg(to_jsonb(a)) FROM public.payment_adjustments a
  WHERE EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(payload->'owners','[]')) o WHERE o->>'id'=a.owner_id::text)),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.pontal_my_area() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_area() TO authenticated;

-- Novas consultas utilizam o texto revisado. Votos e hashes anteriores permanecem intactos.
DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_open_deliberation(jsonb)'::regprocedure) INTO definition;
 IF position('db1efb753544b894538b3325622b5e7d9c9904ac4accaf0cd6ab5ec9f8a073ef' in definition)=0 AND position('267b68a70db4dba2c04983d680f9a32569e171cf1c1bd9dbf1b8f3a01588af4a' in definition)=0 THEN RAISE EXCEPTION 'Revisão do Estatuto não reconhecida: preservar a consulta existente';END IF;
 definition:=replace(definition,'db1efb753544b894538b3325622b5e7d9c9904ac4accaf0cd6ab5ec9f8a073ef','267b68a70db4dba2c04983d680f9a32569e171cf1c1bd9dbf1b8f3a01588af4a');
 definition:=replace(definition,'revisão de 29/11/2026 com ajuste de custeio solar','revisão de 29/11/2026 com quitação dos lotes vazios');
 EXECUTE definition;
END $$;
-- O Conselho recebe os ajustes financeiros necessários à conciliação, sem contatos.
DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_council_audit_source(jsonb,text)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%payment_adjustments%' THEN
  definition:=replace(definition,'(''payments'', ARRAY[''owner_id'',''paid_at'',''amount''])',
   '(''payments'', ARRAY[''id'',''owner_id'',''paid_at'',''amount'']),(''payment_adjustments'', ARRAY[''id'',''payment_id'',''owner_id'',''kind'',''amount'',''effective_on''])');
  EXECUTE definition;
 END IF;
END $$;
NOTIFY pgrst, 'reload schema';



-- Mandatos independentes. O término interno é exclusivo (1º de janeiro seguinte).

ALTER TABLE public.pontal_management_terms ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'legacy';
ALTER TABLE public.pontal_management_terms ALTER COLUMN syndic DROP NOT NULL;
DO $$DECLARE c record;BEGIN
 FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='public.pontal_management_terms'::regclass
  AND contype='c' AND (pg_get_constraintdef(oid) LIKE '%cardinality(council)%' OR pg_get_constraintdef(oid) LIKE '%cardinality(council_accounts)%')
 LOOP EXECUTE format('ALTER TABLE public.pontal_management_terms DROP CONSTRAINT %I',c.conname);END LOOP;
END $$;
ALTER TABLE public.pontal_management_terms DROP CONSTRAINT IF EXISTS pontal_term_kind;
ALTER TABLE public.pontal_management_terms ADD CONSTRAINT pontal_term_kind CHECK (
 (kind='legacy' AND cardinality(council)=3 AND cardinality(council_accounts)=3) OR
 (kind='syndic' AND syndic IS NOT NULL AND cardinality(council)=0 AND cardinality(council_accounts)=0) OR
 (kind='council' AND syndic IS NULL AND syndic_lot_id IS NULL AND syndic_account_id IS NULL
  AND cardinality(council)=3 AND cardinality(council_accounts)=3 AND approval_required IS NOT NULL)
);
ALTER TABLE public.pontal_management_terms DROP CONSTRAINT IF EXISTS pontal_term_calendar;
ALTER TABLE public.pontal_management_terms ADD CONSTRAINT pontal_term_calendar CHECK (
 kind='legacy' OR (extract(month FROM starts_on)=1 AND extract(day FROM starts_on)=1
  AND ends_on=(starts_on+interval '2 years')::date)
);
CREATE OR REPLACE FUNCTION public.pontal_record_term(p_data jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry uuid; starts date:=(p_data->>'starts_on')::date; ends date:=(p_data->>'ends_on')::date;
 v_kind text:=p_data->>'kind'; names text[]:='{}';accounts uuid[]:='{}';
 lot_id uuid;account_id uuid;lot_number text;syndic_name text;required integer;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário';END IF;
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
  names:=ARRAY[trim(p_data->>'member_1'),trim(p_data->>'member_2'),trim(p_data->>'member_3')];
  accounts:=ARRAY[nullif(p_data->>'account_1','')::uuid,nullif(p_data->>'account_2','')::uuid,nullif(p_data->>'account_3','')::uuid];
  required:=nullif(p_data->>'approval_required','')::integer;
  IF required IS NULL OR required NOT BETWEEN 1 AND 3 THEN RAISE EXCEPTION 'Informe o mínimo de aprovações do Conselho';END IF;
  IF (SELECT count(DISTINCT lower(n)) FROM unnest(names) n WHERE char_length(n) BETWEEN 1 AND 160)<>3 THEN RAISE EXCEPTION 'Informe três conselheiros distintos';END IF;
  IF (SELECT count(u)-count(DISTINCT u) FROM unnest(accounts) u)<>0 OR EXISTS(
   SELECT 1 FROM unnest(accounts) u WHERE u IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users a WHERE a.id=u)
  ) THEN RAISE EXCEPTION 'Confira as contas dos conselheiros';END IF;
 ELSE
  lot_id:=nullif(p_data->>'syndic_lot_id','')::uuid;account_id:=nullif(p_data->>'syndic_account_id','')::uuid;
  syndic_name:=trim(p_data->>'syndic');
  IF coalesce(length(syndic_name),0) NOT BETWEEN 1 AND 160 THEN RAISE EXCEPTION 'Informe o nome do síndico';END IF;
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

-- Os registros legados permanecem intactos; novas decisões usam somente o Conselho independente.
DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_submit_council_review(text,jsonb,jsonb)'::regprocedure) INTO definition;
 definition:=replace(definition,'WHERE starts_on<=today AND ends_on>today','WHERE kind=''council'' AND starts_on<=today AND ends_on>today');
 EXECUTE definition;
END $$;

-- Impede que o síndico ganhe a ferramenta de conferência por ser também conselheiro.
CREATE OR REPLACE FUNCTION public.pontal_can_audit_council_review(p_term uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND (
  EXISTS(SELECT 1 FROM public.pontal_technical_admins a WHERE a.user_id=auth.uid()) OR (
   EXISTS(SELECT 1 FROM public.pontal_management_terms t WHERE t.id=p_term AND t.kind='council'
    AND t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date
    AND auth.uid()=ANY(t.council_accounts))
   AND NOT EXISTS(SELECT 1 FROM public.pontal_management_terms t WHERE t.kind IN('syndic','legacy')
    AND t.starts_on<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND t.ends_on>(now() AT TIME ZONE 'America/Sao_Paulo')::date
    AND t.syndic_account_id=auth.uid())
  )
 );
$$;




CREATE OR REPLACE FUNCTION public.pontal_save_profile(p_owner uuid,p_name text,p_cpf text,p_phone text,p_photo text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); nome text:=regexp_replace(trim(coalesce(p_name,'')),'[[:space:]]+',' ','g');
 cpf_value text:=regexp_replace(coalesce(p_cpf,''),'[^0-9]','','g');
 phone_value text:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');
 digit_index integer; position_index integer; total integer; profile public.pontal_personal_profiles;
 main_account boolean; photo text;
BEGIN
 IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND o.id=p_owner AND public.can_view_owner(o.id)) THEN
  RAISE EXCEPTION 'Sua conta precisa estar vinculada ao cadastro do condomínio'; END IF;
 SELECT o.login_user_id IS NOT DISTINCT FROM uid INTO main_account FROM public.owners o WHERE o.id=p_owner;
 SELECT p.photo_path INTO photo FROM public.pontal_personal_profiles p WHERE p.user_id=uid;
 IF p_photo IS NOT NULL THEN
  IF p_photo !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
     OR split_part(p_photo,'/',1)<>uid::text
     OR NOT EXISTS(SELECT 1 FROM storage.objects z WHERE z.bucket_id='pontal-responsible-portraits' AND z.name=p_photo) THEN
   RAISE EXCEPTION 'Envie uma foto do seu próprio cadastro'; END IF;
  photo:=p_photo;
 END IF;
 IF photo IS NULL THEN RAISE EXCEPTION 'Tire ou selecione uma foto 3×4'; END IF;
 IF char_length(nome) NOT BETWEEN 3 AND 160 OR nome !~ '[[:alpha:]].*[[:space:]]+[[:alpha:]]' THEN RAISE EXCEPTION 'Informe seu nome completo'; END IF;
 IF cpf_value !~ '^[0-9]{11}$' OR cpf_value=repeat(left(cpf_value,1),11) THEN RAISE EXCEPTION 'Confira o CPF informado'; END IF;
 FOR digit_index IN 10..11 LOOP
  total:=0;
  FOR position_index IN 1..digit_index-1 LOOP
   total:=total+substring(cpf_value from position_index for 1)::integer*(digit_index+1-position_index);
  END LOOP;
  IF (total*10 % 11) % 10 <> substring(cpf_value from digit_index for 1)::integer THEN RAISE EXCEPTION 'Confira o CPF informado'; END IF;
 END LOOP;
 IF char_length(phone_value) IN (12,13) AND left(phone_value,2)='55' THEN phone_value:=substring(phone_value from 3); END IF;
 IF phone_value !~ '^[0-9]{10,11}$' THEN RAISE EXCEPTION 'Informe um telefone com DDD'; END IF;
 BEGIN
  INSERT INTO public.pontal_personal_profiles(user_id,full_name,cpf,phone,photo_path) VALUES(uid,nome,cpf_value,phone_value,photo)
  ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name,cpf=excluded.cpf,phone=excluded.phone,photo_path=excluded.photo_path,updated_at=now()
  RETURNING * INTO profile;
 EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Esse CPF já consta em outro cadastro. Fale com a administração.';
 END;
 -- O cadastro do lote só muda de nome quando a própria conta principal o corrige.
 UPDATE public.owners SET name=nome,whatsapp=phone_value
 WHERE id=p_owner AND login_user_id=uid AND (name IS DISTINCT FROM nome OR whatsapp IS DISTINCT FROM phone_value);
 RETURN to_jsonb(profile)-'user_id';
END $$;


CREATE OR REPLACE FUNCTION public.pontal_admin_portraits() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501';END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',p.user_id,'full_name',p.full_name,'photo_path',p.photo_path))
 FROM public.pontal_personal_profiles p WHERE EXISTS(SELECT 1 FROM public.owners o WHERE o.active
  AND (o.login_user_id=p.user_id OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=p.user_id)))),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.pontal_admin_portraits() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_admin_portraits() TO authenticated;
CREATE OR REPLACE FUNCTION public.pontal_portrait_permission(p_path text,p_action text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND CASE p_action
 WHEN 'read' THEN EXISTS(SELECT 1 FROM public.pontal_personal_profiles p WHERE p.photo_path=p_path
  AND (p.user_id=auth.uid() OR (public.is_admin() AND EXISTS(SELECT 1 FROM public.owners o WHERE o.active
   AND (o.login_user_id=p.user_id OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=p.user_id))))))
 WHEN 'upload' THEN split_part(p_path,'/',1)=auth.uid()::text AND p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
  AND EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id))
 WHEN 'delete' THEN split_part(p_path,'/',1)=auth.uid()::text AND NOT EXISTS(SELECT 1 FROM public.pontal_personal_profiles p WHERE p.photo_path=p_path)
 ELSE false END;
$$;



-- Carteirinha pessoal. O CPF e a foto só são retornados à própria conta.

CREATE TABLE IF NOT EXISTS public.pontal_member_cards (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
 number text GENERATED ALWAYS AS ('PDS-'||upper(substr(replace(id::text,'-',''),1,12))) STORED UNIQUE,
 verification_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 identity_hash text NOT NULL,
 issued_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz
);
ALTER TABLE public.pontal_member_cards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_member_cards FROM PUBLIC,anon,authenticated;

-- Fonte única e atual: perfil pessoal e vínculos ativos. Não consulta cobranças.
CREATE OR REPLACE FUNCTION public.pontal_member_card_identity(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE profile public.pontal_personal_profiles;lots jsonb;is_primary boolean;
 digit_index integer;position_index integer;total integer;
BEGIN
 IF p_user IS NULL THEN RETURN NULL;END IF;
 SELECT * INTO profile FROM public.pontal_personal_profiles WHERE user_id=p_user;
 IF NOT FOUND OR profile.full_name !~ '[[:alpha:]].*[[:space:]]+[[:alpha:]]'
  OR profile.cpf !~ '^[0-9]{11}$' OR profile.cpf=repeat(left(profile.cpf,1),11)
  OR profile.phone !~ '^[0-9]{10,11}$' OR profile.photo_path IS NULL
  OR split_part(profile.photo_path,'/',1)<>p_user::text
  OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='pontal-responsible-portraits' AND name=profile.photo_path)
 THEN RETURN NULL;END IF;
 FOR digit_index IN 10..11 LOOP
  total:=0;
  FOR position_index IN 1..digit_index-1 LOOP
   total:=total+substring(profile.cpf from position_index for 1)::integer*(digit_index+1-position_index);
  END LOOP;
  IF (total*10 % 11) % 10<>substring(profile.cpf from digit_index for 1)::integer THEN RETURN NULL;END IF;
 END LOOP;
 WITH linked AS (
  SELECT o.id FROM public.owners o WHERE o.active AND (o.login_user_id=p_user OR EXISTS(
   SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=p_user))
 ), linked_lots AS (
  SELECT l.id,l.number FROM public.lots l WHERE l.owner_id IN(SELECT id FROM linked)
   OR EXISTS(SELECT 1 FROM public.lot_access a WHERE a.lot_id=l.id AND a.owner_id IN(SELECT id FROM linked))
   OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id IN(SELECT id FROM linked))
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'number',l.number) ORDER BY l.number,l.id),'[]') INTO lots FROM linked_lots l;
 IF jsonb_array_length(lots)=0 THEN RETURN NULL;END IF;
 SELECT EXISTS(SELECT 1 FROM public.owners WHERE active AND login_user_id=p_user) INTO is_primary;
 RETURN jsonb_build_object('full_name',profile.full_name,'cpf',profile.cpf,'photo_path',profile.photo_path,
  'lots',lots,'relationship',CASE WHEN is_primary THEN 'responsible' ELSE 'linked' END);
END $$;
REVOKE ALL ON FUNCTION public.pontal_member_card_identity(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_my_member_card() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid();identity jsonb;fingerprint text;card public.pontal_member_cards;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para abrir a carteirinha' USING ERRCODE='42501';END IF;
 identity:=public.pontal_member_card_identity(uid);
 IF identity IS NULL THEN RAISE EXCEPTION 'Complete seu cadastro com foto e confira os lotes vinculados para emitir a carteirinha';END IF;
 fingerprint:=encode(sha256(convert_to(identity::text,'UTF8')),'hex');
 INSERT INTO public.pontal_member_cards(user_id,identity_hash) VALUES(uid,fingerprint)
 ON CONFLICT(user_id) DO UPDATE SET identity_hash=EXCLUDED.identity_hash,
  verification_token=CASE WHEN pontal_member_cards.identity_hash IS DISTINCT FROM EXCLUDED.identity_hash
   THEN gen_random_uuid() ELSE pontal_member_cards.verification_token END,
  issued_at=CASE WHEN pontal_member_cards.identity_hash IS DISTINCT FROM EXCLUDED.identity_hash
   THEN now() ELSE pontal_member_cards.issued_at END
 RETURNING * INTO card;
 IF card.revoked_at IS NOT NULL THEN RAISE EXCEPTION 'Carteirinha suspensa. Consulte a administração';END IF;
 RETURN identity||jsonb_build_object('number',card.number,'verification_token',card.verification_token,
  'issued_on',(card.issued_at AT TIME ZONE 'America/Sao_Paulo')::date);
END $$;
REVOKE ALL ON FUNCTION public.pontal_my_member_card() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_member_card() TO authenticated;

-- O QR possui um código aleatório. Sua consulta pública só confirma número e vigência.
CREATE OR REPLACE FUNCTION public.pontal_verify_member_card(p_token text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE card public.pontal_member_cards;identity jsonb;
 invalid jsonb:='{"valid":false,"message":"Carteirinha indisponível ou desatualizada. Peça ao titular para abrir a versão atual no aplicativo."}'::jsonb;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RETURN invalid;END IF;
 SELECT * INTO card FROM public.pontal_member_cards WHERE verification_token=p_token::uuid AND revoked_at IS NULL;
 IF NOT FOUND THEN RETURN invalid;END IF;
 identity:=public.pontal_member_card_identity(card.user_id);
 IF identity IS NULL OR card.identity_hash IS DISTINCT FROM encode(sha256(convert_to(identity::text,'UTF8')),'hex') THEN RETURN invalid;END IF;
 RETURN jsonb_build_object('valid',true,'number',card.number,'issued_on',(card.issued_at AT TIME ZONE 'America/Sao_Paulo')::date,
  'checked_at',now(),'message','Registro ativo. Confira se o número abaixo coincide com o da carteirinha apresentada.');
END $$;
REVOKE ALL ON FUNCTION public.pontal_verify_member_card(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pontal_verify_member_card(text) TO anon,authenticated;
NOTIFY pgrst,'reload schema';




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




ALTER TABLE public.pontal_personal_profiles ADD COLUMN IF NOT EXISTS birth_date date;
ALTER TABLE public.pontal_personal_profiles ADD COLUMN IF NOT EXISTS address jsonb NOT NULL DEFAULT '{}';
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS has_coowners boolean;
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS billing_contact_user_id uuid REFERENCES auth.users(id);
ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS voting_contact_user_id uuid REFERENCES auth.users(id);
ALTER TABLE public.owner_members ADD COLUMN IF NOT EXISTS relationship text NOT NULL DEFAULT 'authorized' CHECK(relationship IN('co_owner','authorized'));
ALTER TABLE public.access_invites ADD COLUMN IF NOT EXISTS relationship text NOT NULL DEFAULT 'authorized' CHECK(relationship IN('co_owner','authorized'));
ALTER TABLE public.access_invites ADD COLUMN IF NOT EXISTS recipient_phone text;
CREATE TABLE IF NOT EXISTS public.pontal_owner_contacts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES public.owners(id),
 full_name text NOT NULL,phone text NOT NULL CHECK(phone ~ '^\d{10,11}$'),
 relationship text NOT NULL CHECK(relationship IN('co_owner','authorized')),linked_user_id uuid REFERENCES auth.users(id),
 created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(owner_id,phone)
);
ALTER TABLE public.pontal_owner_contacts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_owner_contacts FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_manage_ownership(p_owner uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND (public.is_admin() OR EXISTS(SELECT 1 FROM public.owners o WHERE o.id=p_owner AND o.active AND
 (o.login_user_id=auth.uid() OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=auth.uid() AND m.relationship='co_owner'))))
$$;
REVOKE ALL ON FUNCTION public.pontal_manage_ownership(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_my_ownerships() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta' USING ERRCODE='42501';END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('owner_id',o.id,'has_coowners',o.has_coowners,
  'can_manage',public.pontal_manage_ownership(o.id),'billing_user_id',o.billing_contact_user_id,'voting_user_id',o.voting_contact_user_id,
  'contacts',CASE WHEN public.pontal_manage_ownership(o.id) THEN coalesce((SELECT jsonb_agg(jsonb_build_object('full_name',c.full_name,'phone',c.phone,'relationship',c.relationship,'user_id',c.linked_user_id)) FROM public.pontal_owner_contacts c WHERE c.owner_id=o.id),'[]'::jsonb) ELSE '[]'::jsonb END,
  'users',coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',u.id,'full_name',coalesce(p.full_name,u.raw_user_meta_data->>'full_name',u.email),'phone',p.phone,
   'relationship',CASE WHEN EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=u.id AND m.relationship='co_owner') THEN 'co_owner' WHEN u.id=o.login_user_id THEN 'owner' ELSE 'authorized' END))
   FROM auth.users u LEFT JOIN public.pontal_personal_profiles p ON p.user_id=u.id
   WHERE u.email_confirmed_at IS NOT NULL AND (u.id=o.login_user_id OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=u.id))),'[]'::jsonb)) ORDER BY o.name)
  FROM public.owners o WHERE o.active AND (public.is_admin() OR o.login_user_id=auth.uid() OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=auth.uid()))),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.pontal_my_ownerships() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_ownerships() TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_set_owner_roles(p_owner uuid,p_billing uuid,p_voting uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE person uuid;
BEGIN
 IF NOT public.pontal_manage_ownership(p_owner) THEN RAISE EXCEPTION 'Somente proprietário ou administração pode definir representantes' USING ERRCODE='42501';END IF;
 PERFORM pg_advisory_xact_lock(175471,34);
 FOREACH person IN ARRAY ARRAY[p_billing,p_voting] LOOP
  IF person IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users u JOIN public.owners o ON o.id=p_owner
   WHERE u.id=person AND u.email_confirmed_at IS NOT NULL AND (o.login_user_id=person OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=person))) THEN RAISE EXCEPTION 'Escolha contas confirmadas deste cadastro';END IF;
 END LOOP;
 UPDATE public.owners SET billing_contact_user_id=p_billing,voting_contact_user_id=p_voting WHERE id=p_owner;
 RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.pontal_set_owner_roles(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_set_owner_roles(uuid,uuid,uuid) TO authenticated;

DO $$BEGIN
 IF to_regprocedure('public.pontal_save_profile_v0313(uuid,text,text,text,text)') IS NULL THEN ALTER FUNCTION public.pontal_save_profile(uuid,text,text,text,text) RENAME TO pontal_save_profile_v0313;END IF;
END $$;
REVOKE ALL ON FUNCTION public.pontal_save_profile_v0313(uuid,text,text,text,text) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_save_profile_full(p_owner uuid,p_name text,p_cpf text,p_phone text,p_photo text,p_birth_date date,p_address jsonb,p_ownership jsonb DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;a jsonb;primary_account boolean;contact jsonb;phone text;has_co boolean;
BEGIN
 IF p_birth_date IS NULL OR p_birth_date<'1900-01-01' OR p_birth_date>(now() AT TIME ZONE 'America/Sao_Paulo')::date THEN RAISE EXCEPTION 'Informe a data de nascimento';END IF;
 a:=jsonb_build_object('cep',regexp_replace(coalesce(p_address->>'cep',''),'[^0-9]','','g'),
 'street',trim(coalesce(p_address->>'street','')),'number',trim(coalesce(p_address->>'number','')),
 'complement',trim(coalesce(p_address->>'complement','')),'district',trim(coalesce(p_address->>'district','')),
 'city',trim(coalesce(p_address->>'city','')),'uf',upper(trim(coalesce(p_address->>'uf',''))));
 IF a->>'cep'!~'^\d{8}$' OR a->>'uf' NOT IN('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')
 OR EXISTS(SELECT 1 FROM unnest(ARRAY['street','number','district','city']) k WHERE coalesce(length(a->>k),0)=0 OR length(a->>k)>200)
 OR length(a->>'complement')>120 THEN RAISE EXCEPTION 'Complete o endereço residencial, número, bairro, cidade, UF e CEP';END IF;
 SELECT login_user_id=auth.uid() INTO primary_account FROM public.owners WHERE id=p_owner;
 IF primary_account THEN
  IF jsonb_typeof(p_ownership->'has_coowners') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Informe se há coproprietários';END IF;
  has_co:=(p_ownership->>'has_coowners')::boolean;
  IF NOT has_co AND (EXISTS(SELECT 1 FROM public.owner_members WHERE owner_id=p_owner AND relationship='co_owner') OR EXISTS(SELECT 1 FROM public.pontal_owner_contacts WHERE owner_id=p_owner AND relationship='co_owner')) THEN RAISE EXCEPTION 'Há coproprietário vinculado. Confira com a administração antes de alterar essa informação';END IF;
  IF has_co AND NOT EXISTS(SELECT 1 FROM public.pontal_owner_contacts WHERE owner_id=p_owner AND relationship='co_owner') AND NOT EXISTS(SELECT 1 FROM public.owner_members WHERE owner_id=p_owner AND relationship='co_owner') AND jsonb_array_length(coalesce(p_ownership->'coowners','[]'))=0 THEN RAISE EXCEPTION 'Informe nome e celular de pelo menos um coproprietário';END IF;
  FOR contact IN SELECT * FROM jsonb_array_elements(coalesce(p_ownership->'coowners','[]')) LOOP
   phone:=regexp_replace(coalesce(contact->>'phone',''),'[^0-9]','','g');IF length(phone) IN(12,13) AND left(phone,2)='55' THEN phone:=substring(phone from 3);END IF;
   IF length(trim(coalesce(contact->>'name',''))) NOT BETWEEN 3 AND 160 OR phone!~'^\d{10,11}$' THEN RAISE EXCEPTION 'Confira nome e celular do coproprietário';END IF;
   INSERT INTO public.pontal_owner_contacts(owner_id,full_name,phone,relationship) VALUES(p_owner,trim(contact->>'name'),phone,'co_owner')
    ON CONFLICT ON CONSTRAINT pontal_owner_contacts_owner_id_phone_key DO UPDATE SET full_name=excluded.full_name,relationship='co_owner';
  END LOOP;
 END IF;
 result:=public.pontal_save_profile_v0313(p_owner,p_name,p_cpf,p_phone,p_photo);
 UPDATE public.pontal_personal_profiles SET birth_date=p_birth_date,address=a WHERE user_id=auth.uid();
 IF primary_account THEN
  UPDATE public.owners SET has_coowners=has_co WHERE id=p_owner;
  PERFORM public.pontal_set_owner_roles(p_owner,nullif(p_ownership->>'billing_user_id','')::uuid,nullif(p_ownership->>'voting_user_id','')::uuid);
 END IF;
 RETURN result||jsonb_build_object('birth_date',p_birth_date,'address',a);
END $$;
REVOKE ALL ON FUNCTION public.pontal_save_profile_full(uuid,text,text,text,text,date,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_save_profile_full(uuid,text,text,text,text,date,jsonb,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.pontal_save_profile(p_owner uuid,p_name text,p_cpf text,p_phone text,p_photo text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.pontal_personal_profiles;
BEGIN
 SELECT * INTO p FROM public.pontal_personal_profiles WHERE user_id=auth.uid();
 IF p.birth_date IS NULL OR p.address='{}'::jsonb THEN RAISE EXCEPTION 'Atualize o aplicativo e complete nascimento e endereço';END IF;
 RETURN public.pontal_save_profile_full(p_owner,p_name,p_cpf,p_phone,p_photo,p.birth_date,p.address,jsonb_build_object('has_coowners',(SELECT coalesce(has_coowners,false) FROM public.owners WHERE id=p_owner),'coowners','[]'::jsonb,'billing_user_id',(SELECT billing_contact_user_id FROM public.owners WHERE id=p_owner),'voting_user_id',(SELECT voting_contact_user_id FROM public.owners WHERE id=p_owner)));
END $$;
REVOKE ALL ON FUNCTION public.pontal_save_profile(uuid,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_save_profile(uuid,text,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_issue_link_invite(p_owner uuid,p_token_hash text,p_recipient_label text,p_phone text,p_relationship text DEFAULT 'authorized') RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE phone text:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');result uuid;
BEGIN
 IF NOT public.pontal_manage_ownership(p_owner) THEN RAISE EXCEPTION 'Somente proprietário ou administração pode gerar convites' USING ERRCODE='42501';END IF;
 IF length(phone) IN(12,13) AND left(phone,2)='55' THEN phone:=substring(phone from 3);END IF;
 IF phone!~'^\d{10,11}$' OR length(trim(p_recipient_label)) NOT BETWEEN 3 AND 100 OR p_token_hash!~'^[a-f0-9]{64}$' OR p_relationship NOT IN('co_owner','authorized') THEN RAISE EXCEPTION 'Confira nome, celular e vínculo';END IF;
 INSERT INTO public.pontal_owner_contacts(owner_id,full_name,phone,relationship) VALUES(p_owner,trim(p_recipient_label),phone,p_relationship)
 ON CONFLICT ON CONSTRAINT pontal_owner_contacts_owner_id_phone_key DO UPDATE SET full_name=excluded.full_name,relationship=excluded.relationship;
 INSERT INTO public.access_invites(owner_id,token_hash,expires_at,created_by,recipient_label,recipient_phone,relationship)
 VALUES(p_owner,p_token_hash,now()+interval '30 days',auth.uid(),trim(p_recipient_label),phone,p_relationship) RETURNING id INTO result;
 IF p_relationship='co_owner' THEN UPDATE public.owners SET has_coowners=true WHERE id=p_owner;END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pontal_issue_link_invite(uuid,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_issue_link_invite(uuid,text,text,text,text) TO authenticated;

DO $$BEGIN
 IF to_regprocedure('public.pontal_redeem_invite_v0313(text)') IS NULL THEN ALTER FUNCTION public.pontal_redeem_invite(text) RENAME TO pontal_redeem_invite_v0313;END IF;
END $$;
REVOKE ALL ON FUNCTION public.pontal_redeem_invite_v0313(text) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pontal_redeem_invite(p_code text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;i public.access_invites;
BEGIN
 result:=public.pontal_redeem_invite_v0313(p_code);
 IF result->>'ok'='true' THEN
  SELECT * INTO i FROM public.access_invites WHERE token_hash=encode(sha256(convert_to(p_code,'UTF8')),'hex') AND redeemed_by=auth.uid();
  UPDATE public.owner_members SET relationship=i.relationship WHERE owner_id=i.owner_id AND user_id=auth.uid();
  UPDATE public.pontal_owner_contacts SET linked_user_id=auth.uid() WHERE owner_id=i.owner_id AND phone=i.recipient_phone;
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pontal_redeem_invite(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_redeem_invite(text) TO authenticated;

DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_member_card_identity(uuid)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%profile.birth_date%' THEN
  definition:=replace(definition,'IF NOT FOUND OR profile.full_name','IF NOT FOUND OR profile.birth_date IS NULL OR coalesce(profile.address->>''cep'','''') !~ ''^\d{8}$'' OR coalesce(profile.address->>''street'','''')='''' OR coalesce(profile.address->>''number'','''')='''' OR coalesce(profile.address->>''district'','''')='''' OR coalesce(profile.address->>''city'','''')='''' OR coalesce(profile.address->>''uf'','''')='''' OR profile.full_name');
  definition:=replace(definition,'CASE WHEN is_primary THEN ''responsible'' ELSE ''linked'' END','CASE WHEN EXISTS(SELECT 1 FROM public.owner_members m JOIN public.owners o ON o.id=m.owner_id WHERE o.active AND m.user_id=p_user AND m.relationship=''co_owner'') THEN ''co_owner'' WHEN is_primary THEN ''owner'' ELSE ''authorized'' END');
  EXECUTE definition;
 END IF;
 SELECT pg_get_functiondef('public.pontal_open_deliberation(jsonb)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%o.voting_contact_user_id%' THEN
  definition:=replace(definition,'coalesce(o.login_user_id,(','coalesce(o.voting_contact_user_id,o.login_user_id,(');
  definition:=replace(definition,'ELSE o.login_user_id END AS voter','ELSE coalesce(o.voting_contact_user_id,o.login_user_id) END AS voter');
  EXECUTE definition;
 END IF;
END $$;
NOTIFY pgrst,'reload schema';




ALTER TABLE public.owners ADD COLUMN IF NOT EXISTS historical_notes jsonb NOT NULL DEFAULT '[]';
CREATE OR REPLACE FUNCTION public.pontal_history_input_state() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object(
 'owners',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'opening_balance',opening_balance) ORDER BY id) FROM public.owners),'[]'::jsonb),
 'invoices',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'owner_id',owner_id,'period_id',period_id,'due_date',due_date,'current_amount',current_amount) ORDER BY id) FROM public.invoices),'[]'::jsonb),
 'payments',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'owner_id',owner_id,'paid_at',paid_at,'amount',amount) ORDER BY id) FROM public.payments),'[]'::jsonb),
 'adjustments',coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.id) FROM public.payment_adjustments a),'[]'::jsonb))
$$;
REVOKE ALL ON FUNCTION public.pontal_history_input_state() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_import_historical(p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE batch text:=p_payload->>'batch_id';fingerprint text;prior public.pontal_history_batches;
 item jsonb;record public.historical_invoices;before_owners jsonb;summary jsonb;target_period text;
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501';END IF;
 IF coalesce(batch,'')='' OR coalesce(p_payload->>'source_hash','')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Identificação da origem inválida';END IF;
 PERFORM pg_advisory_xact_lock(175471,31);
 fingerprint:=encode(sha256(convert_to((p_payload-'expected_state_hash')::text,'UTF8')),'hex');
 SELECT * INTO prior FROM public.pontal_history_batches WHERE id=batch;
 IF FOUND THEN
  IF prior.payload_hash=fingerprint THEN RETURN jsonb_build_object('ok',true,'already_imported',true);END IF;
  RAISE EXCEPTION 'Lote de importação já utilizado com outros dados';
 END IF;
 IF encode(sha256(convert_to(public.pontal_history_input_state()::text,'UTF8')),'hex') IS DISTINCT FROM p_payload->>'expected_state_hash' THEN RAISE EXCEPTION 'Os saldos ou pagamentos mudaram. Atualize a prévia antes de importar';END IF;
 IF jsonb_typeof(p_payload->'invoices') IS DISTINCT FROM 'array' OR jsonb_typeof(p_payload->'owners') IS DISTINCT FROM 'array'
 OR jsonb_typeof(p_payload->'payment_links') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Dados de importação incompletos';END IF;
 IF (SELECT count(DISTINCT x->>'owner_id') FROM jsonb_array_elements(p_payload->'owners') x)<>jsonb_array_length(p_payload->'owners') THEN RAISE EXCEPTION 'Cadastro duplicado na importação';END IF;
 SELECT jsonb_agg(to_jsonb(o) ORDER BY o.id) INTO before_owners FROM public.owners o WHERE o.id::text IN(SELECT x->>'owner_id' FROM jsonb_array_elements(p_payload->'owners') x);
 FOR item IN SELECT * FROM jsonb_array_elements(p_payload->'invoices') LOOP
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'owners') o WHERE o->>'owner_id'=item->>'owner_id') THEN RAISE EXCEPTION 'Fatura sem ajuste correspondente do cadastro';END IF;
  target_period:=item->>'period_id';
  IF target_period!~'^\d{4}-(0[1-9]|1[0-2])$' OR (item->>'due_date')::date<>((target_period||'-01')::date+interval '1 month 19 days')::date
   OR EXISTS(SELECT 1 FROM public.invoices i WHERE i.owner_id=(item->>'owner_id')::uuid AND i.period_id=target_period) THEN RAISE EXCEPTION 'Competência já emitida ou vencimento histórico inconsistente';END IF;
  IF round((item->>'original_amount')::numeric,2)<>(item->>'original_amount')::numeric
   OR round((item->>'remaining_amount')::numeric,2)<>(item->>'remaining_amount')::numeric THEN RAISE EXCEPTION 'Use valores históricos em centavos';END IF;
  INSERT INTO public.historical_invoices(id,owner_id,period_id,due_date,original_amount,remaining_amount,paid_date,source_name,source_key,source_payload,items,batch_id)
  VALUES((item->>'id')::uuid,(item->>'owner_id')::uuid,target_period,(item->>'due_date')::date,(item->>'original_amount')::numeric,(item->>'remaining_amount')::numeric,nullif(item->>'paid_date','')::date,
    item->>'source_name',item->>'source_key',item->'source_payload',coalesce(item->'items','[]'),batch);
 END LOOP;
 FOR item IN SELECT * FROM jsonb_array_elements(p_payload->'payment_links') LOOP
  IF jsonb_typeof(item->'allocations') IS DISTINCT FROM 'array' OR jsonb_array_length(item->'allocations')=0
   OR ARRAY(SELECT x->>'debt_id' FROM jsonb_array_elements(item->'allocations') x) IS DISTINCT FROM ARRAY(SELECT jsonb_array_elements_text(item->'debt_targets'))
   OR (SELECT sum((x->>'amount')::numeric) FROM jsonb_array_elements(item->'allocations') x) IS DISTINCT FROM (item->>'amount')::numeric
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(item->'allocations') x WHERE (x->>'amount')::numeric<=0 OR NOT EXISTS(SELECT 1 FROM public.historical_invoices h WHERE 'history:'||h.id::text=x->>'debt_id' AND h.owner_id=(item->>'owner_id')::uuid AND h.original_amount-h.remaining_amount>=(x->>'amount')::numeric)) THEN RAISE EXCEPTION 'Pagamento não está integralmente reconhecido nas faturas históricas indicadas';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.payments p WHERE p.id=(item->>'payment_id')::uuid AND p.owner_id=(item->>'owner_id')::uuid AND p.amount=(item->>'amount')::numeric AND p.paid_at=(item->>'paid_at')::date) THEN RAISE EXCEPTION 'Pagamento existente não corresponde à origem';END IF;
  IF NOT public.pontal_check_debt_targets((item->>'owner_id')::uuid,ARRAY(SELECT jsonb_array_elements_text(item->'debt_targets'))) THEN RAISE EXCEPTION 'Vínculo de pagamento histórico inválido';END IF;
  INSERT INTO public.historical_payment_links(payment_id,owner_id,debt_targets,source_key,allocations,batch_id)
  VALUES((item->>'payment_id')::uuid,(item->>'owner_id')::uuid,ARRAY(SELECT jsonb_array_elements_text(item->'debt_targets')),item->>'source_key',item->'allocations',batch);
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.historical_payment_links l CROSS JOIN LATERAL jsonb_array_elements(l.allocations) x JOIN public.historical_invoices h ON 'history:'||h.id::text=x->>'debt_id' GROUP BY h.id,h.original_amount,h.remaining_amount HAVING sum((x->>'amount')::numeric)>h.original_amount-h.remaining_amount) THEN RAISE EXCEPTION 'Recebimentos históricos duplicados para a mesma quitação';END IF;
 PERFORM set_config('pontal.history_import',txid_current()::text,true);
 FOR item IN SELECT * FROM jsonb_array_elements(p_payload->'owners') LOOP
  IF (item->>'residual') IS NULL OR round((item->>'residual')::numeric,2)<>(item->>'residual')::numeric THEN RAISE EXCEPTION 'Confira o saldo residual em centavos';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.owners WHERE id=(item->>'owner_id')::uuid) THEN RAISE EXCEPTION 'Cadastro não encontrado';END IF;
  UPDATE public.owners SET opening_balance=(item->>'residual')::numeric,opening_breakdown='[]',opening_breakdown_note='Saldo residual anterior não individualizado; histórico transcrito sem recalcular cobranças',
   opening_balance_source='Histórico consolidado — lote '||batch,opening_balance_reviewed=true,historical_notes=coalesce(item->'notes','[]') WHERE id=(item->>'owner_id')::uuid;
 END LOOP;
 PERFORM set_config('pontal.history_import','',true);
 summary:=jsonb_build_object('invoices',jsonb_array_length(p_payload->'invoices'),'linked_payments',jsonb_array_length(p_payload->'payment_links'),'before_owners',before_owners,'source_policy',p_payload->'policy');
 INSERT INTO public.pontal_history_batches(id,source_hash,payload_hash,summary) VALUES(batch,p_payload->>'source_hash',fingerprint,summary);
 RETURN jsonb_build_object('ok',true,'invoices',jsonb_array_length(p_payload->'invoices'),'linked_payments',jsonb_array_length(p_payload->'payment_links'));
END $$;
REVOKE ALL ON FUNCTION public.pontal_import_historical(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_import_historical(jsonb) TO authenticated;

DO $$DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_guard_financial_history()'::regprocedure) INTO definition;
 IF definition NOT LIKE '%pontal.history_import%' THEN
  definition:=replace(definition,'IF NEW.opening_balance IS DISTINCT FROM OLD.opening_balance AND EXISTS(SELECT 1 FROM public.invoices WHERE owner_id=OLD.id) THEN',
   'IF NEW.opening_balance IS DISTINCT FROM OLD.opening_balance AND EXISTS(SELECT 1 FROM public.invoices WHERE owner_id=OLD.id) AND NOT (coalesce(current_setting(''pontal.history_import'',true),'''')=txid_current()::text AND current_user=(SELECT pg_catalog.pg_get_userbyid(p.proowner) FROM pg_catalog.pg_proc p WHERE p.oid=''public.pontal_import_historical(jsonb)''::pg_catalog.regprocedure)) THEN');
  EXECUTE definition;
 END IF;
END $$;
DO $$DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['historical_invoices','historical_payment_links'] LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS preserve_imported_history ON public.%I',t);
  EXECUTE format('CREATE TRIGGER preserve_imported_history BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.pontal_preserve_payment_history()',t);
 END LOOP;
END $$;
NOTIFY pgrst,'reload schema';



-- Carteira digital: dados pessoais da própria conta e parentesco informado pelo titular.

ALTER TABLE public.owner_members ADD COLUMN IF NOT EXISTS kinship text NOT NULL DEFAULT '' CHECK(length(kinship)<=50);
ALTER TABLE public.access_invites ADD COLUMN IF NOT EXISTS kinship text NOT NULL DEFAULT '' CHECK(length(kinship)<=50);
ALTER TABLE public.pontal_owner_contacts ADD COLUMN IF NOT EXISTS kinship text NOT NULL DEFAULT '' CHECK(length(kinship)<=50);

CREATE OR REPLACE FUNCTION public.pontal_issue_member_invite(p_owner uuid,p_token_hash text,p_recipient_label text,p_phone text,p_relationship text,p_kinship text DEFAULT '') RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result uuid;k text:=initcap(trim(coalesce(p_kinship,'')));v_phone text:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');
BEGIN
 IF length(k)>50 OR (k<>'' AND k!~'^[[:alpha:]][[:alpha:] /-]*$') THEN RAISE EXCEPTION 'Informe um parentesco válido, como sobrinha, filho ou esposa';END IF;
 IF p_relationship='co_owner' THEN k:='';END IF;
 result:=public.pontal_issue_link_invite(p_owner,p_token_hash,p_recipient_label,p_phone,p_relationship);
 IF length(v_phone) IN(12,13) AND left(v_phone,2)='55' THEN v_phone:=substring(v_phone from 3);END IF;
 UPDATE public.access_invites SET kinship=k WHERE id=result;
 UPDATE public.pontal_owner_contacts SET kinship=k WHERE owner_id=p_owner AND pontal_owner_contacts.phone=v_phone;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pontal_issue_member_invite(uuid,text,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_issue_member_invite(uuid,text,text,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_set_member_kinship(p_owner uuid,p_user uuid,p_kinship text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE k text:=initcap(trim(coalesce(p_kinship,'')));person public.owner_members;
BEGIN
 IF NOT public.pontal_manage_ownership(p_owner) THEN RAISE EXCEPTION 'Somente titular ou administração pode indicar parentesco' USING ERRCODE='42501';END IF;
 IF length(k)>50 OR (k<>'' AND k!~'^[[:alpha:]][[:alpha:] /-]*$') THEN RAISE EXCEPTION 'Informe um parentesco válido';END IF;
 SELECT * INTO person FROM public.owner_members WHERE owner_id=p_owner AND user_id=p_user;
 IF NOT FOUND OR person.relationship='co_owner' OR EXISTS(SELECT 1 FROM public.owners WHERE id=p_owner AND login_user_id=p_user) THEN RAISE EXCEPTION 'O titular é identificado pelo vínculo de propriedade';END IF;
 UPDATE public.owner_members SET kinship=k WHERE owner_id=p_owner AND user_id=p_user;
 UPDATE public.pontal_owner_contacts SET kinship=k WHERE owner_id=p_owner AND linked_user_id=p_user;
 RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.pontal_set_member_kinship(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_set_member_kinship(uuid,uuid,text) TO authenticated;

DO $$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('public.pontal_redeem_invite(text)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%kinship=i.kinship%' THEN
  definition:=replace(definition,'SET relationship=i.relationship','SET relationship=i.relationship,kinship=i.kinship');EXECUTE definition;
 END IF;
 SELECT pg_get_functiondef('public.pontal_my_ownerships()'::regprocedure) INTO definition;
 IF definition NOT LIKE '%''kinship''%' THEN
  definition:=replace(definition,'''relationship'',c.relationship,','''relationship'',c.relationship,''kinship'',c.kinship,');
  definition:=replace(definition,'''phone'',p.phone,','''phone'',p.phone,''kinship'',coalesce((SELECT m.kinship FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=u.id),''''),');EXECUTE definition;
 END IF;
 SELECT pg_get_functiondef('public.pontal_member_card_identity(uuid)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%''birth_date'',profile.birth_date%' THEN
  definition:=replace(definition,'''photo_path'',profile.photo_path,','''photo_path'',profile.photo_path,''birth_date'',profile.birth_date,''address'',profile.address,''phone'',profile.phone,');
 END IF;
 IF definition NOT LIKE '%''kinship''%' THEN
  definition:=replace(definition,'''lots'',lots,','''kinship'',coalesce((SELECT CASE WHEN count(DISTINCT m.kinship)=1 THEN min(m.kinship) ELSE ''Familiar'' END FROM public.owner_members m JOIN public.owners o ON o.id=m.owner_id WHERE o.active AND m.user_id=p_user AND m.relationship=''authorized'' AND m.kinship<>'''' HAVING count(*)>0),''''),''lots'',lots,');
 END IF;
 IF definition NOT LIKE '%''birth_date'',profile.birth_date%' OR definition NOT LIKE '%''kinship''%' THEN RAISE EXCEPTION 'Confira as migrações anteriores da carteirinha';END IF;
 EXECUTE definition;
END $$;
NOTIFY pgrst,'reload schema';





-- As rubricas aprovadas pelo síndico são verificadas na mesma transação da emissão.
CREATE OR REPLACE FUNCTION public.pontal_validate_invoice_rounding(p_owner uuid,p_period text,p_items jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE prior_items jsonb; credit numeric; base numeric; discount numeric; addition numeric; carry numeric; net numeric;
BEGIN
 SELECT i.items INTO prior_items FROM public.invoices i
 WHERE i.owner_id=p_owner AND i.period_id<p_period ORDER BY i.period_id DESC LIMIT 1;
 SELECT coalesce(sum((x->>'amount')::numeric),0) INTO credit
 FROM jsonb_array_elements(coalesce(prior_items,'[]'::jsonb)) x WHERE x->>'code' IN ('rounding','rounding_carry');
 SELECT
  coalesce(sum((x->>'amount')::numeric) FILTER (WHERE coalesce(x->>'code','') NOT IN ('rounding_discount','rounding','rounding_carry')),0),
  coalesce(sum((x->>'amount')::numeric) FILTER (WHERE x->>'code'='rounding_discount'),0),
  coalesce(sum((x->>'amount')::numeric) FILTER (WHERE x->>'code'='rounding'),0),
  coalesce(sum((x->>'amount')::numeric) FILTER (WHERE x->>'code'='rounding_carry'),0)
 INTO base,discount,addition,carry FROM jsonb_array_elements(p_items) x;
 net:=greatest(base-credit,0);
 IF base<0 OR base<>round(base,2) OR discount<>-credit OR addition<>ceil(net)-net OR carry<>greatest(credit-base,0) THEN
  RAISE EXCEPTION 'Confira o desconto anterior e o arredondamento do mês antes de emitir a fatura';
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.pontal_validate_invoice_rounding(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;

DO $$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.pontal_close_month(text,jsonb,jsonb,jsonb)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%PERFORM public.pontal_validate_invoice_rounding%' THEN
  definition:=replace(definition,'  INSERT INTO public.invoices(id,period_id,owner_id,due_date,items,current_amount,previous_balance_at_issue,issued_at,snapshot)',
   E'  PERFORM public.pontal_validate_invoice_rounding((item->>\'owner_id\')::uuid,p_period,item->\'items\');\n  INSERT INTO public.invoices(id,period_id,owner_id,due_date,items,current_amount,previous_balance_at_issue,issued_at,snapshot)');
  IF definition NOT LIKE '%PERFORM public.pontal_validate_invoice_rounding%' THEN RAISE EXCEPTION 'A versão do fechamento não corresponde à migração';END IF;
  EXECUTE definition;
 END IF;
END $$;

-- A regra nova exige nova conferência de rascunhos que já haviam sido enviados ao Conselho.
DO $$
DECLARE definition text; name text;
BEGIN
 FOREACH name IN ARRAY ARRAY['pontal_source_snapshot','pontal_financial_source'] LOOP
  SELECT pg_get_functiondef(('public.'||name||'()')::regprocedure) INTO definition;
  IF definition NOT LIKE '%roundMonthlyInvoices%' THEN
   definition:=replace(definition,'RETURN result;', 'RETURN result||jsonb_build_object(''roundMonthlyInvoices'',true);');
   IF definition NOT LIKE '%roundMonthlyInvoices%' THEN RAISE EXCEPTION 'Fonte financeira incompatível com o arredondamento'; END IF;
   EXECUTE definition;
  END IF;
 END LOOP;
 SELECT pg_get_functiondef('public.pontal_council_audit_source(jsonb,text)'::regprocedure) INTO definition;
 IF definition NOT LIKE '%roundMonthlyInvoices%' THEN
  definition:=replace(definition,'''id'',''owner_id'',''period_id'',''due_date'',''current_amount'']',
   '''id'',''owner_id'',''period_id'',''due_date'',''current_amount'',''items'']');
  definition:=replace(definition,'SELECT jsonb_object_agg(k.name',
   'SELECT jsonb_build_object(''roundMonthlyInvoices'',true)||jsonb_object_agg(k.name');
  IF definition NOT LIKE '%roundMonthlyInvoices%' OR definition NOT LIKE '%''current_amount'',''items''%' THEN
   RAISE EXCEPTION 'Fonte do Conselho incompatível com o arredondamento';
  END IF;
  EXECUTE definition;
 END IF;
END $$;

ALTER TABLE public.improvement_notes ADD COLUMN IF NOT EXISTS resolved_at timestamptz;
ALTER TABLE public.improvement_notes ADD COLUMN IF NOT EXISTS note_number bigint GENERATED ALWAYS AS IDENTITY;
CREATE UNIQUE INDEX IF NOT EXISTS improvement_note_number ON public.improvement_notes(note_number);
CREATE OR REPLACE FUNCTION public.pontal_note_updated() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 NEW.updated_at:=now();
 IF TG_OP='UPDATE' THEN NEW.created_at:=OLD.created_at; END IF;
 IF NEW.status IN ('done','not_possible') THEN
  IF TG_OP='UPDATE' AND NEW.status<>OLD.status AND NEW.resolved_at IS NOT DISTINCT FROM OLD.resolved_at THEN NEW.resolved_at:=NULL; END IF;
  NEW.resolved_at:=coalesce(NEW.resolved_at,now());
 ELSE
  NEW.resolved_at:=NULL;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS improvement_timestamp ON public.improvement_notes;
CREATE TRIGGER improvement_timestamp BEFORE INSERT OR UPDATE ON public.improvement_notes
FOR EACH ROW EXECUTE FUNCTION public.pontal_note_updated();

CREATE TABLE IF NOT EXISTS public.pontal_profile_edit_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 reason text NOT NULL CHECK(length(reason) BETWEEN 3 AND 500),
 requested_at timestamptz NOT NULL DEFAULT now(),
 approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 approved_at timestamptz,
 used_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS pontal_open_profile_edit
 ON public.pontal_profile_edit_requests(owner_id,user_id) WHERE used_at IS NULL;

CREATE TABLE IF NOT EXISTS public.pontal_registration_history (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 source text NOT NULL,
 subject_id uuid NOT NULL,
 changed_by uuid,
 changed_at timestamptz NOT NULL DEFAULT now(),
 before_data jsonb NOT NULL,
 after_data jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS pontal_registration_history_subject
 ON public.pontal_registration_history(source,subject_id,changed_at DESC);
ALTER TABLE public.pontal_profile_edit_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_registration_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_registration_history,public.pontal_profile_edit_requests FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_registration_subject(p_owner uuid,p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS (
  SELECT 1 FROM public.owners o WHERE o.id=p_owner AND o.active
  AND (o.login_user_id=p_user OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=p_user))
 )
$$;
REVOKE ALL ON FUNCTION public.pontal_registration_subject(uuid,uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_profile_edit_info(p_owner uuid,p_user uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE person uuid:=coalesce(p_user,auth.uid()); request public.pontal_profile_edit_requests; history jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta' USING ERRCODE='42501';END IF;
 IF p_owner IS NULL THEN
  IF public.is_admin() THEN
   SELECT coalesce(jsonb_agg(jsonb_build_object('owner_id',r.owner_id,'user_id',r.user_id,
    'owner_name',o.name,'name',coalesce(p.full_name,o.name),'reason',r.reason,'requested_at',r.requested_at) ORDER BY r.requested_at),'[]') INTO history
   FROM public.pontal_profile_edit_requests r JOIN public.owners o ON o.id=r.owner_id
   LEFT JOIN public.pontal_personal_profiles p ON p.user_id=r.user_id
   WHERE r.used_at IS NULL AND r.approved_at IS NULL AND public.pontal_registration_subject(r.owner_id,r.user_id);
  END IF;
  RETURN jsonb_build_object('version','0.3.16','requests',coalesce(history,'[]'));
 END IF;
 IF (person IS DISTINCT FROM auth.uid() AND NOT public.is_admin()) OR NOT public.pontal_registration_subject(p_owner,person) THEN
  RAISE EXCEPTION 'Cadastro não autorizado' USING ERRCODE='42501';
 END IF;
 SELECT * INTO request FROM public.pontal_profile_edit_requests r
 WHERE r.owner_id=p_owner AND r.user_id=person AND r.used_at IS NULL;
 IF p_user IS NOT NULL AND public.is_admin() THEN
  SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY h.changed_at DESC,h.id DESC),'[]') INTO history
  FROM public.pontal_registration_history h
  WHERE (h.source='owners' AND h.subject_id=p_owner) OR (h.source='pontal_personal_profiles' AND h.subject_id=person);
 END IF;
 RETURN jsonb_build_object('status',CASE WHEN request.approved_at IS NOT NULL THEN 'approved' WHEN request.id IS NOT NULL THEN 'requested' ELSE 'locked' END,
  'reason',request.reason,'requested_at',request.requested_at,'approved_at',request.approved_at,'history',coalesce(history,'[]'));
END $$;

CREATE OR REPLACE FUNCTION public.pontal_request_profile_edit(p_owner uuid,p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.pontal_registration_subject(p_owner,auth.uid()) THEN RAISE EXCEPTION 'Cadastro não autorizado' USING ERRCODE='42501'; END IF;
 IF length(trim(coalesce(p_reason,''))) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Informe o que precisa ser alterado'; END IF;
 INSERT INTO public.pontal_profile_edit_requests(owner_id,user_id,reason)
 VALUES(p_owner,auth.uid(),trim(p_reason)) ON CONFLICT(owner_id,user_id) WHERE used_at IS NULL DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_authorize_profile_edit(p_owner uuid,p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() OR NOT public.pontal_registration_subject(p_owner,p_user) THEN
  RAISE EXCEPTION 'A autorização exige uma conta administrativa e um cadastro vinculado' USING ERRCODE='42501';
 END IF;
 PERFORM pg_advisory_xact_lock(175471,34);
 INSERT INTO public.pontal_profile_edit_requests(owner_id,user_id,reason,approved_by,approved_at)
 VALUES(p_owner,p_user,'Correção autorizada pela administração',auth.uid(),now())
 ON CONFLICT(owner_id,user_id) WHERE used_at IS NULL DO UPDATE
 SET approved_by=excluded.approved_by,approved_at=excluded.approved_at;
END $$;

REVOKE ALL ON FUNCTION public.pontal_profile_edit_info(uuid,uuid),public.pontal_request_profile_edit(uuid,text),
 public.pontal_authorize_profile_edit(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_profile_edit_info(uuid,uuid),public.pontal_request_profile_edit(uuid,text),
 public.pontal_authorize_profile_edit(uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_audit_registration() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous jsonb:=to_jsonb(OLD); current_values jsonb:=to_jsonb(NEW); old_fields jsonb; new_fields jsonb; fields text[]; subject uuid;
BEGIN
 IF TG_TABLE_NAME='owners' THEN
  fields:=ARRAY['name','whatsapp','login_user_id','billing_contact_user_id','voting_contact_user_id','has_coowners'];
  subject:=NEW.id;
 ELSE
  fields:=ARRAY['full_name','cpf','phone','birth_date','address'];
  subject:=NEW.user_id;
 END IF;
 SELECT jsonb_object_agg(key,previous->key),jsonb_object_agg(key,current_values->key)
 INTO old_fields,new_fields FROM unnest(fields) key WHERE previous->key IS DISTINCT FROM current_values->key;
 IF old_fields IS NOT NULL THEN
  INSERT INTO public.pontal_registration_history(source,subject_id,changed_by,before_data,after_data)
  VALUES(TG_TABLE_NAME,subject,auth.uid(),old_fields,new_fields);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.pontal_audit_registration() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS pontal_audit_registration ON public.owners;
CREATE TRIGGER pontal_audit_registration AFTER UPDATE ON public.owners FOR EACH ROW EXECUTE FUNCTION public.pontal_audit_registration();
DROP TRIGGER IF EXISTS pontal_audit_registration ON public.pontal_personal_profiles;
CREATE TRIGGER pontal_audit_registration AFTER UPDATE ON public.pontal_personal_profiles FOR EACH ROW EXECUTE FUNCTION public.pontal_audit_registration();

-- Primeiro preenchimento permanece disponível. Depois, uma autorização vale para um único salvamento.
CREATE OR REPLACE FUNCTION public.pontal_profile_is_complete(p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.pontal_personal_profiles p WHERE p.user_id=p_user
  AND p.photo_path IS NOT NULL AND p.birth_date IS NOT NULL AND p.address->>'cep'~'^\d{8}$'
  AND coalesce(p.address->>'street','')<>'' AND coalesce(p.address->>'number','')<>''
  AND coalesce(p.address->>'district','')<>'' AND coalesce(p.address->>'city','')<>'' AND coalesce(p.address->>'uf','')<>'')
$$;
REVOKE ALL ON FUNCTION public.pontal_profile_is_complete(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_consume_profile_approval(p_owner uuid,p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(175471,34);
 IF NOT public.is_admin() AND public.pontal_profile_is_complete(p_user) THEN
  UPDATE public.pontal_profile_edit_requests SET used_at=now()
  WHERE owner_id=p_owner AND user_id=p_user AND approved_at IS NOT NULL AND used_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Solicite ao síndico ou ao técnico autorização para editar o cadastro' USING ERRCODE='42501'; END IF;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.pontal_consume_profile_approval(uuid,uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_apply_owner_roles(p_owner uuid,p_billing uuid,p_voting uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE person uuid;
BEGIN
 IF NOT public.pontal_manage_ownership(p_owner) THEN RAISE EXCEPTION 'Somente proprietário ou administração pode definir representantes' USING ERRCODE='42501';END IF;
 PERFORM pg_advisory_xact_lock(175471,34);
 FOREACH person IN ARRAY ARRAY[p_billing,p_voting] LOOP
  IF person IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users u JOIN public.owners o ON o.id=p_owner
   WHERE u.id=person AND u.email_confirmed_at IS NOT NULL AND (o.login_user_id=person OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=person))) THEN RAISE EXCEPTION 'Escolha contas confirmadas deste cadastro';END IF;
 END LOOP;
 UPDATE public.owners SET billing_contact_user_id=p_billing,voting_contact_user_id=p_voting WHERE id=p_owner;
 RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.pontal_apply_owner_roles(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_set_owner_roles(p_owner uuid,p_billing uuid,p_voting uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Solicite ao síndico ou ao técnico autorização para alterar os representantes' USING ERRCODE='42501'; END IF;
 RETURN public.pontal_apply_owner_roles(p_owner,p_billing,p_voting);
END $$;
REVOKE ALL ON FUNCTION public.pontal_set_owner_roles(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_set_owner_roles(uuid,uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_save_profile_full(p_owner uuid,p_name text,p_cpf text,p_phone text,p_photo text,p_birth_date date,p_address jsonb,p_ownership jsonb DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;a jsonb;primary_account boolean;contact jsonb;phone text;has_co boolean;
BEGIN
 IF NOT public.pontal_registration_subject(p_owner,auth.uid()) THEN
  RAISE EXCEPTION 'Sua conta precisa estar vinculada ao cadastro do condomínio' USING ERRCODE='42501';
 END IF;
 PERFORM public.pontal_consume_profile_approval(p_owner,auth.uid());
 IF p_birth_date IS NULL OR p_birth_date<'1900-01-01' OR p_birth_date>(now() AT TIME ZONE 'America/Sao_Paulo')::date THEN RAISE EXCEPTION 'Informe a data de nascimento';END IF;
 a:=jsonb_build_object('cep',regexp_replace(coalesce(p_address->>'cep',''),'[^0-9]','','g'),
 'street',trim(coalesce(p_address->>'street','')),'number',trim(coalesce(p_address->>'number','')),
 'complement',trim(coalesce(p_address->>'complement','')),'district',trim(coalesce(p_address->>'district','')),
 'city',trim(coalesce(p_address->>'city','')),'uf',upper(trim(coalesce(p_address->>'uf',''))));
 IF a->>'cep'!~'^\d{8}$' OR a->>'uf' NOT IN('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')
 OR EXISTS(SELECT 1 FROM unnest(ARRAY['street','number','district','city']) k WHERE coalesce(length(a->>k),0)=0 OR length(a->>k)>200)
 OR length(a->>'complement')>120 THEN RAISE EXCEPTION 'Complete o endereço residencial, número, bairro, cidade, UF e CEP';END IF;
 SELECT login_user_id=auth.uid() INTO primary_account FROM public.owners WHERE id=p_owner;
 IF primary_account THEN
  IF jsonb_typeof(p_ownership->'has_coowners') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Informe se há coproprietários';END IF;
  has_co:=(p_ownership->>'has_coowners')::boolean;
  IF NOT has_co AND (EXISTS(SELECT 1 FROM public.owner_members WHERE owner_id=p_owner AND relationship='co_owner') OR EXISTS(SELECT 1 FROM public.pontal_owner_contacts WHERE owner_id=p_owner AND relationship='co_owner')) THEN RAISE EXCEPTION 'Há coproprietário vinculado. Confira com a administração antes de alterar essa informação';END IF;
  IF has_co AND NOT EXISTS(SELECT 1 FROM public.pontal_owner_contacts WHERE owner_id=p_owner AND relationship='co_owner') AND NOT EXISTS(SELECT 1 FROM public.owner_members WHERE owner_id=p_owner AND relationship='co_owner') AND jsonb_array_length(coalesce(p_ownership->'coowners','[]'))=0 THEN RAISE EXCEPTION 'Informe nome e celular de pelo menos um coproprietário';END IF;
  FOR contact IN SELECT * FROM jsonb_array_elements(coalesce(p_ownership->'coowners','[]')) LOOP
   phone:=regexp_replace(coalesce(contact->>'phone',''),'[^0-9]','','g');IF length(phone) IN(12,13) AND left(phone,2)='55' THEN phone:=substring(phone from 3);END IF;
   IF length(trim(coalesce(contact->>'name',''))) NOT BETWEEN 3 AND 160 OR phone!~'^\d{10,11}$' THEN RAISE EXCEPTION 'Confira nome e celular do coproprietário';END IF;
   INSERT INTO public.pontal_owner_contacts(owner_id,full_name,phone,relationship) VALUES(p_owner,trim(contact->>'name'),phone,'co_owner')
    ON CONFLICT ON CONSTRAINT pontal_owner_contacts_owner_id_phone_key DO UPDATE SET full_name=excluded.full_name,relationship='co_owner';
  END LOOP;
 END IF;
 result:=public.pontal_save_profile_v0313(p_owner,p_name,p_cpf,p_phone,p_photo);
 UPDATE public.pontal_personal_profiles SET birth_date=p_birth_date,address=a WHERE user_id=auth.uid();
 IF primary_account THEN
  UPDATE public.owners SET has_coowners=has_co WHERE id=p_owner;
  PERFORM public.pontal_apply_owner_roles(p_owner,nullif(p_ownership->>'billing_user_id','')::uuid,nullif(p_ownership->>'voting_user_id','')::uuid);
 END IF;
 RETURN result||jsonb_build_object('birth_date',p_birth_date,'address',a);
END $$;
REVOKE ALL ON FUNCTION public.pontal_save_profile_full(uuid,text,text,text,text,date,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_save_profile_full(uuid,text,text,text,text,date,jsonb,jsonb) TO authenticated;

-- O limite é compartilhado pelas contas que podem representar o mesmo cadastro.
CREATE OR REPLACE FUNCTION public.pontal_household_invite_count(p_owner uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (
  (SELECT count(*) FROM public.owner_members m JOIN public.owners o ON o.id=m.owner_id
   WHERE m.owner_id=p_owner AND m.user_id IS DISTINCT FROM o.login_user_id)
  +
  (SELECT count(*) FROM public.access_invites i WHERE i.owner_id=p_owner AND i.recipient_phone IS NOT NULL
   AND NOT i.revoked AND i.redeemed_at IS NULL AND i.expires_at>now())
 )::integer
$$;
REVOKE ALL ON FUNCTION public.pontal_household_invite_count(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_household_invite_slots(p_owner uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.pontal_manage_ownership(p_owner) THEN
  RAISE EXCEPTION 'Somente propriedade ou administração pode consultar as vagas de convite' USING ERRCODE='42501';
 END IF;
 RETURN jsonb_build_object('limit',4,'available',greatest(0,4-public.pontal_household_invite_count(p_owner)));
END $$;
REVOKE ALL ON FUNCTION public.pontal_household_invite_slots(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_household_invite_slots(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_issue_link_invite(p_owner uuid,p_token_hash text,p_recipient_label text,p_phone text,p_relationship text DEFAULT 'authorized') RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE phone text:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');result uuid;
BEGIN
 IF NOT public.pontal_manage_ownership(p_owner) THEN RAISE EXCEPTION 'Somente proprietário ou administração pode gerar convites' USING ERRCODE='42501';END IF;
 -- A mesma trava protege convites emitidos simultaneamente para o cadastro.
 PERFORM pg_advisory_xact_lock(175471,hashtext(p_owner::text));
 IF NOT public.is_admin() AND public.pontal_household_invite_count(p_owner)>=4 THEN
  RAISE EXCEPTION 'Limite de quatro convites atingido. Confira as contas vinculadas e os convites em validade.';
 END IF;
 IF length(phone) IN(12,13) AND left(phone,2)='55' THEN phone:=substring(phone from 3);END IF;
 IF phone!~'^\d{10,11}$' OR length(trim(p_recipient_label)) NOT BETWEEN 3 AND 100 OR p_token_hash!~'^[a-f0-9]{64}$' OR p_relationship NOT IN('co_owner','authorized') THEN RAISE EXCEPTION 'Confira nome, celular e vínculo';END IF;
 INSERT INTO public.pontal_owner_contacts(owner_id,full_name,phone,relationship) VALUES(p_owner,trim(p_recipient_label),phone,p_relationship)
 ON CONFLICT ON CONSTRAINT pontal_owner_contacts_owner_id_phone_key DO UPDATE SET full_name=excluded.full_name,relationship=excluded.relationship;
 INSERT INTO public.access_invites(owner_id,token_hash,expires_at,created_by,recipient_label,recipient_phone,relationship)
 VALUES(p_owner,p_token_hash,now()+interval '30 days',auth.uid(),trim(p_recipient_label),phone,p_relationship) RETURNING id INTO result;
 IF p_relationship='co_owner' THEN UPDATE public.owners SET has_coowners=true WHERE id=p_owner;END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pontal_issue_link_invite(uuid,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_issue_link_invite(uuid,text,text,text,text) TO authenticated;

NOTIFY pgrst,'reload schema';




CREATE SCHEMA IF NOT EXISTS pontal_ronda;
REVOKE ALL ON SCHEMA pontal_ronda FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS pontal_ronda.delegations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 label text NOT NULL, starts_at timestamptz NOT NULL DEFAULT now(), ends_at timestamptz,
 granted_by uuid NOT NULL, revoked_at timestamptz, revoked_by uuid,
 CHECK (ends_at IS NULL OR ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS ronda_delegated_user ON pontal_ronda.delegations(user_id) WHERE revoked_at IS NULL;
CREATE TABLE IF NOT EXISTS pontal_ronda.meters (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), lot_id uuid REFERENCES public.lots(id),
 owner_id uuid REFERENCES public.owners(id), kind text NOT NULL CHECK(kind IN
 ('water','energy','general','pump','caretaker_water','caretaker_energy','common')),
 label text NOT NULL, spoken_name text NOT NULL DEFAULT '', serial_number text NOT NULL DEFAULT '',
 code text, status text NOT NULL CHECK(status IN ('active','absent','retired')),
 CHECK ((kind IN ('water','energy')) = (lot_id IS NOT NULL)),
 CHECK ((status <> 'active') OR (code IS NOT NULL AND (lot_id IS NULL OR owner_id IS NOT NULL))),
 created_at timestamptz NOT NULL DEFAULT now(), created_by uuid NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ronda_unique_code ON pontal_ronda.meters(code) WHERE status='active';
CREATE UNIQUE INDEX IF NOT EXISTS ronda_unique_common ON pontal_ronda.meters(kind)
 WHERE status='active' AND kind IN ('general','pump','caretaker_water','caretaker_energy');
CREATE TABLE IF NOT EXISTS pontal_ronda.rounds (
 period_id text PRIMARY KEY REFERENCES public.periods(id), opened_at timestamptz NOT NULL DEFAULT now(),
 opened_by uuid NOT NULL, applied_at timestamptz, applied_by uuid, published_at timestamptz, published_by uuid
);
CREATE TABLE IF NOT EXISTS pontal_ronda.targets (
 period_id text REFERENCES pontal_ronda.rounds(period_id), meter_id uuid REFERENCES pontal_ronda.meters(id),
 lot_id uuid REFERENCES public.lots(id), lot_number text, owner_id uuid REFERENCES public.owners(id), kind text NOT NULL,
 label text NOT NULL, spoken_name text NOT NULL, code text NOT NULL, absence_reason text, skipped_at timestamptz, skipped_by uuid,
 PRIMARY KEY(period_id,meter_id), UNIQUE(period_id,code)
);
CREATE TABLE IF NOT EXISTS pontal_ronda.photos (
 id uuid PRIMARY KEY, period_id text NOT NULL, meter_id uuid NOT NULL,
 FOREIGN KEY(period_id,meter_id) REFERENCES pontal_ronda.targets(period_id,meter_id),
 path text UNIQUE NOT NULL, captured_by uuid NOT NULL, captured_at timestamptz NOT NULL,
 captured_offset integer NOT NULL CHECK(captured_offset BETWEEN -840 AND 840), reserved_at timestamptz NOT NULL DEFAULT now(),
 received_at timestamptz, previous_value numeric, approved_value numeric, reviewed_by uuid, reviewed_at timestamptz,
 retired_at timestamptz, retired_by uuid, review_note text, deleted_at timestamptz,
 CHECK (approved_value IS NULL OR (approved_value >= previous_value AND previous_value >= 0))
);
CREATE UNIQUE INDEX IF NOT EXISTS ronda_current_photo ON pontal_ronda.photos(period_id,meter_id) WHERE retired_at IS NULL;
ALTER TABLE pontal_ronda.delegations ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_ronda.meters ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_ronda.rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_ronda.targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_ronda.photos ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION pontal_ronda.manager() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND (
  public.is_admin() OR EXISTS(SELECT 1 FROM public.pontal_technical_admins a WHERE a.user_id=auth.uid()) OR EXISTS(
   SELECT 1 FROM public.pontal_management_terms t WHERE t.kind IN ('syndic','legacy') AND t.syndic_account_id=auth.uid()
    AND (now() AT TIME ZONE 'America/Sao_Paulo')::date >= t.starts_on AND (now() AT TIME ZONE 'America/Sao_Paulo')::date < t.ends_on));
$$;
CREATE OR REPLACE FUNCTION pontal_ronda.collector() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM pontal_ronda.delegations d WHERE d.user_id=auth.uid()
  AND d.revoked_at IS NULL AND d.starts_at<=now() AND (d.ends_at IS NULL OR now()<d.ends_at));
$$;
CREATE OR REPLACE FUNCTION pontal_ronda.can_see_lot(p_lot uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM public.lots l WHERE l.id=p_lot AND (
  public.can_view_owner(l.owner_id) OR EXISTS(SELECT 1 FROM public.lot_access a WHERE a.lot_id=l.id AND public.can_view_owner(a.owner_id))
  OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND public.can_view_owner(f.owner_id))));
$$;
CREATE OR REPLACE FUNCTION public.pontal_ronda_access() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('manager',pontal_ronda.manager(),'collector',pontal_ronda.collector(),
  'expires_at',CASE WHEN EXISTS(SELECT 1 FROM pontal_ronda.delegations d WHERE d.user_id=auth.uid()
    AND d.revoked_at IS NULL AND d.starts_at<=now() AND d.ends_at IS NULL) THEN NULL
    ELSE (SELECT max(d.ends_at) FROM pontal_ronda.delegations d WHERE d.user_id=auth.uid() AND d.revoked_at IS NULL AND d.starts_at<=now()) END);
$$;
CREATE OR REPLACE FUNCTION public.pontal_ronda_manage(p_operation text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_id uuid; v_lot uuid; v_owner uuid; v_email text; v_kind text; v_status text; v_code text; v_label text;
 v_period text:=p_data->>'period'; v_end timestamptz; v_prev numeric; v_curr numeric; v_note text;
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'A gestão da ronda é reservada ao síndico e ao técnico.'; END IF;
 IF p_operation IN ('delegate','revoke','meter','open') THEN PERFORM pg_advisory_xact_lock(175471,41); END IF;
 IF p_operation='delegate' THEN
  v_email:=lower(trim(p_data->>'email')); v_label:=trim(p_data->>'label'); v_end:=nullif(p_data->>'ends_at','')::timestamptz;
  IF coalesce(length(v_email),0) NOT BETWEEN 3 AND 320 OR coalesce(length(v_label),0) NOT BETWEEN 1 AND 100 OR (v_end IS NOT NULL AND v_end<=now()) THEN RAISE EXCEPTION 'Informe o nome e uma data de término futura.'; END IF;
  SELECT u.id INTO v_id FROM auth.users u WHERE lower(u.email)=v_email AND u.email_confirmed_at IS NOT NULL;
  IF v_id IS NULL THEN RAISE EXCEPTION 'Essa pessoa precisa entrar com uma conta própria e confirmar o e-mail.'; END IF;
  UPDATE pontal_ronda.delegations SET revoked_at=now(),revoked_by=auth.uid() WHERE user_id=v_id AND revoked_at IS NULL;
  INSERT INTO pontal_ronda.delegations(user_id,label,ends_at,granted_by) VALUES(v_id,v_label,v_end,auth.uid());
 ELSIF p_operation='revoke' THEN
  UPDATE pontal_ronda.delegations SET revoked_at=now(),revoked_by=auth.uid()
   WHERE id=(p_data->>'id')::uuid AND revoked_at IS NULL;
 ELSIF p_operation='meter' THEN
  v_id:=coalesce(nullif(p_data->>'id','')::uuid,gen_random_uuid()); v_lot:=nullif(p_data->>'lot_id','')::uuid;
  v_owner:=nullif(p_data->>'owner_id','')::uuid; v_kind:=p_data->>'kind'; v_status:=p_data->>'status';
  v_code:=nullif(trim(p_data->>'code'),''); v_label:=trim(p_data->>'label');
  IF v_kind IS NULL OR v_status IS NULL OR coalesce(length(v_label),0) NOT BETWEEN 1 AND 100 OR
     length(coalesce(v_code,''))>160 OR length(coalesce(p_data->>'spoken_name',''))>100 OR length(coalesce(p_data->>'serial_number',''))>100
  THEN RAISE EXCEPTION 'Confira o nome, o código e o tipo do medidor.'; END IF;
  IF v_lot IS NOT NULL AND v_status='active' AND NOT EXISTS(SELECT 1 FROM public.lots l JOIN public.owners o ON o.id=v_owner AND o.active
    WHERE l.id=v_lot AND (l.owner_id=v_owner OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=v_owner)))
  THEN RAISE EXCEPTION 'Escolha um responsável financeiro deste lote.'; END IF;
  IF EXISTS(SELECT 1 FROM pontal_ronda.meters m WHERE m.id=v_id AND (m.lot_id IS DISTINCT FROM v_lot OR m.kind<>v_kind
     OR (m.serial_number<>coalesce(trim(p_data->>'serial_number'),'') AND m.serial_number<>'' AND EXISTS(SELECT 1 FROM pontal_ronda.targets t WHERE t.meter_id=m.id))))
  THEN RAISE EXCEPTION 'Para trocar o medidor físico, aposente este cadastro e crie outro.'; END IF;
  INSERT INTO pontal_ronda.meters(id,lot_id,owner_id,kind,label,spoken_name,serial_number,code,status,created_by)
   VALUES(v_id,v_lot,CASE WHEN v_lot IS NOT NULL AND v_status='active' THEN v_owner END,v_kind,v_label,
    coalesce(trim(p_data->>'spoken_name'),''),coalesce(trim(p_data->>'serial_number'),''),v_code,v_status,auth.uid())
   ON CONFLICT(id) DO UPDATE SET owner_id=excluded.owner_id,label=excluded.label,spoken_name=excluded.spoken_name,
    serial_number=excluded.serial_number,code=excluded.code,status=excluded.status;
 ELSIF p_operation='open' THEN
  IF NOT EXISTS(SELECT 1 FROM public.periods p WHERE p.id=v_period AND p.status='draft' FOR UPDATE) THEN RAISE EXCEPTION 'Selecione uma competência em rascunho.'; END IF;
  IF EXISTS(SELECT 1 FROM pontal_ronda.rounds r WHERE r.period_id=v_period) THEN RETURN jsonb_build_object('ok',true); END IF;
  IF EXISTS(SELECT 1 FROM public.lots l CROSS JOIN (VALUES('water'),('energy')) k(kind)
    WHERE NOT EXISTS(SELECT 1 FROM pontal_ronda.meters m WHERE m.lot_id=l.id AND m.kind=k.kind AND m.status IN ('active','absent')))
  THEN RAISE EXCEPTION 'Cadastre água e energia de todos os lotes ou marque os lotes sem medidor.'; END IF;
  IF EXISTS(SELECT 1 FROM (VALUES('general'),('pump'),('caretaker_water'),('caretaker_energy')) k(kind)
    WHERE NOT EXISTS(SELECT 1 FROM pontal_ronda.meters m WHERE m.kind=k.kind AND m.status IN ('active','absent')))
    OR NOT EXISTS(SELECT 1 FROM pontal_ronda.meters m WHERE m.kind='general' AND m.status='active')
  THEN RAISE EXCEPTION 'Cadastre o relógio geral e defina os medidores da bomba e da casa do caseiro.'; END IF;
  INSERT INTO pontal_ronda.rounds(period_id,opened_by) VALUES(v_period,auth.uid());
  INSERT INTO pontal_ronda.targets(period_id,meter_id,lot_id,lot_number,owner_id,kind,label,spoken_name,code)
   SELECT v_period,m.id,m.lot_id,l.number,m.owner_id,m.kind,m.label,m.spoken_name,m.code
   FROM pontal_ronda.meters m LEFT JOIN public.lots l ON l.id=m.lot_id WHERE m.status='active';
 ELSIF p_operation IN ('review','redo','exempt','restore') THEN
  PERFORM 1 FROM pontal_ronda.rounds r WHERE r.period_id=v_period AND r.applied_at IS NULL AND r.published_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ronda indisponível para alteração.'; END IF;
  v_id:=(p_data->>'id')::uuid; v_note:=nullif(trim(p_data->>'note'),'');
  IF length(v_note)>500 THEN RAISE EXCEPTION 'A observação deve ter até 500 caracteres.'; END IF;
  IF p_operation='review' THEN
   v_prev:=(p_data->>'previous')::numeric; v_curr:=(p_data->>'current')::numeric;
   IF v_prev IS NULL OR v_curr IS NULL OR NOT(v_prev BETWEEN 0 AND 999999999999 AND v_curr BETWEEN v_prev AND 999999999999)
     OR scale(v_prev)>3 OR scale(v_curr)>3 THEN RAISE EXCEPTION 'Informe leituras válidas. A atual deve ser igual ou maior que a anterior.'; END IF;
   UPDATE pontal_ronda.photos SET previous_value=v_prev,approved_value=v_curr,reviewed_at=now(),reviewed_by=auth.uid(),review_note=v_note
    WHERE id=v_id AND period_id=v_period AND retired_at IS NULL AND received_at IS NOT NULL;
  ELSIF p_operation='redo' THEN
   IF v_note IS NULL THEN RAISE EXCEPTION 'Informe o motivo de pedir uma nova foto.'; END IF;
   UPDATE pontal_ronda.photos SET retired_at=now(),retired_by=auth.uid(),review_note=v_note WHERE id=v_id AND period_id=v_period AND retired_at IS NULL;
  ELSE
   IF p_operation='exempt' AND v_note IS NULL THEN RAISE EXCEPTION 'Informe por que este medidor ficará fora da ronda.'; END IF;
   UPDATE pontal_ronda.targets SET absence_reason=CASE WHEN p_operation='exempt' THEN v_note END,
    skipped_at=now(),skipped_by=auth.uid()
    WHERE period_id=v_period AND meter_id=v_id AND NOT EXISTS(SELECT 1 FROM pontal_ronda.photos f
     WHERE f.period_id=v_period AND f.meter_id=v_id AND f.retired_at IS NULL);
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Registro indisponível. Atualize a ronda.'; END IF;
 ELSE RAISE EXCEPTION 'Operação da ronda inválida.';
 END IF;
 RETURN jsonb_build_object('ok',true);
END $$;

CREATE OR REPLACE FUNCTION public.pontal_ronda_feed(p_period text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_manager boolean:=pontal_ronda.manager(); v_collector boolean:=pontal_ronda.collector();
 v_period text:=p_period;
BEGIN
 IF NOT(v_manager OR v_collector) THEN RAISE EXCEPTION 'Acesso à ronda indisponível.'; END IF;
 IF v_period IS NULL THEN SELECT r.period_id INTO v_period FROM pontal_ronda.rounds r
  WHERE v_manager OR r.applied_at IS NULL ORDER BY r.period_id DESC LIMIT 1; END IF;
 RETURN jsonb_build_object(
  'period',v_period,'round',(SELECT to_jsonb(r) FROM pontal_ronda.rounds r WHERE r.period_id=v_period AND (v_manager OR r.applied_at IS NULL)),
  'targets',coalesce((SELECT jsonb_agg(
    CASE WHEN v_manager THEN to_jsonb(t) ELSE jsonb_build_object('meter_id',t.meter_id,'lot_number',t.lot_number,
     'kind',t.kind,'label',t.label,'spoken_name',t.spoken_name,'code',t.code,'absence_reason',t.absence_reason) END
    ||jsonb_build_object('photo',CASE WHEN f.id IS NULL THEN NULL WHEN v_manager THEN to_jsonb(f)||jsonb_build_object('reviewer',
       (SELECT coalesce(nullif(u.raw_user_meta_data->>'full_name',''),u.email,u.id::text) FROM auth.users u WHERE u.id=f.reviewed_by))
       ELSE jsonb_build_object('received_at',f.received_at) END,
      'previous',CASE WHEN v_manager THEN (SELECT old.approved_value FROM pontal_ronda.photos old
       WHERE old.meter_id=t.meter_id AND old.period_id<v_period AND old.approved_value IS NOT NULL AND old.retired_at IS NULL ORDER BY old.period_id DESC LIMIT 1) END)
   ORDER BY t.lot_number,t.label)
   FROM pontal_ronda.targets t JOIN pontal_ronda.rounds r USING(period_id)
   LEFT JOIN pontal_ronda.photos f ON f.period_id=t.period_id AND f.meter_id=t.meter_id AND f.retired_at IS NULL
   WHERE t.period_id=v_period AND (v_manager OR r.applied_at IS NULL)),'[]'::jsonb),
  'meters',CASE WHEN v_manager THEN coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.label) FROM pontal_ronda.meters m),'[]'::jsonb) END,
  'lots',CASE WHEN v_manager THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',l.id,'number',l.number,'owners',
    (SELECT jsonb_agg(jsonb_build_object('id',o.id,'name',o.name) ORDER BY o.name) FROM public.owners o
     WHERE o.active AND (o.id=l.owner_id OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=o.id))))
    ORDER BY l.number) FROM public.lots l),'[]'::jsonb) END,
  'delegations',CASE WHEN v_manager THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',d.id,'label',d.label,
    'ends_at',d.ends_at,'revoked_at',d.revoked_at) ORDER BY d.starts_at DESC) FROM pontal_ronda.delegations d),'[]'::jsonb) END);
END $$;

-- A reserva dá à imagem um endereço único e mantém a tentativa rastreável se a conexão cair.
CREATE OR REPLACE FUNCTION public.pontal_ronda_receive(p_id uuid,p_period text,p_meter uuid,p_captured timestamptz,p_offset integer,p_confirm boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE f pontal_ronda.photos%ROWTYPE; v_path text:=p_period||'/'||p_id||'.jpg';
BEGIN
 IF NOT(pontal_ronda.manager() OR pontal_ronda.collector()) THEN RAISE EXCEPTION 'A autorização para coletar leituras expirou ou foi retirada.'; END IF;
 PERFORM 1 FROM pontal_ronda.rounds r JOIN public.periods p ON p.id=r.period_id
  WHERE r.period_id=p_period AND r.applied_at IS NULL AND p.status='draft' FOR UPDATE OF r;
 IF NOT FOUND THEN RAISE EXCEPTION 'Esta ronda já foi encerrada ou está indisponível.'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pontal_ronda.targets t WHERE t.period_id=p_period AND t.meter_id=p_meter AND t.absence_reason IS NULL)
 THEN RAISE EXCEPTION 'Medidor fora desta ronda.'; END IF;
 SELECT * INTO f FROM pontal_ronda.photos WHERE period_id=p_period AND meter_id=p_meter AND retired_at IS NULL;
 IF FOUND THEN
  IF f.id<>p_id OR f.captured_by<>auth.uid() THEN
   IF f.received_at IS NOT NULL THEN RETURN jsonb_build_object('received',true,'other',true); END IF;
   RAISE EXCEPTION 'Há um envio pendente para este medidor. A administração pode solicitar nova foto.';
  END IF;
 ELSIF p_confirm THEN RAISE EXCEPTION 'Prepare o envio antes de confirmá-lo.';
 ELSE
  IF p_captured IS NULL OR p_captured>now()+interval '15 minutes' OR p_captured<now()-interval '180 days' THEN
   RAISE EXCEPTION 'Confira o dia e o horário do aparelho.'; END IF;
  INSERT INTO pontal_ronda.photos(id,period_id,meter_id,path,captured_by,captured_at,captured_offset)
   VALUES(p_id,p_period,p_meter,v_path,auth.uid(),p_captured,p_offset) RETURNING * INTO f;
 END IF;
 IF p_confirm AND f.received_at IS NULL THEN
  IF NOT EXISTS(SELECT 1 FROM storage.objects s WHERE s.bucket_id='ronda-medidores' AND s.name=f.path)
  THEN RAISE EXCEPTION 'A foto ainda não foi recebida.'; END IF;
  UPDATE pontal_ronda.photos SET received_at=now() WHERE id=f.id RETURNING * INTO f;
 END IF;
 RETURN jsonb_build_object('received',f.received_at IS NOT NULL,'path',f.path);
END $$;

CREATE OR REPLACE FUNCTION public.pontal_ronda_photo_access(p_path text,p_upload boolean) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS(
  SELECT 1 FROM pontal_ronda.photos f JOIN pontal_ronda.rounds r USING(period_id)
   JOIN pontal_ronda.targets t ON t.period_id=f.period_id AND t.meter_id=f.meter_id
   WHERE f.path=p_path AND f.retired_at IS NULL AND f.deleted_at IS NULL AND (
    (p_upload AND f.received_at IS NULL AND r.applied_at IS NULL AND t.absence_reason IS NULL AND f.captured_by=auth.uid()
      AND (pontal_ronda.manager() OR pontal_ronda.collector()) AND f.reserved_at>now()-interval '48 hours'
      AND EXISTS(SELECT 1 FROM public.periods p WHERE p.id=r.period_id AND p.status='draft'))
    OR (NOT p_upload AND f.received_at IS NOT NULL AND (r.published_at IS NULL OR now()<r.published_at+interval '720 hours')
      AND (pontal_ronda.manager() OR (f.reviewed_at IS NOT NULL AND r.published_at IS NOT NULL AND pontal_ronda.can_see_lot(t.lot_id))))));
$$;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES('ronda-medidores','ronda-medidores',false,450000,ARRAY['image/jpeg'])
 ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=450000,allowed_mime_types=ARRAY['image/jpeg'];
DROP POLICY IF EXISTS pontal_ronda_photo_upload ON storage.objects;
CREATE POLICY pontal_ronda_photo_upload ON storage.objects FOR INSERT TO authenticated
 WITH CHECK(bucket_id='ronda-medidores' AND public.pontal_ronda_photo_access(name,true));
DROP POLICY IF EXISTS pontal_ronda_photo_read ON storage.objects;
CREATE POLICY pontal_ronda_photo_read ON storage.objects FOR SELECT TO authenticated
 USING(bucket_id='ronda-medidores' AND public.pontal_ronda_photo_access(name,false));

CREATE OR REPLACE FUNCTION public.pontal_ronda_my_photos() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('period',f.period_id,'meter',t.label,'lot_number',t.lot_number,
  'kind',t.kind,'captured_at',f.captured_at,'captured_offset',f.captured_offset,'path',f.path,
  'previous',f.previous_value,'current',f.approved_value,'expires_at',r.published_at+interval '720 hours')
  ORDER BY f.period_id DESC,t.lot_number,t.kind),'[]'::jsonb)
 FROM pontal_ronda.photos f JOIN pontal_ronda.rounds r USING(period_id)
 JOIN pontal_ronda.targets t ON t.period_id=f.period_id AND t.meter_id=f.meter_id
 WHERE f.retired_at IS NULL AND f.deleted_at IS NULL AND f.reviewed_at IS NOT NULL
  AND r.published_at IS NOT NULL AND now()<r.published_at+interval '720 hours' AND pontal_ronda.can_see_lot(t.lot_id);
$$;

CREATE OR REPLACE FUNCTION public.pontal_ronda_transfer(p_period text,p_operation text DEFAULT 'preview',p_expected jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_round pontal_ronda.rounds%ROWTYPE; v_period public.periods%ROWTYPE;
 v_rows jsonb; v_common jsonb; v_payload jsonb; v_row record;
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo à ronda necessário.'; END IF;
 IF p_operation NOT IN ('preview','apply','publish') THEN RAISE EXCEPTION 'Operação inválida.'; END IF;
 SELECT * INTO v_period FROM public.periods WHERE id=p_period FOR UPDATE;
 SELECT * INTO v_round FROM pontal_ronda.rounds WHERE period_id=p_period FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Abra a ronda primeiro.'; END IF;
 IF p_operation='publish' THEN
  IF v_round.applied_at IS NULL THEN RAISE EXCEPTION 'Aplique primeiro as leituras conferidas.'; END IF;
  UPDATE pontal_ronda.rounds SET published_at=now(),published_by=auth.uid() WHERE period_id=p_period AND published_at IS NULL;
  RETURN jsonb_build_object('ok',true);
 END IF;
 IF v_round.applied_at IS NOT NULL OR v_period.status<>'draft' THEN RAISE EXCEPTION 'Selecione uma ronda ainda não aplicada, de um mês em rascunho.'; END IF;
 IF EXISTS(SELECT 1 FROM pontal_ronda.targets t LEFT JOIN pontal_ronda.photos f
    ON f.period_id=t.period_id AND f.meter_id=t.meter_id AND f.retired_at IS NULL AND f.reviewed_at IS NOT NULL
    WHERE t.period_id=p_period AND t.absence_reason IS NULL AND f.id IS NULL)
 THEN RAISE EXCEPTION 'Confira todos os medidores ou justifique as ausências antes de aplicar.'; END IF;
 IF EXISTS(SELECT 1 FROM pontal_ronda.targets t JOIN public.lots l ON l.id=t.lot_id
   WHERE t.period_id=p_period AND t.absence_reason IS NULL AND NOT EXISTS(SELECT 1 FROM public.owners o
    WHERE o.id=t.owner_id AND o.active AND (l.owner_id=o.id OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=o.id))))
 THEN RAISE EXCEPTION 'O responsável financeiro de um medidor mudou. Confira o vínculo antes de aplicar.'; END IF;
 -- Se faltar um dos medidores físicos de um responsável, o grupo inteiro fica para lançamento manual.
 WITH collected AS (
  SELECT t.owner_id,t.kind,sum(f.previous_value) AS previous,sum(f.approved_value) AS current,
   bool_and(t.absence_reason IS NULL) AS complete
  FROM pontal_ronda.targets t LEFT JOIN pontal_ronda.photos f
   ON f.period_id=t.period_id AND f.meter_id=t.meter_id AND f.retired_at IS NULL AND f.reviewed_at IS NOT NULL
  WHERE t.period_id=p_period AND t.owner_id IS NOT NULL GROUP BY t.owner_id,t.kind
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('owner',o.name,'owner_id',c.owner_id,'kind',c.kind,
  'previous',c.previous,'current',c.current,'complete',c.complete,
  'old_previous',CASE WHEN c.kind='energy' THEN m.energy_prev ELSE m.water_prev END,
  'old_current',CASE WHEN c.kind='energy' THEN m.energy_curr ELSE m.water_curr END)
  ORDER BY o.name,c.owner_id,c.kind),'[]'::jsonb)
 INTO v_rows FROM collected c JOIN public.owners o ON o.id=c.owner_id
 LEFT JOIN public.meter_readings m ON m.owner_id=c.owner_id AND m.period_id=p_period;
 SELECT coalesce(jsonb_agg(jsonb_build_object('label',t.label,'kind',t.kind,'previous',f.previous_value,'current',f.approved_value,
  'date',(f.captured_at AT TIME ZONE 'America/Sao_Paulo')::date,
  'old_previous',CASE t.kind WHEN 'general' THEN v_period.general_prev WHEN 'pump' THEN v_period.pump_prev
   WHEN 'caretaker_energy' THEN v_period.caretaker_energy_prev ELSE v_period.caretaker_water_prev END,
  'old_current',CASE t.kind WHEN 'general' THEN v_period.general_curr WHEN 'pump' THEN v_period.pump_curr
   WHEN 'caretaker_energy' THEN v_period.caretaker_energy_curr ELSE v_period.caretaker_water_curr END)
  ORDER BY t.kind),'[]'::jsonb)
 INTO v_common FROM pontal_ronda.targets t JOIN pontal_ronda.photos f ON f.period_id=t.period_id AND f.meter_id=t.meter_id
 WHERE t.period_id=p_period AND t.kind IN ('general','pump','caretaker_water','caretaker_energy')
  AND t.absence_reason IS NULL AND f.reviewed_at IS NOT NULL AND f.retired_at IS NULL;
 v_payload:=jsonb_build_object('individual',v_rows,'common',v_common);
 IF p_operation='preview' THEN RETURN v_payload; END IF;
 IF p_expected IS DISTINCT FROM v_payload THEN RAISE EXCEPTION 'As leituras mudaram. Confira a prévia novamente.'; END IF;
 -- O fechamento e os lançamentos manuais preservam as colunas que não pertencem a esta ronda.
 LOCK TABLE public.meter_readings IN SHARE ROW EXCLUSIVE MODE;
 -- Revalida a origem sob o bloqueio, antes da primeira gravação.
 IF public.pontal_ronda_transfer(p_period,'preview') IS DISTINCT FROM v_payload THEN
  RAISE EXCEPTION 'As leituras mudaram. Confira a prévia novamente.';
 END IF;
 FOR v_row IN SELECT * FROM jsonb_to_recordset(v_rows) AS r(owner_id uuid,kind text,previous numeric,current numeric,complete boolean) WHERE complete
 LOOP
  IF v_row.kind='energy' THEN
   INSERT INTO public.meter_readings(period_id,owner_id,energy_prev,energy_curr)
    VALUES(p_period,v_row.owner_id,v_row.previous,v_row.current)
    ON CONFLICT(period_id,owner_id) DO UPDATE SET energy_prev=excluded.energy_prev,energy_curr=excluded.energy_curr;
  ELSE
   INSERT INTO public.meter_readings(period_id,owner_id,water_prev,water_curr)
    VALUES(p_period,v_row.owner_id,v_row.previous,v_row.current)
    ON CONFLICT(period_id,owner_id) DO UPDATE SET water_prev=excluded.water_prev,water_curr=excluded.water_curr;
  END IF;
 END LOOP;
 FOR v_row IN SELECT * FROM jsonb_to_recordset(v_common) AS r(kind text,previous numeric,current numeric,date date)
 LOOP
  CASE v_row.kind
   WHEN 'general' THEN UPDATE public.periods SET general_prev=v_row.previous,general_curr=v_row.current,general_reading_date=v_row.date WHERE id=p_period;
   WHEN 'pump' THEN UPDATE public.periods SET pump_prev=v_row.previous,pump_curr=v_row.current,pump_reading_date=v_row.date WHERE id=p_period;
   WHEN 'caretaker_energy' THEN UPDATE public.periods SET caretaker_energy_prev=v_row.previous,caretaker_energy_curr=v_row.current,
    caretaker_reading_date=greatest(caretaker_reading_date,v_row.date) WHERE id=p_period;
   WHEN 'caretaker_water' THEN UPDATE public.periods SET caretaker_water_prev=v_row.previous,caretaker_water_curr=v_row.current,
    caretaker_reading_date=greatest(caretaker_reading_date,v_row.date) WHERE id=p_period;
  END CASE;
 END LOOP;
 UPDATE pontal_ronda.rounds SET applied_at=now(),applied_by=auth.uid() WHERE period_id=p_period;
 RETURN jsonb_build_object('ok',true);
END $$;

-- Usado exclusivamente pela função agendada, que remove os bytes pela API do Storage.
CREATE OR REPLACE FUNCTION public.pontal_ronda_cleanup(p_deleted text[] DEFAULT NULL) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE paths text[];
BEGIN
 IF p_deleted IS NULL THEN
  WITH expired AS (SELECT f.id FROM pontal_ronda.photos f WHERE f.received_at IS NULL
    AND f.retired_at IS NULL AND f.reserved_at<=now()-interval '48 hours' LIMIT 100 FOR UPDATE SKIP LOCKED)
  UPDATE pontal_ronda.photos f SET retired_at=now(),review_note='Reserva de envio vencida'
   FROM expired e WHERE f.id=e.id;
 END IF;
 SELECT coalesce(array_agg(path),'{}') INTO paths FROM (
  SELECT f.path FROM pontal_ronda.photos f JOIN pontal_ronda.rounds r USING(period_id)
   WHERE f.deleted_at IS NULL AND (f.retired_at IS NOT NULL OR now()>=r.published_at+interval '720 hours')
   AND (p_deleted IS NULL OR f.path=ANY(p_deleted)) ORDER BY f.reserved_at LIMIT 100
 ) eligible;
 IF p_deleted IS NOT NULL THEN
  UPDATE pontal_ronda.photos f SET deleted_at=now() WHERE f.path=ANY(paths)
    AND NOT EXISTS(SELECT 1 FROM storage.objects s WHERE s.bucket_id='ronda-medidores' AND s.name=f.path);
 END IF;
 RETURN paths;
END $$;

REVOKE ALL ON FUNCTION pontal_ronda.manager(),pontal_ronda.collector(),pontal_ronda.can_see_lot(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.pontal_ronda_access(),public.pontal_ronda_manage(text,jsonb),public.pontal_ronda_feed(text),
 public.pontal_ronda_receive(uuid,text,uuid,timestamptz,integer,boolean),public.pontal_ronda_photo_access(text,boolean),
 public.pontal_ronda_my_photos(),public.pontal_ronda_transfer(text,text,jsonb),public.pontal_ronda_cleanup(text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pontal_ronda_access(),public.pontal_ronda_manage(text,jsonb),public.pontal_ronda_feed(text),
 public.pontal_ronda_receive(uuid,text,uuid,timestamptz,integer,boolean),public.pontal_ronda_photo_access(text,boolean),
 public.pontal_ronda_my_photos(),public.pontal_ronda_transfer(text,text,jsonb) TO authenticated;
DO $$BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
  GRANT EXECUTE ON FUNCTION public.pontal_ronda_cleanup(text[]) TO service_role;
 END IF;
END $$;
NOTIFY pgrst,'reload schema';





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





-- A conta do caseiro entra diretamente na coleta. A função antiga fica sem
-- permissão de execução para as contas do aplicativo.
REVOKE EXECUTE ON FUNCTION public.pontal_caretaker_consumption() FROM PUBLIC,anon,authenticated;

CREATE TABLE IF NOT EXISTS pontal_ronda.caretaker_profiles(
 user_id uuid PRIMARY KEY REFERENCES pontal_ronda.caretaker_accounts(user_id) ON DELETE CASCADE,
 full_name text NOT NULL CHECK(char_length(btrim(full_name)) BETWEEN 3 AND 160),
 photo_path text NOT NULL,
 front_path text NOT NULL,
 back_path text NOT NULL,
 updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE pontal_ronda.caretaker_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_ronda.caretaker_profiles FROM PUBLIC,anon,authenticated;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('pontal-caretaker-documents','pontal-caretaker-documents',false,2097152,ARRAY['image/jpeg'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

CREATE OR REPLACE FUNCTION public.pontal_caretaker_file_access(p_path text,p_action text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT pontal_ronda.manager()
 AND p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}-(foto|frente|verso)[.]jpg$'
 AND EXISTS(
  SELECT 1 FROM pontal_ronda.caretaker_accounts a
  WHERE a.user_id::text=split_part(p_path,'/',1)
  AND CASE p_action
   WHEN 'read' THEN true
   WHEN 'upload' THEN a.revoked_at IS NULL
   WHEN 'delete' THEN NOT EXISTS(SELECT 1 FROM pontal_ronda.caretaker_profiles p WHERE p.user_id=a.user_id
      AND p_path IN(p.photo_path,p.front_path,p.back_path))
   ELSE false END);
$$;

DROP POLICY IF EXISTS pontal_caretaker_file_read ON storage.objects;
CREATE POLICY pontal_caretaker_file_read ON storage.objects FOR SELECT TO authenticated
 USING(bucket_id='pontal-caretaker-documents' AND public.pontal_caretaker_file_access(name,'read'));
DROP POLICY IF EXISTS pontal_caretaker_file_upload ON storage.objects;
CREATE POLICY pontal_caretaker_file_upload ON storage.objects FOR INSERT TO authenticated
 WITH CHECK(bucket_id='pontal-caretaker-documents' AND public.pontal_caretaker_file_access(name,'upload'));
DROP POLICY IF EXISTS pontal_caretaker_file_delete ON storage.objects;
CREATE POLICY pontal_caretaker_file_delete ON storage.objects FOR DELETE TO authenticated
 USING(bucket_id='pontal-caretaker-documents' AND public.pontal_caretaker_file_access(name,'delete'));

CREATE OR REPLACE FUNCTION public.pontal_caretaker_profile() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 RETURN (SELECT jsonb_build_object('user_id',a.user_id,'email',u.email,'full_name',p.full_name,
  'photo_path',p.photo_path,'front_path',p.front_path,'back_path',p.back_path)
 FROM pontal_ronda.caretaker_accounts a JOIN auth.users u ON u.id=a.user_id
 LEFT JOIN pontal_ronda.caretaker_profiles p ON p.user_id=a.user_id WHERE a.revoked_at IS NULL);
END $$;

CREATE OR REPLACE FUNCTION public.pontal_save_caretaker_profile(p_user uuid,p_name text,p_batch uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old pontal_ronda.caretaker_profiles%ROWTYPE;
 prefix text:=p_user::text||'/'||p_batch::text;
 full_name text:=btrim(coalesce(p_name,''));
 photo text; front text; back text;
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 IF char_length(full_name) NOT BETWEEN 3 AND 160 OR full_name !~ '[^[:space:]]+[[:space:]]+[^[:space:]]+'
 THEN RAISE EXCEPTION 'Informe o nome completo do caseiro'; END IF;
 PERFORM pg_advisory_xact_lock(175471,41);
 IF NOT EXISTS(SELECT 1 FROM pontal_ronda.caretaker_accounts WHERE user_id=p_user AND revoked_at IS NULL)
 THEN RAISE EXCEPTION 'A conta do caseiro mudou. Reabra o cadastro'; END IF;

 SELECT * INTO old FROM pontal_ronda.caretaker_profiles WHERE user_id=p_user;
 SELECT coalesce(max(name) FILTER (WHERE name=prefix||'-foto.jpg'),old.photo_path),
        coalesce(max(name) FILTER (WHERE name=prefix||'-frente.jpg'),old.front_path),
        coalesce(max(name) FILTER (WHERE name=prefix||'-verso.jpg'),old.back_path)
 INTO photo,front,back FROM storage.objects
 WHERE bucket_id='pontal-caretaker-documents' AND name IN(prefix||'-foto.jpg',prefix||'-frente.jpg',prefix||'-verso.jpg');
 IF photo IS NULL OR front IS NULL OR back IS NULL
 THEN RAISE EXCEPTION 'Inclua a foto de identificação e as duas páginas do documento'; END IF;
 INSERT INTO pontal_ronda.caretaker_profiles(user_id,full_name,photo_path,front_path,back_path,updated_by)
 VALUES(p_user,full_name,photo,front,back,auth.uid())
 ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name,photo_path=excluded.photo_path,
  front_path=excluded.front_path,back_path=excluded.back_path,updated_by=excluded.updated_by,updated_at=now();
 RETURN jsonb_build_object('photo_path',photo,'front_path',front,'back_path',back,
  'replaced_paths',(SELECT coalesce(jsonb_agg(path),'[]') FROM unnest(ARRAY[old.photo_path,old.front_path,old.back_path]) AS old_file(path)
    WHERE path IS NOT NULL AND path NOT IN(photo,front,back)));
END $$;

REVOKE ALL ON FUNCTION public.pontal_caretaker_file_access(text,text),public.pontal_caretaker_profile(),
 public.pontal_save_caretaker_profile(uuid,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_caretaker_file_access(text,text),public.pontal_caretaker_profile(),
 public.pontal_save_caretaker_profile(uuid,text,uuid) TO authenticated;

NOTIFY pgrst,'reload schema';





-- O cadastro de identificação pode existir antes da conta de acesso.
DO $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM information_schema.columns
  WHERE table_schema='pontal_ronda' AND table_name='caretaker_profiles' AND column_name='id') THEN
  ALTER TABLE pontal_ronda.caretaker_profiles ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid();
  ALTER TABLE pontal_ronda.caretaker_profiles DROP CONSTRAINT caretaker_profiles_pkey;
  ALTER TABLE pontal_ronda.caretaker_profiles ADD CONSTRAINT caretaker_profiles_pkey PRIMARY KEY(id);
 END IF;
END $$;

ALTER TABLE pontal_ronda.caretaker_profiles
 ALTER COLUMN user_id DROP NOT NULL, ALTER COLUMN photo_path DROP NOT NULL,
 ALTER COLUMN front_path DROP NOT NULL, ALTER COLUMN back_path DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS pontal_caretaker_profile_user
 ON pontal_ronda.caretaker_profiles(user_id) NULLS NOT DISTINCT;

CREATE OR REPLACE FUNCTION pontal_ronda.link_caretaker_identification() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.revoked_at IS NULL AND NOT EXISTS(
  SELECT 1 FROM pontal_ronda.caretaker_profiles WHERE user_id=NEW.user_id) THEN
  UPDATE pontal_ronda.caretaker_profiles SET user_id=NEW.user_id,updated_at=now()
  WHERE user_id IS NULL;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION pontal_ronda.link_caretaker_identification() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS pontal_link_caretaker_identification ON pontal_ronda.caretaker_accounts;
CREATE TRIGGER pontal_link_caretaker_identification
 AFTER INSERT OR UPDATE OF revoked_at ON pontal_ronda.caretaker_accounts
 FOR EACH ROW EXECUTE FUNCTION pontal_ronda.link_caretaker_identification();

CREATE OR REPLACE FUNCTION public.pontal_caretaker_identification() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 RETURN (WITH active AS (
   SELECT a.user_id,u.email FROM pontal_ronda.caretaker_accounts a
   JOIN auth.users u ON u.id=a.user_id WHERE a.revoked_at IS NULL
  )
  SELECT jsonb_build_object('user_id',a.user_id,'email',a.email,'full_name',p.full_name,
   'photo_path',p.photo_path,'front_path',p.front_path,'back_path',p.back_path)
   FROM (VALUES(1)) AS only_row(n) LEFT JOIN active a ON true
   LEFT JOIN pontal_ronda.caretaker_profiles p ON p.user_id IS NOT DISTINCT FROM a.user_id);
END $$;
REVOKE ALL ON FUNCTION public.pontal_caretaker_identification() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_caretaker_identification() TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_caretaker_file_access(p_path text,p_action text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH candidate AS (SELECT split_part(p_path,'/',1) AS prefix)
 SELECT pontal_ronda.manager()
  AND p_path ~ '^([0-9a-f-]{36}|pre-cadastro)/[0-9a-f-]{36}-(foto|frente|verso)[.]jpg$'
  AND (prefix='pre-cadastro' OR EXISTS(SELECT 1 FROM pontal_ronda.caretaker_accounts a WHERE a.user_id::text=prefix))
  AND CASE p_action
   WHEN 'read' THEN true
   WHEN 'upload' THEN
    (prefix='pre-cadastro' AND NOT EXISTS(SELECT 1 FROM pontal_ronda.caretaker_accounts WHERE revoked_at IS NULL))
    OR EXISTS(SELECT 1 FROM pontal_ronda.caretaker_accounts a WHERE a.user_id::text=prefix AND a.revoked_at IS NULL)
   WHEN 'delete' THEN NOT EXISTS(SELECT 1 FROM pontal_ronda.caretaker_profiles p
      WHERE p_path IN(p.photo_path,p.front_path,p.back_path))
   ELSE false END
 FROM candidate;
$$;

CREATE OR REPLACE FUNCTION public.pontal_save_caretaker_profile(p_user uuid,p_name text,p_batch uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous pontal_ronda.caretaker_profiles%ROWTYPE;
 active_user uuid;
 prefix text:=coalesce(p_user::text,'pre-cadastro')||'/'||p_batch::text;
 full_name text:=btrim(coalesce(p_name,''));
 photo text; front text; back text;
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501'; END IF;
 IF char_length(full_name) NOT BETWEEN 3 AND 160 OR full_name !~ '[^[:space:]]+[[:space:]]+[^[:space:]]+'
 THEN RAISE EXCEPTION 'Informe o nome completo do caseiro'; END IF;
 PERFORM pg_advisory_xact_lock(175471,41);
 SELECT user_id INTO active_user FROM pontal_ronda.caretaker_accounts WHERE revoked_at IS NULL;
 IF active_user IS DISTINCT FROM p_user THEN RAISE EXCEPTION 'A conta do caseiro mudou. Reabra o cadastro'; END IF;

 SELECT * INTO previous FROM pontal_ronda.caretaker_profiles WHERE user_id IS NOT DISTINCT FROM p_user;
 SELECT coalesce(max(name) FILTER (WHERE name=prefix||'-foto.jpg'),previous.photo_path),
        coalesce(max(name) FILTER (WHERE name=prefix||'-frente.jpg'),previous.front_path),
        coalesce(max(name) FILTER (WHERE name=prefix||'-verso.jpg'),previous.back_path)
 INTO photo,front,back FROM storage.objects
 WHERE bucket_id='pontal-caretaker-documents' AND name IN(prefix||'-foto.jpg',prefix||'-frente.jpg',prefix||'-verso.jpg');

 INSERT INTO pontal_ronda.caretaker_profiles(user_id,full_name,photo_path,front_path,back_path,updated_by)
 VALUES(p_user,full_name,photo,front,back,auth.uid())
 ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name,photo_path=excluded.photo_path,
  front_path=excluded.front_path,back_path=excluded.back_path,updated_by=excluded.updated_by,updated_at=now();
 RETURN jsonb_build_object('photo_path',photo,'front_path',front,'back_path',back,
  'replaced_paths',(SELECT coalesce(jsonb_agg(path),'[]') FROM unnest(ARRAY[previous.photo_path,previous.front_path,previous.back_path]) AS old_file(path)
    WHERE path IS NOT NULL AND path IS DISTINCT FROM photo AND path IS DISTINCT FROM front AND path IS DISTINCT FROM back));
END $$;

NOTIFY pgrst,'reload schema';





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



-- Preserva os totais de planilhas com parcelas já arredondadas.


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
    OR (SELECT count(*) FROM jsonb_object_keys(row_entry.value))<>cardinality(fields)+(CASE WHEN row_entry.value ? 'sheetRounding' THEN 1 ELSE 0 END)
  THEN RAISE EXCEPTION 'Responsável ou rubricas da planilha inválidos'; END IF;
  FOR value_entry IN SELECT key,value FROM jsonb_each(row_entry.value) LOOP
   IF jsonb_typeof(value_entry.value) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Preencha todos os valores, inclusive os zeros'; END IF;
   IF (value_entry.value::text)::numeric NOT BETWEEN (CASE WHEN value_entry.key='sheetRounding' THEN -0.09 ELSE 0 END) AND (CASE WHEN value_entry.key='sheetRounding' THEN 0.09 ELSE 99999999.99 END)
      OR (value_entry.value::text)::numeric<>round((value_entry.value::text)::numeric,2) THEN RAISE EXCEPTION 'Informe valores em reais, com até dois centavos'; END IF;
  END LOOP;
 END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_save_manual_billing(p_month text,p_rows jsonb,p_reason text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE plan jsonb; consolidated boolean;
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
 SELECT coalesce((manual_billing->>'consolidated_columns')::boolean,false) INTO consolidated FROM public.periods WHERE id=p_month;
 PERFORM public.pontal_validate_manual_rows(p_month,p_rows);
 plan:=jsonb_build_object('rows',p_rows,'reason',trim(p_reason),'author',auth.uid(),
  'author_label',coalesce((SELECT nullif(btrim(full_name),'') FROM public.pontal_personal_profiles WHERE user_id=auth.uid()),'Administração'),'saved_at',now());
 PERFORM set_config('pontal.manual_save',p_month,true);
 IF consolidated THEN plan:=plan||jsonb_build_object('consolidated_columns',true); END IF;
 UPDATE public.periods SET manual_billing=plan WHERE id=p_month;
 PERFORM set_config('pontal.manual_save','',true);
 RETURN plan;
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
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(entries) e WHERE NOT (coalesce(e->>'code','')=ANY(ARRAY['energy','water','fee','salary','caretakerUtilities','lighting','provision13','vacation','legacyExtra','solar','sheetRounding','rounding_discount','rounding_carry'])))
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(entries) e WHERE e->>'code'='sheetRounding' AND NOT(item ? 'sheetRounding'))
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
   UPDATE public.invoices i SET items=entries,current_amount=total,snapshot=coalesce(bill->'snapshot','{}')||jsonb_build_object('manual_billing',author,'revised_at',issued,'revised_by',auth.uid())||jsonb_strip_nulls(jsonb_build_object('imported_debt_id',i.snapshot->'imported_debt_id'))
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



COMMIT;
-- O coletor recebe apenas os campos necessários para fotografar os medidores,
-- inclusive quando a pessoa que abriu a tela também administra o condomínio.
CREATE OR REPLACE FUNCTION public.pontal_ronda_collection_feed()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE selected_period text;
BEGIN
 IF NOT (pontal_ronda.manager() OR pontal_ronda.collector()) THEN
  RAISE EXCEPTION 'Acesso à ronda indisponível.';
 END IF;
 SELECT r.period_id INTO selected_period FROM pontal_ronda.rounds r JOIN public.periods p ON p.id=r.period_id
 WHERE r.applied_at IS NULL AND p.status='draft' ORDER BY r.period_id DESC LIMIT 1;
 RETURN jsonb_build_object('period',selected_period,'targets',coalesce((
  SELECT jsonb_agg(jsonb_build_object('meter_id',t.meter_id,'lot_number',t.lot_number,'kind',t.kind,
   'label',t.label,'spoken_name',t.spoken_name,'code',t.code,'absence_reason',t.absence_reason,
   'photo',CASE WHEN f.received_at IS NOT NULL THEN jsonb_build_object('received_at',f.received_at) END) ORDER BY t.lot_number,t.label)
  FROM pontal_ronda.targets t LEFT JOIN pontal_ronda.photos f ON f.period_id=t.period_id AND f.meter_id=t.meter_id AND f.retired_at IS NULL
  WHERE t.period_id=selected_period),'[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.pontal_ronda_capture_authors(p_period text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT pontal_ronda.manager() THEN RAISE EXCEPTION 'Acesso administrativo necessário.'; END IF;
 RETURN (SELECT coalesce(jsonb_object_agg(f.id,coalesce(nullif(btrim(p.full_name),''),
  nullif(btrim(c.full_name),''),nullif(btrim(u.raw_user_meta_data->>'full_name'),''),u.email,f.captured_by::text)),'{}'::jsonb)
  FROM pontal_ronda.photos f LEFT JOIN auth.users u ON u.id=f.captured_by
  LEFT JOIN public.pontal_personal_profiles p ON p.user_id=f.captured_by
  LEFT JOIN pontal_ronda.caretaker_profiles c ON c.user_id=f.captured_by
  WHERE f.period_id=p_period AND f.retired_at IS NULL);
END $$;
REVOKE ALL ON FUNCTION public.pontal_ronda_collection_feed(),public.pontal_ronda_capture_authors(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_ronda_collection_feed(),public.pontal_ronda_capture_authors(text) TO authenticated;
CREATE TABLE IF NOT EXISTS public.pontal_community_records (
 id uuid PRIMARY KEY, author_id uuid NOT NULL REFERENCES auth.users(id), author_name text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('agenda','interrupcao','visita','carona','encomenda','ocorrencia','obra','achado')),
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 120), details text NOT NULL CHECK(length(details)<=1800),
 starts_on date NOT NULL, ends_on date NOT NULL CHECK(ends_on>=starts_on),
 audience text NOT NULL CHECK(audience IN ('moradores','meu_lote','pessoal','administracao')),
 start_time time,end_time time,
 CHECK(kind<>'interrupcao' OR (start_time IS NOT NULL AND end_time IS NOT NULL AND (ends_on>starts_on OR end_time>start_time))),
 category text NOT NULL DEFAULT '' CHECK(length(category)<=40), state text NOT NULL CHECK(state IN ('aberto','andamento','encerrado')),
 cost numeric(12,2) CHECK(cost>=0), version integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pontal_community_kind_date ON public.pontal_community_records(kind,starts_on);
CREATE TABLE IF NOT EXISTS public.pontal_community_images (
 record_id uuid NOT NULL REFERENCES public.pontal_community_records(id), phase text NOT NULL CHECK(phase IN ('antes','depois')),
 jpeg text NOT NULL CHECK(length(jpeg)<=200023 AND jpeg ~ '^data:image/jpeg;base64,/9j/[a-zA-Z0-9+/=]+$'), PRIMARY KEY(record_id,phase)
);
ALTER TABLE public.pontal_community_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontal_community_images ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_community_records,public.pontal_community_images FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pontal_community_same_household(other_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND
 (o.login_user_id=auth.uid() OR EXISTS(SELECT FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=auth.uid())) AND
 (o.login_user_id=other_user OR EXISTS(SELECT FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=other_user)));
$$;
REVOKE ALL ON FUNCTION public.pontal_community_same_household(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_community_same_household(uuid) TO authenticated;
DROP POLICY IF EXISTS pontal_community_read ON public.pontal_community_records;
CREATE POLICY pontal_community_read ON public.pontal_community_records FOR SELECT TO authenticated USING(
 (public.is_admin() OR public.pontal_has_my_area()) AND
 (author_id=auth.uid() OR audience='moradores' OR (audience='administracao' AND public.is_admin())
 OR (audience='meu_lote' AND public.pontal_community_same_household(author_id))));
DROP POLICY IF EXISTS pontal_community_photos_read ON public.pontal_community_images;
CREATE POLICY pontal_community_photos_read ON public.pontal_community_images FOR SELECT TO authenticated USING(
 EXISTS(SELECT FROM public.pontal_community_records r WHERE r.id=record_id));
GRANT SELECT ON public.pontal_community_records,public.pontal_community_images TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_community_save(p_id uuid,p_version integer,p_data jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); manager boolean:=public.is_admin(); rec public.pontal_community_records;
 k text:=p_data->>'kind'; audience_value text; next_state text:=coalesce(p_data->>'state','aberto');
 label text; phase_key text; next_version integer; meta text:=coalesce(p_data->>'category','');
BEGIN
 IF uid IS NULL OR NOT(manager OR public.pontal_has_my_area()) THEN RAISE EXCEPTION 'Conta sem acesso à comunidade.'; END IF;
 SELECT * INTO rec FROM public.pontal_community_records WHERE id=p_id FOR UPDATE;
 IF FOUND THEN
  IF NOT (rec.author_id=uid OR (manager AND rec.kind IN ('ocorrencia','agenda','interrupcao','obra','achado'))) THEN RAISE EXCEPTION 'Edição indisponível.'; END IF;
  IF rec.version IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'O registro mudou. Reabra para editar.'; END IF;
  IF k IS DISTINCT FROM rec.kind THEN RAISE EXCEPTION 'Tipo de registro inválido.'; END IF;
 ELSE
  IF p_version IS DISTINCT FROM 0 OR next_state<>'aberto' THEN RAISE EXCEPTION 'Reabra a lista para continuar.'; END IF;
 END IF;
 IF k IN ('obra','interrupcao','agenda') AND NOT manager THEN RAISE EXCEPTION 'Publicação reservada à administração.'; END IF;
 IF k='ocorrencia' AND NOT manager AND next_state<>coalesce(rec.state,'aberto') THEN RAISE EXCEPTION 'A administração acompanha a situação da ocorrência.'; END IF;
 IF k IN ('carona','encomenda') AND meta NOT IN ('Ofereço','Preciso') THEN RAISE EXCEPTION 'Escolha oferecer ou pedir.'; END IF;
 IF k='interrupcao' AND meta NOT IN ('Água','Energia','Acesso','Outro serviço') THEN RAISE EXCEPTION 'Selecione o serviço.'; END IF;
 audience_value:=CASE k WHEN 'ocorrencia' THEN 'administracao' WHEN 'visita' THEN coalesce(p_data->>'audience','pessoal') ELSE 'moradores' END;
 IF k='visita' AND audience_value NOT IN ('pessoal','meu_lote','moradores') THEN RAISE EXCEPTION 'Escolha quem pode ver a visita.'; END IF;
 SELECT coalesce(nullif(trim(p.full_name),''),nullif(trim(u.raw_user_meta_data->>'full_name'),''),'Morador') INTO label
 FROM auth.users u LEFT JOIN public.pontal_personal_profiles p ON p.user_id=u.id WHERE u.id=uid;
 IF rec.id IS NULL THEN
  INSERT INTO public.pontal_community_records(id,author_id,author_name,kind,title,details,starts_on,ends_on,start_time,end_time,audience,category,state,cost)
  VALUES(p_id,uid,label,k,btrim(p_data->>'title'),coalesce(p_data->>'details',''),(p_data->>'starts_on')::date,(p_data->>'ends_on')::date,nullif(p_data->>'start_time','')::time,nullif(p_data->>'end_time','')::time,audience_value,meta,next_state,
   CASE WHEN k='obra' THEN nullif(p_data->>'cost','')::numeric END) RETURNING version INTO next_version;
 ELSE
  UPDATE public.pontal_community_records SET title=btrim(p_data->>'title'),details=coalesce(p_data->>'details',''),starts_on=(p_data->>'starts_on')::date,
   ends_on=(p_data->>'ends_on')::date,start_time=nullif(p_data->>'start_time','')::time,end_time=nullif(p_data->>'end_time','')::time,audience=audience_value,category=meta,state=next_state,cost=CASE WHEN k='obra' THEN nullif(p_data->>'cost','')::numeric END,
   updated_at=now(),version=version+1 WHERE id=p_id RETURNING version INTO next_version;
 END IF;
 IF k='obra' THEN
  FOREACH phase_key IN ARRAY ARRAY['antes','depois'] LOOP
   IF nullif(p_data->>phase_key,'') IS NOT NULL THEN
    INSERT INTO public.pontal_community_images(record_id,phase,jpeg) VALUES(p_id,phase_key,p_data->>phase_key)
     ON CONFLICT(record_id,phase) DO UPDATE SET jpeg=excluded.jpeg;
   END IF;
  END LOOP;
 END IF;
 RETURN next_version;
END $$;
REVOKE ALL ON FUNCTION public.pontal_community_save(uuid,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_community_save(uuid,integer,jsonb) TO authenticated;
CREATE TABLE IF NOT EXISTS public.pontal_community_history(
 record_id uuid NOT NULL REFERENCES public.pontal_community_records(id), version integer NOT NULL,
 state text NOT NULL, details text NOT NULL, changed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(record_id,version)
);
ALTER TABLE public.pontal_community_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_community_history FROM PUBLIC,anon,authenticated;
DROP POLICY IF EXISTS pontal_community_history_read ON public.pontal_community_history;
CREATE POLICY pontal_community_history_read ON public.pontal_community_history FOR SELECT TO authenticated
 USING(EXISTS(SELECT FROM public.pontal_community_records r WHERE r.id=record_id));
GRANT SELECT ON public.pontal_community_history TO authenticated;
CREATE OR REPLACE FUNCTION public.pontal_community_track() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.kind IN ('ocorrencia','obra') THEN
  INSERT INTO public.pontal_community_history(record_id,version,state,details) VALUES(NEW.id,NEW.version,NEW.state,NEW.details);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.pontal_community_track() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS pontal_community_track ON public.pontal_community_records;
CREATE TRIGGER pontal_community_track AFTER INSERT OR UPDATE ON public.pontal_community_records FOR EACH ROW EXECUTE FUNCTION public.pontal_community_track();
CREATE TABLE IF NOT EXISTS public.pontal_home_features(
 id uuid PRIMARY KEY, destination text NOT NULL CHECK(destination IN ('conecta','avisos','vida','solar','consumo','relatorios','faturas','carteirinha','explicacao','pagamentos','estatuto','gestao','projetos','cobrancas','cadastros','financeiro','leituras','mensagens','ajustes','eleicoes')),
 message text NOT NULL CHECK(length(message)<=180), starts_on date NOT NULL, ends_on date NOT NULL CHECK(ends_on>=starts_on),
 stopped boolean NOT NULL DEFAULT false, version integer NOT NULL DEFAULT 1,
 created_by uuid NOT NULL REFERENCES auth.users(id),updated_by uuid NOT NULL REFERENCES auth.users(id),updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pontal_home_features ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_home_features FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pontal_feature_manager() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND (EXISTS(SELECT FROM public.pontal_technical_admins a WHERE a.user_id=auth.uid()) OR EXISTS(
  SELECT FROM public.pontal_management_terms t WHERE t.kind IN ('syndic','legacy') AND t.syndic_account_id=auth.uid()
   AND (now() AT TIME ZONE 'America/Sao_Paulo')::date>=t.starts_on AND (now() AT TIME ZONE 'America/Sao_Paulo')::date<t.ends_on));
$$;
CREATE OR REPLACE FUNCTION public.pontal_features(p_manage boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE manager boolean:=public.pontal_feature_manager(); today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF auth.uid() IS NULL OR NOT (manager OR public.is_admin() OR public.pontal_has_my_area()) THEN RAISE EXCEPTION 'Acesso restrito.'; END IF;
 IF p_manage AND NOT manager THEN RAISE EXCEPTION 'Somente o síndico ou administrador técnico pode gerenciar os destaques.'; END IF;
 RETURN jsonb_build_object('can_manage',manager,'records',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',f.id,'destination',f.destination,
 'message',f.message,'starts_on',f.starts_on,'ends_on',f.ends_on,'stopped',f.stopped,'version',f.version) ORDER BY f.starts_on DESC,f.updated_at DESC),'[]'::jsonb)
 FROM public.pontal_home_features f WHERE p_manage OR (NOT f.stopped AND today BETWEEN f.starts_on AND f.ends_on)));
END $$;
CREATE OR REPLACE FUNCTION public.pontal_feature_save(p_id uuid,p_version integer,p_data jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous public.pontal_home_features; dst text:=p_data->>'destination'; begin_on date:=(p_data->>'starts_on')::date; end_on date:=(p_data->>'ends_on')::date;
BEGIN
 IF NOT public.pontal_feature_manager() THEN RAISE EXCEPTION 'Sem autorização para alterar destaques.'; END IF;
 PERFORM pg_advisory_xact_lock(437991,42);
 SELECT * INTO previous FROM public.pontal_home_features WHERE id=p_id FOR UPDATE;
 IF coalesce(previous.version,0) IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'O destaque mudou. Reabra a lista para editar.'; END IF;
 IF p_data->>'action'='stop' THEN
  IF previous.id IS NULL THEN RAISE EXCEPTION 'Destaque indisponível.'; END IF;
  UPDATE public.pontal_home_features SET stopped=true,version=version+1,updated_by=auth.uid(),updated_at=now() WHERE id=p_id; RETURN;
 END IF;
 IF EXISTS(SELECT FROM public.pontal_home_features f WHERE f.id<>p_id AND NOT f.stopped AND f.destination=dst AND f.starts_on<=end_on AND f.ends_on>=begin_on)
 THEN RAISE EXCEPTION 'Já existe destaque desta funcionalidade nesse período.'; END IF;
 INSERT INTO public.pontal_home_features(id,destination,message,starts_on,ends_on,created_by,updated_by)
 VALUES(p_id,dst,btrim(coalesce(p_data->>'message','')),begin_on,end_on,auth.uid(),auth.uid())
 ON CONFLICT(id) DO UPDATE SET destination=excluded.destination,message=excluded.message,starts_on=excluded.starts_on,ends_on=excluded.ends_on,
 stopped=false,version=pontal_home_features.version+1,updated_by=auth.uid(),updated_at=now();
END $$;
REVOKE ALL ON FUNCTION public.pontal_feature_manager(),public.pontal_features(boolean),public.pontal_feature_save(uuid,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_feature_manager(),public.pontal_features(boolean),public.pontal_feature_save(uuid,integer,jsonb) TO authenticated;

-- 0.3.66
BEGIN;
-- Transição a partir de dezembro de 2026. Sem alterar faturas ou pagamentos emitidos.
create table if not exists public.invoice_deferrals(
 id uuid primary key references public.invoices(id) on delete restrict,
 amount numeric(3,2) not null check(amount between 0.01 and 0.99),
 effective_on date not null,
 created_at timestamptz not null default now()
);
alter table public.invoice_deferrals enable row level security;
revoke all on public.invoice_deferrals from public,anon,authenticated;
grant select on public.invoice_deferrals to authenticated;
drop policy if exists read_invoice_deferrals on public.invoice_deferrals;
create policy read_invoice_deferrals on public.invoice_deferrals for select to authenticated
 using (exists(select from public.invoices i where i.id=invoice_deferrals.id and (public.is_admin() or public.can_view_owner(i.owner_id))));

create or replace function public.pontal_validate_invoice_rounding(p_owner uuid,p_period text,p_items jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare prev public.invoices; previous_adjustment numeric; moved numeric; base numeric; net numeric;
 discount numeric; carry numeric; addition numeric; previous_due numeric; deferred numeric;
begin
 select i.* into prev from public.invoices i where i.owner_id=p_owner and i.period_id<p_period order by i.period_id desc limit 1;
 select coalesce(sum((x->>'amount')::numeric),0) into previous_adjustment from jsonb_array_elements(prev.items) x
  where x->>'code' in ('rounding','rounding_carry','rounding_deferred');
 select coalesce(sum(amount),0) into moved from public.invoice_deferrals where id=prev.id;
 if jsonb_typeof(p_items) is distinct from 'array' or exists(
  select from jsonb_array_elements(p_items) x where jsonb_typeof(x->'amount') is distinct from 'number'
   or (x->>'amount')::numeric<>round((x->>'amount')::numeric,2)
 ) or exists(select from jsonb_array_elements(p_items) x where x->>'code' like 'rounding%'
  group by x->>'code' having count(*)>1 or x->>'code' not in ('rounding','rounding_carry','rounding_discount','rounding_previous','rounding_deferred'))
 then raise exception 'Confira as rubricas de arredondamento da fatura';end if;
 select
  coalesce(sum((x->>'amount')::numeric) filter(where coalesce(x->>'code','') not like 'rounding%'),0),
  coalesce(sum((x->>'amount')::numeric) filter(where x->>'code'='rounding_discount'),0),
  coalesce(sum((x->>'amount')::numeric) filter(where x->>'code'='rounding_carry'),0),
  coalesce(sum((x->>'amount')::numeric) filter(where x->>'code'='rounding'),0),
  coalesce(sum((x->>'amount')::numeric) filter(where x->>'code'='rounding_previous'),0),
  coalesce(sum((x->>'amount')::numeric) filter(where x->>'code'='rounding_deferred'),0)
 into base,discount,carry,addition,previous_due,deferred from jsonb_array_elements(p_items) x;
 net:=greatest(base-previous_adjustment+moved,0);
 if base<0 or discount<>-greatest(previous_adjustment,0) or carry<>greatest(previous_adjustment-base-moved,0)
   or (p_period<'2026-12' and (addition<>ceil(net)-net or deferred<>0 or previous_due<>0))
   or (p_period>='2026-12' and (addition<>0 or previous_due<>greatest(-previous_adjustment,0)+moved or deferred<>floor(net)-net))
 then raise exception 'Confira o arredondamento e os centavos da última fatura do titular';end if;
end $$;
revoke all on function public.pontal_validate_invoice_rounding(uuid,text,jsonb) from public,anon,authenticated;

-- Preservar permissões e verificações já instaladas nas fontes do Conselho e do fechamento.
do $update$
declare f regprocedure; original text; updated text;
begin
 foreach f in array array['public.pontal_source_snapshot()'::regprocedure,'public.pontal_financial_source()'::regprocedure,
  'public.pontal_council_audit_source(jsonb,text)'::regprocedure,
  to_regprocedure('pontal_private.pontal_monthly_closing_source()'),to_regprocedure('public.pontal_monthly_closing_source()'),
  to_regprocedure('pontal_wa.source(text)')] loop
  if f is null then continue;end if;
  original:=pg_get_functiondef(f);
  if original like '%invoice_deferrals%' then continue;end if;
  if original like '%pontal_council_audit_source(%' then
   updated:=replace(original,$s$('invoices', ARRAY[$s$,$s$('invoice_deferrals', ARRAY['id','amount','effective_on']),('invoices', ARRAY[$s$);
  elsif original like '%pontal_monthly_closing_source(%' then
   if original not like '%public.invoices%' then continue;end if;
   updated:=replace(original,$s$'invoices', (SELECT$s$,$s$'invoice_deferrals', (SELECT coalesce(jsonb_agg(d),'[]'::jsonb) FROM (SELECT id,amount,effective_on FROM public.invoice_deferrals) d),
    'invoices', (SELECT$s$);
  elsif original like '%pontal_wa.source(%' then
   -- O serviço de mensagens usa apenas o valor líquido exigível do documento de origem.
   updated:=replace(original,'i.due_date,i.current_amount,',
    'i.due_date,i.current_amount-coalesce((select amount from public.invoice_deferrals d where d.id=i.id),0) as current_amount,');
  else
   updated:=replace(original,$s$'invoices','payments'$s$,$s$'invoices','invoice_deferrals','payments'$s$);
  end if;
  if original=updated then raise exception 'Confira a versão da fonte %',f;end if;
  execute updated;
 end loop;
end $update$;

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
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(entries) e WHERE NOT (coalesce(e->>'code','')=ANY(ARRAY['energy','water','fee','salary','caretakerUtilities','lighting','provision13','vacation','legacyExtra','solar','sheetRounding','rounding_discount','rounding_carry','rounding_previous','rounding_deferred'])))
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(entries) e WHERE e->>'code'='sheetRounding' AND NOT(item ? 'sheetRounding'))
   OR (SELECT count(*) FROM jsonb_array_elements(entries))<>(SELECT count(DISTINCT e->>'code') FROM jsonb_array_elements(entries) e)
  THEN RAISE EXCEPTION 'Rubricas diferentes dos valores manuais salvos'; END IF;
  IF p_period>='2026-12' THEN
   PERFORM public.pontal_validate_invoice_rounding(owner,p_period,entries);
   SELECT sum((e->>'amount')::numeric) INTO total FROM jsonb_array_elements(entries) e;
   IF total IS DISTINCT FROM (bill->>'current_amount')::numeric THEN RAISE EXCEPTION 'Total da fatura manual incompatível'; END IF;
  ELSE
   IF EXISTS(SELECT FROM jsonb_array_elements(entries) e WHERE e->>'code' IN ('rounding_previous','rounding_deferred')) THEN RAISE EXCEPTION 'Competência anterior ao novo arredondamento'; END IF;
  SELECT coalesce(sum((e->>'amount')::numeric),0) INTO prior_credit FROM
   (SELECT i.items FROM public.invoices i WHERE i.owner_id=owner AND i.period_id<p_period ORDER BY i.period_id DESC LIMIT 1) prev
   CROSS JOIN LATERAL jsonb_array_elements(prev.items) e WHERE e->>'code' IN ('rounding','rounding_carry');
  SELECT sum((x.value::text)::numeric) INTO base_total FROM jsonb_each(item) x;
  SELECT sum((e->>'amount')::numeric) INTO total FROM jsonb_array_elements(entries) e;
  IF total IS DISTINCT FROM greatest(base_total-prior_credit,0) OR total IS DISTINCT FROM (bill->>'current_amount')::numeric
   OR (SELECT coalesce(sum((e->>'amount')::numeric),0) FROM jsonb_array_elements(entries) e WHERE e->>'code'='rounding_discount')<>-prior_credit
   OR (SELECT coalesce(sum((e->>'amount')::numeric),0) FROM jsonb_array_elements(entries) e WHERE e->>'code'='rounding_carry')<>greatest(prior_credit-base_total,0)
  THEN RAISE EXCEPTION 'Total da fatura manual incompatível'; END IF;
  END IF;
  IF p.revision_open THEN
   UPDATE public.invoices i SET items=entries,current_amount=total,snapshot=coalesce(bill->'snapshot','{}')||jsonb_build_object('manual_billing',author,'revised_at',issued,'revised_by',auth.uid())||jsonb_strip_nulls(jsonb_build_object('imported_debt_id',i.snapshot->'imported_debt_id'))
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
COMMIT;

-- 0.3.67 · Apenas a administração técnica acessa os recursos reservados.
BEGIN;
CREATE OR REPLACE FUNCTION public.pontal_minha_conta_tecnica()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS (SELECT 1 FROM public.pontal_technical_admins t
   WHERE t.user_id=(SELECT auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.pontal_minha_conta_tecnica() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_minha_conta_tecnica() TO authenticated;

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
COMMIT;

-- Preparação. Não habilita a mora, não grava cobranças e não altera vencimentos.
begin;
create schema if not exists pontal_mora;
revoke all on schema pontal_mora from public,anon,authenticated;
create table if not exists pontal_mora.regra(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 approved_on date, approval_ref text,
 check(not enabled or (approved_on is not null and approved_on<=date '2027-01-20'
   and nullif(btrim(approval_ref),'') is not null))
);
insert into pontal_mora.regra(singleton) values(true) on conflict do nothing;
create table if not exists pontal_mora.ipca(
 month date primary key check(extract(day from month)=1 and month>=date '2027-01-01'),
 bp integer not null check(bp between -2000 and 2000),
 captured_at timestamptz not null default now(),
 available_on date not null check(available_on>=(month+interval '1 month')::date)
);
create table if not exists pontal_mora.sync(
 singleton boolean primary key default true check(singleton),
 request_id bigint, requested_at timestamptz, target date,
 status text not null default 'waiting' check(status in ('waiting','pending','ok','failed'))
);
insert into pontal_mora.sync(singleton) values(true) on conflict do nothing;
revoke all on all tables in schema pontal_mora from public,anon,authenticated;
alter table pontal_mora.regra enable row level security;
alter table pontal_mora.ipca enable row level security;
alter table pontal_mora.sync enable row level security;

-- A aplicação recebe apenas a regra, a data de Brasília e a série pública disponível.
create or replace function public.pontal_late_terms() returns jsonb
 language sql security definer stable set search_path='' as $$
 with d as (select (now() at time zone 'America/Sao_Paulo')::date as today)
 select jsonb_build_object('version',1,'today',d.today,'enabled',r.enabled and d.today>date '2027-01-20',
  'scheduled',r.enabled and d.today<=date '2027-01-20',
  'sync',s.status,'rates',coalesce((
   select jsonb_agg(jsonb_build_object('month',to_char(i.month,'YYYY-MM'),'bp',i.bp,
    'available_on',i.available_on) order by i.month)
   from pontal_mora.ipca i where i.available_on<=d.today
  ),'[]'::jsonb))
 from pontal_mora.regra r cross join d cross join pontal_mora.sync s
$$;
revoke all on function public.pontal_late_terms() from public,anon;
grant execute on function public.pontal_late_terms() to authenticated;
do $$ begin
 if exists(select from pg_roles where rolname='service_role') then
  grant execute on function public.pontal_late_terms() to service_role;
 end if;
end $$;

-- IBGE, agregado 1737, variável 63, Brasil. Um mês por vez, sem saltar lacunas.
-- Não envia ao IBGE identificadores, saldos ou dados de pessoas.
create or replace function pontal_mora.accept_index(doc jsonb, target date, observed date)
 returns boolean language plpgsql set search_path='' as $$
declare serie jsonb; raw text; rate integer; prev date;
begin
 if target is null or observed is null or target<date '2027-01-01' or extract(day from target)<>1
   or observed<(target+interval '1 month')::date then return false; end if;
 -- Cabeçalho e uma linha do SIDRA. A ausência de linha nunca equivale a IPCA zero.
 if jsonb_typeof(doc) is distinct from 'array' or jsonb_array_length(doc)<>2 then return false; end if;
 serie:=doc->1;
 if serie->>'NC' is distinct from '1' or serie->>'D1C' is distinct from '1'
   or serie->>'MN' is distinct from '%' or serie->>'D2C' is distinct from '63'
   or serie->>'D3C' is distinct from to_char(target,'YYYYMM') then return false; end if;
 raw:=serie->>'V';
 if raw is null or raw!~'^[+-]?[0-9]{1,2}([.][0-9]{1,2})?$' then return false; end if;
 rate:=(raw::numeric*100)::integer;
 if abs(rate)>2000 then return false; end if;
 if exists(select from pontal_mora.ipca where month=target) then
  return exists(select from pontal_mora.ipca where month=target and bp=rate);
 end if;
 select available_on into prev from pontal_mora.ipca where month=(target-interval '1 month')::date;
 if target>date '2027-01-01' and (prev is null or prev>observed+1) then return false; end if;
 -- O primeiro dia civil completo após a coleta evita mudança de valores no meio do dia.
 insert into pontal_mora.ipca(month,bp,available_on) values(target,rate,observed+1);
 return true;
end $$;

create or replace function pontal_mora.sync_ibge() returns void
 language plpgsql security definer set search_path='' as $$
declare s pontal_mora.sync; d date:=(now() at time zone 'America/Sao_Paulo')::date;
 m date; res record; ok boolean:=false; req bigint;
begin
 if d<date '2027-02-01' or not (select enabled from pontal_mora.regra) then return; end if;
 select * into s from pontal_mora.sync where singleton for update;
 if s.request_id is not null then
  select status_code,content into res from net._http_response where id=s.request_id;
  if not found and now()-s.requested_at<interval '10 minutes' then return; end if;
  if res.status_code=200 then
   begin
    ok:=pontal_mora.accept_index(res.content::jsonb,s.target,d);
   exception when data_exception then ok:=false;
   end;
  end if;
  update pontal_mora.sync set request_id=null,status=case when ok then 'ok'
    when d<s.target+interval '1 month 16 days' then 'waiting' else 'failed' end;
  if not ok and now()-s.requested_at<interval '12 hours' then return; end if;
 end if;
 select coalesce((max(month)+interval '1 month')::date,date '2027-01-01') into m from pontal_mora.ipca;
 if m>=date_trunc('month',d)::date or (s.requested_at is not null and s.target=m
   and now()-s.requested_at<interval '12 hours') then return; end if;
 select net.http_get(url:='https://apisidra.ibge.gov.br/values/t/1737/n1/all/v/63/p/'||
  to_char(m,'YYYYMM')||'?formato=json',timeout_milliseconds:=15000) into req;
 update pontal_mora.sync set request_id=req,requested_at=now(),target=m,status='pending';
end $$;
revoke all on all functions in schema pontal_mora from public,anon,authenticated;

-- Uma versão antiga não pode registrar um Pix sem a data da composição vigente.
create or replace function pontal_mora.validate_request() returns trigger
 language plpgsql security definer set search_path='' as $$
declare d date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 if d>date '2027-01-20' and (select enabled from pontal_mora.regra) and
  exists(select from jsonb_array_elements(new.lines) item where item->>'as_of' is distinct from d::text
    or item->>'terms_version' is distinct from '1')
 then raise exception 'Atualize as faturas e confira o saldo de hoje antes de gerar o Pix.'; end if;
 return new;
end $$;
revoke all on function pontal_mora.validate_request() from public,anon,authenticated;
drop trigger if exists check_late_request on public.payment_requests;
create trigger check_late_request before insert on public.payment_requests for each row execute function pontal_mora.validate_request();

-- Coleta e leitura assíncrona, às 10h10 e 10h15 de Brasília, com reconsulta diária.
do $$
begin
 if to_regnamespace('cron') is not null and to_regnamespace('net') is not null then
  perform cron.schedule('pontal-ipca-190','10,15 13 * * *','select pontal_mora.sync_ibge()');
 else
  raise notice 'A atualização automática do IPCA requer pg_cron e pg_net antes da ativação.';
 end if;
end $$;
commit;

-- Acerto pelo crédito confirmado. Preserva a vigência, os índices e as faturas existentes.
begin;

CREATE OR REPLACE FUNCTION public.pontal_late_terms()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 with d as (select (now() at time zone 'America/Sao_Paulo')::date as today)
 select jsonb_build_object('version',2,'today',d.today,'enabled',r.enabled and d.today>date '2027-01-20',
  'scheduled',r.enabled and d.today<=date '2027-01-20',
  'sync',s.status,'rates',coalesce((
   select jsonb_agg(jsonb_build_object('month',to_char(i.month,'YYYY-MM'),'bp',i.bp,
    'available_on',i.available_on) order by i.month)
   from pontal_mora.ipca i where i.available_on<=d.today
  ),'[]'::jsonb))
 from pontal_mora.regra r cross join d cross join pontal_mora.sync s
$function$
;

create or replace function pontal_mora.validate_request() returns trigger
language plpgsql security definer set search_path='' as $$
declare d date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 if (select enabled from pontal_mora.regra) and exists(
   select from jsonb_array_elements(new.lines) item
   where (d>date '2027-01-20' or item ? 'pay_on') and (
   item->>'as_of' is distinct from d::text or item->>'terms_version' is distinct from '2'
   or item->>'pay_on' is null or (item->>'pay_on')::date<d
   or item->>'pay_on' is distinct from new.lines->0->>'pay_on'
   or (item?'late' and item->'late'->>'as_of' is distinct from item->>'pay_on')))
 then raise exception 'Atualize as faturas e confira a data prevista do Pix.';end if;
 return new;
end $$;

-- Um mesmo QR pode gerar vários depósitos. O identificador do banco pertence à baixa,
-- fica fora da fatura e é comparado dentro da mesma transação, inclusive no WhatsApp.
create table if not exists pontal_mora.pix_recebido(
 bank_id text primary key check(bank_id ~ '^[A-Za-z0-9]{32}$'),
 payment_id uuid not null unique references public.payments(id)
);
alter table pontal_mora.pix_recebido enable row level security;
revoke all on pontal_mora.pix_recebido from public,anon,authenticated;
create or replace function public.pontal_payment_with_id(p_bank_id text,p_event text,p_id uuid,p_owner uuid,
 p_date date,p_amount numeric,p_method text,p_reference text,p_targets text[],p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Acesso administrativo necessário' using errcode='42501';end if;
 if p_method is distinct from 'pix' or p_bank_id is null or p_bank_id !~ '^[A-Za-z0-9]{32}$'
 then raise exception 'Confira o ID da transação Pix';end if;
 perform pg_advisory_xact_lock(175471,31);
 if exists(select from pontal_mora.pix_recebido where (bank_id=p_bank_id or payment_id=p_id)
           and (bank_id<>p_bank_id or payment_id<>p_id))
 then raise exception 'Pix já registrado. Confira o extrato e o recebimento anterior.';end if;
 if p_event is null then
  result:=public.pontal_record_payment(p_id,p_owner,p_date,p_amount,p_method,p_reference,p_targets,p_request);
 else
  result:=public.pontal_record_wa_payment(p_event,p_id,p_owner,p_date,p_amount,p_method,p_reference,p_targets,p_request);
 end if;
 insert into pontal_mora.pix_recebido(bank_id,payment_id) values(p_bank_id,p_id) on conflict do nothing;
 return result;
end $$;
revoke all on function public.pontal_payment_with_id(text,text,uuid,uuid,date,numeric,text,text,text[],uuid) from public,anon;
grant execute on function public.pontal_payment_with_id(text,text,uuid,uuid,date,numeric,text,text,text[],uuid) to authenticated;

-- As rubricas têm origem rastreável. Antes de gravar, conferir o que já foi faturado
-- para a mesma baixa, inclusive diferenças negativas de estornos posteriores.
create or replace function pontal_mora.check_items() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 codes text[]:=array['lateFine','lateInterest','lateIPCA'];
 item jsonb; src jsonb; prior numeric; lines jsonb; old_lines jsonb;
begin
 select coalesce(jsonb_agg(x order by x->>'code'),'[]') into lines from jsonb_array_elements(new.items) x where x->>'code'=any(codes);
 if tg_op='UPDATE' then
  select coalesce(jsonb_agg(x order by x->>'code'),'[]') into old_lines from jsonb_array_elements(old.items) x where x->>'code'=any(codes);
  if old_lines<>lines then raise exception 'Preserve os encargos da fatura emitida';end if;
  return new;
 end if;
 if lines='[]'::jsonb then return new;end if;
 if new.period_id<'2027-01' or not coalesce((public.pontal_late_terms()->>'enabled')::boolean,false)
    or exists(select from jsonb_array_elements(lines) x group by x->>'code' having count(*)>1)
 then raise exception 'Encargos fora da vigência ou repetidos';end if;
 for item in select * from jsonb_array_elements(lines) loop
  if jsonb_typeof(item->'sources') is distinct from 'array'
    or (select sum((v->>'amount')::numeric) from jsonb_array_elements(item->'sources') v) is distinct from (item->>'amount')::numeric
    or exists(select from jsonb_array_elements(item->'sources') v group by v->>'debt_id',v->>'payment_id' having count(*)>1)
  then raise exception 'Confira a origem dos encargos';end if;
  for src in select * from jsonb_array_elements(item->'sources') loop
   if not exists(select from public.payments p where p.owner_id=new.owner_id and p.id::text=src->>'payment_id'
     and p.paid_at::text=src->>'paid_at' and p.paid_at>date '2027-01-20')
    or not public.pontal_check_debt_targets(new.owner_id,array[src->>'debt_id'])
    or jsonb_typeof(src->'amount') is distinct from 'number'
    or round((src->>'amount')::numeric,2)<>(src->>'amount')::numeric
   then raise exception 'Baixa ou fatura de origem incompatível';end if;
   select coalesce(sum((s->>'amount')::numeric),0) into prior from public.invoices i
    cross join lateral jsonb_array_elements(i.items) x
    cross join lateral jsonb_array_elements(case when x->>'code'=item->>'code' then x->'sources' else '[]'::jsonb end) s
    where i.owner_id=new.owner_id and i.period_id<new.period_id and s->>'debt_id'=src->>'debt_id'
      and s->>'payment_id'=src->>'payment_id';
   if prior is distinct from (src->>'prior_amount')::numeric then raise exception 'Encargos já alterados. Atualize a planilha.';end if;
  end loop;
 end loop;
 return new;
end $$;
revoke all on all functions in schema pontal_mora from public,anon,authenticated;
drop trigger if exists pontal_check_late_items on public.invoices;
create trigger pontal_check_late_items before insert or update of items on public.invoices
for each row execute function pontal_mora.check_items();

do $migration$
declare original text; changed text; f regprocedure;
begin
 original:=pg_get_functiondef('public.pontal_close_manual_month(text,jsonb,jsonb,jsonb)'::regprocedure);
 if position('lateFine' in original)=0 then
  changed:=replace(original,$a$'rounding_previous','rounding_deferred']$a$,$b$'rounding_previous','rounding_deferred','lateFine','lateInterest','lateIPCA']$b$);
  if changed=original then raise exception 'Confira as rubricas do fechamento manual';end if;
  execute changed;
 end if;
 original:=pg_get_functiondef('public.pontal_council_audit_source(jsonb,text)'::regprocedure);
 if position('pontal_late_terms' in original)=0 then
  changed:=replace(original,$a$jsonb_build_object('roundMonthlyInvoices',true)||jsonb_object_agg$a$,
    $b$jsonb_build_object('roundMonthlyInvoices',true,'late_fees',public.pontal_late_terms())||jsonb_object_agg$b$);
  if changed=original then raise exception 'Confira a origem da revisão fiscal';end if;
  execute changed;
 end if;
 -- Instalações sem integração de mensagens não têm as funções abaixo.
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on p.pronamespace=n.oid
    where n.nspname='pontal_wa' and p.proname in ('source','noon_source','dec18_source') loop
  original:=pg_get_functiondef(f);
  if position('lateFine' in original)>0 then continue;end if;
  changed:=replace(original,'i.issued_at,i.due_date,i.current_amount',
   $b$i.issued_at,i.due_date,(select coalesce(jsonb_agg(jsonb_build_object('code',v->>'code','amount',v->'amount')),'[]'::jsonb)
     from jsonb_array_elements(i.items) v where v->>'code' in ('lateFine','lateInterest','lateIPCA','rounding_deferred')) as items,i.current_amount$b$);
  if original=changed then raise exception 'Confira os dados de faturas nos lembretes';end if;
  execute changed;
 end loop;
end $migration$;
commit;

BEGIN;
-- 196. O comprovante continua apontando para o depósito original, que é imutável.
-- A parcela destinada ao investimento sai do razão ordinário na mesma transação.
alter table public.payment_adjustments
 add column if not exists solar_balance_after numeric(14,2),
 add column if not exists solar_quota numeric(14,2);
alter table public.payment_adjustments drop constraint if exists payment_adjustments_kind_check;
alter table public.payment_adjustments add constraint payment_adjustments_kind_check check (
 (kind in ('cancel','refund') and solar_balance_after is null and solar_quota is null) or
 (kind='solar' and solar_balance_after is not null and solar_balance_after>=0 and solar_quota is not null)
);
create unique index if not exists pontal_one_solar_portion
 on public.payment_adjustments(payment_id) where kind='solar';

-- Somente a rotina de recebimento pode criar a parcela vinculada. Não aceitar
-- edições ou estornos avulsos que desfaçam o vínculo entre os dois controles.
create or replace function pontal_private.guard_solar_receipt()
returns trigger language plpgsql security definer set search_path='' as $$
declare a public.payment_adjustments;
begin
 if tg_op<>'INSERT' then
  if old.source_key like 'recebimento:%' or exists(
    select 1 from public.payment_adjustments x where x.kind='solar'
     and (x.id=old.id or 'cancel:'||x.id::text=old.source_key)
  ) then raise exception 'Corrija o recebimento conjunto no Caixa'; end if;
  if tg_op='DELETE' then return old; end if;
 end if;
 if new.source_key like 'recebimento:%' then
  if tg_op<>'INSERT' or new.kind<>'payment' or not exists(
   select 1 from public.payment_adjustments x join public.solar_participants s on s.owner_id=x.owner_id
    where x.kind='solar' and x.id=new.id and x.amount=new.amount and x.effective_on=new.paid_at
     and s.id=new.participant_id and new.source_key='recebimento:'||x.payment_id::text
  ) then raise exception 'Parcela solar sem recebimento correspondente';end if;
 elsif new.source_key like 'cancel:%' then
  select * into a from public.payment_adjustments x where x.kind='solar' and new.source_key='cancel:'||x.id::text;
  if found and (tg_op<>'INSERT' or new.kind<>'reversal' or new.amount<>a.amount or not exists(
    select 1 from public.payment_adjustments c join public.solar_transactions t on t.id=a.id
     where c.payment_id=a.payment_id and c.kind='cancel' and c.id=new.id and t.participant_id=new.participant_id
      and c.effective_on=new.paid_at
  )) then raise exception 'Cancele o recebimento conjunto no Caixa';end if;
 end if;
 return new;
end$$;
revoke all on function pontal_private.guard_solar_receipt() from public,anon,authenticated;
drop trigger if exists pontal_linked_solar_guard on public.solar_transactions;
create trigger pontal_linked_solar_guard before insert or update or delete on public.solar_transactions
 for each row execute function pontal_private.guard_solar_receipt();

-- O cancelamento integral do lançamento corrige as duas partes. Devoluções
-- parciais continuam incidindo apenas sobre a parcela ordinária.
create or replace function pontal_private.reverse_linked_solar()
returns trigger language plpgsql security definer set search_path='' as $$
declare link public.payment_adjustments;who uuid;
begin
 select * into link from public.payment_adjustments where payment_id=new.payment_id and kind='solar';
 if not found then return new;end if;
 if exists(select 1 from public.payment_adjustments where payment_id=new.payment_id and kind='refund')
  then raise exception 'Há devolução anterior. Confira o histórico antes de cancelar.';end if;
 select participant_id into strict who from public.solar_transactions where id=link.id;
 insert into public.solar_transactions(id,participant_id,kind,amount,paid_at,reference,source_key)
 values(new.id,who,'reversal',link.amount,new.effective_on,'Cancelamento do recebimento conjunto','cancel:'||link.id::text);
 return new;
end$$;
revoke all on function pontal_private.reverse_linked_solar() from public,anon,authenticated;
drop trigger if exists pontal_reverse_linked_solar on public.payment_adjustments;
create trigger pontal_reverse_linked_solar after insert on public.payment_adjustments
 for each row when (new.kind='cancel') execute function pontal_private.reverse_linked_solar();

-- Uso interno. Não é exposta ao cliente. A regularização de um depósito anterior
-- exige conferência dos saldos e da origem antes da chamada pelo administrador.
create or replace function pontal_private.allocate_solar_receipt(
 p_id uuid,p_participant uuid,p_solar numeric,p_expected numeric,p_actor uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare dep public.payments; solar public.solar_participants; portion uuid:=gen_random_uuid();
 quota numeric; owed numeric; balance_after numeric;
begin
 perform pg_advisory_xact_lock(175471,31);
 select * into strict dep from public.payments where id=p_id for update;
 if p_actor is null or not exists(select from public.app_admins where user_id=p_actor)
  then raise exception 'Acesso administrativo necessário' using errcode='42501';end if;
 if p_solar is null or p_solar<=0 or p_solar>=dep.amount or p_solar<>round(p_solar,2)
    or p_expected is null or dep.paid_at>(now() at time zone 'America/Sao_Paulo')::date
  then raise exception 'Confira o total recebido e a parcela de energia solar';end if;
 if exists(select from public.payment_adjustments where payment_id=p_id)
   or exists(select from public.historical_payment_links where payment_id=p_id)
  then raise exception 'Recebimento já destinado ou ajustado';end if;
 select * into solar from public.solar_participants where id=p_participant and owner_id=dep.owner_id for update;
 if not found then raise exception 'A cota não pertence a este titular';end if;
 lock table public.solar_transactions in share row exclusive mode;
 select solar.quota+coalesce(sum(t.amount) filter(where t.kind='adjustment'),0),
  solar.quota+coalesce(sum(case when t.kind='payment' then -t.amount else t.amount end),0)
 into quota,owed from public.solar_transactions t where t.participant_id=solar.id;
 if owed is distinct from p_expected or owed<p_solar then
  raise exception 'O saldo solar mudou. Atualize e confira o recebimento.';end if;
 balance_after:=owed-p_solar;
 insert into public.payment_adjustments(id,payment_id,owner_id,kind,amount,effective_on,reason,reference,created_by,solar_balance_after,solar_quota)
 values(portion,p_id,dep.owner_id,'solar',p_solar,dep.paid_at,'Destinação à cota de energia solar','Recebimento conjunto',p_actor,balance_after,quota);
 insert into public.solar_transactions(id,participant_id,kind,amount,paid_at,reference,source_key)
 values(portion,solar.id,'payment',p_solar,dep.paid_at,'Parcela do recebimento conjunto','recebimento:'||p_id::text);
 return jsonb_build_object('ok',true,'solar',p_solar,'solar_balance_after',balance_after,'ordinary',dep.amount-p_solar);
end$$;
revoke all on function pontal_private.allocate_solar_receipt(uuid,uuid,numeric,numeric,uuid) from public,anon,authenticated;

-- O registro administrativo reutiliza os controles de referência bancária,
-- comprovante, solicitação de Pix, duplicidade, titular e faturas.
create or replace function public.pontal_record_split_payment(
 p_id uuid,p_owner uuid,p_date date,p_amount numeric,p_method text,p_reference text,
 p_targets text[],p_request uuid,p_bank_id text,p_event text,
 p_participant uuid,p_solar numeric,p_expected numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare was_recorded boolean; prior public.payment_adjustments; actor uuid:=auth.uid();
begin
 if actor is null or not public.is_admin() then raise exception 'Acesso administrativo necessário' using errcode='42501';end if;
 perform pg_advisory_xact_lock(175471,31);
 select exists(select from public.payments where id=p_id) into was_recorded;
 if was_recorded then
  select * into prior from public.payment_adjustments where payment_id=p_id and kind='solar';
  if not found or prior.amount is distinct from p_solar or prior.owner_id is distinct from p_owner or
    not exists(select from public.solar_transactions where id=prior.id and participant_id=p_participant)
    or exists(select from public.payment_adjustments where payment_id=p_id and kind='cancel')
   then raise exception 'Este recebimento já foi registrado. Confira o histórico.';end if;
 end if;
 if p_bank_id is not null then
  perform public.pontal_payment_with_id(p_bank_id,p_event,p_id,p_owner,p_date,p_amount,p_method,p_reference,p_targets,p_request);
 elsif p_event is not null then
  perform public.pontal_record_wa_payment(p_event,p_id,p_owner,p_date,p_amount,p_method,p_reference,p_targets,p_request);
 else
  perform public.pontal_record_payment(p_id,p_owner,p_date,p_amount,p_method,p_reference,p_targets,p_request);
 end if;
 if was_recorded then return jsonb_build_object('ok',true,'already_recorded',true);end if;
 return pontal_private.allocate_solar_receipt(p_id,p_participant,p_solar,p_expected,actor);
end$$;
revoke all on function public.pontal_record_split_payment(uuid,uuid,date,numeric,text,text,text[],uuid,text,text,uuid,numeric,numeric) from public,anon,authenticated;
grant execute on function public.pontal_record_split_payment(uuid,uuid,date,numeric,text,text,text[],uuid,text,text,uuid,numeric,numeric) to authenticated;
COMMIT;

BEGIN;
-- 199. Apenas cópias temporárias que o dono escolheu compartilhar.
-- Nomes e marcações de pesca ficam exclusivamente no aparelho.
CREATE TABLE IF NOT EXISTS pontal_ronda.navigation_tracks (
 plan_id uuid PRIMARY KEY REFERENCES pontal_ronda.navigation_plans(id) ON DELETE CASCADE,
 mode text NOT NULL CHECK (mode IN ('live','late','off')),
 source_id uuid,
 total integer NOT NULL DEFAULT 0,
 last_ms bigint NOT NULL DEFAULT 0,
 last_segment integer NOT NULL DEFAULT 0,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS pontal_ronda.navigation_track_chunks (
 plan_id uuid NOT NULL REFERENCES pontal_ronda.navigation_tracks(plan_id) ON DELETE CASCADE,
 first_idx integer NOT NULL,
 samples jsonb NOT NULL,
 PRIMARY KEY(plan_id,first_idx)
);
ALTER TABLE pontal_ronda.navigation_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_ronda.navigation_track_chunks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_ronda.navigation_tracks,pontal_ronda.navigation_track_chunks FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_navigation_track_sync(
 p_id uuid,p_mode text,p_source uuid,p_offset integer,p_points jsonb
) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 uid uuid:=auth.uid();
 plan pontal_ronda.navigation_plans%ROWTYPE;
 track pontal_ronda.navigation_tracks%ROWTYPE;
 sample jsonb;
 t numeric;
 seg numeric;
 count_new integer;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Entre novamente no aplicativo.'; END IF;
 SELECT * INTO plan FROM pontal_ronda.navigation_plans
 WHERE id=p_id AND user_id=uid AND returned_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Plano de navegação indisponível.'; END IF;

 -- A revogação pode vir de outro aparelho. Impede reenvio de filas antigas.
 IF p_mode='off' THEN
  DELETE FROM pontal_ronda.navigation_tracks WHERE plan_id=p_id;
  INSERT INTO pontal_ronda.navigation_tracks(plan_id,mode) VALUES(p_id,'off');
  RETURN 0;
 END IF;
 IF public.pontal_can_refer_professionals() IS NOT TRUE OR pontal_ronda.navigation_resident(uid) IS NOT TRUE
  OR plan.expected_at + interval '24 hours' <= now()
  OR NOT EXISTS (SELECT FROM pontal_ronda.navigation_recipients r WHERE r.plan_id=p_id
    AND r.user_id<>uid AND pontal_ronda.navigation_resident(r.user_id))
 THEN RAISE EXCEPTION 'Compartilhamento indisponível para este plano.'; END IF;
 IF p_mode IS NULL OR p_mode NOT IN ('live','late') OR p_source IS NULL OR p_offset IS NULL OR p_offset<0
  OR jsonb_typeof(p_points) IS DISTINCT FROM 'array' OR pg_column_size(p_points)>65536
 THEN RAISE EXCEPTION 'Lote de posições inválido.'; END IF;
 count_new:=jsonb_array_length(p_points);
 IF count_new NOT BETWEEN 1 AND 180 THEN RAISE EXCEPTION 'Quantidade inválida.'; END IF;
 INSERT INTO pontal_ronda.navigation_tracks(plan_id,mode,source_id) VALUES(p_id,p_mode,p_source)
 ON CONFLICT (plan_id) DO NOTHING;
 SELECT * INTO track FROM pontal_ronda.navigation_tracks WHERE plan_id=p_id;
 IF track.mode<>p_mode OR track.source_id IS DISTINCT FROM p_source
 THEN RAISE EXCEPTION 'Compartilhamento encerrado ou iniciado em outro aparelho.'; END IF;
 IF p_offset<>track.total THEN
  IF EXISTS (SELECT FROM pontal_ronda.navigation_track_chunks c WHERE c.plan_id=p_id
   AND c.first_idx=p_offset AND c.samples=p_points) THEN RETURN p_offset+count_new; END IF;
  RAISE EXCEPTION 'Sequência da trilha inválida.';
 END IF;
 IF track.total+count_new>40000 THEN RAISE EXCEPTION 'Limite de posições compartilhadas atingido.'; END IF;

 -- [instante em ms, latitude, longitude, precisão em metros, trecho]
 FOR sample IN SELECT value FROM jsonb_array_elements(p_points) LOOP
  IF jsonb_typeof(sample)<>'array' OR jsonb_array_length(sample)<>5 OR EXISTS (
    SELECT FROM jsonb_array_elements(sample) v WHERE jsonb_typeof(v)<>'number' OR length(v::text)>20)
  THEN RAISE EXCEPTION 'Formato de posição inválido.'; END IF;
  t:=(sample->>0)::numeric;
  seg:=(sample->>4)::numeric;
  IF trunc(t)<>t OR t<=track.last_ms OR t<extract(epoch FROM plan.departed_at)*1000-60000
    OR t>extract(epoch FROM now())*1000+60000 OR abs((sample->>1)::numeric)>90
    OR abs((sample->>2)::numeric)>180 OR (sample->>3)::numeric NOT BETWEEN 0 AND 40
    OR trunc(seg)<>seg OR seg NOT BETWEEN track.last_segment AND 1000000
  THEN RAISE EXCEPTION 'Posição inválida ou fora do passeio.'; END IF;
  track.last_ms:=t;
  track.last_segment:=seg;
 END LOOP;
 INSERT INTO pontal_ronda.navigation_track_chunks(plan_id,first_idx,samples) VALUES(p_id,p_offset,p_points);
 UPDATE pontal_ronda.navigation_tracks SET total=total+count_new,last_ms=track.last_ms,
  last_segment=track.last_segment,updated_at=now() WHERE plan_id=p_id;
 RETURN p_offset+count_new;
END $$;

CREATE OR REPLACE FUNCTION public.pontal_navigation_tracks(p_after jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object(
  'id',n.id,'mine',n.user_id=auth.uid(),'mode',t.mode,'vessel',n.vessel,'owner',p.full_name,
  'total',t.total,'updated_at',t.updated_at,'expires_at',n.expected_at+interval '24 hours',
  'chunks',CASE WHEN n.user_id=auth.uid() THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(c.samples ORDER BY c.first_idx) FROM pontal_ronda.navigation_track_chunks c
    WHERE c.plan_id=t.plan_id AND c.first_idx>=CASE WHEN (p_after->>n.id::text) ~ '^[0-9]{1,5}$'
      THEN (p_after->>n.id::text)::integer ELSE 0 END
  ),'[]'::jsonb) END) ORDER BY n.departed_at DESC),'[]'::jsonb)
 FROM pontal_ronda.navigation_tracks t JOIN pontal_ronda.navigation_plans n ON n.id=t.plan_id
 LEFT JOIN public.pontal_personal_profiles p ON p.user_id=n.user_id
 WHERE n.returned_at IS NULL AND n.expected_at+interval '24 hours'>now()
 AND auth.uid() IS NOT NULL AND public.pontal_can_refer_professionals() IS TRUE
 AND pontal_ronda.navigation_resident(auth.uid()) AND pontal_ronda.navigation_resident(n.user_id)
 AND (n.user_id=auth.uid() OR (
   (t.mode='live' OR (t.mode='late' AND now()>=n.expected_at))
   AND EXISTS(SELECT FROM pontal_ronda.navigation_recipients r WHERE r.plan_id=t.plan_id AND r.user_id=auth.uid())
 ));
$$;
REVOKE ALL ON FUNCTION public.pontal_navigation_track_sync(uuid,text,uuid,integer,jsonb),public.pontal_navigation_tracks(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pontal_navigation_track_sync(uuid,text,uuid,integer,jsonb),public.pontal_navigation_tracks(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION pontal_ronda.navigation_forget_track() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 DELETE FROM pontal_ronda.navigation_tracks WHERE plan_id=NEW.id;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION pontal_ronda.navigation_forget_track() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS navigation_forget_track ON pontal_ronda.navigation_plans;
CREATE TRIGGER navigation_forget_track AFTER UPDATE OF returned_at ON pontal_ronda.navigation_plans
 FOR EACH ROW WHEN (NEW.returned_at IS NOT NULL) EXECUTE FUNCTION pontal_ronda.navigation_forget_track();

-- A consulta expira imediatamente pelo relógio do servidor, mesmo sem agendador.
DO $$
BEGIN
 IF EXISTS (SELECT FROM pg_extension WHERE extname='pg_cron') THEN
  PERFORM cron.schedule('pontal-expira-trilhas-199','12 * * * *',
    $job$DELETE FROM pontal_ronda.navigation_tracks t USING pontal_ronda.navigation_plans n
    WHERE n.id=t.plan_id AND (n.returned_at IS NOT NULL OR n.expected_at+interval '24 hours'<=now())$job$);
 END IF;
END $$;
NOTIFY pgrst, 'reload schema';
COMMIT;

BEGIN;
-- 201. Uma posição é uma pergunta em aberto. Não é medidor, ausência nem consumo.
-- O mesmo UUID acompanha os dois aparelhos até a confirmação ou o reenvio.
CREATE TABLE IF NOT EXISTS pontal_ronda.field_slots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 period_id text NOT NULL REFERENCES pontal_ronda.rounds(period_id),
 lot_id uuid NOT NULL REFERENCES public.lots(id),
 lot_number text NOT NULL,
 lot_ids uuid[] NOT NULL,
 owner_id uuid NOT NULL REFERENCES public.owners(id),
 kind text NOT NULL CHECK (kind IN ('water','energy')),
 UNIQUE(period_id,lot_id,kind)
);
CREATE INDEX IF NOT EXISTS field_slots_owner ON pontal_ronda.field_slots(owner_id);
CREATE INDEX IF NOT EXISTS field_slots_lot ON pontal_ronda.field_slots(lot_id);
ALTER TABLE pontal_ronda.field_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_ronda.field_slots FROM PUBLIC,anon,authenticated;

-- Só as três entradas validadas têm permissão de execução. O esquema de dados
-- continua fechado. Os pontos públicos da API rodam com os direitos do chamador.
CREATE SCHEMA IF NOT EXISTS pontal_campo;
REVOKE ALL ON SCHEMA pontal_campo FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA pontal_campo TO authenticated;
-- Uma unidade de coleta por responsável único. O primeiro ID serve apenas de
-- referência de vínculo. O nome e a lista completa de lotes ficam na ronda.
-- Vínculos ambíguos nunca são combinados e aparelhos físicos já cadastrados
-- não são descartados, mesmo que haja mais de um do mesmo tipo.
CREATE OR REPLACE FUNCTION pontal_campo.grupos()
RETURNS TABLE(lot_id uuid,lot_ids uuid[],lot_number text,owner_id uuid)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 WITH locais AS (
  SELECT l.id,l.number,substring(l.number FROM '^[0-9]+')::numeric AS ordem,
   CASE WHEN cardinality(v.ids)=1 THEN v.ids[1] END AS titular
  FROM public.lots l CROSS JOIN LATERAL (
   SELECT array_agg(o.id) AS ids FROM public.owners o WHERE o.active AND (o.id=l.owner_id OR
    EXISTS(SELECT FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id=o.id))
  ) v
 )
 SELECT (array_agg(id ORDER BY ordem,number,id))[1],array_agg(id ORDER BY ordem,number,id),
  string_agg(number,'/' ORDER BY ordem,number,id),titular
 FROM locais GROUP BY titular,CASE WHEN titular IS NULL THEN id END;
$$;
REVOKE ALL ON FUNCTION pontal_campo.grupos() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION pontal_campo.abrir(p_period text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL OR pontal_ronda.manager() IS NOT TRUE THEN
  RAISE EXCEPTION 'Só a administração pode abrir a ronda.' USING ERRCODE='42501';
 END IF;
 PERFORM pg_advisory_xact_lock(175471,41);
 PERFORM 1 FROM public.periods WHERE id=p_period AND status='draft' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Selecione um mês em rascunho.'; END IF;
 IF pontal_ronda.manager() IS NOT TRUE THEN RAISE EXCEPTION 'Acesso encerrado.' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT FROM pontal_ronda.rounds r JOIN public.periods p ON p.id=r.period_id
   WHERE r.period_id<>p_period AND p.status='draft' AND r.applied_at IS NULL)
 THEN RAISE EXCEPTION 'Já existe uma ronda aberta. Confira o mês antes de continuar.'; END IF;
 IF EXISTS(SELECT FROM pontal_ronda.rounds WHERE period_id=p_period) THEN
  IF EXISTS(SELECT FROM pontal_ronda.rounds WHERE period_id=p_period AND applied_at IS NULL AND published_at IS NULL)
   THEN RETURN jsonb_build_object('period',p_period); END IF;
  RAISE EXCEPTION 'A ronda deste mês já foi encerrada.';
 END IF;
 IF EXISTS(SELECT FROM (VALUES ('general'),('pump'),('caretaker_water'),('caretaker_energy')) AS k(kind)
  WHERE NOT EXISTS(SELECT FROM pontal_ronda.meters m WHERE m.kind=k.kind AND
   (m.status='active' OR (k.kind<>'general' AND m.status='absent'))))
 THEN RAISE EXCEPTION 'Confira os medidores comuns em Medidores.'; END IF;
 -- Um vínculo ambíguo exige que a gestão escolha o responsável. Nunca adivinhar.
 IF EXISTS(SELECT FROM pontal_campo.grupos() g CROSS JOIN (VALUES ('water'),('energy')) k(kind)
  WHERE g.owner_id IS NULL AND NOT EXISTS(SELECT FROM pontal_ronda.meters m WHERE m.lot_id=ANY(g.lot_ids)
   AND m.kind=k.kind AND m.status IN ('active','absent')))
 THEN RAISE EXCEPTION 'Confira em Medidores os lotes sem responsável único antes de abrir a ronda.'; END IF;
 INSERT INTO pontal_ronda.rounds(period_id,opened_by) VALUES(p_period,auth.uid());
 INSERT INTO pontal_ronda.targets(period_id,meter_id,lot_id,lot_number,owner_id,kind,label,spoken_name,code)
  SELECT p_period,m.id,m.lot_id,g.lot_number,m.owner_id,m.kind,m.label,m.spoken_name,m.code
  FROM pontal_ronda.meters m LEFT JOIN pontal_campo.grupos() g ON m.lot_id=ANY(g.lot_ids) WHERE m.status='active';
 INSERT INTO pontal_ronda.field_slots(period_id,lot_id,lot_number,lot_ids,owner_id,kind)
  SELECT p_period,g.lot_id,g.lot_number,g.lot_ids,g.owner_id,k.kind
  FROM pontal_campo.grupos() g CROSS JOIN (VALUES('water'),('energy')) k(kind)
  WHERE NOT EXISTS (SELECT FROM pontal_ronda.meters m WHERE m.lot_id=ANY(g.lot_ids) AND m.kind=k.kind
   AND m.status IN ('active','absent'));
 RETURN jsonb_build_object('period',p_period);
END $$;

-- A mesma visão mínima é usada na abertura, no retorno da rede e depois de cada envio.
CREATE OR REPLACE FUNCTION pontal_campo.listar()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_feed jsonb; v_slots jsonb;
BEGIN
 IF auth.uid() IS NULL OR (pontal_ronda.manager() OR pontal_ronda.is_caretaker()) IS NOT TRUE
 THEN RAISE EXCEPTION 'Acesso à coleta por lote indisponível.' USING ERRCODE='42501'; END IF;
 v_feed:=public.pontal_ronda_collection_feed();
 SELECT coalesce(jsonb_agg(jsonb_build_object('meter_id',s.id,'lot_number',s.lot_number,
     'kind',s.kind,'pending_slot',true,'label',CASE WHEN cardinality(s.lot_ids)>1 THEN 'Lotes ' ELSE 'Lote ' END||s.lot_number||' · '||
     CASE WHEN s.kind='water' THEN 'Hidrômetro' ELSE 'Medidor de energia' END)), '[]'::jsonb)
 INTO v_slots FROM pontal_ronda.field_slots s
 WHERE s.period_id=(v_feed->>'period') AND NOT EXISTS(SELECT FROM pontal_ronda.meters m WHERE m.id=s.id);
 RETURN jsonb_set(v_feed,'{targets}',(v_feed->'targets') || v_slots);
END $$;

-- Nenhum nome, titular, lote, código ou valor financeiro é escolhido pelo coletor.
-- Para uma foto, cadastrar e reservar o envio são uma transação. A série continua
-- sendo vinculada somente após o recebimento da imagem da própria conta.
CREATE OR REPLACE FUNCTION pontal_campo.registrar(
 p_period text,p_meter uuid,p_id uuid,p_captured timestamptz,p_offset integer,p_absent boolean DEFAULT false
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 s pontal_ronda.field_slots%ROWTYPE; m pontal_ronda.meters%ROWTYPE;
 v_label text;
BEGIN
 IF auth.uid() IS NULL OR (pontal_ronda.manager() OR pontal_ronda.is_caretaker()) IS NOT TRUE
 THEN RAISE EXCEPTION 'Cadastro em campo não autorizado.' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(175471,41);
 PERFORM 1 FROM public.periods WHERE id=p_period AND status='draft' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Competência indisponível.'; END IF;
 PERFORM 1 FROM pontal_ronda.rounds WHERE period_id=p_period AND applied_at IS NULL AND published_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Ronda encerrada ou indisponível.'; END IF;
 IF (pontal_ronda.manager() OR pontal_ronda.is_caretaker()) IS NOT TRUE
 THEN RAISE EXCEPTION 'Acesso à coleta encerrado.' USING ERRCODE='42501'; END IF;
 SELECT x.* INTO STRICT s FROM pontal_ronda.field_slots x WHERE x.period_id=p_period AND x.id=p_meter;
 PERFORM 1 FROM public.lots l WHERE l.id=ANY(s.lot_ids) ORDER BY l.id FOR SHARE;
 IF NOT EXISTS(SELECT FROM pontal_campo.grupos() g WHERE g.lot_id=s.lot_id AND g.lot_ids=s.lot_ids
   AND g.lot_number=s.lot_number AND g.owner_id=s.owner_id)
 THEN RAISE EXCEPTION 'Os vínculos dos lotes mudaram. Confira com a administração.'; END IF;
 IF p_absent IS NULL OR (p_absent AND (p_id IS NOT NULL OR p_captured IS NOT NULL OR p_offset IS NOT NULL))
   OR (NOT p_absent AND (p_id IS NULL OR p_captured IS NULL OR p_offset IS NULL OR p_offset NOT BETWEEN -840 AND 840))
 THEN RAISE EXCEPTION 'Confira a foto ou a ausência.'; END IF;
 SELECT * INTO m FROM pontal_ronda.meters WHERE id=s.id;
 IF FOUND THEN
  IF m.kind<>s.kind OR m.lot_id IS DISTINCT FROM s.lot_id OR m.status='retired'
   OR (m.status='active' AND m.owner_id IS DISTINCT FROM s.owner_id) OR (m.status='absent') IS DISTINCT FROM p_absent
  THEN RAISE EXCEPTION 'O cadastro mudou. Atualize a ronda e confira o local.'; END IF;
 ELSE
  IF EXISTS(SELECT FROM pontal_ronda.meters WHERE lot_id=ANY(s.lot_ids) AND kind=s.kind AND status IN ('active','absent'))
  THEN RAISE EXCEPTION 'Outro cadastro foi feito para este local. Confira com a administração.'; END IF;
  v_label:=CASE WHEN cardinality(s.lot_ids)>1 THEN 'Lotes ' ELSE 'Lote ' END||s.lot_number||' · '||CASE WHEN s.kind='water' THEN 'Hidrômetro' ELSE 'Medidor de energia' END;
  INSERT INTO pontal_ronda.meters(id,lot_id,owner_id,kind,label,status,code,created_by)
   VALUES(s.id,s.lot_id,CASE WHEN NOT p_absent THEN s.owner_id END,s.kind,v_label,CASE WHEN p_absent THEN 'absent' ELSE 'active' END,
    CASE WHEN NOT p_absent THEN 'PONTAL-'||upper(s.id::text) END,auth.uid()) RETURNING * INTO m;
  IF NOT p_absent THEN
   INSERT INTO pontal_ronda.targets(period_id,meter_id,lot_id,lot_number,owner_id,kind,label,spoken_name,code)
    VALUES(p_period,m.id,s.lot_id,s.lot_number,m.owner_id,m.kind,m.label,m.spoken_name,m.code);
  END IF;
 END IF;
 IF p_absent THEN RETURN jsonb_build_object('absent',true); END IF;
 RETURN public.pontal_ronda_receive(p_id,p_period,p_meter,p_captured,p_offset,false);
EXCEPTION WHEN no_data_found THEN RAISE EXCEPTION 'Local fora da ronda. Confira a lista atualizada.';
END $$;

-- Impede que uma tela antiga crie avulso um aparelho cujo cadastro está reservado na coleta.
CREATE OR REPLACE FUNCTION pontal_ronda.check_field_meter()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT FROM pontal_ronda.field_slots s JOIN pontal_ronda.rounds r USING(period_id)
  WHERE r.applied_at IS NULL AND s.kind=NEW.kind AND NEW.lot_id=ANY(s.lot_ids) AND s.id<>NEW.id)
 THEN RAISE EXCEPTION 'Este ponto já está na ronda. Use Fazer leituras para confirmar o cadastro.'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION pontal_ronda.check_field_meter() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS check_field_meter ON pontal_ronda.meters;
CREATE TRIGGER check_field_meter BEFORE INSERT ON pontal_ronda.meters
 FOR EACH ROW WHEN (NEW.lot_id IS NOT NULL AND NEW.status IN ('active','absent'))
 EXECUTE FUNCTION pontal_ronda.check_field_meter();

-- Nenhum cliente, mesmo antigo, pode aplicar um subconjunto sem resolver as posições.
CREATE OR REPLACE FUNCTION pontal_ronda.check_field_slots()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT FROM pontal_ronda.field_slots s WHERE s.period_id=NEW.period_id AND
  (NOT EXISTS(SELECT FROM pontal_campo.grupos() g WHERE g.lot_ids=s.lot_ids AND g.lot_number=s.lot_number AND g.owner_id=s.owner_id)
   OR NOT EXISTS(SELECT FROM pontal_ronda.meters m WHERE m.id=s.id AND m.lot_id=s.lot_id AND m.kind=s.kind AND
    (m.status='absent' OR (m.status='active' AND EXISTS(SELECT FROM pontal_ronda.targets t
     WHERE t.period_id=s.period_id AND t.meter_id=s.id AND t.kind=s.kind AND t.lot_id=s.lot_id AND t.owner_id=m.owner_id AND t.owner_id=s.owner_id))))))
 THEN RAISE EXCEPTION 'Ainda há posições a conferir na ronda por lote.'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION pontal_ronda.check_field_slots() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS check_field_slots ON pontal_ronda.rounds;
CREATE TRIGGER check_field_slots BEFORE UPDATE OF applied_at ON pontal_ronda.rounds
 FOR EACH ROW WHEN (OLD.applied_at IS NULL AND NEW.applied_at IS NOT NULL) EXECUTE FUNCTION pontal_ronda.check_field_slots();

REVOKE ALL ON FUNCTION pontal_campo.abrir(text),pontal_campo.listar(),
 pontal_campo.registrar(text,uuid,uuid,timestamptz,integer,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION pontal_campo.abrir(text),pontal_campo.listar(),
 pontal_campo.registrar(text,uuid,uuid,timestamptz,integer,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.pontal_ronda_field_open(p_period text)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT pontal_campo.abrir(p_period);
$$;
CREATE OR REPLACE FUNCTION public.pontal_ronda_field_feed()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT pontal_campo.listar();
$$;
CREATE OR REPLACE FUNCTION public.pontal_ronda_field_record(
 p_period text,p_meter uuid,p_id uuid,p_captured timestamptz,p_offset integer,p_absent boolean DEFAULT false
) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT pontal_campo.registrar(p_period,p_meter,p_id,p_captured,p_offset,p_absent);
$$;
REVOKE ALL ON FUNCTION public.pontal_ronda_field_open(text),public.pontal_ronda_field_feed(),
 public.pontal_ronda_field_record(text,uuid,uuid,timestamptz,integer,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_ronda_field_open(text),public.pontal_ronda_field_feed(),
 public.pontal_ronda_field_record(text,uuid,uuid,timestamptz,integer,boolean) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;

-- 0.3.129 · Série do medidor individual confirmada na coleta.
-- A origem continua sendo meters.serial_number. Uma série válida já repetida
-- impede criar o índice. Conferir o cadastro sem escolher um lote arbitrário.
BEGIN;
CREATE OR REPLACE FUNCTION pontal_ronda.serial_key(p_input text)
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT upper(regexp_replace(p_input COLLATE "C",'^[[:space:]]+|[[:space:]]+$','','g'))
$$;
REVOKE ALL ON FUNCTION pontal_ronda.serial_key(text) FROM PUBLIC,anon,authenticated;

CREATE UNIQUE INDEX IF NOT EXISTS ronda_unique_meter_serial_129
 ON pontal_ronda.meters (pontal_ronda.serial_key(serial_number) COLLATE "C")
 WHERE pontal_ronda.serial_key(serial_number) COLLATE "C" ~ '^[A-Z0-9][A-Z0-9._/-]{4,39}$'
 AND pontal_ronda.serial_key(serial_number) ~ '[0-9]';

-- Só os dois identificadores da rota. Série vazia indica cadastro disponível.
-- Um texto legado inválido ou uma série ambígua não serve para reconhecimento.
CREATE OR REPLACE FUNCTION public.pontal_ronda_meter_ids(p_period text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL OR (pontal_ronda.collector() OR pontal_ronda.manager()) IS NOT TRUE THEN
  RAISE EXCEPTION 'Acesso à ronda indisponível.' USING ERRCODE='42501';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pontal_ronda.rounds r JOIN public.periods p ON p.id=r.period_id
  WHERE r.period_id=p_period AND p.status='draft' AND r.applied_at IS NULL AND r.published_at IS NULL)
 THEN RAISE EXCEPTION 'Ronda encerrada ou indisponível.'; END IF;

 RETURN (WITH eligible AS (
  SELECT t.meter_id,pontal_ronda.serial_key(m.serial_number) AS serial
  FROM pontal_ronda.targets t JOIN pontal_ronda.meters m ON m.id=t.meter_id
  WHERE t.period_id=p_period AND t.absence_reason IS NULL AND m.status='active'
   AND t.kind IN ('water','energy') AND m.kind=t.kind AND m.lot_id=t.lot_id
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('meter_id',e.meter_id,'serial_number',e.serial)
   ORDER BY e.meter_id),'[]'::jsonb)
 FROM eligible e WHERE e.serial='' OR (
  e.serial COLLATE "C" ~ '^[A-Z0-9][A-Z0-9._/-]{4,39}$' AND e.serial ~ '[0-9]'
  AND NOT EXISTS(SELECT 1 FROM pontal_ronda.meters m WHERE m.id<>e.meter_id
    AND m.status='active' AND pontal_ronda.serial_key(m.code)=e.serial)
  AND NOT EXISTS(SELECT 1 FROM pontal_ronda.targets t WHERE t.period_id=p_period
    AND t.meter_id<>e.meter_id AND pontal_ronda.serial_key(t.code)=e.serial)
 ));
END $$;

CREATE OR REPLACE FUNCTION public.pontal_ronda_learn_meter(p_period text,p_meter uuid,p_photo uuid,p_serial text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_user uuid:=auth.uid();
 v_serial text:=pontal_ronda.serial_key(p_serial);
 v_existing text;
BEGIN
 IF v_user IS NULL OR (pontal_ronda.collector() OR pontal_ronda.manager()) IS NOT TRUE THEN
  RAISE EXCEPTION 'Acesso à ronda indisponível.' USING ERRCODE='42501';
 END IF;
 IF v_serial IS NULL OR v_serial COLLATE "C" !~ '^[A-Z0-9][A-Z0-9._/-]{4,39}$' OR v_serial !~ '[0-9]' THEN
  RAISE EXCEPTION 'Confira o número de série do medidor.' USING ERRCODE='22023';
 END IF;

 -- Mesma trava de pontal_ronda_manage para cadastro, delegação e abertura.
 -- A transferência bloqueia primeiro a competência e depois a ronda.
 PERFORM pg_advisory_xact_lock(175471,41);
 PERFORM 1 FROM public.periods p WHERE p.id=p_period AND p.status='draft' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Ronda encerrada ou indisponível.'; END IF;
 PERFORM 1 FROM pontal_ronda.rounds r WHERE r.period_id=p_period
  AND r.applied_at IS NULL AND r.published_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Ronda encerrada ou indisponível.'; END IF;
 IF (pontal_ronda.collector() OR pontal_ronda.manager()) IS NOT TRUE THEN
  RAISE EXCEPTION 'Acesso à ronda indisponível.' USING ERRCODE='42501';
 END IF;

 SELECT pontal_ronda.serial_key(m.serial_number) INTO v_existing
 FROM pontal_ronda.targets t
 JOIN pontal_ronda.meters m ON m.id=t.meter_id
 JOIN pontal_ronda.photos f ON f.period_id=t.period_id AND f.meter_id=t.meter_id
 WHERE t.period_id=p_period AND t.meter_id=p_meter AND t.absence_reason IS NULL
  AND t.kind IN ('water','energy') AND m.kind=t.kind AND m.lot_id=t.lot_id AND m.status='active'
  AND f.id=p_photo AND f.captured_by=v_user AND f.received_at IS NOT NULL
  AND f.retired_at IS NULL AND f.deleted_at IS NULL
 FOR UPDATE OF m FOR SHARE OF t,f;
 IF NOT FOUND THEN
  RAISE EXCEPTION 'Confira o medidor e a foto recebida desta conta na ronda.' USING ERRCODE='42501';
 END IF;
 IF v_existing<>'' AND v_existing<>v_serial THEN
  RAISE EXCEPTION 'O medidor já tem outra série cadastrada. Avise a administração.';
 END IF;
 IF EXISTS(SELECT 1 FROM pontal_ronda.meters m WHERE m.id<>p_meter AND
   (pontal_ronda.serial_key(m.serial_number)=v_serial OR (m.status='active' AND pontal_ronda.serial_key(m.code)=v_serial)))
 OR EXISTS(SELECT 1 FROM pontal_ronda.targets t WHERE t.period_id=p_period
   AND t.meter_id<>p_meter AND pontal_ronda.serial_key(t.code)=v_serial)
 THEN RAISE EXCEPTION 'Identificação já usada por outro medidor. Confira a série.' USING ERRCODE='23505'; END IF;

 IF v_existing='' THEN
  UPDATE pontal_ronda.meters SET serial_number=v_serial
   WHERE id=p_meter AND pontal_ronda.serial_key(serial_number)='';
  IF NOT FOUND THEN RAISE EXCEPTION 'Cadastro alterado. Atualize a ronda.'; END IF;
 END IF;
 RETURN jsonb_build_object('meter_id',p_meter,'serial_number',v_serial);
END $$;

REVOKE ALL ON FUNCTION public.pontal_ronda_meter_ids(text),
 public.pontal_ronda_learn_meter(text,uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_ronda_meter_ids(text),
 public.pontal_ronda_learn_meter(text,uuid,uuid,text) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
