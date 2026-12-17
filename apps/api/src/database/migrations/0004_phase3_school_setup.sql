-- Migration: 0004_phase3_school_setup (UP)

CREATE TABLE IF NOT EXISTS school_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  udise_code text,
  affiliation_number text,
  medium_of_instruction text NOT NULL DEFAULT 'English',
  website_url text,
  address_line text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS school_profiles_school_uq ON school_profiles (school_id);

CREATE TABLE IF NOT EXISTS buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  floors integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS buildings_campus_code_uq ON buildings (campus_id, code);

CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  building_id uuid NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  room_type text NOT NULL,
  capacity integer NOT NULL DEFAULT 40,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS rooms_campus_code_uq ON rooms (campus_id, code);

CREATE TABLE IF NOT EXISTS academic_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  start_date text NOT NULL,
  end_date text NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ay_school_name_uq ON academic_years (school_id, name);

CREATE TABLE IF NOT EXISTS terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  name text NOT NULL,
  start_date text NOT NULL,
  end_date text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  campus_id uuid,
  holiday_date text NOT NULL,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'school',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS grades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS grades_school_code_uq ON grades (school_id, code);

CREATE TABLE IF NOT EXISTS sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  grade_id uuid NOT NULL REFERENCES grades(id) ON DELETE CASCADE,
  name text NOT NULL,
  capacity integer NOT NULL DEFAULT 40,
  room_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS sections_campus_ay_grade_name_uq ON sections (campus_id, academic_year_id, grade_id, name);

CREATE TABLE IF NOT EXISTS houses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  color_hex text NOT NULL DEFAULT '#1F6F5C'
);
CREATE UNIQUE INDEX IF NOT EXISTS houses_school_name_uq ON houses (school_id, name);

CREATE TABLE IF NOT EXISTS curriculum_frameworks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  board text NOT NULL,
  name text NOT NULL,
  grading_model text NOT NULL DEFAULT 'percentage',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  curriculum_framework_id uuid,
  code text NOT NULL,
  name text NOT NULL,
  subject_type text NOT NULL DEFAULT 'core',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS subjects_school_code_uq ON subjects (school_id, code);

CREATE TABLE IF NOT EXISTS custom_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  module_key text NOT NULL,
  name text NOT NULL,
  fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS numbering_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  entity_key text NOT NULL,
  prefix text NOT NULL,
  pad_digits integer NOT NULL DEFAULT 4,
  next_sequence integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS numbering_rules_school_entity_uq ON numbering_rules (school_id, entity_key);

CREATE TABLE IF NOT EXISTS role_delegations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid,
  campus_id uuid,
  delegator_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  delegate_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permissions jsonb NOT NULL,
  reason text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS role_delegations_org_idx ON role_delegations (organization_id, delegate_user_id);

CREATE TABLE IF NOT EXISTS campus_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  policy_key text NOT NULL,
  policy_value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS campus_policies_campus_key_uq ON campus_policies (campus_id, policy_key);

-- School-scoped RLS policies
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'school_profiles', 'academic_years', 'terms', 'grades', 'houses',
    'curriculum_frameworks', 'subjects', 'custom_forms', 'numbering_rules'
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

-- Campus-scoped RLS policies (strictly isolate Campus A vs Campus B)
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['buildings', 'rooms', 'sections', 'campus_policies', 'holidays']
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
          AND (NULLIF(current_setting(''app.campus_id'', true), '''') IS NULL OR campus_id IS NULL OR campus_id = NULLIF(current_setting(''app.campus_id'', true), '''')::uuid)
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

ALTER TABLE role_delegations ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_delegations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS role_delegations_isolation ON role_delegations;
CREATE POLICY role_delegations_isolation ON role_delegations
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      school_profiles, buildings, rooms, academic_years, terms, holidays,
      grades, sections, houses, curriculum_frameworks, subjects, custom_forms,
      numbering_rules, role_delegations, campus_policies
    TO campusos_app;
  END IF;
END
$$;
