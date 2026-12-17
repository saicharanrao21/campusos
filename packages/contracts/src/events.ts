import { z } from 'zod';
import { TenantScopeSchema } from './roles.js';

export const EventNamePattern = /^[a-z_]+\.[a-z_]+\.[a-z_]+\.v\d+$/;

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
