import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import fastifyCors from '@fastify/cors';
import fastifyHelmet from '@fastify/helmet';
import { CORRELATION_ID_HEADER } from '@campusos/contracts';
import { AppModule } from './app.module.js';
import { resolveCorrelationId, runWithRequestContext } from './common/correlation.js';
import { createLogger } from './common/logger.js';
import { MetricsService } from './common/metrics.service.js';
import { loadEnv } from './config/env.js';

async function bootstrap() {
  const env = loadEnv();
  const logger = createLogger(env.LOG_LEVEL);

  const trustProxyCfg = env.TRUST_PROXY?.trim();
  const trustProxy: boolean | string | string[] =
    !trustProxyCfg || trustProxyCfg === 'false'
      ? false
      : trustProxyCfg === 'true'
        ? true
        : trustProxyCfg.includes(',')
          ? trustProxyCfg.split(',').map((s) => s.trim()).filter(Boolean)
          : trustProxyCfg;

  const adapter = new FastifyAdapter({
    logger: false,
    trustProxy,
    bodyLimit: 2 * 1024 * 1024,
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter, {
    bufferLogs: true,
  });

  await app.register(fastifyHelmet, {
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    frameguard: { action: 'deny' },
  });
  await app.register(fastifyCors, {
    origin: env.CORS_ORIGINS.split(',').map((s) => s.trim()),
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['content-type', 'authorization', 'x-correlation-id', 'idempotency-key'],
    credentials: true,
  });

  app.setGlobalPrefix('api/v1');

  const fastify = app.getHttpAdapter().getInstance();
  const metrics = app.get(MetricsService);
  const rateLimitWindowMs = 60_000;
  const maxRequestsPerWindow = Number(process.env['API_RATE_LIMIT_PER_MIN'] ?? 2000) || 2000;
  const maxSensitiveRequestsPerWindow = Number(process.env['API_SENSITIVE_RATE_LIMIT_PER_MIN'] ?? 30) || 30;
  const maxBucketEntries = 10_000;
  const ipBuckets = new Map<string, { count: number; resetAt: number }>();

  const pruneBuckets = (now: number) => {
    if (ipBuckets.size < maxBucketEntries) return;
    for (const [key, value] of ipBuckets.entries()) {
      if (now > value.resetAt) ipBuckets.delete(key);
    }
    if (ipBuckets.size >= maxBucketEntries) {
      const firstKey = ipBuckets.keys().next().value;
      if (firstKey !== undefined) ipBuckets.delete(firstKey);
    }
  };

  fastify.addHook('onRequest', (req, reply, done) => {
    const ip = req.ip ?? '127.0.0.1';
    const rawUrl = (req.url ?? '').split('?')[0] ?? '';
    const isSensitive =
      rawUrl.startsWith('/api/v1/auth/login') ||
      rawUrl.startsWith('/api/v1/auth/register-org') ||
      rawUrl.startsWith('/api/v1/auth/otp/') ||
      rawUrl.startsWith('/api/v1/admissions/portal/track') ||
      rawUrl.includes('/capture-sandbox');
    const bucketKey = isSensitive ? `sensitive:${ip}:${rawUrl}` : `std:${ip}`;
    const limit = isSensitive ? maxSensitiveRequestsPerWindow : maxRequestsPerWindow;

    const now = Date.now();
    pruneBuckets(now);
    const bucket = ipBuckets.get(bucketKey);
    if (!bucket || now > bucket.resetAt) {
      ipBuckets.set(bucketKey, { count: 1, resetAt: now + rateLimitWindowMs });
      reply.header('x-ratelimit-limit', String(limit));
      reply.header('x-ratelimit-remaining', String(Math.max(0, limit - 1)));
    } else {
      bucket.count += 1;
      reply.header('x-ratelimit-limit', String(limit));
      reply.header('x-ratelimit-remaining', String(Math.max(0, limit - bucket.count)));
      if (bucket.count > limit) {
        reply.status(429).send({
          statusCode: 429,
          code: 'TOO_MANY_REQUESTS',
          message: 'Rate limit exceeded. Retry after window resets.',
        });
        return;
      }
    }

    const correlationId = resolveCorrelationId(req.headers[CORRELATION_ID_HEADER]);
    (req as unknown as { correlationId: string }).correlationId = correlationId;
    reply.header(CORRELATION_ID_HEADER, correlationId);
    runWithRequestContext({ correlationId }, () => {
      done();
    });
  });

  fastify.addHook('onResponse', (req, reply, done) => {
    const route = req.routeOptions?.url ?? req.url;
    metrics.incrementHttpRequest(req.method, route, reply.statusCode);
    logger.info(
      {
        correlationId: (req as unknown as { correlationId?: string }).correlationId,
        method: req.method,
        route,
        statusCode: reply.statusCode,
      },
      'http_request_completed',
    );
    done();
  });

  if (env.NODE_ENV !== 'production' || env.ENABLE_SWAGGER === 'true') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('CampusOS API')
      .setDescription('Multi-tenant K-12 School Operating System REST API')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  await app.listen(env.API_PORT, '0.0.0.0');
  logger.info({ port: env.API_PORT }, 'CampusOS API listening');
}

bootstrap().catch((err) => {
  console.error('Failed to start CampusOS API:', err);
  process.exit(1);
});
