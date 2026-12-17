import { z } from 'zod';

export const ParseImportJobSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  entityType: z.enum(['students_guardians', 'fee_opening_balances', 'staff']).default('students_guardians'),
  fileName: z.string().min(2).max(160),
  fileFormat: z.enum(['csv', 'xlsx']),
  csvContent: z.string().optional(),
  xlsxBase64: z.string().optional(),
});

export const DryRunImportSchema = z.object({
  columnMapping: z.record(z.string(), z.string()),
  defaultAcademicYearId: z.string().uuid().optional(),
});

export const CommitImportSchema = z.object({
  approvalNote: z.string().max(300).optional(),
});

export const PreviewMergeSchema = z.object({
  primaryStudentId: z.string().uuid(),
  secondaryStudentId: z.string().uuid(),
});

export const CommitMergeSchema = z.object({
  primaryStudentId: z.string().uuid(),
  secondaryStudentId: z.string().uuid(),
  reason: z.string().min(4).max(300),
});

export const CreateTenantExportSchema = z.object({
  schoolId: z.string().uuid().optional().nullable(),
  exportScope: z.enum(['full_tenant_exit', 'student_directory', 'audit_trail']).default('full_tenant_exit'),
  format: z.enum(['json_bundle', 'csv', 'xlsx']).default('json_bundle'),
});
