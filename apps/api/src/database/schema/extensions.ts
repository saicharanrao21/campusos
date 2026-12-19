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
import { organizations, schools } from './core.js';
import { roles, users } from './identity.js';

export const schoolGroups = pgTable(
  'school_groups',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    headUserId: uuid('head_user_id'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('school_groups_org_code_uq').on(t.organizationId, t.code),
    index('school_groups_org_idx').on(t.organizationId),
  ],
);

export const roleProfiles = pgTable('role_profiles', {
  roleId: text('role_id')
    .primaryKey()
    .references(() => roles.id, { onDelete: 'cascade' }),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }),
  description: text('description').notNull().default(''),
  scopeLevel: text('scope_level').notNull().default('school'),
  isCustom: boolean('is_custom').notNull().default(false),
  clonedFromRoleId: text('cloned_from_role_id'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const authOtpChallenges = pgTable(
  'auth_otp_challenges',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    identifier: text('identifier').notNull(),
    channel: text('channel').notNull().default('sms'),
    purpose: text('purpose').notNull(),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('auth_otp_identifier_idx').on(t.identifier, t.purpose, t.createdAt)],
);

export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('password_reset_token_hash_uq').on(t.tokenHash)],
);

export const ptmAppointments = pgTable(
  'ptm_appointments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    campusId: uuid('campus_id'),
    studentId: uuid('student_id').notNull(),
    guardianUserId: uuid('guardian_user_id').notNull(),
    teacherUserId: uuid('teacher_user_id').notNull(),
    slotStart: timestamp('slot_start', { withTimezone: true }).notNull(),
    slotEnd: timestamp('slot_end', { withTimezone: true }).notNull(),
    mode: text('mode').notNull().default('in_person'),
    status: text('status').notNull().default('scheduled'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('ptm_school_slot_idx').on(t.schoolId, t.slotStart)],
);

export const surveys = pgTable('surveys', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  campusId: uuid('campus_id'),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  targetAudience: text('target_audience').notNull().default('all'),
  questions: jsonb('questions').$type<{ id: string; prompt: string; kind: string }[]>().notNull().default([]),
  status: text('status').notNull().default('active'),
  closesAt: timestamp('closes_at', { withTimezone: true }),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const surveyResponses = pgTable(
  'survey_responses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    surveyId: uuid('survey_id')
      .notNull()
      .references(() => surveys.id, { onDelete: 'cascade' }),
    respondentUserId: uuid('respondent_user_id').notNull(),
    answers: jsonb('answers').$type<Record<string, unknown>>().notNull().default({}),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('survey_resp_uq').on(t.surveyId, t.respondentUserId)],
);

export const jobPostings = pgTable('job_postings', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  campusId: uuid('campus_id'),
  title: text('title').notNull(),
  department: text('department').notNull().default('Academics'),
  employmentType: text('employment_type').notNull().default('full_time'),
  openings: integer('openings').notNull().default(1),
  status: text('status').notNull().default('open'),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const jobApplicants = pgTable('job_applicants', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  jobPostingId: uuid('job_posting_id')
    .notNull()
    .references(() => jobPostings.id, { onDelete: 'cascade' }),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone'),
  stage: text('stage').notNull().default('applied'),
  interviewNotes: text('interview_notes'),
  offerSalaryPaise: integer('offer_salary_paise'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const purchaseRequisitions = pgTable('purchase_requisitions', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  campusId: uuid('campus_id'),
  requisitionNumber: text('requisition_number').notNull(),
  requestedByUserId: uuid('requested_by_user_id').notNull(),
  department: text('department').notNull(),
  items: jsonb('items').$type<{ name: string; qty: number; unitPaise: number }[]>().notNull().default([]),
  estimatedTotalPaise: integer('estimated_total_paise').notNull().default(0),
  status: text('status').notNull().default('pending'),
  approvedByUserId: uuid('approved_by_user_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const purchaseOrders = pgTable('purchase_orders', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  campusId: uuid('campus_id'),
  requisitionId: uuid('requisition_id').references(() => purchaseRequisitions.id, { onDelete: 'set null' }),
  poNumber: text('po_number').notNull(),
  vendorName: text('vendor_name').notNull(),
  items: jsonb('items').$type<{ name: string; qty: number; unitPaise: number }[]>().notNull().default([]),
  totalAmountPaise: integer('total_amount_paise').notNull(),
  status: text('status').notNull().default('issued'),
  issuedAt: timestamp('issued_at', { withTimezone: true }).defaultNow().notNull(),
});

export const goodsReceivedNotes = pgTable('goods_received_notes', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  campusId: uuid('campus_id'),
  purchaseOrderId: uuid('purchase_order_id')
    .notNull()
    .references(() => purchaseOrders.id, { onDelete: 'cascade' }),
  grnNumber: text('grn_number').notNull(),
  receivedByUserId: uuid('received_by_user_id').notNull(),
  receivedItems: jsonb('received_items').$type<{ name: string; receivedQty: number }[]>().notNull().default([]),
  inspectionStatus: text('inspection_status').notNull().default('accepted'),
  receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
});

export const knowledgeBaseArticles = pgTable(
  'knowledge_base_articles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    category: text('category').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    locale: text('locale').notNull().default('en'),
    published: boolean('published').notNull().default(true),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('kb_slug_locale_uq').on(t.slug, t.locale)],
);
