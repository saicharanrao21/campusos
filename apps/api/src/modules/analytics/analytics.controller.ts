import { BadRequestException, Body, Controller, Get, Inject, Param, Post, Req } from '@nestjs/common';
import {
  AiSemanticQuerySchema,
  CreateAiDraftSchema,
  CreateSavedReportSchema,
  TriageAnomalySchema,
} from '@campusos/contracts';
import { RequireAnyPermissions, RequirePermissions, type RequestWithActor } from '../../security/permissions.guard.js';
import { AnalyticsService } from './analytics.service.js';

function validate<T>(
  schema: { safeParse: (d: unknown) => { success: boolean; data?: T; error?: { issues: { message: string }[] } } },
  body: unknown,
): T {
  const res = schema.safeParse(body);
  if (!res.success) {
    throw new BadRequestException(
      res.error?.issues.map((i) => i.message).join('; ') ?? 'Validation failed',
    );
  }
  return res.data as T;
}

@Controller('analytics')
export class AnalyticsController {
  constructor(@Inject(AnalyticsService) private readonly analyticsService: AnalyticsService) {}

  @RequireAnyPermissions('analytics:read', 'analytics:ai:query', 'analytics:ai:draft')
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.analyticsService.getOverview(req.actor!);
  }

  @RequirePermissions('analytics:reports:build')
  @Post('saved-reports')
  createSavedReport(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.analyticsService.createSavedReport(req.actor!, validate(CreateSavedReportSchema, body));
  }

  @RequirePermissions('analytics:reports:build')
  @Post('saved-reports/:id/run')
  runSavedReport(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.analyticsService.runSavedReport(req.actor!, id);
  }

  @RequirePermissions('analytics:ai:query')
  @Post('ai-semantic-query')
  aiSemanticQuery(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.analyticsService.runAiSemanticQuery(req.actor!, validate(AiSemanticQuerySchema, body));
  }

  @RequirePermissions('analytics:ai:draft')
  @Post('ai-drafts')
  createAiDraft(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.analyticsService.createAiDraft(req.actor!, validate(CreateAiDraftSchema, body));
  }

  @RequirePermissions('analytics:ai:draft')
  @Post('ai-drafts/:id/approve')
  approveAiDraft(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.analyticsService.approveAiDraft(req.actor!, id);
  }

  @RequirePermissions('analytics:anomalies:manage')
  @Post('anomalies/scan')
  scanAnomalies(@Body() body: { schoolId?: string }, @Req() req: RequestWithActor) {
    if (!body?.schoolId) {
      throw new BadRequestException('schoolId is required');
    }
    return this.analyticsService.scanAnomalies(req.actor!, body.schoolId);
  }

  @RequirePermissions('analytics:anomalies:manage')
  @Post('anomalies/:id/triage')
  triageAnomaly(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithActor,
  ) {
    return this.analyticsService.triageAnomaly(req.actor!, id, validate(TriageAnomalySchema, body));
  }
}
