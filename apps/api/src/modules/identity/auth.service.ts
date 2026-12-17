import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ROLE_PERMISSION_MAP,
  type LoginInput,
  type Permission,
  type RegisterOrgInput,
  type RoleId,
} from '@campusos/contracts';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { decryptField, encryptField, parseKeyFromBase64 } from '../../common/crypto.service.js';
import { DatabaseService } from '../../database/db.module.js';
import { setTenantContextInTx } from '../../database/rls.js';
import {
  campuses,
  devices,
  identities,
  memberships,
  organizations,
  roles,
  schools,
  sessions,
  supportAccessGrants,
  users,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';
import { SaasService } from '../saas/saas.service.js';
import {
  buildOtpAuthUri,
  generateOpaqueToken,
  generateTotpSecret,
  hashOpaqueToken,
  hashPassword,
  signAccessToken,
  verifyAccessToken,
  verifyPassword,
  verifyTotpCode,
} from './security-crypto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
    private readonly saasService: SaasService,
  ) {}

  private getSecrets() {
    const accessSecret = process.env['JWT_ACCESS_SECRET'];
    const encKeyB64 = process.env['FIELD_ENCRYPTION_KEY_B64'];
    if (!accessSecret || !encKeyB64) {
      throw new Error('JWT_ACCESS_SECRET and FIELD_ENCRYPTION_KEY_B64 are required');
    }
    return {
      accessSecret,
      accessTtl: Number(process.env['JWT_ACCESS_TTL_SECONDS'] ?? 900),
      refreshTtl: Number(process.env['JWT_REFRESH_TTL_SECONDS'] ?? 2592000),
      encryptionKey: parseKeyFromBase64(encKeyB64),
      mfaIssuer: process.env['MFA_ISSUER'] ?? 'CampusOS',
    };
  }

  async registerOrganization(input: RegisterOrgInput, correlationId: string) {
    const secrets = this.getSecrets();
    const emailNorm = input.ownerEmail.trim().toLowerCase();

    return this.dbService.withTenant(
      { isPlatformAdmin: true },
      async (tx) => {
        const existingOrg = await tx
          .select({ id: organizations.id })
          .from(organizations)
          .where(eq(organizations.slug, input.organizationSlug))
          .limit(1);
        if (existingOrg.length > 0) {
          throw new ConflictException('Organization slug already exists');
        }

        const existingUser = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, emailNorm))
          .limit(1);
        if (existingUser.length > 0) {
          throw new ConflictException('Owner email is already registered');
        }

        const [org] = await tx
          .insert(organizations)
          .values({
            slug: input.organizationSlug,
            name: input.organizationName,
            legalType: input.legalType,
          })
          .returning();

        const [school] = await tx
          .insert(schools)
          .values({
            organizationId: org!.id,
            code: input.schoolCode.toUpperCase(),
            name: input.schoolName,
            boardAffiliation: input.boardAffiliation,
          })
          .returning();

        const [campus] = await tx
          .insert(campuses)
          .values({
            organizationId: org!.id,
            schoolId: school!.id,
            code: input.campusCode.toUpperCase(),
            name: input.campusName,
            city: input.city ?? null,
            state: input.state ?? null,
          })
          .returning();

        const [user] = await tx
          .insert(users)
          .values({
            email: emailNorm,
            displayName: input.ownerName,
            preferredLocale: 'en',
          })
          .returning();

        await tx.insert(identities).values({
          userId: user!.id,
          provider: 'password',
          identifier: emailNorm,
          passwordHash: hashPassword(input.password),
        });

        const [membership] = await tx
          .insert(memberships)
          .values({
            userId: user!.id,
            organizationId: org!.id,
            schoolId: null,
            campusId: null,
            roleId: 'ROLE-002',
          })
          .returning();

        await this.saasService.provisionDefaultTrialInTx(tx, org!.id, user!.id);

        const [device] = await tx
          .insert(devices)
          .values({
            userId: user!.id,
            deviceFingerprint: `onboarding-${randomUUID()}`,
            platform: 'web',
            deviceName: 'Onboarding Browser',
          })
          .returning();

        const refreshRaw = generateOpaqueToken();
        const [session] = await tx
          .insert(sessions)
          .values({
            userId: user!.id,
            organizationId: org!.id,
            schoolId: null,
            campusId: null,
            membershipId: membership!.id,
            deviceId: device!.id,
            refreshTokenHash: hashOpaqueToken(refreshRaw),
            mfaVerified: false,
            expiresAt: new Date(Date.now() + secrets.refreshTtl * 1000),
          })
          .returning();

        const scope = {
          organizationId: org!.id,
          schoolId: school!.id,
          campusId: campus!.id,
        };

        await this.auditOutbox.recordAudit(tx, {
          scope,
          actorType: 'user',
          actorId: user!.id,
          roleId: 'ROLE-002',
          action: 'tenancy.organization.registered',
          entityType: 'organization',
          entityId: org!.id,
          correlationId,
          diff: { slug: org!.slug, schoolCode: school!.code, campusCode: campus!.code },
        });

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'tenancy.organization.provisioned.v1',
          scope,
          actor: { actor_type: 'user', actor_id: user!.id, role_id: 'ROLE-002' },
          correlationId,
          payload: { organizationId: org!.id, schoolId: school!.id, campusId: campus!.id },
        });

        const accessToken = signAccessToken(
          {
            sub: user!.id,
            sid: session!.id,
            org: org!.id,
            sch: null,
            cam: null,
            role: 'ROLE-002',
            adm: false,
            mfa: false,
          },
          secrets.accessSecret,
          secrets.accessTtl,
        );

        return {
          accessToken,
          refreshToken: refreshRaw,
          expiresInSeconds: secrets.accessTtl,
          user: {
            id: user!.id,
            email: user!.email,
            displayName: user!.displayName,
            mfaEnabled: false,
          },
          organization: org!,
          school: school!,
          campus: campus!,
          activeMembership: membership!,
        };
      },
    );
  }

  async login(input: LoginInput, deviceFingerprint: string, correlationId: string) {
    const secrets = this.getSecrets();
    const emailNorm = input.email.trim().toLowerCase();

    return this.dbService.withTenant(
      { authLookup: true },
      async (tx) => {
        const [user] = await tx
          .select()
          .from(users)
          .where(eq(users.email, emailNorm))
          .limit(1);

        if (!user || user.status !== 'active') {
          throw new UnauthorizedException('Invalid email or password');
        }

        const [identity] = await tx
          .select()
          .from(identities)
          .where(and(eq(identities.userId, user.id), eq(identities.provider, 'password')))
          .limit(1);

        if (!identity) {
          throw new UnauthorizedException('Invalid email or password');
        }

        if (identity.lockedUntil && identity.lockedUntil.getTime() > Date.now()) {
          throw new UnauthorizedException('Account temporarily locked due to failed attempts');
        }

        const passwordOk = verifyPassword(input.password, identity.passwordHash);
        if (!passwordOk) {
          const nextAttempts = identity.failedAttempts + 1;
          const lockedUntil =
            nextAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
          await tx
            .update(identities)
            .set({ failedAttempts: nextAttempts, lockedUntil, updatedAt: new Date() })
            .where(eq(identities.id, identity.id));
          throw new UnauthorizedException('Invalid email or password');
        }

        if (identity.mfaEnabled) {
          if (!input.totpCode) {
            return {
              mfaRequired: true as const,
              message: 'MFA verification code required',
            };
          }
          if (!identity.mfaSecretEnc) {
            throw new UnauthorizedException('MFA secret unavailable');
          }
          const secret = decryptField(identity.mfaSecretEnc, secrets.encryptionKey);
          if (!verifyTotpCode(secret, input.totpCode)) {
            throw new UnauthorizedException('Invalid MFA code');
          }
        }

        await tx
          .update(identities)
          .set({ failedAttempts: 0, lockedUntil: null, updatedAt: new Date() })
          .where(eq(identities.id, identity.id));

        const userMemberships = await tx
          .select()
          .from(memberships)
          .where(and(eq(memberships.userId, user.id), eq(memberships.status, 'active')));

        const primaryMembership = userMemberships[0];
        if (!primaryMembership) {
          throw new ForbiddenException('User has no active organization membership');
        }

        const existingDevice = await tx
          .select()
          .from(devices)
          .where(
            and(
              eq(devices.userId, user.id),
              eq(devices.deviceFingerprint, deviceFingerprint),
            ),
          )
          .limit(1);

        const device =
          existingDevice[0] ??
          (
            await tx
              .insert(devices)
              .values({
                userId: user.id,
                deviceFingerprint,
                platform: input.platform,
                deviceName: input.deviceName ?? `${input.platform.toUpperCase()} Client`,
              })
              .returning()
          )[0]!;

        if (device.revokedAt) {
          await tx
            .update(devices)
            .set({ revokedAt: null, lastSeenAt: new Date() })
            .where(eq(devices.id, device.id));
        } else {
          await tx
            .update(devices)
            .set({ lastSeenAt: new Date() })
            .where(eq(devices.id, device.id));
        }

        const refreshRaw = generateOpaqueToken();
        const [session] = await tx
          .insert(sessions)
          .values({
            userId: user.id,
            organizationId: primaryMembership.organizationId,
            schoolId: primaryMembership.schoolId,
            campusId: primaryMembership.campusId,
            membershipId: primaryMembership.id,
            deviceId: device.id,
            refreshTokenHash: hashOpaqueToken(refreshRaw),
            mfaVerified: identity.mfaEnabled,
            expiresAt: new Date(Date.now() + secrets.refreshTtl * 1000),
          })
          .returning();

        const roleId = primaryMembership.roleId as RoleId;
        const isPlatformAdmin = user.isPlatformUser && roleId === 'ROLE-001';

        await setTenantContextInTx(tx, {
          organizationId: primaryMembership.organizationId,
          schoolId: primaryMembership.schoolId,
          campusId: primaryMembership.campusId,
          userId: user.id,
          isPlatformAdmin,
          authLookup: true,
        });

        const accessToken = signAccessToken(
          {
            sub: user.id,
            sid: session!.id,
            org: primaryMembership.organizationId,
            sch: primaryMembership.schoolId,
            cam: primaryMembership.campusId,
            role: roleId,
            adm: isPlatformAdmin,
            mfa: identity.mfaEnabled,
          },
          secrets.accessSecret,
          secrets.accessTtl,
        );

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: primaryMembership.organizationId,
            schoolId: primaryMembership.schoolId,
            campusId: primaryMembership.campusId,
          },
          actorType: 'user',
          actorId: user.id,
          roleId,
          action: 'auth.login.succeeded',
          entityType: 'session',
          entityId: session!.id,
          correlationId,
          diff: { platform: input.platform, mfaVerified: identity.mfaEnabled },
        });

        return {
          mfaRequired: false as const,
          accessToken,
          refreshToken: refreshRaw,
          expiresInSeconds: secrets.accessTtl,
          user: {
            id: user.id,
            email: user.email,
            displayName: user.displayName,
            mfaEnabled: identity.mfaEnabled,
          },
          activeMembership: primaryMembership,
          memberships: userMemberships,
        };
      },
    );
  }

  async setupMfa(actor: AuthenticatedActor, correlationId: string) {
    const secrets = this.getSecrets();
    const secretBase32 = generateTotpSecret();
    const encrypted = encryptField(secretBase32, secrets.encryptionKey);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [user] = await tx
          .select()
          .from(users)
          .where(eq(users.id, actor.userId))
          .limit(1);
        if (!user) throw new UnauthorizedException('User not found');

        await tx
          .update(identities)
          .set({ mfaPendingSecretEnc: encrypted, updatedAt: new Date() })
          .where(and(eq(identities.userId, actor.userId), eq(identities.provider, 'password')));

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'auth.mfa.setup_initiated',
          entityType: 'identity',
          entityId: actor.userId,
          correlationId,
        });

        return {
          secretBase32,
          otpAuthUri: buildOtpAuthUri({
            issuer: secrets.mfaIssuer,
            accountEmail: user.email,
            secretBase32,
          }),
        };
      },
    );
  }

  async verifyAndEnableMfa(actor: AuthenticatedActor, code: string, correlationId: string) {
    const secrets = this.getSecrets();

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [identity] = await tx
          .select()
          .from(identities)
          .where(and(eq(identities.userId, actor.userId), eq(identities.provider, 'password')))
          .limit(1);

        if (!identity?.mfaPendingSecretEnc) {
          throw new BadRequestException('No pending MFA setup found');
        }

        const secret = decryptField(identity.mfaPendingSecretEnc, secrets.encryptionKey);
        if (!verifyTotpCode(secret, code)) {
          throw new BadRequestException('Invalid 6-digit verification code');
        }

        await tx
          .update(identities)
          .set({
            mfaEnabled: true,
            mfaSecretEnc: identity.mfaPendingSecretEnc,
            mfaPendingSecretEnc: null,
            mfaVerifiedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(identities.id, identity.id));

        await tx
          .update(sessions)
          .set({ mfaVerified: true })
          .where(eq(sessions.id, actor.sessionId));

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'auth.mfa.enabled',
          entityType: 'identity',
          entityId: identity.id,
          correlationId,
        });

        return { mfaEnabled: true };
      },
    );
  }

  async refreshSession(rawRefreshToken: string, correlationId: string) {
    const secrets = this.getSecrets();
    const tokenHash = hashOpaqueToken(rawRefreshToken);

    return this.dbService.withTenant(
      { authLookup: true },
      async (tx) => {
        const [session] = await tx
          .select()
          .from(sessions)
          .where(eq(sessions.refreshTokenHash, tokenHash))
          .limit(1);

        if (!session) {
          throw new UnauthorizedException('Invalid refresh token');
        }

        if (session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
          // Revoke all sessions on suspected token replay
          await tx
            .update(sessions)
            .set({ revokedAt: new Date(), revokeReason: 'refresh_token_replay_or_expired' })
            .where(and(eq(sessions.userId, session.userId), isNull(sessions.revokedAt)));
          throw new UnauthorizedException('Session revoked or expired');
        }

        const [user] = await tx
          .select()
          .from(users)
          .where(eq(users.id, session.userId))
          .limit(1);
        if (!user || user.status !== 'active') {
          throw new UnauthorizedException('User inactive');
        }

        const [membership] = session.membershipId
          ? await tx
              .select()
              .from(memberships)
              .where(eq(memberships.id, session.membershipId))
              .limit(1)
          : [];

        const roleId = (membership?.roleId ?? 'ROLE-002') as RoleId;
        await setTenantContextInTx(tx, {
          organizationId: session.organizationId,
          schoolId: session.schoolId,
          campusId: session.campusId,
          userId: user.id,
          authLookup: true,
        });
        const nextRefresh = generateOpaqueToken();
        await tx
          .update(sessions)
          .set({ refreshTokenHash: hashOpaqueToken(nextRefresh) })
          .where(eq(sessions.id, session.id));

        const accessToken = signAccessToken(
          {
            sub: user.id,
            sid: session.id,
            org: session.organizationId,
            sch: session.schoolId,
            cam: session.campusId,
            role: roleId,
            adm: user.isPlatformUser && roleId === 'ROLE-001',
            mfa: session.mfaVerified,
            imp: session.impersonationGrantId,
          },
          secrets.accessSecret,
          secrets.accessTtl,
        );

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: session.organizationId,
            schoolId: session.schoolId,
            campusId: session.campusId,
          },
          actorType: 'user',
          actorId: user.id,
          roleId,
          action: 'auth.session.refreshed',
          entityType: 'session',
          entityId: session.id,
          correlationId,
        });

        return {
          accessToken,
          refreshToken: nextRefresh,
          expiresInSeconds: secrets.accessTtl,
        };
      },
    );
  }

  async switchScope(actor: AuthenticatedActor, membershipId: string, correlationId: string) {
    const secrets = this.getSecrets();

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [target] = await tx
          .select()
          .from(memberships)
          .where(
            and(
              eq(memberships.id, membershipId),
              eq(memberships.userId, actor.userId),
              eq(memberships.status, 'active'),
            ),
          )
          .limit(1);

        if (!target) {
          throw new ForbiddenException('Target membership does not belong to authenticated user');
        }

        const [user] = await tx
          .select()
          .from(users)
          .where(eq(users.id, actor.userId))
          .limit(1);
        if (!user) throw new UnauthorizedException('User not found');

        await tx
          .update(sessions)
          .set({
            organizationId: target.organizationId,
            schoolId: target.schoolId,
            campusId: target.campusId,
            membershipId: target.id,
          })
          .where(eq(sessions.id, actor.sessionId));

        const roleId = target.roleId as RoleId;
        const accessToken = signAccessToken(
          {
            sub: actor.userId,
            sid: actor.sessionId,
            org: target.organizationId,
            sch: target.schoolId,
            cam: target.campusId,
            role: roleId,
            adm: user.isPlatformUser && roleId === 'ROLE-001',
            mfa: true,
          },
          secrets.accessSecret,
          secrets.accessTtl,
        );

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: target.organizationId,
            schoolId: target.schoolId,
            campusId: target.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId,
          action: 'auth.scope.switched',
          entityType: 'membership',
          entityId: target.id,
          correlationId,
        });

        return { accessToken, activeMembership: target };
      },
    );
  }

  async listSessions(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const userSessions = await tx
          .select({
            id: sessions.id,
            organizationId: sessions.organizationId,
            schoolId: sessions.schoolId,
            campusId: sessions.campusId,
            deviceId: sessions.deviceId,
            mfaVerified: sessions.mfaVerified,
            expiresAt: sessions.expiresAt,
            revokedAt: sessions.revokedAt,
            revokeReason: sessions.revokeReason,
            createdAt: sessions.createdAt,
          })
          .from(sessions)
          .where(eq(sessions.userId, actor.userId))
          .orderBy(desc(sessions.createdAt));

        const userDevices = await tx
          .select()
          .from(devices)
          .where(eq(devices.userId, actor.userId));

        return { sessions: userSessions, devices: userDevices };
      },
    );
  }

  async revokeSession(actor: AuthenticatedActor, targetSessionId: string, correlationId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const updated = await tx
          .update(sessions)
          .set({ revokedAt: new Date(), revokeReason: 'user_revoked' })
          .where(and(eq(sessions.id, targetSessionId), eq(sessions.userId, actor.userId)))
          .returning({ id: sessions.id });

        if (updated.length === 0) {
          throw new ForbiddenException('Session not found or not owned by user');
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'auth.session.revoked',
          entityType: 'session',
          entityId: targetSessionId,
          correlationId,
        });

        return { revoked: true, sessionId: targetSessionId };
      },
    );
  }

  async resolveActorFromBearerToken(input: {
    token: string;
    claimedOrgId?: string;
    claimedSchoolId?: string;
    claimedCampusId?: string;
  }): Promise<AuthenticatedActor> {
    const secrets = this.getSecrets();
    const claims = verifyAccessToken(input.token, secrets.accessSecret);
    if (!claims) {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    return this.dbService.withTenant(
      { authLookup: true, userId: claims.sub },
      async (tx) => {
        const [session] = await tx
          .select()
          .from(sessions)
          .where(eq(sessions.id, claims.sid))
          .limit(1);

        if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
          throw new UnauthorizedException('Session has been revoked or expired');
        }

        if (session.deviceId) {
          const [device] = await tx
            .select()
            .from(devices)
            .where(eq(devices.id, session.deviceId))
            .limit(1);
          if (device?.revokedAt) {
            throw new UnauthorizedException('Device access has been revoked');
          }
        }

        // If this session is an impersonation session, ensure grant is still approved and unexpired
        if (session.impersonationGrantId) {
          const [grant] = await tx
            .select()
            .from(supportAccessGrants)
            .where(eq(supportAccessGrants.id, session.impersonationGrantId))
            .limit(1);
          if (
            !grant ||
            grant.status !== 'approved' ||
            grant.revokedAt ||
            !grant.expiresAt ||
            grant.expiresAt.getTime() <= Date.now()
          ) {
            throw new UnauthorizedException('Support impersonation grant expired or revoked');
          }
        }

        // Reject untrusted client tenant header tampering (TST-005)
        if (input.claimedOrgId && input.claimedOrgId !== session.organizationId) {
          throw new ForbiddenException('Client tenant header does not match verified session organization');
        }
        if (
          input.claimedSchoolId &&
          session.schoolId &&
          input.claimedSchoolId !== session.schoolId
        ) {
          throw new ForbiddenException('Client school header does not match verified session scope');
        }
        if (
          input.claimedCampusId &&
          session.campusId &&
          input.claimedCampusId !== session.campusId
        ) {
          throw new ForbiddenException('Client campus header does not match verified session scope');
        }

        const [roleRow] = await tx
          .select()
          .from(roles)
          .where(eq(roles.id, claims.role))
          .limit(1);

        const permissions = (roleRow?.permissions ??
          ROLE_PERMISSION_MAP[claims.role] ??
          []) as readonly Permission[];

        return {
          userId: claims.sub,
          roleId: claims.role,
          permissions,
          scope: {
            organizationId: session.organizationId,
            schoolId: session.schoolId,
            campusId: session.campusId,
          },
          isPlatformAdmin: claims.adm,
          sessionId: session.id,
        };
      },
    );
  }
}
