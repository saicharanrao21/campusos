-- Migration: 0003_phase2_saas_control_plane (UP)

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS gstin text,
  ADD COLUMN IF NOT EXISTS billing_email text,
  ADD COLUMN IF NOT EXISTS billing_state text NOT NULL DEFAULT 'TG';

CREATE TABLE IF NOT EXISTS plans (
  code text PRIMARY KEY,
  name text NOT NULL,
  monthly_base_paise integer NOT NULL,
  per_student_paise integer NOT NULL DEFAULT 0,
  max_schools integer NOT NULL DEFAULT 1,
  max_campuses integer NOT NULL DEFAULT 1,
  max_students integer NOT NULL DEFAULT 500,
  max_sms_per_month integer NOT NULL DEFAULT 5000,
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO plans (code, name, monthly_base_paise, per_student_paise, max_schools, max_campuses, max_students, max_sms_per_month, features) VALUES
  ('STARTER', 'Starter Campus', 499900, 1500, 1, 1, 600, 5000, '["core_erp","attendance","fees_standard"]'::jsonb),
  ('GROWTH', 'Growth School', 999900, 1200, 2, 5, 2500, 25000, '["core_erp","attendance","fees_standard","admissions","transport","communication"]'::jsonb),
  ('ENTERPRISE', 'Trust & Multi-Campus', 2499900, 1000, 25, 50, 25000, 100000, '["core_erp","attendance","fees_standard","admissions","transport","communication","white_label","analytics_ai"]'::jsonb)
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  plan_code text NOT NULL REFERENCES plans(code) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'trial',
  billing_cycle text NOT NULL DEFAULT 'monthly',
  trial_ends_at timestamptz,
  current_period_start timestamptz NOT NULL DEFAULT now(),
  current_period_end timestamptz NOT NULL,
  grace_ends_at timestamptz,
  suspended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_org_uq ON subscriptions (organization_id);

CREATE TABLE IF NOT EXISTS subscription_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  subscription_id uuid NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  from_status text,
  to_status text NOT NULL,
  reason text NOT NULL,
  actor_id text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sub_events_org_idx ON subscription_events (organization_id, occurred_at);

CREATE TABLE IF NOT EXISTS saas_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  invoice_number text NOT NULL,
  sac_code text NOT NULL DEFAULT '998314',
  currency text NOT NULL DEFAULT 'INR',
  subtotal_paise integer NOT NULL,
  cgst_paise integer NOT NULL DEFAULT 0,
  sgst_paise integer NOT NULL DEFAULT 0,
  igst_paise integer NOT NULL DEFAULT 0,
  total_paise integer NOT NULL,
  status text NOT NULL DEFAULT 'issued',
  description text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS saas_invoices_number_uq ON saas_invoices (invoice_number);

CREATE TABLE IF NOT EXISTS saas_credit_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES saas_invoices(id) ON DELETE RESTRICT,
  credit_note_number text NOT NULL,
  amount_paise integer NOT NULL,
  reason text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS usage_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  metric_key text NOT NULL,
  quantity integer NOT NULL,
  period_month text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS usage_ledger_org_period_idx ON usage_ledger (organization_id, period_month, metric_key);

CREATE TABLE IF NOT EXISTS tenant_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  domain text NOT NULL,
  verification_token text NOT NULL,
  verified_at timestamptz,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS tenant_domains_domain_uq ON tenant_domains (lower(domain));

CREATE TABLE IF NOT EXISTS branding_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  portal_title text NOT NULL DEFAULT 'CampusOS',
  primary_hex text NOT NULL DEFAULT '#1F6F5C',
  accent_hex text NOT NULL DEFAULT '#F2A900',
  logo_url text,
  support_email text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS branding_configs_org_uq ON branding_configs (organization_id);

CREATE TABLE IF NOT EXISTS support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  ticket_number text NOT NULL,
  subject text NOT NULL,
  description text NOT NULL,
  severity text NOT NULL DEFAULT 'P3',
  workflow_area text NOT NULL DEFAULT 'general',
  status text NOT NULL DEFAULT 'open',
  created_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  sla_due_at timestamptz NOT NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS support_tickets_number_uq ON support_tickets (ticket_number);

CREATE TABLE IF NOT EXISTS ticket_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS feature_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL,
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  description text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS feature_flags_key_org_uq ON feature_flags (key, COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'::uuid));

CREATE TABLE IF NOT EXISTS incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  severity text NOT NULL,
  status text NOT NULL DEFAULT 'investigating',
  affected_components jsonb NOT NULL DEFAULT '[]'::jsonb,
  summary text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

-- Enable & force RLS on all tenant-scoped Phase 2 tables
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS subscriptions_isolation ON subscriptions;
CREATE POLICY subscriptions_isolation ON subscriptions
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sub_events_isolation ON subscription_events;
CREATE POLICY sub_events_isolation ON subscription_events
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE saas_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_invoices FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS saas_invoices_isolation ON saas_invoices;
CREATE POLICY saas_invoices_isolation ON saas_invoices
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE saas_credit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_credit_notes FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS saas_credit_notes_isolation ON saas_credit_notes;
CREATE POLICY saas_credit_notes_isolation ON saas_credit_notes
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE usage_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_ledger FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS usage_ledger_isolation ON usage_ledger;
CREATE POLICY usage_ledger_isolation ON usage_ledger
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE tenant_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_domains FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_domains_isolation ON tenant_domains;
CREATE POLICY tenant_domains_isolation ON tenant_domains
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE branding_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE branding_configs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS branding_configs_isolation ON branding_configs;
CREATE POLICY branding_configs_isolation ON branding_configs
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS support_tickets_isolation ON support_tickets;
CREATE POLICY support_tickets_isolation ON support_tickets
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE ticket_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_comments FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ticket_comments_isolation ON ticket_comments;
CREATE POLICY ticket_comments_isolation ON ticket_comments
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_flags FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS feature_flags_isolation ON feature_flags;
CREATE POLICY feature_flags_isolation ON feature_flags
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id IS NULL
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON plans, subscriptions, subscription_events, saas_invoices, saas_credit_notes, usage_ledger, tenant_domains, branding_configs, support_tickets, ticket_comments, feature_flags, incidents TO campusos_app;
  END IF;
END
$$;
