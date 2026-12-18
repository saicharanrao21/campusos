-- Phase 18: Hardening, KMS Key Rotation, DPDP Retention/Legal-Hold Erasure, and DR Backup/Restore Drills

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["privacy:legal_hold:manage","privacy:erasure:execute","kms:keys:rotate","ops:dr:run"]'::jsonb
  ) AS elem
) WHERE id IN ('ROLE-001','ROLE-002');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["privacy:legal_hold:manage","privacy:erasure:execute"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-004';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["privacy:legal_hold:manage","kms:keys:rotate","ops:dr:run"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-019';

CREATE TABLE IF NOT EXISTS retention_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  category text NOT NULL,
  retention_days integer NOT NULL CHECK (retention_days >= 30),
  auto_anonymize boolean NOT NULL DEFAULT false,
  updated_by_user_id uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS retention_policies_school_cat_uq ON retention_policies(school_id, category);

CREATE TABLE IF NOT EXISTS legal_holds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  target_type text NOT NULL,
  target_id uuid NOT NULL,
  reason text NOT NULL,
  case_reference text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  placed_by_user_id uuid NOT NULL,
  released_by_user_id uuid,
  released_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS erasure_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  dsr_id uuid,
  reason text NOT NULL,
  status text NOT NULL,
  blocked_by_hold_id uuid,
  certificate_hash text,
  anonymized_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  executed_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kms_key_rotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  key_alias text NOT NULL,
  from_version integer NOT NULL,
  to_version integer NOT NULL,
  reencrypted_record_count integer NOT NULL DEFAULT 0,
  key_fingerprint_sha256 text NOT NULL,
  reason text NOT NULL,
  rotated_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS backup_restore_drills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid,
  mode text NOT NULL,
  dump_bytes integer NOT NULL DEFAULT 0,
  table_count integer NOT NULL DEFAULT 0,
  verified_row_count integer NOT NULL DEFAULT 0,
  checksum_sha256 text NOT NULL,
  rto_ms integer NOT NULL DEFAULT 0,
  rpo_seconds integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'passed',
  notes text,
  triggered_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['retention_policies', 'legal_holds', 'erasure_jobs', 'kms_key_rotations']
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

  ALTER TABLE backup_restore_drills ENABLE ROW LEVEL SECURITY;
  ALTER TABLE backup_restore_drills FORCE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS backup_restore_drills_isolation ON backup_restore_drills;
  CREATE POLICY backup_restore_drills_isolation ON backup_restore_drills USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id IS NOT NULL
      AND organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
    )
  ) WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id IS NOT NULL
      AND organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
    )
  );
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      retention_policies, legal_holds, erasure_jobs, kms_key_rotations, backup_restore_drills
    TO campusos_app;
  END IF;
END
$$;
