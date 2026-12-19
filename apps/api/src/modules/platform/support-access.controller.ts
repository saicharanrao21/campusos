import { BadRequestException, Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { RequestSupportAccessSchema } from '@campusos/contracts';
import {
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { SupportAccessService } from './support-access.service.js';

@Controller('support-access')
export class SupportAccessController {
  constructor(private readonly supportAccessService: SupportAccessService) {}

  @RequirePermissions('platform:impersonation:request')
  @Post('requests')
  requestAccess(@Body() body: unknown, @Req() req: RequestWithActor) {
    const parsed = RequestSupportAccessSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return this.supportAccessService.requestAccess(
      req.actor!,
      parsed.data,
      req.correlationId ?? 'corr-sup-req',
    );
  }

  @RequireAnyPermissions(
    'platform:impersonation:approve',
    'platform:impersonation:request',
    'org:manage',
    'audit:read',
  )
  @Get()
  listGrants(@Req() req: RequestWithActor) {
    return this.supportAccessService.listGrants(req.actor!);
  }

  @RequirePermissions('platform:impersonation:approve')
  @Post(':id/approve')
  approveGrant(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.supportAccessService.approveGrant(
      req.actor!,
      id,
      req.correlationId ?? 'corr-sup-approve',
    );
  }

  @RequirePermissions('platform:impersonation:approve')
  @Post(':id/revoke')
  revokeGrant(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.supportAccessService.revokeGrant(
      req.actor!,
      id,
      req.correlationId ?? 'corr-sup-revoke',
    );
  }

  @RequirePermissions('platform:impersonation:request')
  @Post(':id/assume')
  assumeGrant(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.supportAccessService.assumeGrant(
      req.actor!,
      id,
      req.correlationId ?? 'corr-sup-assume',
    );
  }
}
