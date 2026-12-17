import { z } from 'zod';

export const EnquiryStageSchema = z.enum([
  'new',
  'contacted',
  'visit_scheduled',
  'applied',
  'converted',
  'closed',
]);

export const ApplicationStageSchema = z.enum([
  'draft',
  'submitted',
  'docs_verified',
  'assessed',
  'waitlisted',
  'offered',
  'accepted',
  'declined',
  'converted',
  'withdrawn',
]);

export const ApplicantDocTypeSchema = z.enum([
  'birth_certificate',
  'previous_tc',
  'report_card',
  'guardian_id',
  'immunization',
  'passport_photo',
  'address_proof',
]);

export const CreateEnquirySourceSchema = z.object({
  schoolId: z.string().uuid(),
  channel: z.enum(['walk_in', 'website', 'whatsapp', 'referral', 'campaign', 'phone']),
  name: z.string().min(2).max(120),
  utmSource: z.string().max(80).optional().nullable(),
  utmMedium: z.string().max(80).optional().nullable(),
  utmCampaign: z.string().max(120).optional().nullable(),
  budgetPaise: z.number().int().min(0).max(500_000_000).default(0),
});

export const CreateEnquirySchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  childName: z.string().min(2).max(120),
  childDob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  gender: z.enum(['female', 'male', 'non_binary', 'prefer_not_to_say']).default('prefer_not_to_say'),
  guardianName: z.string().min(2).max(120),
  guardianPhone: z.string().min(8).max(20),
  guardianEmail: z.string().email().optional().nullable(),
  sourceId: z.string().uuid().optional().nullable(),
  utmSource: z.string().max(80).optional().nullable(),
  utmMedium: z.string().max(80).optional().nullable(),
  utmCampaign: z.string().max(120).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  slaHours: z.number().int().min(1).max(720).default(24),
});

export const AssignEnquirySchema = z.object({
  assignedToUserId: z.string().uuid(),
  slaDueAt: z.string().datetime().optional(),
  stage: EnquiryStageSchema.optional(),
});

export const LogFollowupSchema = z.object({
  channel: z.enum(['call', 'whatsapp', 'email', 'campus_visit']),
  summary: z.string().min(3).max(500),
  outcome: z.enum(['connected', 'no_answer', 'callback_requested', 'visit_booked', 'completed']),
  dueAt: z.string().datetime().optional(),
  markCompleted: z.boolean().default(true),
});

export const CreateApplicationSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  enquiryId: z.string().uuid().optional().nullable(),
  childFirstName: z.string().min(1).max(80),
  childLastName: z.string().min(1).max(80),
  childDob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  gender: z.enum(['female', 'male', 'non_binary', 'prefer_not_to_say']).default('prefer_not_to_say'),
  guardianName: z.string().min(2).max(120),
  guardianPhone: z.string().min(8).max(20),
  guardianEmail: z.string().email().optional().nullable(),
  guardianRelation: z.enum(['mother', 'father', 'guardian']).default('guardian'),
  customFormId: z.string().uuid().optional().nullable(),
  customAnswers: z.record(z.string(), z.unknown()).default({}),
  submitImmediately: z.boolean().default(true),
  applicationFeePaise: z.number().int().min(0).max(5_000_000).default(50000),
});

export const ApplicantPortalApplySchema = z.object({
  organizationSlug: z.string().min(2).max(80),
  schoolCode: z.string().min(2).max(24),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  childFirstName: z.string().min(1).max(80),
  childLastName: z.string().min(1).max(80),
  childDob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  gender: z.enum(['female', 'male', 'non_binary', 'prefer_not_to_say']).default('prefer_not_to_say'),
  guardianName: z.string().min(2).max(120),
  guardianPhone: z.string().min(8).max(20),
  guardianEmail: z.string().email().optional().nullable(),
  guardianRelation: z.enum(['mother', 'father', 'guardian']).default('guardian'),
  customFormId: z.string().uuid().optional().nullable(),
  customAnswers: z.record(z.string(), z.unknown()).default({}),
  submitImmediately: z.boolean().default(true),
});

export const ApplicantPortalTrackSchema = z.object({
  trackingCode: z.string().min(4).max(32),
  guardianPhone: z.string().min(8).max(20),
});

export const UploadApplicantDocumentSchema = z.object({
  docType: ApplicantDocTypeSchema,
  fileName: z.string().min(2).max(180),
  mimeType: z.enum(['application/pdf', 'image/png', 'image/jpeg', 'image/webp']),
  sizeBytes: z.number().int().min(1).max(15 * 1024 * 1024),
  checksumSha256: z.string().min(16).max(128).optional(),
  storageKey: z.string().min(3).max(240).optional(),
});

export const VerifyApplicantDocumentSchema = z.object({
  verifyState: z.enum(['verified', 'rejected']),
  rejectionReason: z.string().min(3).max(300).optional(),
});

export const ScheduleAssessmentSchema = z.object({
  scheduledAt: z.string().datetime(),
  mode: z.enum(['in_person', 'online', 'interaction']).default('interaction'),
  assessorUserId: z.string().uuid().optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

export const ScoreAssessmentSchema = z.object({
  rubricScores: z.object({
    readiness: z.number().int().min(0).max(25),
    literacy: z.number().int().min(0).max(25),
    numeracy: z.number().int().min(0).max(25),
    interaction: z.number().int().min(0).max(25),
  }),
  recommendation: z.enum(['strongly_recommend', 'recommend', 'waitlist', 'not_ready']),
  notes: z.string().max(500).optional().nullable(),
});

export const WaitlistAddSchema = z.object({
  applicationId: z.string().uuid(),
  priorityReason: z.enum(['seat_full', 'sibling_priority', 'staff_ward', 'merit_pool']).default('seat_full'),
  notes: z.string().max(300).optional().nullable(),
});

export const IssueOfferSchema = z.object({
  sectionId: z.string().uuid(),
  depositAmountPaise: z.number().int().min(0).max(50_000_000).default(1500000),
  expiresAt: z.string().datetime(),
  overrideCapacity: z.boolean().default(false),
  overrideReason: z.string().min(5).max(300).optional(),
});

export const RespondOfferSchema = z.object({
  decision: z.enum(['accepted', 'declined']),
  declineReason: z.string().max(300).optional(),
  trackingCode: z.string().min(4).max(32).optional(),
  guardianPhone: z.string().min(8).max(20).optional(),
});

export const CreateAdmissionPaymentIntentSchema = z.object({
  purpose: z.enum(['application_fee', 'admission_deposit']),
  offerId: z.string().uuid().optional().nullable(),
  amountPaise: z.number().int().min(100).max(50_000_000),
  trackingCode: z.string().optional(),
  guardianPhone: z.string().optional(),
});

export const CaptureSandboxPaymentSchema = z.object({
  providerPaymentId: z.string().min(4).max(80).optional(),
  trackingCode: z.string().optional(),
  guardianPhone: z.string().optional(),
});

export const ResolveDuplicateSchema = z.object({
  decision: z.enum(['linked', 'ignored']),
  notes: z.string().max(300).optional(),
});

export const ConvertApplicationSchema = z.object({
  sectionId: z.string().uuid().optional(),
  enrolledOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  overrideCapacity: z.boolean().default(false),
  overrideReason: z.string().min(5).max(300).optional(),
  waiveDepositCheck: z.boolean().default(false),
});

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `+91${digits.slice(1)}`;
  return raw.trim().startsWith('+') ? `+${digits}` : `+${digits}`;
}

export function normalizePersonName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}
