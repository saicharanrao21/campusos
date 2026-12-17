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
import {
  auditEvents,
  guardians,
  outboxEvents,
  students,
  subscriptions,
} from '../src/database/schema/index.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe.skipIf(!RUN_PG_TESTS)('Phase 4 Admissions CRM, Applicant Portal, Waitlist & Student Conversion (TST-009)', () => {
  let app: NestFastifyApplication;
  let appSql: postgres.Sql;

  beforeAll(async () => {
    process.env['JWT_ACCESS_SECRET'] ??= 'phase4-test-access-secret-minimum-32-chars';
    process.env['JWT_REFRESH_SECRET'] ??= 'phase4-test-refresh-secret-minimum-32-chars';
    process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
    process.env['COOKIE_SECRET'] ??= 'phase4-test-cookie-secret-minimum-32-chars';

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

  it('completes enquiry -> follow-up -> application -> docs -> assessment -> capacity/waitlist -> offer -> sandbox payment -> atomic canonical student + guardian conversion without duplicates (TST-009)', async () => {
    const uid = randomUUID().slice(0, 8);
    const orgSlug = `deccan-${uid}`;
    const schoolCode = 'DEC';

    // 1. Register Org + School + Campus A, plus Campus B
    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `Deccan Education Trust ${uid}`,
        organizationSlug: orgSlug,
        schoolCode,
        schoolName: 'Deccan Public School',
        campusCode: 'MAIN',
        campusName: 'Main Campus',
        ownerName: 'Principal Rao',
        ownerEmail: `owner-${uid}@deccan.test`,
        password: 'StrongPassword#2026',
      },
    });
    expect(reg.statusCode).toBe(201);
    const orgId = reg.json().organization.id as string;
    const ownerToken = reg.json().accessToken as string;
    const schoolId = reg.json().school.id as string;
    const campusAId = reg.json().campus.id as string;

    const campusBRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tenancy/campuses',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schoolId, code: 'EAST', name: 'East Campus', city: 'Warangal' },
    });
    expect(campusBRes.statusCode).toBe(201);
    const campusBId = campusBRes.json().id as string;

    // 2. Configure School Setup dependencies: Academic Year, Grade 6, Section 6A (cap 1 first!), Numbering rule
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

    // Create section 6A with capacity=1 to prove seat exhaustion & waitlist controls
    const secCap1Res = await app.inject({
      method: 'POST',
      url: '/api/v1/setup/sections',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schoolId, campusId: campusAId, academicYearId: ayId, gradeId, name: '6A', capacity: 1 },
    });
    expect(secCap1Res.statusCode).toBe(201);
    const secCap1Id = secCap1Res.json().id as string;

    // Second section 6B for second/sibling enrolment & waitlist promotion
    const secBRes = await app.inject({
      method: 'POST',
      url: '/api/v1/setup/sections',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schoolId, campusId: campusAId, academicYearId: ayId, gradeId, name: '6B', capacity: 2 },
    });
    expect(secBRes.statusCode).toBe(201);
    const sec6BId = secBRes.json().id as string;

    await app.inject({
      method: 'PUT',
      url: '/api/v1/setup/numbering-rules',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schoolId, entityKey: 'admission_no', prefix: 'DEC-26-', padDigits: 4, nextSequence: 1 },
    });

    // 3. Invite staff roles: Admissions Officer (ROLE-008), Front Office (ROLE-009), Teacher (ROLE-012), Campus B Admin (ROLE-005)
    const inviteAndLogin = async (roleId: string, scopeCampusId?: string) => {
      const email = `${roleId.toLowerCase()}-${uid}@deccan.test`;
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
        payload: { token: inv.json().inviteToken, displayName: `${roleId} Staff`, password: 'StaffPassword#2026' },
      });
      expect(acc.statusCode).toBe(201);
      const login = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email, password: 'StaffPassword#2026' },
      });
      expect(login.statusCode).toBe(201);
      return { token: login.json().accessToken as string, userId: acc.json().userId as string };
    };

    const officer = await inviteAndLogin('ROLE-008', campusAId);
    const frontOffice = await inviteAndLogin('ROLE-009', campusAId);
    const teacher = await inviteAndLogin('ROLE-012', campusAId);
    const campusBAdmin = await inviteAndLogin('ROLE-005', campusBId);

    // 4. Campaign Source & Enquiry Capture + Assignment + SLA Follow-up
    const srcRes = await app.inject({
      method: 'POST',
      url: '/api/v1/admissions/sources',
      headers: { authorization: `Bearer ${officer.token}` },
      payload: {
        schoolId,
        channel: 'campaign',
        name: 'Telangana Digital Drive',
        utmSource: 'google',
        utmCampaign: 'dps-2026',
        budgetPaise: 500000,
      },
    });
    expect(srcRes.statusCode).toBe(201);
    const sourceId = srcRes.json().id as string;

    const enq1Res = await app.inject({
      method: 'POST',
      url: '/api/v1/admissions/enquiries',
      headers: { authorization: `Bearer ${frontOffice.token}` },
      payload: {
        schoolId,
        campusId: campusAId,
        academicYearId: ayId,
        gradeId,
        childName: 'Aarav Kumar',
        childDob: '2015-04-10',
        guardianName: 'Suresh Kumar',
        guardianPhone: '9848011223',
        guardianEmail: 'suresh.kumar@example.test',
        sourceId,
      },
    });
    expect(enq1Res.statusCode).toBe(201);
    const enq1Id = enq1Res.json().enquiry.id as string;
    expect(enq1Res.json().enquiry.guardianPhone).toBe('+919848011223');

    const assignRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/enquiries/${enq1Id}/assign`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: { assignedToUserId: officer.userId },
    });
    expect(assignRes.statusCode).toBe(201);
    expect(assignRes.json().stage).toBe('contacted');

    const fupRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/enquiries/${enq1Id}/followups`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: {
        channel: 'campus_visit',
        summary: 'Scheduled Friday school tour',
        outcome: 'visit_booked',
      },
    });
    expect(fupRes.statusCode).toBe(201);
    expect(fupRes.json().slaStatus).toBe('on_time');

    // 5. Online Application from Enquiry -> Documents -> Assessment -> Offer -> Sandbox Deposit -> Acceptance
    const app1Res = await app.inject({
      method: 'POST',
      url: '/api/v1/admissions/applications',
      headers: { authorization: `Bearer ${officer.token}` },
      payload: {
        schoolId,
        campusId: campusAId,
        academicYearId: ayId,
        gradeId,
        enquiryId: enq1Id,
        childFirstName: 'Aarav',
        childLastName: 'Kumar',
        childDob: '2015-04-10',
        guardianName: 'Suresh Kumar',
        guardianPhone: '9848011223',
        guardianEmail: 'suresh.kumar@example.test',
        guardianRelation: 'father',
        submitImmediately: true,
      },
    });
    expect(app1Res.statusCode).toBe(201);
    const app1Id = app1Res.json().application.id as string;

    const docRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/applications/${app1Id}/documents`,
      headers: { authorization: `Bearer ${frontOffice.token}` },
      payload: {
        docType: 'birth_certificate',
        fileName: 'aarav-dob.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 120000,
      },
    });
    expect(docRes.statusCode).toBe(201);

    const verifyDocRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/documents/${docRes.json().id}/verify`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: { verifyState: 'verified' },
    });
    expect(verifyDocRes.statusCode).toBe(201);

    const assessRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/applications/${app1Id}/assessments`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: {
        scheduledAt: new Date(Date.now() + 86_400_000).toISOString(),
        mode: 'interaction',
      },
    });
    expect(assessRes.statusCode).toBe(201);

    const scoreRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/assessments/${assessRes.json().id}/score`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: {
        rubricScores: { readiness: 24, literacy: 23, numeracy: 24, interaction: 22 },
        recommendation: 'strongly_recommend',
      },
    });
    expect(scoreRes.statusCode).toBe(201);
    expect(scoreRes.json().totalScore).toBe(93);

    // Negative RBAC check: Front Office (ROLE-009) CANNOT issue offer or convert student
    const frontOfficeOffer = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/applications/${app1Id}/offers`,
      headers: { authorization: `Bearer ${frontOffice.token}` },
      payload: {
        sectionId: secCap1Id,
        depositAmountPaise: 1500000,
        expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      },
    });
    expect(frontOfficeOffer.statusCode).toBe(403);

    // Negative RBAC check: Teacher (ROLE-012) CANNOT read admissions overview
    const teacherOverview = await app.inject({
      method: 'GET',
      url: '/api/v1/admissions/overview',
      headers: { authorization: `Bearer ${teacher.token}` },
    });
    expect(teacherOverview.statusCode).toBe(403);

    // Officer issues offer for section 6A (capacity 1)
    const offer1Res = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/applications/${app1Id}/offers`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: {
        sectionId: secCap1Id,
        depositAmountPaise: 1500000,
        expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      },
    });
    expect(offer1Res.statusCode).toBe(201);
    const offer1Id = offer1Res.json().id as string;

    // 6. Capacity & Waitlist check: 2nd application tries to grab full section 6A -> 409 Conflict!
    const app2Res = await app.inject({
      method: 'POST',
      url: '/api/v1/admissions/applications',
      headers: { authorization: `Bearer ${officer.token}` },
      payload: {
        schoolId,
        campusId: campusAId,
        academicYearId: ayId,
        gradeId,
        childFirstName: 'Vikram',
        childLastName: 'Reddy',
        childDob: '2015-09-01',
        guardianName: 'Kiran Reddy',
        guardianPhone: '9848099887',
        submitImmediately: true,
      },
    });
    expect(app2Res.statusCode).toBe(201);
    const app2Id = app2Res.json().application.id as string;

    const fullSectionOffer = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/applications/${app2Id}/offers`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: {
        sectionId: secCap1Id,
        depositAmountPaise: 1500000,
        expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      },
    });
    expect(fullSectionOffer.statusCode).toBe(409);

    const wlRes = await app.inject({
      method: 'POST',
      url: '/api/v1/admissions/waitlists',
      headers: { authorization: `Bearer ${officer.token}` },
      payload: { applicationId: app2Id, priorityReason: 'seat_full' },
    });
    expect(wlRes.statusCode).toBe(201);
    expect(wlRes.json().position).toBe(1);

    // Promote succeeds because 6B has open seats!
    const promoteRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/waitlists/${wlRes.json().id}/promote`,
      headers: { authorization: `Bearer ${officer.token}` },
    });
    expect(promoteRes.statusCode).toBe(201);
    expect(promoteRes.json().waitlist.status).toBe('promoted');

    // 7. Accept Offer 1, capture sandbox deposit, and atomically convert to Student + Canonical Guardian
    const acceptOfferRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/offers/${offer1Id}/respond`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: { decision: 'accepted' },
    });
    expect(acceptOfferRes.statusCode).toBe(201);

    const intentRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/applications/${app1Id}/payment-intents`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: { purpose: 'admission_deposit', offerId: offer1Id, amountPaise: 1500000 },
    });
    expect(intentRes.statusCode).toBe(201);

    const captureRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/payments/${intentRes.json().id}/capture-sandbox`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: {},
    });
    expect(captureRes.statusCode).toBe(201);
    expect(captureRes.json().receiptNumber).toMatch(/^SBX-ADM-/);

    const conv1Res = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/applications/${app1Id}/convert`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: { sectionId: secCap1Id },
    });
    expect(conv1Res.statusCode).toBe(201);
    expect(conv1Res.json().student.admissionNumber).toBe('DEC-26-0001');
    expect(conv1Res.json().enrolment.rollNumber).toBe(1);
    expect(conv1Res.json().lifecycleEvent.eventType).toBe('admitted');
    const guardian1Id = conv1Res.json().guardian.id as string;

    // Double conversion attempt MUST return 409 Conflict
    const doubleConv = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/applications/${app1Id}/convert`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: { sectionId: secCap1Id },
    });
    expect(doubleConv.statusCode).toBe(409);

    // 8. Public Applicant Portal + Duplicate Detection + Sibling Deduplication (zero duplicate guardians!)
    const catalogRes = await app.inject({
      method: 'GET',
      url: `/api/v1/admissions/portal/catalog?orgSlug=${orgSlug}&schoolCode=${schoolCode}`,
    });
    expect(catalogRes.statusCode).toBe(200);
    expect(catalogRes.json().schoolName).toBe('Deccan Public School');

    const siblingPortalRes = await app.inject({
      method: 'POST',
      url: '/api/v1/admissions/portal/apply',
      payload: {
        organizationSlug: orgSlug,
        schoolCode,
        campusId: campusAId,
        academicYearId: ayId,
        gradeId,
        childFirstName: 'Anvi',
        childLastName: 'Kumar',
        childDob: '2016-06-15',
        guardianName: 'Suresh Kumar',
        guardianPhone: '9848011223',
        guardianEmail: 'suresh.kumar@example.test',
        submitImmediately: true,
      },
    });
    expect(siblingPortalRes.statusCode).toBe(201);
    const siblingAppId = siblingPortalRes.json().application.id as string;
    const siblingTrackCode = siblingPortalRes.json().application.trackingCode as string;
    expect(siblingPortalRes.json().duplicatesDetected.length).toBeGreaterThan(0);

    // Portal track with wrong phone fails 404
    const badTrack = await app.inject({
      method: 'POST',
      url: '/api/v1/admissions/portal/track',
      payload: { trackingCode: siblingTrackCode, guardianPhone: '9999900000' },
    });
    expect(badTrack.statusCode).toBe(404);

    const goodTrack = await app.inject({
      method: 'POST',
      url: '/api/v1/admissions/portal/track',
      payload: { trackingCode: siblingTrackCode, guardianPhone: '+91 98480-11223' },
    });
    expect(goodTrack.statusCode).toBe(200);
    expect(goodTrack.json().application.childName).toBe('Anvi Kumar');

    // Convert sibling into section 6B -> shares exact SAME canonical guardian row without duplicates!
    const convSiblingRes = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/applications/${siblingAppId}/convert`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: { sectionId: sec6BId },
    });
    expect(convSiblingRes.statusCode).toBe(201);
    expect(convSiblingRes.json().student.admissionNumber).toBe('DEC-26-0002');
    expect(convSiblingRes.json().guardian.id).toBe(guardian1Id);

    // Verify Attribution report counts enquiry -> application -> conversion
    const reportRes = await app.inject({
      method: 'GET',
      url: '/api/v1/admissions/attribution-report',
      headers: { authorization: `Bearer ${officer.token}` },
    });
    expect(reportRes.statusCode).toBe(200);
    expect(reportRes.json().totals.converted).toBe(2);

    // 9. Cross-campus RLS negative check: Campus B Admin sees 0 applications/students from Campus A
    const campusBOverview = await app.inject({
      method: 'GET',
      url: '/api/v1/admissions/overview',
      headers: { authorization: `Bearer ${campusBAdmin.token}` },
    });
    expect(campusBOverview.statusCode).toBe(200);
    expect(campusBOverview.json().applications).toHaveLength(0);
    expect(campusBOverview.json().recentStudents).toHaveLength(0);

    // 10. DB-level verification: canonical guardians = 1, students = 2, outbox + audit recorded, and suspended blocks student writes
    await withTenantContext(appSql, { organizationId: orgId }, async (tx) => {
      const gRows = await tx.select().from(guardians).where(eq(guardians.schoolId, schoolId));
      expect(gRows).toHaveLength(1);
      const sRows = await tx.select().from(students).where(eq(students.schoolId, schoolId));
      expect(sRows).toHaveLength(2);
      const evRows = await tx
        .select()
        .from(outboxEvents)
        .where(eq(outboxEvents.eventType, 'admissions.student.converted.v1'));
      expect(evRows.length).toBeGreaterThanOrEqual(2);
      const audRows = await tx.select().from(auditEvents).where(eq(auditEvents.organizationId, orgId));
      expect(audRows.some((a) => a.action === 'admissions.application.converted')).toBe(true);

      // Simulate suspension -> assert app2 conversion is rejected with 403
      await tx
        .update(subscriptions)
        .set({ status: 'suspended' })
        .where(eq(subscriptions.organizationId, orgId));
    });

    const suspendedConvert = await app.inject({
      method: 'POST',
      url: `/api/v1/admissions/applications/${app2Id}/convert`,
      headers: { authorization: `Bearer ${officer.token}` },
      payload: { sectionId: sec6BId },
    });
    expect(suspendedConvert.statusCode).toBe(403);
  });
});
