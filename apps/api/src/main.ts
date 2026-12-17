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

  const adapter = new FastifyAdapter({
    logger: false,
    trustProxy: true,
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter, {
    bufferLogs: true,
  });

  await app.register(fastifyHelmet);
  await app.register(fastifyCors, {
    origin: env.CORS_ORIGINS.split(',').map((s) => s.trim()),
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['content-type', 'authorization', 'x-correlation-id', 'idempotency-key'],
    credentials: true,
  });

  app.setGlobalPrefix('api/v1');

  const fastify = app.getHttpAdapter().getInstance();
  const metrics = app.get(MetricsService);

  fastify.addHook('onRequest', (req, reply, done) => {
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

  const swaggerConfig = new DocumentBuilder()
    .setTitle('CampusOS API')
    .setDescription('Multi-tenant K-12 School Operating System REST API')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(env.API_PORT, '0.0.0.0');
  logger.info({ port: env.API_PORT }, 'CampusOS API listening');
}

bootstrap().catch((err) => {
  console.error('Failed to start CampusOS API:', err);
  process.exit(1);
});
