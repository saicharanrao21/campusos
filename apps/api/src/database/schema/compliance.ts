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
import { schools } from './core.js';

export const retentionPolicies = pgTable(
  'retention_policies',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    category: text('category').notNull(),
    retentionDays: integer('retention_days').notNull(),
    autoAnonymize: boolean('auto_anonymize').notNull().default(false),
    updatedByUserId: uuid('updated_by_user_id').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('retention_policies_school_cat_uq').on(t.schoolId, t.category)],
);

export const legalHolds = pgTable('legal_holds', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  targetType: text('target_type').notNull(),
  targetId: uuid('target_id').notNull(),
  reason: text('reason').notNull(),
  caseReference: text('case_reference').notNull(),
  status: text('status').notNull().default('active'),
  placedByUserId: uuid('placed_by_user_id').notNull(),
  releasedByUserId: uuid('released_by_user_id'),
  releasedAt: timestamp('released_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const erasureJobs = pgTable('erasure_jobs', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  studentId: uuid('student_id').notNull(),
  dsrId: uuid('dsr_id'),
  reason: text('reason').notNull(),
  status: text('status').notNull(),
  blockedByHoldId: uuid('blocked_by_hold_id'),
  certificateHash: text('certificate_hash'),
  anonymizedFields: jsonb('anonymized_fields').$type<string[]>().notNull().default([]),
  executedByUserId: uuid('executed_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const kmsKeyRotations = pgTable('kms_key_rotations', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  keyAlias: text('key_alias').notNull(),
  fromVersion: integer('from_version').notNull(),
  toVersion: integer('to_version').notNull(),
  reencryptedRecordCount: integer('reencrypted_record_count').notNull().default(0),
  keyFingerprintSha256: text('key_fingerprint_sha256').notNull(),
  reason: text('reason').notNull(),
  rotatedByUserId: uuid('rotated_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const backupRestoreDrills = pgTable('backup_restore_drills', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id'),
  mode: text('mode').notNull(),
  dumpBytes: integer('dump_bytes').notNull().default(0),
  tableCount: integer('table_count').notNull().default(0),
  verifiedRowCount: integer('verified_row_count').notNull().default(0),
  checksumSha256: text('checksum_sha256').notNull(),
  rtoMs: integer('rto_ms').notNull().default(0),
  rpoSeconds: integer('rpo_seconds').notNull().default(0),
  status: text('status').notNull().default('passed'),
  notes: text('notes'),
  triggeredByUserId: uuid('triggered_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
