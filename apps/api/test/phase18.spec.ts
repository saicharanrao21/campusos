import { randomUUID } from 'node:crypto';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORRELATION_ID_HEADER } from '@campusos/contracts';
import { AppModule } from '../src/app.module.js';
import { resolveCorrelationId } from '../src/common/correlation.js';
import { decryptField, parseKeyFromBase64 } from '../src/common/crypto.service.js';
import { runMigrations } from '../src/database/migrate.js';
import { withTenantContext } from '../src/database/rls.js';
import { biometricDevices, webhookEndpoints } from '../src/database/schema/index.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe.skipIf(!RUN_PG_TESTS)(
  'Phase 18 Hardening, KMS Rotation, Legal-Hold Erasure Block & Real PostgreSQL Backup/Restore DR Drill (TST-024)',
  () => {
    let app: NestFastifyApplication;
    let adminSql: postgres.Sql;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase18-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase18-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase18-test-cookie-secret-minimum-32-chars';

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

    it(
      'blocks DPDP erasure under active legal hold, executes cryptographic erasure after hold release, rotates KMS keys, and proves timed pg_dump/psql DR restore checksums (TST-024)',
      async () => {
        const uid = randomUUID().slice(0, 8);

        const reg = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/register-org',
          payload: {
            organizationName: `Nalanda Resilience ${uid}`,
            organizationSlug: `nalanda-${uid}`,
            schoolCode: 'NAL',
            schoolName: 'Nalanda Public School',
            campusCode: 'MAIN',
            campusName: 'Main Campus',
            ownerName: 'DPO Lead',
            ownerEmail: `dpo-${uid}@nalanda.test`,
            password: 'StrongPassword#2026',
          },
        });
        expect(reg.statusCode).toBe(201);
        const ownerToken = reg.json().accessToken as string;
        const schoolId = reg.json().school.id as string;
        const campusId = reg.json().campus.id as string;

        // Seed academic year, grade, section, student, webhook & biometric device
        const ayId = (
          await app.inject({
            method: 'POST',
            url: '/api/v1/setup/academic-years',
            headers: { authorization: `Bearer ${ownerToken}` },
            payload: { schoolId, name: '2026-27', startDate: '2026-06-01', endDate: '2027-04-30', isActive: true },
          })
        ).json().id as string;

        const gradeId = (
          await app.inject({
            method: 'POST',
            url: '/api/v1/setup/grades',
            headers: { authorization: `Bearer ${ownerToken}` },
            payload: { schoolId, code: '10', name: 'Grade 10', sortOrder: 10 },
          })
        ).json().id as string;

        const secId = (
          await app.inject({
            method: 'POST',
            url: '/api/v1/setup/sections',
            headers: { authorization: `Bearer ${ownerToken}` },
            payload: { schoolId, campusId, academicYearId: ayId, gradeId, name: '10A', capacity: 40 },
          })
        ).json().id as string;

        const appRes = await app.inject({
          method: 'POST',
          url: '/api/v1/admissions/applications',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            campusId,
            academicYearId: ayId,
            gradeId,
            childFirstName: 'Aarav',
            childLastName: 'Verma',
            childDob: '2011-09-21',
            guardianName: 'Rajesh Verma',
            guardianPhone: '9848099901',
            submitImmediately: true,
          },
        });
        const conv = await app.inject({
          method: 'POST',
          url: `/api/v1/admissions/applications/${appRes.json().application.id}/convert`,
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { sectionId: secId, waiveDepositCheck: true },
        });
        expect(conv.statusCode).toBe(201);
        const studentId = conv.json().student.id as string;

        // Invite Teacher (ROLE-012) to verify strict 403 rejection on KMS / Erasure / DR endpoints
        const inv = await app.inject({
          method: 'POST',
          url: '/api/v1/tenancy/invitations',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { email: `teacher-${uid}@nalanda.test`, roleId: 'ROLE-012', schoolId, campusId },
        });
        await app.inject({
          method: 'POST',
          url: '/api/v1/tenancy/invitations/accept',
          payload: { token: inv.json().inviteToken, displayName: 'Teacher', password: 'RolePassword#2026' },
        });
        const teacherLogin = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          payload: { email: `teacher-${uid}@nalanda.test`, password: 'RolePassword#2026' },
        });
        const teacherToken = teacherLogin.json().accessToken as string;

        expect(
          (
            await app.inject({
              method: 'POST',
              url: '/api/v1/compliance/erasure-jobs',
              headers: { authorization: `Bearer ${teacherToken}` },
              payload: { schoolId, studentId, reason: 'Unauthorized attempt' },
            })
          ).statusCode,
        ).toBe(403);

        expect(
          (
            await app.inject({
              method: 'POST',
              url: '/api/v1/compliance/dr-drills',
              headers: { authorization: `Bearer ${teacherToken}` },
              payload: { mode: 'checksum_verify' },
            })
          ).statusCode,
        ).toBe(403);

        // 1. Retention Policy Upsert
        const retRes = await app.inject({
          method: 'PUT',
          url: '/api/v1/compliance/retention-policies',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, category: 'student_profile', retentionDays: 2555, autoAnonymize: true },
        });
        expect(retRes.statusCode).toBe(200);
        expect(retRes.json().retentionDays).toBe(2555);

        // 2. Legal Hold Blocks DPDP Erasure (TST-024)
        const holdRes = await app.inject({
          method: 'POST',
          url: '/api/v1/compliance/legal-holds',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            targetType: 'student',
            targetId: studentId,
            reason: 'Pending statutory fee audit & RTI request',
            caseReference: `HOLD-${uid}`,
          },
        });
        expect(holdRes.statusCode).toBe(201);
        const holdId = holdRes.json().id as string;

        const blockedErasure = await app.inject({
          method: 'POST',
          url: '/api/v1/compliance/erasure-jobs',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            studentId,
            reason: 'Guardian DPDP right-to-erasure demand',
          },
        });
        expect(blockedErasure.statusCode).toBe(409);

        // Verify student PII remained intact while blocked_legal_hold job was recorded
        const ovBlocked = await app.inject({
          method: 'GET',
          url: '/api/v1/compliance/overview',
          headers: { authorization: `Bearer ${ownerToken}` },
        });
        expect(ovBlocked.json().students[0].firstName).toBe('Aarav');
        expect(
          ovBlocked.json().erasureJobs.some(
            (j: { status: string; blockedByHoldId: string }) =>
              j.status === 'blocked_legal_hold' && j.blockedByHoldId === holdId,
          ),
        ).toBe(true);

        // Release legal hold -> execute erasure -> student anonymized & certificateHash produced
        const releaseRes = await app.inject({
          method: 'POST',
          url: `/api/v1/compliance/legal-holds/${holdId}/release`,
          headers: { authorization: `Bearer ${ownerToken}` },
        });
        expect([200, 201]).toContain(releaseRes.statusCode);
        expect(releaseRes.json().status).toBe('released');

        const eraseDone = await app.inject({
          method: 'POST',
          url: '/api/v1/compliance/erasure-jobs',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            studentId,
            reason: 'Legal hold cleared; execute DPDP erasure',
          },
        });
        expect(eraseDone.statusCode).toBe(201);
        expect(eraseDone.json().status).toBe('completed');
        expect(eraseDone.json().certificateHash).toHaveLength(64);

        const ovAfterErase = await app.inject({
          method: 'GET',
          url: '/api/v1/compliance/overview',
          headers: { authorization: `Bearer ${ownerToken}` },
        });
        expect(ovAfterErase.json().students[0].firstName).toBe('ERASED');
        expect(ovAfterErase.json().students[0].status).toBe('erased');

        // 3. KMS Key Rotation re-encrypts real webhook endpoint & biometric secrets with versioned AES-256-GCM
        const whRes = await app.inject({
          method: 'POST',
          url: '/api/v1/integrations/webhooks',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            url: `https://erp.nalanda.test/hook-${uid}`,
            events: ['finance.payment.captured.v1'],
          },
        });
        expect(whRes.statusCode).toBe(201);
        const whSecretPlain = whRes.json().signingSecretOnce as string;

        const bioRes = await app.inject({
          method: 'POST',
          url: '/api/v1/integrations/biometric/devices',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            campusId,
            deviceCode: `ROT-${uid}`,
            vendorModel: 'essl',
            maxClockDriftSeconds: 90,
          },
        });
        expect(bioRes.statusCode).toBe(201);

        const rotRes = await app.inject({
          method: 'POST',
          url: '/api/v1/compliance/kms/rotate',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            keyAlias: `kms://ap-south-1/campusos/${schoolId}`,
            reason: 'Annual cryptographic key rotation policy',
          },
        });
        expect(rotRes.statusCode).toBe(201);
        expect(rotRes.json().fromVersion).toBe(1);
        expect(rotRes.json().toVersion).toBe(2);
        expect(rotRes.json().reencryptedRecordCount).toBeGreaterThanOrEqual(2);

        await withTenantContext(appSql, { isPlatformAdmin: true }, async (tx) => {
          const [ep] = await tx.select().from(webhookEndpoints).where(eqId(webhookEndpoints.schoolId, schoolId));
          const [dev] = await tx.select().from(biometricDevices).where(eqId(biometricDevices.schoolId, schoolId));
          expect(ep?.signingSecretEnc.startsWith('v2:')).toBe(true);
          expect(dev?.hmacSecretEnc.startsWith('v2:')).toBe(true);
          const masterKey = parseKeyFromBase64(process.env['FIELD_ENCRYPTION_KEY_B64']!);
          expect(decryptField(ep!.signingSecretEnc, masterKey)).toBe(whSecretPlain);
        });

        // 4. Real Timed PostgreSQL Backup + Isolated DB Restore Checksum Drill (TST-024)
        const drRes = await app.inject({
          method: 'POST',
          url: '/api/v1/compliance/dr-drills',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            mode: 'pg_dump_isolated_restore',
            notes: 'Phase 18 live pg_dump & isolated psql restore verification',
          },
        });
        expect([200, 201]).toContain(drRes.statusCode);
        expect(drRes.json().status).toBe('passed');
        expect(drRes.json().dumpBytes).toBeGreaterThan(1000);
        expect(drRes.json().tableCount).toBeGreaterThanOrEqual(50);
        expect(drRes.json().rtoMs).toBeGreaterThan(0);
        expect(drRes.json().checksumSha256).toHaveLength(64);
      },
      45_000,
    );
  },
);

import { eq as eqId } from 'drizzle-orm';
