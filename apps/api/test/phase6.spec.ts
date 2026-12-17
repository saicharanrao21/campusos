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
import { students, subscriptions } from '../src/database/schema/index.js';
import { buildXlsxBase64 } from '../src/modules/migration/tabular.util.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe.skipIf(!RUN_PG_TESTS)(
  'Phase 6 Migration Studio: CSV/XLSX Dry-Run Failure Block, Commit & Rollback, Student Merge, Data Quality & Exit Export (TST-011)',
  () => {
    let app: NestFastifyApplication;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase6-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase6-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase6-test-cookie-secret-minimum-32-chars';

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

    it('blocks partial commit on failed CSV/XLSX dry-run, commits valid XLSX, supports rollback, duplicate merge rollback, and suspended-tenant exit export (TST-011)', async () => {
      const uid = randomUUID().slice(0, 8);

      // 1. Setup Org, School, Campus, Academic Year, Grade, Section
      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register-org',
        payload: {
          organizationName: `Krishna Educational Society ${uid}`,
          organizationSlug: `krishna-${uid}`,
          schoolCode: 'KRS',
          schoolName: 'Krishna Public School',
          campusCode: 'MAIN',
          campusName: 'Main Campus',
          ownerName: 'Registrar Rao',
          ownerEmail: `registrar-${uid}@krishna.test`,
          password: 'StrongPassword#2026',
        },
      });
      expect(reg.statusCode).toBe(201);
      const orgId = reg.json().organization.id as string;
      const ownerToken = reg.json().accessToken as string;
      const schoolId = reg.json().school.id as string;
      const campusId = reg.json().campus.id as string;

      const ayRes = await app.inject({
        method: 'POST',
        url: '/api/v1/setup/academic-years',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, name: '2026-27', startDate: '2026-06-01', endDate: '2027-04-30', isActive: true },
      });
      const ayId = ayRes.json().id as string;

      const gRes = await app.inject({
        method: 'POST',
        url: '/api/v1/setup/grades',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, code: 'G6', name: 'Grade 6', sortOrder: 6 },
      });
      const gradeId = gRes.json().id as string;

      await app.inject({
        method: 'POST',
        url: '/api/v1/setup/sections',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, campusId, academicYearId: ayId, gradeId, name: 'A', capacity: 40 },
      });

      // 2. TST-011 Negative: CSV containing 1 valid row and 1 invalid row (bad DOB & short phone)
      const badCsv =
        'first_name,last_name,dob,grade_code,section_name,guardian_name,guardian_phone\n' +
        'Valid,Child,2015-05-01,G6,A,Parent One,9848012345\n' +
        'Bad,Child,05-01-2015,G6,A,Parent Two,123';

      const parseBad = await app.inject({
        method: 'POST',
        url: '/api/v1/migration/jobs/parse',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          fileName: 'bad-batch.csv',
          fileFormat: 'csv',
          csvContent: badCsv,
        },
      });
      expect(parseBad.statusCode).toBe(201);
      const badJobId = parseBad.json().job.id as string;

      const dryBad = await app.inject({
        method: 'POST',
        url: `/api/v1/migration/jobs/${badJobId}/dry-run`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { columnMapping: parseBad.json().suggestedMapping },
      });
      expect(dryBad.statusCode).toBe(201);
      expect(dryBad.json().job.status).toBe('dry_run_failed');
      expect(dryBad.json().job.errorRows).toBe(1);
      expect(dryBad.json().errors.some((e: { rowNumber: number; field: string }) => e.rowNumber === 2 && e.field === 'dob')).toBe(true);

      // Commit MUST fail 409 and write ZERO partial students!
      const badCommit = await app.inject({
        method: 'POST',
        url: `/api/v1/migration/jobs/${badJobId}/commit`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {},
      });
      expect(badCommit.statusCode).toBe(409);

      await withTenantContext(appSql, { organizationId: orgId }, async (tx) => {
        const stuRows = await tx.select().from(students).where(eq(students.schoolId, schoolId));
        expect(stuRows).toHaveLength(0);
      });

      // 3. Real OpenXML .xlsx Upload -> Dry Run Pass -> Commit -> Rollback -> Clean
      const xlsxB64 = buildXlsxBase64(
        ['first_name', 'last_name', 'dob', 'grade_code', 'section_name', 'guardian_name', 'guardian_phone'],
        [
          {
            first_name: 'Sita',
            last_name: 'Devi',
            dob: '2015-02-14',
            grade_code: 'G6',
            section_name: 'A',
            guardian_name: 'Ramesh Rao',
            guardian_phone: '9848055001',
          },
          {
            first_name: 'Sita',
            last_name: 'DeviDup',
            dob: '2015-02-14',
            grade_code: 'G6',
            section_name: 'A',
            guardian_name: 'Ramesh Rao',
            guardian_phone: '9848055001',
          },
        ],
      );

      const parseXlsx = await app.inject({
        method: 'POST',
        url: '/api/v1/migration/jobs/parse',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          schoolId,
          campusId,
          fileName: 'valid-roster.xlsx',
          fileFormat: 'xlsx',
          xlsxBase64: xlsxB64,
        },
      });
      expect(parseXlsx.statusCode).toBe(201);
      const goodJobId = parseXlsx.json().job.id as string;

      const dryGood = await app.inject({
        method: 'POST',
        url: `/api/v1/migration/jobs/${goodJobId}/dry-run`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { columnMapping: parseXlsx.json().suggestedMapping },
      });
      expect(dryGood.statusCode).toBe(201);
      expect(dryGood.json().job.status).toBe('dry_run_passed');

      const commitGood = await app.inject({
        method: 'POST',
        url: `/api/v1/migration/jobs/${goodJobId}/commit`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {},
      });
      expect(commitGood.statusCode).toBe(201);
      expect(commitGood.json().status).toBe('committed');
      expect(commitGood.json().reconciliationSummary.importedStudents).toBe(2);

      // Rollback batch deletes those 2 imported students atomically
      const rbRes = await app.inject({
        method: 'POST',
        url: `/api/v1/migration/jobs/${goodJobId}/rollback`,
        headers: { authorization: `Bearer ${ownerToken}` },
      });
      expect(rbRes.statusCode).toBe(201);
      expect(rbRes.json().status).toBe('rolled_back');

      await withTenantContext(appSql, { organizationId: orgId }, async (tx) => {
        const stuRows = await tx.select().from(students).where(eq(students.schoolId, schoolId));
        expect(stuRows).toHaveLength(0);
      });

      // Re-import clean CSV so we have 2 students for Merge + Data Quality + Exit Export verification
      const cleanCsv =
        'first_name,last_name,dob,grade_code,section_name,guardian_name,guardian_phone\n' +
        'Arjun,Menon,2015-08-11,G6,A,Vijay Menon,9848077001\n' +
        'Arjun,MenonDup,2015-08-11,G6,A,Vijay Menon2,9848077002';
      const parse2 = await app.inject({
        method: 'POST',
        url: '/api/v1/migration/jobs/parse',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, campusId, fileName: 'clean2.csv', fileFormat: 'csv', csvContent: cleanCsv },
      });
      const job2Id = parse2.json().job.id as string;
      await app.inject({
        method: 'POST',
        url: `/api/v1/migration/jobs/${job2Id}/dry-run`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { columnMapping: parse2.json().suggestedMapping },
      });
      await app.inject({
        method: 'POST',
        url: `/api/v1/migration/jobs/${job2Id}/commit`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {},
      });

      const jobDetails = await app.inject({
        method: 'GET',
        url: `/api/v1/migration/jobs/${job2Id}`,
        headers: { authorization: `Bearer ${ownerToken}` },
      });
      const primaryStuId = jobDetails.json().rows[0].createdEntityId as string;
      const secondaryStuId = jobDetails.json().rows[1].createdEntityId as string;

      // 4. Student Merge Preview -> Commit -> Rollback (CAT-042)
      const mergeCommit = await app.inject({
        method: 'POST',
        url: '/api/v1/migration/merges/commit',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          primaryStudentId: primaryStuId,
          secondaryStudentId: secondaryStuId,
          reason: 'Duplicate admission entry during bulk import',
        },
      });
      expect(mergeCommit.statusCode).toBe(201);
      const mergeId = mergeCommit.json().id as string;

      const mergeRb = await app.inject({
        method: 'POST',
        url: `/api/v1/migration/merges/${mergeId}/rollback`,
        headers: { authorization: `Bearer ${ownerToken}` },
      });
      expect(mergeRb.statusCode).toBe(201);
      expect(mergeRb.json().status).toBe('rolled_back');

      // 5. Data Quality Scan (CAT-139)
      const dqRes = await app.inject({
        method: 'GET',
        url: '/api/v1/migration/data-quality',
        headers: { authorization: `Bearer ${ownerToken}` },
      });
      expect(dqRes.statusCode).toBe(200);
      expect(dqRes.json().totalActiveStudents).toBe(2);
      expect(dqRes.json().issues.failedMigrationDryRuns).toBe(1);

      // 6. Suspend organization -> Import MUST block 403 while Tenant Exit Export STILL SUCCEEDS (WFL-019)!
      await withTenantContext(appSql, { organizationId: orgId }, async (tx) => {
        await tx
          .update(subscriptions)
          .set({ status: 'suspended' })
          .where(eq(subscriptions.organizationId, orgId));
      });

      const suspendedImport = await app.inject({
        method: 'POST',
        url: '/api/v1/migration/jobs/parse',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, campusId, fileName: 'blocked.csv', fileFormat: 'csv', csvContent: cleanCsv },
      });
      expect(suspendedImport.statusCode).toBe(403);

      const exitExport = await app.inject({
        method: 'POST',
        url: '/api/v1/migration/exports',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, exportScope: 'full_tenant_exit', format: 'xlsx' },
      });
      expect(exitExport.statusCode).toBe(201);
      expect(exitExport.json().status).toBe('completed');
      expect(exitExport.json().recordCounts.students).toBe(2);
      expect(exitExport.json().payloadJson.xlsxBase64).toBeTruthy();
    });
  },
);
