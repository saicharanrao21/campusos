import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import {
  AssignSubscriptionSchema,
  CreateIncidentSchema,
  CreatePlanSchema,
  IssueSaasCreditNoteSchema,
  IssueSaasInvoiceSchema,
  RecordUsageSchema,
  RegisterDomainSchema,
  SubscriptionTransitionSchema,
  UpdateBrandingSchema,
  UpdateIncidentSchema,
  UpdateOrgProfileSchema,
  UpsertFeatureFlagSchema,
} from '@campusos/contracts';
import {
  AllowPublic,
  AuthenticatedSelf,
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { SaasService } from './saas.service.js';

function parseOrThrow<T>(schema: { safeParse: (d: unknown) => { success: boolean; data?: T; error?: { issues: { message: string }[] } } }, body: unknown): T {
  const res = schema.safeParse(body);
  if (!res.success) {
    throw new BadRequestException(res.error?.issues.map((i) => i.message).join('; ') ?? 'Validation failed');
  }
  return res.data as T;
}

@Controller()
export class SaasController {
  constructor(private readonly saasService: SaasService) {}

  @AllowPublic()
  @Get('status')
  publicStatus() {
    return this.saasService.getPublicStatus();
  }

  @AllowPublic()
  @Get('saas/plans')
  listPlans() {
    return this.saasService.listPlans();
  }

  @RequirePermissions('platform:tenants:manage')
  @Get('super-admin/overview')
  overview(@Req() req: RequestWithActor) {
    return this.saasService.getPlatformOverview(req.actor!);
  }

  @RequirePermissions('platform:plans:manage')
  @Post('super-admin/plans')
  createPlan(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.saasService.createPlan(
      req.actor!,
      parseOrThrow(CreatePlanSchema, body),
      req.correlationId ?? 'corr-plan',
    );
  }

  @RequirePermissions('platform:plans:manage')
  @Post('super-admin/subscriptions/assign')
  assignSubscription(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.saasService.assignSubscription(
      req.actor!,
      parseOrThrow(AssignSubscriptionSchema, body),
      req.correlationId ?? 'corr-sub-assign',
    );
  }

  @RequirePermissions('platform:tenants:manage')
  @Post('super-admin/subscriptions/:organizationId/transition')
  transitionSubscription(
    @Param('organizationId') organizationId: string,
    @Body() body: unknown,
    @Req() req: RequestWithActor,
  ) {
    return this.saasService.transitionSubscription(
      req.actor!,
      organizationId,
      parseOrThrow(SubscriptionTransitionSchema, body),
      req.correlationId ?? 'corr-sub-trans',
    );
  }

  @RequirePermissions('platform:plans:manage')
  @Post('super-admin/invoices')
  issueInvoice(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.saasService.issueInvoice(
      req.actor!,
      parseOrThrow(IssueSaasInvoiceSchema, body),
      req.correlationId ?? 'corr-inv',
    );
  }

  @RequirePermissions('platform:plans:manage')
  @Post('super-admin/credit-notes')
  issueCreditNote(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.saasService.issueCreditNote(
      req.actor!,
      parseOrThrow(IssueSaasCreditNoteSchema, body),
      req.correlationId ?? 'corr-cn',
    );
  }

  @RequirePermissions('platform:flags:manage')
  @Post('super-admin/feature-flags')
  upsertFlag(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.saasService.upsertFeatureFlag(
      req.actor!,
      parseOrThrow(UpsertFeatureFlagSchema, body),
      req.correlationId ?? 'corr-flag',
    );
  }

  @RequirePermissions('platform:incidents:manage')
  @Post('super-admin/incidents')
  createIncident(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.saasService.createIncident(
      req.actor!,
      parseOrThrow(CreateIncidentSchema, body),
    );
  }

  @RequirePermissions('platform:incidents:manage')
  @Patch('super-admin/incidents/:id')
  updateIncident(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.saasService.updateIncident(
      req.actor!,
      id,
      parseOrThrow(UpdateIncidentSchema, body),
    );
  }

  // Tenant-facing Commercial Endpoints
  @RequireAnyPermissions('org:manage', 'schools:manage', 'finance:ledger:read', 'audit:read', 'platform:tenants:manage')
  @Get('saas/subscription')
  mySubscription(@Req() req: RequestWithActor) {
    return this.saasService.getTenantSubscription(req.actor!);
  }

  @RequireAnyPermissions('org:manage', 'schools:manage', 'finance:ledger:read', 'audit:read', 'platform:tenants:manage')
  @Get('saas/invoices')
  myInvoices(@Req() req: RequestWithActor) {
    return this.saasService.listTenantInvoices(req.actor!);
  }

  @RequireAnyPermissions('org:manage', 'schools:manage', 'finance:ledger:read', 'audit:read', 'platform:tenants:manage')
  @Get('saas/usage')
  myUsage(@Req() req: RequestWithActor) {
    return this.saasService.recordAndReadUsage(req.actor!);
  }

  @RequirePermissions('org:manage')
  @Post('saas/usage')
  recordUsage(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.saasService.recordAndReadUsage(
      req.actor!,
      parseOrThrow(RecordUsageSchema, body),
      req.correlationId,
    );
  }

  @RequirePermissions('org:manage')
  @Patch('saas/organization')
  updateOrgProfile(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.saasService.updateOrgProfile(
      req.actor!,
      parseOrThrow(UpdateOrgProfileSchema, body),
      req.correlationId ?? 'corr-org-upd',
    );
  }

  @RequireAnyPermissions('org:manage', 'schools:manage', 'audit:read', 'platform:tenants:manage')
  @Get('saas/domains')
  listDomains(@Req() req: RequestWithActor) {
    return this.saasService.listDomains(req.actor!);
  }

  @RequirePermissions('org:manage')
  @Post('saas/domains')
  registerDomain(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.saasService.registerDomain(
      req.actor!,
      parseOrThrow(RegisterDomainSchema, body),
      req.correlationId ?? 'corr-dom',
    );
  }

  @RequirePermissions('org:manage')
  @Post('saas/domains/:id/verify')
  verifyDomain(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.saasService.verifyDomain(req.actor!, id, req.correlationId ?? 'corr-dom-ver');
  }

  @AuthenticatedSelf()
  @Get('saas/branding')
  getBranding(@Req() req: RequestWithActor) {
    return this.saasService.getOrUpdateBranding(req.actor!);
  }

  @RequirePermissions('org:manage')
  @Put('saas/branding')
  updateBranding(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.saasService.getOrUpdateBranding(
      req.actor!,
      parseOrThrow(UpdateBrandingSchema, body),
      req.correlationId,
    );
  }

  @RequireAnyPermissions('org:manage', 'school:setup:manage', 'schools:manage', 'platform:flags:manage', 'platform:tenants:manage')
  @Get('saas/feature-flags')
  listFlags(@Req() req: RequestWithActor) {
    return this.saasService.listFeatureFlags(req.actor!);
  }
}
