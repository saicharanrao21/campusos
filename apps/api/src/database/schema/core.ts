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

export const organizations = pgTable(
  'organizations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    legalType: text('legal_type').notNull().default('trust'),
    gstin: text('gstin'),
    billingEmail: text('billing_email'),
    billingState: text('billing_state').notNull().default('TG'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('organizations_slug_uq').on(t.slug)],
);

export const schools = pgTable(
  'schools',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    // FK fk_schools_school_group -> school_groups(id) enforced at DB level (migration 0022); kept untyped here to avoid core <-> extensions import cycle.
    schoolGroupId: uuid('school_group_id'),
    boardAffiliation: text('board_affiliation').notNull().default('CBSE'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('schools_org_code_uq').on(t.organizationId, t.code),
    uniqueIndex('schools_org_id_uq').on(t.organizationId, t.id),
    index('schools_org_idx').on(t.organizationId),
  ],
);

export const campuses = pgTable(
  'campuses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    timezone: text('timezone').notNull().default('Asia/Kolkata'),
    city: text('city'),
    state: text('state'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('campuses_school_code_uq').on(t.schoolId, t.code),
    uniqueIndex('campuses_org_school_id_uq').on(t.organizationId, t.schoolId, t.id),
    index('campuses_org_school_idx').on(t.organizationId, t.schoolId),
  ],
);

export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id'),
    campusId: uuid('campus_id'),
    actorType: text('actor_type').notNull(),
    actorId: text('actor_id').notNull(),
    roleId: text('role_id'),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    reason: text('reason'),
    correlationId: text('correlation_id').notNull(),
    redactedDiff: jsonb('redacted_diff').$type<Record<string, unknown>>().notNull().default({}),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('audit_events_org_occurred_idx').on(t.organizationId, t.occurredAt),
    index('audit_events_corr_idx').on(t.correlationId),
  ],
);

export const outboxEvents = pgTable(
  'outbox_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id'),
    campusId: uuid('campus_id'),
    eventType: text('event_type').notNull(),
    schemaVersion: integer('schema_version').notNull().default(1),
    correlationId: text('correlation_id').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    published: boolean('published').notNull().default(false),
    attempts: integer('attempts').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }),
  },
  (t) => [index('outbox_events_unpublished_idx').on(t.published, t.createdAt)],
);

export const eventConsumerReceipts = pgTable(
  'event_consumer_receipts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    consumerName: text('consumer_name').notNull(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => outboxEvents.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('processed'),
    processedAt: timestamp('processed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('event_consumer_receipts_consumer_event_uq').on(t.consumerName, t.eventId),
    index('event_consumer_receipts_org_idx').on(t.organizationId, t.processedAt),
  ],
);
