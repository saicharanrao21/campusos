DROP TABLE IF EXISTS lms_discussions CASCADE;
DROP TABLE IF EXISTS lms_portfolios CASCADE;
DROP TABLE IF EXISTS lms_quiz_submissions CASCADE;
DROP TABLE IF EXISTS lms_quizzes CASCADE;
DROP TABLE IF EXISTS lms_live_sessions CASCADE;
DROP TABLE IF EXISTS lms_submissions CASCADE;
DROP TABLE IF EXISTS lms_assignments CASCADE;
DROP TABLE IF EXISTS lms_resources CASCADE;
DROP TABLE IF EXISTS lms_units CASCADE;
DROP TABLE IF EXISTS lms_courses CASCADE;

UPDATE roles
SET permissions = (
  SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb)
  FROM jsonb_array_elements_text(permissions) AS elem
  WHERE elem NOT IN ('lms:courses:manage', 'lms:learn', 'principal:dashboard:read')
);
