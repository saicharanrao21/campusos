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
import { journalEntries, memberships, sessions } from '../src/database/schema/index.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe.skipIf(!RUN_PG_TESTS)(
  'Phase 11 HR, Staff Onboarding, Payroll Run Lock, Salary Visibility RBAC (ROLE-011/010 Only), Payslips & Exit Settlement (TST-017)',
  () => {
    let app: NestFastifyApplication;
    let adminSql: postgres.Sql;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase11-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase11-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase11-test-cookie-secret-minimum-32-chars';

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

    it('restricts salary visibility to HR Manager/Accountant, locks attendance/leave corrections after finalized payroll, posts ledger journals, and revokes access on exit (TST-017)', async () => {
      const uid = randomUUID().slice(0, 8);

      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register-org',
        payload: {
          organizationName: `Sarayu Trust ${uid}`,
          organizationSlug: `sarayu-${uid}`,
          schoolCode: 'SAR',
          schoolName: 'Sarayu Public School',
          campusCode: 'MAIN',
          campusName: 'Main Campus',
          ownerName: 'Trust Director',
          ownerEmail: `director-${uid}@sarayu.test`,
          password: 'StrongPassword#2026',
        },
      });
      expect(reg.statusCode).toBe(201);
      const orgId = reg.json().organization.id as string;
      const ownerToken = reg.json().accessToken as string;
      const schoolId = reg.json().school.id as string;
      const campusId = reg.json().campus.id as string;

      const invite = async (roleId: string, prefix: string) => {
        const email = `${prefix}-${uid}@sarayu.test`;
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
        return {
          userId: acc.json().userId as string,
          token: login.json().accessToken as string,
          refreshToken: login.json().refreshToken as string,
        };
      };

      const hrManager = await invite('ROLE-011', 'hr-manager');
      const accountant = await invite('ROLE-010', 'accountant');
      const principal = await invite('ROLE-006', 'principal');
      const teacher = await invite('ROLE-012', 'teacher-math');

      // 1. Department + Employee onboarding + Police/POCSO checklist (CAT-080, CAT-081)
      const deptRes = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/departments',
        headers: { authorization: `Bearer ${hrManager.token}` },
        payload: { schoolId, code: 'MATH', name: 'Mathematics Dept' },
      });
      expect(deptRes.statusCode).toBe(201);

      const empRes = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/employees',
        headers: { authorization: `Bearer ${hrManager.token}` },
        payload: {
          schoolId,
          campusId,
          departmentId: deptRes.json().id,
          userId: teacher.userId,
          employeeCode: `EMP-${uid}`,
          fullName: 'Srinivas Rao',
          designation: 'Senior Math Teacher',
          contractType: 'permanent',
          joiningDate: '2026-06-01',
          pfUan: '100555666777',
        },
      });
      expect(empRes.statusCode).toBe(201);
      const empId = empRes.json().id as string;

      const onboardRes = await app.inject({
        method: 'POST',
        url: `/api/v1/hr/employees/${empId}/onboarding`,
        headers: { authorization: `Bearer ${hrManager.token}` },
        payload: { policeVerificationStatus: 'verified', pocsoDeclarationSigned: true, documentsVerified: true },
      });
      expect(onboardRes.statusCode).toBe(201);

      // 2. Attendance, Unpaid Leave Type, Leave Approval & Expense Claim before payroll lock (CAT-082, CAT-083, CAT-085)
      const attOk = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/attendance',
        headers: { authorization: `Bearer ${hrManager.token}` },
        payload: {
          schoolId,
          campusId,
          employeeId: empId,
          attendanceDate: '2026-08-05',
          status: 'present',
          source: 'biometric_edge',
        },
      });
      expect(attOk.statusCode).toBe(201);

      const lopTypeRes = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/leave-types',
        headers: { authorization: `Bearer ${hrManager.token}` },
        payload: { schoolId, code: 'LOP', name: 'Loss of Pay', annualQuotaDays: 30, isPaid: false },
      });
      expect(lopTypeRes.statusCode).toBe(201);

      const leaveReq = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/leaves',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          employeeId: empId,
          leaveTypeId: lopTypeRes.json().id,
          fromDate: '2026-08-12',
          toDate: '2026-08-14',
          daysCount: 3,
          reason: 'Family travel',
        },
      });
      expect(leaveReq.statusCode).toBe(201);

      const approveLeave = await app.inject({
        method: 'POST',
        url: `/api/v1/hr/leaves/${leaveReq.json().id}/review`,
        headers: { authorization: `Bearer ${hrManager.token}` },
        payload: { decision: 'approved' },
      });
      expect(approveLeave.statusCode).toBe(201);

      // Pending leave for post-lock negative test
      const lateLeaveReq = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/leaves',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          employeeId: empId,
          leaveTypeId: lopTypeRes.json().id,
          fromDate: '2026-08-20',
          toDate: '2026-08-20',
          daysCount: 1,
          reason: 'Personal errand',
        },
      });
      expect(lateLeaveReq.statusCode).toBe(201);

      const claimRes = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/claims',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          employeeId: empId,
          claimType: 'reimbursement',
          amountPaise: 150000, // ₹1,500
          description: 'Science kit markers & graph sheets',
          monthKey: '2026-08',
        },
      });
      expect(claimRes.statusCode).toBe(201);

      await app.inject({
        method: 'POST',
        url: `/api/v1/hr/claims/${claimRes.json().id}/review`,
        headers: { authorization: `Bearer ${hrManager.token}` },
        payload: { decision: 'approved' },
      });

      // 3. HR Manager sets salary structure -> Accountant finalizes payroll
      const salSet = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/salaries',
        headers: { authorization: `Bearer ${hrManager.token}` },
        payload: {
          schoolId,
          campusId,
          employeeId: empId,
          basicPaise: 4000000, // ₹40,000
          hraPaise: 1200000,   // ₹12,000
          allowancesPaise: 800000, // ₹8,000 => ₹60,000 base gross
          pfEmployeePaise: 480000,
          pfEmployerPaise: 480000,
          esiPaise: 0,
          professionalTaxPaise: 20000,
          tdsPaise: 200000,
        },
      });
      expect(salSet.statusCode).toBe(201);

      // 4. CRITICAL NEGATIVE TST-017(A): Principal (ROLE-006), Teacher (ROLE-012), Org Owner (ROLE-002) CANNOT view or mutate salaries/payroll!
      for (const blockedToken of [principal.token, teacher.token, ownerToken]) {
        const readSal = await app.inject({
          method: 'GET',
          url: '/api/v1/hr/salaries',
          headers: { authorization: `Bearer ${blockedToken}` },
        });
        expect(readSal.statusCode).toBe(403);

        const writeSal = await app.inject({
          method: 'POST',
          url: '/api/v1/hr/salaries',
          headers: { authorization: `Bearer ${blockedToken}` },
          payload: { schoolId, campusId, employeeId: empId, basicPaise: 100000 },
        });
        expect(writeSal.statusCode).toBe(403);

        const listRuns = await app.inject({
          method: 'GET',
          url: '/api/v1/hr/payroll/runs',
          headers: { authorization: `Bearer ${blockedToken}` },
        });
        expect(listRuns.statusCode).toBe(403);
      }

      // Overview also redacts salary structures & payroll runs for Principal & Teacher!
      const principalOverview = await app.inject({
        method: 'GET',
        url: '/api/v1/hr/overview',
        headers: { authorization: `Bearer ${principal.token}` },
      });
      expect(principalOverview.statusCode).toBe(200);
      expect(principalOverview.json().salaryAccessRestricted).toBe(true);
      expect(principalOverview.json().salaryStructures).toEqual([]);

      // Accountant CAN read salaries and finalize/lock payroll for 2026-08!
      const acctSalaries = await app.inject({
        method: 'GET',
        url: '/api/v1/hr/salaries',
        headers: { authorization: `Bearer ${accountant.token}` },
      });
      expect(acctSalaries.statusCode).toBe(200);
      expect(acctSalaries.json().length).toBe(1);

      const payrollRes = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/payroll/run',
        headers: { authorization: `Bearer ${accountant.token}` },
        payload: { schoolId, campusId, monthKey: '2026-08', finalizeLock: true },
      });
      expect(payrollRes.statusCode, payrollRes.body).toBe(201);
      expect(payrollRes.json().idempotentReplay).toBe(false);
      // 3 LOP days out of 30 on 60,00,000p = 6,00,000p LOP -> earned 54,00,000p + 1,50,000p claim - (4,80,000 + 20,000 + 2,00,000) = 48,50,000p!
      const slip = payrollRes.json().payslips[0];
      expect(slip.lopDays).toBe(3);
      expect(slip.netPayablePaise).toBe(4850000);
      const journalId = payrollRes.json().run.journalEntryId as string;
      expect(journalId).toBeTruthy();

      // Verify balanced double-entry journal written in Phase 8 ledger!
      const [je] = await withTenantContext(appSql, { organizationId: orgId, schoolId, campusId }, async (tx) =>
        tx.select().from(journalEntries).where(eq(journalEntries.id, journalId)),
      );
      expect(je!.totalDebitPaise).toBe(je!.totalCreditPaise);

      // Idempotent payroll replay MUST NOT re-post or duplicate!
      const replayPayroll = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/payroll/run',
        headers: { authorization: `Bearer ${hrManager.token}` },
        payload: { schoolId, campusId, monthKey: '2026-08', finalizeLock: true },
      });
      expect(replayPayroll.statusCode).toBe(201);
      expect(replayPayroll.json().idempotentReplay).toBe(true);

      // 5. CRITICAL NEGATIVE TST-017(B): Finalized Payroll LOCKS attendance corrections & leave reviews for 2026-08 (409 Conflict)!
      const lockedAttendance = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/attendance',
        headers: { authorization: `Bearer ${hrManager.token}` },
        payload: {
          schoolId,
          campusId,
          employeeId: empId,
          attendanceDate: '2026-08-05',
          status: 'absent',
          source: 'manual',
          correctionReason: 'Late retroactive edit',
        },
      });
      expect(lockedAttendance.statusCode).toBe(409);

      const lockedLeaveReview = await app.inject({
        method: 'POST',
        url: `/api/v1/hr/leaves/${lateLeaveReq.json().id}/review`,
        headers: { authorization: `Bearer ${hrManager.token}` },
        payload: { decision: 'approved' },
      });
      expect(lockedLeaveReview.statusCode).toBe(409);

      // Teacher can still download ONLY their own payslip via /hr/my-payslips
      const mySlips = await app.inject({
        method: 'GET',
        url: '/api/v1/hr/my-payslips',
        headers: { authorization: `Bearer ${teacher.token}` },
      });
      expect(mySlips.statusCode).toBe(200);
      expect(mySlips.json().length).toBe(1);

      // 6. CPD & Final Exit Settlement revoking memberships & sessions (CAT-086, CAT-087)
      const cpdRes = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/cpd',
        headers: { authorization: `Bearer ${principal.token}` },
        payload: {
          employeeId: empId,
          recordType: 'cpd_training',
          title: 'Competency Assessment Workshop',
          hoursLogged: 25,
          ratingOrOutcome: 'Exceeds Standards',
          completedDate: '2026-08-25',
        },
      });
      expect(cpdRes.statusCode).toBe(201);

      const exitRes = await app.inject({
        method: 'POST',
        url: '/api/v1/hr/exits',
        headers: { authorization: `Bearer ${hrManager.token}` },
        payload: {
          employeeId: empId,
          lastWorkingDay: '2026-09-30',
          exitReason: 'Resignation notice completed',
          noticeRecoveryPaise: 0,
          gratuityOrBonusPaise: 1000000,
        },
      });
      expect(exitRes.statusCode).toBe(201);
      expect(exitRes.json().finalSettlementPaise).toBe(7000000);
      expect(exitRes.json().accessRevokedAt).toBeTruthy();

      const [revokedMem, revokedSess] = await withTenantContext(
        adminSql,
        { isPlatformAdmin: true },
        async (tx) =>
          Promise.all([
            tx.select().from(memberships).where(eq(memberships.userId, teacher.userId)),
            tx.select().from(sessions).where(eq(sessions.userId, teacher.userId)),
          ]),
      );
      expect(revokedMem[0]?.status).toBe('revoked');
      expect(revokedSess.every((s) => Boolean(s.revokedAt))).toBe(true);

      // Exited user's refresh token must immediately reject 401!
      const refreshAfterExit = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        payload: { refreshToken: teacher.refreshToken },
      });
      expect(refreshAfterExit.statusCode).toBe(401);
    });
  },
);
