import { z } from 'zod';

export const AnalyticsDomainSchema = z.enum([
  'attendance',
  'admissions',
  'fees',
  'academics',
  'multi_campus',
]);

export const CreateSavedReportSchema = z.object({
  schoolId: z.string().uuid(),
  name: z.string().min(2).max(160),
  domain: AnalyticsDomainSchema,
  filters: z.record(z.string(), z.unknown()).default({}),
  scheduleCron: z.string().max(64).optional(),
});

export const AiSemanticDomainSchema = z.enum([
  'attendance_summary',
  'admissions_funnel',
  'fee_collection',
  'academic_performance',
  'campus_comparison',
]);

export const AiSemanticQuerySchema = z.object({
  schoolId: z.string().uuid(),
  promptText: z.string().min(3).max(500),
  domain: AiSemanticDomainSchema,
  requestedColumns: z.array(z.string().min(1).max(60)).default([]),
});

export const CreateAiDraftSchema = z.object({
  schoolId: z.string().uuid(),
  draftType: z.enum(['lesson_plan', 'parent_circular', 'intervention_note']),
  topic: z.string().min(2).max(200),
  targetLocale: z.enum(['en', 'te', 'hi']).default('en'),
});

export const TriageAnomalySchema = z.object({
  status: z.enum(['acknowledged', 'dismissed']),
  resolutionNote: z.string().min(2).max(500),
});
