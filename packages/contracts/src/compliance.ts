import { z } from 'zod';

export const RetentionCategorySchema = z.enum([
  'student_profile',
  'health_records',
  'attendance_logs',
  'communication_logs',
  'audit_logs',
]);

export const UpsertRetentionPolicySchema = z.object({
  schoolId: z.string().uuid(),
  category: RetentionCategorySchema,
  retentionDays: z.number().int().min(30).max(36500),
  autoAnonymize: z.boolean().default(false),
});

export const CreateLegalHoldSchema = z.object({
  schoolId: z.string().uuid(),
  targetType: z.enum(['student', 'school']),
  targetId: z.string().uuid(),
  reason: z.string().min(5).max(500),
  caseReference: z.string().min(2).max(120),
});

export const CreateErasureJobSchema = z.object({
  schoolId: z.string().uuid(),
  studentId: z.string().uuid(),
  reason: z.string().min(5).max(500),
  dsrId: z.string().uuid().optional(),
});

export const RotateKmsKeySchema = z.object({
  schoolId: z.string().uuid(),
  keyAlias: z.string().min(3).max(120),
  reason: z.string().min(4).max(300),
});

export const RunDrDrillSchema = z.object({
  mode: z.enum(['pg_dump_isolated_restore', 'checksum_verify']).default('pg_dump_isolated_restore'),
  notes: z.string().max(400).optional(),
});
