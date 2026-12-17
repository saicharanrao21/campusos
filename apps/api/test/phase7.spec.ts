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
  'Phase 7 Attendance, Timetable, Teacher ABAC, Offline Idempotent Sync & Server-Correction Protection (TST-012)',
  () => {
    let app: NestFastifyApplication;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase7-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase7-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase7-test-cookie-secret-minimum-32-chars';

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

    it('enforces timetable conflict checks, teacher section ABAC, deterministic offline sync, absent alert hooks, and never overwrites server corrections (TST-012)', async () => {
      const uid = randomUUID().slice(0, 8);

      // 1. Provision org, school, campus, AY, grade, 2 sections (6A & 6B), subject, and 2 students
      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register-org',
        payload: {
          organizationName: `Penna Academy ${uid}`,
          organizationSlug: `penna-${uid}`,
          schoolCode: 'PEN',
          schoolName: 'Penna Valley School',
          campusCode: 'MAIN',
          campusName: 'Main Campus',
          ownerName: 'Principal Rao',
          ownerEmail: `principal-${uid}@penna.test`,
          password: 'StrongPassword#2026',
        },
      });
      expect(reg.statusCode).toBe(201);
      const orgId = reg.json().organization.id as string;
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

      const subjId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/subjects',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, code: 'MATH', name: 'Mathematics', subjectType: 'core' },
        })
      ).json().id as string;

      const admitInSection = async (name: string, secId: string, phone: string) => {
        const appRes = await app.inject({
          method: 'POST',
          url: '/api/v1/admissions/applications',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            campusId,
            academicYearId: ayId,
            gradeId,
            childFirstName: name,
            childLastName: 'Student',
            childDob: '2015-04-04',
            guardianName: `${name} Guardian`,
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

      const stu6AId = await admitInSection('Asha', sec6AId, '9848011101');
      const stu6BId = await admitInSection('Bala', sec6BId, '9848011102');

      // 2. Invite Teacher A (ROLE-012 allocated strictly to 6A!), Teacher B (ROLE-012 allocated to 6B), Principal (ROLE-006)
      const inviteStaff = async (roleId: string, suffix: string) => {
        const email = `${suffix}-${uid}@penna.test`;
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

      const teacherA = await inviteStaff('ROLE-012', 'teacherA');
      const teacherB = await inviteStaff('ROLE-012', 'teacherB');
      const principal = await inviteStaff('ROLE-006', 'school-principal');

      // Allocate Teacher A -> Section 6A ONLY; configure Period 1 & generate timetable
      await app.inject({
        method: 'PUT',
        url: '/api/v1/academics/allocations',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          sectionId: sec6AId,
          subjectId: subjId,
          teacherUserId: teacherA.userId,
          isClassTeacher: true,
          weeklyPeriods: 2,
        },
      });

      const periodRes = await app.inject({
        method: 'PUT',
        url: '/api/v1/academics/timetable/periods',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          periodOrder: 1,
          name: 'Period 1',
          startTime: '09:00',
          endTime: '09:45',
        },
      });
      const periodId = periodRes.json().id as string;

      const genRes = await app.inject({
        method: 'POST',
        url: '/api/v1/academics/timetable/auto-generate',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, campusId, academicYearId: ayId, sectionId: sec6AId, publishImmediately: true },
      });
      expect(genRes.statusCode).toBe(201);
      expect(genRes.json().createdCount).toBe(2);
      const day1EntryId = genRes.json().entries[0].id as string;

      // Double-booking negative check: Teacher A cannot ALSO be scheduled Day 1 Period 1 in Section 6B!
      const clashEntry = await app.inject({
        method: 'POST',
        url: '/api/v1/academics/timetable/entries',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          sectionId: sec6BId,
          dayOfWeek: 1,
          periodId,
          subjectId: subjId,
          teacherUserId: teacherA.userId,
        },
      });
      expect(clashEntry.statusCode).toBe(409);

      // Substitution succeeds for Teacher B who is free on Day 1 Period 1!
      const subsRes = await app.inject({
        method: 'POST',
        url: '/api/v1/academics/substitutions',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          timetableEntryId: day1EntryId,
          substitutionDate: '2026-07-15',
          substituteTeacherUserId: teacherB.userId,
          reason: 'Math Olympiad seminar cover',
        },
      });
      expect(subsRes.statusCode).toBe(201);

      // 3. Teacher Section ABAC Negative Check: Teacher A CANNOT mark attendance for unallocated Section 6B (403!)
      const unallocatedAtt = await app.inject({
        method: 'POST',
        url: '/api/v1/academics/attendance/submit',
        headers: { authorization: `Bearer ${teacherA.token}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          sectionId: sec6BId,
          attendanceDate: '2026-07-15',
          records: [{ studentId: stu6BId, status: 'present' }],
        },
      });
      expect(unallocatedAtt.statusCode).toBe(403);

      // 4. TST-012 Offline Sync: First enqueue 'absent' -> applied -> emits absent alert outbox -> replay idempotently -> duplicateIgnored!
      const op1Id = `op-${randomUUID()}`;
      const sync1 = await app.inject({
        method: 'POST',
        url: '/api/v1/academics/attendance/sync',
        headers: { authorization: `Bearer ${teacherA.token}` },
        payload: {
          items: [
            {
              clientOperationId: op1Id,
              schoolId,
              campusId,
              academicYearId: ayId,
              sectionId: sec6AId,
              attendanceDate: '2026-07-15',
              studentId: stu6AId,
              status: 'absent',
              clientBaseVersion: 0,
              createdAtUtc: new Date().toISOString(),
            },
          ],
        },
      });
      expect(sync1.statusCode).toBe(201);
      expect(sync1.json().results[0].outcome).toBe('applied');

      // Replaying the same clientOperationId returns duplicateIgnored cleanly
      const syncReplay = await app.inject({
        method: 'POST',
        url: '/api/v1/academics/attendance/sync',
        headers: { authorization: `Bearer ${teacherA.token}` },
        payload: {
          items: [
            {
              clientOperationId: op1Id,
              schoolId,
              campusId,
              academicYearId: ayId,
              sectionId: sec6AId,
              attendanceDate: '2026-07-15',
              studentId: stu6AId,
              status: 'absent',
              clientBaseVersion: 0,
              createdAtUtc: new Date().toISOString(),
            },
          ],
        },
      });
      expect(syncReplay.statusCode).toBe(201);
      expect(syncReplay.json().results[0].outcome).toBe('duplicateIgnored');

      // 5. Principal approves correction ('absent' -> 'excused'), locking server correction
      const overviewAfterSync = await app.inject({
        method: 'GET',
        url: '/api/v1/academics/overview',
        headers: { authorization: `Bearer ${principal.token}` },
      });
      expect(overviewAfterSync.statusCode, overviewAfterSync.body).toBe(200);
      const recId = overviewAfterSync.json().attendanceRecords.find(
        (r: { studentId: string }) => r.studentId === stu6AId,
      ).id as string;

      const corrReq = await app.inject({
        method: 'POST',
        url: `/api/v1/academics/attendance/records/${recId}/corrections`,
        headers: { authorization: `Bearer ${teacherA.token}` },
        payload: { requestedStatus: 'excused', reason: 'Principal approved medical exemption' },
      });
      expect(corrReq.statusCode).toBe(201);

      const corrApprove = await app.inject({
        method: 'POST',
        url: `/api/v1/academics/attendance/corrections/${corrReq.json().id}/review`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: { decision: 'approved', reviewNote: 'Verified parent letter' },
      });
      expect(corrApprove.statusCode).toBe(201);

      // 6. TST-012 Critical Negative Check: Stale/new offline sync with different clientOperationId MUST NEVER overwrite server correction ('excused')!
      const staleOpId = `op-${randomUUID()}`;
      const staleSync = await app.inject({
        method: 'POST',
        url: '/api/v1/academics/attendance/sync',
        headers: { authorization: `Bearer ${teacherA.token}` },
        payload: {
          items: [
            {
              clientOperationId: staleOpId,
              schoolId,
              campusId,
              academicYearId: ayId,
              sectionId: sec6AId,
              attendanceDate: '2026-07-15',
              studentId: stu6AId,
              status: 'present',
              clientBaseVersion: 1,
              createdAtUtc: new Date().toISOString(),
            },
          ],
        },
      });
      expect(staleSync.statusCode).toBe(201);
      expect(staleSync.json().results[0].outcome).toBe('serverConflict');
      expect(staleSync.json().results[0].serverStatus).toBe('excused');
      const conflictId = staleSync.json().results[0].conflictId as string;

      // Principal resolves conflict keeping server state
      const resConf = await app.inject({
        method: 'POST',
        url: `/api/v1/academics/sync-conflicts/${conflictId}/resolve`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: { resolution: 'keep_server', note: 'Medical exemption authoritative' },
      });
      expect(resConf.statusCode).toBe(201);
      expect(resConf.json().status).toBe('resolved_keep_server');

      // 7. Student Leave request & approval
      const lvReq = await app.inject({
        method: 'POST',
        url: '/api/v1/academics/leaves',
        headers: { authorization: `Bearer ${teacherA.token}` },
        payload: {
          studentId: stu6AId,
          leaveType: 'medical',
          fromDate: '2026-07-16',
          toDate: '2026-07-17',
          reason: 'Clinic checkup',
        },
      });
      expect(lvReq.statusCode).toBe(201);

      const lvApp = await app.inject({
        method: 'POST',
        url: `/api/v1/academics/leaves/${lvReq.json().id}/review`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: { decision: 'approved', reviewNote: 'Approved' },
      });
      expect(lvApp.statusCode).toBe(201);
      expect(lvApp.json().status).toBe('approved');

      // Verify absent alert hook enqueued in outbox_events
      await withTenantContext(appSql, { organizationId: orgId }, async (tx) => {
        const alertEvents = await tx
          .select()
          .from(outboxEvents)
          .where(eq(outboxEvents.eventType, 'communication.absent_alert.requested.v1'));
        expect(alertEvents.length).toBeGreaterThanOrEqual(1);
      });
    });
  },
);
