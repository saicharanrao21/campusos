-- Migration: 0006_phase5_students_lifecycle (DOWN / ROLLBACK)
DROP FUNCTION IF EXISTS verify_public_certificate(text, text);

DROP TABLE IF EXISTS alumni_profiles;
DROP TABLE IF EXISTS student_certificates;
DROP TABLE IF EXISTS promotion_items;
DROP TABLE IF EXISTS promotion_batches;
DROP TABLE IF EXISTS student_transfers;
DROP TABLE IF EXISTS gate_passes;
DROP TABLE IF EXISTS student_interventions;
DROP TABLE IF EXISTS discipline_records;
DROP TABLE IF EXISTS data_subject_requests;
DROP TABLE IF EXISTS consent_records;
DROP TABLE IF EXISTS privacy_notices;
DROP TABLE IF EXISTS health_records;
DROP TABLE IF EXISTS student_documents;
DROP TABLE IF EXISTS authorized_pickups;
DROP TABLE IF EXISTS student_addresses;
DROP TABLE IF EXISTS student_identifiers;

UPDATE roles SET permissions = '["org:manage","schools:create","schools:manage","school:setup:manage","campus:setup:manage","users:manage","roles:assign","roles:delegate","audit:read","finance:ledger:read","privacy:dsr:approve","platform:impersonation:approve","students:read","students:write","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read"]'::jsonb WHERE id = 'ROLE-002';
UPDATE roles SET permissions = '["schools:manage","audit:read","students:read","finance:ledger:read","admissions:report:read"]'::jsonb WHERE id = 'ROLE-003';
UPDATE roles SET permissions = '["school:setup:manage","campus:setup:manage","users:manage","roles:assign","audit:read","students:read","students:write","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","communication:send","platform:impersonation:approve"]'::jsonb WHERE id = 'ROLE-004';
UPDATE roles SET permissions = '["campus:setup:manage","students:read","students:write","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","academics:attendance:correct_approve","communication:send"]'::jsonb WHERE id = 'ROLE-005';
UPDATE roles SET permissions = '["students:read","students:safeguarding:read","admissions:assess","admissions:waitlist","admissions:offer","admissions:report:read","academics:attendance:correct_approve","academics:timetable:manage","exams:publish","finance:refund:approve"]'::jsonb WHERE id = 'ROLE-006';
UPDATE roles SET permissions = '["students:read","academics:timetable:manage","admissions:assess"]'::jsonb WHERE id = 'ROLE-007';
UPDATE roles SET permissions = '["admissions:manage","students:read"]'::jsonb WHERE id = 'ROLE-009';
UPDATE roles SET permissions = '["finance:structures:manage","finance:collection:record","finance:ledger:read","finance:ledger:post"]'::jsonb WHERE id = 'ROLE-010';
UPDATE roles SET permissions = '["transport:trip:run"]'::jsonb WHERE id = 'ROLE-015';
UPDATE roles SET permissions = '["family:children:read","family:fees:pay"]'::jsonb WHERE id = 'ROLE-017';
