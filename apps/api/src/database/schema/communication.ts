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
import { students } from './admissions.js';
import { campuses, schools } from './core.js';
import { users } from './identity.js';

export const communicationProviders = pgTable(
  'communication_providers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    channel: text('channel').notNull(),
    providerKey: text('provider_key').notNull(),
    dltEntityId: text('dlt_entity_id'),
    senderHeader: text('sender_header'),
    isActive: boolean('is_active').notNull().default(true),
    isHealthy: boolean('is_healthy').notNull().default(true),
    priority: integer('priority').notNull().default(1),
    costPerUnitPaise: integer('cost_per_unit_paise').notNull().default(25),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('comm_providers_school_chan_key_uq').on(t.schoolId, t.channel, t.providerKey)],
);

export const messageTemplates = pgTable(
  'message_templates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    channel: text('channel').notNull(),
    locale: text('locale').notNull().default('en'),
    dltTemplateId: text('dlt_template_id'),
    subject: text('subject'),
    bodyTemplate: text('body_template').notNull(),
    variables: jsonb('variables').$type<string[]>().notNull().default([]),
    status: text('status').notNull().default('approved'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('msg_tpl_school_code_loc_uq').on(t.schoolId, t.code, t.locale)],
);

export const communicationPolicies = pgTable(
  'communication_policies',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id')
      .notNull()
      .references(() => campuses.id, { onDelete: 'cascade' }),
    quietStartHour: integer('quiet_start_hour').notNull().default(21),
    quietEndHour: integer('quiet_end_hour').notNull().default(7),
    dailyCapPerRecipient: integer('daily_cap_per_recipient').notNull().default(10),
    allowEmergencyBypass: boolean('allow_emergency_bypass').notNull().default(true),
    fallbackToSms: boolean('fallback_to_sms').notNull().default(true),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('comm_policies_campus_uq').on(t.campusId)],
);

export const notificationPreferences = pgTable(
  'notification_preferences',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    recipientUserId: uuid('recipient_user_id'),
    recipientContact: text('recipient_contact').notNull(),
    smsOptIn: boolean('sms_opt_in').notNull().default(true),
    whatsappOptIn: boolean('whatsapp_opt_in').notNull().default(false),
    emailSuppressed: boolean('email_suppressed').notNull().default(false),
    pushOptIn: boolean('push_opt_in').notNull().default(true),
    quietHoursDnd: boolean('quiet_hours_dnd').notNull().default(true),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('notif_pref_school_contact_uq').on(t.schoolId, t.recipientContact)],
);

export const communicationWallets = pgTable(
  'communication_wallets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    balancePaise: integer('balance_paise').notNull().default(0),
    lowBalanceThresholdPaise: integer('low_balance_threshold_paise').notNull().default(10000),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('comm_wallets_school_uq').on(t.schoolId)],
);

export const communicationUsageLedger = pgTable('communication_usage_ledger', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  walletId: uuid('wallet_id')
    .notNull()
    .references(() => communicationWallets.id, { onDelete: 'cascade' }),
  entryType: text('entry_type').notNull(),
  channel: text('channel').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  balanceAfterPaise: integer('balance_after_paise').notNull(),
  referenceId: uuid('reference_id'),
  description: text('description').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const communicationCampaigns = pgTable('communication_campaigns', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id')
    .notNull()
    .references(() => campuses.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  templateId: uuid('template_id').references(() => messageTemplates.id, { onDelete: 'set null' }),
  isEmergency: boolean('is_emergency').notNull().default(false),
  totalRecipients: integer('total_recipients').notNull().default(0),
  sentCount: integer('sent_count').notNull().default(0),
  deferredQuietCount: integer('deferred_quiet_count').notNull().default(0),
  status: text('status').notNull().default('dispatched'),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    campaignId: uuid('campaign_id').references(() => communicationCampaigns.id, {
      onDelete: 'set null',
    }),
    templateId: uuid('template_id').references(() => messageTemplates.id, {
      onDelete: 'set null',
    }),
    idempotencyKey: text('idempotency_key').notNull(),
    recipientUserId: uuid('recipient_user_id'),
    recipientContact: text('recipient_contact').notNull(),
    channel: text('channel').notNull(),
    resolvedChannel: text('resolved_channel').notNull(),
    subject: text('subject'),
    renderedBody: text('rendered_body').notNull(),
    isEmergency: boolean('is_emergency').notNull().default(false),
    deepLinkPath: text('deep_link_path'),
    status: text('status').notNull().default('queued'),
    providerMessageId: text('provider_message_id'),
    readAt: timestamp('read_at', { withTimezone: true }),
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
    retryCount: integer('retry_count').notNull().default(0),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('messages_school_idempotency_uq').on(t.schoolId, t.idempotencyKey)],
);

export const deliveryAttempts = pgTable(
  'delivery_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    messageId: uuid('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    attemptNumber: integer('attempt_number').notNull(),
    channel: text('channel').notNull(),
    providerKey: text('provider_key').notNull(),
    status: text('status').notNull(),
    isFallback: boolean('is_fallback').notNull().default(false),
    providerResponse: jsonb('provider_response').$type<Record<string, unknown>>().notNull().default({}),
    errorCode: text('error_code'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('delivery_attempts_msg_num_uq').on(t.messageId, t.attemptNumber)],
);

export const communicationThreads = pgTable('communication_threads', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  teacherUserId: uuid('teacher_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  parentUserId: uuid('parent_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  subject: text('subject').notNull(),
  status: text('status').notNull().default('open'),
  escalatedAt: timestamp('escalated_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const communicationThreadMessages = pgTable('communication_thread_messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  threadId: uuid('thread_id')
    .notNull()
    .references(() => communicationThreads.id, { onDelete: 'cascade' }),
  senderUserId: uuid('sender_user_id').notNull(),
  senderRole: text('sender_role').notNull(),
  body: text('body').notNull(),
  readByRecipientAt: timestamp('read_by_recipient_at', { withTimezone: true }),
  acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const pushRegistrations = pgTable(
  'push_registrations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    platform: text('platform').notNull(),
    deviceToken: text('device_token').notNull(),
    appVariant: text('app_variant').notNull().default('parent'),
    isActive: boolean('is_active').notNull().default(true),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('push_reg_user_token_uq').on(t.userId, t.deviceToken)],
);
