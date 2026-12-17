-- Migration: 0002_phase1_identity_rbac_rls (UP)

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  phone_e164 text,
  display_name text NOT NULL,
  preferred_locale text NOT NULL DEFAULT 'en',
  is_platform_user boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_uq ON users (lower(email));

CREATE TABLE IF NOT EXISTS identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'password',
  identifier text NOT NULL,
  password_hash text NOT NULL,
  mfa_enabled boolean NOT NULL DEFAULT false,
  mfa_secret_enc text,
  mfa_pending_secret_enc text,
  mfa_verified_at timestamptz,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS identities_provider_identifier_uq ON identities (provider, lower(identifier));

CREATE TABLE IF NOT EXISTS roles (
  id text PRIMARY KEY,
  name text NOT NULL,
  is_system boolean NOT NULL DEFAULT true,
  permissions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO roles (id, name, is_system, permissions) VALUES
  ('ROLE-001', 'Platform Admin', true, '["platform:tenants:manage","platform:plans:manage","platform:flags:manage","platform:incidents:manage","platform:audit:read","platform:impersonation:approve"]'::jsonb),
  ('ROLE-002', 'Organization Owner', true, '["org:manage","schools:create","schools:manage","school:setup:manage","campus:setup:manage","users:manage","roles:assign","roles:delegate","audit:read","finance:ledger:read","privacy:dsr:approve","platform:impersonation:approve"]'::jsonb),
  ('ROLE-003', 'Group Admin', true, '["schools:manage","audit:read","students:read","finance:ledger:read"]'::jsonb),
  ('ROLE-004', 'School Admin', true, '["school:setup:manage","campus:setup:manage","users:manage","roles:assign","audit:read","students:read","students:write","admissions:manage","communication:send","platform:impersonation:approve"]'::jsonb),
  ('ROLE-005', 'Campus Admin', true, '["campus:setup:manage","students:read","students:write","admissions:manage","academics:attendance:correct_approve","communication:send"]'::jsonb),
  ('ROLE-006', 'Principal', true, '["students:read","students:safeguarding:read","academics:attendance:correct_approve","academics:timetable:manage","exams:publish","finance:refund:approve"]'::jsonb),
  ('ROLE-007', 'Academic Coordinator', true, '["students:read","academics:timetable:manage"]'::jsonb),
  ('ROLE-008', 'Admissions Officer', true, '["admissions:manage"]'::jsonb),
  ('ROLE-009', 'Front Office', true, '["admissions:manage","students:read"]'::jsonb),
  ('ROLE-010', 'Accountant', true, '["finance:structures:manage","finance:collection:record","finance:ledger:read","finance:ledger:post"]'::jsonb),
  ('ROLE-011', 'HR Manager', true, '["hr:payroll:run","users:manage"]'::jsonb),
  ('ROLE-012', 'Teacher', true, '["students:read","academics:attendance:mark","communication:send"]'::jsonb),
  ('ROLE-013', 'Librarian', true, '["students:read"]'::jsonb),
  ('ROLE-014', 'Transport Manager', true, '["transport:trips:monitor"]'::jsonb),
  ('ROLE-015', 'Driver', true, '["transport:trip:run"]'::jsonb),
  ('ROLE-016', 'Nurse', true, '["students:read","students:health:read","students:health:write"]'::jsonb),
  ('ROLE-017', 'Parent/Guardian', true, '["family:children:read","family:fees:pay"]'::jsonb),
  ('ROLE-018', 'Student', true, '["student:self:read"]'::jsonb),
  ('ROLE-019', 'Auditor', true, '["audit:read","finance:ledger:read"]'::jsonb),
  ('ROLE-020', 'Support Agent', true, '["support:tickets:manage","platform:impersonation:request"]'::jsonb)
ON CONFLICT (id) DO UPDATE SET permissions = EXCLUDED.permissions;

CREATE TABLE IF NOT EXISTS memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  school_id uuid,
  campus_id uuid,
  role_id text NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  scope_class_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS memberships_user_idx ON memberships (user_id);
CREATE INDEX IF NOT EXISTS memberships_org_idx ON memberships (organization_id);

CREATE TABLE IF NOT EXISTS devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_fingerprint text NOT NULL,
  platform text NOT NULL DEFAULT 'web',
  device_name text NOT NULL DEFAULT 'Browser Session',
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS devices_user_fp_uq ON devices (user_id, device_fingerprint);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  school_id uuid,
  campus_id uuid,
  membership_id uuid REFERENCES memberships(id) ON DELETE CASCADE,
  device_id uuid REFERENCES devices(id) ON DELETE SET NULL,
  refresh_token_hash text NOT NULL,
  mfa_verified boolean NOT NULL DEFAULT false,
  impersonation_grant_id uuid,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoke_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_refresh_idx ON sessions (refresh_token_hash);

CREATE TABLE IF NOT EXISTS invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  school_id uuid,
  campus_id uuid,
  email text NOT NULL,
  role_id text NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  token_hash text NOT NULL,
  invited_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS invitations_token_hash_uq ON invitations (token_hash);

CREATE TABLE IF NOT EXISTS support_access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  school_id uuid,
  ticket_id text NOT NULL,
  requested_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  approved_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'requested',
  duration_minutes integer NOT NULL DEFAULT 60,
  expires_at timestamptz,
  approved_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_access_org_status_idx ON support_access_grants (organization_id, status);

-- Enable and force RLS on all Phase 1 tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS users_isolation ON users;
CREATE POLICY users_isolation ON users
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR current_setting('app.auth_lookup', true) = 'true'
    OR id = NULLIF(current_setting('app.user_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR current_setting('app.auth_lookup', true) = 'true'
    OR id = NULLIF(current_setting('app.user_id', true), '')::uuid
  );

ALTER TABLE identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE identities FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS identities_isolation ON identities;
CREATE POLICY identities_isolation ON identities
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR current_setting('app.auth_lookup', true) = 'true'
    OR user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR current_setting('app.auth_lookup', true) = 'true'
    OR user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
  );

ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS memberships_isolation ON memberships;
CREATE POLICY memberships_isolation ON memberships
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR current_setting('app.auth_lookup', true) = 'true'
    OR user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR current_setting('app.auth_lookup', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS devices_isolation ON devices;
CREATE POLICY devices_isolation ON devices
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR current_setting('app.auth_lookup', true) = 'true'
    OR user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR current_setting('app.auth_lookup', true) = 'true'
    OR user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
  );

ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sessions_isolation ON sessions;
CREATE POLICY sessions_isolation ON sessions
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR current_setting('app.auth_lookup', true) = 'true'
    OR user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR current_setting('app.auth_lookup', true) = 'true'
    OR user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND impersonation_grant_id IS NOT NULL
    )
  );

ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS invitations_isolation ON invitations;
CREATE POLICY invitations_isolation ON invitations
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR current_setting('app.auth_lookup', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

ALTER TABLE support_access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_access_grants FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS support_access_isolation ON support_access_grants;
CREATE POLICY support_access_isolation ON support_access_grants
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
    OR requested_by_user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
    OR requested_by_user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT ON roles TO campusos_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON users, identities, memberships, devices, sessions, invitations, support_access_grants TO campusos_app;
  END IF;
END
$$;
