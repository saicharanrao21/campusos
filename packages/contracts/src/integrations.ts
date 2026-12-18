import { z } from 'zod';

export const RegisterCredentialRefSchema = z.object({
  schoolId: z.string().uuid(),
  providerCategory: z.enum(['payments', 'sms_dlt', 'whatsapp', 'email', 'push', 'gps', 'lms', 'biometric', 'tally']),
  providerKey: z.string().min(2).max(60),
  kmsRef: z.string().min(6).max(200),
});

export const CreateApiClientSchema = z.object({
  schoolId: z.string().uuid(),
  name: z.string().min(2).max(120),
  scopes: z.array(z.string().min(2).max(80)).min(1),
});

export const CreateWebhookEndpointSchema = z.object({
  schoolId: z.string().uuid(),
  url: z.string().url().max(400),
  events: z.array(z.string().min(3).max(80)).min(1),
});

export const PairBiometricDeviceSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  deviceCode: z.string().min(3).max(60),
  vendorModel: z.enum(['zkteco', 'essl']),
  maxClockDriftSeconds: z.number().int().min(30).max(900).default(120),
});

export const BiometricPunchEventSchema = z.object({
  clientOperationId: z.string().min(4).max(120),
  employeeId: z.string().uuid(),
  cardUid: z.string().min(2).max(60),
  punchAtIso: z.string().datetime(),
  direction: z.enum(['in', 'out']).default('in'),
});

export const IngestBiometricBatchSchema = z.object({
  deviceCode: z.string().min(3).max(60),
  sentAtEpochSeconds: z.number().int().positive(),
  events: z.array(BiometricPunchEventSchema).min(1).max(500),
});

export const TallyBridgeSyncSchema = z.object({
  schoolId: z.string().uuid(),
  companyName: z.string().min(2).max(160),
  ledgerMappings: z.record(z.string(), z.string()),
});

export const RegulatoryExportSchema = z.object({
  schoolId: z.string().uuid(),
  framework: z.enum(['udise_plus', 'cbse_loc']),
  academicYearLabel: z.string().min(4).max(20),
});
