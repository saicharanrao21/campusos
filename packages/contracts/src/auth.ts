import { z } from 'zod';
import { SUPPORTED_LOCALES } from './design-tokens.js';
import { RoleIdSchema } from './roles.js';

export const RegisterOrgSchema = z.object({
  organizationName: z.string().min(2).max(120),
  organizationSlug: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, or hyphens'),
  legalType: z.enum(['trust', 'society', 'section8', 'company', 'government']).default('trust'),
  schoolCode: z.string().min(2).max(24),
  schoolName: z.string().min(2).max(120),
  boardAffiliation: z.enum(['CBSE', 'CISCE', 'STATE', 'IB', 'CAMBRIDGE']).default('CBSE'),
  campusCode: z.string().min(2).max(24),
  campusName: z.string().min(2).max(120),
  city: z.string().max(80).optional(),
  state: z.string().max(80).optional(),
  ownerName: z.string().min(2).max(120),
  ownerEmail: z.string().email().max(180),
  password: z.string().min(10).max(128),
});

export const LoginSchema = z.object({
  email: z.string().email().max(180),
  password: z.string().min(1).max(128),
  totpCode: z.string().regex(/^\d{6}$/).optional(),
  deviceName: z.string().min(1).max(120).optional(),
  platform: z.enum(['web', 'android', 'ios', 'windows']).default('web'),
});

export const MfaVerifySchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Enter a 6-digit authenticator code'),
});

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(20).max(512),
});

export const SwitchScopeSchema = z.object({
  membershipId: z.string().uuid(),
});

export const CreateSchoolSchema = z.object({
  code: z.string().min(2).max(24),
  name: z.string().min(2).max(120),
  boardAffiliation: z.enum(['CBSE', 'CISCE', 'STATE', 'IB', 'CAMBRIDGE']).default('CBSE'),
});

export const CreateCampusSchema = z.object({
  schoolId: z.string().uuid(),
  code: z.string().min(2).max(24),
  name: z.string().min(2).max(120),
  timezone: z.string().default('Asia/Kolkata'),
  city: z.string().max(80).optional(),
  state: z.string().max(80).optional(),
});

export const CreateInvitationSchema = z.object({
  email: z.string().email().max(180),
  roleId: RoleIdSchema,
  schoolId: z.string().uuid().nullable().optional(),
  campusId: z.string().uuid().nullable().optional(),
  preferredLocale: z.enum(SUPPORTED_LOCALES).default('en'),
});

export const AcceptInvitationSchema = z.object({
  token: z.string().min(16).max(256),
  displayName: z.string().min(2).max(120),
  password: z.string().min(10).max(128),
});

export const RequestSupportAccessSchema = z.object({
  organizationId: z.string().uuid(),
  schoolId: z.string().uuid().nullable().optional(),
  ticketId: z.string().min(3).max(64),
  reason: z.string().min(10).max(500),
  durationMinutes: z.coerce.number().int().min(15).max(480).default(60),
});

export type RegisterOrgInput = z.infer<typeof RegisterOrgSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type CreateSchoolInput = z.infer<typeof CreateSchoolSchema>;
export type CreateCampusInput = z.infer<typeof CreateCampusSchema>;
export type CreateInvitationInput = z.infer<typeof CreateInvitationSchema>;
export type AcceptInvitationInput = z.infer<typeof AcceptInvitationSchema>;
export type RequestSupportAccessInput = z.infer<typeof RequestSupportAccessSchema>;
