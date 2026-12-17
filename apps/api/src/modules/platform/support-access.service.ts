import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { RequestSupportAccessInput } from '@campusos/contracts';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import { setTenantContextInTx } from '../../database/rls.js';
import { sessions, supportAccessGrants } from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';
import {
  generateOpaqueToken,
  hashOpaqueToken,
  signAccessToken,
} from '../identity/security-crypto.js';

@Injectable()
export class SupportAccessService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
  ) {}

  async requestAccess(
    actor: AuthenticatedActor,
    input: RequestSupportAccessInput,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: input.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [grant] = await tx
          .insert(supportAccessGrants)
          .values({
            organizationId: input.organizationId,
            schoolId: input.schoolId ?? null,
            ticketId: input.ticketId.trim(),
            requestedByUserId: actor.userId,
            reason: input.reason.trim(),
            status: 'requested',
            durationMinutes: input.durationMinutes,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: input.organizationId, schoolId: input.schoolId ?? null },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'support_access.requested',
          entityType: 'support_access_grant',
          entityId: grant!.id,
          reason: input.reason.trim(),
          correlationId,
          diff: { ticketId: input.ticketId, durationMinutes: input.durationMinutes },
        });

        return grant!;
      },
    );
  }

  async listGrants(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        return tx
          .select()
          .from(supportAccessGrants)
          .orderBy(desc(supportAccessGrants.createdAt));
      },
    );
  }

  async approveGrant(actor: AuthenticatedActor, grantId: string, correlationId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [grant] = await tx
          .select()
          .from(supportAccessGrants)
          .where(
            and(
              eq(supportAccessGrants.id, grantId),
              eq(supportAccessGrants.organizationId, actor.scope.organizationId),
            ),
          )
          .limit(1);

        if (!grant) {
          throw new NotFoundException('Support access grant not found in tenant scope');
        }
        if (grant.status !== 'requested') {
          throw new ForbiddenException(`Cannot approve grant in state ${grant.status}`);
        }

        const now = new Date();
        const expiresAt = new Date(now.getTime() + grant.durationMinutes * 60_000);

        const [updated] = await tx
          .update(supportAccessGrants)
          .set({
            status: 'approved',
            approvedByUserId: actor.userId,
            approvedAt: now,
            expiresAt,
          })
          .where(eq(supportAccessGrants.id, grantId))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: grant.organizationId, schoolId: grant.schoolId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'support_access.approved',
          entityType: 'support_access_grant',
          entityId: grant.id,
          reason: grant.reason,
          correlationId,
          diff: { ticketId: grant.ticketId, expiresAt: expiresAt.toISOString() },
        });

        return updated!;
      },
    );
  }

  async revokeGrant(actor: AuthenticatedActor, grantId: string, correlationId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [grant] = await tx
          .select()
          .from(supportAccessGrants)
          .where(
            and(
              eq(supportAccessGrants.id, grantId),
              eq(supportAccessGrants.organizationId, actor.scope.organizationId),
            ),
          )
          .limit(1);

        if (!grant) {
          throw new NotFoundException('Support access grant not found in tenant scope');
        }

        const now = new Date();
        const [updated] = await tx
          .update(supportAccessGrants)
          .set({ status: 'revoked', revokedAt: now })
          .where(eq(supportAccessGrants.id, grantId))
          .returning();

        await tx
          .update(sessions)
          .set({ revokedAt: now, revokeReason: 'support_grant_revoked' })
          .where(
            and(
              eq(sessions.impersonationGrantId, grantId),
              isNull(sessions.revokedAt),
            ),
          );

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: grant.organizationId, schoolId: grant.schoolId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'support_access.revoked',
          entityType: 'support_access_grant',
          entityId: grant.id,
          correlationId,
        });

        return updated!;
      },
    );
  }

  async assumeGrant(actor: AuthenticatedActor, grantId: string, correlationId: string) {
    const accessSecret = process.env['JWT_ACCESS_SECRET'];
    if (!accessSecret) {
      throw new Error('JWT_ACCESS_SECRET is required');
    }

    return this.dbService.withTenant(
      { authLookup: true, userId: actor.userId },
      async (tx) => {
        const [grant] = await tx
          .select()
          .from(supportAccessGrants)
          .where(eq(supportAccessGrants.id, grantId))
          .limit(1);

        if (!grant || grant.requestedByUserId !== actor.userId) {
          throw new ForbiddenException('Support access grant not found or not owned by caller');
        }
        if (grant.status !== 'approved' || grant.revokedAt) {
          throw new ForbiddenException('Support access grant has not been approved by customer');
        }
        if (!grant.expiresAt || grant.expiresAt.getTime() <= Date.now()) {
          throw new ForbiddenException('Support access grant has expired');
        }

        await setTenantContextInTx(tx, {
          organizationId: grant.organizationId,
          schoolId: grant.schoolId,
          userId: actor.userId,
          authLookup: true,
        });

        const remainingSec = Math.max(
          60,
          Math.floor((grant.expiresAt.getTime() - Date.now()) / 1000),
        );

        const refreshRaw = generateOpaqueToken();
        const [impSession] = await tx
          .insert(sessions)
          .values({
            userId: actor.userId,
            organizationId: grant.organizationId,
            schoolId: grant.schoolId,
            refreshTokenHash: hashOpaqueToken(refreshRaw),
            mfaVerified: true,
            impersonationGrantId: grant.id,
            expiresAt: grant.expiresAt,
          })
          .returning();

        // Impersonation sessions receive read-only Auditor role (ROLE-019) inside target tenant
        const accessToken = signAccessToken(
          {
            sub: actor.userId,
            sid: impSession!.id,
            org: grant.organizationId,
            sch: grant.schoolId,
            cam: null,
            role: 'ROLE-019',
            adm: false,
            mfa: true,
            imp: grant.id,
          },
          accessSecret,
          remainingSec,
        );

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: grant.organizationId, schoolId: grant.schoolId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'support_access.assumed',
          entityType: 'support_access_grant',
          entityId: grant.id,
          reason: `Ticket ${grant.ticketId}: ${grant.reason}`,
          correlationId,
          diff: { impersonationSessionId: impSession!.id },
        });

        return {
          accessToken,
          impersonationSessionId: impSession!.id,
          organizationId: grant.organizationId,
          expiresAt: grant.expiresAt,
        };
      },
    );
  }
}
