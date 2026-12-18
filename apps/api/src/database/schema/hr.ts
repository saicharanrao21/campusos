import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { campuses, schools } from './core.js';
import { users } from './identity.js';

export const hrDepartments = pgTable(
  'hr_departments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('hr_departments_school_code_uq').on(t.schoolId, t.code)],
);

export const employees = pgTable(
  'employees',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id')
      .notNull()
      .references(() => campuses.id, { onDelete: 'cascade' }),
    departmentId: uuid('department_id').references(() => hrDepartments.id, { onDelete: 'set null' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    employeeCode: text('employee_code').notNull(),
    fullName: text('full_name').notNull(),
    designation: text('designation').notNull(),
    contractType: text('contract_type').notNull().default('permanent'),
    joiningDate: text('joining_date').notNull(),
    lastWorkingDay: text('last_working_day'),
    pfUan: text('pf_uan'),
    esiNumber: text('esi_number'),
    status: text('status').notNull().default('onboarding'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('employees_school_code_uq').on(t.schoolId, t.employeeCode)],
);

export const staffOnboardingChecklists = pgTable(
  'staff_onboarding_checklists',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    employeeId: uuid('employee_id')
      .notNull()
      .references(() => employees.id, { onDelete: 'cascade' }),
    policeVerificationStatus: text('police_verification_status').notNull().default('pending'),
    pocsoDeclarationSigned: boolean('pocso_declaration_signed').notNull().default(false),
    documentsVerified: boolean('documents_verified').notNull().default(false),
    completedByUserId: uuid('completed_by_user_id'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [uniqueIndex('staff_onboarding_emp_uq').on(t.employeeId)],
);

export const staffAttendanceLogs = pgTable(
  'staff_attendance_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    employeeId: uuid('employee_id')
      .notNull()
      .references(() => employees.id, { onDelete: 'cascade' }),
    attendanceDate: text('attendance_date').notNull(),
    monthKey: text('month_key').notNull(),
    status: text('status').notNull(),
    source: text('source').notNull().default('manual'),
    correctedByUserId: uuid('corrected_by_user_id'),
    correctionReason: text('correction_reason'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('staff_att_emp_date_uq').on(t.employeeId, t.attendanceDate)],
);

export const hrLeaveTypes = pgTable(
  'hr_leave_types',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    annualQuotaDays: integer('annual_quota_days').notNull().default(12),
    isPaid: boolean('is_paid').notNull().default(true),
  },
  (t) => [uniqueIndex('hr_leave_types_school_code_uq').on(t.schoolId, t.code)],
);

export const staffLeaveRequests = pgTable('staff_leave_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  employeeId: uuid('employee_id')
    .notNull()
    .references(() => employees.id, { onDelete: 'cascade' }),
  leaveTypeId: uuid('leave_type_id')
    .notNull()
    .references(() => hrLeaveTypes.id, { onDelete: 'restrict' }),
  fromDate: text('from_date').notNull(),
  toDate: text('to_date').notNull(),
  daysCount: integer('days_count').notNull(),
  monthKey: text('month_key').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'),
  reviewedByUserId: uuid('reviewed_by_user_id'),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const salaryStructures = pgTable(
  'salary_structures',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    employeeId: uuid('employee_id')
      .notNull()
      .references(() => employees.id, { onDelete: 'cascade' }),
    basicPaise: integer('basic_paise').notNull(),
    hraPaise: integer('hra_paise').notNull().default(0),
    allowancesPaise: integer('allowances_paise').notNull().default(0),
    pfEmployeePaise: integer('pf_employee_paise').notNull().default(0),
    pfEmployerPaise: integer('pf_employer_paise').notNull().default(0),
    esiPaise: integer('esi_paise').notNull().default(0),
    professionalTaxPaise: integer('professional_tax_paise').notNull().default(20000),
    tdsPaise: integer('tds_paise').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('salary_structures_emp_uq').on(t.employeeId)],
);

export const payrollRuns = pgTable(
  'payroll_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    monthKey: text('month_key').notNull(),
    status: text('status').notNull().default('finalized_locked'),
    totalGrossPaise: integer('total_gross_paise').notNull().default(0),
    totalDeductionsPaise: integer('total_deductions_paise').notNull().default(0),
    totalNetPaise: integer('total_net_paise').notNull().default(0),
    journalEntryId: uuid('journal_entry_id'),
    finalizedByUserId: uuid('finalized_by_user_id'),
    finalizedAt: timestamp('finalized_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('payroll_runs_campus_month_uq').on(t.campusId, t.monthKey)],
);

export const payslips = pgTable(
  'payslips',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    payrollRunId: uuid('payroll_run_id')
      .notNull()
      .references(() => payrollRuns.id, { onDelete: 'cascade' }),
    employeeId: uuid('employee_id')
      .notNull()
      .references(() => employees.id, { onDelete: 'cascade' }),
    monthKey: text('month_key').notNull(),
    lopDays: integer('lop_days').notNull().default(0),
    grossPaise: integer('gross_paise').notNull(),
    claimsReimbursementPaise: integer('claims_reimbursement_paise').notNull().default(0),
    pfDeductionPaise: integer('pf_deduction_paise').notNull().default(0),
    esiDeductionPaise: integer('esi_deduction_paise').notNull().default(0),
    ptDeductionPaise: integer('pt_deduction_paise').notNull().default(0),
    tdsDeductionPaise: integer('tds_deduction_paise').notNull().default(0),
    lopDeductionPaise: integer('lop_deduction_paise').notNull().default(0),
    netPayablePaise: integer('net_payable_paise').notNull(),
    breakdownJson: jsonb('breakdown_json').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('payslips_run_emp_uq').on(t.payrollRunId, t.employeeId)],
);

export const staffExpenseClaims = pgTable('staff_expense_claims', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  employeeId: uuid('employee_id')
    .notNull()
    .references(() => employees.id, { onDelete: 'cascade' }),
  claimType: text('claim_type').notNull().default('reimbursement'),
  amountPaise: integer('amount_paise').notNull(),
  description: text('description').notNull(),
  monthKey: text('month_key').notNull(),
  status: text('status').notNull().default('pending'),
  approvedByUserId: uuid('approved_by_user_id'),
  payrollRunId: uuid('payroll_run_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const staffCpdRecords = pgTable('staff_cpd_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  employeeId: uuid('employee_id')
    .notNull()
    .references(() => employees.id, { onDelete: 'cascade' }),
  recordType: text('record_type').notNull().default('cpd_training'),
  title: text('title').notNull(),
  hoursLogged: integer('hours_logged').notNull().default(0),
  ratingOrOutcome: text('rating_or_outcome').notNull(),
  completedDate: text('completed_date').notNull(),
  recordedByUserId: uuid('recorded_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const staffExits = pgTable(
  'staff_exits',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    employeeId: uuid('employee_id')
      .notNull()
      .references(() => employees.id, { onDelete: 'cascade' }),
    lastWorkingDay: text('last_working_day').notNull(),
    exitReason: text('exit_reason').notNull(),
    noticeRecoveryPaise: integer('notice_recovery_paise').notNull().default(0),
    gratuityOrBonusPaise: integer('gratuity_or_bonus_paise').notNull().default(0),
    finalSettlementPaise: integer('final_settlement_paise').notNull().default(0),
    accessRevokedAt: timestamp('access_revoked_at', { withTimezone: true }),
    processedByUserId: uuid('processed_by_user_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('staff_exits_emp_uq').on(t.employeeId)],
);
