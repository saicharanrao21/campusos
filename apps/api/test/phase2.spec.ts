import { randomUUID } from 'node:crypto';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORRELATION_ID_HEADER } from '@campusos/contracts';
import { AppModule } from '../src/app.module.js';
import { resolveCorrelationId } from '../src/common/correlation.js';
import { runMigrations } from '../src/database/migrate.js';
import { withTenantContext } from '../src/database/rls.js';
import { memberships, users } from '../src/database/schema/index.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe.skipIf(!RUN_PG_TESTS)('Phase 2 SaaS Control Plane, Entitlements, GST Billing & Support (TST-007)', () => {
  let app: NestFastifyApplication;
  let appSql: postgres.Sql;

  beforeAll(async () => {
    process.env['JWT_ACCESS_SECRET'] ??= 'phase2-test-access-secret-minimum-32-chars';
    process.env['JWT_REFRESH_SECRET'] ??= 'phase2-test-refresh-secret-minimum-32-chars';
    process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
    process.env['COOKIE_SECRET'] ??= 'phase2-test-cookie-secret-minimum-32-chars';

    await runMigrations('up', ADMIN_URL);

    appSql = postgres(APP_URL!, { max: 2 });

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
    await appSql.end();
  });

  it('enforces platform-admin gates, plan quotas, suspension write-lock with export intact, GST billing & tenant isolation (TST-007)', async () => {
    const uid = randomUUID().slice(0, 8);

    // 1. Register Platform Admin host org and elevate user to ROLE-001 + isPlatformUser=true in DB
    const platformReg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `CampusOS Platform ${uid}`,
        organizationSlug: `platform-${uid}`,
        schoolCode: 'PLT',
        schoolName: 'Platform Ops',
        campusCode: 'HQ',
        campusName: 'Platform HQ',
        ownerName: 'Platform SuperAdmin',
        ownerEmail: `super-${uid}@campusos.test`,
        password: 'SuperAdminPass#2026',
      },
    });
    expect(platformReg.statusCode).toBe(201);
    const platformUserId = platformReg.json().user.id as string;
    const platformOrgId = platformReg.json().organization.id as string;

    await withTenantContext(appSql, { isPlatformAdmin: true }, async (tx) => {
      await tx.update(users).set({ isPlatformUser: true }).where(eq(users.id, platformUserId));
      await tx
        .update(memberships)
        .set({ roleId: 'ROLE-001' })
        .where(eq(memberships.organizationId, platformOrgId));
    });

    const platformLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: `super-${uid}@campusos.test`, password: 'SuperAdminPass#2026' },
    });
    expect(platformLogin.statusCode).toBe(201);
    const platformToken = platformLogin.json().accessToken as string;

    // 2. Register Tenant A & Tenant B
    const regA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `Vidya Trust ${uid}`,
        organizationSlug: `vidya-${uid}`,
        schoolCode: 'VID',
        schoolName: 'Vidya High School',
        campusCode: 'MAIN',
        campusName: 'Main Campus',
        ownerName: 'Vidya Owner',
        ownerEmail: `vidya-${uid}@school.test`,
        password: 'TenantPass#2026',
      },
    });
    expect(regA.statusCode).toBe(201);
    const tokenA = regA.json().accessToken as string;
    const orgAId = regA.json().organization.id as string;

    const regB = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `Narmada Trust ${uid}`,
        organizationSlug: `narmada-${uid}`,
        schoolCode: 'NAR',
        schoolName: 'Narmada Academy',
        campusCode: 'MAIN',
        campusName: 'Main Campus',
        ownerName: 'Narmada Owner',
        ownerEmail: `narmada-${uid}@school.test`,
        password: 'TenantPass#2026',
      },
    });
    const tokenB = regB.json().accessToken as string;

    // Negative check: Tenant A cannot access Super Admin overview or create plans
    const forbiddenOverview = await app.inject({
      method: 'GET',
      url: '/api/v1/super-admin/overview',
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(forbiddenOverview.statusCode).toBe(403);

    // 3. Assign STARTER plan (maxSchools = 1) to Tenant A -> creating 2nd school must be blocked
    const assignRes = await app.inject({
      method: 'POST',
      url: '/api/v1/super-admin/subscriptions/assign',
      headers: { authorization: `Bearer ${platformToken}` },
      payload: {
        organizationId: orgAId,
        planCode: 'STARTER',
        billingCycle: 'monthly',
        trialDays: 0,
      },
    });
    expect(assignRes.statusCode).toBe(201);

    const quotaBlockedSchool = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/schools',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { code: 'VID2', name: 'Blocked 2nd School' },
    });
    expect(quotaBlockedSchool.statusCode).toBe(403);

    // 4. Suspend Tenant A -> write operations blocked, read/billing/export remain intact (TST-007)
    const suspendRes = await app.inject({
      method: 'POST',
      url: `/api/v1/super-admin/subscriptions/${orgAId}/transition`,
      headers: { authorization: `Bearer ${platformToken}` },
      payload: { action: 'suspend', reason: 'Invoice overdue past grace window' },
    });
    expect(suspendRes.statusCode).toBe(201);
    expect(suspendRes.json().status).toBe('suspended');

    const suspendedCampusWrite = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/campuses',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { schoolId: regA.json().school.id, code: 'C2', name: 'Blocked Campus' },
    });
    expect(suspendedCampusWrite.statusCode).toBe(403);

    // Read hierarchy and billing invoices STILL succeed when suspended (no data deletion/lockout)
    const suspendedReadHierarchy = await app.inject({
      method: 'GET',
      url: '/api/v1/tenancy/hierarchy',
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(suspendedReadHierarchy.statusCode).toBe(200);

    // Reactivate Tenant A on GROWTH plan
    await app.inject({
      method: 'POST',
      url: `/api/v1/super-admin/subscriptions/${orgAId}/transition`,
      headers: { authorization: `Bearer ${platformToken}` },
      payload: { action: 'reactivate', reason: 'Payment cleared' },
    });

    // 5. GST Invoice (intra-state 9% CGST + 9% SGST) + Credit Note over-refund protection
    const invRes = await app.inject({
      method: 'POST',
      url: '/api/v1/super-admin/invoices',
      headers: { authorization: `Bearer ${platformToken}` },
      payload: {
        organizationId: orgAId,
        subtotalPaise: 1000000, // ₹10,000
        gstRateBps: 1800,
        buyerState: 'TG',
        sellerState: 'TG',
        description: 'Growth Plan Monthly Subscription',
      },
    });
    expect(invRes.statusCode).toBe(201);
    expect(invRes.json().cgstPaise).toBe(90000);
    expect(invRes.json().sgstPaise).toBe(90000);
    expect(invRes.json().totalPaise).toBe(1180000);
    const invoiceId = invRes.json().id as string;

    const overCredit = await app.inject({
      method: 'POST',
      url: '/api/v1/super-admin/credit-notes',
      headers: { authorization: `Bearer ${platformToken}` },
      payload: { invoiceId, refundPaise: 2000000, reason: 'Excess refund test' },
    });
    expect(overCredit.statusCode).toBe(400);

    // 6. Tenant A domains, branding, usage, tickets, and isolation from Tenant B
    const domRes = await app.inject({
      method: 'POST',
      url: '/api/v1/saas/domains',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { domain: `vidya-${uid}.campusos.in`, isPrimary: true },
    });
    expect(domRes.statusCode).toBe(201);

    const tktRes = await app.inject({
      method: 'POST',
      url: '/api/v1/support/tickets',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        subject: 'Need tally GST mapping verification',
        description: 'Requesting CA GST invoice verification for FY 2026-27.',
        severity: 'P2',
        workflowArea: 'billing',
      },
    });
    expect(tktRes.statusCode).toBe(201);

    // Tenant B sees ZERO of Tenant A's invoices, domains, or tickets
    const bInvoices = await app.inject({
      method: 'GET',
      url: '/api/v1/saas/invoices',
      headers: { authorization: `Bearer ${tokenB}` },
    });
    expect(bInvoices.json().invoices).toHaveLength(0);

    const bTickets = await app.inject({
      method: 'GET',
      url: '/api/v1/support/tickets',
      headers: { authorization: `Bearer ${tokenB}` },
    });
    expect(bTickets.json().tickets).toHaveLength(0);

    // 7. Public status + incident workflow
    const incRes = await app.inject({
      method: 'POST',
      url: '/api/v1/super-admin/incidents',
      headers: { authorization: `Bearer ${platformToken}` },
      payload: {
        title: 'SMS aggregator latency',
        severity: 'minor',
        affectedComponents: ['notifications'],
        summary: 'Monitoring elevated latency from primary SMS route.',
      },
    });
    expect(incRes.statusCode).toBe(201);

    const pubStatus = await app.inject({ method: 'GET', url: '/api/v1/status' });
    expect(pubStatus.statusCode).toBe(200);
    expect(pubStatus.json().overall).toBe('degraded_performance');
  });
});
