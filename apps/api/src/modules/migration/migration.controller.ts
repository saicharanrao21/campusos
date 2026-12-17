import { BadRequestException, Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import {
  CommitImportSchema,
  CommitMergeSchema,
  CreateTenantExportSchema,
  DryRunImportSchema,
  ParseImportJobSchema,
  PreviewMergeSchema,
} from '@campusos/contracts';
import {
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { MigrationService } from './migration.service.js';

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

@Controller('migration')
export class MigrationController {
  constructor(private readonly migrationService: MigrationService) {}

  @RequireAnyPermissions('migration:manage', 'tenant:export:run')
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.migrationService.getOverview(req.actor!);
  }

  @RequireAnyPermissions('migration:manage', 'students:read')
  @Get('data-quality')
  dataQuality(@Req() req: RequestWithActor) {
    return this.migrationService.runDataQualityScan(req.actor!);
  }

  @RequirePermissions('migration:manage')
  @Post('jobs/parse')
  parseJob(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.migrationService.parseImportFile(
      req.actor!,
      validate(ParseImportJobSchema, body),
      req.correlationId ?? 'corr-mig-parse',
    );
  }

  @RequirePermissions('migration:manage')
  @Get('jobs/:id')
  jobDetails(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.migrationService.getJobDetails(req.actor!, id);
  }

  @RequirePermissions('migration:manage')
  @Post('jobs/:id/dry-run')
  dryRun(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.migrationService.runDryRunValidation(
      req.actor!,
      id,
      validate(DryRunImportSchema, body),
      req.correlationId ?? 'corr-mig-dry',
    );
  }

  @RequirePermissions('migration:manage')
  @Post('jobs/:id/commit')
  commit(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.migrationService.commitImportJob(
      req.actor!,
      id,
      validate(CommitImportSchema, body ?? {}),
      req.correlationId ?? 'corr-mig-cmt',
    );
  }

  @RequirePermissions('migration:manage')
  @Post('jobs/:id/rollback')
  rollback(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.migrationService.rollbackImportJob(
      req.actor!,
      id,
      req.correlationId ?? 'corr-mig-rb',
    );
  }

  @RequirePermissions('migration:manage')
  @Post('merges/preview')
  previewMerge(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.migrationService.previewMerge(req.actor!, validate(PreviewMergeSchema, body));
  }

  @RequirePermissions('migration:manage')
  @Post('merges/commit')
  commitMerge(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.migrationService.commitMerge(
      req.actor!,
      validate(CommitMergeSchema, body),
      req.correlationId ?? 'corr-mrg-cmt',
    );
  }

  @RequirePermissions('migration:manage')
  @Post('merges/:id/rollback')
  rollbackMerge(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.migrationService.rollbackMerge(
      req.actor!,
      id,
      req.correlationId ?? 'corr-mrg-rb',
    );
  }

  @RequirePermissions('tenant:export:run')
  @Post('exports')
  createExport(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.migrationService.createTenantExport(
      req.actor!,
      validate(CreateTenantExportSchema, body ?? {}),
      req.correlationId ?? 'corr-exp-run',
    );
  }
}
