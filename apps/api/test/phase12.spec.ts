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
  'Phase 12 Transport, Fleet Permits, Routes, Driver Route ABAC, GPS/ETA, Authorized Guardian Pickup & SOS (TST-018)',
  () => {
    let app: NestFastifyApplication;
    let adminSql: postgres.Sql;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase12-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase12-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase12-test-cookie-secret-minimum-32-chars';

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

    it('blocks Driver (ROLE-015) from starting trips or verifying pickups outside assigned route or unauthorized pickup list (TST-018)', async () => {
      const uid = randomUUID().slice(0, 8);

      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register-org',
        payload: {
          organizationName: `Periyar Fleet ${uid}`,
          organizationSlug: `periyar-${uid}`,
          schoolCode: 'PER',
          schoolName: 'Periyar Public School',
          campusCode: 'MAIN',
          campusName: 'Main Campus',
          ownerName: 'Fleet Principal',
          ownerEmail: `director-${uid}@periyar.test`,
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
          payload: { schoolId, code: '4', name: 'Grade 4', sortOrder: 4 },
        })
      ).json().id as string;
      const secId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/sections',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, campusId, academicYearId: ayId, gradeId, name: '4A', capacity: 40 },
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
            childLastName: 'Rider',
            childDob: '2017-02-01',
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

      const stuAId = await admit('Karthik', '9848033301');
      const stuBId = await admit('Divya', '9848033302');

      const invite = async (roleId: string, prefix: string) => {
        const email = `${prefix}-${uid}@periyar.test`;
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

      const transportMgr = await invite('ROLE-014', 'transport-mgr');
      const driverA = await invite('ROLE-015', 'driver-a');
      const driverB = await invite('ROLE-015', 'driver-b');
      const parentA = await invite('ROLE-017', 'parent-a');

      // Link Parent A & Authorized Pickup exclusively for Student A; another Authorized Pickup for Student B
      const guardianARes = await app.inject({
        method: 'POST',
        url: `/api/v1/students/${stuAId}/guardians`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          fullName: 'Karthik Mother',
          phone: '9848033301',
          relationship: 'mother',
          isPrimary: true,
          linkUserId: parentA.userId,
        },
      });
      const guardianAId = guardianARes.json().id as string;

      const pickupARes = await app.inject({
        method: 'POST',
        url: `/api/v1/students/${stuAId}/authorized-pickups`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          fullName: 'Uncle Suresh',
          phone: '9848033399',
          relationship: 'uncle',
          idProofType: 'aadhaar_masked',
          idLast4: '8844',
        },
      });
      expect(pickupARes.statusCode).toBe(201);
      const pickupAId = pickupARes.json().id as string;

      const pickupBRes = await app.inject({
        method: 'POST',
        url: `/api/v1/students/${stuBId}/authorized-pickups`,
        headers: { authorization: `Bearer ${ownerToken}` },
        payload: {
          fullName: 'Stranger For A',
          phone: '9848033388',
          relationship: 'uncle',
          idProofType: 'voter_id',
          idLast4: '1122',
        },
      });
      const pickupBId = pickupBRes.json().id as string;

      // 1. Fleet Vehicles (Bus A valid, Bus Expired permit -> blocks trip start 409!)
      const busARes = await app.inject({
        method: 'POST',
        url: '/api/v1/transport/vehicles',
        headers: { authorization: `Bearer ${transportMgr.token}` },
        payload: {
          schoolId,
          campusId,
          registrationNo: `KA01AB1001-${uid}`,
          capacity: 40,
          vehicleType: 'bus',
          permitExpiryDate: '2027-12-31',
          fitnessExpiryDate: '2027-12-31',
        },
      });
      expect(busARes.statusCode).toBe(201);

      const expiredBusRes = await app.inject({
        method: 'POST',
        url: '/api/v1/transport/vehicles',
        headers: { authorization: `Bearer ${transportMgr.token}` },
        payload: {
          schoolId,
          campusId,
          registrationNo: `KA01EX9999-${uid}`,
          capacity: 20,
          permitExpiryDate: '2025-01-01',
          fitnessExpiryDate: '2027-12-31',
        },
      });
      expect(expiredBusRes.statusCode).toBe(201);

      // 2. Routes & Stops (Route A assigned strictly to Driver A; Route B expired vehicle for Driver B)
      const routeARes = await app.inject({
        method: 'POST',
        url: '/api/v1/transport/routes',
        headers: { authorization: `Bearer ${transportMgr.token}` },
        payload: {
          schoolId,
          campusId,
          code: 'RT-01',
          name: 'Indiranagar North Loop',
          vehicleId: busARes.json().id,
          assignedDriverUserId: driverA.userId,
          attendantName: 'Ramesh Attendant',
          stops: [
            { stopOrder: 1, name: 'Domlur Flyover', latMicrodeg: 12961110, lngMicrodeg: 77638700, scheduledTime: '07:45' },
            { stopOrder: 2, name: 'School Campus Gate', latMicrodeg: 12971590, lngMicrodeg: 77594560, scheduledTime: '08:15' },
          ],
        },
      });
      expect(routeARes.statusCode).toBe(201);
      const routeAId = routeARes.json().route.id as string;
      const stop1Id = routeARes.json().stops[0].id as string;

      const routeExpiredRes = await app.inject({
        method: 'POST',
        url: '/api/v1/transport/routes',
        headers: { authorization: `Bearer ${transportMgr.token}` },
        payload: {
          schoolId,
          campusId,
          code: 'RT-EXP',
          name: 'Expired Permit Route',
          vehicleId: expiredBusRes.json().id,
          assignedDriverUserId: driverB.userId,
        },
      });

      // Assign ONLY Student A to Route A (Student B is NOT assigned to Route A!)
      await app.inject({
        method: 'POST',
        url: '/api/v1/transport/assignments',
        headers: { authorization: `Bearer ${transportMgr.token}` },
        payload: { routeId: routeAId, stopId: stop1Id, studentId: stuAId },
      });

      // 3. NEGATIVE TST-018(A): Driver B CANNOT start trip on Route A (unassigned route -> 403)!
      const driverBWrongRoute = await app.inject({
        method: 'POST',
        url: '/api/v1/transport/trips/start',
        headers: { authorization: `Bearer ${driverB.token}` },
        payload: { routeId: routeAId, tripDate: '2026-09-01', precheckPassed: true },
      });
      expect(driverBWrongRoute.statusCode).toBe(403);

      // Expired permit vehicle MUST block trip start 409!
      const expiredStart = await app.inject({
        method: 'POST',
        url: '/api/v1/transport/trips/start',
        headers: { authorization: `Bearer ${driverB.token}` },
        payload: { routeId: routeExpiredRes.json().route.id, tripDate: '2026-09-01', precheckPassed: true },
      });
      expect(expiredStart.statusCode).toBe(409);

      // Precheck failed must reject 400!
      const failedPrecheck = await app.inject({
        method: 'POST',
        url: '/api/v1/transport/trips/start',
        headers: { authorization: `Bearer ${driverA.token}` },
        payload: { routeId: routeAId, tripDate: '2026-09-01', precheckPassed: false },
      });
      expect(failedPrecheck.statusCode).toBe(400);

      // 4. Driver A starts valid Trip -> GPS telemetry computes ETA -> Idempotent Boarding
      const startOk = await app.inject({
        method: 'POST',
        url: '/api/v1/transport/trips/start',
        headers: { authorization: `Bearer ${driverA.token}` },
        payload: { routeId: routeAId, tripDate: '2026-09-01', tripType: 'afternoon_drop', precheckPassed: true },
      });
      expect(startOk.statusCode).toBe(201);
      const tripId = startOk.json().id as string;

      const gpsOk = await app.inject({
        method: 'POST',
        url: `/api/v1/transport/trips/${tripId}/gps`,
        headers: { authorization: `Bearer ${driverA.token}` },
        payload: { latMicrodeg: 12961110, lngMicrodeg: 77638700, speedKmh: 30, headingDeg: 270 },
      });
      expect(gpsOk.statusCode).toBe(201);
      expect(gpsOk.json().etaMinutes).toBeGreaterThanOrEqual(1);

      // Driver B CANNOT hijack GPS telemetry, boarding, or incidents on Driver A's active trip!
      const driverBGpsHijack = await app.inject({
        method: 'POST',
        url: `/api/v1/transport/trips/${tripId}/gps`,
        headers: { authorization: `Bearer ${driverB.token}` },
        payload: { latMicrodeg: 12961110, lngMicrodeg: 77638700, speedKmh: 30 },
      });
      expect(driverBGpsHijack.statusCode).toBe(403);

      const driverBBoardHijack = await app.inject({
        method: 'POST',
        url: `/api/v1/transport/trips/${tripId}/boarding`,
        headers: { authorization: `Bearer ${driverB.token}` },
        payload: { studentId: stuAId, clientOperationId: `hijack-${uid}`, eventType: 'boarded' },
      });
      expect(driverBBoardHijack.statusCode).toBe(403);

      // Student B not assigned to Route A MUST fail 403!
      const unassignedStuBoard = await app.inject({
        method: 'POST',
        url: `/api/v1/transport/trips/${tripId}/boarding`,
        headers: { authorization: `Bearer ${driverA.token}` },
        payload: { studentId: stuBId, clientOperationId: `stub-${uid}`, eventType: 'boarded' },
      });
      expect(unassignedStuBoard.statusCode).toBe(403);

      // Driver A boards Student A + idempotent replay (CAT-155)
      const boardRes = await app.inject({
        method: 'POST',
        url: `/api/v1/transport/trips/${tripId}/boarding`,
        headers: { authorization: `Bearer ${driverA.token}` },
        payload: { studentId: stuAId, clientOperationId: `brd-${uid}`, eventType: 'boarded' },
      });
      expect(boardRes.statusCode).toBe(201);
      expect(boardRes.json().duplicateIgnored).toBe(false);

      const boardReplay = await app.inject({
        method: 'POST',
        url: `/api/v1/transport/trips/${tripId}/boarding`,
        headers: { authorization: `Bearer ${driverA.token}` },
        payload: { studentId: stuAId, clientOperationId: `brd-${uid}`, eventType: 'boarded' },
      });
      expect(boardReplay.json().duplicateIgnored).toBe(true);

      // 5. NEGATIVE TST-018(B): Driver A CANNOT drop off Student A to unverified person or another student's pickup (403)!
      const dropNoAuth = await app.inject({
        method: 'POST',
        url: `/api/v1/transport/trips/${tripId}/boarding`,
        headers: { authorization: `Bearer ${driverA.token}` },
        payload: {
          studentId: stuAId,
          clientOperationId: `drp-noauth-${uid}`,
          eventType: 'dropped',
          pickupPersonName: 'Random Stranger',
        },
      });
      expect(dropNoAuth.statusCode).toBe(403);

      const dropWrongStudentPickup = await app.inject({
        method: 'POST',
        url: `/api/v1/transport/trips/${tripId}/boarding`,
        headers: { authorization: `Bearer ${driverA.token}` },
        payload: {
          studentId: stuAId,
          clientOperationId: `drp-wrong-${uid}`,
          eventType: 'dropped',
          authorizedPickupId: pickupBId, // Student B's pickup ID!
        },
      });
      expect(dropWrongStudentPickup.statusCode).toBe(403);

      // Valid Drop via active Authorized Pickup OR Linked Guardian succeeds!
      const dropValid = await app.inject({
        method: 'POST',
        url: `/api/v1/transport/trips/${tripId}/boarding`,
        headers: { authorization: `Bearer ${driverA.token}` },
        payload: {
          studentId: stuAId,
          clientOperationId: `drp-ok-${uid}`,
          eventType: 'dropped',
          authorizedPickupId: pickupAId,
          guardianId: guardianAId,
          pickupPersonName: 'Uncle Suresh',
        },
      });
      expect(dropValid.statusCode).toBe(201);

      // 6. SOS incident, Fuel/Maintenance, Parent Portal live view & Trip Close (CAT-093..095)
      const sosRes = await app.inject({
        method: 'POST',
        url: '/api/v1/transport/incidents',
        headers: { authorization: `Bearer ${driverA.token}` },
        payload: {
          tripId,
          incidentType: 'traffic_delay',
          severity: 'medium',
          description: 'Signal blockage at Domlur Junction (+10 min delay)',
        },
      });
      expect(sosRes.statusCode).toBe(201);

      const maintRes = await app.inject({
        method: 'POST',
        url: '/api/v1/transport/maintenance',
        headers: { authorization: `Bearer ${transportMgr.token}` },
        payload: {
          vehicleId: busARes.json().id,
          logType: 'fuel',
          odometerKm: 24500,
          costPaise: 450000,
          vendorName: 'IndianOil Depot Indiranagar',
          serviceDate: '2026-09-01',
        },
      });
      expect(maintRes.statusCode).toBe(201);

      const parentPortal = await app.inject({
        method: 'GET',
        url: '/api/v1/transport/portal',
        headers: { authorization: `Bearer ${parentA.token}` },
      });
      expect(parentPortal.statusCode).toBe(200);
      expect(parentPortal.json().boardingEvents.length).toBe(2);
      expect(parentPortal.json().latestGps.length).toBe(1);

      const closeRes = await app.inject({
        method: 'POST',
        url: `/api/v1/transport/trips/${tripId}/complete`,
        headers: { authorization: `Bearer ${driverA.token}` },
      });
      expect(closeRes.statusCode).toBe(201);
      expect(closeRes.json().status).toBe('completed');
    });
  },
);
