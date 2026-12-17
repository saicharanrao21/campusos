import { z } from 'zod';

export const UpdateStudentProfileSchema = z.object({
  firstName: z.string().min(1).max(80).optional(),
  lastName: z.string().min(1).max(80).optional(),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  gender: z.enum(['female', 'male', 'non_binary', 'prefer_not_to_say']).optional(),
  houseId: z.string().uuid().nullable().optional(),
});

export const UpsertStudentIdentifierSchema = z.object({
  identifierType: z.enum(['apaar_id', 'pen', 'aadhaar_last4_hash', 'qr_badge', 'rfid_card']),
  identifierValue: z.string().min(2).max(120),
});

export const UpsertStudentAddressSchema = z.object({
  addressType: z.enum(['permanent', 'correspondence']).default('correspondence'),
  line1: z.string().min(3).max(200),
  line2: z.string().max(200).optional().nullable(),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(60),
  postalCode: z.string().regex(/^[0-9A-Za-z -]{4,12}$/),
  isPrimary: z.boolean().default(true),
});

export const LinkGuardianSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().min(8).max(20),
  email: z.string().email().optional().nullable(),
  relationship: z.enum(['mother', 'father', 'guardian', 'grandparent']),
  isPrimary: z.boolean().default(false),
  canPickup: z.boolean().default(true),
  receivesAlerts: z.boolean().default(true),
  custodyNote: z.string().max(300).optional().nullable(),
  linkUserId: z.string().uuid().optional().nullable(),
});

export const CreateAuthorizedPickupSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().min(8).max(20),
  relationship: z.string().min(2).max(60),
  idProofType: z.enum(['aadhaar_masked', 'driving_license', 'passport', 'voter_id']),
  idLast4: z.string().regex(/^[A-Za-z0-9]{4}$/),
});

export const UploadStudentDocumentSchema = z.object({
  docType: z.enum([
    'birth_certificate',
    'transfer_certificate',
    'caste_certificate',
    'income_certificate',
    'passport_photo',
    'medical_fitness',
    'apaar_card',
  ]),
  fileName: z.string().min(2).max(180),
  mimeType: z.enum(['application/pdf', 'image/png', 'image/jpeg', 'image/webp']),
  sizeBytes: z.number().int().min(1).max(15 * 1024 * 1024),
  checksumSha256: z.string().min(16).max(128).optional(),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
});

export const VerifyStudentDocumentSchema = z.object({
  verifyState: z.enum(['verified', 'rejected']),
  rejectionReason: z.string().min(3).max(300).optional(),
});

export const UpsertHealthRecordSchema = z.object({
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN']).default('UNKNOWN'),
  allergies: z.array(z.string().min(1).max(100)).default([]),
  chronicConditions: z.string().max(400).optional().nullable(),
  emergencyMedications: z.string().max(400).optional().nullable(),
  emergencyContactName: z.string().min(2).max(120),
  emergencyContactPhone: z.string().min(8).max(20),
  criticalAlertFlag: z.boolean().default(false),
});

export const ConsentPurposeSchema = z.enum([
  'portal_access',
  'transport_alerts',
  'media_publication',
  'health_sharing',
  'academic_analytics',
  'third_party_edtech',
]);

export const PublishPrivacyNoticeSchema = z.object({
  schoolId: z.string().uuid(),
  version: z.string().min(2).max(32),
  purpose: ConsentPurposeSchema,
  locale: z.enum(['en', 'te', 'hi']).default('en'),
  title: z.string().min(3).max(160),
  bodyMarkdown: z.string().min(10).max(4000),
});

export const GrantConsentSchema = z.object({
  purpose: ConsentPurposeSchema,
  noticeVersion: z.string().min(2).max(32).default('v1.0'),
  evidenceMethod: z.enum(['otp_verified', 'portal_click', 'signed_paper']).default('portal_click'),
  guardianId: z.string().uuid().optional(),
});

export const WithdrawConsentSchema = z.object({
  purpose: ConsentPurposeSchema,
  reason: z.string().min(3).max(300),
});

export const CreateDataSubjectRequestSchema = z.object({
  studentId: z.string().uuid(),
  requestType: z.enum(['access', 'correction', 'erasure', 'grievance']),
  details: z.string().min(5).max(1000),
});

export const ResolveDataSubjectRequestSchema = z.object({
  decision: z.enum(['approved', 'fulfilled', 'rejected_legal_hold']),
  legalHoldActive: z.boolean().default(false),
  resolutionNotes: z.string().min(3).max(500),
});

export const CreateDisciplineRecordSchema = z.object({
  category: z.enum(['merit', 'conduct', 'bullying', 'attendance_concern', 'safeguarding']),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('low'),
  isConfidentialSafeguarding: z.boolean().default(false),
  summary: z.string().min(4).max(1000),
  actionTaken: z.string().max(500).optional().nullable(),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const CreateInterventionSchema = z.object({
  disciplineRecordId: z.string().uuid().optional().nullable(),
  goal: z.string().min(4).max(400),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const IssueGatePassSchema = z.object({
  authorizedPickupId: z.string().uuid().optional().nullable(),
  reason: z.string().min(3).max(240),
  issuedForDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  validMinutes: z.number().int().min(10).max(1440).default(120),
});

export const VerifyGatePassSchema = z.object({
  qrToken: z.string().min(8).max(120),
});

export const RequestTransferSchema = z.object({
  targetCampusId: z.string().uuid(),
  targetGradeId: z.string().uuid().optional(),
  targetSectionId: z.string().uuid().optional(),
  reason: z.string().min(4).max(400),
  duesCleared: z.boolean().default(true),
  guardianConsentId: z.string().uuid().optional().nullable(),
});

export const CompleteTransferSchema = z.object({
  targetSectionId: z.string().uuid(),
});

export const RolloverDryRunSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  sourceAcademicYearId: z.string().uuid(),
  targetAcademicYearId: z.string().uuid(),
  gradeMapping: z.array(
    z.object({
      sourceGradeId: z.string().uuid(),
      targetGradeId: z.string().uuid().nullable(), // null => graduate/alumni
      targetSectionId: z.string().uuid().nullable(),
      action: z.enum(['promote', 'retain', 'graduate']),
    }),
  ).min(1),
});

export const IssueCertificateSchema = z.object({
  certificateType: z.enum(['tc', 'bonafide', 'study_conduct', 'character']),
  duesCleared: z.boolean().default(true),
  duesOverrideApproved: z.boolean().default(false),
  duesOverrideReason: z.string().min(5).max(300).optional(),
  exitReason: z.string().max(300).optional(),
});

export const RevokeCertificateSchema = z.object({
  reason: z.string().min(4).max(300),
});
