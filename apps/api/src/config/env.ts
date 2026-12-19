import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://127.0.0.1:3000'),
  DATABASE_URL: z.string().min(1),
  DATABASE_ADMIN_URL: z.string().min(1).optional(),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  JWT_REFRESH_TTL_SECONDS: z.coerce.number().int().min(3600).max(7776000).default(2592000),
  FIELD_ENCRYPTION_KEY_B64: z
    .string()
    .min(44, 'FIELD_ENCRYPTION_KEY_B64 must be a base64-encoded 32-byte key'),
  COOKIE_SECRET: z.string().min(32, 'COOKIE_SECRET must be at least 32 characters'),
  TRUST_PROXY: z.string().optional(),
  ENABLE_SWAGGER: z.enum(['true', 'false']).optional(),
  ALLOW_SANDBOX_PAYMENTS: z.enum(['true', 'false']).optional(),
  DLR_WEBHOOK_SECRET: z.string().min(16).optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().min(16).optional(),
  STORAGE_S3_ENDPOINT: z.string().optional(),
  STORAGE_S3_REGION: z.string().default('ap-south-1'),
  STORAGE_S3_BUCKET: z.string().default('campusos-files'),
  STORAGE_S3_ACCESS_KEY: z.string().optional(),
  STORAGE_S3_SECRET_KEY: z.string().optional(),
  REDIS_ENABLED: z.enum(['true', 'false']).optional(),
  OUTBOX_RELAY_ENABLED: z.enum(['true', 'false']).optional(),
  OUTBOX_RELAY_INTERVAL_MS: z.coerce.number().int().min(5000).max(300000).optional(),
  API_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(10).max(100000).optional(),
  API_SENSITIVE_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(1000).optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  SMTP_FROM: z.string().default('no-reply@campusos.local'),
  OTEL_SERVICE_NAME: z.string().default('campusos-api'),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(raw: Record<string, string | undefined> = process.env): AppEnv {
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid CampusOS API environment configuration: ${formatted}`);
  }
  return parsed.data;
}
