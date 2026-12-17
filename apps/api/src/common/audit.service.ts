import { Injectable } from '@nestjs/common';
import { auditEvents, outboxEvents } from '../database/schema/core.js';
import type { CampusOsDbExecutor } from '../database/rls.js';
import { redactObject } from './logger.js';
import { createDomainEvent, type TenantScope } from '@campusos/contracts';
import { randomUUID } from 'node:crypto';

@Injectable()
export class AuditAndOutboxService {
  async recordAudit(
    txDb: CampusOsDbExecutor,
    input: {
      scope: TenantScope;
      actorType: 'user' | 'service' | 'webhook' | 'system';
      actorId: string;
      roleId?: string;
      action: string;
      entityType: string;
      entityId: string;
      reason?: string;
      correlationId: string;
      diff?: Record<string, unknown>;
    },
  ): Promise<void> {
    await txDb.insert(auditEvents).values({
      organizationId: input.scope.organizationId,
      schoolId: input.scope.schoolId ?? null,
      campusId: input.scope.campusId ?? null,
      actorType: input.actorType,
      actorId: input.actorId,
      roleId: input.roleId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      reason: input.reason ?? null,
      correlationId: input.correlationId,
      redactedDiff: redactObject(input.diff ?? {}),
    });
  }

  async enqueueOutboxEvent<T extends Record<string, unknown>>(
    txDb: CampusOsDbExecutor,
    input: {
      eventType: string;
      scope: TenantScope;
      actor: { actor_type: 'user' | 'service' | 'webhook' | 'system'; actor_id: string; role_id?: string };
      correlationId: string;
      payload: T;
    },
  ): Promise<string> {
    const eventId = randomUUID();
    const envelope = createDomainEvent({
      eventId,
      eventType: input.eventType,
      tenantScope: input.scope,
      actor: input.actor,
      correlationId: input.correlationId,
      payload: redactObject(input.payload),
    });

    await txDb.insert(outboxEvents).values({
      id: eventId,
      organizationId: input.scope.organizationId,
      schoolId: input.scope.schoolId ?? null,
      campusId: input.scope.campusId ?? null,
      eventType: envelope.event_type,
      schemaVersion: envelope.schema_version,
      correlationId: envelope.correlation_id,
      payload: envelope.payload,
      published: false,
      attempts: 0,
    });

    return eventId;
  }
}
