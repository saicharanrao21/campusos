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
  'Phase 13 Campus Operations Suite: Clinic Privacy, Library Copy Lock, Hostel, Inventory, Visitors, Canteen, Labs & Alumni (TST-019)',
  () => {
    let app: NestFastifyApplication;
    let adminSql: postgres.Sql;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase13-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase13-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase13-test-cookie-secret-minimum-32-chars';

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

    it('enforces Nurse clinic privacy from Teachers and atomic library copy lock under concurrent issue (TST-019)', async () => {
      const uid = randomUUID().slice(0, 8);

      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register-org',
        payload: {
          organizationName: `Vindhya Campus ${uid}`,
          organizationSlug: `vindhya-${uid}`,
          schoolCode: 'VND',
          schoolName: 'Vindhya Public School',
          campusCode: 'MAIN',
          campusName: 'Main Campus',
          ownerName: 'Campus Director',
          ownerEmail: `director-${uid}@vindhya.test`,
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
          payload: { schoolId, code: '8', name: 'Grade 8', sortOrder: 8 },
        })
      ).json().id as string;
      const secId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/sections',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, campusId, academicYearId: ayId, gradeId, name: '8A', capacity: 40 },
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
            childLastName: 'Scholar',
            childDob: '2013-05-12',
            guardianName: `${first} Guardian`,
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

      const stuAId = await admit('Ananya', '9848055501');
      const stuBId = await admit('Rohan', '9848055502');

      const invite = async (roleId: string, prefix: string) => {
        const email = `${prefix}-${uid}@vindhya.test`;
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

      const nurse = await invite('ROLE-016', 'nurse');
      const teacher = await invite('ROLE-012', 'teacher');
      const librarian = await invite('ROLE-013', 'librarian');
      const frontOffice = await invite('ROLE-009', 'front-office');
      const principal = await invite('ROLE-006', 'principal');

      // 1. Clinic Privacy Isolation (TST-019)
      const clinicCreate = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/clinic/visits',
        headers: { authorization: `Bearer ${nurse.token}` },
        payload: {
          schoolId,
          campusId,
          studentId: stuAId,
          symptoms: 'Mild seasonal fever and headache',
          medicationOrFirstAid: 'Paracetamol 250mg + rest 30 mins',
          parentNotified: true,
        },
      });
      expect(clinicCreate.statusCode).toBe(201);

      const teacherClinicRead = await app.inject({
        method: 'GET',
        url: '/api/v1/operations/clinic/visits',
        headers: { authorization: `Bearer ${teacher.token}` },
      });
      expect(teacherClinicRead.statusCode).toBe(403);

      const teacherClinicWrite = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/clinic/visits',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          schoolId,
          campusId,
          studentId: stuAId,
          symptoms: 'Unauthorized probe',
          medicationOrFirstAid: 'None',
        },
      });
      expect(teacherClinicWrite.statusCode).toBe(403);

      const teacherOverview = await app.inject({
        method: 'GET',
        url: '/api/v1/operations/overview',
        headers: { authorization: `Bearer ${teacher.token}` },
      });
      expect(teacherOverview.statusCode).toBe(200);
      expect(teacherOverview.json().clinicAccessRestricted).toBe(true);
      expect(teacherOverview.json().clinicVisits).toHaveLength(0);

      const principalClinicRead = await app.inject({
        method: 'GET',
        url: '/api/v1/operations/clinic/visits',
        headers: { authorization: `Bearer ${principal.token}` },
      });
      expect(principalClinicRead.statusCode).toBe(200);
      expect(principalClinicRead.json().length).toBeGreaterThanOrEqual(1);

      // 2. Concurrent Library Copy Lock (TST-019)
      const bookRes = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/library/books',
        headers: { authorization: `Bearer ${librarian.token}` },
        payload: {
          schoolId,
          campusId,
          isbn: `978-93-${uid}`,
          title: 'NCERT Physics Exemplar Class 11',
          author: 'NCERT Board',
          category: 'Science',
          barcodes: [`LIB-${uid}-01`],
        },
      });
      expect(bookRes.statusCode).toBe(201);
      const copyId = bookRes.json().copies[0].id as string;

      const [loan1, loan2] = await Promise.all([
        app.inject({
          method: 'POST',
          url: '/api/v1/operations/library/loans',
          headers: { authorization: `Bearer ${librarian.token}` },
          payload: { copyId, studentId: stuAId, dueDate: '2026-09-20' },
        }),
        app.inject({
          method: 'POST',
          url: '/api/v1/operations/library/loans',
          headers: { authorization: `Bearer ${librarian.token}` },
          payload: { copyId, studentId: stuBId, dueDate: '2026-09-20' },
        }),
      ]);
      const statuses = [loan1.statusCode, loan2.statusCode].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const winningLoanId = loan1.statusCode === 201 ? (loan1.json().id as string) : (loan2.json().id as string);
      const retRes = await app.inject({
        method: 'POST',
        url: `/api/v1/operations/library/loans/${winningLoanId}/return`,
        headers: { authorization: `Bearer ${librarian.token}` },
        payload: { finePaise: 5000 },
      });
      expect(retRes.statusCode).toBe(201);
      expect(retRes.json().status).toBe('returned');

      const reissue = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/library/loans',
        headers: { authorization: `Bearer ${librarian.token}` },
        payload: { copyId, studentId: stuBId, dueDate: '2026-10-05' },
      });
      expect(reissue.statusCode).toBe(201);

      // Librarian cannot inspect clinic or manage hostel
      const libClinicDenied = await app.inject({
        method: 'GET',
        url: '/api/v1/operations/clinic/visits',
        headers: { authorization: `Bearer ${librarian.token}` },
      });
      expect(libClinicDenied.statusCode).toBe(403);

      // 3. Hostel Room Capacity Lock
      const roomRes = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/hostel/rooms',
        headers: { authorization: `Bearer ${frontOffice.token}` },
        payload: { schoolId, campusId, blockName: 'Tagore Block', roomNumber: '101', bedCapacity: 1 },
      });
      expect(roomRes.statusCode).toBe(201);
      const roomId = roomRes.json().id as string;

      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/api/v1/operations/hostel/allocations',
            headers: { authorization: `Bearer ${frontOffice.token}` },
            payload: { hostelRoomId: roomId, studentId: stuAId, bedNumber: 'B1' },
          })
        ).statusCode,
      ).toBe(201);

      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/api/v1/operations/hostel/allocations',
            headers: { authorization: `Bearer ${frontOffice.token}` },
            payload: { hostelRoomId: roomId, studentId: stuBId, bedNumber: 'B2' },
          })
        ).statusCode,
      ).toBe(409);

      // 4. Inventory Stock Movement & Fixed Assets
      const itemRes = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/inventory/items',
        headers: { authorization: `Bearer ${frontOffice.token}` },
        payload: { schoolId, campusId, sku: `SKU-${uid}`, name: 'A4 Copier Ream', unit: 'ream', initialQty: 5, unitCostPaise: 24000 },
      });
      expect(itemRes.statusCode).toBe(201);
      const itemId = itemRes.json().id as string;

      const overIssue = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/inventory/movements',
        headers: { authorization: `Bearer ${frontOffice.token}` },
        payload: { itemId, movementType: 'issue_out', quantity: 10, referenceNote: 'Exceed stock' },
      });
      expect(overIssue.statusCode).toBe(409);

      const grn = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/inventory/movements',
        headers: { authorization: `Bearer ${frontOffice.token}` },
        payload: { itemId, movementType: 'grn_in', quantity: 10, referenceNote: 'GRN-2026-01' },
      });
      expect(grn.statusCode).toBe(201);
      expect(grn.json().qtyOnHand).toBe(15);

      const assetRes = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/assets',
        headers: { authorization: `Bearer ${frontOffice.token}` },
        payload: {
          schoolId,
          campusId,
          assetTag: `AST-${uid}`,
          name: 'Interactive Smart Board',
          category: 'IT Equipment',
          purchaseCostPaise: 12500000,
          locationName: 'Room 8A',
        },
      });
      expect(assetRes.statusCode).toBe(201);

      // 5. Front Office, Visitor Check-in/Check-out, Canteen Direct Order, Labs & Alumni
      const visitorIn = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/visitors/checkin',
        headers: { authorization: `Bearer ${frontOffice.token}` },
        payload: {
          schoolId,
          campusId,
          visitorName: 'Ramesh Vendor',
          phone: '9848099988',
          hostName: 'Principal Office',
          purpose: 'Science Lab Equipment Delivery',
        },
      });
      expect(visitorIn.statusCode).toBe(201);
      expect(visitorIn.json().badgeCode).toMatch(/^VIS-/);
      const visitorOut = await app.inject({
        method: 'POST',
        url: `/api/v1/operations/visitors/${visitorIn.json().id}/checkout`,
        headers: { authorization: `Bearer ${frontOffice.token}` },
      });
      expect(visitorOut.statusCode).toBe(201);
      expect(visitorOut.json().status).toBe('checked_out');

      const canteenItem = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/canteen/items',
        headers: { authorization: `Bearer ${frontOffice.token}` },
        payload: { schoolId, campusId, name: 'Millet Idli Plate', pricePaise: 4500 },
      });
      expect(canteenItem.statusCode).toBe(201);
      const orderRes = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/canteen/orders',
        headers: { authorization: `Bearer ${frontOffice.token}` },
        payload: {
          schoolId,
          campusId,
          studentId: stuAId,
          itemId: canteenItem.json().id,
          quantity: 2,
          settlementMode: 'upi_direct',
        },
      });
      expect(orderRes.statusCode).toBe(201);
      expect(orderRes.json().totalPaise).toBe(9000);

      const unsafeLab = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/facilities/bookings',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          schoolId,
          campusId,
          facilityName: 'Chemistry Lab 1',
          facilityType: 'science_lab',
          bookingDate: '2026-09-10',
          timeSlot: '10:00-11:00',
          safetyChecklistPassed: false,
        },
      });
      expect(unsafeLab.statusCode).toBe(400);

      const safeLab = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/facilities/bookings',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          schoolId,
          campusId,
          facilityName: 'Chemistry Lab 1',
          facilityType: 'science_lab',
          bookingDate: '2026-09-10',
          timeSlot: '10:00-11:00',
          safetyChecklistPassed: true,
        },
      });
      expect(safeLab.statusCode).toBe(201);

      const collisionLab = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/facilities/bookings',
        headers: { authorization: `Bearer ${teacher.token}` },
        payload: {
          schoolId,
          campusId,
          facilityName: 'Chemistry Lab 1',
          facilityType: 'science_lab',
          bookingDate: '2026-09-10',
          timeSlot: '10:00-11:00',
          safetyChecklistPassed: true,
        },
      });
      expect(collisionLab.statusCode).toBe(409);

      const alumniRes = await app.inject({
        method: 'POST',
        url: '/api/v1/operations/alumni/events',
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: { schoolId, title: 'Annual Alumni Homecoming', eventDate: '2026-12-15', cohortLabel: 'Batch 2010-2025' },
      });
      expect(alumniRes.statusCode).toBe(201);
    });
  },
);
