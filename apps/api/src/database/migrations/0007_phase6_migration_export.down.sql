-- Migration: 0007_phase6_migration_export (DOWN / ROLLBACK)
DROP TABLE IF EXISTS tenant_export_jobs;
DROP TABLE IF EXISTS student_merge_logs;
DROP TABLE IF EXISTS import_rows;
DROP TABLE IF EXISTS import_jobs;

UPDATE roles SET permissions = '["platform:tenants:manage","platform:plans:manage","platform:flags:manage","platform:incidents:manage","platform:audit:read","platform:impersonation:approve"]'::jsonb WHERE id = 'ROLE-001';
UPDATE roles SET permissions = '["org:manage","schools:create","schools:manage","school:setup:manage","campus:setup:manage","users:manage","roles:assign","roles:delegate","audit:read","finance:ledger:read","privacy:dsr:approve","platform:impersonation:approve","students:read","students:write","students:consent:manage","students:transfer:manage","students:rollover:manage","students:certificates:issue","students:gatepass:manage","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read"]'::jsonb WHERE id = 'ROLE-002';
UPDATE roles SET permissions = '["school:setup:manage","campus:setup:manage","users:manage","roles:assign","audit:read","students:read","students:write","students:consent:manage","students:transfer:manage","students:rollover:manage","students:certificates:issue","students:gatepass:manage","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","communication:send","platform:impersonation:approve"]'::jsonb WHERE id = 'ROLE-004';
UPDATE roles SET permissions = '["campus:setup:manage","students:read","students:write","students:transfer:manage","students:gatepass:manage","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","academics:attendance:correct_approve","communication:send"]'::jsonb WHERE id = 'ROLE-005';
UPDATE roles SET permissions = '["admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read"]'::jsonb WHERE id = 'ROLE-008';
UPDATE roles SET permissions = '["finance:structures:manage","finance:collection:record","finance:ledger:read","finance:ledger:post","students:certificates:issue"]'::jsonb WHERE id = 'ROLE-010';
UPDATE roles SET permissions = '["audit:read","finance:ledger:read"]'::jsonb WHERE id = 'ROLE-019';
