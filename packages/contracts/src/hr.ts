import { z } from 'zod';

export const CreateDepartmentSchema = z.object({
  schoolId: z.string().uuid(),
  code: z.string().min(2).max(32),
  name: z.string().min(2).max(120),
});

export const CreateEmployeeSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  departmentId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  employeeCode: z.string().min(2).max(40),
  fullName: z.string().min(2).max(160),
  designation: z.string().min(2).max(120),
  contractType: z.enum(['permanent', 'contractual', 'probation']).default('permanent'),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  pfUan: z.string().max(32).optional(),
  esiNumber: z.string().max(32).optional(),
});

export const CompleteOnboardingSchema = z.object({
  policeVerificationStatus: z.enum(['pending', 'verified', 'rejected']),
  pocsoDeclarationSigned: z.boolean(),
  documentsVerified: z.boolean(),
});

export const RecordStaffAttendanceSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  employeeId: z.string().uuid(),
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(['present', 'absent', 'half_day', 'on_leave', 'late']),
  source: z.enum(['manual', 'biometric_edge', 'leave_sync']).default('manual'),
  correctionReason: z.string().max(300).optional(),
});

export const CreateLeaveTypeSchema = z.object({
  schoolId: z.string().uuid(),
  code: z.string().min(2).max(16),
  name: z.string().min(2).max(80),
  annualQuotaDays: z.number().int().min(0).max(365).default(12),
  isPaid: z.boolean().default(true),
});

export const RequestStaffLeaveSchema = z.object({
  employeeId: z.string().uuid(),
  leaveTypeId: z.string().uuid(),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  daysCount: z.number().int().min(1).max(60),
  reason: z.string().min(3).max(500),
});

export const ReviewStaffLeaveSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
});

export const UpsertSalaryStructureSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  employeeId: z.string().uuid(),
  basicPaise: z.number().int().min(0),
  hraPaise: z.number().int().min(0).default(0),
  allowancesPaise: z.number().int().min(0).default(0),
  pfEmployeePaise: z.number().int().min(0).default(0),
  pfEmployerPaise: z.number().int().min(0).default(0),
  esiPaise: z.number().int().min(0).default(0),
  professionalTaxPaise: z.number().int().min(0).default(20000),
  tdsPaise: z.number().int().min(0).default(0),
});

export const RunPayrollSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  monthKey: z.string().regex(/^\d{4}-\d{2}$/),
  finalizeLock: z.boolean().default(true),
});

export const CreateExpenseClaimSchema = z.object({
  employeeId: z.string().uuid(),
  claimType: z.enum(['reimbursement', 'salary_advance', 'travel']).default('reimbursement'),
  amountPaise: z.number().int().positive().max(50_000_000),
  description: z.string().min(3).max(300),
  monthKey: z.string().regex(/^\d{4}-\d{2}$/),
});

export const ReviewExpenseClaimSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
});

export const RecordCpdOrAppraisalSchema = z.object({
  employeeId: z.string().uuid(),
  recordType: z.enum(['cpd_training', 'appraisal']).default('cpd_training'),
  title: z.string().min(2).max(160),
  hoursLogged: z.number().int().min(0).max(500).default(0),
  ratingOrOutcome: z.string().min(1).max(160),
  completedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const ProcessStaffExitSchema = z.object({
  employeeId: z.string().uuid(),
  lastWorkingDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  exitReason: z.string().min(3).max(400),
  noticeRecoveryPaise: z.number().int().min(0).default(0),
  gratuityOrBonusPaise: z.number().int().min(0).default(0),
});
