import { z } from 'zod';
import { TenantScopeSchema } from './roles.js';

export const EventNamePattern = /^[a-z_]+\.[a-z_]+\.[a-z_]+\.v\d+$/;

export const CANONICAL_OUTBOX_EVENT_TYPES = [
  'tenancy.organization.provisioned.v1',
  'admissions.enquiry.created.v1',
  'admissions.application.submitted.v1',
  'admissions.offer.issued.v1',
  'admissions.payment.captured.v1',
  'admissions.student.converted.v1',
  'academics.attendance.recorded.v1',
  'academics.substitution.assigned.v1',
  'academics.leave.approved.v1',
  'academics.leave.rejected.v1',
  'communication.absent_alert.requested.v1',
  'communication.message.dispatched.v1',
  'communication.message.fallback_sms.v1',
  'communication.dlr.fallback_sms.v1',
  'exams.results.published.v1',
  'fee.invoice.created.v1',
  'finance.payment.captured.v1',
  'finance.refund.executed.v1',
  'hr.leave.approved.v1',
  'hr.payroll.completed.v1',
  'operations.library.loan_issued.v1',
  'transport.trip.started.v1',
  'transport.student.boarded.v1',
  'transport.student.dropped.v1',
  'transport.sos_alert.triggered.v1',
  'privacy.consent.granted.v1',
  'privacy.consent.withdrawn.v1',
  'compliance.legal_hold.placed.v1',
  'compliance.erasure.completed.v1',
  'analytics.saved_report.created.v1',
  'analytics.ai_draft.approved.v1',
  'migration.job.committed.v1',
] as const;

export const DomainEventEnvelopeSchema = z.object({
  event_id: z.string().uuid(),
  event_type: z.string().regex(EventNamePattern),
  occurred_at: z.string().datetime(),
  tenant_scope: TenantScopeSchema,
  actor: z.object({
    actor_type: z.enum(['user', 'service', 'webhook', 'system']),
    actor_id: z.string().min(1),
    role_id: z.string().optional(),
  }),
  correlation_id: z.string().min(1),
  schema_version: z.literal(1),
  payload: z.record(z.string(), z.unknown()),
});

export type DomainEventEnvelope<T extends Record<string, unknown> = Record<string, unknown>> =
  Omit<z.infer<typeof DomainEventEnvelopeSchema>, 'payload'> & { payload: T };

export function createDomainEvent<T extends Record<string, unknown>>(input: {
  eventId: string;
  eventType: string;
  occurredAt?: string;
  tenantScope: z.infer<typeof TenantScopeSchema>;
  actor: DomainEventEnvelope['actor'];
  correlationId: string;
  payload: T;
}): DomainEventEnvelope<T> {
  if (!EventNamePattern.test(input.eventType)) {
    throw new Error(`Invalid domain event name "${input.eventType}". Expected domain.entity.action.vN`);
  }

  return {
    event_id: input.eventId,
    event_type: input.eventType,
    occurred_at: input.occurredAt ?? new Date().toISOString(),
    tenant_scope: input.tenantScope,
    actor: input.actor,
    correlation_id: input.correlationId,
    schema_version: 1,
    payload: input.payload,
  };
}
