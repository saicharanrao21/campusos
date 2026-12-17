import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { campuses, organizations, schools } from './core.js';
import { guardians, students } from './admissions.js';
import { users } from './identity.js';
import { academicYears, grades, sections } from './school-setup.js';

export const studentIdentifiers = pgTable(
  'student_identifiers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    identifierType: text('identifier_type').notNull(),
    identifierValue: text('identifier_value').notNull(),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('student_identifiers_pair_uq').on(t.studentId, t.identifierType)],
);

export const studentAddresses = pgTable('student_addresses', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  addressType: text('address_type').notNull().default('correspondence'),
  line1: text('line1').notNull(),
  line2: text('line2'),
  city: text('city').notNull(),
  state: text('state').notNull(),
  postalCode: text('postal_code').notNull(),
  isPrimary: boolean('is_primary').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const authorizedPickups = pgTable('authorized_pickups', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  guardianId: uuid('guardian_id').references(() => guardians.id, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  phoneE164: text('phone_e164').notNull(),
  relationship: text('relationship').notNull(),
  idProofType: text('id_proof_type').notNull(),
  idLast4: text('id_last4').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  verifiedByUserId: uuid('verified_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const studentDocuments = pgTable('student_documents', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  docType: text('doc_type').notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  checksumSha256: text('checksum_sha256').notNull(),
  storageKey: text('storage_key').notNull(),
  expiresAt: text('expires_at'),
  verifyState: text('verify_state').notNull().default('uploaded'),
  rejectionReason: text('rejection_reason'),
  verifiedByUserId: uuid('verified_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const healthRecords = pgTable(
  'health_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    bloodGroup: text('blood_group').notNull().default('UNKNOWN'),
    allergies: jsonb('allergies').$type<string[]>().notNull().default([]),
    chronicConditions: text('chronic_conditions'),
    emergencyMedications: text('emergency_medications'),
    emergencyContactName: text('emergency_contact_name').notNull(),
    emergencyContactPhone: text('emergency_contact_phone').notNull(),
    criticalAlertFlag: boolean('critical_alert_flag').notNull().default(false),
    updatedByUserId: uuid('updated_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('health_records_student_uq').on(t.studentId)],
);

export const privacyNotices = pgTable(
  'privacy_notices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    version: text('version').notNull(),
    purpose: text('purpose').notNull(),
    locale: text('locale').notNull().default('en'),
    title: text('title').notNull(),
    bodyMarkdown: text('body_markdown').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    publishedAt: timestamp('published_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('privacy_notices_school_ver_purp_uq').on(t.schoolId, t.version, t.purpose)],
);

export const consentRecords = pgTable(
  'consent_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    guardianId: uuid('guardian_id')
      .notNull()
      .references(() => guardians.id, { onDelete: 'restrict' }),
    noticeVersion: text('notice_version').notNull(),
    purpose: text('purpose').notNull(),
    status: text('status').notNull().default('granted'),
    evidenceMethod: text('evidence_method').notNull().default('portal_click'),
    evidenceHash: text('evidence_hash').notNull(),
    grantedAt: timestamp('granted_at', { withTimezone: true }).defaultNow().notNull(),
    withdrawnAt: timestamp('withdrawn_at', { withTimezone: true }),
    withdrawalReason: text('withdrawal_reason'),
  },
  (t) => [index('consent_records_student_purp_idx').on(t.studentId, t.purpose)],
);

export const dataSubjectRequests = pgTable('data_subject_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  requesterUserId: uuid('requester_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  requestType: text('request_type').notNull(),
  details: text('details').notNull(),
  legalHoldActive: boolean('legal_hold_active').notNull().default(false),
  status: text('status').notNull().default('open'),
  resolutionNotes: text('resolution_notes'),
  resolvedByUserId: uuid('resolved_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const disciplineRecords = pgTable('discipline_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  category: text('category').notNull(),
  severity: text('severity').notNull().default('low'),
  isConfidentialSafeguarding: boolean('is_confidential_safeguarding').notNull().default(false),
  summary: text('summary').notNull(),
  actionTaken: text('action_taken'),
  reportedByUserId: uuid('reported_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  occurredOn: text('occurred_on').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const studentInterventions = pgTable('student_interventions', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  disciplineRecordId: uuid('discipline_record_id').references(() => disciplineRecords.id, {
    onDelete: 'set null',
  }),
  goal: text('goal').notNull(),
  ownerUserId: uuid('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  targetDate: text('target_date').notNull(),
  status: text('status').notNull().default('active'),
  reviewNotes: text('review_notes'),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const gatePasses = pgTable(
  'gate_passes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    authorizedPickupId: uuid('authorized_pickup_id').references(() => authorizedPickups.id, {
      onDelete: 'set null',
    }),
    passCode: text('pass_code').notNull(),
    qrToken: text('qr_token').notNull(),
    reason: text('reason').notNull(),
    issuedForDate: text('issued_for_date').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    status: text('status').notNull().default('issued'),
    issuedByUserId: uuid('issued_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    verifiedByUserId: uuid('verified_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('gate_passes_qr_token_uq').on(t.qrToken)],
);

export const studentTransfers = pgTable('student_transfers', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id')
    .notNull()
    .references(() => campuses.id, { onDelete: 'restrict' }),
  targetCampusId: uuid('target_campus_id')
    .notNull()
    .references(() => campuses.id, { onDelete: 'restrict' }),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  targetGradeId: uuid('target_grade_id').references(() => grades.id, { onDelete: 'set null' }),
  targetSectionId: uuid('target_section_id').references(() => sections.id, { onDelete: 'set null' }),
  reason: text('reason').notNull(),
  duesCleared: boolean('dues_cleared').notNull().default(true),
  guardianConsentId: uuid('guardian_consent_id').references(() => consentRecords.id, {
    onDelete: 'set null',
  }),
  status: text('status').notNull().default('requested'),
  requestedByUserId: uuid('requested_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  approvedByUserId: uuid('approved_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const promotionBatches = pgTable('promotion_batches', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  sourceAcademicYearId: uuid('source_academic_year_id')
    .notNull()
    .references(() => academicYears.id, { onDelete: 'restrict' }),
  targetAcademicYearId: uuid('target_academic_year_id')
    .notNull()
    .references(() => academicYears.id, { onDelete: 'restrict' }),
  mode: text('mode').notNull().default('dry_run'),
  undoUntil: timestamp('undo_until', { withTimezone: true }),
  summaryStats: jsonb('summary_stats').$type<Record<string, unknown>>().notNull().default({}),
  executedByUserId: uuid('executed_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  undoneAt: timestamp('undone_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const promotionItems = pgTable('promotion_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  batchId: uuid('batch_id')
    .notNull()
    .references(() => promotionBatches.id, { onDelete: 'cascade' }),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  action: text('action').notNull(),
  previousGradeId: uuid('previous_grade_id').notNull(),
  previousSectionId: uuid('previous_section_id').notNull(),
  targetGradeId: uuid('target_grade_id'),
  targetSectionId: uuid('target_section_id'),
  applied: boolean('applied').notNull().default(false),
});

export const studentCertificates = pgTable(
  'student_certificates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    certificateType: text('certificate_type').notNull(),
    certificateNumber: text('certificate_number').notNull(),
    qrSignatureToken: text('qr_signature_token').notNull(),
    duesClearanceStatus: text('dues_clearance_status').notNull().default('cleared'),
    duesOverrideReason: text('dues_override_reason'),
    status: text('status').notNull().default('issued'),
    revokedReason: text('revoked_reason'),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    issuedByUserId: uuid('issued_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    issuedAt: timestamp('issued_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('student_certificates_no_uq').on(t.certificateNumber),
    uniqueIndex('student_certificates_qr_uq').on(t.qrSignatureToken),
  ],
);

export const alumniProfiles = pgTable(
  'alumni_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    graduationYear: integer('graduation_year').notNull(),
    exitReason: text('exit_reason').notNull(),
    cohortLabel: text('cohort_label').notNull(),
    contactEmail: text('contact_email'),
    contactPhone: text('contact_phone'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('alumni_profiles_student_uq').on(t.studentId)],
);
