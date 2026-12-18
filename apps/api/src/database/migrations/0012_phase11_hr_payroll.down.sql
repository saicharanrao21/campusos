DROP FUNCTION IF EXISTS revoke_employee_sessions(uuid, uuid);
DROP TABLE IF EXISTS staff_exits CASCADE;
DROP TABLE IF EXISTS staff_cpd_records CASCADE;
DROP TABLE IF EXISTS staff_expense_claims CASCADE;
DROP TABLE IF EXISTS payslips CASCADE;
DROP TABLE IF EXISTS payroll_runs CASCADE;
DROP TABLE IF EXISTS salary_structures CASCADE;
DROP TABLE IF EXISTS staff_leave_requests CASCADE;
DROP TABLE IF EXISTS hr_leave_types CASCADE;
DROP TABLE IF EXISTS staff_attendance_logs CASCADE;
DROP TABLE IF EXISTS staff_onboarding_checklists CASCADE;
DROP TABLE IF EXISTS employees CASCADE;
DROP TABLE IF EXISTS hr_departments CASCADE;

UPDATE roles SET permissions = COALESCE((
  SELECT jsonb_agg(elem) FROM jsonb_array_elements_text(permissions) AS elem
  WHERE elem NOT IN ('hr:staff:manage','hr:attendance:manage','hr:leave:approve','hr:salary:read','hr:self:read')
), '[]'::jsonb) WHERE id IN ('ROLE-002','ROLE-004','ROLE-005','ROLE-006','ROLE-010','ROLE-011','ROLE-012');

UPDATE roles SET permissions = COALESCE((
  SELECT jsonb_agg(elem) FROM jsonb_array_elements_text(permissions) AS elem
  WHERE elem <> 'hr:payroll:run'
), '[]'::jsonb) WHERE id = 'ROLE-010';
