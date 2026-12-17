-- Migration: 0007_phase6_migration_export (UP)

UPDATE roles SET permissions = '["platform:tenants:manage","platform:plans:manage","platform:flags:manage","platform:incidents:manage","platform:audit:read","platform:impersonation:approve","tenant:export:run"]'::jsonb WHERE id = 'ROLE-001';
UPDATE roles SET permissions = '["org:manage","schools:create","schools:manage","school:setup:manage","campus:setup:manage","users:manage","roles:assign","roles:delegate","audit:read","finance:ledger:read","privacy:dsr:approve","platform:impersonation:approve","migration:manage","tenant:export:run","students:read","students:write","students:consent:manage","students:transfer:manage","students:rollover:manage","students:certificates:issue","students:gatepass:manage","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read"]'::jsonb WHERE id = 'ROLE-002';
UPDATE roles SET permissions = '["school:setup:manage","campus:setup:manage","users:manage","roles:assign","audit:read","students:read","students:write","students:consent:manage","students:transfer:manage","students:rollover:manage","students:certificates:issue","students:gatepass:manage","migration:manage","tenant:export:run","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","communication:send","platform:impersonation:approve"]'::jsonb WHERE id = 'ROLE-004';
UPDATE roles SET permissions = '["campus:setup:manage","students:read","students:write","students:transfer:manage","students:gatepass:manage","migration:manage","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","academics:attendance:correct_approve","communication:send"]'::jsonb WHERE id = 'ROLE-005';
UPDATE roles SET permissions = '["admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","migration:manage"]'::jsonb WHERE id = 'ROLE-008';
UPDATE roles SET permissions = '["finance:structures:manage","finance:collection:record","finance:ledger:read","finance:ledger:post","students:certificates:issue","migration:manage"]'::jsonb WHERE id = 'ROLE-010';
UPDATE roles SET permissions = '["audit:read","finance:ledger:read","tenant:export:run"]'::jsonb WHERE id = 'ROLE-019';

CREATE TABLE IF NOT EXISTS import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  entity_type text NOT NULL DEFAULT 'students_guardians',
  file_name text NOT NULL,
  file_format text NOT NULL,
  raw_headers jsonb NOT NULL DEFAULT '[]'::jsonb,
  column_mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_rows integer NOT NULL DEFAULT 0,
  valid_rows integer NOT NULL DEFAULT 0,
  error_rows integer NOT NULL DEFAULT 0,
  duplicate_rows integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'uploaded',
  reconciliation_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  approved_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  committed_at timestamptz,
  rolled_back_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS import_jobs_campus_idx ON import_jobs (campus_id, status);

CREATE TABLE IF NOT EXISTS import_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  job_id uuid NOT NULL REFERENCES import_jobs(id) ON DELETE CASCADE,
  row_number integer NOT NULL,
  raw_data jsonb NOT NULL,
  normalized_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  validation_errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  duplicate_match jsonb,
  created_entity_id uuid,
  status text NOT NULL DEFAULT 'pending'
);
CREATE INDEX IF NOT EXISTS import_rows_job_idx ON import_rows (job_id, row_number);

CREATE TABLE IF NOT EXISTS student_merge_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  primary_student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  secondary_student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  reason text NOT NULL,
  merge_diff jsonb NOT NULL DEFAULT '{}'::jsonb,
  pre_merge_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'committed',
  merged_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  rolled_back_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  rolled_back_at timestamptz
);

CREATE TABLE IF NOT EXISTS tenant_export_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  school_id uuid,
  requested_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  export_scope text NOT NULL DEFAULT 'full_tenant_exit',
  format text NOT NULL DEFAULT 'json_bundle',
  status text NOT NULL DEFAULT 'completed',
  checksum_sha256 text NOT NULL,
  record_counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Campus-scoped RLS for import_jobs, import_rows, student_merge_logs
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['import_jobs', 'import_rows', 'student_merge_logs']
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

-- Org/School-scoped RLS for tenant_export_jobs
ALTER TABLE tenant_export_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_export_jobs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_export_jobs_isolation ON tenant_export_jobs;
CREATE POLICY tenant_export_jobs_isolation ON tenant_export_jobs
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (NULLIF(current_setting('app.school_id', true), '') IS NULL OR school_id IS NULL OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid)
    )
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      import_jobs, import_rows, student_merge_logs, tenant_export_jobs
    TO campusos_app;
  END IF;
END
$$;
