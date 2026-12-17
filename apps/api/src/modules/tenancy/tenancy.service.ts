import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AcceptInvitationInput,
  CreateCampusInput,
  CreateInvitationInput,
  CreateSchoolInput,
} from '@campusos/contracts';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import { setTenantContextInTx } from '../../database/rls.js';
import {
  campuses,
  identities,
  invitations,
  memberships,
  organizations,
  schools,
  users,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';
import { SaasService } from '../saas/saas.service.js';
import {
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
} from '../identity/security-crypto.js';

@Injectable()
export class TenancyService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
    private readonly saasService: SaasService,
  ) {}

  async getHierarchy(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const orgRows = await tx
          .select()
          .from(organizations)
          .where(eq(organizations.id, actor.scope.organizationId));
        const schoolRows = await tx.select().from(schools).orderBy(asc(schools.code));
        const campusRows = await tx.select().from(campuses).orderBy(asc(campuses.code));
        const userMemberships = await tx
          .select()
          .from(memberships)
          .where(eq(memberships.userId, actor.userId));

        return {
          organization: orgRows[0] ?? null,
          schools: schoolRows,
          campuses: campusRows,
          memberships: userMemberships,
        };
      },
    );
  }

  async createSchool(actor: AuthenticatedActor, input: CreateSchoolInput, correlationId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        await this.saasService.assertEntitlementForWrite(
          tx,
          actor.scope.organizationId,
          'school',
        );
        const code = input.code.trim().toUpperCase();
        const dup = await tx
          .select({ id: schools.id })
          .from(schools)
          .where(
            and(
              eq(schools.organizationId, actor.scope.organizationId),
              eq(schools.code, code),
            ),
          )
          .limit(1);

        if (dup.length > 0) {
          throw new ConflictException(`School code ${code} already exists in this organization`);
        }

        const [created] = await tx
          .insert(schools)
          .values({
            organizationId: actor.scope.organizationId,
            code,
            name: input.name.trim(),
            boardAffiliation: input.boardAffiliation,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'tenancy.school.created',
          entityType: 'school',
          entityId: created!.id,
          correlationId,
          diff: { code: created!.code, name: created!.name },
        });

        return created!;
      },
    );
  }

  async createCampus(actor: AuthenticatedActor, input: CreateCampusInput, correlationId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        await this.saasService.assertEntitlementForWrite(
          tx,
          actor.scope.organizationId,
          'campus',
        );
        const [targetSchool] = await tx
          .select()
          .from(schools)
          .where(
            and(
              eq(schools.id, input.schoolId),
              eq(schools.organizationId, actor.scope.organizationId),
            ),
          )
          .limit(1);

        if (!targetSchool) {
          throw new ForbiddenException('Target school not found inside your tenant scope');
        }

        const code = input.code.trim().toUpperCase();
        const dup = await tx
          .select({ id: campuses.id })
          .from(campuses)
          .where(and(eq(campuses.schoolId, targetSchool.id), eq(campuses.code, code)))
          .limit(1);
        if (dup.length > 0) {
          throw new ConflictException(`Campus code ${code} already exists in this school`);
        }

        const [created] = await tx
          .insert(campuses)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: targetSchool.id,
            code,
            name: input.name.trim(),
            timezone: input.timezone,
            city: input.city ?? null,
            state: input.state ?? null,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: actor.scope.organizationId,
            schoolId: targetSchool.id,
            campusId: created!.id,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'tenancy.campus.created',
          entityType: 'campus',
          entityId: created!.id,
          correlationId,
          diff: { code: created!.code, schoolId: targetSchool.id },
        });

        return created!;
      },
    );
  }

  async createInvitation(
    actor: AuthenticatedActor,
    input: CreateInvitationInput,
    correlationId: string,
  ) {
    if (input.roleId === 'ROLE-001' && !actor.isPlatformAdmin) {
      throw new ForbiddenException('Cannot invite Platform Admin from tenant scope');
    }

    const rawToken = generateOpaqueToken();
    const tokenHash = hashOpaqueToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [invite] = await tx
          .insert(invitations)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId ?? actor.scope.schoolId ?? null,
            campusId: input.campusId ?? actor.scope.campusId ?? null,
            email: input.email.trim().toLowerCase(),
            roleId: input.roleId,
            tokenHash,
            invitedByUserId: actor.userId,
            expiresAt,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'tenancy.invitation.created',
          entityType: 'invitation',
          entityId: invite!.id,
          correlationId,
          diff: { roleId: input.roleId, schoolId: invite!.schoolId, campusId: invite!.campusId },
        });

        return {
          invitationId: invite!.id,
          email: invite!.email,
          roleId: invite!.roleId,
          expiresAt: invite!.expiresAt,
          // Returned once for onboarding / test harness until Phase 10 email adapter dispatches links
          inviteToken: rawToken,
        };
      },
    );
  }

  async acceptInvitation(input: AcceptInvitationInput, correlationId: string) {
    const tokenHash = hashOpaqueToken(input.token);

    return this.dbService.withTenant(
      { authLookup: true },
      async (tx) => {
        const [invite] = await tx
          .select()
          .from(invitations)
          .where(and(eq(invitations.tokenHash, tokenHash), isNull(invitations.acceptedAt)))
          .limit(1);

        if (!invite || invite.expiresAt.getTime() <= Date.now()) {
          throw new NotFoundException('Invitation token is invalid or expired');
        }

        await setTenantContextInTx(tx, {
          organizationId: invite.organizationId,
          schoolId: invite.schoolId,
          campusId: invite.campusId,
          authLookup: true,
        });

        const existingUsers = await tx
          .select()
          .from(users)
          .where(eq(users.email, invite.email))
          .limit(1);

        let user = existingUsers[0];
        if (!user) {
          const [createdUser] = await tx
            .insert(users)
            .values({
              email: invite.email,
              displayName: input.displayName.trim(),
            })
            .returning();
          user = createdUser!;

          await tx.insert(identities).values({
            userId: user.id,
            provider: 'password',
            identifier: invite.email,
            passwordHash: hashPassword(input.password),
          });
        }

        const existingMembership = await tx
          .select()
          .from(memberships)
          .where(
            and(
              eq(memberships.userId, user.id),
              eq(memberships.organizationId, invite.organizationId),
              eq(memberships.roleId, invite.roleId),
            ),
          )
          .limit(1);

        if (existingMembership.length > 0) {
          throw new BadRequestException('User already holds this membership');
        }

        const [membership] = await tx
          .insert(memberships)
          .values({
            userId: user.id,
            organizationId: invite.organizationId,
            schoolId: invite.schoolId,
            campusId: invite.campusId,
            roleId: invite.roleId,
          })
          .returning();

        await tx
          .update(invitations)
          .set({ acceptedAt: new Date() })
          .where(eq(invitations.id, invite.id));

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: invite.organizationId,
            schoolId: invite.schoolId,
            campusId: invite.campusId,
          },
          actorType: 'user',
          actorId: user.id,
          roleId: invite.roleId,
          action: 'tenancy.invitation.accepted',
          entityType: 'membership',
          entityId: membership!.id,
          correlationId,
          diff: { roleId: invite.roleId },
        });

        return {
          userId: user.id,
          membershipId: membership!.id,
          organizationId: invite.organizationId,
          roleId: invite.roleId,
        };
      },
    );
  }
}
