import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { campuses, organizations, schools } from './core.js';
import { students } from './admissions.js';
import { users } from './identity.js';

export const importJobs = pgTable(
  'import_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    campusId: uuid('campus_id')
      .notNull()
      .references(() => campuses.id, { onDelete: 'cascade' }),
    entityType: text('entity_type').notNull().default('students_guardians'),
    fileName: text('file_name').notNull(),
    fileFormat: text('file_format').notNull(),
    rawHeaders: jsonb('raw_headers').$type<string[]>().notNull().default([]),
    columnMapping: jsonb('column_mapping').$type<Record<string, string>>().notNull().default({}),
    totalRows: integer('total_rows').notNull().default(0),
    validRows: integer('valid_rows').notNull().default(0),
    errorRows: integer('error_rows').notNull().default(0),
    duplicateRows: integer('duplicate_rows').notNull().default(0),
    status: text('status').notNull().default('uploaded'),
    reconciliationSummary: jsonb('reconciliation_summary')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    approvedByUserId: uuid('approved_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    committedAt: timestamp('committed_at', { withTimezone: true }),
    rolledBackAt: timestamp('rolled_back_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('import_jobs_campus_idx').on(t.campusId, t.status)],
);

export const importRows = pgTable(
  'import_rows',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    jobId: uuid('job_id')
      .notNull()
      .references(() => importJobs.id, { onDelete: 'cascade' }),
    rowNumber: integer('row_number').notNull(),
    rawData: jsonb('raw_data').$type<Record<string, string>>().notNull(),
    normalizedData: jsonb('normalized_data').$type<Record<string, unknown>>().notNull().default({}),
    validationErrors: jsonb('validation_errors')
      .$type<{ field: string; message: string }[]>()
      .notNull()
      .default([]),
    duplicateMatch: jsonb('duplicate_match').$type<Record<string, unknown> | null>(),
    createdEntityId: uuid('created_entity_id'),
    status: text('status').notNull().default('pending'),
  },
  (t) => [index('import_rows_job_idx').on(t.jobId, t.rowNumber)],
);

export const studentMergeLogs = pgTable('student_merge_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  primaryStudentId: uuid('primary_student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  secondaryStudentId: uuid('secondary_student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  reason: text('reason').notNull(),
  mergeDiff: jsonb('merge_diff').$type<Record<string, unknown>>().notNull().default({}),
  preMergeSnapshot: jsonb('pre_merge_snapshot')
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  status: text('status').notNull().default('committed'),
  mergedByUserId: uuid('merged_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  rolledBackByUserId: uuid('rolled_back_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  rolledBackAt: timestamp('rolled_back_at', { withTimezone: true }),
});

export const tenantExportJobs = pgTable('tenant_export_jobs', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  schoolId: uuid('school_id'),
  requestedByUserId: uuid('requested_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  exportScope: text('export_scope').notNull().default('full_tenant_exit'),
  format: text('format').notNull().default('json_bundle'),
  status: text('status').notNull().default('completed'),
  checksumSha256: text('checksum_sha256').notNull(),
  recordCounts: jsonb('record_counts').$type<Record<string, number>>().notNull().default({}),
  payloadJson: jsonb('payload_json').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
