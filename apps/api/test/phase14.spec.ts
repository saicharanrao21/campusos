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
import { students } from '../src/database/schema/index.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe.skipIf(!RUN_PG_TESTS)(
  'Phase 14 LMS, Window-Locked Assessments, Student Submission Isolation, Principal Dashboard, Public Microsite & Localization (TST-020)',
  () => {
    let app: NestFastifyApplication;
    let adminSql: postgres.Sql;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase14-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase14-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase14-test-cookie-secret-minimum-32-chars';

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

    it('blocks Student (ROLE-018) from submitting after assessment window lock or viewing peer submissions, while powering Principal dashboard, Public microsite & localization (TST-020)', async () => {
      const uid = randomUUID().slice(0, 8);
      const orgSlug = `nalanda-${uid}`;
      const schoolCode = 'NLD';

      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register-org',
        payload: {
          organizationName: `Nalanda Academy ${uid}`,
          organizationSlug: orgSlug,
          schoolCode,
          schoolName: 'Nalanda International School',
          campusCode: 'MAIN',
          campusName: 'Main Campus',
          ownerName: 'Founder Director',
          ownerEmail: `founder-${uid}@nalanda.test`,
          password: 'StrongPassword#2026',
        },
      });
      expect(reg.statusCode).toBe(201);
      const ownerToken = reg.json().accessToken as string;
      const orgId = reg.json().organization.id as string;
      const schoolId = reg.json().school.id as string;
      const campusId = reg.json().campus.id as string;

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
      const subId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/subjects',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, code: `SCI-${uid}`, name: 'Integrated Science' },
        })
      ).json().id as string;

      const admit = async (first: string, phone: string) => {
        const appRes = await app.inject({
          method: 'POST',
          url: '/api/v1/admissions/applications',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            campusId,
            academicYearId: ayId,
            gradeId,
            childFirstName: first,
            childLastName: 'Learner',
            childDob: '2012-03-15',
            guardianName: `${first} Parent`,
            guardianPhone: phone,
            submitImmediately: true,
          },
        });
        const conv = await app.inject({
          method: 'POST',
          url: `/api/v1/admissions/applications/${appRes.json().application.id}/convert`,
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { sectionId: secId, waiveDepositCheck: true },
        });
        return conv.json().student.id as string;
      };

      const stuAId = await admit('Vikram', '9848077701');
      const stuBId = await admit('Meera', '9848077702');

      const invite = async (roleId: string, prefix: string) => {
        const email = `${prefix}-${uid}@nalanda.test`;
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
      const principal = await invite('ROLE-006', 'principal');
      const studentA = await invite('ROLE-018', 'student-a');
      const studentB = await invite('ROLE-018', 'student-b');

      await withTenantContext(appSql, { organizationId: orgId, schoolId, campusId }, async (tx) => {
        await tx.update(students).set({ userId: studentA.userId }).where(eq(students.id, stuAId));
        await tx.update(students).set({ userId: studentB.userId }).where(eq(students.id, stuBId));
      });

      // 1. Course -> Unit -> Resource -> Live Class -> Discussion Moderation
      const courseRes = await app.inject({
        method: 'POST',
        url: '/api/v1/lms/courses',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          gradeId,
          subjectId: subId,
          sectionId: secId,
          title: 'Physics & Motion Term 1',
          description: 'Kinematics and Optics LMS workspace',
        },
      });
      expect(courseRes.statusCode).toBe(201);
      const courseId = courseRes.json().id as string;

      const unitRes = await app.inject({
        method: 'POST',
        url: '/api/v1/lms/units',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: { courseId, unitOrder: 1, title: 'Unit 1: Laws of Motion', summary: 'Newton laws & inertia' },
      });
      expect(unitRes.statusCode).toBe(201);

      const resRes = await app.inject({
        method: 'POST',
        url: '/api/v1/lms/resources',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          courseId,
          unitId: unitRes.json().id,
          title: 'Newton Laws Notes PDF',
          resourceType: 'pdf',
          url: 'https://cdn.campusos.local/notes/newton-laws.pdf',
          durationMinutes: 20,
        },
      });
      expect(resRes.statusCode).toBe(201);

      const liveRes = await app.inject({
        method: 'POST',
        url: '/api/v1/lms/live-sessions',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          courseId,
          title: 'Live Optics Doubt Clearing Session',
          provider: 'internal_room',
          scheduledAt: new Date(Date.now() + 86_400_000).toISOString(),
          durationMinutes: 45,
          joinUrl: `https://meet.campusos.local/room/${uid}`,
        },
      });
      expect(liveRes.statusCode).toBe(201);

      // 2. Assignment + Student Ownership Isolation + Window Lock (TST-020)
      const assignRes = await app.inject({
        method: 'POST',
        url: '/api/v1/lms/assignments',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          courseId,
          title: 'Inertia Experiment Report',
          instructions: 'Submit short observation note',
          maxMarks: 25,
          dueAt: new Date(Date.now() + 3_600_000).toISOString(),
          allowLateSubmission: false,
          isWindowLocked: false,
        },
      });
      expect(assignRes.statusCode).toBe(201);
      const assignId = assignRes.json().id as string;

      const subARes = await app.inject({
        method: 'POST',
        url: `/api/v1/lms/assignments/${assignId}/submissions`,
        headers: { authorization: `Bearer ${studentA.token}` },
        payload: { studentId: stuAId, contentText: 'Observed coin drops vertically into glass tumbler.' },
      });
      expect(subARes.statusCode).toBe(201);
      const subAId = subARes.json().id as string;

      // Student B CANNOT view Student A's submission (TST-020)
      expect(
        (
          await app.inject({
            method: 'GET',
            url: `/api/v1/lms/submissions/${subAId}`,
            headers: { authorization: `Bearer ${studentB.token}` },
          })
        ).statusCode,
      ).toBe(403);

      expect(
        (
          await app.inject({
            method: 'GET',
            url: `/api/v1/lms/assignments/${assignId}/submissions?studentId=${stuAId}`,
            headers: { authorization: `Bearer ${studentB.token}` },
          })
        ).statusCode,
      ).toBe(403);

      // Student B CANNOT submit impersonating Student A
      expect(
        (
          await app.inject({
            method: 'POST',
            url: `/api/v1/lms/assignments/${assignId}/submissions`,
            headers: { authorization: `Bearer ${studentB.token}` },
            payload: { studentId: stuAId, contentText: 'Impersonated submission' },
          })
        ).statusCode,
      ).toBe(403);

      // Teacher locks assignment window -> Student B gets 409 Conflict
      await app.inject({
        method: 'POST',
        url: `/api/v1/lms/assignments/${assignId}/window-lock`,
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: { isWindowLocked: true },
      });
      const lockedAssignAttempt = await app.inject({
        method: 'POST',
        url: `/api/v1/lms/assignments/${assignId}/submissions`,
        headers: { authorization: `Bearer ${studentB.token}` },
        payload: { studentId: stuBId, contentText: 'Late locked attempt' },
      });
      expect(lockedAssignAttempt.statusCode).toBe(409);

      // 3. Quiz + Auto-scoring + Window-Lock Post-Close Rejection + Peer Isolation (TST-020)
      const quizRes = await app.inject({
        method: 'POST',
        url: '/api/v1/lms/quizzes',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          courseId,
          title: 'Kinematics Quick Quiz',
          opensAt: new Date(Date.now() - 600_000).toISOString(),
          closesAt: new Date(Date.now() + 3_600_000).toISOString(),
          isWindowLocked: false,
          durationMinutes: 20,
          questions: [
            {
              prompt: 'SI unit of Force is?',
              options: ['Joule', 'Newton', 'Watt', 'Pascal'],
              correctOptionIndex: 1,
              marks: 5,
            },
          ],
        },
      });
      expect(quizRes.statusCode).toBe(201);
      const quizId = quizRes.json().id as string;
      const qId = quizRes.json().questions[0].id as string;

      const quizSubA = await app.inject({
        method: 'POST',
        url: `/api/v1/lms/quizzes/${quizId}/submissions`,
        headers: { authorization: `Bearer ${studentA.token}` },
        payload: { studentId: stuAId, answers: { [qId]: 1 } },
      });
      expect(quizSubA.statusCode).toBe(201);
      expect(quizSubA.json().autoScore).toBe(5);

      // Student B cannot inspect Student A's quiz submission -> 403
      expect(
        (
          await app.inject({
            method: 'GET',
            url: `/api/v1/lms/quiz-submissions/${quizSubA.json().id}`,
            headers: { authorization: `Bearer ${studentB.token}` },
          })
        ).statusCode,
      ).toBe(403);

      // Window lock quiz -> Student B submission blocked with 409 Conflict (TST-020)
      await app.inject({
        method: 'POST',
        url: `/api/v1/lms/quizzes/${quizId}/window-lock`,
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: { isWindowLocked: true },
      });
      const lockedQuizAttempt = await app.inject({
        method: 'POST',
        url: `/api/v1/lms/quizzes/${quizId}/submissions`,
        headers: { authorization: `Bearer ${studentB.token}` },
        payload: { studentId: stuBId, answers: { [qId]: 1 } },
      });
      expect(lockedQuizAttempt.statusCode).toBe(409);

      // Expired window also blocks with 409 Conflict
      const expiredQuizRes = await app.inject({
        method: 'POST',
        url: '/api/v1/lms/quizzes',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          courseId,
          title: 'Expired Window Quiz',
          opensAt: new Date(Date.now() - 7_200_000).toISOString(),
          closesAt: new Date(Date.now() - 3_600_000).toISOString(),
          isWindowLocked: false,
          durationMinutes: 15,
          questions: [{ prompt: 'g equals?', options: ['9.8 m/s^2', '1 m/s^2'], correctOptionIndex: 0, marks: 2 }],
        },
      });
      expect(expiredQuizRes.statusCode).toBe(201);
      const eqId = expiredQuizRes.json().questions[0].id as string;
      const expiredAttempt = await app.inject({
        method: 'POST',
        url: `/api/v1/lms/quizzes/${expiredQuizRes.json().id}/submissions`,
        headers: { authorization: `Bearer ${studentA.token}` },
        payload: { studentId: stuAId, answers: { [eqId]: 0 } },
      });
      expect(expiredAttempt.statusCode).toBe(409);

      // 4. Portfolio + Discussion Moderation + Principal Executive Dashboard (CAT-126)
      const portRes = await app.inject({
        method: 'POST',
        url: '/api/v1/lms/portfolios',
        headers: { authorization: `Bearer ${studentA.token}` },
        payload: {
          studentId: stuAId,
          courseId,
          title: 'Periscope Lab Project',
          artifactType: 'project',
          reflectionText: 'Built 45-degree mirror periscope',
        },
      });
      expect(portRes.statusCode).toBe(201);

      const discRes = await app.inject({
        method: 'POST',
        url: '/api/v1/lms/discussions',
        headers: { authorization: `Bearer ${studentA.token}` },
        payload: { courseId, title: 'Doubt on Inertia', body: 'Why does mass increase inertia?' },
      });
      expect(discRes.statusCode).toBe(201);

      const modRes = await app.inject({
        method: 'POST',
        url: `/api/v1/lms/discussions/${discRes.json().id}/moderate`,
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: { isPinned: true, isLocked: true },
      });
      expect(modRes.statusCode).toBe(201);
      expect(modRes.json().isPinned).toBe(true);

      const priDash = await app.inject({
        method: 'GET',
        url: '/api/v1/lms/principal-dashboard',
        headers: { authorization: `Bearer ${principal.token}` },
      });
      expect(priDash.statusCode).toBe(200);
      expect(priDash.json().totalStudents).toBeGreaterThanOrEqual(2);
      expect(priDash.json().activeLmsCourses).toBeGreaterThanOrEqual(1);
      expect(priDash.json().lmsSubmissionsCount).toBeGreaterThanOrEqual(1);

      // Teacher blocked from Principal executive dashboard
      expect(
        (
          await app.inject({
            method: 'GET',
            url: '/api/v1/lms/principal-dashboard',
            headers: { authorization: `Bearer ${teacher.token}` },
          })
        ).statusCode,
      ).toBe(403);

      // 5. Public School Microsite & Live Enquiry + Locale Preference (CAT-128, CAT-129)
      const siteRes = await app.inject({
        method: 'GET',
        url: `/api/v1/lms/public-site?orgSlug=${orgSlug}&schoolCode=${schoolCode}`,
      });
      expect(siteRes.statusCode).toBe(200);
      expect(siteRes.json().schoolName).toBe('Nalanda International School');
      expect(siteRes.json().featuredCourses).toContain('Physics & Motion Term 1');

      const pubEnq = await app.inject({
        method: 'POST',
        url: '/api/v1/lms/public-site/enquiry',
        payload: {
          organizationSlug: orgSlug,
          schoolCode,
          campusId,
          childName: 'Kiran Prospect',
          parentName: 'Venkat Rao',
          parentPhone: '9848012345',
          notes: 'Interested in Grade 9 STEM stream',
        },
      });
      expect(pubEnq.statusCode).toBe(201);
      expect(pubEnq.json().utmSource).toBe('public_microsite');

      const locRes = await app.inject({
        method: 'PATCH',
        url: '/api/v1/lms/locale-preference',
        headers: { authorization: `Bearer ${studentA.token}` },
        payload: { preferredLocale: 'te' },
      });
      expect(locRes.statusCode).toBe(200);
      expect(locRes.json().preferredLocale).toBe('te');
    });
  },
);
