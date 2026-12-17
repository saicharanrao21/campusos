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
import { outboxEvents } from '../src/database/schema/index.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe.skipIf(!RUN_PG_TESTS)(
  'Phase 5 Student 360, Guardian Isolation, DPDP Consent Revocation, Health RBAC, Transfer, Rollover & Certificates (TST-010)',
  () => {
    let app: NestFastifyApplication;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase5-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase5-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase5-test-cookie-secret-minimum-32-chars';

      await runMigrations('up', ADMIN_URL);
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
      await appSql?.end();
    });

    it('enforces cross-family isolation, consent withdrawal revocation, nurse/principal health+safeguarding RBAC, transfer, rollover undo, and QR certificate revocation (TST-010)', async () => {
      const uid = randomUUID().slice(0, 8);

      // 1. Setup Org, School, Campus A & B, Academic Years 26-27 & 27-28, Grade 6 & 7, Sections
      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register-org',
        payload: {
          organizationName: `Godavari Schools ${uid}`,
          organizationSlug: `godavari-${uid}`,
          schoolCode: 'GOD',
          schoolName: 'Godavari Model School',
          campusCode: 'CMPA',
          campusName: 'Campus A',
          ownerName: 'Org Director',
          ownerEmail: `director-${uid}@godavari.test`,
          password: 'StrongPassword#2026',
        },
      });
      expect(reg.statusCode).toBe(201);
      const orgId = reg.json().organization.id as string;
      const ownerToken = reg.json().accessToken as string;
      const schoolId = reg.json().school.id as string;
      const campusAId = reg.json().campus.id as string;

      const cmpBRes = await app.inject({
        method: 'POST',
        url: '/api/v1/tenancy/campuses',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, code: 'CMPB', name: 'Campus B', city: 'Rajahmundry' },
      });
      const campusBId = cmpBRes.json().id as string;

      const ay1Res = await app.inject({
        method: 'POST',
        url: '/api/v1/setup/academic-years',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, name: '2026-27', startDate: '2026-06-01', endDate: '2027-04-30', isActive: true },
      });
      const ay1Id = ay1Res.json().id as string;

      const ay2Res = await app.inject({
        method: 'POST',
        url: '/api/v1/setup/academic-years',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, name: '2027-28', startDate: '2027-06-01', endDate: '2028-04-30', isActive: false },
      });
      const ay2Id = ay2Res.json().id as string;

      const g6Res = await app.inject({
        method: 'POST',
        url: '/api/v1/setup/grades',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, code: 'G6', name: 'Grade 6', sortOrder: 6 },
      });
      const g6Id = g6Res.json().id as string;

      const g7Res = await app.inject({
        method: 'POST',
        url: '/api/v1/setup/grades',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, code: 'G7', name: 'Grade 7', sortOrder: 7 },
      });
      const g7Id = g7Res.json().id as string;

      const sec6ARes = await app.inject({
        method: 'POST',
        url: '/api/v1/setup/sections',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, campusId: campusAId, academicYearId: ay1Id, gradeId: g6Id, name: '6A', capacity: 30 },
      });
      const sec6AId = sec6ARes.json().id as string;

      const sec7ARes = await app.inject({
        method: 'POST',
        url: '/api/v1/setup/sections',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, campusId: campusAId, academicYearId: ay2Id, gradeId: g7Id, name: '7A', capacity: 30 },
      });
      const sec7AId = sec7ARes.json().id as string;

      const sec6BRes = await app.inject({
        method: 'POST',
        url: '/api/v1/setup/sections',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, campusId: campusBId, academicYearId: ay1Id, gradeId: g6Id, name: '6B-WEST', capacity: 30 },
      });
      const sec6BCampusBId = sec6BRes.json().id as string;

      // 2. Admit & convert two students from different families
      const admitStudent = async (childFirst: string, childLast: string, gName: string, gPhone: string) => {
        const appRes = await app.inject({
          method: 'POST',
          url: '/api/v1/admissions/applications',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            campusId: campusAId,
            academicYearId: ay1Id,
            gradeId: g6Id,
            childFirstName: childFirst,
            childLastName: childLast,
            childDob: '2015-05-10',
            guardianName: gName,
            guardianPhone: gPhone,
            submitImmediately: true,
          },
        });
        expect(appRes.statusCode).toBe(201);
        const conv = await app.inject({
          method: 'POST',
          url: `/api/v1/admissions/applications/${appRes.json().application.id}/convert`,
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { sectionId: sec6AId, waiveDepositCheck: true },
        });
        expect(conv.statusCode).toBe(201);
        return conv.json().student.id as string;
      };

      const studentAId = await admitStudent('Rohan', 'Reddy', 'Kavitha Reddy', '9848011111');
      const studentBId = await admitStudent('Neha', 'Verma', 'Amit Verma', '9848022222');

      // 3. Invite roles: Parent A (ROLE-017), Nurse (ROLE-016), Teacher (ROLE-012), Principal (ROLE-006), Front Office (ROLE-009), Campus B Admin (ROLE-005)
      const inviteAndLogin = async (roleId: string, scopeCampusId?: string) => {
        const email = `${roleId.toLowerCase()}-${uid}@godavari.test`;
        const inv = await app.inject({
          method: 'POST',
          url: '/api/v1/tenancy/invitations',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { email, roleId, schoolId, campusId: scopeCampusId },
        });
        expect(inv.statusCode).toBe(201);
        const acc = await app.inject({
          method: 'POST',
          url: '/api/v1/tenancy/invitations/accept',
          payload: { token: inv.json().inviteToken, displayName: `${roleId} User`, password: 'StrongRolePass#2026' },
        });
        expect(acc.statusCode).toBe(201);
        const login = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          payload: { email, password: 'StrongRolePass#2026' },
        });
        return { token: login.json().accessToken as string, userId: acc.json().userId as string };
      };

      const parentA = await inviteAndLogin('ROLE-017', campusAId);
      const nurse = await inviteAndLogin('ROLE-016', campusAId);
      const teacher = await inviteAndLogin('ROLE-012', campusAId);
      const principal = await inviteAndLogin('ROLE-006', campusAId);
      const frontOffice = await inviteAndLogin('ROLE-009', campusAId);
      const campusBAdmin = await inviteAndLogin('ROLE-005', campusBId);

      // Bind Parent A user account exclusively to Student A's guardian record
      const linkParentRes = await app.inject({
        method: 'POST',
        url: `/api/v1/students/${studentAId}/guardians`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          fullName: 'Kavitha Reddy',
          phone: '9848011111',
          relationship: 'mother',
          isPrimary: true,
          linkUserId: parentA.userId,
        },
      });
      expect(linkParentRes.statusCode).toBe(201);

      // 4. TST-010 Cross-Family Negative Test: Parent A can view Student A, MUST get 403 tampering Student B ID!
      const parentOwnOverview = await app.inject({
        method: 'GET',
        url: '/api/v1/students/overview',
        headers: { authorization: `Bearer ${parentA.token}` },
      });
      expect(parentOwnOverview.statusCode).toBe(200);
      expect(parentOwnOverview.json().students.map((s: { id: string }) => s.id)).toEqual([studentAId]);

      const parentTamper360 = await app.inject({
        method: 'GET',
        url: `/api/v1/students/${studentBId}/360`,
        headers: { authorization: `Bearer ${parentA.token}` },
      });
      expect(parentTamper360.statusCode).toBe(403);

      const parentTamperHealth = await app.inject({
        method: 'GET',
        url: `/api/v1/students/${studentBId}/health`,
        headers: { authorization: `Bearer ${parentA.token}` },
      });
      expect(parentTamperHealth.statusCode).toBe(403);

      // 5. TST-010 & WFL-005: DPDP Consent Grant -> Gated Access 200 -> Withdraw -> Immediately 403!
      await app.inject({
        method: 'POST',
        url: '/api/v1/students/privacy/notices',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          version: 'v1.0',
          purpose: 'transport_alerts',
          locale: 'en',
          title: 'School Bus SMS/Push Alert Notice',
          bodyMarkdown: 'Purpose-limited consent notice for real-time bus boarding notifications.',
        },
      });

      const grantRes = await app.inject({
        method: 'POST',
        url: `/api/v1/students/${studentAId}/consents/grant`,
        headers: { authorization: `Bearer ${parentA.token}` },
        payload: { purpose: 'transport_alerts', noticeVersion: 'v1.0', evidenceMethod: 'portal_click' },
      });
      expect(grantRes.statusCode).toBe(201);

      const allowedCheck = await app.inject({
        method: 'GET',
        url: `/api/v1/students/${studentAId}/consent-gated-profile?purpose=transport_alerts`,
        headers: { authorization: `Bearer ${ownerToken}` },
      });
      expect(allowedCheck.statusCode).toBe(200);
      expect(allowedCheck.json().allowed).toBe(true);

      const withdrawRes = await app.inject({
        method: 'POST',
        url: `/api/v1/students/${studentAId}/consents/withdraw`,
        headers: { authorization: `Bearer ${parentA.token}` },
        payload: { purpose: 'transport_alerts', reason: 'No longer using school transport' },
      });
      expect(withdrawRes.statusCode).toBe(201);

      const revokedCheck = await app.inject({
        method: 'GET',
        url: `/api/v1/students/${studentAId}/consent-gated-profile?purpose=transport_alerts`,
        headers: { authorization: `Bearer ${ownerToken}` },
      });
      expect(revokedCheck.statusCode).toBe(403);

      // 6. Health & Safeguarding RBAC Isolation: Nurse writes health -> Teacher blocked 403 -> Principal writes confidential safeguarding -> Teacher excluded!
      const nurseWriteHealth = await app.inject({
        method: 'PUT',
        url: `/api/v1/students/${studentAId}/health`,
        headers: { authorization: `Bearer ${nurse.token}` },
        payload: {
          bloodGroup: 'B+',
          allergies: ['Peanuts', 'Penicillin'],
          emergencyContactName: 'Kavitha Reddy',
          emergencyContactPhone: '9848011111',
          criticalAlertFlag: true,
        },
      });
      expect(nurseWriteHealth.statusCode).toBe(200);

      const teacherReadHealth = await app.inject({
        method: 'GET',
        url: `/api/v1/students/${studentAId}/health`,
        headers: { authorization: `Bearer ${teacher.token}` },
      });
      expect(teacherReadHealth.statusCode).toBe(403);

      const safeguardingRes = await app.inject({
        method: 'POST',
        url: `/api/v1/students/${studentAId}/discipline`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: {
          category: 'safeguarding',
          severity: 'high',
          isConfidentialSafeguarding: true,
          summary: 'Confidential counseling referral with guardian awareness',
          occurredOn: '2026-07-01',
        },
      });
      expect(safeguardingRes.statusCode).toBe(201);

      const teacher360 = await app.inject({
        method: 'GET',
        url: `/api/v1/students/${studentAId}/360`,
        headers: { authorization: `Bearer ${teacher.token}` },
      });
      expect(teacher360.statusCode).toBe(200);
      expect(teacher360.json().healthRecord).toBeNull();
      expect(teacher360.json().healthAccessGranted).toBe(false);
      expect(teacher360.json().disciplineRecords).toHaveLength(0);

      const principal360 = await app.inject({
        method: 'GET',
        url: `/api/v1/students/${studentAId}/360`,
        headers: { authorization: `Bearer ${principal.token}` },
      });
      expect(principal360.statusCode).toBe(200);
      expect(principal360.json().healthRecord.bloodGroup).toBe('B+');
      expect(principal360.json().disciplineRecords).toHaveLength(1);

      // 7. QR Gate Pass & Authorized Pickup replay check
      const gpRes = await app.inject({
        method: 'POST',
        url: `/api/v1/students/${studentAId}/gate-passes`,
        headers: { authorization: `Bearer ${parentA.token}` },
        payload: { reason: 'Dental appointment', validMinutes: 60 },
      });
      expect(gpRes.statusCode).toBe(201);
      const qrToken = gpRes.json().qrToken as string;

      const gpVerify = await app.inject({
        method: 'POST',
        url: '/api/v1/students/gate-passes/verify',
        headers: { authorization: `Bearer ${frontOffice.token}` },
        payload: { qrToken },
      });
      expect(gpVerify.statusCode).toBe(201);
      expect(gpVerify.json().status).toBe('verified_exit');

      const gpReplay = await app.inject({
        method: 'POST',
        url: '/api/v1/students/gate-passes/verify',
        headers: { authorization: `Bearer ${frontOffice.token}` },
        payload: { qrToken },
      });
      expect(gpReplay.statusCode).toBe(409);

      // 8. WFL-014 Inter-Campus Transfer: Student B moves Campus A -> Campus B with bilateral approval
      const trfReq = await app.inject({
        method: 'POST',
        url: `/api/v1/students/${studentBId}/transfers`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { targetCampusId: campusBId, reason: 'Family relocated to Rajahmundry', duesCleared: true },
      });
      expect(trfReq.statusCode).toBe(201);
      const transferId = trfReq.json().id as string;

      const trfRecv = await app.inject({
        method: 'POST',
        url: `/api/v1/students/transfers/${transferId}/approve-receiving`,
        headers: { authorization: `Bearer ${campusBAdmin.token}` },
      });
      expect(trfRecv.statusCode).toBe(201);

      const trfComplete = await app.inject({
        method: 'POST',
        url: `/api/v1/students/transfers/${transferId}/complete`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { targetSectionId: sec6BCampusBId },
      });
      expect(trfComplete.statusCode).toBe(201);
      expect(trfComplete.json().status).toBe('completed');

      // Campus B Admin now sees Student B via Campus B RLS!
      const cmpBOverview = await app.inject({
        method: 'GET',
        url: '/api/v1/students/overview',
        headers: { authorization: `Bearer ${campusBAdmin.token}` },
      });
      expect(cmpBOverview.json().students.map((s: { id: string }) => s.id)).toEqual([studentBId]);

      // 9. WFL-015 Promotion Rollover Dry-Run -> Commit -> Timed Undo
      const dryRun = await app.inject({
        method: 'POST',
        url: '/api/v1/students/rollover/dry-run',
        headers: { authorization: `Bearer ${principal.token}` },
        payload: {
          schoolId,
          campusId: campusAId,
          sourceAcademicYearId: ay1Id,
          targetAcademicYearId: ay2Id,
          gradeMapping: [
            { sourceGradeId: g6Id, targetGradeId: g7Id, targetSectionId: sec7AId, action: 'promote' },
          ],
        },
      });
      expect(dryRun.statusCode).toBe(201);
      const batchId = dryRun.json().batch.id as string;
      expect(dryRun.json().batch.summaryStats.promoteCount).toBe(1);

      const commitRollover = await app.inject({
        method: 'POST',
        url: `/api/v1/students/rollover/${batchId}/commit`,
        headers: { authorization: `Bearer ${principal.token}` },
      });
      expect(commitRollover.statusCode).toBe(201);

      const promotedStu = await app.inject({
        method: 'GET',
        url: `/api/v1/students/${studentAId}/360`,
        headers: { authorization: `Bearer ${principal.token}` },
      });
      expect(promotedStu.json().student.currentGradeId).toBe(g7Id);
      expect(promotedStu.json().student.academicYearId).toBe(ay2Id);

      const undoRollover = await app.inject({
        method: 'POST',
        url: `/api/v1/students/rollover/${batchId}/undo`,
        headers: { authorization: `Bearer ${principal.token}` },
      });
      expect(undoRollover.statusCode).toBe(201);
      expect(undoRollover.json().mode).toBe('undone');

      const restoredStu = await app.inject({
        method: 'GET',
        url: `/api/v1/students/${studentAId}/360`,
        headers: { authorization: `Bearer ${principal.token}` },
      });
      expect(restoredStu.json().student.currentGradeId).toBe(g6Id);
      expect(restoredStu.json().student.academicYearId).toBe(ay1Id);

      // 10. WFL-013 Certificate Issuance (Dues Check + Public QR Verification + Revocation)
      const blockedTc = await app.inject({
        method: 'POST',
        url: `/api/v1/students/${studentAId}/certificates`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: { certificateType: 'tc', duesCleared: false },
      });
      expect(blockedTc.statusCode).toBe(409);

      const tcRes = await app.inject({
        method: 'POST',
        url: `/api/v1/students/${studentAId}/certificates`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: { certificateType: 'tc', duesCleared: true, exitReason: 'parent_transfer' },
      });
      expect(tcRes.statusCode).toBe(201);
      const certId = tcRes.json().id as string;
      const certNumber = tcRes.json().certificateNumber as string;
      const certQr = tcRes.json().qrSignatureToken as string;

      const publicVerifyOk = await app.inject({
        method: 'GET',
        url: `/api/v1/students/certificates/verify?certificateNumber=${encodeURIComponent(certNumber)}&token=${encodeURIComponent(certQr)}`,
      });
      expect(publicVerifyOk.statusCode).toBe(200);
      expect(publicVerifyOk.json().valid).toBe(true);

      const revokeRes = await app.inject({
        method: 'POST',
        url: `/api/v1/students/certificates/${certId}/revoke`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: { reason: 'Duplicate certificate cancelled before reissue' },
      });
      expect(revokeRes.statusCode).toBe(201);

      const publicVerifyRevoked = await app.inject({
        method: 'GET',
        url: `/api/v1/students/certificates/verify?certificateNumber=${encodeURIComponent(certNumber)}&token=${encodeURIComponent(certQr)}`,
      });
      expect(publicVerifyRevoked.statusCode).toBe(200);
      expect(publicVerifyRevoked.json().valid).toBe(false);
      expect(publicVerifyRevoked.json().status).toBe('revoked');

      await withTenantContext(appSql, { organizationId: orgId }, async (tx) => {
        const consentEvents = await tx
          .select()
          .from(outboxEvents)
          .where(eq(outboxEvents.eventType, 'privacy.consent.withdrawn.v1'));
        expect(consentEvents.length).toBeGreaterThanOrEqual(1);
      });
    });
  },
);
