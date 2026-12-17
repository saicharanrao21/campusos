-- Migration: 0005_phase4_admissions (UP)

-- Refresh RBAC permissions for Phase 4 granular admissions permissions
UPDATE roles SET permissions = '["platform:tenants:manage","platform:plans:manage","platform:flags:manage","platform:incidents:manage","platform:audit:read","platform:impersonation:approve"]'::jsonb WHERE id = 'ROLE-001';
UPDATE roles SET permissions = '["org:manage","schools:create","schools:manage","school:setup:manage","campus:setup:manage","users:manage","roles:assign","roles:delegate","audit:read","finance:ledger:read","privacy:dsr:approve","platform:impersonation:approve","students:read","students:write","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read"]'::jsonb WHERE id = 'ROLE-002';
UPDATE roles SET permissions = '["schools:manage","audit:read","students:read","finance:ledger:read","admissions:report:read"]'::jsonb WHERE id = 'ROLE-003';
UPDATE roles SET permissions = '["school:setup:manage","campus:setup:manage","users:manage","roles:assign","audit:read","students:read","students:write","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","communication:send","platform:impersonation:approve"]'::jsonb WHERE id = 'ROLE-004';
UPDATE roles SET permissions = '["campus:setup:manage","students:read","students:write","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","academics:attendance:correct_approve","communication:send"]'::jsonb WHERE id = 'ROLE-005';
UPDATE roles SET permissions = '["students:read","students:safeguarding:read","admissions:assess","admissions:waitlist","admissions:offer","admissions:report:read","academics:attendance:correct_approve","academics:timetable:manage","exams:publish","finance:refund:approve"]'::jsonb WHERE id = 'ROLE-006';
UPDATE roles SET permissions = '["students:read","academics:timetable:manage","admissions:assess"]'::jsonb WHERE id = 'ROLE-007';
UPDATE roles SET permissions = '["admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read"]'::jsonb WHERE id = 'ROLE-008';

CREATE TABLE IF NOT EXISTS enquiry_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  channel text NOT NULL,
  name text NOT NULL,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  budget_paise integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  grade_id uuid NOT NULL REFERENCES grades(id) ON DELETE RESTRICT,
  source_id uuid REFERENCES enquiry_sources(id) ON DELETE SET NULL,
  assigned_to_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  child_name text NOT NULL,
  child_dob text,
  gender text NOT NULL DEFAULT 'prefer_not_to_say',
  guardian_name text NOT NULL,
  guardian_phone text NOT NULL,
  guardian_email text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  stage text NOT NULL DEFAULT 'new',
  sla_due_at timestamptz NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS enquiries_campus_stage_idx ON enquiries (campus_id, stage);
CREATE INDEX IF NOT EXISTS enquiries_phone_idx ON enquiries (school_id, guardian_phone);

CREATE TABLE IF NOT EXISTS enquiry_followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  enquiry_id uuid NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  channel text NOT NULL,
  summary text NOT NULL,
  outcome text NOT NULL,
  due_at timestamptz,
  completed_at timestamptz,
  sla_status text NOT NULL DEFAULT 'pending',
  created_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS guardians (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  phone_e164 text NOT NULL,
  email text,
  relation_hint text NOT NULL DEFAULT 'guardian',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS guardians_school_phone_uq ON guardians (school_id, phone_e164);

CREATE TABLE IF NOT EXISTS students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE RESTRICT,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  admission_number text NOT NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  dob text NOT NULL,
  gender text NOT NULL DEFAULT 'prefer_not_to_say',
  status text NOT NULL DEFAULT 'active',
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  current_grade_id uuid NOT NULL REFERENCES grades(id) ON DELETE RESTRICT,
  current_section_id uuid NOT NULL REFERENCES sections(id) ON DELETE RESTRICT,
  primary_guardian_id uuid REFERENCES guardians(id) ON DELETE SET NULL,
  house_id uuid,
  admitted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS students_school_adm_no_uq ON students (school_id, admission_number);
CREATE INDEX IF NOT EXISTS students_campus_section_idx ON students (campus_id, current_section_id);

CREATE TABLE IF NOT EXISTS applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  grade_id uuid NOT NULL REFERENCES grades(id) ON DELETE RESTRICT,
  enquiry_id uuid REFERENCES enquiries(id) ON DELETE SET NULL,
  applicant_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  tracking_code text NOT NULL,
  child_first_name text NOT NULL,
  child_last_name text NOT NULL,
  child_dob text NOT NULL,
  gender text NOT NULL DEFAULT 'prefer_not_to_say',
  guardian_name text NOT NULL,
  guardian_phone text NOT NULL,
  guardian_email text,
  guardian_relation text NOT NULL DEFAULT 'guardian',
  custom_form_id uuid,
  custom_answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  stage text NOT NULL DEFAULT 'submitted',
  application_fee_paise integer NOT NULL DEFAULT 50000,
  application_fee_status text NOT NULL DEFAULT 'unpaid',
  submitted_at timestamptz,
  converted_student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS applications_tracking_code_uq ON applications (tracking_code);
CREATE INDEX IF NOT EXISTS applications_campus_stage_idx ON applications (campus_id, stage);

CREATE TABLE IF NOT EXISTS applicant_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  doc_type text NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL,
  checksum_sha256 text,
  storage_key text NOT NULL,
  verify_state text NOT NULL DEFAULT 'uploaded',
  rejection_reason text,
  verified_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admission_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  scheduled_at timestamptz NOT NULL,
  mode text NOT NULL DEFAULT 'interaction',
  assessor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  rubric_scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_score integer,
  max_score integer NOT NULL DEFAULT 100,
  recommendation text,
  notes text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS waitlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  academic_year_id uuid NOT NULL,
  grade_id uuid NOT NULL,
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  position integer NOT NULL,
  priority_reason text NOT NULL DEFAULT 'seat_full',
  status text NOT NULL DEFAULT 'waiting',
  notes text,
  promoted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS waitlists_application_uq ON waitlists (application_id);

CREATE TABLE IF NOT EXISTS offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE RESTRICT,
  offer_code text NOT NULL,
  deposit_amount_paise integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'issued',
  responded_at timestamptz,
  decline_reason text,
  issued_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS offers_code_uq ON offers (offer_code);

CREATE TABLE IF NOT EXISTS admission_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  offer_id uuid REFERENCES offers(id) ON DELETE SET NULL,
  purpose text NOT NULL,
  amount_paise integer NOT NULL,
  provider text NOT NULL DEFAULT 'sandbox_razorpay',
  provider_order_id text NOT NULL,
  provider_payment_id text,
  receipt_number text,
  status text NOT NULL DEFAULT 'pending',
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS duplicate_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  source_entity_type text NOT NULL,
  source_entity_id uuid NOT NULL,
  matched_entity_type text NOT NULL,
  matched_entity_id uuid NOT NULL,
  match_score integer NOT NULL,
  match_reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'open',
  notes text,
  resolved_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS student_guardians (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  guardian_id uuid NOT NULL REFERENCES guardians(id) ON DELETE RESTRICT,
  relationship text NOT NULL DEFAULT 'guardian',
  is_primary boolean NOT NULL DEFAULT false,
  can_pickup boolean NOT NULL DEFAULT true,
  receives_alerts boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS student_guardians_pair_uq ON student_guardians (student_id, guardian_id);

CREATE TABLE IF NOT EXISTS enrolments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  grade_id uuid NOT NULL REFERENCES grades(id) ON DELETE RESTRICT,
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE RESTRICT,
  roll_number integer NOT NULL,
  status text NOT NULL DEFAULT 'active',
  enrolled_on text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS enrolments_student_ay_uq ON enrolments (student_id, academic_year_id);

CREATE TABLE IF NOT EXISTS lifecycle_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  summary text NOT NULL,
  effective_date text NOT NULL,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- School-scoped RLS for shared school admissions catalogs / canonical guardian identity
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['enquiry_sources', 'guardians']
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

-- Strict campus-scoped RLS on admissions workflow & canonical student records
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'enquiries', 'enquiry_followups', 'applications', 'applicant_documents',
    'admission_assessments', 'waitlists', 'offers', 'admission_payments',
    'duplicate_candidates', 'students', 'student_guardians', 'enrolments',
    'lifecycle_events'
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

-- Narrow SECURITY DEFINER public applicant portal lookup helpers (never leak bulk PII or bypass general RLS)
CREATE OR REPLACE FUNCTION resolve_public_school_for_admissions(
  p_org_slug text,
  p_school_code text
)
RETURNS TABLE (organization_id uuid, school_id uuid, school_name text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT o.id AS organization_id, s.id AS school_id, s.name AS school_name
  FROM organizations o
  JOIN schools s ON s.organization_id = o.id
  WHERE lower(o.slug) = lower(trim(p_org_slug))
    AND lower(s.code) = lower(trim(p_school_code))
    AND o.status = 'active'
    AND s.status = 'active'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION resolve_public_application_scope(
  p_tracking_code text,
  p_guardian_phone text
)
RETURNS TABLE (organization_id uuid, school_id uuid, campus_id uuid, application_id uuid)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT a.organization_id, a.school_id, a.campus_id, a.id AS application_id
  FROM applications a
  WHERE upper(a.tracking_code) = upper(trim(p_tracking_code))
    AND a.guardian_phone = trim(p_guardian_phone)
  LIMIT 1;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      enquiry_sources, enquiries, enquiry_followups, guardians, students,
      applications, applicant_documents, admission_assessments, waitlists,
      offers, admission_payments, duplicate_candidates, student_guardians,
      enrolments, lifecycle_events
    TO campusos_app;
    GRANT EXECUTE ON FUNCTION resolve_public_school_for_admissions(text, text) TO campusos_app;
    GRANT EXECUTE ON FUNCTION resolve_public_application_scope(text, text) TO campusos_app;
  END IF;
END
$$;
