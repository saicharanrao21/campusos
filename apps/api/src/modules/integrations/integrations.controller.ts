import { BadRequestException, Body, Controller, Get, Headers, Param, Post, Req } from '@nestjs/common';
import {
  CreateApiClientSchema,
  CreateWebhookEndpointSchema,
  IngestBiometricBatchSchema,
  PairBiometricDeviceSchema,
  RegisterCredentialRefSchema,
  RegulatoryExportSchema,
  TallyBridgeSyncSchema,
} from '@campusos/contracts';
import {
  AllowPublic,
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { IntegrationsService } from './integrations.service.js';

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

@Controller('integrations')
export class IntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @RequireAnyPermissions('integrations:manage', 'integrations:tally:manage', 'integrations:regulatory:export')
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.integrationsService.getOverview(req.actor!);
  }

  @RequirePermissions('integrations:manage')
  @Post('credential-refs')
  registerCredential(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.integrationsService.registerCredentialRef(req.actor!, validate(RegisterCredentialRefSchema, body));
  }

  @RequirePermissions('integrations:manage')
  @Post('api-clients')
  createApiClient(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.integrationsService.createApiClient(req.actor!, validate(CreateApiClientSchema, body));
  }

  @RequirePermissions('integrations:manage')
  @Post('webhooks')
  createWebhook(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.integrationsService.createWebhookEndpoint(req.actor!, validate(CreateWebhookEndpointSchema, body));
  }

  @RequirePermissions('integrations:manage')
  @Post('webhooks/:id/test-dispatch')
  testWebhook(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    const raw = (body ?? {}) as Record<string, unknown>;
    return this.integrationsService.dispatchTestWebhook(req.actor!, id, Boolean(raw['simulateDown']));
  }

  @RequirePermissions('integrations:manage')
  @Post('webhooks/deliveries/:id/replay')
  replayDelivery(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.integrationsService.replayDeadLetterWebhook(req.actor!, id);
  }

  @RequirePermissions('integrations:manage')
  @Post('biometric/devices')
  pairDevice(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.integrationsService.pairBiometricDevice(req.actor!, validate(PairBiometricDeviceSchema, body));
  }

  @AllowPublic()
  @Post('edge-agent/punches')
  ingestBiometricPunches(
    @Headers('x-device-token') deviceToken: string | undefined,
    @Headers('x-device-signature') deviceSignature: string | undefined,
    @Body() body: unknown,
    @Req() req: RequestWithActor,
  ) {
    return this.integrationsService.ingestEdgeBiometricBatch(
      deviceToken,
      deviceSignature,
      validate(IngestBiometricBatchSchema, body),
      req.correlationId ?? 'corr-edge-bio',
    );
  }

  @RequirePermissions('integrations:tally:manage')
  @Post('tally/bridge-sync')
  syncTally(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.integrationsService.syncTallyBridge(req.actor!, validate(TallyBridgeSyncSchema, body));
  }

  @RequirePermissions('integrations:regulatory:export')
  @Post('regulatory/export')
  exportRegulatory(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.integrationsService.exportRegulatoryCensus(req.actor!, validate(RegulatoryExportSchema, body));
  }
}
