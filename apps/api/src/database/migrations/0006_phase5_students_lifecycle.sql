-- Migration: 0006_phase5_students_lifecycle (UP)

-- Update RBAC permissions cleanly for Phase 5
UPDATE roles SET permissions = '["org:manage","schools:create","schools:manage","school:setup:manage","campus:setup:manage","users:manage","roles:assign","roles:delegate","audit:read","finance:ledger:read","privacy:dsr:approve","platform:impersonation:approve","students:read","students:write","students:consent:manage","students:transfer:manage","students:rollover:manage","students:certificates:issue","students:gatepass:manage","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read"]'::jsonb WHERE id = 'ROLE-002';
UPDATE roles SET permissions = '["schools:manage","audit:read","students:read","students:transfer:manage","finance:ledger:read","admissions:report:read"]'::jsonb WHERE id = 'ROLE-003';
UPDATE roles SET permissions = '["school:setup:manage","campus:setup:manage","users:manage","roles:assign","audit:read","students:read","students:write","students:consent:manage","students:transfer:manage","students:rollover:manage","students:certificates:issue","students:gatepass:manage","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","communication:send","platform:impersonation:approve"]'::jsonb WHERE id = 'ROLE-004';
UPDATE roles SET permissions = '["campus:setup:manage","students:read","students:write","students:transfer:manage","students:gatepass:manage","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","academics:attendance:correct_approve","communication:send"]'::jsonb WHERE id = 'ROLE-005';
UPDATE roles SET permissions = '["students:read","students:health:read","students:safeguarding:read","students:safeguarding:write","students:transfer:manage","students:rollover:manage","students:certificates:issue","admissions:assess","admissions:waitlist","admissions:offer","admissions:report:read","academics:attendance:correct_approve","academics:timetable:manage","exams:publish","finance:refund:approve"]'::jsonb WHERE id = 'ROLE-006';
UPDATE roles SET permissions = '["students:read","students:rollover:manage","academics:timetable:manage","admissions:assess"]'::jsonb WHERE id = 'ROLE-007';
UPDATE roles SET permissions = '["admissions:manage","students:read","students:gatepass:manage"]'::jsonb WHERE id = 'ROLE-009';
UPDATE roles SET permissions = '["finance:structures:manage","finance:collection:record","finance:ledger:read","finance:ledger:post","students:certificates:issue"]'::jsonb WHERE id = 'ROLE-010';
UPDATE roles SET permissions = '["transport:trip:run","students:gatepass:manage"]'::jsonb WHERE id = 'ROLE-015';
UPDATE roles SET permissions = '["family:children:read","family:fees:pay","students:consent:manage","students:gatepass:manage"]'::jsonb WHERE id = 'ROLE-017';

CREATE TABLE IF NOT EXISTS student_identifiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  identifier_type text NOT NULL,
  identifier_value text NOT NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS student_identifiers_pair_uq ON student_identifiers (student_id, identifier_type);

CREATE TABLE IF NOT EXISTS student_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  address_type text NOT NULL DEFAULT 'correspondence',
  line1 text NOT NULL,
  line2 text,
  city text NOT NULL,
  state text NOT NULL,
  postal_code text NOT NULL,
  is_primary boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS authorized_pickups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  guardian_id uuid REFERENCES guardians(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  phone_e164 text NOT NULL,
  relationship text NOT NULL,
  id_proof_type text NOT NULL,
  id_last4 text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  verified_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS student_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  doc_type text NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL,
  checksum_sha256 text NOT NULL,
  storage_key text NOT NULL,
  expires_at text,
  verify_state text NOT NULL DEFAULT 'uploaded',
  rejection_reason text,
  verified_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS health_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  blood_group text NOT NULL DEFAULT 'UNKNOWN',
  allergies jsonb NOT NULL DEFAULT '[]'::jsonb,
  chronic_conditions text,
  emergency_medications text,
  emergency_contact_name text NOT NULL,
  emergency_contact_phone text NOT NULL,
  critical_alert_flag boolean NOT NULL DEFAULT false,
  updated_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS health_records_student_uq ON health_records (student_id);

CREATE TABLE IF NOT EXISTS privacy_notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  version text NOT NULL,
  purpose text NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  title text NOT NULL,
  body_markdown text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  published_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS privacy_notices_school_ver_purp_uq ON privacy_notices (school_id, version, purpose);

CREATE TABLE IF NOT EXISTS consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  guardian_id uuid NOT NULL REFERENCES guardians(id) ON DELETE RESTRICT,
  notice_version text NOT NULL,
  purpose text NOT NULL,
  status text NOT NULL DEFAULT 'granted',
  evidence_method text NOT NULL DEFAULT 'portal_click',
  evidence_hash text NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  withdrawal_reason text
);
CREATE INDEX IF NOT EXISTS consent_records_student_purp_idx ON consent_records (student_id, purpose);

CREATE TABLE IF NOT EXISTS data_subject_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  requester_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  request_type text NOT NULL,
  details text NOT NULL,
  legal_hold_active boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'open',
  resolution_notes text,
  resolved_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS discipline_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  category text NOT NULL,
  severity text NOT NULL DEFAULT 'low',
  is_confidential_safeguarding boolean NOT NULL DEFAULT false,
  summary text NOT NULL,
  action_taken text,
  reported_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  occurred_on text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS student_interventions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  discipline_record_id uuid REFERENCES discipline_records(id) ON DELETE SET NULL,
  goal text NOT NULL,
  owner_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  target_date text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  review_notes text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gate_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  authorized_pickup_id uuid REFERENCES authorized_pickups(id) ON DELETE SET NULL,
  pass_code text NOT NULL,
  qr_token text NOT NULL,
  reason text NOT NULL,
  issued_for_date text NOT NULL,
  expires_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'issued',
  issued_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  verified_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS gate_passes_qr_token_uq ON gate_passes (qr_token);

CREATE TABLE IF NOT EXISTS student_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE RESTRICT,
  target_campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  target_grade_id uuid REFERENCES grades(id) ON DELETE SET NULL,
  target_section_id uuid REFERENCES sections(id) ON DELETE SET NULL,
  reason text NOT NULL,
  dues_cleared boolean NOT NULL DEFAULT true,
  guardian_consent_id uuid REFERENCES consent_records(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'requested',
  requested_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  approved_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS promotion_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  source_academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  target_academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  mode text NOT NULL DEFAULT 'dry_run',
  undo_until timestamptz,
  summary_stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  executed_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  undone_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS promotion_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  batch_id uuid NOT NULL REFERENCES promotion_batches(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  action text NOT NULL,
  previous_grade_id uuid NOT NULL,
  previous_section_id uuid NOT NULL,
  target_grade_id uuid,
  target_section_id uuid,
  applied boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS student_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  certificate_type text NOT NULL,
  certificate_number text NOT NULL,
  qr_signature_token text NOT NULL,
  dues_clearance_status text NOT NULL DEFAULT 'cleared',
  dues_override_reason text,
  status text NOT NULL DEFAULT 'issued',
  revoked_reason text,
  revoked_at timestamptz,
  issued_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  issued_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS student_certificates_no_uq ON student_certificates (certificate_number);
CREATE UNIQUE INDEX IF NOT EXISTS student_certificates_qr_uq ON student_certificates (qr_signature_token);

CREATE TABLE IF NOT EXISTS alumni_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  graduation_year integer NOT NULL,
  exit_reason text NOT NULL,
  cohort_label text NOT NULL,
  contact_email text,
  contact_phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS alumni_profiles_student_uq ON alumni_profiles (student_id);

-- School-scoped RLS for privacy_notices
ALTER TABLE privacy_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE privacy_notices FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS privacy_notices_isolation ON privacy_notices;
CREATE POLICY privacy_notices_isolation ON privacy_notices
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (NULLIF(current_setting('app.school_id', true), '') IS NULL OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid)
    )
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (NULLIF(current_setting('app.school_id', true), '') IS NULL OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid)
    )
  );

-- Campus-scoped RLS for Phase 5 student tables
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'student_identifiers', 'student_addresses', 'authorized_pickups', 'student_documents',
    'health_records', 'consent_records', 'data_subject_requests', 'discipline_records',
    'student_interventions', 'gate_passes', 'promotion_batches', 'promotion_items',
    'student_certificates', 'alumni_profiles'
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

-- Bidirectional source/target campus RLS on student_transfers
ALTER TABLE student_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_transfers FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS student_transfers_isolation ON student_transfers;
CREATE POLICY student_transfers_isolation ON student_transfers
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (NULLIF(current_setting('app.school_id', true), '') IS NULL OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid)
      AND (
        NULLIF(current_setting('app.campus_id', true), '') IS NULL
        OR campus_id = NULLIF(current_setting('app.campus_id', true), '')::uuid
        OR target_campus_id = NULLIF(current_setting('app.campus_id', true), '')::uuid
      )
    )
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (NULLIF(current_setting('app.school_id', true), '') IS NULL OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid)
      AND (
        NULLIF(current_setting('app.campus_id', true), '') IS NULL
        OR campus_id = NULLIF(current_setting('app.campus_id', true), '')::uuid
        OR target_campus_id = NULLIF(current_setting('app.campus_id', true), '')::uuid
      )
    )
  );

-- Narrow public QR certificate verification helper (WFL-013)
CREATE OR REPLACE FUNCTION verify_public_certificate(
  p_certificate_number text,
  p_qr_token text
)
RETURNS TABLE (
  certificate_number text,
  certificate_type text,
  school_name text,
  student_first_name text,
  student_last_name text,
  admission_number text,
  status text,
  issued_at timestamptz,
  revoked_at timestamptz,
  revoked_reason text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    c.certificate_number,
    c.certificate_type,
    sch.name AS school_name,
    stu.first_name AS student_first_name,
    stu.last_name AS student_last_name,
    stu.admission_number,
    c.status,
    c.issued_at,
    c.revoked_at,
    c.revoked_reason
  FROM student_certificates c
  JOIN schools sch ON sch.id = c.school_id
  JOIN students stu ON stu.id = c.student_id
  WHERE upper(c.certificate_number) = upper(trim(p_certificate_number))
    AND c.qr_signature_token = trim(p_qr_token)
  LIMIT 1;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      student_identifiers, student_addresses, authorized_pickups, student_documents,
      health_records, privacy_notices, consent_records, data_subject_requests,
      discipline_records, student_interventions, gate_passes, student_transfers,
      promotion_batches, promotion_items, student_certificates, alumni_profiles
    TO campusos_app;
    GRANT EXECUTE ON FUNCTION verify_public_certificate(text, text) TO campusos_app;
  END IF;
END
$$;
