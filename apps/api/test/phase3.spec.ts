import { randomUUID } from 'node:crypto';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORRELATION_ID_HEADER } from '@campusos/contracts';
import { AppModule } from '../src/app.module.js';
import { resolveCorrelationId } from '../src/common/correlation.js';
import { runMigrations } from '../src/database/migrate.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe.skipIf(!RUN_PG_TESTS)('Phase 3 School Setup, Curriculum, Delegations & Campus RLS (TST-008)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    process.env['JWT_ACCESS_SECRET'] ??= 'phase3-test-access-secret-minimum-32-chars';
    process.env['JWT_REFRESH_SECRET'] ??= 'phase3-test-refresh-secret-minimum-32-chars';
    process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
    process.env['COOKIE_SECRET'] ??= 'phase3-test-cookie-secret-minimum-32-chars';

    await runMigrations('up', ADMIN_URL);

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
  });

  it('configures full school setup and enforces strict Campus A vs Campus B isolation for ROLE-005 (TST-008)', async () => {
    const uid = randomUUID().slice(0, 8);

    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `Nalanda Trust ${uid}`,
        organizationSlug: `nalanda-${uid}`,
        schoolCode: 'NAL',
        schoolName: 'Nalanda Public School',
        campusCode: 'CAMPA',
        campusName: 'Campus A',
        ownerName: 'Nalanda Owner',
        ownerEmail: `owner-${uid}@nalanda.test`,
        password: 'StrongPassword#2026',
      },
    });
    expect(reg.statusCode).toBe(201);
    const ownerToken = reg.json().accessToken as string;
    const schoolId = reg.json().school.id as string;
    const campusAId = reg.json().campus.id as string;

    // Create Campus B in same school
    const campusBRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/campuses',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schoolId, code: 'CAMPB', name: 'Campus B', city: 'Hyderabad' },
    });
    expect(campusBRes.statusCode).toBe(201);
    const campusBId = campusBRes.json().id as string;

    // Configure profile, academic year, invalid date negative check, grade, subjects, numbering, houses
    const badAy = await app.inject({
      method: 'POST',
      url: '/api/v1/setup/academic-years',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schoolId, name: 'Bad AY', startDate: '2027-04-01', endDate: '2026-06-01' },
    });
    expect(badAy.statusCode).toBe(400);

    const ayRes = await app.inject({
      method: 'POST',
      url: '/api/v1/setup/academic-years',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schoolId, name: '2026-27', startDate: '2026-06-01', endDate: '2027-04-30', isActive: true },
    });
    expect(ayRes.statusCode).toBe(201);
    const ayId = ayRes.json().id as string;

    const gradeRes = await app.inject({
      method: 'POST',
      url: '/api/v1/setup/grades',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schoolId, code: 'G6', name: 'Grade 6', sortOrder: 6 },
    });
    expect(gradeRes.statusCode).toBe(201);
    const gradeId = gradeRes.json().id as string;

    const numRes = await app.inject({
      method: 'PUT',
      url: '/api/v1/setup/numbering-rules',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schoolId, entityKey: 'admission_no', prefix: 'NAL-26-', padDigits: 4, nextSequence: 1 },
    });
    expect(numRes.statusCode).toBe(200);
    expect(numRes.json().preview).toBe('NAL-26-0001');

    // Create Building + Section + Policy in Campus B (owned by org)
    const bldB = await app.inject({
      method: 'POST',
      url: '/api/v1/setup/buildings',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schoolId, campusId: campusBId, code: 'B-MAIN', name: 'Campus B Science Wing' },
    });
    expect(bldB.statusCode).toBe(201);

    const secB = await app.inject({
      method: 'POST',
      url: '/api/v1/setup/sections',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schoolId, campusId: campusBId, academicYearId: ayId, gradeId, name: '6B-WEST', capacity: 35 },
    });
    expect(secB.statusCode).toBe(201);

    // Invite Campus Admin scoped strictly to Campus A (ROLE-005)
    const inviteRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/invitations',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        email: `campusa-${uid}@nalanda.test`,
        roleId: 'ROLE-005',
        schoolId,
        campusId: campusAId,
      },
    });
    expect(inviteRes.statusCode).toBe(201);

    const acceptRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/invitations/accept',
      payload: {
        token: inviteRes.json().inviteToken,
        displayName: 'Campus A Admin',
        password: 'CampusAdmin#2026',
      },
    });
    expect(acceptRes.statusCode).toBe(201);
    const campusAUserId = acceptRes.json().userId as string;

    // Privilege escalation negative test: owner cannot delegate ROLE-001 permission they do not hold
    const badDelegate = await app.inject({
      method: 'POST',
      url: '/api/v1/setup/delegations',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        schoolId,
        delegateUserId: campusAUserId,
        permissions: ['platform:tenants:manage'],
        reason: 'Invalid cross-boundary delegation attempt',
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      },
    });
    expect(badDelegate.statusCode).toBe(403);

    // Sign in as Campus Admin A
    const loginA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: `campusa-${uid}@nalanda.test`, password: 'CampusAdmin#2026' },
    });
    const campusAToken = loginA.json().accessToken as string;

    // Campus Admin A CAN create building in Campus A
    const bldA = await app.inject({
      method: 'POST',
      url: '/api/v1/setup/buildings',
      headers: { authorization: `Bearer ${campusAToken}` },
      payload: { schoolId, campusId: campusAId, code: 'A-MAIN', name: 'Campus A Primary Block' },
    });
    expect(bldA.statusCode).toBe(201);

    // Negative test (TST-008): Campus Admin A CANNOT mutate Campus B buildings, sections, or policies
    const crossSec = await app.inject({
      method: 'POST',
      url: '/api/v1/setup/sections',
      headers: { authorization: `Bearer ${campusAToken}` },
      payload: { schoolId, campusId: campusBId, academicYearId: ayId, gradeId, name: 'HACK', capacity: 40 },
    });
    expect(crossSec.statusCode).toBe(403);

    const crossPolicy = await app.inject({
      method: 'PUT',
      url: '/api/v1/setup/campus-policies',
      headers: { authorization: `Bearer ${campusAToken}` },
      payload: { schoolId, campusId: campusBId, policyKey: 'late_fee_grace_days', policyValue: { days: 99 } },
    });
    expect(crossPolicy.statusCode).toBe(403);

    // Negative test (TST-008): Campus Admin A overview sees Campus A buildings ONLY, ZERO from Campus B via RLS!
    const overviewA = await app.inject({
      method: 'GET',
      url: '/api/v1/setup/overview',
      headers: { authorization: `Bearer ${campusAToken}` },
    });
    expect(overviewA.statusCode).toBe(200);
    const buildingsSeenByA = overviewA.json().buildings as { campusId: string; code: string }[];
    expect(buildingsSeenByA.map((b) => b.code)).toEqual(['A-MAIN']);
    const sectionsSeenByA = overviewA.json().sections as { campusId: string }[];
    expect(sectionsSeenByA).toHaveLength(0);
  });
});
