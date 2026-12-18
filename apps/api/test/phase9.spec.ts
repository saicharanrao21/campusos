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
  'Phase 9 Curriculum, Lesson Plans, CBT, Teacher Subject/Section ABAC, Moderation Approval Gate, Report Cards, NEP HPC & Re-evaluation (TST-015)',
  () => {
    let app: NestFastifyApplication;
    let adminSql: postgres.Sql;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase9-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase9-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase9-test-cookie-secret-minimum-32-chars';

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

    it('blocks Teacher (ROLE-012) from reading/writing unassigned section/subject marks & publishing unapproved moderated results, while completing full curriculum-to-HPC & CBT flow (TST-015)', async () => {
      const uid = randomUUID().slice(0, 8);

      // 1. Setup Org, School, Campus, AY, Grade 6, Section 6A & 6B, Subjects MATH & SCI, 2 Students
      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register-org',
        payload: {
          organizationName: `Narmada Vidyalaya ${uid}`,
          organizationSlug: `narmada-${uid}`,
          schoolCode: 'NRM',
          schoolName: 'Narmada Public School',
          campusCode: 'MAIN',
          campusName: 'Main Campus',
          ownerName: 'Academic Director',
          ownerEmail: `director-${uid}@narmada.test`,
          password: 'StrongPassword#2026',
        },
      });
      expect(reg.statusCode).toBe(201);
      const ownerToken = reg.json().accessToken as string;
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
          payload: { schoolId, code: '6', name: 'Grade 6', sortOrder: 6 },
        })
      ).json().id as string;

      const sec6AId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/sections',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, campusId, academicYearId: ayId, gradeId, name: '6A', capacity: 40 },
        })
      ).json().id as string;

      const sec6BId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/sections',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, campusId, academicYearId: ayId, gradeId, name: '6B', capacity: 40 },
        })
      ).json().id as string;

      const mathId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/subjects',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, code: 'MATH', name: 'Mathematics', subjectType: 'core' },
        })
      ).json().id as string;

      const sciId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/subjects',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, code: 'SCI', name: 'Science', subjectType: 'core' },
        })
      ).json().id as string;

      const admitInSection = async (first: string, secId: string, phone: string) => {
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
            childDob: '2015-05-12',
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

      const stu6AId = await admitInSection('Ananya', sec6AId, '9848022201');
      const stu6BId = await admitInSection('Rohan', sec6BId, '9848022202');

      const inviteStaff = async (roleId: string, suffix: string) => {
        const email = `${suffix}-${uid}@narmada.test`;
        const inv = await app.inject({
          method: 'POST',
          url: '/api/v1/tenancy/invitations',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { email, roleId, schoolId, campusId },
        });
        expect(inv.statusCode, inv.body).toBe(201);
        const acc = await app.inject({
          method: 'POST',
          url: '/api/v1/tenancy/invitations/accept',
          payload: { token: inv.json().inviteToken, displayName: suffix, password: 'StaffStrong#2026' },
        });
        expect(acc.statusCode, acc.body).toBe(201);
        const log = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          payload: { email, password: 'StaffStrong#2026' },
        });
        expect(log.statusCode, log.body).toBe(201);
        return { userId: acc.json().userId as string, token: log.json().accessToken as string };
      };

      const teacherMathA = await inviteStaff('ROLE-012', 'teacher-math-6a');
      const teacherSciB = await inviteStaff('ROLE-012', 'teacher-sci-6b');
      const principal = await inviteStaff('ROLE-006', 'principal');
      const parentA = await inviteStaff('ROLE-017', 'parent-ananya');
      const studentA = await inviteStaff('ROLE-018', 'student-ananya');

      // Link Parent A & Student A user accounts exclusively to Ananya (stu6AId)
      const linkParentRes = await app.inject({
        method: 'POST',
        url: `/api/v1/students/${stu6AId}/guardians`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          fullName: 'Ananya Parent',
          phone: '9848022201',
          relationship: 'mother',
          isPrimary: true,
          linkUserId: parentA.userId,
        },
      });
      expect(linkParentRes.statusCode).toBe(201);

      await withTenantContext(adminSql, { isPlatformAdmin: true }, async (tx) => {
        await tx.update(students).set({ userId: studentA.userId }).where(eq(students.id, stu6AId));
      });

      // Allocate Teacher Math -> (6A, MATH) ONLY; Teacher Sci -> (6B, SCI) ONLY
      await app.inject({
        method: 'PUT',
        url: '/api/v1/academics/allocations',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          sectionId: sec6AId,
          subjectId: mathId,
          teacherUserId: teacherMathA.userId,
          isClassTeacher: true,
          weeklyPeriods: 5,
        },
      });
      await app.inject({
        method: 'PUT',
        url: '/api/v1/academics/allocations',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          sectionId: sec6BId,
          subjectId: sciId,
          teacherUserId: teacherSciB.userId,
          isClassTeacher: true,
          weeklyPeriods: 5,
        },
      });

      // 2. Curriculum Outcome (CAT-043) -> Lesson Plan submit & approve (CAT-044)
      const outcomeRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/curriculum/outcomes',
        headers: { authorization: `Bearer ${principal.token}` },
        payload: {
          schoolId,
          gradeId,
          subjectId: mathId,
          code: `CBSE-G6-M01-${uid}`,
          title: 'Solve linear equations with integer coefficients',
          competencyDomain: 'Mathematical Reasoning',
          bloomLevel: 'apply',
        },
      });
      expect(outcomeRes.statusCode, outcomeRes.body).toBe(201);
      const outcomeId = outcomeRes.json().id as string;

      const lpRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/lesson-plans',
        headers: { authorization: `Bearer ${teacherMathA.token}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          sectionId: sec6AId,
          subjectId: mathId,
          unitTitle: 'Algebraic Foundations',
          objectives: 'Students balance equations using concrete manipulatives.',
          outcomeIds: [outcomeId],
          plannedDate: '2026-07-10',
          submitForApproval: true,
        },
      });
      expect(lpRes.statusCode, lpRes.body).toBe(201);
      expect(lpRes.json().status).toBe('submitted');

      const approveLp = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/lesson-plans/${lpRes.json().id}/review`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: { decision: 'approved', reviewNotes: 'Aligned to CBSE competency framework' },
      });
      expect(approveLp.statusCode).toBe(201);
      expect(approveLp.json().status).toBe('approved');

      // 3. Homework publish -> Student submit -> Teacher grade (CAT-052) + Syllabus (CAT-053) + Intervention (CAT-054)
      const hwRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/homework',
        headers: { authorization: `Bearer ${teacherMathA.token}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          sectionId: sec6AId,
          subjectId: mathId,
          title: 'Linear Equations Worksheet #1',
          instructions: 'Solve exercises 1-10 in notebook and upload notes.',
          dueAt: '2026-07-15T12:00:00.000Z',
          maxMarks: 20,
          rubric: [{ criterion: 'Step clarity', maxPoints: 10 }],
        },
      });
      expect(hwRes.statusCode).toBe(201);

      const hwSub = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/homework/${hwRes.json().id}/submit`,
        headers: { authorization: `Bearer ${studentA.token}` },
        payload: { studentId: stu6AId, submissionText: 'Completed all 10 equations.' },
      });
      expect(hwSub.statusCode).toBe(201);

      const hwGrade = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/homework/submissions/${hwSub.json().id}/grade`,
        headers: { authorization: `Bearer ${teacherMathA.token}` },
        payload: { score: 18, feedback: 'Very clear algebraic balancing!' },
      });
      expect(hwGrade.statusCode).toBe(201);
      expect(hwGrade.json().status).toBe('graded');

      const sylRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/syllabus-progress',
        headers: { authorization: `Bearer ${teacherMathA.token}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          sectionId: sec6AId,
          subjectId: mathId,
          unitName: 'Unit 1: Whole & Integers',
          completionPct: 80,
          diarySummary: 'Completed distributive property drills.',
        },
      });
      expect(sylRes.statusCode).toBe(201);

      const intvRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/interventions',
        headers: { authorization: `Bearer ${teacherMathA.token}` },
        payload: {
          schoolId,
          campusId,
          studentId: stu6AId,
          subjectId: mathId,
          outcomeId,
          interventionType: 'enrichment',
          actionPlan: 'Olympiad geometry circle weekly problem set',
        },
      });
      expect(intvRes.statusCode).toBe(201);

      // 4. Exam Term, Exam, Schedules (MATH + SCI) & Question Bank + CBT (CAT-055, CAT-056, CAT-057)
      const termRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/terms',
        headers: { authorization: `Bearer ${principal.token}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          name: 'Term 1 Assessment',
          code: 'T1',
          startDate: '2026-09-01',
          endDate: '2026-09-25',
        },
      });
      expect(termRes.statusCode).toBe(201);

      const examRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams',
        headers: { authorization: `Bearer ${principal.token}` },
        payload: {
          schoolId,
          campusId,
          examTermId: termRes.json().id,
          academicYearId: ayId,
          name: 'Half Yearly Examination 2026',
          examType: 'mid_term',
        },
      });
      expect(examRes.statusCode).toBe(201);
      const examId = examRes.json().id as string;

      const mathSchedRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/schedules',
        headers: { authorization: `Bearer ${principal.token}` },
        payload: {
          schoolId,
          campusId,
          examId,
          gradeId,
          subjectId: mathId,
          examDate: '2026-09-10',
          startTime: '09:00',
          endTime: '11:00',
          maxMarks: 100,
          passMarks: 33,
        },
      });
      expect(mathSchedRes.statusCode).toBe(201);
      const mathSchedId = mathSchedRes.json().id as string;

      const sciSchedRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/schedules',
        headers: { authorization: `Bearer ${principal.token}` },
        payload: {
          schoolId,
          campusId,
          examId,
          gradeId,
          subjectId: sciId,
          examDate: '2026-09-12',
          startTime: '09:00',
          endTime: '11:00',
          maxMarks: 100,
          passMarks: 33,
        },
      });
      expect(sciSchedRes.statusCode).toBe(201);
      const sciSchedId = sciSchedRes.json().id as string;

      const bankRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/question-banks',
        headers: { authorization: `Bearer ${teacherMathA.token}` },
        payload: {
          schoolId,
          gradeId,
          subjectId: mathId,
          name: 'Grade 6 Math Half-Yearly Bank',
          blueprint: { easyCount: 1, mediumCount: 1, hardCount: 0, totalMarks: 10 },
        },
      });
      expect(bankRes.statusCode).toBe(201);
      const bankId = bankRes.json().id as string;

      const q1 = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/question-banks/${bankId}/questions`,
        headers: { authorization: `Bearer ${teacherMathA.token}` },
        payload: {
          outcomeId,
          questionType: 'mcq',
          prompt: 'If 2x + 4 = 12, what is x?',
          options: ['2', '4', '6', '8'],
          correctOptionIndex: 1,
          marks: 5,
          difficulty: 'easy',
        },
      });
      expect(q1.statusCode).toBe(201);

      const q2 = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/question-banks/${bankId}/questions`,
        headers: { authorization: `Bearer ${teacherMathA.token}` },
        payload: {
          outcomeId,
          questionType: 'mcq',
          prompt: 'What is the prime factorization of 18?',
          options: ['2 x 3 x 3', '2 x 9', '3 x 6', '1 x 18'],
          correctOptionIndex: 0,
          marks: 5,
          difficulty: 'medium',
        },
      });
      expect(q2.statusCode).toBe(201);

      const bpRes = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/question-banks/${bankId}/generate-blueprint`,
        headers: { authorization: `Bearer ${teacherMathA.token}` },
      });
      expect(bpRes.statusCode).toBe(201);
      expect(bpRes.json().totalSelectedMarks).toBe(10);

      // Student A takes CBT exam & autosaves -> submits -> auto-graded 10/10
      const cbtStart = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/cbt/start',
        headers: { authorization: `Bearer ${studentA.token}` },
        payload: { examScheduleId: mathSchedId, questionBankId: bankId, studentId: stu6AId, durationMinutes: 45 },
      });
      expect(cbtStart.statusCode).toBe(201);
      const attemptId = cbtStart.json().id as string;

      const cbtSave = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/cbt/${attemptId}/autosave`,
        headers: { authorization: `Bearer ${studentA.token}` },
        payload: { answers: { [q1.json().id]: 1 } },
      });
      expect(cbtSave.statusCode).toBe(201);

      const cbtSubmit = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/cbt/${attemptId}/submit`,
        headers: { authorization: `Bearer ${studentA.token}` },
        payload: { answers: { [q2.json().id]: 0 } },
      });
      expect(cbtSubmit.statusCode).toBe(201);
      expect(cbtSubmit.json().autoScore).toBe(10);
      expect(cbtSubmit.json().status).toBe('submitted');

      // Autosaving after submission MUST fail with 409 Conflict!
      const cbtLocked = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/cbt/${attemptId}/autosave`,
        headers: { authorization: `Bearer ${studentA.token}` },
        payload: { answers: { [q1.json().id]: 0 } },
      });
      expect(cbtLocked.statusCode).toBe(409);

      // 5. Marks Entry + Rubric (CAT-058, CAT-059)
      const save6AMath = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/marks',
        headers: { authorization: `Bearer ${teacherMathA.token}` },
        payload: {
          examId,
          examScheduleId: mathSchedId,
          sectionId: sec6AId,
          entries: [
            {
              studentId: stu6AId,
              rawMarks: 82,
              isAbsent: false,
              rubricScores: { 'Mathematical Reasoning': 'Exemplary' },
              remarks: 'Strong step derivations',
            },
          ],
        },
      });
      expect(save6AMath.statusCode, save6AMath.body).toBe(201);
      const stu6AMarkId = save6AMath.json()[0].id as string;

      // Teacher Sci (allocated ONLY 6B/SCI) enters marks for Rohan in 6B Science
      const save6BSci = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/marks',
        headers: { authorization: `Bearer ${teacherSciB.token}` },
        payload: {
          examId,
          examScheduleId: sciSchedId,
          sectionId: sec6BId,
          entries: [{ studentId: stu6BId, rawMarks: 74, isAbsent: false }],
        },
      });
      expect(save6BSci.statusCode).toBe(201);

      // 6. CRITICAL NEGATIVE TEST TST-015(A): Teacher Math (6A/MATH) CANNOT read OR write unassigned section/subject marks!
      const forbiddenWrite6B = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/marks',
        headers: { authorization: `Bearer ${teacherMathA.token}` },
        payload: {
          examId,
          examScheduleId: sciSchedId,
          sectionId: sec6BId,
          entries: [{ studentId: stu6BId, rawMarks: 99, isAbsent: false }],
        },
      });
      expect(forbiddenWrite6B.statusCode).toBe(403);

      const forbiddenRead6B = await app.inject({
        method: 'GET',
        url: `/api/v1/exams/marks?examScheduleId=${sciSchedId}&sectionId=${sec6BId}`,
        headers: { authorization: `Bearer ${teacherMathA.token}` },
      });
      expect(forbiddenRead6B.statusCode).toBe(403);

      const teacherOverview = await app.inject({
        method: 'GET',
        url: '/api/v1/exams/overview',
        headers: { authorization: `Bearer ${teacherMathA.token}` },
      });
      expect(teacherOverview.statusCode).toBe(200);
      const visibleMarks = teacherOverview.json().marksEntries as { studentId: string }[];
      expect(visibleMarks.some((m) => m.studentId === stu6AId)).toBe(true);
      expect(visibleMarks.some((m) => m.studentId === stu6BId)).toBe(false);

      // 7. CRITICAL NEGATIVE TEST TST-015(B): Teacher CANNOT publish, AND even Principal CANNOT publish unapproved moderated results!
      const teacherPublishAttempt = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/${examId}/publish`,
        headers: { authorization: `Bearer ${teacherMathA.token}` },
        payload: { includeHpc: true },
      });
      expect(teacherPublishAttempt.statusCode).toBe(403);

      // Principal applies +3 grace marks moderation -> status = moderation_applied (NOT moderation_approved!)
      const modApply = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/${examId}/moderation`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: {
          strategy: 'grace_marks',
          deltaValue: 3,
          rationale: 'Question #4 ambiguity grace adjustment across cohort',
        },
      });
      expect(modApply.statusCode).toBe(201);
      expect(modApply.json().exam.moderationStatus).toBe('moderation_applied');

      // Attempting publish BEFORE moderation approval MUST return 409 Conflict!
      const unapprovedPublish = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/${examId}/publish`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: { includeHpc: true },
      });
      expect(unapprovedPublish.statusCode).toBe(409);

      // Principal explicitly approves moderation -> then publishes Report Card + NEP 2020 HPC!
      const modApprove = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/${examId}/moderation/approve`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: { approvalNotes: 'Board moderation committee verified +3 delta' },
      });
      expect(modApprove.statusCode).toBe(201);
      expect(modApprove.json().moderationStatus).toBe('moderation_approved');

      const pubRes = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/${examId}/publish`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: { includeHpc: true },
      });
      expect(pubRes.statusCode, pubRes.body).toBe(201);
      const cards = pubRes.json().reportCards as { cardType: string; studentId: string; overallPercentageBp: number; verificationToken: string }[];
      const stu6AAcad = cards.find((c) => c.studentId === stu6AId && c.cardType === 'academic_report');
      const stu6AHpc = cards.find((c) => c.studentId === stu6AId && c.cardType === 'hpc_nep2020');
      expect(stu6AAcad?.overallPercentageBp).toBe(8500); // (82 + 3) / 100 = 85.00%
      expect(stu6AHpc).toBeTruthy();

      // Verify Admit Card issuance (CAT-063) & public QR verification for Admit Card + Report Card
      const admitRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/admit-cards/issue',
        headers: { authorization: `Bearer ${principal.token}` },
        payload: { examId, sectionId: sec6AId, rollPrefix: 'NRM26' },
      });
      expect(admitRes.statusCode).toBe(201);
      expect(admitRes.json().length).toBe(1);
      const qrToken = admitRes.json()[0].verificationToken as string;

      const qrVerify = await app.inject({
        method: 'GET',
        url: `/api/v1/exams/verify/${qrToken}`,
      });
      expect(qrVerify.statusCode).toBe(200);
      expect(qrVerify.json().valid).toBe(true);
      expect(qrVerify.json().kind).toBe('admit_card');

      // 8. Parent Portal View & Re-evaluation Flow (CAT-064) -> updates marks & report card %
      const parentPortal = await app.inject({
        method: 'GET',
        url: '/api/v1/exams/portal',
        headers: { authorization: `Bearer ${parentA.token}` },
      });
      expect(parentPortal.statusCode).toBe(200);
      expect(parentPortal.json().reportCards.length).toBe(2);

      const reevalReq = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/reevaluations',
        headers: { authorization: `Bearer ${parentA.token}` },
        payload: {
          marksEntryId: stu6AMarkId,
          reason: 'Section B question #7 partial working marks missed in total',
        },
      });
      expect(reevalReq.statusCode).toBe(201);

      const reevalDecide = await app.inject({
        method: 'POST',
        url: `/api/v1/exams/reevaluations/${reevalReq.json().id}/decide`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: {
          decision: 'approved',
          revisedMarks: 90,
          decisionNotes: 'Verified 5 additional method marks awarded',
        },
      });
      expect(reevalDecide.statusCode).toBe(201);
      expect(reevalDecide.json().status).toBe('approved');
      expect(reevalDecide.json().revisedMarks).toBe(90);

      const portalAfter = await app.inject({
        method: 'GET',
        url: '/api/v1/exams/portal',
        headers: { authorization: `Bearer ${parentA.token}` },
      });
      const updatedAcad = (portalAfter.json().reportCards as { cardType: string; overallPercentageBp: number }[]).find(
        (c) => c.cardType === 'academic_report',
      );
      expect(updatedAcad?.overallPercentageBp).toBe(9000);
    });
  },
);
