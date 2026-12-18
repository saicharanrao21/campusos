import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { students } from './admissions.js';
import { campuses } from './core.js';
import { users } from './identity.js';

export const vehicles = pgTable(
  'vehicles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id')
      .notNull()
      .references(() => campuses.id, { onDelete: 'cascade' }),
    registrationNo: text('registration_no').notNull(),
    capacity: integer('capacity').notNull().default(40),
    vehicleType: text('vehicle_type').notNull().default('bus'),
    permitExpiryDate: text('permit_expiry_date').notNull(),
    fitnessExpiryDate: text('fitness_expiry_date').notNull(),
    insuranceExpiryDate: text('insurance_expiry_date'),
    gpsDeviceImei: text('gps_device_imei'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('vehicles_school_reg_uq').on(t.schoolId, t.registrationNo)],
);

export const transportRoutes = pgTable(
  'transport_routes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id')
      .notNull()
      .references(() => campuses.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    vehicleId: uuid('vehicle_id')
      .notNull()
      .references(() => vehicles.id, { onDelete: 'restrict' }),
    assignedDriverUserId: uuid('assigned_driver_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    attendantName: text('attendant_name'),
    monthlyFeePaise: integer('monthly_fee_paise').notNull().default(250000),
    direction: text('direction').notNull().default('round_trip'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('transport_routes_campus_code_uq').on(t.campusId, t.code)],
);

export const routeStops = pgTable(
  'route_stops',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    routeId: uuid('route_id')
      .notNull()
      .references(() => transportRoutes.id, { onDelete: 'cascade' }),
    stopOrder: integer('stop_order').notNull(),
    name: text('name').notNull(),
    latMicrodeg: integer('lat_microdeg').notNull(),
    lngMicrodeg: integer('lng_microdeg').notNull(),
    scheduledTime: text('scheduled_time').notNull(),
  },
  (t) => [uniqueIndex('route_stops_route_order_uq').on(t.routeId, t.stopOrder)],
);

export const studentRouteAssignments = pgTable(
  'student_route_assignments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    routeId: uuid('route_id')
      .notNull()
      .references(() => transportRoutes.id, { onDelete: 'cascade' }),
    stopId: uuid('stop_id')
      .notNull()
      .references(() => routeStops.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('stu_route_assign_uq').on(t.studentId, t.routeId)],
);

export const transportTrips = pgTable('transport_trips', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  routeId: uuid('route_id')
    .notNull()
    .references(() => transportRoutes.id, { onDelete: 'cascade' }),
  vehicleId: uuid('vehicle_id')
    .notNull()
    .references(() => vehicles.id, { onDelete: 'restrict' }),
  driverUserId: uuid('driver_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  tripDate: text('trip_date').notNull(),
  tripType: text('trip_type').notNull().default('morning_pickup'),
  precheckPassed: boolean('precheck_passed').notNull().default(false),
  precheckNotes: jsonb('precheck_notes').$type<Record<string, boolean>>().notNull().default({}),
  status: text('status').notNull().default('in_progress'),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

export const tripGpsEvents = pgTable('trip_gps_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  tripId: uuid('trip_id')
    .notNull()
    .references(() => transportTrips.id, { onDelete: 'cascade' }),
  latMicrodeg: integer('lat_microdeg').notNull(),
  lngMicrodeg: integer('lng_microdeg').notNull(),
  speedKmh: integer('speed_kmh').notNull().default(0),
  headingDeg: integer('heading_deg').notNull().default(0),
  etaMinutes: integer('eta_minutes').notNull().default(10),
  recordedAt: timestamp('recorded_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tripBoardingEvents = pgTable(
  'trip_boarding_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    tripId: uuid('trip_id')
      .notNull()
      .references(() => transportTrips.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    clientOperationId: text('client_operation_id').notNull(),
    eventType: text('event_type').notNull(),
    pickupPersonName: text('pickup_person_name'),
    authorizedPickupId: uuid('authorized_pickup_id'),
    guardianId: uuid('guardian_id'),
    verificationMethod: text('verification_method').notNull().default('guardian_registry'),
    recordedByUserId: uuid('recorded_by_user_id').notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('trip_boarding_client_op_uq').on(t.tripId, t.clientOperationId)],
);

export const transportIncidents = pgTable('transport_incidents', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  tripId: uuid('trip_id')
    .notNull()
    .references(() => transportTrips.id, { onDelete: 'cascade' }),
  routeId: uuid('route_id').notNull(),
  reportedByUserId: uuid('reported_by_user_id').notNull(),
  incidentType: text('incident_type').notNull().default('sos_emergency'),
  severity: text('severity').notNull().default('critical'),
  description: text('description').notNull(),
  latMicrodeg: integer('lat_microdeg'),
  lngMicrodeg: integer('lng_microdeg'),
  status: text('status').notNull().default('open'),
  resolvedByUserId: uuid('resolved_by_user_id'),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const vehicleMaintenanceLogs = pgTable('vehicle_maintenance_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  vehicleId: uuid('vehicle_id')
    .notNull()
    .references(() => vehicles.id, { onDelete: 'cascade' }),
  logType: text('log_type').notNull().default('fuel'),
  odometerKm: integer('odometer_km').notNull(),
  costPaise: integer('cost_paise').notNull(),
  vendorName: text('vendor_name').notNull(),
  serviceDate: text('service_date').notNull(),
  recordedByUserId: uuid('recorded_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
