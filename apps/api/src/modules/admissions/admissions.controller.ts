import { BadRequestException, Body, Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import {
  ApplicantPortalApplySchema,
  ApplicantPortalTrackSchema,
  AssignEnquirySchema,
  CaptureSandboxPaymentSchema,
  ConvertApplicationSchema,
  CreateAdmissionPaymentIntentSchema,
  CreateApplicationSchema,
  CreateEnquirySchema,
  CreateEnquirySourceSchema,
  IssueOfferSchema,
  LogFollowupSchema,
  ResolveDuplicateSchema,
  RespondOfferSchema,
  ScheduleAssessmentSchema,
  ScoreAssessmentSchema,
  UploadApplicantDocumentSchema,
  VerifyApplicantDocumentSchema,
  WaitlistAddSchema,
} from '@campusos/contracts';
import {
  AllowPublic,
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { AdmissionsService } from './admissions.service.js';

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

@Controller('admissions')
export class AdmissionsController {
  constructor(private readonly admissionsService: AdmissionsService) {}

  @RequireAnyPermissions('admissions:manage', 'admissions:assess', 'admissions:offer', 'admissions:report:read')
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.admissionsService.getOverview(req.actor!);
  }

  @RequireAnyPermissions('admissions:manage', 'admissions:report:read')
  @Get('attribution-report')
  attributionReport(@Req() req: RequestWithActor) {
    return this.admissionsService.getAttributionReport(req.actor!);
  }

  @RequirePermissions('admissions:manage')
  @Post('sources')
  createSource(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.createSource(
      req.actor!,
      validate(CreateEnquirySourceSchema, body),
      req.correlationId ?? 'corr-adm-src',
    );
  }

  @RequirePermissions('admissions:manage')
  @Post('enquiries')
  createEnquiry(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.createEnquiry(
      req.actor!,
      validate(CreateEnquirySchema, body),
      req.correlationId ?? 'corr-adm-enq',
    );
  }

  @RequirePermissions('admissions:manage')
  @Post('enquiries/:id/assign')
  assignEnquiry(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.assignEnquiry(
      req.actor!,
      id,
      validate(AssignEnquirySchema, body),
      req.correlationId ?? 'corr-adm-asgn',
    );
  }

  @RequirePermissions('admissions:manage')
  @Post('enquiries/:id/followups')
  logFollowup(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.logFollowup(
      req.actor!,
      id,
      validate(LogFollowupSchema, body),
      req.correlationId ?? 'corr-adm-fup',
    );
  }

  @RequirePermissions('admissions:manage')
  @Post('applications')
  createApplication(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.createApplication(
      req.actor!,
      validate(CreateApplicationSchema, body),
      req.correlationId ?? 'corr-adm-app',
    );
  }

  @RequirePermissions('admissions:manage')
  @Post('applications/:id/submit')
  submitApplication(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.admissionsService.submitDraftApplication(
      req.actor!,
      id,
      req.correlationId ?? 'corr-adm-sub',
    );
  }

  @RequirePermissions('admissions:manage')
  @Post('applications/:id/documents')
  uploadDocument(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.uploadDocument(
      req.actor!,
      id,
      validate(UploadApplicantDocumentSchema, body),
      req.correlationId ?? 'corr-adm-doc',
    );
  }

  @RequirePermissions('admissions:manage')
  @Post('documents/:id/verify')
  verifyDocument(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.verifyDocument(
      req.actor!,
      id,
      validate(VerifyApplicantDocumentSchema, body),
      req.correlationId ?? 'corr-adm-docv',
    );
  }

  @RequirePermissions('admissions:assess')
  @Post('applications/:id/assessments')
  scheduleAssessment(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.scheduleAssessment(
      req.actor!,
      id,
      validate(ScheduleAssessmentSchema, body),
      req.correlationId ?? 'corr-adm-ass',
    );
  }

  @RequirePermissions('admissions:assess')
  @Post('assessments/:id/score')
  scoreAssessment(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.scoreAssessment(
      req.actor!,
      id,
      validate(ScoreAssessmentSchema, body),
      req.correlationId ?? 'corr-adm-scr',
    );
  }

  @RequirePermissions('admissions:waitlist')
  @Post('waitlists')
  addToWaitlist(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.addToWaitlist(
      req.actor!,
      validate(WaitlistAddSchema, body),
      req.correlationId ?? 'corr-adm-wl',
    );
  }

  @RequirePermissions('admissions:waitlist')
  @Post('waitlists/:id/promote')
  promoteFromWaitlist(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.admissionsService.promoteFromWaitlist(
      req.actor!,
      id,
      req.correlationId ?? 'corr-adm-wlp',
    );
  }

  @RequirePermissions('admissions:offer')
  @Post('applications/:id/offers')
  issueOffer(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.issueOffer(
      req.actor!,
      id,
      validate(IssueOfferSchema, body),
      req.correlationId ?? 'corr-adm-ofr',
    );
  }

  @RequirePermissions('admissions:offer')
  @Post('offers/:id/respond')
  respondOffer(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.respondOffer(
      req.actor!,
      id,
      validate(RespondOfferSchema, body),
      req.correlationId ?? 'corr-adm-ofrr',
    );
  }

  @RequireAnyPermissions('admissions:manage', 'admissions:offer', 'family:fees:pay')
  @Post('applications/:id/payment-intents')
  createPaymentIntent(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.createPaymentIntent(
      req.actor!,
      id,
      validate(CreateAdmissionPaymentIntentSchema, body),
      req.correlationId ?? 'corr-adm-payi',
    );
  }

  @RequireAnyPermissions('admissions:manage', 'admissions:offer', 'family:fees:pay')
  @Post('payments/:id/capture-sandbox')
  captureSandboxPayment(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.captureSandboxPayment(
      req.actor!,
      id,
      validate(CaptureSandboxPaymentSchema, body ?? {}),
      req.correlationId ?? 'corr-adm-payc',
    );
  }

  @RequireAnyPermissions('admissions:manage', 'admissions:convert')
  @Post('duplicates/:id/resolve')
  resolveDuplicate(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.resolveDuplicate(
      req.actor!,
      id,
      validate(ResolveDuplicateSchema, body),
      req.correlationId ?? 'corr-adm-dup',
    );
  }

  @RequirePermissions('admissions:convert')
  @Post('applications/:id/convert')
  convertApplication(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.convertApplicationToStudent(
      req.actor!,
      id,
      validate(ConvertApplicationSchema, body ?? {}),
      req.correlationId ?? 'corr-adm-conv',
    );
  }

  // --- Public Applicant Portal Endpoints (scoped via SECURITY DEFINER helpers + tracking proof) ---

  @AllowPublic()
  @Get('portal/catalog')
  publicCatalog(
    @Query('orgSlug') orgSlug: string,
    @Query('schoolCode') schoolCode: string,
  ) {
    if (!orgSlug || !schoolCode) {
      throw new BadRequestException('orgSlug and schoolCode are required');
    }
    return this.admissionsService.getPublicSchoolCatalog(orgSlug, schoolCode);
  }

  @AllowPublic()
  @Post('portal/apply')
  publicApply(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.admissionsService.submitPublicPortalApplication(
      validate(ApplicantPortalApplySchema, body),
      req.correlationId ?? 'corr-portal-apply',
    );
  }

  @AllowPublic()
  @Post('portal/applications/:id/documents')
  publicUploadDocument(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithActor,
  ) {
    const raw = (body ?? {}) as Record<string, unknown>;
    const trackingCode = typeof raw['trackingCode'] === 'string' ? raw['trackingCode'] : '';
    const guardianPhone = typeof raw['guardianPhone'] === 'string' ? raw['guardianPhone'] : '';
    if (!trackingCode || !guardianPhone) {
      throw new BadRequestException('trackingCode and guardianPhone are required on public portal');
    }
    return this.admissionsService.uploadDocument(
      null,
      id,
      validate(UploadApplicantDocumentSchema, body),
      req.correlationId ?? 'corr-portal-doc',
      { trackingCode, guardianPhone },
    );
  }

  @AllowPublic()
  @HttpCode(200)
  @Post('portal/track')
  publicTrack(@Body() body: unknown) {
    const parsed = validate(ApplicantPortalTrackSchema, body);
    return this.admissionsService.trackPublicPortalApplication(
      parsed.trackingCode,
      parsed.guardianPhone,
    );
  }

  @AllowPublic()
  @Post('portal/offers/:id/respond')
  publicRespondOffer(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    const parsed = validate(RespondOfferSchema, body);
    if (!parsed.trackingCode || !parsed.guardianPhone) {
      throw new BadRequestException('trackingCode and guardianPhone are required on public portal');
    }
    return this.admissionsService.respondOffer(
      null,
      id,
      parsed,
      req.correlationId ?? 'corr-portal-ofr',
    );
  }

  @AllowPublic()
  @Post('portal/applications/:id/payment-intents')
  publicCreatePaymentIntent(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithActor,
  ) {
    const parsed = validate(CreateAdmissionPaymentIntentSchema, body);
    if (!parsed.trackingCode || !parsed.guardianPhone) {
      throw new BadRequestException('trackingCode and guardianPhone are required on public portal');
    }
    return this.admissionsService.createPaymentIntent(
      null,
      id,
      parsed,
      req.correlationId ?? 'corr-portal-payi',
    );
  }

  @AllowPublic()
  @Post('portal/payments/:id/capture-sandbox')
  publicCaptureSandboxPayment(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithActor,
  ) {
    const parsed = validate(CaptureSandboxPaymentSchema, body);
    if (!parsed.trackingCode || !parsed.guardianPhone) {
      throw new BadRequestException('trackingCode and guardianPhone are required on public portal');
    }
    return this.admissionsService.captureSandboxPayment(
      null,
      id,
      parsed,
      req.correlationId ?? 'corr-portal-payc',
    );
  }
}
