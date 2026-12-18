-- Phase 14: LMS, Courses, Assignments, Quizzes (Window Lock), Live Classes, Portfolios, Discussions, Principal Dashboard, Public Microsite & Localization

UPDATE roles
SET permissions = (
  SELECT jsonb_agg(DISTINCT elem)
  FROM jsonb_array_elements_text(
    permissions || '["lms:courses:manage","lms:learn","principal:dashboard:read"]'::jsonb
  ) AS elem
)
WHERE id IN ('ROLE-002', 'ROLE-004', 'ROLE-006');

UPDATE roles
SET permissions = (
  SELECT jsonb_agg(DISTINCT elem)
  FROM jsonb_array_elements_text(permissions || '["principal:dashboard:read"]'::jsonb) AS elem
)
WHERE id = 'ROLE-003';

UPDATE roles
SET permissions = (
  SELECT jsonb_agg(DISTINCT elem)
  FROM jsonb_array_elements_text(permissions || '["lms:courses:manage","principal:dashboard:read"]'::jsonb) AS elem
)
WHERE id = 'ROLE-005';

UPDATE roles
SET permissions = (
  SELECT jsonb_agg(DISTINCT elem)
  FROM jsonb_array_elements_text(permissions || '["lms:courses:manage"]'::jsonb) AS elem
)
WHERE id IN ('ROLE-007', 'ROLE-012');

UPDATE roles
SET permissions = (
  SELECT jsonb_agg(DISTINCT elem)
  FROM jsonb_array_elements_text(permissions || '["lms:learn"]'::jsonb) AS elem
)
WHERE id IN ('ROLE-017', 'ROLE-018');

CREATE TABLE IF NOT EXISTS lms_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  grade_id uuid NOT NULL REFERENCES grades(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  section_id uuid REFERENCES sections(id) ON DELETE SET NULL,
  teacher_user_id uuid NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lms_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES lms_courses(id) ON DELETE CASCADE,
  unit_order integer NOT NULL DEFAULT 1,
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lms_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES lms_courses(id) ON DELETE CASCADE,
  unit_id uuid REFERENCES lms_units(id) ON DELETE SET NULL,
  title text NOT NULL,
  resource_type text NOT NULL,
  url text NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 15,
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lms_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES lms_courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  instructions text NOT NULL,
  max_marks integer NOT NULL DEFAULT 20,
  opens_at timestamptz,
  due_at timestamptz NOT NULL,
  allow_late_submission boolean NOT NULL DEFAULT false,
  is_window_locked boolean NOT NULL DEFAULT false,
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lms_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  assignment_id uuid NOT NULL REFERENCES lms_assignments(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  content_text text NOT NULL,
  attachment_url text,
  status text NOT NULL DEFAULT 'submitted',
  marks_awarded integer,
  feedback_text text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  graded_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS lms_submissions_assign_student_uq ON lms_submissions(assignment_id, student_id);

CREATE TABLE IF NOT EXISTS lms_live_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES lms_courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  provider text NOT NULL DEFAULT 'internal_room',
  scheduled_at timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 45,
  join_url text NOT NULL,
  recording_url text,
  status text NOT NULL DEFAULT 'scheduled',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lms_quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES lms_courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  opens_at timestamptz NOT NULL,
  closes_at timestamptz NOT NULL,
  is_window_locked boolean NOT NULL DEFAULT false,
  duration_minutes integer NOT NULL DEFAULT 30,
  max_marks integer NOT NULL DEFAULT 10,
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lms_quiz_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  quiz_id uuid NOT NULL REFERENCES lms_quizzes(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  auto_score integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'submitted',
  submitted_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS lms_quiz_subs_quiz_student_uq ON lms_quiz_submissions(quiz_id, student_id);

CREATE TABLE IF NOT EXISTS lms_portfolios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  course_id uuid REFERENCES lms_courses(id) ON DELETE SET NULL,
  title text NOT NULL,
  artifact_type text NOT NULL DEFAULT 'project',
  artifact_url text,
  reflection_text text NOT NULL DEFAULT '',
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lms_discussions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES lms_courses(id) ON DELETE CASCADE,
  author_user_id uuid NOT NULL,
  author_role_id text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  is_pinned boolean NOT NULL DEFAULT false,
  is_locked boolean NOT NULL DEFAULT false,
  is_hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'lms_courses', 'lms_units', 'lms_resources', 'lms_assignments', 'lms_submissions',
    'lms_live_sessions', 'lms_quizzes', 'lms_quiz_submissions', 'lms_portfolios', 'lms_discussions'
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

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      lms_courses, lms_units, lms_resources, lms_assignments, lms_submissions,
      lms_live_sessions, lms_quizzes, lms_quiz_submissions, lms_portfolios, lms_discussions
    TO campusos_app;
  END IF;
END
$$;
