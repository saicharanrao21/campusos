-- Phase 11: HR Directory, Onboarding, Attendance/Leaves, Statutory Payroll & Lock, Claims, CPD & Exit Settlement
UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["hr:staff:manage","hr:attendance:manage","hr:leave:approve","hr:self:read"]'::jsonb
  ) AS elem
) WHERE id IN ('ROLE-002','ROLE-004','ROLE-006');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["hr:attendance:manage","hr:self:read"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-005';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["hr:salary:read","hr:payroll:run","hr:self:read"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-010';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["hr:staff:manage","hr:attendance:manage","hr:leave:approve","hr:salary:read","hr:payroll:run","hr:self:read"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-011';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["hr:self:read"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-012';

CREATE TABLE IF NOT EXISTS hr_departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS hr_departments_school_code_uq ON hr_departments(school_id, code);

CREATE TABLE IF NOT EXISTS employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  department_id uuid REFERENCES hr_departments(id) ON DELETE SET NULL,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  employee_code text NOT NULL,
  full_name text NOT NULL,
  designation text NOT NULL,
  contract_type text NOT NULL DEFAULT 'permanent',
  joining_date text NOT NULL,
  last_working_day text,
  pf_uan text,
  esi_number text,
  status text NOT NULL DEFAULT 'onboarding',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS employees_school_code_uq ON employees(school_id, employee_code);

CREATE TABLE IF NOT EXISTS staff_onboarding_checklists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  police_verification_status text NOT NULL DEFAULT 'pending',
  pocso_declaration_signed boolean NOT NULL DEFAULT false,
  documents_verified boolean NOT NULL DEFAULT false,
  completed_by_user_id uuid,
  completed_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS staff_onboarding_emp_uq ON staff_onboarding_checklists(employee_id);

CREATE TABLE IF NOT EXISTS staff_attendance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  attendance_date text NOT NULL,
  month_key text NOT NULL,
  status text NOT NULL,
  source text NOT NULL DEFAULT 'manual',
  corrected_by_user_id uuid,
  correction_reason text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS staff_att_emp_date_uq ON staff_attendance_logs(employee_id, attendance_date);

CREATE TABLE IF NOT EXISTS hr_leave_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  annual_quota_days integer NOT NULL DEFAULT 12,
  is_paid boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX IF NOT EXISTS hr_leave_types_school_code_uq ON hr_leave_types(school_id, code);

CREATE TABLE IF NOT EXISTS staff_leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  leave_type_id uuid NOT NULL REFERENCES hr_leave_types(id) ON DELETE RESTRICT,
  from_date text NOT NULL,
  to_date text NOT NULL,
  days_count integer NOT NULL,
  month_key text NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  reviewed_by_user_id uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS salary_structures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  basic_paise integer NOT NULL,
  hra_paise integer NOT NULL DEFAULT 0,
  allowances_paise integer NOT NULL DEFAULT 0,
  pf_employee_paise integer NOT NULL DEFAULT 0,
  pf_employer_paise integer NOT NULL DEFAULT 0,
  esi_paise integer NOT NULL DEFAULT 0,
  professional_tax_paise integer NOT NULL DEFAULT 20000,
  tds_paise integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS salary_structures_emp_uq ON salary_structures(employee_id);

CREATE TABLE IF NOT EXISTS payroll_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  month_key text NOT NULL,
  status text NOT NULL DEFAULT 'finalized_locked',
  total_gross_paise integer NOT NULL DEFAULT 0,
  total_deductions_paise integer NOT NULL DEFAULT 0,
  total_net_paise integer NOT NULL DEFAULT 0,
  journal_entry_id uuid,
  finalized_by_user_id uuid,
  finalized_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS payroll_runs_campus_month_uq ON payroll_runs(campus_id, month_key);

CREATE TABLE IF NOT EXISTS payslips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  payroll_run_id uuid NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  month_key text NOT NULL,
  lop_days integer NOT NULL DEFAULT 0,
  gross_paise integer NOT NULL,
  claims_reimbursement_paise integer NOT NULL DEFAULT 0,
  pf_deduction_paise integer NOT NULL DEFAULT 0,
  esi_deduction_paise integer NOT NULL DEFAULT 0,
  pt_deduction_paise integer NOT NULL DEFAULT 0,
  tds_deduction_paise integer NOT NULL DEFAULT 0,
  lop_deduction_paise integer NOT NULL DEFAULT 0,
  net_payable_paise integer NOT NULL,
  breakdown_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS payslips_run_emp_uq ON payslips(payroll_run_id, employee_id);

CREATE TABLE IF NOT EXISTS staff_expense_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  claim_type text NOT NULL DEFAULT 'reimbursement',
  amount_paise integer NOT NULL,
  description text NOT NULL,
  month_key text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  approved_by_user_id uuid,
  payroll_run_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS staff_cpd_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  record_type text NOT NULL DEFAULT 'cpd_training',
  title text NOT NULL,
  hours_logged integer NOT NULL DEFAULT 0,
  rating_or_outcome text NOT NULL,
  completed_date text NOT NULL,
  recorded_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS staff_exits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  last_working_day text NOT NULL,
  exit_reason text NOT NULL,
  notice_recovery_paise integer NOT NULL DEFAULT 0,
  gratuity_or_bonus_paise integer NOT NULL DEFAULT 0,
  final_settlement_paise integer NOT NULL DEFAULT 0,
  access_revoked_at timestamptz,
  processed_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS staff_exits_emp_uq ON staff_exits(employee_id);

CREATE OR REPLACE FUNCTION revoke_employee_sessions(p_org_id uuid, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE sessions
  SET revoked_at = now(), revoke_reason = 'staff_exit_settlement'
  WHERE organization_id = p_org_id AND user_id = p_user_id AND revoked_at IS NULL;
END;
$$;

DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'hr_departments', 'staff_onboarding_checklists', 'hr_leave_types'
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
    'employees', 'staff_attendance_logs', 'staff_leave_requests', 'salary_structures',
    'payroll_runs', 'payslips', 'staff_expense_claims', 'staff_cpd_records', 'staff_exits'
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
      hr_departments, employees, staff_onboarding_checklists, staff_attendance_logs,
      hr_leave_types, staff_leave_requests, salary_structures, payroll_runs, payslips,
      staff_expense_claims, staff_cpd_records, staff_exits
    TO campusos_app;
    GRANT EXECUTE ON FUNCTION revoke_employee_sessions(uuid, uuid) TO campusos_app;
  END IF;
END
$$;
