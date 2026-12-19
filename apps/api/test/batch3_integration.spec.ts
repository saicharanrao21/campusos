import { randomUUID } from 'node:crypto';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORRELATION_ID_HEADER } from '@campusos/contracts';
import { AppModule } from '../src/app.module.js';
import { resolveCorrelationId } from '../src/common/correlation.js';
import { runMigrations } from '../src/database/migrate.js';
import { EmailAdapterRegistry } from '../src/infrastructure/email.adapter.js';
import { IntegrationRegistryService } from '../src/infrastructure/external-adapters.js';
import { PaymentGatewayRegistry } from '../src/infrastructure/payment-gateway.adapter.js';
import { S3CompatibleStorageAdapter } from '../src/infrastructure/storage.adapter.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe('Batch 3 Adapter HTTP & Sandbox Contract Tests', () => {
  it('returns honest sandbox_only / config_required modes when credentials are absent and executes mocked HTTP when configured', async () => {
    const pay = new PaymentGatewayRegistry();
    const sbxOrder = await pay.getAdapter('razorpay').createOrder({
      domain: 'school_fee_collection',
      amountPaise: 500000,
      currency: 'INR',
      receiptRef: 'rcpt-001',
      idempotencyKey: 'idem-001',
    });
    expect(sbxOrder.mode).toBe('sandbox_only');
    expect(sbxOrder.status).toBe('sandbox_created');

    const reg = new IntegrationRegistryService(pay, new EmailAdapterRegistry(), new S3CompatibleStorageAdapter());
    const unconfSms = await reg.dispatchSmsDlt({ toE164: '+919848000001', dltTemplateId: 'TMPL-1', message: 'Alert' });
    expect(unconfSms.mode).toBe('config_required');

    process.env['MSG91_AUTH_KEY'] = 'mock-msg91-key';
    process.env['MSG91_SENDER_ID'] = 'CMPOS';
    process.env['META_WA_TOKEN'] = 'mock-wa-token';
    process.env['META_WA_PHONE_NUMBER_ID'] = '123456';
    try {
      const mockFetch = async () => new Response(JSON.stringify({ ok: true }), { status: 200 });
      const liveSms = await reg.dispatchSmsDlt(
        { toE164: '+919848000001', dltTemplateId: 'TMPL-1', message: 'Absent alert' },
        mockFetch as unknown as typeof fetch,
      );
      expect(liveSms.mode).toBe('live_dispatched');
      expect(liveSms.accepted).toBe(true);

      const liveWa = await reg.dispatchWhatsAppTemplate(
        { toE164: '+919848000001', templateName: 'fee_receipt', localeCode: 'en' },
        mockFetch as unknown as typeof fetch,
      );
      expect(liveWa.mode).toBe('live_dispatched');
      expect(liveWa.accepted).toBe(true);
    } finally {
      delete process.env['MSG91_AUTH_KEY'];
      delete process.env['MSG91_SENDER_ID'];
      delete process.env['META_WA_TOKEN'];
      delete process.env['META_WA_PHONE_NUMBER_ID'];
    }
  });
});

describe.skipIf(!RUN_PG_TESTS)('Batch 3 Role Assignment, S3 Signed URL, Adapter Test & Outbox Relay Integration', () => {
  let app: NestFastifyApplication;
  let adminSql: postgres.Sql;

  beforeAll(async () => {
    process.env['JWT_ACCESS_SECRET'] ??= 'b3-test-access-secret-minimum-32-chars';
    process.env['JWT_REFRESH_SECRET'] ??= 'b3-test-refresh-secret-minimum-32-chars';
    process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
    process.env['COOKIE_SECRET'] ??= 'b3-test-cookie-secret-minimum-32-chars';

    await runMigrations('up', ADMIN_URL);
    adminSql = postgres(ADMIN_URL!, { max: 2 });

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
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

  it('enforces custom role creation + membership assignment escalation guard, S3 signed URL tenant isolation, adapter test probe, and outbox relay', async () => {
    const uid = randomUUID().slice(0, 8);
    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `Batch3 Trust ${uid}`,
        organizationSlug: `batch3-${uid}`,
        schoolCode: 'B3S',
        schoolName: 'Batch3 School',
        campusCode: 'MAIN',
        campusName: 'Main Campus',
        ownerName: 'Owner B3',
        ownerEmail: `owner-${uid}@batch3.test`,
        password: 'StrongPassword#2026',
      },
    });
    expect(reg.statusCode).toBe(201);
    const ownerToken = reg.json().accessToken as string;
    const orgId = reg.json().organization.id as string;
    const schoolId = reg.json().school.id as string;
    const campusId = reg.json().campus.id as string;
    const auth = { authorization: `Bearer ${ownerToken}` };

    // Privilege-ceiling guard rejects platform:* escalation with 403
    const badCustomRole = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/roles',
      headers: auth,
      payload: {
        name: 'Lab Safety Escalation Attempt',
        scopeLevel: 'campus',
        permissions: ['students:read', 'operations:facilities:book', 'platform:tenants:manage'],
      },
    });
    expect(badCustomRole.statusCode).toBe(403);

    // Create custom role from scratch within caller's permission ceiling
    const customRole = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/roles',
      headers: auth,
      payload: {
        name: 'Lab Safety Officer',
        scopeLevel: 'campus',
        permissions: ['students:read', 'operations:facilities:book'],
      },
    });
    expect(customRole.statusCode).toBe(201);
    expect(customRole.json().permissions).not.toContain('platform:tenants:manage');
    const customRoleId = customRole.json().id as string;

    // Invite staff member & assign custom role via /extensions/memberships/:id/role
    const inv = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/invitations',
      headers: auth,
      payload: { email: `lab-${uid}@batch3.test`, roleId: 'ROLE-023', schoolId, campusId },
    });
    expect(inv.statusCode).toBe(201);
    const acc = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/invitations/accept',
      payload: { token: inv.json().inviteToken as string, displayName: 'Lab Staff', password: 'LabPassword#2026' },
    });
    expect(acc.statusCode).toBe(201);
    const memId = acc.json().membershipId as string;

    // Escalation to ROLE-001 MUST fail 403
    const esc = await app.inject({
      method: 'PATCH',
      url: `/api/v1/extensions/memberships/${memId}/role`,
      headers: auth,
      payload: { roleId: 'ROLE-001' },
    });
    expect(esc.statusCode).toBe(403);

    // Assigning custom role MUST succeed 200
    const asg = await app.inject({
      method: 'PATCH',
      url: `/api/v1/extensions/memberships/${memId}/role`,
      headers: auth,
      payload: { roleId: customRoleId },
    });
    expect(asg.statusCode).toBe(200);
    expect(asg.json().roleId).toBe(customRoleId);

    // S3 signed URL strictly prefixes org ID
    const s3Url = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/storage/signed-url',
      headers: auth,
      payload: { objectKey: '../../secret/file.pdf', method: 'GET' },
    });
    expect(s3Url.statusCode).toBe(201);
    expect(s3Url.json().objectKey).toBe(`org/${orgId}/secret/file.pdf`);

    // Adapter test probe reports honest config_required
    const testAdapter = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/adapters/pay-razorpay/test',
      headers: auth,
    });
    expect(testAdapter.statusCode).toBe(201);
    expect(testAdapter.json().connectionVerified).toBe(false);

    // Outbox relay processes events cleanly
    const relay = await app.inject({ method: 'POST', url: '/api/v1/extensions/outbox/relay-once', headers: auth });
    expect(relay.statusCode).toBe(201);
    expect(typeof relay.json().published).toBe('number');
  });
});
