import { createHmac, randomUUID } from 'node:crypto';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORRELATION_ID_HEADER } from '@campusos/contracts';
import { AppModule } from '../src/app.module.js';
import { resolveCorrelationId } from '../src/common/correlation.js';
import { runMigrations } from '../src/database/migrate.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

function signEdgeBatch(deviceCode: string, sentAtEpochSeconds: number, count: number, secret: string): string {
  return createHmac('sha256', secret).update(`${deviceCode}:${sentAtEpochSeconds}:${count}`).digest('hex');
}

describe.skipIf(!RUN_PG_TESTS)(
  'Phase 16 Integrations Hub, Biometric Edge Agent Clock-Drift & Dedupe, Webhooks, TallyBridge & UDISE+/CBSE Exports (TST-022)',
  () => {
    let app: NestFastifyApplication;
    let adminSql: postgres.Sql;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase16-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase16-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase16-test-cookie-secret-minimum-32-chars';

      await runMigrations('up', ADMIN_URL);
      adminSql = postgres(ADMIN_URL!, { max: 2 });
      appSql = postgres(APP_URL!, { max: 4 });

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
      await appSql?.end();
    });

    it('rejects tampered/drifted edge punches, dedupes offline queue replay, handles webhook DLQ, Tally bridge & UDISE+ export (TST-022)', async () => {
      const uid = randomUUID().slice(0, 8);

      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register-org',
        payload: {
          organizationName: `Chaitanya Edge ${uid}`,
          organizationSlug: `chaitanya-${uid}`,
          schoolCode: 'CEI',
          schoolName: 'Chaitanya High School',
          campusCode: 'MAIN',
          campusName: 'Main Campus',
          ownerName: 'Integrations Lead',
          ownerEmail: `admin-${uid}@chaitanya.test`,
          password: 'StrongPassword#2026',
        },
      });
      expect(reg.statusCode).toBe(201);
      const ownerToken = reg.json().accessToken as string;
      const schoolId = reg.json().school.id as string;
      const campusId = reg.json().campus.id as string;

      // Reject plaintext secret passed as credential ref
      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/api/v1/integrations/credential-refs',
            headers: { authorization: `Bearer ${ownerToken}` },
            payload: {
              schoolId,
              providerCategory: 'sms_dlt',
              providerKey: 'msg91',
              kmsRef: 'plaintext_secret_key_12345',
            },
          })
        ).statusCode,
      ).toBe(400);

      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/api/v1/integrations/credential-refs',
            headers: { authorization: `Bearer ${ownerToken}` },
            payload: {
              schoolId,
              providerCategory: 'sms_dlt',
              providerKey: 'msg91',
              kmsRef: `kms://ap-south-1/campusos/${schoolId}/msg91`,
            },
          })
        ).statusCode,
      ).toBe(201);

      // Invite & onboard HR employee so biometric punch maps cleanly to staff_attendance_logs
      const empUserEmail = `emp-${uid}@chaitanya.test`;
      const inv = await app.inject({
        method: 'POST',
        url: '/api/v1/tenancy/invitations',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { email: empUserEmail, roleId: 'ROLE-012', schoolId, campusId },
      });
      const acc = await app.inject({
        method: 'POST',
        url: '/api/v1/tenancy/invitations/accept',
        payload: { token: inv.json().inviteToken, displayName: 'Bio Staff', password: 'RolePassword#2026' },
      });
      const empRes = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/employees',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          userId: acc.json().userId,
          employeeCode: `EMP-${uid}`,
          fullName: 'Lakshmi Science Teacher',
          designation: 'TGT Science',
          joiningDate: '2026-06-01',
        },
      });
      expect(empRes.statusCode).toBe(201);
      const employeeId = empRes.json().id as string;

      // 1. Pair ZKTeco edge agent & test Biometric Security + Clock Drift + Replay Dedupe (TST-022)
      const pairRes = await app.inject({
        method: 'POST',
        url: '/api/v1/integrations/biometric/devices',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          deviceCode: `ZKT-${uid}`,
          vendorModel: 'zkteco',
          maxClockDriftSeconds: 60,
        },
      });
      expect(pairRes.statusCode).toBe(201);
      const deviceCode = pairRes.json().device.deviceCode as string;
      const deviceToken = pairRes.json().deviceTokenOnce as string;
      const hmacSecret = pairRes.json().hmacSecretOnce as string;

      // Bad HMAC signature rejected 401
      const nowEpoch = Math.floor(Date.now() / 1000);
      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/api/v1/integrations/edge-agent/punches',
            headers: { 'x-device-token': deviceToken, 'x-device-signature': 'deadbeef' },
            payload: {
              deviceCode,
              sentAtEpochSeconds: nowEpoch,
              events: [
                {
                  clientOperationId: `punch-${uid}-1`,
                  employeeId,
                  cardUid: 'CARD-101',
                  punchAtIso: new Date().toISOString(),
                },
              ],
            },
          })
        ).statusCode,
      ).toBe(401);

      // Clock drift > 60s rejected 409 Conflict
      const driftedEpoch = nowEpoch - 3600;
      const driftedSig = signEdgeBatch(deviceCode, driftedEpoch, 1, hmacSecret);
      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/api/v1/integrations/edge-agent/punches',
            headers: { 'x-device-token': deviceToken, 'x-device-signature': driftedSig },
            payload: {
              deviceCode,
              sentAtEpochSeconds: driftedEpoch,
              events: [
                {
                  clientOperationId: `punch-${uid}-drift`,
                  employeeId,
                  cardUid: 'CARD-101',
                  punchAtIso: new Date().toISOString(),
                },
              ],
            },
          })
        ).statusCode,
      ).toBe(409);

      // Valid offline durable queue batch ingest + duplicate replay idempotency
      const events = [
        {
          clientOperationId: `punch-${uid}-1`,
          employeeId,
          cardUid: 'CARD-101',
          punchAtIso: new Date(Date.now() - 120_000).toISOString(),
        },
        {
          clientOperationId: `punch-${uid}-2`,
          employeeId,
          cardUid: 'CARD-101',
          punchAtIso: new Date(Date.now() - 60_000).toISOString(),
        },
      ];
      const validSig = signEdgeBatch(deviceCode, nowEpoch, events.length, hmacSecret);
      const firstIngest = await app.inject({
        method: 'POST',
        url: '/api/v1/integrations/edge-agent/punches',
        headers: { 'x-device-token': deviceToken, 'x-device-signature': validSig },
        payload: { deviceCode, sentAtEpochSeconds: nowEpoch, events },
      });
      expect(firstIngest.statusCode).toBe(201);
      expect(firstIngest.json().acceptedCount).toBe(2);
      expect(firstIngest.json().duplicatesIgnored).toBe(0);

      // Replaying exact same offline batch dedupes cleanly with 0 double-writes
      const replayIngest = await app.inject({
        method: 'POST',
        url: '/api/v1/integrations/edge-agent/punches',
        headers: { 'x-device-token': deviceToken, 'x-device-signature': validSig },
        payload: { deviceCode, sentAtEpochSeconds: nowEpoch, events },
      });
      expect(replayIngest.statusCode).toBe(201);
      expect(replayIngest.json().acceptedCount).toBe(0);
      expect(replayIngest.json().duplicatesIgnored).toBe(2);

      // 2. API Clients + Outbound Webhook DLQ & Replay
      const clientRes = await app.inject({
        method: 'POST',
        url: '/api/v1/integrations/api-clients',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, name: 'BI Warehouse Pull', scopes: ['students:read', 'finance:ledger:read'] },
      });
      expect(clientRes.statusCode).toBe(201);
      expect(clientRes.json().rawKeyOnce).toMatch(/^cos_live_/);

      const whRes = await app.inject({
        method: 'POST',
        url: '/api/v1/integrations/webhooks',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, url: 'https://hooks.campusos.test/erp', events: ['finance.payment.captured.v1'] },
      });
      expect(whRes.statusCode).toBe(201);

      const dlqDispatch = await app.inject({
        method: 'POST',
        url: `/api/v1/integrations/webhooks/${whRes.json().endpoint.id}/test-dispatch`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { simulateDown: true },
      });
      expect(dlqDispatch.statusCode).toBe(201);
      expect(dlqDispatch.json().status).toBe('dlq');

      const replayed = await app.inject({
        method: 'POST',
        url: `/api/v1/integrations/webhooks/deliveries/${dlqDispatch.json().id}/replay`,
        headers: { authorization: `Bearer ${ownerToken}` },
      });
      expect(replayed.statusCode).toBe(201);
      expect(replayed.json().status).toBe('delivered');

      // 3. TallyBridge Sync + UDISE+ Regulatory XML Export
      const tallyRes = await app.inject({
        method: 'POST',
        url: '/api/v1/integrations/tally/bridge-sync',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          companyName: 'Chaitanya Educational Society FY26-27',
          ledgerMappings: { '1100': 'Tuition Fee Receivable A/c', '4000': 'School Fee Income A/c' },
        },
      });
      expect(tallyRes.statusCode).toBe(201);
      expect(tallyRes.json().payloadText).toContain('<TALLYREQUEST>Import Data</TALLYREQUEST>');

      const udiseRes = await app.inject({
        method: 'POST',
        url: '/api/v1/integrations/regulatory/export',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, framework: 'udise_plus', academicYearLabel: '2026-27' },
      });
      expect(udiseRes.statusCode).toBe(201);
      expect(udiseRes.json().payloadText).toContain('<UDISE_EXPORT');
    });
  },
);
