-- Phase 9: Curriculum Outcomes, Lesson Plans, Homework, Syllabus Progress, Interventions, Exams, Question Bank, CBT, Rubrics, Marks Moderation, Admit Cards, Report Cards, NEP 2020 HPC & Re-evaluation
UPDATE roles SET permissions = '["org:manage","schools:create","schools:manage","school:setup:manage","campus:setup:manage","users:manage","roles:assign","roles:delegate","audit:read","finance:structures:manage","finance:collection:record","finance:refund:approve","finance:ledger:read","finance:ledger:post","privacy:dsr:approve","platform:impersonation:approve","migration:manage","tenant:export:run","students:read","students:write","students:consent:manage","students:transfer:manage","students:rollover:manage","students:certificates:issue","students:gatepass:manage","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","academics:attendance:mark","academics:attendance:correct_approve","academics:timetable:manage","academics:leave:approve","academics:curriculum:manage","academics:lesson:manage","exams:schedule:manage","exams:marks:entry","exams:publish"]'::jsonb WHERE id = 'ROLE-002';
UPDATE roles SET permissions = '["school:setup:manage","campus:setup:manage","users:manage","roles:assign","audit:read","students:read","students:write","students:consent:manage","students:transfer:manage","students:rollover:manage","students:certificates:issue","students:gatepass:manage","migration:manage","tenant:export:run","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","academics:attendance:mark","academics:attendance:correct_approve","academics:timetable:manage","academics:leave:approve","academics:curriculum:manage","academics:lesson:manage","exams:schedule:manage","exams:marks:entry","exams:publish","finance:structures:manage","finance:collection:record","finance:refund:approve","finance:ledger:read","finance:ledger:post","communication:send","platform:impersonation:approve"]'::jsonb WHERE id = 'ROLE-004';
UPDATE roles SET permissions = '["campus:setup:manage","students:read","students:write","students:transfer:manage","students:gatepass:manage","migration:manage","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","academics:attendance:mark","academics:attendance:correct_approve","academics:timetable:manage","academics:leave:approve","academics:lesson:manage","exams:schedule:manage","exams:marks:entry","communication:send"]'::jsonb WHERE id = 'ROLE-005';
UPDATE roles SET permissions = '["students:read","students:health:read","students:safeguarding:read","students:safeguarding:write","students:transfer:manage","students:rollover:manage","students:certificates:issue","admissions:assess","admissions:waitlist","admissions:offer","admissions:report:read","academics:attendance:mark","academics:attendance:correct_approve","academics:timetable:manage","academics:leave:approve","academics:curriculum:manage","academics:lesson:manage","exams:schedule:manage","exams:marks:entry","exams:publish","finance:ledger:read","finance:refund:approve"]'::jsonb WHERE id = 'ROLE-006';
UPDATE roles SET permissions = '["students:read","students:rollover:manage","academics:timetable:manage","academics:curriculum:manage","academics:lesson:manage","exams:schedule:manage","exams:marks:entry","exams:publish","admissions:assess"]'::jsonb WHERE id = 'ROLE-007';
UPDATE roles SET permissions = '["students:read","academics:attendance:mark","academics:leave:approve","academics:lesson:manage","exams:marks:entry","communication:send"]'::jsonb WHERE id = 'ROLE-012';
UPDATE roles SET permissions = '["family:children:read","family:fees:pay","family:leave:request","family:academics:read","students:consent:manage","students:gatepass:manage"]'::jsonb WHERE id = 'ROLE-017';
UPDATE roles SET permissions = '["student:self:read","student:academics:read","student:homework:submit","exams:cbt:attempt"]'::jsonb WHERE id = 'ROLE-018';

CREATE TABLE IF NOT EXISTS curriculum_outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  curriculum_framework_id uuid REFERENCES curriculum_frameworks(id) ON DELETE SET NULL,
  grade_id uuid NOT NULL REFERENCES grades(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  code text NOT NULL,
  title text NOT NULL,
  competency_domain text NOT NULL DEFAULT 'Cognitive',
  bloom_level text NOT NULL DEFAULT 'understand',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS curriculum_outcomes_school_code_uq ON curriculum_outcomes(school_id, code);

CREATE TABLE IF NOT EXISTS lesson_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  unit_title text NOT NULL,
  objectives text NOT NULL,
  outcome_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  planned_date text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  reviewed_by_user_id uuid,
  review_notes text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS homework_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title text NOT NULL,
  instructions text NOT NULL,
  due_at timestamptz NOT NULL,
  max_marks integer NOT NULL DEFAULT 20,
  rubric jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS homework_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  assignment_id uuid NOT NULL REFERENCES homework_assignments(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  submission_text text NOT NULL,
  attachment_url text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  score integer,
  feedback text,
  graded_by_user_id uuid,
  graded_at timestamptz,
  status text NOT NULL DEFAULT 'submitted'
);
CREATE UNIQUE INDEX IF NOT EXISTS hw_submission_assignment_student_uq ON homework_submissions(assignment_id, student_id);

CREATE TABLE IF NOT EXISTS syllabus_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  academic_year_id uuid NOT NULL,
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  unit_name text NOT NULL,
  completion_pct integer NOT NULL DEFAULT 0,
  diary_summary text NOT NULL DEFAULT '',
  logged_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  reviewed_by_user_id uuid,
  status text NOT NULL DEFAULT 'logged',
  logged_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS academic_interventions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  outcome_id uuid REFERENCES curriculum_outcomes(id) ON DELETE SET NULL,
  intervention_type text NOT NULL,
  action_plan text NOT NULL,
  created_by_user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'open',
  outcome_notes text,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exam_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text NOT NULL,
  start_date text NOT NULL,
  end_date text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS exam_terms_campus_ay_code_uq ON exam_terms(campus_id, academic_year_id, code);

CREATE TABLE IF NOT EXISTS exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  exam_term_id uuid NOT NULL REFERENCES exam_terms(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  name text NOT NULL,
  exam_type text NOT NULL DEFAULT 'mid_term',
  grading_scale jsonb NOT NULL DEFAULT '[]'::jsonb,
  moderation_status text NOT NULL DEFAULT 'pending',
  moderation_rule jsonb,
  moderated_by_user_id uuid,
  approved_by_user_id uuid,
  approval_notes text,
  approved_at timestamptz,
  published_by_user_id uuid,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exam_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  grade_id uuid NOT NULL REFERENCES grades(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  exam_date text NOT NULL,
  start_time text NOT NULL,
  end_time text NOT NULL,
  room_id uuid REFERENCES rooms(id) ON DELETE SET NULL,
  invigilator_user_id uuid,
  max_marks integer NOT NULL DEFAULT 100,
  pass_marks integer NOT NULL DEFAULT 33,
  seating_layout jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS exam_schedules_exam_grade_subj_uq ON exam_schedules(exam_id, grade_id, subject_id);

CREATE TABLE IF NOT EXISTS question_banks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  grade_id uuid NOT NULL REFERENCES grades(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  name text NOT NULL,
  blueprint jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  question_bank_id uuid NOT NULL REFERENCES question_banks(id) ON DELETE CASCADE,
  outcome_id uuid REFERENCES curriculum_outcomes(id) ON DELETE SET NULL,
  question_type text NOT NULL DEFAULT 'mcq',
  prompt text NOT NULL,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  correct_option_index integer,
  marks integer NOT NULL DEFAULT 1,
  difficulty text NOT NULL DEFAULT 'medium',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cbt_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  exam_schedule_id uuid NOT NULL REFERENCES exam_schedules(id) ON DELETE CASCADE,
  question_bank_id uuid NOT NULL REFERENCES question_banks(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  question_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  autosaved_at timestamptz,
  started_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  expires_at timestamptz NOT NULL,
  auto_score integer,
  status text NOT NULL DEFAULT 'in_progress'
);
CREATE UNIQUE INDEX IF NOT EXISTS cbt_attempts_sched_student_uq ON cbt_attempts(exam_schedule_id, student_id);

CREATE TABLE IF NOT EXISTS exam_rubrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  outcome_id uuid REFERENCES curriculum_outcomes(id) ON DELETE SET NULL,
  title text NOT NULL,
  criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marks_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  exam_schedule_id uuid NOT NULL REFERENCES exam_schedules(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  raw_marks integer NOT NULL DEFAULT 0,
  moderated_marks integer NOT NULL DEFAULT 0,
  is_absent boolean NOT NULL DEFAULT false,
  rubric_scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  grade_letter text NOT NULL DEFAULT 'E',
  remarks text,
  entered_by_user_id uuid NOT NULL,
  moderation_applied boolean NOT NULL DEFAULT false,
  locked_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS marks_entries_sched_student_uq ON marks_entries(exam_schedule_id, student_id);
CREATE INDEX IF NOT EXISTS marks_entries_section_subject_idx ON marks_entries(section_id, subject_id);

CREATE TABLE IF NOT EXISTS admit_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  roll_number text NOT NULL,
  room_id uuid REFERENCES rooms(id) ON DELETE SET NULL,
  seat_number text NOT NULL,
  verification_token text NOT NULL,
  status text NOT NULL DEFAULT 'issued',
  issued_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS admit_cards_exam_student_uq ON admit_cards(exam_id, student_id);
CREATE UNIQUE INDEX IF NOT EXISTS admit_cards_token_uq ON admit_cards(verification_token);

CREATE TABLE IF NOT EXISTS report_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  card_type text NOT NULL DEFAULT 'academic_report',
  template_name text NOT NULL,
  summary_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  overall_percentage_bp integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'published',
  published_by_user_id uuid,
  published_at timestamptz,
  verification_token text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS report_cards_exam_student_type_uq ON report_cards(exam_id, student_id, card_type);
CREATE UNIQUE INDEX IF NOT EXISTS report_cards_token_uq ON report_cards(verification_token);

CREATE TABLE IF NOT EXISTS marks_reevaluation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  marks_entry_id uuid NOT NULL REFERENCES marks_entries(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  requested_by_user_id uuid NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  previous_marks integer NOT NULL,
  revised_marks integer,
  decision_notes text,
  decided_by_user_id uuid,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION verify_exam_credential(p_token text)
RETURNS TABLE(kind text, document_id uuid, student_name text, exam_name text, status text, issued_or_published_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
    SELECT 'admit_card'::text, a.id, trim(s.first_name || ' ' || s.last_name), e.name, a.status, a.issued_at
    FROM admit_cards a
    JOIN students s ON s.id = a.student_id
    JOIN exams e ON e.id = a.exam_id
    WHERE a.verification_token = p_token
    UNION ALL
    SELECT r.card_type, r.id, trim(s.first_name || ' ' || s.last_name), e.name, r.status, COALESCE(r.published_at, r.created_at)
    FROM report_cards r
    JOIN students s ON s.id = r.student_id
    JOIN exams e ON e.id = r.exam_id
    WHERE r.verification_token = p_token
    LIMIT 1;
END;
$$;

DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'curriculum_outcomes', 'question_banks', 'questions', 'exam_rubrics'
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

  FOREACH tbl IN ARRAY ARRAY[
    'lesson_plans', 'homework_assignments', 'homework_submissions', 'syllabus_progress',
    'academic_interventions', 'exam_terms', 'exams', 'exam_schedules', 'cbt_attempts',
    'marks_entries', 'admit_cards', 'report_cards', 'marks_reevaluation_requests'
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
      curriculum_outcomes, lesson_plans, homework_assignments, homework_submissions,
      syllabus_progress, academic_interventions, exam_terms, exams, exam_schedules,
      question_banks, questions, cbt_attempts, exam_rubrics, marks_entries,
      admit_cards, report_cards, marks_reevaluation_requests
    TO campusos_app;
    GRANT EXECUTE ON FUNCTION verify_exam_credential(text) TO campusos_app;
  END IF;
END
$$;
