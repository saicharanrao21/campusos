import { z } from 'zod';

export const CreateVehicleSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  registrationNo: z.string().min(4).max(32),
  capacity: z.number().int().min(4).max(80).default(40),
  vehicleType: z.enum(['bus', 'van', 'tempo']).default('bus'),
  permitExpiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fitnessExpiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  insuranceExpiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  gpsDeviceImei: z.string().max(32).optional(),
});

export const CreateTransportRouteSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  code: z.string().min(2).max(24),
  name: z.string().min(2).max(120),
  vehicleId: z.string().uuid(),
  assignedDriverUserId: z.string().uuid(),
  attendantName: z.string().max(120).optional(),
  monthlyFeePaise: z.number().int().min(0).default(250000),
  direction: z.enum(['pickup', 'drop', 'round_trip']).default('round_trip'),
  stops: z
    .array(
      z.object({
        stopOrder: z.number().int().min(1).max(100),
        name: z.string().min(2).max(120),
        latMicrodeg: z.number().int().min(-90_000_000).max(90_000_000),
        lngMicrodeg: z.number().int().min(-180_000_000).max(180_000_000),
        scheduledTime: z.string().regex(/^\d{2}:\d{2}$/),
      }),
    )
    .default([]),
});

export const AssignStudentRouteSchema = z.object({
  routeId: z.string().uuid(),
  stopId: z.string().uuid(),
  studentId: z.string().uuid(),
});

export const StartTripSchema = z.object({
  routeId: z.string().uuid(),
  tripDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tripType: z.enum(['morning_pickup', 'afternoon_drop']).default('morning_pickup'),
  precheckPassed: z.boolean(),
  precheckNotes: z.record(z.string(), z.boolean()).default({
    brakesOk: true,
    firstAidKitOk: true,
    fireExtinguisherOk: true,
    tyresOk: true,
  }),
});

export const RecordGpsTelemetrySchema = z.object({
  latMicrodeg: z.number().int().min(-90_000_000).max(90_000_000),
  lngMicrodeg: z.number().int().min(-180_000_000).max(180_000_000),
  speedKmh: z.number().int().min(0).max(150).default(35),
  headingDeg: z.number().int().min(0).max(360).default(0),
});

export const RecordBoardingOrDropSchema = z.object({
  studentId: z.string().uuid(),
  clientOperationId: z.string().min(4).max(120),
  eventType: z.enum(['boarded', 'dropped', 'no_show']),
  authorizedPickupId: z.string().uuid().optional(),
  guardianId: z.string().uuid().optional(),
  pickupPersonName: z.string().max(120).optional(),
  verificationMethod: z
    .enum(['qr_card', 'otp', 'guardian_registry', 'driver_manifest'])
    .default('guardian_registry'),
});

export const TriggerTransportIncidentSchema = z.object({
  tripId: z.string().uuid(),
  incidentType: z.enum(['sos_emergency', 'breakdown', 'traffic_delay', 'route_deviation']).default('sos_emergency'),
  severity: z.enum(['critical', 'high', 'medium']).default('critical'),
  description: z.string().min(3).max(800),
  latMicrodeg: z.number().int().optional(),
  lngMicrodeg: z.number().int().optional(),
});

export const LogVehicleMaintenanceSchema = z.object({
  vehicleId: z.string().uuid(),
  logType: z.enum(['fuel', 'service', 'repair', 'tire']).default('fuel'),
  odometerKm: z.number().int().min(0),
  costPaise: z.number().int().min(0),
  vendorName: z.string().min(2).max(120),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
