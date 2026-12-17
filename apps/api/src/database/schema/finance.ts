import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { campuses, schools } from './core.js';
import { students } from './admissions.js';
import { users } from './identity.js';
import { academicYears, grades } from './school-setup.js';

export const feeHeads = pgTable(
  'fee_heads',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    category: text('category').notNull().default('tuition'),
    taxRateBps: integer('tax_rate_bps').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('fee_heads_school_code_uq').on(t.schoolId, t.code)],
);

export const feeStructures = pgTable('fee_structures', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id')
    .notNull()
    .references(() => campuses.id, { onDelete: 'cascade' }),
  academicYearId: uuid('academic_year_id')
    .notNull()
    .references(() => academicYears.id, { onDelete: 'cascade' }),
  gradeId: uuid('grade_id')
    .notNull()
    .references(() => grades.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  totalAnnualPaise: integer('total_annual_paise').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const feeInstallments = pgTable('fee_installments', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  feeStructureId: uuid('fee_structure_id')
    .notNull()
    .references(() => feeStructures.id, { onDelete: 'cascade' }),
  feeHeadId: uuid('fee_head_id')
    .notNull()
    .references(() => feeHeads.id, { onDelete: 'restrict' }),
  installmentName: text('installment_name').notNull(),
  dueDate: text('due_date').notNull(),
  amountPaise: integer('amount_paise').notNull(),
});

export const feeInvoices = pgTable(
  'fee_invoices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'restrict' }),
    feeStructureId: uuid('fee_structure_id').references(() => feeStructures.id, {
      onDelete: 'set null',
    }),
    invoiceNumber: text('invoice_number').notNull(),
    dueDate: text('due_date').notNull(),
    grossAmountPaise: integer('gross_amount_paise').notNull(),
    concessionPaise: integer('concession_paise').notNull().default(0),
    netAmountPaise: integer('net_amount_paise').notNull(),
    paidAmountPaise: integer('paid_amount_paise').notNull().default(0),
    balanceDuePaise: integer('balance_due_paise').notNull(),
    status: text('status').notNull().default('issued'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('fee_invoices_school_no_uq').on(t.schoolId, t.invoiceNumber),
    index('fee_invoices_student_status_idx').on(t.studentId, t.status),
  ],
);

export const feeInvoiceLines = pgTable('fee_invoice_lines', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  invoiceId: uuid('invoice_id')
    .notNull()
    .references(() => feeInvoices.id, { onDelete: 'cascade' }),
  feeHeadId: uuid('fee_head_id').references(() => feeHeads.id, { onDelete: 'set null' }),
  description: text('description').notNull(),
  amountPaise: integer('amount_paise').notNull(),
});

export const feeConcessions = pgTable('fee_concessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  invoiceId: uuid('invoice_id')
    .notNull()
    .references(() => feeInvoices.id, { onDelete: 'cascade' }),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  concessionType: text('concession_type').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  reason: text('reason').notNull(),
  approvedByUserId: uuid('approved_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const ledgerAccounts = pgTable(
  'ledger_accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    accountType: text('account_type').notNull(), // asset | liability | income | expense | equity
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('ledger_accounts_school_code_uq').on(t.schoolId, t.code)],
);

export const journalEntries = pgTable(
  'journal_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    voucherNumber: text('voucher_number').notNull(),
    entryDate: text('entry_date').notNull(),
    sourceType: text('source_type').notNull(), // fee_demand | fee_collection | refund | cancellation | expense | manual
    sourceId: uuid('source_id'),
    reversalOfEntryId: uuid('reversal_of_entry_id'),
    narration: text('narration').notNull(),
    totalDebitPaise: integer('total_debit_paise').notNull(),
    totalCreditPaise: integer('total_credit_paise').notNull(),
    status: text('status').notNull().default('posted'),
    postedByUserId: uuid('posted_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    postedAt: timestamp('posted_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('journal_entries_school_voucher_uq').on(t.schoolId, t.voucherNumber)],
);

export const journalLines = pgTable('journal_lines', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  journalEntryId: uuid('journal_entry_id')
    .notNull()
    .references(() => journalEntries.id, { onDelete: 'restrict' }),
  accountId: uuid('account_id')
    .notNull()
    .references(() => ledgerAccounts.id, { onDelete: 'restrict' }),
  debitPaise: integer('debit_paise').notNull().default(0),
  creditPaise: integer('credit_paise').notNull().default(0),
});

export const cashSessions = pgTable('cash_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  openedByUserId: uuid('opened_by_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  openingBalancePaise: integer('opening_balance_paise').notNull().default(0),
  collectedCashPaise: integer('collected_cash_paise').notNull().default(0),
  declaredClosingPaise: integer('declared_closing_paise'),
  variancePaise: integer('variance_paise'),
  status: text('status').notNull().default('open'),
  notes: text('notes'),
  openedAt: timestamp('opened_at', { withTimezone: true }).defaultNow().notNull(),
  closedAt: timestamp('closed_at', { withTimezone: true }),
});

export const paymentIntents = pgTable(
  'payment_intents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    invoiceId: uuid('invoice_id')
      .notNull()
      .references(() => feeInvoices.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id').notNull(),
    provider: text('provider').notNull().default('sandbox_razorpay'),
    providerOrderId: text('provider_order_id').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    amountPaise: integer('amount_paise').notNull(),
    status: text('status').notNull().default('created'),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('payment_intents_school_idem_uq').on(t.schoolId, t.idempotencyKey),
    uniqueIndex('payment_intents_order_uq').on(t.providerOrderId),
  ],
);

export const paymentTransactions = pgTable(
  'payment_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    invoiceId: uuid('invoice_id')
      .notNull()
      .references(() => feeInvoices.id, { onDelete: 'restrict' }),
    studentId: uuid('student_id').notNull(),
    paymentIntentId: uuid('payment_intent_id').references(() => paymentIntents.id, {
      onDelete: 'set null',
    }),
    cashSessionId: uuid('cash_session_id').references(() => cashSessions.id, {
      onDelete: 'set null',
    }),
    paymentMode: text('payment_mode').notNull(),
    receiptNumber: text('receipt_number').notNull(),
    providerPaymentId: text('provider_payment_id'),
    referenceNo: text('reference_no'),
    idempotencyKey: text('idempotency_key').notNull(),
    amountPaise: integer('amount_paise').notNull(),
    refundedPaise: integer('refunded_paise').notNull().default(0),
    status: text('status').notNull().default('captured'), // captured | cancelled | partially_refunded | refunded
    cancellationReason: text('cancellation_reason'),
    journalEntryId: uuid('journal_entry_id').references(() => journalEntries.id, {
      onDelete: 'restrict',
    }),
    collectedByUserId: uuid('collected_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    capturedAt: timestamp('captured_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('payment_tx_school_idem_uq').on(t.schoolId, t.idempotencyKey),
    uniqueIndex('payment_tx_school_rcpt_uq').on(t.schoolId, t.receiptNumber),
  ],
);

export const feeRefunds = pgTable('fee_refunds', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  paymentTransactionId: uuid('payment_transaction_id')
    .notNull()
    .references(() => paymentTransactions.id, { onDelete: 'restrict' }),
  invoiceId: uuid('invoice_id').notNull(),
  studentId: uuid('student_id').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('requested'), // requested | approved | rejected | executed
  reversalJournalEntryId: uuid('reversal_journal_entry_id').references(() => journalEntries.id, {
    onDelete: 'set null',
  }),
  requestedByUserId: uuid('requested_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  reviewedByUserId: uuid('reviewed_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  reviewNote: text('review_note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  executedAt: timestamp('executed_at', { withTimezone: true }),
});

export const paymentWebhookEvents = pgTable(
  'payment_webhook_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    provider: text('provider').notNull(),
    providerEventId: text('provider_event_id').notNull(),
    eventType: text('event_type').notNull(),
    signatureVerified: boolean('signature_verified').notNull(),
    payloadHash: text('payload_hash').notNull(),
    paymentTransactionId: uuid('payment_transaction_id').references(() => paymentTransactions.id, {
      onDelete: 'set null',
    }),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('payment_wh_org_prov_evt_uq').on(t.organizationId, t.provider, t.providerEventId),
  ],
);

export const bankStatementLines = pgTable('bank_statement_lines', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  valueDate: text('value_date').notNull(),
  utrReference: text('utr_reference').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  narration: text('narration').notNull(),
  matchedTransactionId: uuid('matched_transaction_id').references(() => paymentTransactions.id, {
    onDelete: 'set null',
  }),
  status: text('status').notNull().default('unmatched'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const vendors = pgTable('vendors', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  name: text('name').notNull(),
  gstin: text('gstin'),
  email: text('email'),
  phone: text('phone'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const expenses = pgTable('expenses', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  vendorId: uuid('vendor_id').references(() => vendors.id, { onDelete: 'set null' }),
  category: text('category').notNull(),
  description: text('description').notNull(),
  baseAmountPaise: integer('base_amount_paise').notNull(),
  gstPaise: integer('gst_paise').notNull().default(0),
  totalPaise: integer('total_paise').notNull(),
  incurredOn: text('incurred_on').notNull(),
  status: text('status').notNull().default('paid'),
  journalEntryId: uuid('journal_entry_id').references(() => journalEntries.id, {
    onDelete: 'set null',
  }),
  recordedByUserId: uuid('recorded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
