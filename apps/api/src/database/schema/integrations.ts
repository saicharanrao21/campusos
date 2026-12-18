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
import { campuses, schools } from './core.js';

export const credentialRefs = pgTable('credential_refs', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  providerCategory: text('provider_category').notNull(),
  providerKey: text('provider_key').notNull(),
  kmsRef: text('kms_ref').notNull(),
  keyVersion: integer('key_version').notNull().default(1),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const apiClients = pgTable('api_clients', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  keyPrefix: text('key_prefix').notNull(),
  keyHash: text('key_hash').notNull(),
  scopes: jsonb('scopes').$type<string[]>().notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const webhookEndpoints = pgTable('webhook_endpoints', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  events: jsonb('events').$type<string[]>().notNull().default([]),
  signingSecretEnc: text('signing_secret_enc').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  failureCount: integer('failure_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const webhookDeliveries = pgTable('webhook_deliveries', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  endpointId: uuid('endpoint_id')
    .notNull()
    .references(() => webhookEndpoints.id, { onDelete: 'cascade' }),
  outboxEventId: uuid('outbox_event_id'),
  eventType: text('event_type').notNull(),
  status: text('status').notNull().default('queued'),
  attemptCount: integer('attempt_count').notNull().default(1),
  signatureHex: text('signature_hex').notNull(),
  lastError: text('last_error'),
  deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const biometricDevices = pgTable(
  'biometric_devices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    campusId: uuid('campus_id')
      .notNull()
      .references(() => campuses.id, { onDelete: 'cascade' }),
    deviceCode: text('device_code').notNull(),
    vendorModel: text('vendor_model').notNull(),
    deviceTokenHash: text('device_token_hash').notNull(),
    hmacSecretEnc: text('hmac_secret_enc').notNull(),
    maxClockDriftSeconds: integer('max_clock_drift_seconds').notNull().default(120),
    lastHeartbeatAt: timestamp('last_heartbeat_at', { withTimezone: true }),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('biometric_devices_code_uq').on(t.deviceCode)],
);

export const biometricPunches = pgTable(
  'biometric_punches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    deviceId: uuid('device_id')
      .notNull()
      .references(() => biometricDevices.id, { onDelete: 'cascade' }),
    clientOperationId: text('client_operation_id').notNull(),
    employeeId: uuid('employee_id').notNull(),
    cardUid: text('card_uid').notNull(),
    direction: text('direction').notNull().default('in'),
    punchAt: timestamp('punch_at', { withTimezone: true }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
    driftSeconds: integer('drift_seconds').notNull().default(0),
    status: text('status').notNull(),
  },
  (t) => [uniqueIndex('biometric_punches_dev_op_uq').on(t.deviceId, t.clientOperationId)],
);

export const externalIdMappings = pgTable('external_id_mappings', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  systemKey: text('system_key').notNull(),
  localEntityType: text('local_entity_type').notNull(),
  localEntityId: text('local_entity_id').notNull(),
  externalId: text('external_id').notNull(),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const integrationJobs = pgTable('integration_jobs', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  jobType: text('job_type').notNull(),
  status: text('status').notNull().default('completed'),
  summary: jsonb('summary').$type<Record<string, unknown>>().notNull().default({}),
  payloadText: text('payload_text').notNull().default(''),
  checksumSha256: text('checksum_sha256').notNull(),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
