import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { campuses, schools } from './core.js';

export const savedReports = pgTable('saved_reports', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  domain: text('domain').notNull(),
  filters: jsonb('filters').$type<Record<string, unknown>>().notNull().default({}),
  scheduleCron: text('schedule_cron'),
  lastRunSummary: jsonb('last_run_summary').$type<Record<string, unknown>>().notNull().default({}),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const aiQueryLogs = pgTable('ai_query_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull(),
  roleId: text('role_id').notNull(),
  domain: text('domain').notNull(),
  promptText: text('prompt_text').notNull(),
  rejectedRawSql: boolean('rejected_raw_sql').notNull().default(false),
  strippedColumns: jsonb('stripped_columns').$type<string[]>().notNull().default([]),
  citations: jsonb('citations').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const aiDrafts = pgTable('ai_drafts', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  draftType: text('draft_type').notNull(),
  topic: text('topic').notNull(),
  targetLocale: text('target_locale').notNull().default('en'),
  generatedBody: text('generated_body').notNull(),
  requiresHumanApproval: boolean('requires_human_approval').notNull().default(true),
  status: text('status').notNull().default('draft_pending_approval'),
  approvedByUserId: uuid('approved_by_user_id'),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const anomalyAlerts = pgTable('anomaly_alerts', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  campusId: uuid('campus_id').references(() => campuses.id, { onDelete: 'set null' }),
  category: text('category').notNull(),
  severity: text('severity').notNull().default('medium'),
  explanation: text('explanation').notNull(),
  metricScore: integer('metric_score').notNull().default(0),
  status: text('status').notNull().default('open'),
  resolutionNote: text('resolution_note'),
  resolvedByUserId: uuid('resolved_by_user_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
