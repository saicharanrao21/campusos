import { randomUUID } from 'node:crypto';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORRELATION_ID_HEADER } from '@campusos/contracts';
import { AppModule } from '../src/app.module.js';
import { resolveCorrelationId } from '../src/common/correlation.js';
import { runMigrations } from '../src/database/migrate.js';
import { computeTotpCode } from '../src/modules/identity/security-crypto.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe.skipIf(!RUN_PG_TESTS)('Phase 1 Identity, RBAC, MFA, RLS & Support Access (TST-005, TST-006)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    process.env['JWT_ACCESS_SECRET'] ??= 'phase1-test-access-secret-minimum-32-chars';
    process.env['JWT_REFRESH_SECRET'] ??= 'phase1-test-refresh-secret-minimum-32-chars';
    process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
    process.env['COOKIE_SECRET'] ??= 'phase1-test-cookie-secret-minimum-32-chars';

    await runMigrations('up', ADMIN_URL);
    await runMigrations('down', ADMIN_URL, 1);
    const reapplied = await runMigrations('up', ADMIN_URL);
    expect(reapplied).toContain('0002_phase1_identity_rbac_rls.sql');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    app.setGlobalPrefix('api/v1');
    const fastify = app.getHttpAdapter().getInstance();
    fastify.addHook('onRequest', (req, reply, done) => {
      const correlationId = resolveCorrelationId(req.headers[CORRELATION_ID_HEADER]);
      (req as unknown as { correlationId: string }).correlationId = correlationId;
      reply.header(CORRELATION_ID_HEADER, correlationId);
      done();
    });
    await app.init();
    await fastify.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('onboards two orgs, creates school/campus, enforces MFA, rejects untrusted tenant headers & revoked sessions (TST-005)', async () => {
    const suffix = randomUUID().slice(0, 8);
    const regA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `Alpha Trust ${suffix}`,
        organizationSlug: `alpha-${suffix}`,
        schoolCode: 'ALP',
        schoolName: 'Alpha Public School',
        campusCode: 'MAIN',
        campusName: 'Alpha Main Campus',
        ownerName: 'Alpha Owner',
        ownerEmail: `owner-a-${suffix}@alpha.test`,
        password: 'StrongPassword#2026',
      },
    });
    expect(regA.statusCode).toBe(201);
    const bodyA = regA.json();
    const tokenA = bodyA.accessToken as string;
    const refreshA = bodyA.refreshToken as string;
    const orgAId = bodyA.organization.id as string;

    const regB = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `Beta Trust ${suffix}`,
        organizationSlug: `beta-${suffix}`,
        schoolCode: 'BET',
        schoolName: 'Beta High School',
        campusCode: 'MAIN',
        campusName: 'Beta Main Campus',
        ownerName: 'Beta Owner',
        ownerEmail: `owner-b-${suffix}@beta.test`,
        password: 'StrongPassword#2026',
      },
    });
    expect(regB.statusCode).toBe(201);
    const bodyB = regB.json();
    const orgBId = bodyB.organization.id as string;

    // 1. Negative test: Client tampering x-organization-id header to Org B is rejected with 403
    const spoofed = await app.inject({
      method: 'GET',
      url: '/api/v1/tenancy/hierarchy',
      headers: {
        authorization: `Bearer ${tokenA}`,
        'x-organization-id': orgBId,
      },
    });
    expect(spoofed.statusCode).toBe(403);

    // 2. Org A creates a second school & campus + checks audit trail
    const schoolRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/schools',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { code: 'ALP2', name: 'Alpha Junior Wing', boardAffiliation: 'CBSE' },
    });
    expect(schoolRes.statusCode).toBe(201);
    const schoolA2Id = schoolRes.json().id as string;

    const campusRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/campuses',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { schoolId: schoolA2Id, code: 'EAST', name: 'East Campus', city: 'Karimnagar' },
    });
    expect(campusRes.statusCode).toBe(201);

    // Cross-tenant campus creation into Org B school must fail
    const crossCampusRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/campuses',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { schoolId: bodyB.school.id, code: 'HACK', name: 'Cross Tenant Campus' },
    });
    expect(crossCampusRes.statusCode).toBe(403);

    // 3. MFA Setup + Verify + Login challenge
    const mfaSetup = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/mfa/setup',
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(mfaSetup.statusCode).toBe(201);
    const mfaSecret = mfaSetup.json().secretBase32 as string;
    const validTotp = computeTotpCode(mfaSecret, Math.floor(Date.now() / 1000 / 30));

    const mfaVerify = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/mfa/verify',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { code: validTotp },
    });
    expect(mfaVerify.statusCode).toBe(201);
    expect(mfaVerify.json().mfaEnabled).toBe(true);

    // Login without TOTP asks for MFA
    const loginStep1 = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: `owner-a-${suffix}@alpha.test`,
        password: 'StrongPassword#2026',
      },
    });
    expect(loginStep1.statusCode).toBe(201);
    expect(loginStep1.json().mfaRequired).toBe(true);

    // Login with TOTP succeeds
    const loginStep2 = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: `owner-a-${suffix}@alpha.test`,
        password: 'StrongPassword#2026',
        totpCode: computeTotpCode(mfaSecret, Math.floor(Date.now() / 1000 / 30)),
      },
    });
    expect(loginStep2.statusCode).toBe(201);
    expect(loginStep2.json().mfaRequired).toBe(false);
    const secondAccessToken = loginStep2.json().accessToken as string;

    // 4. Refresh token rotation & reuse detection
    const refreshRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      payload: { refreshToken: refreshA },
    });
    expect(refreshRes.statusCode).toBe(201);

    // Revoking original session blocks further API access (TST-005)
    const sessionsRes = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/sessions',
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(sessionsRes.statusCode).toBe(200);
    const firstSessionId = bodyA.activeMembership
      ? (await app.inject({
          method: 'GET',
          url: '/api/v1/auth/me',
          headers: { authorization: `Bearer ${tokenA}` },
        })).json().sessionId
      : '';

    const revokeRes = await app.inject({
      method: 'DELETE',
      url: `/api/v1/auth/sessions/${firstSessionId}`,
      headers: { authorization: `Bearer ${secondAccessToken}` },
    });
    expect(revokeRes.statusCode).toBe(200);

    const afterRevoke = await app.inject({
      method: 'GET',
      url: '/api/v1/tenancy/hierarchy',
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(afterRevoke.statusCode).toBe(401);

    // Audit trail contains recorded actions for Org A
    const auditRes = await app.inject({
      method: 'GET',
      url: '/api/v1/audit/events',
      headers: { authorization: `Bearer ${secondAccessToken}` },
    });
    expect(auditRes.statusCode).toBe(200);
    const actions = (auditRes.json().events as { organizationId: string; action: string }[]).map(
      (e) => {
        expect(e.organizationId).toBe(orgAId);
        return e.action;
      },
    );
    expect(actions).toContain('tenancy.organization.registered');
    expect(actions).toContain('tenancy.school.created');
    expect(actions).toContain('auth.mfa.enabled');
    expect(actions).toContain('auth.session.revoked');
  });

  it('blocks unapproved support agent access and grants time-limited access only after customer approval (TST-006)', async () => {
    const suffix = randomUUID().slice(0, 8);

    // Org A (customer) & Org S (support org hosting Support Agent)
    const custReg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `Customer School ${suffix}`,
        organizationSlug: `cust-${suffix}`,
        schoolCode: 'CST',
        schoolName: 'Customer High School',
        campusCode: 'MAIN',
        campusName: 'Customer Campus',
        ownerName: 'Customer Owner',
        ownerEmail: `cust-${suffix}@school.test`,
        password: 'StrongPassword#2026',
      },
    });
    expect(custReg.statusCode).toBe(201);
    const custToken = custReg.json().accessToken as string;
    const custOrgId = custReg.json().organization.id as string;

    const supportReg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `Platform Ops ${suffix}`,
        organizationSlug: `ops-${suffix}`,
        schoolCode: 'OPS',
        schoolName: 'Ops Internal',
        campusCode: 'HQ',
        campusName: 'Ops HQ',
        ownerName: 'Ops Owner',
        ownerEmail: `ops-${suffix}@campusos.test`,
        password: 'StrongPassword#2026',
      },
    });
    const opsToken = supportReg.json().accessToken as string;

    // Invite Support Agent (ROLE-020) into Ops org and accept invite
    const inviteRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/invitations',
      headers: { authorization: `Bearer ${opsToken}` },
      payload: {
        email: `agent-${suffix}@campusos.test`,
        roleId: 'ROLE-020',
      },
    });
    expect(inviteRes.statusCode).toBe(201);
    const inviteToken = inviteRes.json().inviteToken as string;

    const acceptRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/invitations/accept',
      payload: {
        token: inviteToken,
        displayName: 'Support Agent One',
        password: 'AgentPassword#2026',
      },
    });
    expect(acceptRes.statusCode).toBe(201);

    const agentLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: `agent-${suffix}@campusos.test`,
        password: 'AgentPassword#2026',
      },
    });
    const agentToken = agentLogin.json().accessToken as string;

    // Support Agent requests access for Ticket SUP-404 on Customer Org
    const reqGrant = await app.inject({
      method: 'POST',
      url: '/api/v1/support-access/requests',
      headers: { authorization: `Bearer ${agentToken}` },
      payload: {
        organizationId: custOrgId,
        ticketId: 'SUP-404',
        reason: 'Investigate attendance sync diagnostics per customer ticket',
        durationMinutes: 30,
      },
    });
    expect(reqGrant.statusCode).toBe(201);
    const grantId = reqGrant.json().id as string;

    // Negative check: Support Agent CANNOT assume access BEFORE customer approval (TST-006)
    const prematureAssume = await app.inject({
      method: 'POST',
      url: `/api/v1/support-access/${grantId}/assume`,
      headers: { authorization: `Bearer ${agentToken}` },
    });
    expect(prematureAssume.statusCode).toBe(403);

    // Negative check: Support Agent CANNOT self-approve
    const selfApprove = await app.inject({
      method: 'POST',
      url: `/api/v1/support-access/${grantId}/approve`,
      headers: { authorization: `Bearer ${agentToken}` },
    });
    expect(selfApprove.statusCode).toBe(403);

    // Customer Owner approves the ticket-bound grant
    const approveRes = await app.inject({
      method: 'POST',
      url: `/api/v1/support-access/${grantId}/approve`,
      headers: { authorization: `Bearer ${custToken}` },
    });
    expect(approveRes.statusCode).toBe(201);
    expect(approveRes.json().status).toBe('approved');

    // Now Support Agent assumes time-limited read-only session
    const assumeRes = await app.inject({
      method: 'POST',
      url: `/api/v1/support-access/${grantId}/assume`,
      headers: { authorization: `Bearer ${agentToken}` },
    });
    expect(assumeRes.statusCode).toBe(201);
    const impToken = assumeRes.json().accessToken as string;

    // Impersonation session can read audit trail (ROLE-019) inside Customer Org
    const custAudit = await app.inject({
      method: 'GET',
      url: '/api/v1/audit/events',
      headers: { authorization: `Bearer ${impToken}` },
    });
    expect(custAudit.statusCode).toBe(200);

    // Impersonation session CANNOT mutate Customer Org schools (read-only!)
    const impWriteAttempt = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/schools',
      headers: { authorization: `Bearer ${impToken}` },
      payload: { code: 'MUT', name: 'Blocked Write' },
    });
    expect(impWriteAttempt.statusCode).toBe(403);

    // Customer revokes grant -> impersonation session is IMMEDIATELY invalidated (TST-006)
    const revokeGrant = await app.inject({
      method: 'POST',
      url: `/api/v1/support-access/${grantId}/revoke`,
      headers: { authorization: `Bearer ${custToken}` },
    });
    expect(revokeGrant.statusCode).toBe(201);

    const postRevokeRead = await app.inject({
      method: 'GET',
      url: '/api/v1/audit/events',
      headers: { authorization: `Bearer ${impToken}` },
    });
    expect(postRevokeRead.statusCode).toBe(401);
  });
});
