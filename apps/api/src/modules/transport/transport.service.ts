import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  type AssignStudentRouteSchema,
  type CreateTransportRouteSchema,
  type CreateVehicleSchema,
  type LogVehicleMaintenanceSchema,
  type RecordBoardingOrDropSchema,
  type RecordGpsTelemetrySchema,
  type StartTripSchema,
  type TriggerTransportIncidentSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import {
  authorizedPickups,
  campuses,
  guardians,
  routeStops,
  schools,
  studentGuardians,
  studentRouteAssignments,
  students,
  transportIncidents,
  transportRoutes,
  transportTrips,
  tripBoardingEvents,
  tripGpsEvents,
  vehicleMaintenanceLogs,
  vehicles,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

@Injectable()
export class TransportService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
  ) {}

  private assertScope(actor: AuthenticatedActor, schoolId: string, campusId?: string | null) {
    if (actor.scope.schoolId && actor.scope.schoolId !== schoolId) {
      throw new ForbiddenException('School-scoped user cannot mutate another school');
    }
    if (campusId && actor.scope.campusId && actor.scope.campusId !== campusId) {
      throw new ForbiddenException('Campus-scoped user cannot mutate another campus');
    }
  }

  private assertDriverAssigned(actor: AuthenticatedActor, assignedDriverUserId: string) {
    if (actor.roleId === 'ROLE-015' && assignedDriverUserId !== actor.userId) {
      throw new ForbiddenException(
        'Driver cannot start trip, stream telemetry, or verify pickup outside assigned route',
      );
    }
  }

  private haversineKm(lat1Deg: number, lon1Deg: number, lat2Deg: number, lon2Deg: number): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2Deg - lat1Deg);
    const dLon = toRad(lon2Deg - lon1Deg);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1Deg)) * Math.cos(toRad(lat2Deg)) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  async getOverview(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [
          schoolList,
          campusList,
          vehicleList,
          routeList,
          stopList,
          assignList,
          tripList,
          gpsList,
          boardingList,
          incidentList,
          maintList,
          studentList,
        ] = await Promise.all([
          tx.select().from(schools).orderBy(asc(schools.name)),
          tx.select().from(campuses).orderBy(asc(campuses.name)),
          tx.select().from(vehicles).orderBy(asc(vehicles.registrationNo)),
          tx.select().from(transportRoutes).orderBy(asc(transportRoutes.code)),
          tx.select().from(routeStops).orderBy(asc(routeStops.stopOrder)),
          tx.select().from(studentRouteAssignments),
          tx.select().from(transportTrips).orderBy(desc(transportTrips.startedAt)),
          tx.select().from(tripGpsEvents).orderBy(desc(tripGpsEvents.recordedAt)),
          tx.select().from(tripBoardingEvents).orderBy(desc(tripBoardingEvents.recordedAt)),
          tx.select().from(transportIncidents).orderBy(desc(transportIncidents.createdAt)),
          tx.select().from(vehicleMaintenanceLogs).orderBy(desc(vehicleMaintenanceLogs.serviceDate)),
          tx.select().from(students).orderBy(asc(students.firstName)),
        ]);

        const isDriver = actor.roleId === 'ROLE-015';
        const myRouteIds = new Set(
          isDriver
            ? routeList.filter((r) => r.assignedDriverUserId === actor.userId).map((r) => r.id)
            : routeList.map((r) => r.id),
        );

        return {
          currentUserId: actor.userId,
          schools: schoolList,
          campuses: campusList,
          vehicles: vehicleList,
          routes: routeList.filter((r) => myRouteIds.has(r.id)),
          stops: stopList.filter((s) => myRouteIds.has(s.routeId)),
          assignments: assignList.filter((a) => myRouteIds.has(a.routeId)),
          trips: tripList.filter((t) => myRouteIds.has(t.routeId)),
          gpsEvents: gpsList.slice(0, 30),
          boardingEvents: boardingList.slice(0, 50),
          incidents: incidentList,
          maintenanceLogs: maintList,
          students: studentList.map((s) => ({
            id: s.id,
            admissionNumber: s.admissionNumber,
            fullName: `${s.firstName} ${s.lastName}`.trim(),
          })),
        };
      },
    );
  }

  async createVehicle(actor: AuthenticatedActor, input: z.infer<typeof CreateVehicleSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [created] = await tx
          .insert(vehicles)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            registrationNo: input.registrationNo,
            capacity: input.capacity,
            vehicleType: input.vehicleType,
            permitExpiryDate: input.permitExpiryDate,
            fitnessExpiryDate: input.fitnessExpiryDate,
            insuranceExpiryDate: input.insuranceExpiryDate ?? null,
            gpsDeviceImei: input.gpsDeviceImei ?? null,
          })
          .returning();
        return created!;
      },
    );
  }

  async createRoute(actor: AuthenticatedActor, input: z.infer<typeof CreateTransportRouteSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [veh] = await tx.select().from(vehicles).where(eq(vehicles.id, input.vehicleId)).limit(1);
        if (!veh) throw new NotFoundException('Vehicle not found');

        const [route] = await tx
          .insert(transportRoutes)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            code: input.code,
            name: input.name,
            vehicleId: input.vehicleId,
            assignedDriverUserId: input.assignedDriverUserId,
            attendantName: input.attendantName ?? null,
            monthlyFeePaise: input.monthlyFeePaise,
            direction: input.direction,
          })
          .returning();

        const stops = [];
        for (const s of input.stops) {
          const [stop] = await tx
            .insert(routeStops)
            .values({
              organizationId: actor.scope.organizationId!,
              schoolId: input.schoolId,
              campusId: input.campusId,
              routeId: route!.id,
              stopOrder: s.stopOrder,
              name: s.name,
              latMicrodeg: s.latMicrodeg,
              lngMicrodeg: s.lngMicrodeg,
              scheduledTime: s.scheduledTime,
            })
            .returning();
          stops.push(stop!);
        }

        return { route: route!, stops };
      },
    );
  }

  async assignStudentRoute(
    actor: AuthenticatedActor,
    input: z.infer<typeof AssignStudentRouteSchema>,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [route] = await tx
          .select()
          .from(transportRoutes)
          .where(eq(transportRoutes.id, input.routeId))
          .limit(1);
        if (!route) throw new NotFoundException('Route not found');
        this.assertScope(actor, route.schoolId, route.campusId);

        const [veh] = await tx.select().from(vehicles).where(eq(vehicles.id, route.vehicleId)).limit(1);
        const existingAssigns = await tx
          .select()
          .from(studentRouteAssignments)
          .where(
            and(
              eq(studentRouteAssignments.routeId, route.id),
              eq(studentRouteAssignments.status, 'active'),
            ),
          );
        if (veh && existingAssigns.length >= veh.capacity) {
          throw new ConflictException(`Route vehicle capacity (${veh.capacity}) reached`);
        }

        const [saved] = await tx
          .insert(studentRouteAssignments)
          .values({
            organizationId: route.organizationId,
            schoolId: route.schoolId,
            campusId: route.campusId,
            routeId: route.id,
            stopId: input.stopId,
            studentId: input.studentId,
            status: 'active',
          })
          .onConflictDoUpdate({
            target: [studentRouteAssignments.studentId, studentRouteAssignments.routeId],
            set: { stopId: input.stopId, status: 'active' },
          })
          .returning();
        return saved!;
      },
    );
  }

  async startTrip(
    actor: AuthenticatedActor,
    input: z.infer<typeof StartTripSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [route] = await tx
          .select()
          .from(transportRoutes)
          .where(eq(transportRoutes.id, input.routeId))
          .limit(1);
        if (!route) throw new NotFoundException('Transport route not found');
        this.assertScope(actor, route.schoolId, route.campusId);
        // TST-018: Driver cannot start trip outside assigned route!
        this.assertDriverAssigned(actor, route.assignedDriverUserId);

        if (!input.precheckPassed) {
          throw new BadRequestException('Pre-trip vehicle safety checklist must pass before departure');
        }

        const [veh] = await tx.select().from(vehicles).where(eq(vehicles.id, route.vehicleId)).limit(1);
        if (!veh) throw new NotFoundException('Route vehicle not found');
        if (veh.permitExpiryDate < input.tripDate || veh.fitnessExpiryDate < input.tripDate) {
          throw new ConflictException('Vehicle permit or fitness certificate is expired for trip date');
        }

        const [trip] = await tx
          .insert(transportTrips)
          .values({
            organizationId: route.organizationId,
            schoolId: route.schoolId,
            campusId: route.campusId,
            routeId: route.id,
            vehicleId: veh.id,
            driverUserId: actor.roleId === 'ROLE-015' ? actor.userId : route.assignedDriverUserId,
            tripDate: input.tripDate,
            tripType: input.tripType,
            precheckPassed: input.precheckPassed,
            precheckNotes: input.precheckNotes,
            status: 'in_progress',
          })
          .returning();

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'transport.trip.started.v1',
          scope: { organizationId: route.organizationId, schoolId: route.schoolId, campusId: route.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: { tripId: trip!.id, routeId: route.id, routeCode: route.code },
        });
        return trip!;
      },
    );
  }

  async recordGps(
    actor: AuthenticatedActor,
    tripId: string,
    input: z.infer<typeof RecordGpsTelemetrySchema>,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [trip] = await tx
          .select()
          .from(transportTrips)
          .where(eq(transportTrips.id, tripId))
          .limit(1);
        if (!trip) throw new NotFoundException('Trip not found');
        this.assertScope(actor, trip.schoolId, trip.campusId);
        this.assertDriverAssigned(actor, trip.driverUserId);

        const stops = await tx
          .select()
          .from(routeStops)
          .where(eq(routeStops.routeId, trip.routeId))
          .orderBy(asc(routeStops.stopOrder));
        const dest = stops[stops.length - 1];
        const distKm = dest
          ? this.haversineKm(
              input.latMicrodeg / 1_000_000,
              input.lngMicrodeg / 1_000_000,
              dest.latMicrodeg / 1_000_000,
              dest.lngMicrodeg / 1_000_000,
            )
          : 4;
        const etaMinutes = Math.max(1, Math.round((distKm / Math.max(15, input.speedKmh)) * 60));

        const [ev] = await tx
          .insert(tripGpsEvents)
          .values({
            organizationId: trip.organizationId,
            schoolId: trip.schoolId,
            campusId: trip.campusId,
            tripId: trip.id,
            latMicrodeg: input.latMicrodeg,
            lngMicrodeg: input.lngMicrodeg,
            speedKmh: input.speedKmh,
            headingDeg: input.headingDeg,
            etaMinutes,
          })
          .returning();
        return ev!;
      },
    );
  }

  async recordBoardingOrDrop(
    actor: AuthenticatedActor,
    tripId: string,
    input: z.infer<typeof RecordBoardingOrDropSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [trip] = await tx
          .select()
          .from(transportTrips)
          .where(eq(transportTrips.id, tripId))
          .limit(1);
        if (!trip) throw new NotFoundException('Trip not found');
        this.assertScope(actor, trip.schoolId, trip.campusId);

        // TST-018: Driver cannot verify pickup or boarding outside assigned route/trip!
        this.assertDriverAssigned(actor, trip.driverUserId);

        const [assign] = await tx
          .select()
          .from(studentRouteAssignments)
          .where(
            and(
              eq(studentRouteAssignments.routeId, trip.routeId),
              eq(studentRouteAssignments.studentId, input.studentId),
              eq(studentRouteAssignments.status, 'active'),
            ),
          )
          .limit(1);
        if (!assign) {
          throw new ForbiddenException('Student is not actively assigned to this bus route');
        }

        // TST-018: Dropoff / handoff verification MUST match an active authorized pickup OR guardian!
        if (input.eventType === 'dropped') {
          let verified = false;
          if (input.authorizedPickupId) {
            const [ap] = await tx
              .select()
              .from(authorizedPickups)
              .where(
                and(
                  eq(authorizedPickups.id, input.authorizedPickupId),
                  eq(authorizedPickups.studentId, input.studentId),
                  eq(authorizedPickups.isActive, true),
                ),
              )
              .limit(1);
            if (ap) verified = true;
          }
          if (!verified && input.guardianId) {
            const [sg] = await tx
              .select()
              .from(studentGuardians)
              .where(
                and(
                  eq(studentGuardians.guardianId, input.guardianId),
                  eq(studentGuardians.studentId, input.studentId),
                ),
              )
              .limit(1);
            if (sg) verified = true;
          }
          if (!verified) {
            throw new ForbiddenException(
              'Unauthorized pickup blocked: handoff person is not in student active guardian or authorized pickup list',
            );
          }
        }

        const inserted = await tx
          .insert(tripBoardingEvents)
          .values({
            organizationId: trip.organizationId,
            schoolId: trip.schoolId,
            campusId: trip.campusId,
            tripId: trip.id,
            studentId: input.studentId,
            clientOperationId: input.clientOperationId,
            eventType: input.eventType,
            pickupPersonName: input.pickupPersonName ?? null,
            authorizedPickupId: input.authorizedPickupId ?? null,
            guardianId: input.guardianId ?? null,
            verificationMethod: input.verificationMethod,
            recordedByUserId: actor.userId,
          })
          .onConflictDoNothing({ target: [tripBoardingEvents.tripId, tripBoardingEvents.clientOperationId] })
          .returning();

        if (!inserted.length) {
          const [existing] = await tx
            .select()
            .from(tripBoardingEvents)
            .where(
              and(
                eq(tripBoardingEvents.tripId, trip.id),
                eq(tripBoardingEvents.clientOperationId, input.clientOperationId),
              ),
            )
            .limit(1);
          return { duplicateIgnored: true, event: existing! };
        }

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: `transport.student.${input.eventType}.v1`,
          scope: { organizationId: trip.organizationId, schoolId: trip.schoolId, campusId: trip.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: { tripId: trip.id, studentId: input.studentId, eventType: input.eventType },
        });

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: trip.organizationId, schoolId: trip.schoolId, campusId: trip.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: `transport.boarding.${input.eventType}`,
          entityType: 'trip_boarding_event',
          entityId: inserted[0]!.id,
          correlationId,
          diff: { studentId: input.studentId },
        });

        return { duplicateIgnored: false, event: inserted[0]! };
      },
    );
  }

  async completeTrip(actor: AuthenticatedActor, tripId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [trip] = await tx.select().from(transportTrips).where(eq(transportTrips.id, tripId)).limit(1);
        if (!trip) throw new NotFoundException('Trip not found');
        this.assertScope(actor, trip.schoolId, trip.campusId);
        this.assertDriverAssigned(actor, trip.driverUserId);

        const [updated] = await tx
          .update(transportTrips)
          .set({ status: 'completed', completedAt: new Date() })
          .where(eq(transportTrips.id, tripId))
          .returning();
        return updated!;
      },
    );
  }

  async triggerIncident(
    actor: AuthenticatedActor,
    input: z.infer<typeof TriggerTransportIncidentSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [trip] = await tx
          .select()
          .from(transportTrips)
          .where(eq(transportTrips.id, input.tripId))
          .limit(1);
        if (!trip) throw new NotFoundException('Trip not found');
        this.assertScope(actor, trip.schoolId, trip.campusId);
        this.assertDriverAssigned(actor, trip.driverUserId);

        const [inc] = await tx
          .insert(transportIncidents)
          .values({
            organizationId: trip.organizationId,
            schoolId: trip.schoolId,
            campusId: trip.campusId,
            tripId: trip.id,
            routeId: trip.routeId,
            reportedByUserId: actor.userId,
            incidentType: input.incidentType,
            severity: input.severity,
            description: input.description,
            latMicrodeg: input.latMicrodeg ?? null,
            lngMicrodeg: input.lngMicrodeg ?? null,
          })
          .returning();

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'transport.sos_alert.triggered.v1',
          scope: { organizationId: trip.organizationId, schoolId: trip.schoolId, campusId: trip.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: { incidentId: inc!.id, tripId: trip.id, severity: input.severity },
        });
        return inc!;
      },
    );
  }

  async logMaintenance(actor: AuthenticatedActor, input: z.infer<typeof LogVehicleMaintenanceSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [veh] = await tx.select().from(vehicles).where(eq(vehicles.id, input.vehicleId)).limit(1);
        if (!veh) throw new NotFoundException('Vehicle not found');
        this.assertScope(actor, veh.schoolId, veh.campusId);

        const [created] = await tx
          .insert(vehicleMaintenanceLogs)
          .values({
            organizationId: veh.organizationId,
            schoolId: veh.schoolId,
            campusId: veh.campusId,
            vehicleId: veh.id,
            logType: input.logType,
            odometerKm: input.odometerKm,
            costPaise: input.costPaise,
            vendorName: input.vendorName,
            serviceDate: input.serviceDate,
            recordedByUserId: actor.userId,
          })
          .returning();
        return created!;
      },
    );
  }

  async getParentTransportView(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, userId: actor.userId },
      async (tx) => {
        const gRows = await tx.select({ id: guardians.id }).from(guardians).where(eq(guardians.userId, actor.userId));
        if (!gRows.length) return { assignments: [], latestGps: [], boardingEvents: [] };
        const links = await tx
          .select({ studentId: studentGuardians.studentId })
          .from(studentGuardians)
          .where(inArray(studentGuardians.guardianId, gRows.map((g) => g.id)));
        const stuIds = links.map((l) => l.studentId);
        if (!stuIds.length) return { assignments: [], latestGps: [], boardingEvents: [] };

        const assigns = await tx
          .select()
          .from(studentRouteAssignments)
          .where(inArray(studentRouteAssignments.studentId, stuIds));
        const routeIds = assigns.map((a) => a.routeId);
        const trips = routeIds.length
          ? await tx.select().from(transportTrips).where(inArray(transportTrips.routeId, routeIds))
          : [];
        const tripIds = trips.map((t) => t.id);
        const [gps, boarding] = tripIds.length
          ? await Promise.all([
              tx
                .select()
                .from(tripGpsEvents)
                .where(inArray(tripGpsEvents.tripId, tripIds))
                .orderBy(desc(tripGpsEvents.recordedAt)),
              tx
                .select()
                .from(tripBoardingEvents)
                .where(
                  and(
                    inArray(tripBoardingEvents.tripId, tripIds),
                    inArray(tripBoardingEvents.studentId, stuIds),
                  ),
                )
                .orderBy(desc(tripBoardingEvents.recordedAt)),
            ])
          : [[], []];

        return { assignments: assigns, latestGps: gps.slice(0, 10), boardingEvents: boarding };
      },
    );
  }
}
