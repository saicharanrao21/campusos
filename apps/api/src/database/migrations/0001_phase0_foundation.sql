-- Migration: 0001_phase0_foundation (UP)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  name text NOT NULL,
  legal_type text NOT NULL DEFAULT 'trust',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS organizations_slug_uq ON organizations (slug);

CREATE TABLE IF NOT EXISTS schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  code text NOT NULL,
  name text NOT NULL,
  board_affiliation text NOT NULL DEFAULT 'CBSE',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS schools_org_code_uq ON schools (organization_id, code);
CREATE UNIQUE INDEX IF NOT EXISTS schools_org_id_uq ON schools (organization_id, id);
CREATE INDEX IF NOT EXISTS schools_org_idx ON schools (organization_id);

CREATE TABLE IF NOT EXISTS campuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  city text,
  state text,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT campuses_org_school_fk
    FOREIGN KEY (organization_id, school_id)
    REFERENCES schools(organization_id, id)
    ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS campuses_school_code_uq ON campuses (school_id, code);
CREATE UNIQUE INDEX IF NOT EXISTS campuses_org_school_id_uq ON campuses (organization_id, school_id, id);
CREATE INDEX IF NOT EXISTS campuses_org_school_idx ON campuses (organization_id, school_id);

CREATE TABLE IF NOT EXISTS audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  school_id uuid,
  campus_id uuid,
  actor_type text NOT NULL,
  actor_id text NOT NULL,
  role_id text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  reason text,
  correlation_id text NOT NULL,
  redacted_diff jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_events_org_occurred_idx ON audit_events (organization_id, occurred_at);
CREATE INDEX IF NOT EXISTS audit_events_corr_idx ON audit_events (correlation_id);

-- Strictly append-only trigger for audit_events
CREATE OR REPLACE FUNCTION prevent_audit_events_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is strictly append-only; UPDATE and DELETE are forbidden';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_events_immutable ON audit_events;
CREATE TRIGGER trg_audit_events_immutable
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_events_mutation();

CREATE TABLE IF NOT EXISTS outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  school_id uuid,
  campus_id uuid,
  event_type text NOT NULL,
  schema_version integer NOT NULL DEFAULT 1,
  correlation_id text NOT NULL,
  payload jsonb NOT NULL,
  published boolean NOT NULL DEFAULT false,
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);
CREATE INDEX IF NOT EXISTS outbox_events_unpublished_idx ON outbox_events (published, created_at);

-- Enable and enforce Row-Level Security (RLS) on all tenant-scoped tables
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS organizations_tenant_isolation ON organizations;
CREATE POLICY organizations_tenant_isolation ON organizations
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE schools FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS schools_tenant_isolation ON schools;
CREATE POLICY schools_tenant_isolation ON schools
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (
        NULLIF(current_setting('app.school_id', true), '') IS NULL
        OR id = NULLIF(current_setting('app.school_id', true), '')::uuid
      )
    )
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (
        NULLIF(current_setting('app.school_id', true), '') IS NULL
        OR id = NULLIF(current_setting('app.school_id', true), '')::uuid
      )
    )
  );

ALTER TABLE campuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE campuses FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS campuses_tenant_isolation ON campuses;
CREATE POLICY campuses_tenant_isolation ON campuses
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (
        NULLIF(current_setting('app.school_id', true), '') IS NULL
        OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid
      )
      AND (
        NULLIF(current_setting('app.campus_id', true), '') IS NULL
        OR id = NULLIF(current_setting('app.campus_id', true), '')::uuid
      )
    )
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (
        NULLIF(current_setting('app.school_id', true), '') IS NULL
        OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid
      )
      AND (
        NULLIF(current_setting('app.campus_id', true), '') IS NULL
        OR id = NULLIF(current_setting('app.campus_id', true), '')::uuid
      )
    )
  );

ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS audit_events_tenant_isolation ON audit_events;
CREATE POLICY audit_events_tenant_isolation ON audit_events
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE outbox_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbox_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS outbox_events_tenant_isolation ON outbox_events;
CREATE POLICY outbox_events_tenant_isolation ON outbox_events
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

-- Grant DML to least-privilege application role if present
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON organizations, schools, campuses, outbox_events TO campusos_app;
    GRANT SELECT, INSERT ON audit_events TO campusos_app;
  END IF;
END
$$;
