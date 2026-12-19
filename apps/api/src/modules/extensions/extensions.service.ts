import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { and, asc, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import {
  authOtpChallenges,
  goodsReceivedNotes,
  identities,
  jobApplicants,
  jobPostings,
  knowledgeBaseArticles,
  memberships,
  passwordResetTokens,
  ptmAppointments,
  purchaseOrders,
  purchaseRequisitions,
  roleProfiles,
  roles,
  schoolGroups,
  schools,
  surveyResponses,
  surveys,
  users,
} from '../../database/schema/index.js';
import { IntegrationRegistryService } from '../../infrastructure/external-adapters.js';
import { OutboxRelayService } from '../../infrastructure/outbox-relay.service.js';
import { RedisService } from '../../infrastructure/redis.service.js';
import { S3CompatibleStorageAdapter } from '../../infrastructure/storage.adapter.js';
import { hashPassword } from '../identity/security-crypto.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

function sha256Hex(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function safeEqualHex(aHex: string, bHex: string): boolean {
  const a = Buffer.from(aHex, 'hex');
  const b = Buffer.from(bHex, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

@Injectable()
export class ExtensionsService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
    private readonly redis: RedisService,
    private readonly outboxRelay: OutboxRelayService,
    private readonly storage: S3CompatibleStorageAdapter,
    private readonly integrationRegistry: IntegrationRegistryService,
  ) {}

  // --- School Groups ---
  async listSchoolGroups(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      (tx) =>
        tx
          .select()
          .from(schoolGroups)
          .where(eq(schoolGroups.organizationId, actor.scope.organizationId))
          .orderBy(asc(schoolGroups.code)),
    );
  }

  async createSchoolGroup(
    actor: AuthenticatedActor,
    input: { code: string; name: string; description?: string },
    correlationId: string,
  ) {
    const code = input.code.trim().toUpperCase();
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [dup] = await tx
          .select({ id: schoolGroups.id })
          .from(schoolGroups)
          .where(and(eq(schoolGroups.organizationId, actor.scope.organizationId), eq(schoolGroups.code, code)))
          .limit(1);
        if (dup) throw new ConflictException(`School group code ${code} already exists`);

        const [created] = await tx
          .insert(schoolGroups)
          .values({
            organizationId: actor.scope.organizationId,
            code,
            name: input.name.trim(),
            description: input.description?.trim() ?? null,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'school_group.created',
          entityType: 'school_group',
          entityId: created!.id,
          correlationId,
          diff: { code, name: created!.name },
        });
        return created!;
      },
    );
  }

  async assignSchoolToGroup(actor: AuthenticatedActor, groupId: string, schoolId: string, correlationId: string) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [grp] = await tx
          .select()
          .from(schoolGroups)
          .where(and(eq(schoolGroups.id, groupId), eq(schoolGroups.organizationId, actor.scope.organizationId)))
          .limit(1);
        if (!grp) throw new NotFoundException('School group not found');

        const [updated] = await tx
          .update(schools)
          .set({ schoolGroupId: grp.id, updatedAt: new Date() })
          .where(and(eq(schools.id, schoolId), eq(schools.organizationId, actor.scope.organizationId)))
          .returning();
        if (!updated) throw new NotFoundException('School not found in organization');

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: updated.id },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'school_group.school_assigned',
          entityType: 'school',
          entityId: updated.id,
          correlationId,
          diff: { schoolGroupId: grp.id },
        });
        return updated;
      },
    );
  }

  // --- Extensible Roles & Custom Roles CRUD ---
  async listRoles(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const allRoles = await tx.select().from(roles).orderBy(asc(roles.id));
        const profiles = await tx
          .select()
          .from(roleProfiles)
          .where(
            or(
              isNull(roleProfiles.organizationId),
              eq(roleProfiles.organizationId, actor.scope.organizationId),
            ),
          );
        const byId = new Map(profiles.map((p) => [p.roleId, p]));
        return allRoles
          .filter((r) => {
            const p = byId.get(r.id);
            return !p || p.organizationId === null || p.organizationId === actor.scope.organizationId;
          })
          .map((r) => ({
            id: r.id,
            name: r.name,
            isSystem: r.isSystem,
            permissions: r.permissions,
            description: byId.get(r.id)?.description ?? '',
            scopeLevel: byId.get(r.id)?.scopeLevel ?? 'school',
            isCustom: byId.get(r.id)?.isCustom ?? false,
            clonedFromRoleId: byId.get(r.id)?.clonedFromRoleId ?? null,
          }));
      },
    );
  }

  private assertPermissionCeiling(actor: AuthenticatedActor, requested: string[]): string[] {
    const deduped = [...new Set(requested.map((p) => p.trim()).filter(Boolean))];
    if (actor.isPlatformAdmin) {
      return deduped;
    }
    const disallowed = deduped.filter(
      (p) => p.startsWith('platform:') || !actor.permissions.includes(p as (typeof actor.permissions)[number]),
    );
    if (disallowed.length > 0) {
      throw new ForbiddenException(
        `Cannot grant permissions outside your own scope: ${disallowed.join(', ')}`,
      );
    }
    return deduped;
  }

  async createCustomRole(
    actor: AuthenticatedActor,
    input: {
      name: string;
      description?: string;
      scopeLevel?: 'organization' | 'group' | 'school' | 'campus';
      permissions: string[];
      clonedFromRoleId?: string;
    },
    correlationId: string,
  ) {
    const cleanPerms = this.assertPermissionCeiling(actor, input.permissions);
    const roleId = `CUST-${actor.scope.organizationId.slice(0, 6).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;

    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        await tx.insert(roles).values({
          id: roleId,
          name: input.name.trim(),
          isSystem: false,
          permissions: cleanPerms,
        });
        await tx.insert(roleProfiles).values({
          roleId,
          organizationId: actor.scope.organizationId,
          description: input.description?.trim() ?? 'Custom organization role',
          scopeLevel: input.scopeLevel ?? 'school',
          isCustom: true,
          clonedFromRoleId: input.clonedFromRoleId ?? null,
        });
        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'role.custom.created',
          entityType: 'role',
          entityId: roleId,
          correlationId,
          diff: { name: input.name, permissions: cleanPerms, clonedFromRoleId: input.clonedFromRoleId },
        });
        return { id: roleId, name: input.name.trim(), isSystem: false, isCustom: true, permissions: cleanPerms };
      },
    );
  }

  async duplicateRole(actor: AuthenticatedActor, sourceRoleId: string, newName: string, correlationId: string) {
    const list = await this.listRoles(actor);
    const source = list.find((r) => r.id === sourceRoleId);
    if (!source) throw new NotFoundException(`Source role ${sourceRoleId} not found`);
    return this.createCustomRole(
      actor,
      {
        name: newName.trim() || `${source.name} (Copy)`,
        description: source.description,
        scopeLevel: (['organization', 'group', 'school', 'campus'].includes(source.scopeLevel)
          ? source.scopeLevel
          : 'school') as 'organization' | 'group' | 'school' | 'campus',
        permissions: source.permissions,
        clonedFromRoleId: source.id,
      },
      correlationId,
    );
  }

  async updateCustomRole(
    actor: AuthenticatedActor,
    roleId: string,
    input: { name?: string; description?: string; permissions?: string[] },
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [profile] = await tx
          .select()
          .from(roleProfiles)
          .where(eq(roleProfiles.roleId, roleId))
          .limit(1);
        if (!profile || !profile.isCustom || profile.organizationId !== actor.scope.organizationId) {
          throw new ForbiddenException('Only custom roles belonging to your organization can be edited');
        }
        const cleanPerms = input.permissions
          ? this.assertPermissionCeiling(actor, input.permissions)
          : undefined;
        const [updated] = await tx
          .update(roles)
          .set({
            ...(input.name ? { name: input.name.trim() } : {}),
            ...(cleanPerms ? { permissions: cleanPerms } : {}),
          })
          .where(eq(roles.id, roleId))
          .returning();
        if (input.description !== undefined) {
          await tx
            .update(roleProfiles)
            .set({ description: input.description.trim(), updatedAt: new Date() })
            .where(eq(roleProfiles.roleId, roleId));
        }
        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'role.custom.updated',
          entityType: 'role',
          entityId: roleId,
          correlationId,
          diff: { name: updated?.name, permissions: updated?.permissions },
        });
        return updated!;
      },
    );
  }

  // --- Phone OTP & Password Reset ---
  async requestOtp(input: { identifier: string; purpose: string; channel?: 'sms' | 'email' | 'whatsapp' }) {
    const idNorm = input.identifier.trim().toLowerCase();
    const code = String(randomInt(100000, 999999));
    const codeHash = sha256Hex(`${idNorm}:${input.purpose}:${code}`);
    const expiresAt = new Date(Date.now() + 10 * 60_000);

    const rows = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      return tx
        .insert(authOtpChallenges)
        .values({
          identifier: idNorm,
          channel: input.channel ?? 'sms',
          purpose: input.purpose,
          codeHash,
          expiresAt,
        })
        .returning();
    });

    const isDevOrTest = process.env['NODE_ENV'] === 'development' || process.env['NODE_ENV'] === 'test';
    return {
      challengeId: rows[0]!.id,
      expiresAt: rows[0]!.expiresAt,
      deliveryMode: isDevOrTest ? 'sandbox_local' : 'adapter_queued',
      ...(isDevOrTest ? { debugCode: code } : {}),
    };
  }

  async verifyOtp(input: { challengeId: string; identifier: string; purpose: string; code: string }) {
    const idNorm = input.identifier.trim().toLowerCase();
    return this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const [challenge] = await tx
        .select()
        .from(authOtpChallenges)
        .where(eq(authOtpChallenges.id, input.challengeId))
        .limit(1);
      if (!challenge || challenge.identifier !== idNorm || challenge.purpose !== input.purpose) {
        throw new UnauthorizedException('Invalid OTP challenge');
      }
      if (challenge.consumedAt) throw new BadRequestException('OTP already consumed');
      if (new Date() > challenge.expiresAt) throw new UnauthorizedException('OTP expired');
      if (challenge.attempts >= challenge.maxAttempts) {
        throw new UnauthorizedException('Maximum OTP verification attempts exceeded');
      }

      const expectedHash = sha256Hex(`${idNorm}:${input.purpose}:${input.code.trim()}`);
      if (!safeEqualHex(challenge.codeHash, expectedHash)) {
        await tx
          .update(authOtpChallenges)
          .set({ attempts: challenge.attempts + 1 })
          .where(eq(authOtpChallenges.id, challenge.id));
        throw new UnauthorizedException('Invalid verification code');
      }

      await tx
        .update(authOtpChallenges)
        .set({ consumedAt: new Date(), attempts: challenge.attempts + 1 })
        .where(eq(authOtpChallenges.id, challenge.id));
      return { verified: true, identifier: idNorm, purpose: input.purpose };
    });
  }

  async requestPasswordReset(email: string) {
    const emailNorm = email.trim().toLowerCase();
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 60_000);

    const found = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const [u] = await tx.select().from(users).where(eq(users.email, emailNorm)).limit(1);
      if (!u) return false;
      await tx.insert(passwordResetTokens).values({ userId: u.id, tokenHash, expiresAt });
      return true;
    });

    const isDevOrTest = process.env['NODE_ENV'] === 'development' || process.env['NODE_ENV'] === 'test';
    return {
      accepted: true,
      ...(isDevOrTest && found ? { debugToken: rawToken } : {}),
    };
  }

  async confirmPasswordReset(token: string, newPassword: string) {
    if (newPassword.length < 10) {
      throw new BadRequestException('New password must be at least 10 characters');
    }
    const tokenHash = sha256Hex(token.trim());
    return this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const [rec] = await tx
        .select()
        .from(passwordResetTokens)
        .where(eq(passwordResetTokens.tokenHash, tokenHash))
        .limit(1);
      if (!rec || rec.consumedAt || new Date() > rec.expiresAt) {
        throw new UnauthorizedException('Invalid or expired password reset token');
      }
      await tx
        .update(identities)
        .set({ passwordHash: hashPassword(newPassword), failedAttempts: 0, lockedUntil: null, updatedAt: new Date() })
        .where(and(eq(identities.userId, rec.userId), eq(identities.provider, 'password')));
      await tx
        .update(passwordResetTokens)
        .set({ consumedAt: new Date() })
        .where(eq(passwordResetTokens.id, rec.id));
      return { reset: true };
    });
  }

  // --- PTM Appointments ---
  async listPtm(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      (tx) =>
        tx
          .select()
          .from(ptmAppointments)
          .where(eq(ptmAppointments.organizationId, actor.scope.organizationId))
          .orderBy(desc(ptmAppointments.slotStart)),
    );
  }

  async createPtm(
    actor: AuthenticatedActor,
    input: {
      schoolId: string;
      campusId?: string;
      studentId: string;
      guardianUserId: string;
      teacherUserId: string;
      slotStartIso: string;
      slotEndIso: string;
      mode?: 'in_person' | 'video';
      notes?: string;
    },
  ) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [created] = await tx
          .insert(ptmAppointments)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId ?? null,
            studentId: input.studentId,
            guardianUserId: input.guardianUserId,
            teacherUserId: input.teacherUserId,
            slotStart: new Date(input.slotStartIso),
            slotEnd: new Date(input.slotEndIso),
            mode: input.mode ?? 'in_person',
            notes: input.notes ?? null,
          })
          .returning();
        return created!;
      },
    );
  }

  async updatePtmStatus(actor: AuthenticatedActor, id: string, status: string, notes?: string) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [updated] = await tx
          .update(ptmAppointments)
          .set({ status, ...(notes !== undefined ? { notes } : {}), updatedAt: new Date() })
          .where(and(eq(ptmAppointments.id, id), eq(ptmAppointments.organizationId, actor.scope.organizationId)))
          .returning();
        if (!updated) throw new NotFoundException('PTM appointment not found');
        return updated;
      },
    );
  }

  // --- Surveys ---
  async listSurveys(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const list = await tx
          .select()
          .from(surveys)
          .where(eq(surveys.organizationId, actor.scope.organizationId))
          .orderBy(desc(surveys.createdAt));
        const responses = await tx
          .select()
          .from(surveyResponses)
          .where(eq(surveyResponses.organizationId, actor.scope.organizationId));
        return { surveys: list, responseCount: responses.length };
      },
    );
  }

  async createSurvey(
    actor: AuthenticatedActor,
    input: {
      schoolId: string;
      title: string;
      description?: string;
      targetAudience?: string;
      questions: { id: string; prompt: string; kind: string }[];
    },
  ) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [created] = await tx
          .insert(surveys)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            title: input.title.trim(),
            description: input.description?.trim() ?? '',
            targetAudience: input.targetAudience ?? 'all',
            questions: input.questions,
            createdByUserId: actor.userId,
          })
          .returning();
        return created!;
      },
    );
  }

  async submitSurveyResponse(actor: AuthenticatedActor, surveyId: string, answers: Record<string, unknown>) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [s] = await tx
          .select()
          .from(surveys)
          .where(and(eq(surveys.id, surveyId), eq(surveys.organizationId, actor.scope.organizationId)))
          .limit(1);
        if (!s) throw new NotFoundException('Survey not found');
        const [resp] = await tx
          .insert(surveyResponses)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: s.schoolId,
            surveyId: s.id,
            respondentUserId: actor.userId,
            answers,
          })
          .returning();
        return resp!;
      },
    );
  }

  // --- HR Recruitment ---
  async listRecruitment(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const jobs = await tx
          .select()
          .from(jobPostings)
          .where(eq(jobPostings.organizationId, actor.scope.organizationId))
          .orderBy(desc(jobPostings.createdAt));
        const applicants = await tx
          .select()
          .from(jobApplicants)
          .where(eq(jobApplicants.organizationId, actor.scope.organizationId))
          .orderBy(desc(jobApplicants.createdAt));
        return { jobs, applicants };
      },
    );
  }

  async createJobPosting(
    actor: AuthenticatedActor,
    input: { schoolId: string; title: string; department?: string; employmentType?: string; openings?: number },
  ) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [job] = await tx
          .insert(jobPostings)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            title: input.title.trim(),
            department: input.department?.trim() ?? 'Academics',
            employmentType: input.employmentType ?? 'full_time',
            openings: input.openings ?? 1,
            createdByUserId: actor.userId,
          })
          .returning();
        return job!;
      },
    );
  }

  async createJobApplicant(
    actor: AuthenticatedActor,
    input: { jobPostingId: string; fullName: string; email: string; phone?: string },
  ) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [job] = await tx
          .select()
          .from(jobPostings)
          .where(and(eq(jobPostings.id, input.jobPostingId), eq(jobPostings.organizationId, actor.scope.organizationId)))
          .limit(1);
        if (!job) throw new NotFoundException('Job posting not found');
        const [app] = await tx
          .insert(jobApplicants)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: job.schoolId,
            jobPostingId: job.id,
            fullName: input.fullName.trim(),
            email: input.email.trim().toLowerCase(),
            phone: input.phone ?? null,
          })
          .returning();
        return app!;
      },
    );
  }

  async updateJobApplicant(
    actor: AuthenticatedActor,
    id: string,
    input: { stage?: string; interviewNotes?: string; offerSalaryPaise?: number },
  ) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [updated] = await tx
          .update(jobApplicants)
          .set({
            ...(input.stage ? { stage: input.stage } : {}),
            ...(input.interviewNotes !== undefined ? { interviewNotes: input.interviewNotes } : {}),
            ...(input.offerSalaryPaise !== undefined ? { offerSalaryPaise: input.offerSalaryPaise } : {}),
            updatedAt: new Date(),
          })
          .where(and(eq(jobApplicants.id, id), eq(jobApplicants.organizationId, actor.scope.organizationId)))
          .returning();
        if (!updated) throw new NotFoundException('Applicant not found');
        return updated;
      },
    );
  }

  // --- Procurement (PR / PO / GRN) ---
  async listProcurement(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const requisitions = await tx
          .select()
          .from(purchaseRequisitions)
          .where(eq(purchaseRequisitions.organizationId, actor.scope.organizationId))
          .orderBy(desc(purchaseRequisitions.createdAt));
        const orders = await tx
          .select()
          .from(purchaseOrders)
          .where(eq(purchaseOrders.organizationId, actor.scope.organizationId))
          .orderBy(desc(purchaseOrders.issuedAt));
        const grns = await tx
          .select()
          .from(goodsReceivedNotes)
          .where(eq(goodsReceivedNotes.organizationId, actor.scope.organizationId))
          .orderBy(desc(goodsReceivedNotes.receivedAt));
        return { requisitions, orders, grns };
      },
    );
  }

  async createRequisition(
    actor: AuthenticatedActor,
    input: { schoolId: string; department: string; items: { name: string; qty: number; unitPaise: number }[] },
  ) {
    const total = input.items.reduce((s, i) => s + i.qty * i.unitPaise, 0);
    const num = `PR-${Date.now().toString().slice(-6)}-${randomBytes(2).toString('hex').toUpperCase()}`;
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [pr] = await tx
          .insert(purchaseRequisitions)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            requisitionNumber: num,
            requestedByUserId: actor.userId,
            department: input.department.trim(),
            items: input.items,
            estimatedTotalPaise: total,
          })
          .returning();
        return pr!;
      },
    );
  }

  async approveRequisition(actor: AuthenticatedActor, id: string) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [updated] = await tx
          .update(purchaseRequisitions)
          .set({ status: 'approved', approvedByUserId: actor.userId })
          .where(and(eq(purchaseRequisitions.id, id), eq(purchaseRequisitions.organizationId, actor.scope.organizationId)))
          .returning();
        if (!updated) throw new NotFoundException('Purchase requisition not found');
        return updated;
      },
    );
  }

  async createPurchaseOrder(
    actor: AuthenticatedActor,
    input: {
      schoolId: string;
      requisitionId?: string;
      vendorName: string;
      items: { name: string; qty: number; unitPaise: number }[];
    },
  ) {
    const total = input.items.reduce((s, i) => s + i.qty * i.unitPaise, 0);
    const num = `PO-${Date.now().toString().slice(-6)}-${randomBytes(2).toString('hex').toUpperCase()}`;
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [po] = await tx
          .insert(purchaseOrders)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            requisitionId: input.requisitionId ?? null,
            poNumber: num,
            vendorName: input.vendorName.trim(),
            items: input.items,
            totalAmountPaise: total,
          })
          .returning();
        return po!;
      },
    );
  }

  async recordGrn(
    actor: AuthenticatedActor,
    input: { purchaseOrderId: string; receivedItems: { name: string; receivedQty: number }[]; inspectionStatus?: string },
  ) {
    const num = `GRN-${Date.now().toString().slice(-6)}-${randomBytes(2).toString('hex').toUpperCase()}`;
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [po] = await tx
          .select()
          .from(purchaseOrders)
          .where(and(eq(purchaseOrders.id, input.purchaseOrderId), eq(purchaseOrders.organizationId, actor.scope.organizationId)))
          .limit(1);
        if (!po) throw new NotFoundException('Purchase order not found');
        const [grn] = await tx
          .insert(goodsReceivedNotes)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: po.schoolId,
            purchaseOrderId: po.id,
            grnNumber: num,
            receivedByUserId: actor.userId,
            receivedItems: input.receivedItems,
            inspectionStatus: input.inspectionStatus ?? 'accepted',
          })
          .returning();
        await tx
          .update(purchaseOrders)
          .set({ status: 'received' })
          .where(eq(purchaseOrders.id, po.id));
        return grn!;
      },
    );
  }

  // --- Knowledge Base (DB-backed) ---
  async listPublicKb(locale = 'en') {
    return this.dbService.withTenant({ authLookup: true }, (tx) =>
      tx
        .select()
        .from(knowledgeBaseArticles)
        .where(
          and(
            isNull(knowledgeBaseArticles.organizationId),
            eq(knowledgeBaseArticles.published, true),
            eq(knowledgeBaseArticles.locale, locale),
          ),
        )
        .orderBy(asc(knowledgeBaseArticles.category)),
    );
  }

  async upsertKbArticle(
    actor: AuthenticatedActor,
    input: { slug: string; category: string; title: string; body: string; locale?: string },
  ) {
    const orgId = actor.isPlatformAdmin ? null : actor.scope.organizationId;
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [created] = await tx
          .insert(knowledgeBaseArticles)
          .values({
            organizationId: orgId,
            slug: input.slug.trim().toLowerCase(),
            category: input.category.trim(),
            title: input.title.trim(),
            body: input.body.trim(),
            locale: input.locale ?? 'en',
          })
          .returning();
        return created!;
      },
    );
  }

  // --- Infra & Integration Readiness + Connection Test ---
  async testAdapterConnection(adapterId: string) {
    const catalog = this.integrationRegistry.getFullReadinessCatalog();
    const found = catalog.find((a) => a.id === adapterId);
    if (!found) {
      throw new NotFoundException(`Adapter ${adapterId} not found`);
    }
    const ok = found.status === 'live_configured';
    return {
      adapterId: found.id,
      provider: found.provider,
      category: found.category,
      checkedAtIso: new Date().toISOString(),
      status: found.status,
      connectionVerified: ok,
      message: ok
        ? 'Required credentials detected in host environment. Run provider sandbox webhook handshake before production traffic.'
        : found.notes,
    };
  }

  async getInfraStatus() {
    const outboxStats = await this.outboxRelay.getQueueStats();
    return {
      redis: this.redis.getStatus(),
      outbox: {
        ...this.outboxRelay.getStatus(),
        queue: outboxStats,
      },
      storage: this.storage.getStatus(),
      adapters: this.integrationRegistry.getFullReadinessCatalog(),
    };
  }

  async triggerOutboxRelayOnce() {
    return this.outboxRelay.runOnce(50);
  }

  // --- Role Assignment (Memberships) ---
  async listMemberships(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const mems = await tx
          .select()
          .from(memberships)
          .where(eq(memberships.organizationId, actor.scope.organizationId));
        const userIds = [...new Set(mems.map((m) => m.userId))];
        const usrs =
          userIds.length > 0
            ? await tx
                .select({ id: users.id, displayName: users.displayName, email: users.email })
                .from(users)
                .where(inArray(users.id, userIds))
            : [];
        const byUser = new Map(usrs.map((u) => [u.id, u]));
        return mems.map((m) => ({
          id: m.id,
          userId: m.userId,
          displayName: byUser.get(m.userId)?.displayName ?? 'Member',
          email: byUser.get(m.userId)?.email ?? '',
          roleId: m.roleId,
          schoolId: m.schoolId,
          campusId: m.campusId,
          status: m.status,
        }));
      },
    );
  }

  async assignMembershipRole(
    actor: AuthenticatedActor,
    membershipId: string,
    roleId: string,
    correlationId: string,
  ) {
    if (roleId === 'ROLE-001' && !actor.isPlatformAdmin) {
      throw new ForbiddenException('Only Platform Admin can assign ROLE-001');
    }
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        const [roleRow] = await tx.select().from(roles).where(eq(roles.id, roleId)).limit(1);
        if (!roleRow) throw new NotFoundException(`Role ${roleId} not found`);
        if (
          !actor.isPlatformAdmin &&
          roleRow.permissions.some((p) => p.startsWith('platform:'))
        ) {
          throw new ForbiddenException('Cannot assign a role containing platform:* permissions');
        }
        const [updated] = await tx
          .update(memberships)
          .set({ roleId })
          .where(and(eq(memberships.id, membershipId), eq(memberships.organizationId, actor.scope.organizationId)))
          .returning();
        if (!updated) throw new NotFoundException('Membership not found in organization');

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'membership.role.assigned',
          entityType: 'membership',
          entityId: membershipId,
          correlationId,
          diff: { newRoleId: roleId },
        });
        return updated;
      },
    );
  }

  // --- Tenant-Prefixed S3/MinIO Signed URL ---
  createSignedStorageUrl(
    actor: AuthenticatedActor,
    input: { objectKey: string; method: 'GET' | 'PUT'; expiresInSeconds?: number },
  ) {
    return this.storage.createSignedUrl({
      organizationId: actor.scope.organizationId,
      objectKey: input.objectKey,
      method: input.method,
      expiresInSeconds: input.expiresInSeconds,
    });
  }

  // --- Outbox Dead-Letter Inspection & Replay ---
  async listDeadLetterEvents(actor: AuthenticatedActor, limit = 50) {
    const orgScope = actor.isPlatformAdmin ? undefined : actor.scope.organizationId;
    return this.outboxRelay.listDeadLetterEvents(limit, orgScope);
  }

  async replayDeadLetterEvent(actor: AuthenticatedActor, eventId: string, correlationId: string) {
    const orgScope = actor.isPlatformAdmin ? undefined : actor.scope.organizationId;
    const updated = await this.outboxRelay.replayDeadLetterEvent(eventId, orgScope);
    if (!updated) throw new NotFoundException('Dead-letter event not found in scope');
    await this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, isPlatformAdmin: actor.isPlatformAdmin },
      async (tx) => {
        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'outbox.dlq.replayed',
          entityType: 'outbox_event',
          entityId: eventId,
          correlationId,
          diff: { eventType: updated.eventType },
        });
      },
    );
    return updated;
  }

  // --- Permission-Filtered Live Workspace Summary ---
  async getWorkspaceSummary(actor: AuthenticatedActor) {
    const has = (...perms: string[]) => perms.some((p) => actor.permissions.includes(p as (typeof actor.permissions)[number]));
    const orgId = actor.scope.organizationId;

    return this.dbService.withTenant(
      {
        organizationId: orgId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const countSql = async (q: ReturnType<typeof sql>) => {
          const rows = await tx.execute<{ cnt: number }>(q);
          return Number(rows[0]?.cnt ?? 0);
        };

        const metrics: Record<string, number> = {};
        if (has('students:read', 'principal:dashboard:read', 'org:manage', 'schools:manage')) {
          metrics['students'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM students WHERE organization_id = ${orgId}`);
        }
        if (has('admissions:manage', 'admissions:report:read', 'principal:dashboard:read', 'org:manage')) {
          metrics['openEnquiries'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM enquiries WHERE organization_id = ${orgId}`);
          metrics['applications'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM applications WHERE organization_id = ${orgId}`);
        }
        if (has('finance:ledger:read', 'finance:collection:record', 'finance:structures:manage', 'org:manage')) {
          metrics['pendingInvoices'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM fee_invoices WHERE organization_id = ${orgId} AND status IN ('issued','partially_paid','overdue')`);
        }
        if (has('academics:attendance:mark', 'academics:attendance:correct_approve', 'academics:leave:approve', 'principal:dashboard:read')) {
          metrics['attendanceSessions'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM attendance_sessions WHERE organization_id = ${orgId}`);
          metrics['pendingAttendanceCorrections'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM attendance_corrections WHERE organization_id = ${orgId} AND status = 'pending'`);
        }
        if (has('exams:schedule:manage', 'exams:marks:entry', 'exams:publish', 'principal:dashboard:read')) {
          metrics['exams'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM exams WHERE organization_id = ${orgId}`);
        }
        if (has('hr:staff:manage', 'hr:leave:approve', 'hr:attendance:manage', 'org:manage')) {
          metrics['employees'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM employees WHERE organization_id = ${orgId}`);
          metrics['pendingStaffLeaves'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM staff_leave_requests WHERE organization_id = ${orgId} AND status = 'pending'`);
          metrics['openJobPostings'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM job_postings WHERE organization_id = ${orgId} AND status = 'open'`);
        }
        if (has('transport:fleet:manage', 'transport:trips:monitor', 'transport:trip:run', 'principal:dashboard:read')) {
          metrics['activeTrips'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM transport_trips WHERE organization_id = ${orgId} AND status IN ('started','in_progress','active')`);
        }
        if (has('operations:manage', 'operations:library:manage', 'operations:clinic:manage', 'operations:facilities:book')) {
          metrics['openVisitors'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM visitor_passes WHERE organization_id = ${orgId} AND status = 'checked_in'`);
          metrics['openRequisitions'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM purchase_requisitions WHERE organization_id = ${orgId} AND status = 'pending'`);
          metrics['issuedPurchaseOrders'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM purchase_orders WHERE organization_id = ${orgId} AND status = 'issued'`);
        }
        if (has('communication:inbox:read', 'communication:send', 'family:children:read')) {
          metrics['messages'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM messages WHERE organization_id = ${orgId}`);
          metrics['scheduledPtm'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM ptm_appointments WHERE organization_id = ${orgId} AND status = 'scheduled'`);
        }
        if (has('platform:incidents:manage', 'audit:read', 'org:manage')) {
          metrics['deadLetterEvents'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM outbox_events WHERE organization_id = ${orgId} AND published = false AND attempts >= 5`);
          metrics['processedConsumerReceipts'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM event_consumer_receipts WHERE organization_id = ${orgId}`);
        }
        metrics['activeSurveys'] = await countSql(sql`SELECT COUNT(*)::int AS cnt FROM surveys WHERE organization_id = ${orgId} AND status = 'active'`);
        return {
          roleId: actor.roleId,
          organizationId: orgId,
          schoolId: actor.scope.schoolId,
          campusId: actor.scope.campusId,
          metrics,
          generatedAt: new Date().toISOString(),
        };
      },
    );
  }

  // --- Permission-Filtered Live Actionable Workspace Queues ---
  async getWorkspaceQueues(actor: AuthenticatedActor) {
    const has = (...perms: string[]) =>
      perms.some((p) => actor.permissions.includes(p as (typeof actor.permissions)[number]));
    const orgId = actor.scope.organizationId;

    return this.dbService.withTenant(
      {
        organizationId: orgId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const queues: { key: string; title: string; href: string; items: { id: string; label: string; meta: string; status: string }[] }[] = [];

        if (has('admissions:manage', 'admissions:report:read', 'org:manage')) {
          const rows = await tx.execute<{ id: string; student_name: string; stage: string }>(sql`
            SELECT id, COALESCE(child_name, 'Applicant') AS student_name, COALESCE(stage, 'new') AS stage
            FROM enquiries WHERE organization_id = ${orgId}
            ORDER BY created_at DESC LIMIT 5
          `).catch(() => []);
          if (rows.length) {
            queues.push({
              key: 'enquiries',
              title: 'Recent Admissions Enquiries',
              href: '/admissions',
              items: rows.map((r) => ({ id: r.id, label: r.student_name, meta: 'Enquiry', status: r.stage })),
            });
          }
        }
        if (has('finance:ledger:read', 'finance:collection:record', 'org:manage')) {
          const rows = await tx.execute<{ id: string; invoice_number: string; status: string; net_amount_paise: number }>(sql`
            SELECT id, invoice_number, status, net_amount_paise
            FROM fee_invoices WHERE organization_id = ${orgId} AND status IN ('issued','partially_paid','overdue')
            ORDER BY created_at DESC LIMIT 5
          `);
          if (rows.length) {
            queues.push({
              key: 'invoices',
              title: 'Pending Fee Invoices',
              href: '/finance',
              items: rows.map((r) => ({ id: r.id, label: r.invoice_number, meta: `₹${Math.round(Number(r.net_amount_paise) / 100)}`, status: r.status })),
            });
          }
        }
        if (has('hr:leave:approve', 'hr:staff:manage', 'org:manage')) {
          const rows = await tx.execute<{ id: string; month_key: string; status: string; days_count: number }>(sql`
            SELECT id, month_key, status, days_count
            FROM staff_leave_requests WHERE organization_id = ${orgId} AND status = 'pending'
            ORDER BY created_at DESC LIMIT 5
          `);
          if (rows.length) {
            queues.push({
              key: 'staffLeaves',
              title: 'Pending Staff Leave Approvals',
              href: '/hr',
              items: rows.map((r) => ({ id: r.id, label: `Leave (${r.month_key})`, meta: `${r.days_count} days`, status: r.status })),
            });
          }
        }
        if (has('operations:manage', 'org:manage')) {
          const reqs = await tx
            .select()
            .from(purchaseRequisitions)
            .where(and(eq(purchaseRequisitions.organizationId, orgId), eq(purchaseRequisitions.status, 'pending')))
            .orderBy(desc(purchaseRequisitions.createdAt))
            .limit(5);
          if (reqs.length) {
            queues.push({
              key: 'requisitions',
              title: 'Pending Purchase Requisitions',
              href: '/extensions',
              items: reqs.map((r) => ({ id: r.id, label: r.requisitionNumber, meta: r.department, status: r.status })),
            });
          }
        }
        if (has('communication:inbox:read', 'communication:send', 'family:children:read')) {
          const ptms = await tx
            .select()
            .from(ptmAppointments)
            .where(and(eq(ptmAppointments.organizationId, orgId), eq(ptmAppointments.status, 'scheduled')))
            .orderBy(asc(ptmAppointments.slotStart))
            .limit(5);
          if (ptms.length) {
            queues.push({
              key: 'ptm',
              title: 'Upcoming PTM Appointments',
              href: '/extensions',
              items: ptms.map((p) => ({ id: p.id, label: p.mode, meta: p.slotStart.toISOString().slice(0, 16).replace('T', ' '), status: p.status })),
            });
          }
        }
        return { roleId: actor.roleId, queues, generatedAt: new Date().toISOString() };
      },
    );
  }

  subscribeTenantEvents(organizationId: string, listener: (evt: Record<string, unknown>) => void) {
    return this.outboxRelay.subscribeOrganization(organizationId, listener);
  }
}
