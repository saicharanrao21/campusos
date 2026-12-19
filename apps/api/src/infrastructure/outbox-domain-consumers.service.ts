import { Injectable, OnModuleInit } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DatabaseService } from '../database/db.module.js';
import {
  campuses,
  deliveryAttempts,
  eventConsumerReceipts,
  messages,
  schools,
} from '../database/schema/index.js';
import { OutboxRelayService } from './outbox-relay.service.js';

type DomainEventInput = {
  id: string;
  organizationId: string;
  schoolId: string | null;
  campusId: string | null;
  eventType: string;
  correlationId: string;
  payload: Record<string, unknown>;
};

const NOTIFICATION_TEMPLATES: Record<
  string,
  { subject: string; channel: 'in_app' | 'sms' | 'push'; emergency?: boolean; deepLink: string; body: (p: Record<string, unknown>) => string }
> = {
  'communication.absent_alert.requested.v1': {
    subject: 'Student Absence Alert',
    channel: 'in_app',
    deepLink: '/attendance',
    body: (p) => `Attendance recorded as absent for student ${String(p['studentId'] ?? '')} on ${String(p['date'] ?? 'today')}.`,
  },
  'academics.attendance.recorded.v1': {
    subject: 'Attendance Synced',
    channel: 'in_app',
    deepLink: '/attendance',
    body: (p) => `Attendance session synced for section ${String(p['sectionId'] ?? '')} (${String(p['recordCount'] ?? 0)} records).`,
  },
  'admissions.student.converted.v1': {
    subject: 'Welcome to CampusOS',
    channel: 'in_app',
    deepLink: '/students',
    body: (p) => `Admission completed and student enrolled (${String(p['admissionNumber'] ?? p['studentId'] ?? 'new student')}).`,
  },
  'exams.results.published.v1': {
    subject: 'Examination Results Published',
    channel: 'in_app',
    deepLink: '/results',
    body: (p) => `Results have been published for exam ${String(p['examId'] ?? '')}.`,
  },
  'finance.payment.captured.v1': {
    subject: 'Fee Payment Received',
    channel: 'in_app',
    deepLink: '/fees',
    body: (p) => `Payment captured (${String(p['receiptNumber'] ?? p['paymentId'] ?? 'receipt issued')}).`,
  },
  'finance.refund.executed.v1': {
    subject: 'Fee Refund Processed',
    channel: 'in_app',
    deepLink: '/fees',
    body: (p) => `Refund executed for reference ${String(p['refundId'] ?? '')}.`,
  },
  'fee.invoice.created.v1': {
    subject: 'New Fee Invoice Issued',
    channel: 'in_app',
    deepLink: '/fees',
    body: (p) => `Fee invoice ${String(p['invoiceNumber'] ?? p['invoiceId'] ?? '')} has been issued.`,
  },
  'transport.trip.started.v1': {
    subject: 'School Bus Trip Started',
    channel: 'in_app',
    deepLink: '/transport',
    body: (p) => `Transport route trip started (${String(p['tripId'] ?? p['routeId'] ?? '')}).`,
  },
  'transport.student.boarded.v1': {
    subject: 'Student Boarded School Bus',
    channel: 'in_app',
    deepLink: '/transport',
    body: (p) => `Student ${String(p['studentId'] ?? '')} boarded the school bus.`,
  },
  'transport.student.dropped.v1': {
    subject: 'Student Dropped Safely',
    channel: 'in_app',
    deepLink: '/transport',
    body: (p) => `Student ${String(p['studentId'] ?? '')} dropped off at stop.`,
  },
  'transport.sos_alert.triggered.v1': {
    subject: 'CRITICAL: Transport SOS Alert',
    channel: 'in_app',
    emergency: true,
    deepLink: '/transport',
    body: (p) => `Emergency SOS triggered on trip ${String(p['tripId'] ?? '')}: ${String(p['description'] ?? 'Immediate response required')}`,
  },
  'academics.leave.approved.v1': {
    subject: 'Leave Request Approved',
    channel: 'in_app',
    deepLink: '/leave',
    body: (p) => `Leave request ${String(p['leaveId'] ?? '')} has been approved.`,
  },
  'academics.leave.rejected.v1': {
    subject: 'Leave Request Rejected',
    channel: 'in_app',
    deepLink: '/leave',
    body: (p) => `Leave request ${String(p['leaveId'] ?? '')} has been rejected.`,
  },
  'hr.leave.approved.v1': {
    subject: 'Staff Leave Approved',
    channel: 'in_app',
    deepLink: '/hr',
    body: (p) => `Staff leave request ${String(p['leaveRequestId'] ?? '')} approved.`,
  },
  'hr.payroll.completed.v1': {
    subject: 'Payroll Run Completed',
    channel: 'in_app',
    deepLink: '/hr',
    body: (p) => `Payroll run ${String(p['payrollRunId'] ?? '')} completed.`,
  },
  'operations.library.loan_issued.v1': {
    subject: 'Library Book Issued',
    channel: 'in_app',
    deepLink: '/library',
    body: (p) => `Library loan ${String(p['loanId'] ?? '')} issued.`,
  },
};

/**
 * Registers idempotent domain-to-domain outbox consumers.
 * Every processed event records a unique receipt in `event_consumer_receipts`
 * inside a tenant-scoped RLS transaction so duplicate deliveries never double-notify.
 */
@Injectable()
export class OutboxDomainConsumersService implements OnModuleInit {
  private readonly consumerName = 'communication.in_app_dispatcher.v1';

  constructor(
    private readonly dbService: DatabaseService,
    private readonly outboxRelay: OutboxRelayService,
  ) {}

  onModuleInit(): void {
    for (const eventType of Object.keys(NOTIFICATION_TEMPLATES)) {
      this.outboxRelay.registerHandler(eventType, (evt) => this.handleEvent(evt));
    }
  }

  async handleEvent(evt: DomainEventInput): Promise<void> {
    const spec = NOTIFICATION_TEMPLATES[evt.eventType];
    if (!spec) return;

    await this.dbService.withTenant(
      {
        organizationId: evt.organizationId,
        schoolId: evt.schoolId,
        campusId: evt.campusId,
      },
      async (tx) => {
        // Strict idempotency guard: skip if already processed by this consumer.
        const inserted = await tx
          .insert(eventConsumerReceipts)
          .values({
            organizationId: evt.organizationId,
            consumerName: this.consumerName,
            eventId: evt.id,
            status: 'processed',
          })
          .onConflictDoNothing({
            target: [eventConsumerReceipts.consumerName, eventConsumerReceipts.eventId],
          })
          .returning({ id: eventConsumerReceipts.id });

        if (inserted.length === 0) {
          return;
        }

        // Resolve school & campus inside tenant scope for messages NOT NULL columns.
        let schoolId = evt.schoolId;
        let campusId = evt.campusId;
        if (!schoolId) {
          const [sch] = await tx
            .select({ id: schools.id })
            .from(schools)
            .where(eq(schools.organizationId, evt.organizationId))
            .limit(1);
          schoolId = sch?.id ?? null;
        }
        if (!campusId && schoolId) {
          const [cmp] = await tx
            .select({ id: campuses.id })
            .from(campuses)
            .where(eq(campuses.schoolId, schoolId))
            .limit(1);
          campusId = cmp?.id ?? null;
        }
        if (!schoolId || !campusId) {
          return;
        }

        const recipientContact =
          String(evt.payload['recipientContact'] ?? evt.payload['email'] ?? evt.payload['phone'] ?? `org:${evt.organizationId}`);
        const idempotencyKey = `evt:${this.consumerName}:${evt.id}`;
        const recipientUserId =
          typeof evt.payload['recipientUserId'] === 'string' && /^[0-9a-f-]{36}$/i.test(evt.payload['recipientUserId'])
            ? evt.payload['recipientUserId']
            : null;

        const [msg] = await tx
          .insert(messages)
          .values({
            organizationId: evt.organizationId,
            schoolId,
            campusId,
            idempotencyKey,
            recipientUserId,
            recipientContact,
            channel: spec.channel,
            resolvedChannel: 'in_app',
            subject: spec.subject,
            renderedBody: spec.body(evt.payload),
            isEmergency: Boolean(spec.emergency),
            deepLinkPath: spec.deepLink,
            status: 'delivered',
          })
          .onConflictDoNothing({ target: [messages.schoolId, messages.idempotencyKey] })
          .returning({ id: messages.id });

        if (msg) {
          await tx
            .insert(deliveryAttempts)
            .values({
              organizationId: evt.organizationId,
              schoolId,
              campusId,
              messageId: msg.id,
              attemptNumber: 1,
              channel: 'in_app',
              providerKey: 'campusos_outbox_dispatcher',
              status: 'delivered',
              isFallback: false,
              providerResponse: { eventId: evt.id, eventType: evt.eventType, correlationId: evt.correlationId },
            })
            .onConflictDoNothing();
        }
      },
    );
  }
}
