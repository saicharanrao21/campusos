import { BadRequestException, Body, Controller, Get, Post, Req } from '@nestjs/common';
import {
  AcceptInvitationSchema,
  CreateCampusSchema,
  CreateInvitationSchema,
  CreateSchoolSchema,
} from '@campusos/contracts';
import {
  AllowPublic,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { TenancyService } from './tenancy.service.js';

@Controller('tenancy')
export class TenancyController {
  constructor(private readonly tenancyService: TenancyService) {}

  @Get('hierarchy')
  hierarchy(@Req() req: RequestWithActor) {
    return this.tenancyService.getHierarchy(req.actor!);
  }

  @RequirePermissions('schools:create')
  @Post('schools')
  createSchool(@Body() body: unknown, @Req() req: RequestWithActor) {
    const parsed = CreateSchoolSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return this.tenancyService.createSchool(
      req.actor!,
      parsed.data,
      req.correlationId ?? 'corr-school',
    );
  }

  @RequirePermissions('campus:setup:manage')
  @Post('campuses')
  createCampus(@Body() body: unknown, @Req() req: RequestWithActor) {
    const parsed = CreateCampusSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return this.tenancyService.createCampus(
      req.actor!,
      parsed.data,
      req.correlationId ?? 'corr-campus',
    );
  }

  @RequirePermissions('users:manage')
  @Post('invitations')
  createInvitation(@Body() body: unknown, @Req() req: RequestWithActor) {
    const parsed = CreateInvitationSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return this.tenancyService.createInvitation(
      req.actor!,
      parsed.data,
      req.correlationId ?? 'corr-invite',
    );
  }

  @AllowPublic()
  @Post('invitations/accept')
  acceptInvitation(@Body() body: unknown, @Req() req: RequestWithActor) {
    const parsed = AcceptInvitationSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    return this.tenancyService.acceptInvitation(parsed.data, req.correlationId ?? 'corr-accept');
  }
}
