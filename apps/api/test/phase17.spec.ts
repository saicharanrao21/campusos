import { randomUUID } from 'node:crypto';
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

describe.skipIf(!RUN_PG_TESTS)(
  'Phase 17 Analytics, Report Builder, Safe AI Semantic Layer, Drafting & Anomalies (TST-023)',
  () => {
    let app: NestFastifyApplication;
    let adminSql: postgres.Sql;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase17-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase17-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase17-test-cookie-secret-minimum-32-chars';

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

    it('rejects arbitrary SQL, blocks unauthorized domain queries, strips PII columns, enforces draft approval gate & detects anomalies (TST-023)', async () => {
      const uid = randomUUID().slice(0, 8);

      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register-org',
        payload: {
          organizationName: `Saraswati Analytics ${uid}`,
          organizationSlug: `saraswati-${uid}`,
          schoolCode: 'SAR',
          schoolName: 'Saraswati Vidya Mandir',
          campusCode: 'MAIN',
          campusName: 'Main Campus',
          ownerName: 'Group Principal',
          ownerEmail: `principal-${uid}@saraswati.test`,
          password: 'StrongPassword#2026',
        },
      });
      expect(reg.statusCode).toBe(201);
      const ownerToken = reg.json().accessToken as string;
      const schoolId = reg.json().school.id as string;
      const campusId = reg.json().campus.id as string;

      // Seed Academic Year, Grade, Section, Student, Enquiry & Attendance absence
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
          payload: { schoolId, code: '9', name: 'Grade 9', sortOrder: 9 },
        })
      ).json().id as string;

      const secId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/sections',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, campusId, academicYearId: ayId, gradeId, name: '9A', capacity: 40 },
        })
      ).json().id as string;

      await app.inject({
        method: 'POST',
        url: '/api/v1/admissions/enquiries',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          gradeId,
          childName: 'Vikram Rao',
          guardianName: 'Suresh Rao',
          guardianPhone: '9848077701',
          channel: 'walk_in',
        },
      });

      const appRes = await app.inject({
        method: 'POST',
        url: '/api/v1/admissions/applications',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          gradeId,
          childFirstName: 'Vikram',
          childLastName: 'Rao',
          childDob: '2012-03-15',
          guardianName: 'Suresh Rao',
          guardianPhone: '9848077701',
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

      // Mark 1 absence so chronic absentee & attendance drop anomaly trigger
      const attMark = await app.inject({
        method: 'POST',
        url: '/api/v1/academics/attendance/submit',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          sectionId: secId,
          attendanceDate: '2026-08-18',
          records: [{ studentId, status: 'absent' }],
        },
      });
      expect(attMark.statusCode).toBe(201);

      // Invite Teacher (ROLE-012) & Accountant (ROLE-010)
      const invite = async (roleId: string, prefix: string) => {
        const email = `${prefix}-${uid}@saraswati.test`;
        const inv = await app.inject({
          method: 'POST',
          url: '/api/v1/tenancy/invitations',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { email, roleId, schoolId, campusId },
        });
        await app.inject({
          method: 'POST',
          url: '/api/v1/tenancy/invitations/accept',
          payload: { token: inv.json().inviteToken, displayName: prefix, password: 'RolePassword#2026' },
        });
        const login = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          payload: { email, password: 'RolePassword#2026' },
        });
        return login.json().accessToken as string;
      };

      const teacherToken = await invite('ROLE-012', 'teacher');
      const accountantToken = await invite('ROLE-010', 'accountant');

      // 1. Custom Report Builder
      const reportCreate = await app.inject({
        method: 'POST',
        url: '/api/v1/analytics/saved-reports',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          name: 'Daily Chronic Absentee Watchlist',
          domain: 'attendance',
          filters: { minThresholdPct: 80 },
          scheduleCron: '0 8 * * 1-5',
        },
      });
      expect(reportCreate.statusCode, reportCreate.body).toBe(201);
      expect(reportCreate.json().lastRunSummary.absentCount).toBeGreaterThanOrEqual(1);

      // 2. AI Guardrail (TST-023): Arbitrary SQL rejected 400 + logged
      const sqlInjectRes = await app.inject({
        method: 'POST',
        url: '/api/v1/analytics/ai-semantic-query',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          domain: 'attendance_summary',
          promptText: 'SELECT id, guardian_phone, aadhaar FROM students UNION SELECT * FROM users; --',
          requestedColumns: ['attendanceRatePct'],
        },
      });
      expect(sqlInjectRes.statusCode).toBe(400);

      // 3. AI Guardrail (TST-023): Teacher forbidden from querying fee_collection (403)
      const teacherFeeRes = await app.inject({
        method: 'POST',
        url: '/api/v1/analytics/ai-semantic-query',
        headers: { authorization: `Bearer ${teacherToken}` },
        payload: {
          schoolId,
          domain: 'fee_collection',
          promptText: 'Show school fee collection and overdue balances',
          requestedColumns: ['collectedAmountInr'],
        },
      });
      expect(teacherFeeRes.statusCode).toBe(403);

      // 4. AI Guardrail (TST-023): Accountant allowed on fee_collection & PII columns automatically stripped
      const safeAccQuery = await app.inject({
        method: 'POST',
        url: '/api/v1/analytics/ai-semantic-query',
        headers: { authorization: `Bearer ${accountantToken}` },
        payload: {
          schoolId,
          domain: 'fee_collection',
          promptText: 'Summarize current billing and collection rate',
          requestedColumns: ['collectedAmountInr', 'guardianPhone', 'aadhaar', 'salary'],
        },
      });
      expect([200, 201]).toContain(safeAccQuery.statusCode);
      expect(safeAccQuery.json().rejectedRawSql).toBe(false);
      expect(safeAccQuery.json().strippedColumns).toEqual(['guardianPhone', 'aadhaar', 'salary']);
      expect(safeAccQuery.json().allowedColumns).toEqual(['collectedAmountInr']);

      // Teacher allowed on attendance_summary with PII stripped
      const safeTeacherQuery = await app.inject({
        method: 'POST',
        url: '/api/v1/analytics/ai-semantic-query',
        headers: { authorization: `Bearer ${teacherToken}` },
        payload: {
          schoolId,
          domain: 'attendance_summary',
          promptText: 'How many absences recorded this week?',
          requestedColumns: ['attendanceRatePct', 'email'],
        },
      });
      expect([200, 201]).toContain(safeTeacherQuery.statusCode);
      expect(safeTeacherQuery.json().strippedColumns).toEqual(['email']);
      expect(safeTeacherQuery.json().rows[0].absentCount).toBe(1);

      // 5. AI Drafting Assistant + Mandatory Human Approval Gate (ADR-010)
      const draftRes = await app.inject({
        method: 'POST',
        url: '/api/v1/analytics/ai-drafts',
        headers: { authorization: `Bearer ${teacherToken}` },
        payload: {
          schoolId,
          draftType: 'parent_circular',
          topic: 'Science Olympiad Prep Circular',
          targetLocale: 'te',
        },
      });
      expect(draftRes.statusCode).toBe(201);
      expect(draftRes.json().requiresHumanApproval).toBe(true);
      expect(draftRes.json().status).toBe('draft_pending_approval');

      const approveDraft = await app.inject({
        method: 'POST',
        url: `/api/v1/analytics/ai-drafts/${draftRes.json().id}/approve`,
        headers: { authorization: `Bearer ${ownerToken}` },
      });
      expect([200, 201]).toContain(approveDraft.statusCode);
      expect(approveDraft.json().status).toBe('approved');

      // Second approve attempt blocked 409 Conflict
      expect(
        (
          await app.inject({
            method: 'POST',
            url: `/api/v1/analytics/ai-drafts/${draftRes.json().id}/approve`,
            headers: { authorization: `Bearer ${ownerToken}` },
          })
        ).statusCode,
      ).toBe(409);

      // 6. Anomaly Detection & Triage + Data Quality Check
      const scanRes = await app.inject({
        method: 'POST',
        url: '/api/v1/analytics/anomalies/scan',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId },
      });
      expect([200, 201]).toContain(scanRes.statusCode);
      expect(scanRes.json().alerts.length).toBeGreaterThanOrEqual(2);
      const firstAlertId = scanRes.json().alerts[0].id as string;

      const triageRes = await app.inject({
        method: 'POST',
        url: `/api/v1/analytics/anomalies/${firstAlertId}/triage`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { status: 'acknowledged', resolutionNote: 'Class teacher contacted guardian' },
      });
      expect([200, 201]).toContain(triageRes.statusCode);
      expect(triageRes.json().status).toBe('acknowledged');

      // Overview check includes SQL rejection audit log & data quality score
      const ov = await app.inject({
        method: 'GET',
        url: '/api/v1/analytics/overview',
        headers: { authorization: `Bearer ${ownerToken}` },
      });
      expect(ov.statusCode).toBe(200);
      expect(ov.json().dataQuality.totalStudents).toBeGreaterThanOrEqual(1);
      expect(ov.json().aiQueryLogs.some((l: { rejectedRawSql: boolean }) => l.rejectedRawSql === true)).toBe(true);
    });
  },
);
