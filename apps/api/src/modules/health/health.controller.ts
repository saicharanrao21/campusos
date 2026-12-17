import { Controller, Get, Header, Req } from '@nestjs/common';
import { CORRELATION_ID_HEADER } from '@campusos/contracts';
import { DatabaseService } from '../../database/db.module.js';
import { MetricsService } from '../../common/metrics.service.js';
import { AllowPublic } from '../../security/permissions.guard.js';

@Controller()
export class HealthController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly metricsService: MetricsService,
  ) {}

  @AllowPublic()
  @Get('health')
  health(@Req() req: { headers: Record<string, string | undefined>; correlationId?: string }) {
    return {
      status: 'ok',
      service: 'campusos-api',
      correlationId: req.correlationId ?? req.headers[CORRELATION_ID_HEADER] ?? 'unknown',
      timestamp: new Date().toISOString(),
    };
  }

  @AllowPublic()
  @Get('ready')
  async ready() {
    const dbOk = await this.dbService.ping();
    return {
      status: dbOk ? 'ready' : 'degraded',
      checks: {
        postgresql: dbOk ? 'up' : 'down',
      },
      timestamp: new Date().toISOString(),
    };
  }

  @AllowPublic()
  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  metrics(): string {
    return this.metricsService.renderPrometheus();
  }
}
