import { z } from 'zod';

export const CommChannelSchema = z.enum(['sms', 'whatsapp', 'email', 'push', 'in_app']);

export const UpsertCommProviderSchema = z.object({
  schoolId: z.string().uuid(),
  channel: z.enum(['sms', 'whatsapp', 'email', 'push']),
  providerKey: z.string().min(2).max(60),
  dltEntityId: z.string().max(40).optional(),
  senderHeader: z.string().max(20).optional(),
  isActive: z.boolean().default(true),
  isHealthy: z.boolean().default(true),
  priority: z.number().int().min(1).max(10).default(1),
  costPerUnitPaise: z.number().int().min(0).max(5000).default(25),
});

export const CreateMessageTemplateSchema = z.object({
  schoolId: z.string().uuid(),
  code: z.string().min(2).max(60),
  name: z.string().min(2).max(120),
  channel: CommChannelSchema,
  locale: z.enum(['en', 'te', 'hi', 'kn', 'ta']).default('en'),
  dltTemplateId: z.string().max(64).optional(),
  subject: z.string().max(200).optional(),
  bodyTemplate: z.string().min(2).max(2000),
  variables: z.array(z.string()).default([]),
  approveImmediately: z.boolean().default(true),
});

export const UpsertCommPolicySchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  quietStartHour: z.number().int().min(0).max(23).default(21),
  quietEndHour: z.number().int().min(0).max(23).default(7),
  dailyCapPerRecipient: z.number().int().min(1).max(100).default(10),
  allowEmergencyBypass: z.boolean().default(true),
  fallbackToSms: z.boolean().default(true),
});

export const UpdateNotificationPrefSchema = z.object({
  schoolId: z.string().uuid(),
  recipientUserId: z.string().uuid().optional(),
  recipientContact: z.string().min(3).max(160),
  smsOptIn: z.boolean().default(true),
  whatsappOptIn: z.boolean().default(false),
  emailSuppressed: z.boolean().default(false),
  pushOptIn: z.boolean().default(true),
  quietHoursDnd: z.boolean().default(true),
});

export const TopupCommWalletSchema = z.object({
  schoolId: z.string().uuid(),
  amountPaise: z.number().int().positive().max(100_000_000),
  description: z.string().min(3).max(240).default('Messaging credits top-up'),
});

export const DispatchNotificationSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  idempotencyKey: z.string().min(4).max(120),
  templateId: z.string().uuid().optional(),
  channel: CommChannelSchema,
  recipientUserId: z.string().uuid().optional(),
  recipientContact: z.string().min(3).max(160),
  subject: z.string().max(200).optional(),
  variables: z.record(z.string(), z.string()).default({}),
  bodyOverride: z.string().max(2000).optional(),
  isEmergency: z.boolean().default(false),
  deepLinkPath: z.string().max(240).optional(),
  simulatedHourIst: z.number().int().min(0).max(23).optional(),
});

export const CreateCampaignSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  title: z.string().min(2).max(160),
  templateId: z.string().uuid(),
  recipients: z
    .array(
      z.object({
        userId: z.string().uuid().optional(),
        contact: z.string().min(3).max(160),
        variables: z.record(z.string(), z.string()).default({}),
      }),
    )
    .min(1)
    .max(200),
  isEmergency: z.boolean().default(false),
  simulatedHourIst: z.number().int().min(0).max(23).optional(),
});

export const DlrWebhookSchema = z.object({
  providerMessageId: z.string().min(2).max(120),
  status: z.enum(['delivered', 'failed']),
  errorCode: z.string().max(60).optional(),
});

export const RegisterPushDeviceSchema = z.object({
  schoolId: z.string().uuid(),
  platform: z.enum(['android', 'ios', 'web']),
  deviceToken: z.string().min(8).max(512),
  appVariant: z.enum(['parent', 'student', 'teacher', 'driver']).default('parent'),
});

export const CreateThreadSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  studentId: z.string().uuid(),
  teacherUserId: z.string().uuid(),
  parentUserId: z.string().uuid(),
  subject: z.string().min(2).max(160),
  initialMessage: z.string().min(1).max(2000),
});

export const PostThreadMessageSchema = z.object({
  body: z.string().min(1).max(2000),
  escalate: z.boolean().default(false),
});
