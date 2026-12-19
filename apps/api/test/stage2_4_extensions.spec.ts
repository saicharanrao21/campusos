import { randomUUID } from 'node:crypto';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORRELATION_ID_HEADER } from '@campusos/contracts';
import { AppModule } from '../src/app.module.js';
import { resolveCorrelationId } from '../src/common/correlation.js';
import { runMigrations } from '../src/database/migrate.js';
import { S3CompatibleStorageAdapter } from '../src/infrastructure/storage.adapter.js';
import { PaymentGatewayRegistry } from '../src/infrastructure/payment-gateway.adapter.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe('Stage 2 Adapters Unit Checks', () => {
  it('registers all 5 payment gateways and signs tenant-prefixed S3 URLs when configured', () => {
    const reg = new PaymentGatewayRegistry();
    const list = reg.listReadiness();
    expect(list.map((g) => g.code)).toEqual(['razorpay', 'cashfree', 'payu', 'phonepe', 'billdesk']);
    expect(list.every((g) => g.splitSettlementGated)).toBe(true);

    const s3 = new S3CompatibleStorageAdapter();
    const unconf = s3.createSignedUrl({ organizationId: 'org-1', objectKey: 'docs/a.pdf', method: 'GET' });
    expect(unconf.mode).toBe('not_configured');
    expect(unconf.objectKey).toBe('org/org-1/docs/a.pdf');

    process.env['STORAGE_S3_ENDPOINT'] = 'http://localhost:9000';
    process.env['STORAGE_S3_ACCESS_KEY'] = 'testkey';
    process.env['STORAGE_S3_SECRET_KEY'] = 'testsecret12345678';
    try {
      const signed = s3.createSignedUrl({ organizationId: 'org-1', objectKey: '../escape/b.pdf', method: 'GET' });
      expect(signed.mode).toBe('s3_minio');
      expect(signed.objectKey).not.toContain('..');
      expect(signed.url).toContain('X-Amz-Algorithm=AWS4-HMAC-SHA256');
      expect(signed.url).toContain('X-Amz-Signature=');
    } finally {
      delete process.env['STORAGE_S3_ENDPOINT'];
      delete process.env['STORAGE_S3_ACCESS_KEY'];
      delete process.env['STORAGE_S3_SECRET_KEY'];
    }
  });
});

describe.skipIf(!RUN_PG_TESTS)('Stage 2-4 Extensions Integration (Groups, 34 Roles, Custom Roles, OTP, PTM, Surveys, Recruitment, Procurement, KB & Outbox)', () => {
  let app: NestFastifyApplication;
  let adminSql: postgres.Sql;

  beforeAll(async () => {
    process.env['JWT_ACCESS_SECRET'] ??= 'ext-test-access-secret-minimum-32-chars';
    process.env['JWT_REFRESH_SECRET'] ??= 'ext-test-refresh-secret-minimum-32-chars';
    process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
    process.env['COOKIE_SECRET'] ??= 'ext-test-cookie-secret-minimum-32-chars';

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

  it('exercises school groups, 34 system roles, custom role cloning/editing, OTP, password reset, PTM, surveys, HR recruitment, PR/PO/GRN, KB & outbox relay', async () => {
    const uid = randomUUID().slice(0, 8);
    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `Vidyapeeth Trust ${uid}`,
        organizationSlug: `vidya-${uid}`,
        schoolCode: 'VP1',
        schoolName: 'Vidyapeeth High',
        campusCode: 'MAIN',
        campusName: 'Main Campus',
        ownerName: 'Trustee Rao',
        ownerEmail: `trustee-${uid}@vidya.test`,
        password: 'StrongPassword#2026',
      },
    });
    expect(reg.statusCode).toBe(201);
    const token = reg.json().accessToken as string;
    const schoolId = reg.json().school.id as string;
    const userId = reg.json().user.id as string;
    const auth = { authorization: `Bearer ${token}` };

    // 1. School Groups
    const grp = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/school-groups',
      headers: auth,
      payload: { code: `GRP-${uid}`, name: 'Telangana North Group' },
    });
    expect(grp.statusCode).toBe(201);
    const grpAssign = await app.inject({
      method: 'PATCH',
      url: `/api/v1/extensions/school-groups/${grp.json().id}/assign-school`,
      headers: auth,
      payload: { schoolId },
    });
    expect(grpAssign.statusCode).toBe(200);
    expect(grpAssign.json().schoolGroupId).toBe(grp.json().id);

    // 2. Roles: 34 system roles + duplicate + edit custom role (no platform:* escalation allowed)
    const rolesRes = await app.inject({ method: 'GET', url: '/api/v1/extensions/roles', headers: auth });
    expect(rolesRes.statusCode).toBe(200);
    const roleIds = (rolesRes.json() as { id: string }[]).map((r) => r.id);
    expect(roleIds).toContain('ROLE-021');
    expect(roleIds).toContain('ROLE-034');

    const dup = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/roles/ROLE-021/duplicate',
      headers: auth,
      payload: { name: 'Senior Girls Warden' },
    });
    expect(dup.statusCode).toBe(201);
    const customRoleId = dup.json().id as string;
    const badUpd = await app.inject({
      method: 'PATCH',
      url: `/api/v1/extensions/roles/${customRoleId}`,
      headers: auth,
      payload: { permissions: ['students:read', 'operations:manage', 'platform:tenants:manage'] },
    });
    expect(badUpd.statusCode).toBe(403);

    const upd = await app.inject({
      method: 'PATCH',
      url: `/api/v1/extensions/roles/${customRoleId}`,
      headers: auth,
      payload: { permissions: ['students:read', 'operations:manage'] },
    });
    expect(upd.statusCode).toBe(200);
    expect(upd.json().permissions).not.toContain('platform:tenants:manage');

    // 3. Phone OTP + Password Reset
    const otpReq = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/auth/otp/request',
      payload: { identifier: `+9198480${Math.floor(10000 + Math.random() * 89999)}`, purpose: 'portal_verify' },
    });
    expect(otpReq.statusCode).toBe(201);
    const badOtp = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/auth/otp/verify',
      payload: {
        challengeId: otpReq.json().challengeId,
        identifier: `+9198480`,
        purpose: 'portal_verify',
        code: '000000',
      },
    });
    expect(badOtp.statusCode).toBe(401);

    const rstReq = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/auth/password-reset/request',
      payload: { email: `trustee-${uid}@vidya.test` },
    });
    expect(rstReq.statusCode).toBe(201);
    const rstConfirm = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/auth/password-reset/confirm',
      payload: { token: rstReq.json().debugToken as string, newPassword: 'NewStrongPassword#2026' },
    });
    expect(rstConfirm.statusCode).toBe(200);

    // 4. PTM + Surveys
    const ptm = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/ptm',
      headers: auth,
      payload: {
        schoolId,
        studentId: randomUUID(),
        guardianUserId: userId,
        teacherUserId: userId,
        slotStartIso: '2026-12-22T04:30:00Z',
        slotEndIso: '2026-12-22T04:45:00Z',
      },
    });
    expect(ptm.statusCode).toBe(201);

    const surv = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/surveys',
      headers: auth,
      payload: {
        schoolId,
        title: 'Annual Parent Satisfaction',
        questions: [{ id: 'q1', prompt: 'Transport punctuality?', kind: 'rating' }],
      },
    });
    expect(surv.statusCode).toBe(201);
    const sResp = await app.inject({
      method: 'POST',
      url: `/api/v1/extensions/surveys/${surv.json().id}/responses`,
      headers: auth,
      payload: { answers: { q1: 5 } },
    });
    expect(sResp.statusCode).toBe(201);

    // 5. HR Recruitment
    const job = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/recruitment/jobs',
      headers: auth,
      payload: { schoolId, title: 'TGT Mathematics Teacher', openings: 2 },
    });
    expect(job.statusCode).toBe(201);
    const cand = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/recruitment/applicants',
      headers: auth,
      payload: { jobPostingId: job.json().id, fullName: 'Saritha Devi', email: `saritha-${uid}@mail.test` },
    });
    expect(cand.statusCode).toBe(201);
    const offer = await app.inject({
      method: 'PATCH',
      url: `/api/v1/extensions/recruitment/applicants/${cand.json().id}`,
      headers: auth,
      payload: { stage: 'offered', offerSalaryPaise: 4500000 },
    });
    expect(offer.statusCode).toBe(200);
    expect(offer.json().stage).toBe('offered');

    // 6. Procurement PR -> Approve -> PO -> GRN
    const pr = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/procurement/requisitions',
      headers: auth,
      payload: { schoolId, department: 'Science Lab', items: [{ name: 'Microscope', qty: 2, unitPaise: 850000 }] },
    });
    expect(pr.statusCode).toBe(201);
    const prApp = await app.inject({
      method: 'POST',
      url: `/api/v1/extensions/procurement/requisitions/${pr.json().id}/approve`,
      headers: auth,
    });
    expect(prApp.statusCode).toBe(201);
    expect(prApp.json().status).toBe('approved');
    const po = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/procurement/orders',
      headers: auth,
      payload: {
        schoolId,
        requisitionId: pr.json().id,
        vendorName: 'LabTech India',
        items: [{ name: 'Microscope', qty: 2, unitPaise: 850000 }],
      },
    });
    expect(po.statusCode).toBe(201);
    const grn = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/procurement/grn',
      headers: auth,
      payload: {
        purchaseOrderId: po.json().id,
        receivedItems: [{ name: 'Microscope', receivedQty: 2 }],
      },
    });
    expect(grn.statusCode).toBe(201);

    // 7. DB-backed KB + Infra status + Outbox relay
    const kb = await app.inject({ method: 'GET', url: '/api/v1/extensions/kb?locale=en' });
    expect(kb.statusCode).toBe(200);
    expect((kb.json() as unknown[]).length).toBeGreaterThanOrEqual(6);

    const infra = await app.inject({ method: 'GET', url: '/api/v1/extensions/infra-status', headers: auth });
    expect(infra.statusCode).toBe(200);
    expect(infra.json().adapters.length).toBeGreaterThanOrEqual(15);

    const relay = await app.inject({ method: 'POST', url: '/api/v1/extensions/outbox/relay-once', headers: auth });
    expect(relay.statusCode).toBe(201);
  });
});
