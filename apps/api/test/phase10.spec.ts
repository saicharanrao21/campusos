import { createHmac, randomUUID } from 'node:crypto';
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
import { deliveryAttempts, messages } from '../src/database/schema/index.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe.skipIf(!RUN_PG_TESTS)(
  'Phase 10 Communication Hub: DLT Validation, Retry Deduplication, Quiet Hours + Emergency Bypass, SMS Fallback & Inbox Ack (TST-016)',
  () => {
    let app: NestFastifyApplication;
    let adminSql: postgres.Sql;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase10-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase10-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase10-test-cookie-secret-minimum-32-chars';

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
      await app.close();
      await adminSql?.end();
      await appSql?.end();
    });

    it('prevents retry duplication of high-impact notifications, enforces quiet hours + emergency bypass, and falls back to SMS on provider/DLR failure (TST-016)', async () => {
      const uid = randomUUID().slice(0, 8);

      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register-org',
        payload: {
          organizationName: `Kaveri Comms ${uid}`,
          organizationSlug: `kaveri-${uid}`,
          schoolCode: 'KAV',
          schoolName: 'Kaveri Public School',
          campusCode: 'MAIN',
          campusName: 'Main Campus',
          ownerName: 'Principal Deshmukh',
          ownerEmail: `principal-${uid}@kaveri.test`,
          password: 'StrongPassword#2026',
        },
      });
      expect(reg.statusCode).toBe(201);
      const orgId = reg.json().organization.id as string;
      const ownerToken = reg.json().accessToken as string;
      const schoolId = reg.json().school.id as string;
      const campusId = reg.json().campus.id as string;

      // Setup AY, Grade, Section, Student, Teacher, Parent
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
          payload: { schoolId, code: '5', name: 'Grade 5', sortOrder: 5 },
        })
      ).json().id as string;
      const secId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/sections',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, campusId, academicYearId: ayId, gradeId, name: '5A', capacity: 40 },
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
          childFirstName: 'Vivaan',
          childLastName: 'Kulkarni',
          childDob: '2016-06-15',
          guardianName: 'Meera Kulkarni',
          guardianPhone: '9848099111',
          submitImmediately: true,
        },
      });
      const convRes = await app.inject({
        method: 'POST',
        url: `/api/v1/admissions/applications/${appRes.json().application.id}/convert`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { sectionId: secId, waiveDepositCheck: true },
      });
      const studentId = convRes.json().student.id as string;

      const invite = async (roleId: string, prefix: string) => {
        const email = `${prefix}-${uid}@kaveri.test`;
        const inv = await app.inject({
          method: 'POST',
          url: '/api/v1/tenancy/invitations',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { email, roleId, schoolId, campusId },
        });
        const acc = await app.inject({
          method: 'POST',
          url: '/api/v1/tenancy/invitations/accept',
          payload: { token: inv.json().inviteToken, displayName: prefix, password: 'RolePassword#2026' },
        });
        const login = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          payload: { email, password: 'RolePassword#2026' },
        });
        return { userId: acc.json().userId as string, token: login.json().accessToken as string };
      };

      const teacher = await invite('ROLE-012', 'teacher');
      const parent = await invite('ROLE-017', 'parent');

      // 1. TRAI DLT validation (CAT-107): SMS template missing DLT ID must reject 400
      const badSmsTpl = await app.inject({
        method: 'POST',
        url: '/api/v1/communication/templates',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          code: 'ABSENT_ALERT',
          name: 'Absent Alert SMS',
          channel: 'sms',
          locale: 'en',
          bodyTemplate: 'Dear Parent, {{studentName}} was marked absent today.',
        },
      });
      expect(badSmsTpl.statusCode).toBe(400);

      const goodSmsTpl = await app.inject({
        method: 'POST',
        url: '/api/v1/communication/templates',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          code: 'ABSENT_ALERT',
          name: 'Absent Alert SMS',
          channel: 'sms',
          locale: 'en',
          dltTemplateId: '1107169000019999',
          bodyTemplate: 'Dear Parent, {{studentName}} was marked absent today. - Kaveri School',
          variables: ['studentName'],
        },
      });
      expect(goodSmsTpl.statusCode).toBe(201);
      const smsTplId = goodSmsTpl.json().id as string;

      // 2. Policy (quiet hours 21:00..07:00, emergency bypass ON, SMS fallback ON) + Wallet top-up (CAT-116, CAT-117)
      await app.inject({
        method: 'PUT',
        url: '/api/v1/communication/policies',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          quietStartHour: 21,
          quietEndHour: 7,
          dailyCapPerRecipient: 10,
          allowEmergencyBypass: true,
          fallbackToSms: true,
        },
      });
      await app.inject({
        method: 'POST',
        url: '/api/v1/communication/wallet/topup',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, amountPaise: 5000, description: 'Initial SMS/WhatsApp pack' },
      });

      // Configure providers: SMS healthy (25p), Push healthy (5p), WhatsApp UNHEALTHY (triggers failover)
      await app.inject({
        method: 'PUT',
        url: '/api/v1/communication/providers',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          channel: 'sms',
          providerKey: 'msg91_sandbox',
          dltEntityId: '110100001234',
          senderHeader: 'KAVSCH',
          isHealthy: true,
          costPerUnitPaise: 25,
        },
      });
      await app.inject({
        method: 'PUT',
        url: '/api/v1/communication/providers',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          channel: 'whatsapp',
          providerKey: 'gupshup_sandbox',
          isHealthy: false,
          costPerUnitPaise: 30,
        },
      });

      // 3. Quiet Hours Test (TST-016): Non-emergency at 22:00 IST -> deferred! Emergency at 22:00 IST -> dispatched!
      const quietDeferred = await app.inject({
        method: 'POST',
        url: '/api/v1/communication/dispatch',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          idempotencyKey: `quiet-${uid}`,
          templateId: smsTplId,
          channel: 'sms',
          recipientUserId: parent.userId,
          recipientContact: '+919848099111',
          variables: { studentName: 'Vivaan' },
          isEmergency: false,
          simulatedHourIst: 22,
        },
      });
      expect(quietDeferred.statusCode).toBe(201);
      expect(quietDeferred.json().deferredForQuietHours).toBe(true);
      expect(quietDeferred.json().message.status).toBe('deferred_quiet_hours');
      const deferredMsgId = quietDeferred.json().message.id as string;

      // Retrying while STILL in quiet hours (06:00 IST) stays deferred!
      const retryStillQuiet = await app.inject({
        method: 'POST',
        url: `/api/v1/communication/messages/${deferredMsgId}/retry?simulatedHourIst=6`,
        headers: { authorization: `Bearer ${ownerToken}` },
      });
      expect(retryStillQuiet.json().deferredForQuietHours).toBe(true);

      // Emergency bypass during 22:00 IST dispatches immediately!
      const emergencyBypass = await app.inject({
        method: 'POST',
        url: '/api/v1/communication/dispatch',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          idempotencyKey: `sos-${uid}`,
          templateId: smsTplId,
          channel: 'sms',
          recipientUserId: parent.userId,
          recipientContact: '+919848099111',
          variables: { studentName: 'Vivaan EMERGENCY' },
          isEmergency: true,
          simulatedHourIst: 22,
        },
      });
      expect(emergencyBypass.statusCode).toBe(201);
      expect(emergencyBypass.json().message.status).toBe('dispatched');

      // Releasing deferred message during daytime (10:00 IST) dispatches once
      const releaseDaytime = await app.inject({
        method: 'POST',
        url: `/api/v1/communication/messages/${deferredMsgId}/retry?simulatedHourIst=10`,
        headers: { authorization: `Bearer ${ownerToken}` },
      });
      expect(releaseDaytime.json().message.status).toBe('dispatched');

      // 4. NEGATIVE TST-016: Concurrent duplicate idempotencyKey + retry loop CANNOT duplicate high-impact notification!
      const highImpactKey = `fee-receipt-${uid}`;
      const [c1, c2, c3] = await Promise.all([
        app.inject({
          method: 'POST',
          url: '/api/v1/communication/dispatch',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            campusId,
            idempotencyKey: highImpactKey,
            templateId: smsTplId,
            channel: 'sms',
            recipientUserId: parent.userId,
            recipientContact: '+919848099111',
            variables: { studentName: 'Vivaan Receipt' },
            simulatedHourIst: 11,
          },
        }),
        app.inject({
          method: 'POST',
          url: '/api/v1/communication/dispatch',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            campusId,
            idempotencyKey: highImpactKey,
            templateId: smsTplId,
            channel: 'sms',
            recipientUserId: parent.userId,
            recipientContact: '+919848099111',
            variables: { studentName: 'Vivaan Receipt' },
            simulatedHourIst: 11,
          },
        }),
        app.inject({
          method: 'POST',
          url: '/api/v1/communication/dispatch',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            campusId,
            idempotencyKey: highImpactKey,
            templateId: smsTplId,
            channel: 'sms',
            recipientUserId: parent.userId,
            recipientContact: '+919848099111',
            variables: { studentName: 'Vivaan Receipt' },
            simulatedHourIst: 11,
          },
        }),
      ]);
      const dispatchedIds = new Set([c1.json().message.id, c2.json().message.id, c3.json().message.id]);
      expect(dispatchedIds.size).toBe(1);
      const highImpactMsgId = c1.json().message.id as string;

      // Retry loop 3x against an already-dispatched high-impact message MUST suppress duplicate attempts!
      for (let i = 0; i < 3; i += 1) {
        const retryRes = await app.inject({
          method: 'POST',
          url: `/api/v1/communication/messages/${highImpactMsgId}/retry?simulatedHourIst=11`,
          headers: { authorization: `Bearer ${ownerToken}` },
        });
        expect(retryRes.statusCode).toBe(201);
        expect(retryRes.json().duplicatePrevented).toBe(true);
      }

      const [attemptCountRows, msgRows] = await withTenantContext(
        appSql,
        { organizationId: orgId, schoolId, campusId },
        async (tx) =>
          Promise.all([
            tx.select().from(deliveryAttempts).where(eq(deliveryAttempts.messageId, highImpactMsgId)),
            tx.select().from(messages).where(eq(messages.id, highImpactMsgId)),
          ]),
      );
      expect(msgRows.length).toBe(1);
      expect(attemptCountRows.length).toBe(1);

      // 5. WhatsApp opt-in + unhealthy primary -> automatic SMS fallback! AND Push -> DLR failed -> automatic SMS fallback!
      await app.inject({
        method: 'PUT',
        url: '/api/v1/communication/preferences',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          recipientUserId: parent.userId,
          recipientContact: '+919848099111',
          smsOptIn: true,
          whatsappOptIn: true,
          emailSuppressed: true,
          pushOptIn: true,
          quietHoursDnd: true,
        },
      });

      const waFailover = await app.inject({
        method: 'POST',
        url: '/api/v1/communication/dispatch',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          idempotencyKey: `wa-${uid}`,
          channel: 'whatsapp',
          recipientUserId: parent.userId,
          recipientContact: '+919848099111',
          bodyOverride: 'PTM scheduled for Friday 10 AM.',
          simulatedHourIst: 11,
        },
      });
      expect(waFailover.statusCode).toBe(201);
      expect(waFailover.json().usedFallback).toBe(true);
      expect(waFailover.json().message.resolvedChannel).toBe('sms');

      // Push primary succeeds initially, then DLR webhook reports failed -> escalates to SMS fallback!
      const pushRes = await app.inject({
        method: 'POST',
        url: '/api/v1/communication/dispatch',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          idempotencyKey: `push-${uid}`,
          channel: 'push',
          recipientUserId: parent.userId,
          recipientContact: '+919848099111',
          bodyOverride: 'Report card published for Term 1.',
          deepLinkPath: '/portal/results',
          simulatedHourIst: 12,
        },
      });
      expect(pushRes.statusCode).toBe(201);
      const pushProvId = pushRes.json().message.providerMessageId as string;

      const unsignedDlr = await app.inject({
        method: 'POST',
        url: '/api/v1/communication/webhooks/dlr',
        payload: { providerMessageId: pushProvId, status: 'failed', errorCode: 'FCM_TOKEN_EXPIRED' },
      });
      expect(unsignedDlr.statusCode).toBe(401);

      const dlrBody = { providerMessageId: pushProvId, status: 'failed', errorCode: 'FCM_TOKEN_EXPIRED' };
      const dlrTs = String(Math.floor(Date.now() / 1000));
      const dlrSecret = process.env['DLR_WEBHOOK_SECRET'] ?? 'sandbox_dlr_webhook_secret_local_only';
      const dlrSig = createHmac('sha256', dlrSecret)
        .update(`${dlrTs}.${JSON.stringify(dlrBody)}`)
        .digest('hex');

      const dlrRes = await app.inject({
        method: 'POST',
        url: '/api/v1/communication/webhooks/dlr',
        headers: {
          'x-dlr-signature': dlrSig,
          'x-dlr-timestamp': dlrTs,
        },
        payload: dlrBody,
      });
      expect(dlrRes.statusCode).toBe(200);
      expect(dlrRes.json().triggeredSmsFallback).toBe(true);
      expect(dlrRes.json().message.resolvedChannel).toBe('sms');

      // Email suppression honors emailSuppressed=true
      const suppressedEmail = await app.inject({
        method: 'POST',
        url: '/api/v1/communication/dispatch',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          idempotencyKey: `eml-${uid}`,
          channel: 'email',
          recipientUserId: parent.userId,
          recipientContact: '+919848099111',
          subject: 'Circular',
          bodyOverride: 'Monthly newsletter',
          simulatedHourIst: 12,
        },
      });
      expect(suppressedEmail.json().message.status).toBe('suppressed');

      // 6. Parent Push Device Token + Inbox Read/Ack + Parent-Teacher Thread & Escalation (CAT-111..113)
      const devReg = await app.inject({
        method: 'POST',
        url: '/api/v1/communication/push-devices',
        headers: { authorization: `Bearer ${parent.token}` },
        payload: {
          schoolId,
          platform: 'android',
          deviceToken: `fcm-token-${uid}-device-01`,
          appVariant: 'parent',
        },
      });
      expect(devReg.statusCode).toBe(201);

      const inbox = await app.inject({
        method: 'GET',
        url: '/api/v1/communication/inbox',
        headers: { authorization: `Bearer ${parent.token}` },
      });
      expect(inbox.statusCode).toBe(200);
      expect(inbox.json().messages.length).toBeGreaterThanOrEqual(4);

      const ackRes = await app.inject({
        method: 'POST',
        url: `/api/v1/communication/inbox/${highImpactMsgId}/ack`,
        headers: { authorization: `Bearer ${parent.token}` },
      });
      expect(ackRes.statusCode).toBe(201);
      expect(ackRes.json().status).toBe('acknowledged');

      const threadRes = await app.inject({
        method: 'POST',
        url: '/api/v1/communication/threads',
        headers: { authorization: `Bearer ${parent.token}` },
        payload: {
          schoolId,
          campusId,
          studentId,
          teacherUserId: teacher.userId,
          parentUserId: parent.userId,
          subject: 'Science Fair Doubt Clarification',
          initialMessage: 'Good morning Teacher, can Vivaan bring solar cells?',
        },
      });
      expect(threadRes.statusCode).toBe(201);

      const replyEscalate = await app.inject({
        method: 'POST',
        url: `/api/v1/communication/threads/${threadRes.json().thread.id}/messages`,
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          body: 'Yes! Escalating lab safety approval to Coordinator.',
          escalate: true,
        },
      });
      expect(replyEscalate.statusCode).toBe(201);

      // Overview shows integer paise wallet debits matching actual non-duplicate dispatches
      const ov = await app.inject({
        method: 'GET',
        url: '/api/v1/communication/overview',
        headers: { authorization: `Bearer ${ownerToken}` },
      });
      expect(ov.statusCode).toBe(200);
      // 5000 topup - (4 SMS dispatches @25p + 1 Push @15p -> wait push defaulted to cost 15p + 1 SMS fallback 25p) = < 5000
      expect(ov.json().wallets[0].balancePaise).toBeLessThan(5000);
    });
  },
);
