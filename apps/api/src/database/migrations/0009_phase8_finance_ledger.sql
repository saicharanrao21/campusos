-- Migration: 0009_phase8_finance_ledger (UP)

UPDATE roles SET permissions = '["org:manage","schools:create","schools:manage","school:setup:manage","campus:setup:manage","users:manage","roles:assign","roles:delegate","audit:read","finance:structures:manage","finance:collection:record","finance:refund:approve","finance:ledger:read","finance:ledger:post","privacy:dsr:approve","platform:impersonation:approve","migration:manage","tenant:export:run","students:read","students:write","students:consent:manage","students:transfer:manage","students:rollover:manage","students:certificates:issue","students:gatepass:manage","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","academics:attendance:mark","academics:attendance:correct_approve","academics:timetable:manage","academics:leave:approve"]'::jsonb WHERE id = 'ROLE-002';
UPDATE roles SET permissions = '["school:setup:manage","campus:setup:manage","users:manage","roles:assign","audit:read","students:read","students:write","students:consent:manage","students:transfer:manage","students:rollover:manage","students:certificates:issue","students:gatepass:manage","migration:manage","tenant:export:run","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","academics:attendance:mark","academics:attendance:correct_approve","academics:timetable:manage","academics:leave:approve","finance:structures:manage","finance:collection:record","finance:refund:approve","finance:ledger:read","finance:ledger:post","communication:send","platform:impersonation:approve"]'::jsonb WHERE id = 'ROLE-004';
UPDATE roles SET permissions = '["students:read","students:health:read","students:safeguarding:read","students:safeguarding:write","students:transfer:manage","students:rollover:manage","students:certificates:issue","admissions:assess","admissions:waitlist","admissions:offer","admissions:report:read","academics:attendance:mark","academics:attendance:correct_approve","academics:timetable:manage","academics:leave:approve","exams:publish","finance:ledger:read","finance:refund:approve"]'::jsonb WHERE id = 'ROLE-006';

CREATE TABLE IF NOT EXISTS fee_heads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'tuition',
  tax_rate_bps integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS fee_heads_school_code_uq ON fee_heads (school_id, code);

CREATE TABLE IF NOT EXISTS fee_structures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  grade_id uuid NOT NULL REFERENCES grades(id) ON DELETE CASCADE,
  name text NOT NULL,
  total_annual_paise integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fee_installments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  fee_structure_id uuid NOT NULL REFERENCES fee_structures(id) ON DELETE CASCADE,
  fee_head_id uuid NOT NULL REFERENCES fee_heads(id) ON DELETE RESTRICT,
  installment_name text NOT NULL,
  due_date text NOT NULL,
  amount_paise integer NOT NULL
);

CREATE TABLE IF NOT EXISTS fee_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  fee_structure_id uuid REFERENCES fee_structures(id) ON DELETE SET NULL,
  invoice_number text NOT NULL,
  due_date text NOT NULL,
  gross_amount_paise integer NOT NULL,
  concession_paise integer NOT NULL DEFAULT 0,
  net_amount_paise integer NOT NULL,
  paid_amount_paise integer NOT NULL DEFAULT 0,
  balance_due_paise integer NOT NULL,
  status text NOT NULL DEFAULT 'issued',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS fee_invoices_school_no_uq ON fee_invoices (school_id, invoice_number);
CREATE INDEX IF NOT EXISTS fee_invoices_student_status_idx ON fee_invoices (student_id, status);

CREATE TABLE IF NOT EXISTS fee_invoice_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  invoice_id uuid NOT NULL REFERENCES fee_invoices(id) ON DELETE CASCADE,
  fee_head_id uuid REFERENCES fee_heads(id) ON DELETE SET NULL,
  description text NOT NULL,
  amount_paise integer NOT NULL
);

CREATE TABLE IF NOT EXISTS fee_concessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  invoice_id uuid NOT NULL REFERENCES fee_invoices(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  concession_type text NOT NULL,
  amount_paise integer NOT NULL,
  reason text NOT NULL,
  approved_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ledger_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  account_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ledger_accounts_school_code_uq ON ledger_accounts (school_id, code);

CREATE TABLE IF NOT EXISTS journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  voucher_number text NOT NULL,
  entry_date text NOT NULL,
  source_type text NOT NULL,
  source_id uuid,
  reversal_of_entry_id uuid,
  narration text NOT NULL,
  total_debit_paise integer NOT NULL,
  total_credit_paise integer NOT NULL,
  status text NOT NULL DEFAULT 'posted',
  posted_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  posted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT journal_balanced_chk CHECK (total_debit_paise = total_credit_paise AND total_debit_paise > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS journal_entries_school_voucher_uq ON journal_entries (school_id, voucher_number);

CREATE TABLE IF NOT EXISTS journal_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  journal_entry_id uuid NOT NULL REFERENCES journal_entries(id) ON DELETE RESTRICT,
  account_id uuid NOT NULL REFERENCES ledger_accounts(id) ON DELETE RESTRICT,
  debit_paise integer NOT NULL DEFAULT 0,
  credit_paise integer NOT NULL DEFAULT 0
);

-- Strictly append-only trigger protecting financial ledger integrity
CREATE OR REPLACE FUNCTION prevent_posted_journal_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'journal_entries and journal_lines are strictly append-only; use a reversal journal entry instead';
END;
$$;

DROP TRIGGER IF EXISTS trg_journal_entries_immutable ON journal_entries;
CREATE TRIGGER trg_journal_entries_immutable
  BEFORE UPDATE OR DELETE ON journal_entries
  FOR EACH ROW
  EXECUTE FUNCTION prevent_posted_journal_mutation();

DROP TRIGGER IF EXISTS trg_journal_lines_immutable ON journal_lines;
CREATE TRIGGER trg_journal_lines_immutable
  BEFORE UPDATE OR DELETE ON journal_lines
  FOR EACH ROW
  EXECUTE FUNCTION prevent_posted_journal_mutation();

CREATE TABLE IF NOT EXISTS cash_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  opened_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  opening_balance_paise integer NOT NULL DEFAULT 0,
  collected_cash_paise integer NOT NULL DEFAULT 0,
  declared_closing_paise integer,
  variance_paise integer,
  status text NOT NULL DEFAULT 'open',
  notes text,
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);

CREATE TABLE IF NOT EXISTS payment_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  invoice_id uuid NOT NULL REFERENCES fee_invoices(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  provider text NOT NULL DEFAULT 'sandbox_razorpay',
  provider_order_id text NOT NULL,
  idempotency_key text NOT NULL,
  amount_paise integer NOT NULL,
  status text NOT NULL DEFAULT 'created',
  created_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS payment_intents_school_idem_uq ON payment_intents (school_id, idempotency_key);
CREATE UNIQUE INDEX IF NOT EXISTS payment_intents_order_uq ON payment_intents (provider_order_id);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  invoice_id uuid NOT NULL REFERENCES fee_invoices(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL,
  payment_intent_id uuid REFERENCES payment_intents(id) ON DELETE SET NULL,
  cash_session_id uuid REFERENCES cash_sessions(id) ON DELETE SET NULL,
  payment_mode text NOT NULL,
  receipt_number text NOT NULL,
  provider_payment_id text,
  reference_no text,
  idempotency_key text NOT NULL,
  amount_paise integer NOT NULL,
  refunded_paise integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'captured',
  cancellation_reason text,
  journal_entry_id uuid REFERENCES journal_entries(id) ON DELETE RESTRICT,
  collected_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  captured_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS payment_tx_school_idem_uq ON payment_transactions (school_id, idempotency_key);
CREATE UNIQUE INDEX IF NOT EXISTS payment_tx_school_rcpt_uq ON payment_transactions (school_id, receipt_number);

CREATE TABLE IF NOT EXISTS fee_refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  payment_transaction_id uuid NOT NULL REFERENCES payment_transactions(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL,
  student_id uuid NOT NULL,
  amount_paise integer NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'requested',
  reversal_journal_entry_id uuid REFERENCES journal_entries(id) ON DELETE SET NULL,
  requested_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  executed_at timestamptz
);

CREATE TABLE IF NOT EXISTS payment_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  event_type text NOT NULL,
  signature_verified boolean NOT NULL,
  payload_hash text NOT NULL,
  payment_transaction_id uuid REFERENCES payment_transactions(id) ON DELETE SET NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS payment_wh_org_prov_evt_uq ON payment_webhook_events (organization_id, provider, provider_event_id);

CREATE TABLE IF NOT EXISTS bank_statement_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  value_date text NOT NULL,
  utr_reference text NOT NULL,
  amount_paise integer NOT NULL,
  narration text NOT NULL,
  matched_transaction_id uuid REFERENCES payment_transactions(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'unmatched',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vendors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  name text NOT NULL,
  gstin text,
  email text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  vendor_id uuid REFERENCES vendors(id) ON DELETE SET NULL,
  category text NOT NULL,
  description text NOT NULL,
  base_amount_paise integer NOT NULL,
  gst_paise integer NOT NULL DEFAULT 0,
  total_paise integer NOT NULL,
  incurred_on text NOT NULL,
  status text NOT NULL DEFAULT 'paid',
  journal_entry_id uuid REFERENCES journal_entries(id) ON DELETE SET NULL,
  recorded_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- School-scoped RLS for fee_heads, ledger_accounts, vendors
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['fee_heads', 'ledger_accounts', 'vendors']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_isolation', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR (
          organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
          AND (NULLIF(current_setting(''app.school_id'', true), '''') IS NULL OR school_id = NULLIF(current_setting(''app.school_id'', true), '''')::uuid)
        )
      ) WITH CHECK (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR (
          organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
          AND (NULLIF(current_setting(''app.school_id'', true), '''') IS NULL OR school_id = NULLIF(current_setting(''app.school_id'', true), '''')::uuid)
        )
      )',
      tbl || '_isolation', tbl
    );
  END LOOP;
END
$$;

-- Campus-scoped RLS on all transactional finance tables
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'fee_structures', 'fee_installments', 'fee_invoices', 'fee_invoice_lines',
    'fee_concessions', 'journal_entries', 'journal_lines', 'cash_sessions',
    'payment_intents', 'payment_transactions', 'fee_refunds', 'payment_webhook_events',
    'bank_statement_lines', 'expenses'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_isolation', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR (
          organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
          AND (NULLIF(current_setting(''app.school_id'', true), '''') IS NULL OR school_id = NULLIF(current_setting(''app.school_id'', true), '''')::uuid)
          AND (NULLIF(current_setting(''app.campus_id'', true), '''') IS NULL OR campus_id = NULLIF(current_setting(''app.campus_id'', true), '''')::uuid)
        )
      ) WITH CHECK (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR (
          organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
          AND (NULLIF(current_setting(''app.school_id'', true), '''') IS NULL OR school_id = NULLIF(current_setting(''app.school_id'', true), '''')::uuid)
          AND (NULLIF(current_setting(''app.campus_id'', true), '''') IS NULL OR campus_id = NULLIF(current_setting(''app.campus_id'', true), '''')::uuid)
        )
      )',
      tbl || '_isolation', tbl
    );
  END LOOP;
END
$$;

-- Narrow SECURITY DEFINER webhook scope resolver by provider_order_id
CREATE OR REPLACE FUNCTION resolve_payment_intent_scope(p_provider_order_id text)
RETURNS TABLE (organization_id uuid, school_id uuid, campus_id uuid, intent_id uuid, invoice_id uuid)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT organization_id, school_id, campus_id, id AS intent_id, invoice_id
  FROM payment_intents
  WHERE provider_order_id = trim(p_provider_order_id)
  LIMIT 1;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      fee_heads, fee_structures, fee_installments, fee_invoices, fee_invoice_lines,
      fee_concessions, ledger_accounts, cash_sessions, payment_intents, payment_transactions,
      fee_refunds, payment_webhook_events, bank_statement_lines, vendors, expenses
    TO campusos_app;
    -- Strictly append-only GRANT SELECT, INSERT ONLY on journal_entries and journal_lines!
    GRANT SELECT, INSERT ON journal_entries, journal_lines TO campusos_app;
    GRANT EXECUTE ON FUNCTION resolve_payment_intent_scope(text) TO campusos_app;
  END IF;
END
$$;
