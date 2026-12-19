import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import {
  CreateCampaignSchema,
  CreateMessageTemplateSchema,
  CreateThreadSchema,
  DispatchNotificationSchema,
  DlrWebhookSchema,
  PostThreadMessageSchema,
  RegisterPushDeviceSchema,
  TopupCommWalletSchema,
  UpdateNotificationPrefSchema,
  UpsertCommPolicySchema,
  UpsertCommProviderSchema,
} from '@campusos/contracts';
import {
  AllowPublic,
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { CommunicationService } from './communication.service.js';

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

@Controller('communication')
export class CommunicationController {
  constructor(private readonly commService: CommunicationService) {}

  @RequireAnyPermissions(
    'communication:send',
    'communication:policy:manage',
    'communication:ledger:read',
    'communication:thread:send',
  )
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.commService.getOverview(req.actor!);
  }

  @RequirePermissions('communication:policy:manage')
  @Put('providers')
  upsertProvider(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.commService.upsertProvider(req.actor!, validate(UpsertCommProviderSchema, body));
  }

  @RequireAnyPermissions('communication:policy:manage', 'communication:send')
  @Post('templates')
  createTemplate(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.commService.createTemplate(req.actor!, validate(CreateMessageTemplateSchema, body));
  }

  @RequirePermissions('communication:policy:manage')
  @Put('policies')
  upsertPolicy(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.commService.upsertPolicy(req.actor!, validate(UpsertCommPolicySchema, body));
  }

  @RequireAnyPermissions('communication:policy:manage', 'communication:send', 'communication:inbox:read')
  @Put('preferences')
  updatePref(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.commService.updatePreference(req.actor!, validate(UpdateNotificationPrefSchema, body));
  }

  @RequireAnyPermissions('communication:policy:manage', 'finance:ledger:post')
  @Post('wallet/topup')
  topupWallet(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.commService.topupWallet(
      req.actor!,
      validate(TopupCommWalletSchema, body),
      req.correlationId ?? 'corr-com-wlt',
    );
  }

  @RequirePermissions('communication:send')
  @Post('dispatch')
  dispatch(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.commService.dispatchNotification(
      req.actor!,
      validate(DispatchNotificationSchema, body),
      req.correlationId ?? 'corr-com-msg',
    );
  }

  @RequireAnyPermissions('communication:policy:manage', 'communication:send')
  @Post('campaigns')
  campaign(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.commService.createAndDispatchCampaign(
      req.actor!,
      validate(CreateCampaignSchema, body),
      req.correlationId ?? 'corr-com-cmp',
    );
  }

  @RequireAnyPermissions('communication:policy:manage', 'communication:send')
  @Post('messages/:id/retry')
  retry(
    @Param('id') id: string,
    @Query('simulatedHourIst') simulatedHourIstStr: string | undefined,
    @Req() req: RequestWithActor,
  ) {
    const simulatedHourIst =
      simulatedHourIstStr !== undefined ? Number(simulatedHourIstStr) : undefined;
    return this.commService.retryMessage(
      req.actor!,
      id,
      req.correlationId ?? 'corr-com-rty',
      Number.isFinite(simulatedHourIst) ? simulatedHourIst : undefined,
    );
  }

  @AllowPublic()
  @HttpCode(200)
  @Post('webhooks/dlr')
  dlrWebhook(
    @Headers('x-dlr-signature') signatureHex: string | undefined,
    @Headers('x-dlr-timestamp') timestampHeader: string | undefined,
    @Body() body: unknown,
    @Req() req: RequestWithActor,
  ) {
    return this.commService.processDlrWebhook(
      validate(DlrWebhookSchema, body),
      req.correlationId ?? 'corr-com-dlr',
      {
        rawBody: JSON.stringify(body ?? {}),
        signatureHex,
        timestampHeader,
      },
    );
  }

  @RequireAnyPermissions('communication:inbox:read', 'family:children:read', 'student:self:read')
  @Post('push-devices')
  registerDevice(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.commService.registerPushDevice(req.actor!, validate(RegisterPushDeviceSchema, body));
  }

  @RequireAnyPermissions('communication:inbox:read', 'family:children:read', 'student:self:read')
  @Get('inbox')
  inbox(@Req() req: RequestWithActor) {
    return this.commService.getInbox(req.actor!);
  }

  @RequireAnyPermissions('communication:inbox:read', 'family:children:read', 'student:self:read')
  @Post('inbox/:id/read')
  markRead(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.commService.markMessageReadOrAck(req.actor!, id, 'read');
  }

  @RequireAnyPermissions('communication:inbox:read', 'family:children:read', 'student:self:read')
  @Post('inbox/:id/ack')
  acknowledge(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.commService.markMessageReadOrAck(req.actor!, id, 'ack');
  }

  @RequireAnyPermissions('communication:thread:send', 'communication:send')
  @Post('threads')
  createThread(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.commService.createThread(req.actor!, validate(CreateThreadSchema, body));
  }

  @RequireAnyPermissions('communication:thread:send', 'communication:send')
  @Post('threads/:id/messages')
  postThreadMessage(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.commService.postThreadMessage(req.actor!, id, validate(PostThreadMessageSchema, body));
  }
}
