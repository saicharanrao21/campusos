import { z } from 'zod';

export const PlanCodeSchema = z.string().min(2).max(40).regex(/^[A-Z0-9_]+$/);

export const CreatePlanSchema = z.object({
  code: PlanCodeSchema,
  name: z.string().min(2).max(120),
  monthlyBasePaise: z.number().int().min(0),
  perStudentPaise: z.number().int().min(0).default(0),
  maxSchools: z.number().int().min(1).default(1),
  maxCampuses: z.number().int().min(1).default(1),
  maxStudents: z.number().int().min(1).default(500),
  maxSmsPerMonth: z.number().int().min(0).default(5000),
  features: z.array(z.string()).default([]),
});

export const AssignSubscriptionSchema = z.object({
  organizationId: z.string().uuid(),
  planCode: PlanCodeSchema,
  billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
  trialDays: z.number().int().min(0).max(90).default(14),
});

export const SubscriptionTransitionSchema = z.object({
  action: z.enum(['activate', 'enter_grace', 'suspend', 'reactivate']),
  reason: z.string().min(3).max(400),
  graceDays: z.number().int().min(1).max(60).optional(),
});

export const IssueSaasInvoiceSchema = z.object({
  organizationId: z.string().uuid(),
  subtotalPaise: z.number().int().min(1),
  gstRateBps: z.number().int().min(0).max(2800).default(1800), // 18.00%
  sacCode: z.string().default('998314'),
  buyerState: z.string().min(2).max(40).default('TG'),
  sellerState: z.string().min(2).max(40).default('TG'),
  description: z.string().min(3).max(240),
});

export const IssueSaasCreditNoteSchema = z.object({
  invoiceId: z.string().uuid(),
  refundPaise: z.number().int().min(1),
  reason: z.string().min(3).max(300),
});

export const RecordUsageSchema = z.object({
  metricKey: z.enum(['active_students', 'sms_sent', 'storage_mb']),
  quantity: z.number().int().min(1),
});

export const RegisterDomainSchema = z.object({
  domain: z
    .string()
    .min(4)
    .max(180)
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, 'Enter a valid domain or subdomain'),
  isPrimary: z.boolean().default(false),
});

export const UpdateBrandingSchema = z.object({
  portalTitle: z.string().min(2).max(120),
  primaryHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  logoUrl: z.string().max(400).optional().nullable(),
  supportEmail: z.string().email().optional().nullable(),
});

export const UpdateOrgProfileSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  gstin: z.string().regex(/^[0-9A-Z]{15}$/).optional().nullable(),
  billingEmail: z.string().email().optional().nullable(),
  billingState: z.string().min(2).max(40).optional(),
});

export const CreateTicketSchema = z.object({
  subject: z.string().min(4).max(180),
  description: z.string().min(10).max(2000),
  severity: z.enum(['P1', 'P2', 'P3', 'P4']).default('P3'),
  workflowArea: z.string().min(2).max(80).default('general'),
});

export const UpdateTicketSchema = z.object({
  status: z.enum(['open', 'in_progress', 'waiting_customer', 'resolved', 'closed']).optional(),
  comment: z.string().min(1).max(1500).optional(),
});

export const UpsertFeatureFlagSchema = z.object({
  key: z.string().min(2).max(80).regex(/^[a-z0-9_.-]+$/),
  organizationId: z.string().uuid().nullable().optional(),
  enabled: z.boolean(),
  description: z.string().max(300).default(''),
});

export const CreateIncidentSchema = z.object({
  title: z.string().min(4).max(180),
  severity: z.enum(['minor', 'major', 'critical']),
  affectedComponents: z.array(z.string()).default(['api']),
  summary: z.string().min(5).max(1000),
});

export const UpdateIncidentSchema = z.object({
  status: z.enum(['investigating', 'identified', 'monitoring', 'resolved']),
  summary: z.string().min(5).max(1000),
});
