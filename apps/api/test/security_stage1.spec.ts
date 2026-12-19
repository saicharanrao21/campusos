import { createHmac, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORRELATION_ID_HEADER, ROLE_PERMISSION_MAP } from '@campusos/contracts';
import { AppModule } from '../src/app.module.js';
import { resolveCorrelationId } from '../src/common/correlation.js';
import { runMigrations } from '../src/database/migrate.js';
import { PermissionsGuard } from '../src/security/permissions.guard.js';
import { Reflector } from '@nestjs/core';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe('Stage 1 Security Unit & Static Policy Checks', () => {
  it('fails closed in PermissionsGuard when a non-public route omits authorization metadata', () => {
    const reflector = {
      getAllAndOverride: () => undefined,
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          actor: {
            userId: 'u1',
            roleId: 'ROLE-018',
            permissions: ROLE_PERMISSION_MAP['ROLE-018'],
            scope: { organizationId: 'o1', schoolId: null, campusId: null },
            isPlatformAdmin: false,
            sessionId: 's1',
          },
        }),
      }),
    };

    expect(() => guard.canActivate(ctx as never)).toThrow(/explicit authorization policy/i);
  });

  it('keeps ROLE-019 Auditor strictly read-only without mutating KMS/DR/legal-hold grants', () => {
    const auditorPerms = ROLE_PERMISSION_MAP['ROLE-019'];
    expect(auditorPerms).not.toContain('kms:keys:rotate');
    expect(auditorPerms).not.toContain('ops:dr:run');
    expect(auditorPerms).not.toContain('privacy:legal_hold:manage');
    expect(auditorPerms).toContain('audit:read');
    expect(auditorPerms).toContain('finance:ledger:read');
  });

  it('ensures zero API controller endpoints lack explicit authorization decorators', () => {
    const modulesDir = path.resolve(process.cwd(), 'src/modules');
    const controllers: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.controller.ts')) controllers.push(full);
      }
    };
    walk(modulesDir);

    const missing: string[] = [];
    for (const file of controllers) {
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
      let hasPolicy = false;
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i]!.trim();
        if (/^@(AllowPublic|AuthenticatedSelf|RequirePermissions|RequireAnyPermissions)\(/.test(l)) {
          hasPolicy = true;
        }
        const m = l.match(/^@(Get|Post|Put|Patch|Delete)\(([^)]*)\)/);
        if (m) {
          if (!hasPolicy) {
            missing.push(`${path.basename(file)}:${i + 1} ${m[1]} ${m[2]}`);
          }
          hasPolicy = false;
        }
      }
    }
    expect(missing).toEqual([]);
  });
});

describe.skipIf(!RUN_PG_TESTS)('Stage 1 Security Integration Tests (PostgreSQL + RLS + RBAC)', () => {
  let app: NestFastifyApplication;
  let adminSql: postgres.Sql;

  beforeAll(async () => {
    process.env['JWT_ACCESS_SECRET'] ??= 'sec1-test-access-secret-minimum-32-chars';
    process.env['JWT_REFRESH_SECRET'] ??= 'sec1-test-refresh-secret-minimum-32-chars';
    process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
    process.env['COOKIE_SECRET'] ??= 'sec1-test-cookie-secret-minimum-32-chars';

    await runMigrations('up', ADMIN_URL);
    adminSql = postgres(ADMIN_URL!, { max: 2 });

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
    await app?.close();
    await adminSql?.end();
  });

  it('blocks Student/Driver from privileged SaaS, setup, tenancy, support-access & ticket mutation routes, and enforces DB ROLE-019 parity', async () => {
    const uid = randomUUID().slice(0, 8);
    const dbRole = await adminSql<{ permissions: string[] }[]>`
      SELECT permissions FROM roles WHERE id = 'ROLE-019'
    `;
    expect(dbRole[0]!.permissions.slice().sort()).toEqual(
      ROLE_PERMISSION_MAP['ROLE-019'].slice().sort(),
    );

    // Register org + owner
    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `SecGuard Org ${uid}`,
        organizationSlug: `secguard-${uid}`,
        schoolCode: 'SEC',
        schoolName: 'SecGuard Academy',
        campusCode: 'MAIN',
        campusName: 'Main Campus',
        ownerName: 'Owner',
        ownerEmail: `owner-${uid}@secguard.test`,
        password: 'StrongPassword#2026',
      },
    });
    expect(reg.statusCode).toBe(201);
    const ownerToken = reg.json().accessToken as string;
    const schoolId = reg.json().school.id as string;
    const campusId = reg.json().campus.id as string;

    // Owner creates a ticket
    const ownerTkt = await app.inject({
      method: 'POST',
      url: '/api/v1/support/tickets',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        subject: 'Owner Billing Issue',
        description: 'Private owner support ticket details',
        severity: 'P2',
        workflowArea: 'billing',
      },
    });
    expect(ownerTkt.statusCode).toBe(201);
    const ownerTktId = ownerTkt.json().id as string;

    // Invite & accept a Student (ROLE-018)
    const inv = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/invitations',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        email: `student-${uid}@secguard.test`,
        roleId: 'ROLE-018',
        schoolId,
        campusId,
      },
    });
    expect(inv.statusCode).toBe(201);
    const acc = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/invitations/accept',
      payload: {
        token: inv.json().inviteToken as string,
        displayName: 'Test Student',
        password: 'StudentPassword#2026',
      },
    });
    expect(acc.statusCode).toBe(201);
    const studentLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: `student-${uid}@secguard.test`,
        password: 'StudentPassword#2026',
        platform: 'web',
      },
    });
    const studentToken = studentLogin.json().accessToken as string;

    // Student MUST receive 403 on all locked-down routes
    for (const url of [
      '/api/v1/support-access',
      '/api/v1/saas/subscription',
      '/api/v1/saas/invoices',
      '/api/v1/saas/usage',
      '/api/v1/saas/domains',
      '/api/v1/saas/feature-flags',
      '/api/v1/setup/overview',
      '/api/v1/tenancy/hierarchy',
    ]) {
      const r = await app.inject({
        method: 'GET',
        url,
        headers: { authorization: `Bearer ${studentToken}` },
      });
      expect(r.statusCode, `Expected 403 on ${url}`).toBe(403);
    }

    // Student cannot mutate Owner ticket
    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/support/tickets/${ownerTktId}`,
      headers: { authorization: `Bearer ${studentToken}` },
      payload: { status: 'resolved' },
    });
    expect(patchRes.statusCode).toBe(403);

    // Student GET /support/tickets only shows own tickets (not Owner's)
    const stuTickets = await app.inject({
      method: 'GET',
      url: '/api/v1/support/tickets',
      headers: { authorization: `Bearer ${studentToken}` },
    });
    expect(stuTickets.statusCode).toBe(200);
    expect(stuTickets.json().tickets).toEqual([]);

    // DLR webhook rejects missing/bad HMAC signature
    const badDlr = await app.inject({
      method: 'POST',
      url: '/api/v1/communication/webhooks/dlr',
      headers: {
        'x-dlr-signature': createHmac('sha256', 'wrong-secret').update('{}').digest('hex'),
      },
      payload: { providerMessageId: 'fake', status: 'delivered' },
    });
    expect(badDlr.statusCode).toBe(401);

    // Sandbox payment endpoints reject NODE_ENV=production
    const prevEnv = process.env['NODE_ENV'];
    const prevAllow = process.env['ALLOW_SANDBOX_PAYMENTS'];
    process.env['NODE_ENV'] = 'production';
    delete process.env['ALLOW_SANDBOX_PAYMENTS'];
    try {
      const prodRazorpay = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/webhooks/sandbox-razorpay',
        payload: {
          providerEventId: 'evt_prod_block',
          providerOrderId: 'ord_prod_block',
          providerPaymentId: 'pay_prod_block',
          eventType: 'payment.captured',
          amountPaise: 1000,
        },
      });
      expect(prodRazorpay.statusCode).toBe(403);
    } finally {
      process.env['NODE_ENV'] = prevEnv;
      if (prevAllow !== undefined) process.env['ALLOW_SANDBOX_PAYMENTS'] = prevAllow;
    }
  });
});
