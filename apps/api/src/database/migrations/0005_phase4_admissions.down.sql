-- Migration: 0005_phase4_admissions (DOWN / ROLLBACK)
DROP FUNCTION IF EXISTS resolve_public_application_scope(text, text);
DROP FUNCTION IF EXISTS resolve_public_school_for_admissions(text, text);

DROP TABLE IF EXISTS lifecycle_events;
DROP TABLE IF EXISTS enrolments;
DROP TABLE IF EXISTS student_guardians;
DROP TABLE IF EXISTS duplicate_candidates;
DROP TABLE IF EXISTS admission_payments;
DROP TABLE IF EXISTS offers;
DROP TABLE IF EXISTS waitlists;
DROP TABLE IF EXISTS admission_assessments;
DROP TABLE IF EXISTS applicant_documents;
DROP TABLE IF EXISTS applications;
DROP TABLE IF EXISTS students;
DROP TABLE IF EXISTS guardians;
DROP TABLE IF EXISTS enquiry_followups;
DROP TABLE IF EXISTS enquiries;
DROP TABLE IF EXISTS enquiry_sources;

UPDATE roles SET permissions = '["org:manage","schools:create","schools:manage","school:setup:manage","campus:setup:manage","users:manage","roles:assign","roles:delegate","audit:read","finance:ledger:read","privacy:dsr:approve","platform:impersonation:approve"]'::jsonb WHERE id = 'ROLE-002';
UPDATE roles SET permissions = '["schools:manage","audit:read","students:read","finance:ledger:read"]'::jsonb WHERE id = 'ROLE-003';
UPDATE roles SET permissions = '["school:setup:manage","campus:setup:manage","users:manage","roles:assign","audit:read","students:read","students:write","admissions:manage","communication:send","platform:impersonation:approve"]'::jsonb WHERE id = 'ROLE-004';
UPDATE roles SET permissions = '["campus:setup:manage","students:read","students:write","admissions:manage","academics:attendance:correct_approve","communication:send"]'::jsonb WHERE id = 'ROLE-005';
UPDATE roles SET permissions = '["students:read","students:safeguarding:read","academics:attendance:correct_approve","academics:timetable:manage","exams:publish","finance:refund:approve"]'::jsonb WHERE id = 'ROLE-006';
UPDATE roles SET permissions = '["students:read","academics:timetable:manage"]'::jsonb WHERE id = 'ROLE-007';
UPDATE roles SET permissions = '["admissions:manage"]'::jsonb WHERE id = 'ROLE-008';
