import pino from 'pino';

export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-api-key"]',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.secret',
  '*.otp',
  '*.pan',
  '*.cvv',
  '*.aadhaar',
  '*.phone',
  '*.email',
  '*.mobile',
  'password',
  'secret',
  'token',
  'authorization',
];

export function createLogger(level: string = process.env['LOG_LEVEL'] ?? 'info') {
  return pino({
    level,
    base: {
      service: process.env['OTEL_SERVICE_NAME'] ?? 'campusos-api',
    },
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}

const SENSITIVE_KEY_PATTERN =
  /(password|secret|token|authorization|cookie|otp|aadhaar|pan|cvv|phone|mobile|email|key)/i;

export function redactObject<T>(input: T): T {
  if (input === null || input === undefined || typeof input !== 'object') {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => redactObject(item)) as unknown as T;
  }
  const output: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      output[k] = '[REDACTED]';
    } else if (v !== null && typeof v === 'object') {
      output[k] = redactObject(v);
    } else {
      output[k] = v;
    }
  }
  return output as T;
}
