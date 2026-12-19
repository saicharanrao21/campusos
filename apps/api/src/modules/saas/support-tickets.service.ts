import { Injectable, NotFoundException } from '@nestjs/common';
import type { z } from 'zod';
import type { CreateTicketSchema, UpdateTicketSchema } from '@campusos/contracts';
import { and, desc, eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import { supportTickets, ticketComments } from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

const SLA_HOURS_BY_SEVERITY: Record<'P1' | 'P2' | 'P3' | 'P4', number> = {
  P1: 2,
  P2: 8,
  P3: 24,
  P4: 72,
};

@Injectable()
export class SupportTicketsService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
  ) {}

  async createTicket(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateTicketSchema>,
    correlationId: string,
  ) {
    const slaHours = SLA_HOURS_BY_SEVERITY[input.severity];
    const slaDueAt = new Date(Date.now() + slaHours * 3600_000);
    const ticketNumber = `SUP-${Date.now().toString().slice(-6)}-${randomBytes(2).toString('hex').toUpperCase()}`;

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [ticket] = await tx
          .insert(supportTickets)
          .values({
            organizationId: actor.scope.organizationId,
            ticketNumber,
            subject: input.subject.trim(),
            description: input.description.trim(),
            severity: input.severity,
            workflowArea: input.workflowArea,
            createdByUserId: actor.userId,
            slaDueAt,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'support.ticket.created',
          entityType: 'support_ticket',
          entityId: ticket!.id,
          correlationId,
          diff: { ticketNumber, severity: input.severity },
        });
        return ticket!;
      },
    );
  }

  async listTickets(actor: AuthenticatedActor) {
    const canViewAllTenantTickets =
      actor.isPlatformAdmin ||
      actor.permissions.includes('support:tickets:manage') ||
      actor.permissions.includes('org:manage') ||
      actor.permissions.includes('platform:tenants:manage');

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const tickets = canViewAllTenantTickets
          ? await tx.select().from(supportTickets).orderBy(desc(supportTickets.createdAt))
          : await tx
              .select()
              .from(supportTickets)
              .where(eq(supportTickets.createdByUserId, actor.userId))
              .orderBy(desc(supportTickets.createdAt));

        const visibleTicketIds = new Set(tickets.map((t) => t.id));
        const allComments = await tx
          .select()
          .from(ticketComments)
          .orderBy(desc(ticketComments.createdAt));
        const comments = canViewAllTenantTickets
          ? allComments
          : allComments.filter((c) => visibleTicketIds.has(c.ticketId));
        return { tickets, comments };
      },
    );
  }

  async updateTicket(
    actor: AuthenticatedActor,
    ticketId: string,
    input: z.infer<typeof UpdateTicketSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(supportTickets)
          .where(
            and(
              eq(supportTickets.id, ticketId),
              ...(actor.isPlatformAdmin
                ? []
                : [eq(supportTickets.organizationId, actor.scope.organizationId)]),
            ),
          )
          .limit(1);

        if (!existing) throw new NotFoundException('Support ticket not found');

        const [updated] = input.status
          ? await tx
              .update(supportTickets)
              .set({
                status: input.status,
                ...(input.status === 'resolved' ? { resolvedAt: new Date() } : {}),
                updatedAt: new Date(),
              })
              .where(eq(supportTickets.id, existing.id))
              .returning()
          : [existing];

        if (input.comment) {
          await tx.insert(ticketComments).values({
            organizationId: existing.organizationId,
            ticketId: existing.id,
            authorUserId: actor.userId,
            body: input.comment.trim(),
          });
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: existing.organizationId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'support.ticket.updated',
          entityType: 'support_ticket',
          entityId: existing.id,
          correlationId,
          diff: { status: input.status ?? existing.status, commented: Boolean(input.comment) },
        });
        return updated!;
      },
    );
  }
}
