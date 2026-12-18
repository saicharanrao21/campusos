import { BadRequestException, Body, Controller, Get, Inject, Param, Post, Put, Req } from '@nestjs/common';
import {
  CreateErasureJobSchema,
  CreateLegalHoldSchema,
  RotateKmsKeySchema,
  RunDrDrillSchema,
  UpsertRetentionPolicySchema,
} from '@campusos/contracts';
import { RequireAnyPermissions, RequirePermissions, type RequestWithActor } from '../../security/permissions.guard.js';
import { ComplianceService } from './compliance.service.js';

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

@Controller('compliance')
export class ComplianceController {
  constructor(@Inject(ComplianceService) private readonly complianceService: ComplianceService) {}

  @RequireAnyPermissions(
    'privacy:legal_hold:manage',
    'privacy:erasure:execute',
    'kms:keys:rotate',
    'ops:dr:run',
    'audit:read',
  )
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.complianceService.getOverview(req.actor!);
  }

  @RequirePermissions('privacy:legal_hold:manage')
  @Put('retention-policies')
  upsertRetentionPolicy(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.complianceService.upsertRetentionPolicy(req.actor!, validate(UpsertRetentionPolicySchema, body));
  }

  @RequirePermissions('privacy:legal_hold:manage')
  @Post('legal-holds')
  placeLegalHold(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.complianceService.placeLegalHold(req.actor!, validate(CreateLegalHoldSchema, body));
  }

  @RequirePermissions('privacy:legal_hold:manage')
  @Post('legal-holds/:id/release')
  releaseLegalHold(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.complianceService.releaseLegalHold(req.actor!, id);
  }

  @RequirePermissions('privacy:erasure:execute')
  @Post('erasure-jobs')
  executeErasure(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.complianceService.executeErasureJob(req.actor!, validate(CreateErasureJobSchema, body));
  }

  @RequirePermissions('kms:keys:rotate')
  @Post('kms/rotate')
  rotateKmsKey(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.complianceService.rotateKmsKey(req.actor!, validate(RotateKmsKeySchema, body));
  }

  @RequirePermissions('ops:dr:run')
  @Post('dr-drills')
  runDrDrill(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.complianceService.runDrDrill(req.actor!, validate(RunDrDrillSchema, body ?? {}));
  }
}
