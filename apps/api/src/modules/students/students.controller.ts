import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Put, Query, Req } from '@nestjs/common';
import {
  CompleteTransferSchema,
  ConsentPurposeSchema,
  CreateAuthorizedPickupSchema,
  CreateDataSubjectRequestSchema,
  CreateDisciplineRecordSchema,
  CreateInterventionSchema,
  GrantConsentSchema,
  IssueCertificateSchema,
  IssueGatePassSchema,
  LinkGuardianSchema,
  PublishPrivacyNoticeSchema,
  RequestTransferSchema,
  ResolveDataSubjectRequestSchema,
  RevokeCertificateSchema,
  RolloverDryRunSchema,
  UpdateStudentProfileSchema,
  UploadStudentDocumentSchema,
  UpsertHealthRecordSchema,
  UpsertStudentAddressSchema,
  UpsertStudentIdentifierSchema,
  VerifyGatePassSchema,
  VerifyStudentDocumentSchema,
  WithdrawConsentSchema,
} from '@campusos/contracts';
import {
  AllowPublic,
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { StudentsService } from './students.service.js';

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

@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @AllowPublic()
  @Get('certificates/verify')
  verifyCertificatePublic(
    @Query('certificateNumber') certificateNumber: string,
    @Query('token') token: string,
  ) {
    if (!certificateNumber || !token) {
      throw new BadRequestException('certificateNumber and token are required');
    }
    return this.studentsService.verifyPublicCertificate(certificateNumber, token);
  }

  @RequireAnyPermissions('students:read', 'family:children:read', 'student:self:read')
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.studentsService.getOverview(req.actor!);
  }

  @RequireAnyPermissions('family:children:read', 'student:self:read')
  @Get('family/children')
  familyChildren(@Req() req: RequestWithActor) {
    return this.studentsService.listFamilyChildren(req.actor!);
  }

  @RequireAnyPermissions('students:read', 'family:children:read', 'student:self:read')
  @Get(':id/360')
  getStudent360(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.studentsService.getStudent360(req.actor!, id);
  }

  @RequirePermissions('students:write')
  @Patch(':id/profile')
  updateProfile(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.updateStudentProfile(
      req.actor!,
      id,
      validate(UpdateStudentProfileSchema, body),
      req.correlationId ?? 'corr-stu-prof',
    );
  }

  @RequirePermissions('students:write')
  @Put(':id/identifiers')
  upsertIdentifier(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.upsertIdentifier(
      req.actor!,
      id,
      validate(UpsertStudentIdentifierSchema, body),
      req.correlationId ?? 'corr-stu-ident',
    );
  }

  @RequireAnyPermissions('students:write', 'family:children:read')
  @Post(':id/addresses')
  addAddress(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.upsertAddress(
      req.actor!,
      id,
      validate(UpsertStudentAddressSchema, body),
      req.correlationId ?? 'corr-stu-addr',
    );
  }

  @RequirePermissions('students:write')
  @Post(':id/guardians')
  linkGuardian(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.linkGuardian(
      req.actor!,
      id,
      validate(LinkGuardianSchema, body),
      req.correlationId ?? 'corr-stu-grd',
    );
  }

  @RequireAnyPermissions('students:write', 'family:children:read')
  @Post(':id/authorized-pickups')
  addAuthorizedPickup(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.addAuthorizedPickup(
      req.actor!,
      id,
      validate(CreateAuthorizedPickupSchema, body),
      req.correlationId ?? 'corr-stu-pck',
    );
  }

  @RequireAnyPermissions('students:write', 'admissions:manage', 'family:children:read')
  @Post(':id/documents')
  uploadDoc(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.uploadStudentDocument(
      req.actor!,
      id,
      validate(UploadStudentDocumentSchema, body),
      req.correlationId ?? 'corr-stu-doc',
    );
  }

  @RequireAnyPermissions('students:write', 'admissions:manage')
  @Post('documents/:docId/verify')
  verifyDoc(@Param('docId') docId: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.verifyStudentDocument(
      req.actor!,
      docId,
      validate(VerifyStudentDocumentSchema, body),
      req.correlationId ?? 'corr-stu-docv',
    );
  }

  @RequireAnyPermissions('students:health:read', 'family:children:read')
  @Get(':id/health')
  getHealth(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.studentsService.getHealthRecord(req.actor!, id);
  }

  @RequireAnyPermissions('students:health:write', 'family:children:read')
  @Put(':id/health')
  upsertHealth(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.upsertHealthRecord(
      req.actor!,
      id,
      validate(UpsertHealthRecordSchema, body),
      req.correlationId ?? 'corr-stu-hlt',
    );
  }

  @RequirePermissions('school:setup:manage')
  @Post('privacy/notices')
  publishNotice(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.publishPrivacyNotice(
      req.actor!,
      validate(PublishPrivacyNoticeSchema, body),
      req.correlationId ?? 'corr-prv-ntc',
    );
  }

  @RequireAnyPermissions('students:consent:manage', 'family:children:read')
  @Post(':id/consents/grant')
  grantConsent(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.grantConsent(
      req.actor!,
      id,
      validate(GrantConsentSchema, body),
      req.correlationId ?? 'corr-cns-gr',
    );
  }

  @RequireAnyPermissions('students:consent:manage', 'family:children:read')
  @Post(':id/consents/withdraw')
  withdrawConsent(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.withdrawConsent(
      req.actor!,
      id,
      validate(WithdrawConsentSchema, body),
      req.correlationId ?? 'corr-cns-wd',
    );
  }

  @RequireAnyPermissions('students:read', 'family:children:read')
  @Get(':id/consent-gated-profile')
  checkConsentGated(
    @Param('id') id: string,
    @Query('purpose') purpose: string,
    @Req() req: RequestWithActor,
  ) {
    const parsedPurpose = validate(ConsentPurposeSchema, purpose);
    return this.studentsService.checkConsentGatedAccess(req.actor!, id, parsedPurpose);
  }

  @RequireAnyPermissions('students:consent:manage', 'family:children:read', 'students:read')
  @Post('privacy/dsr')
  createDsr(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.createDataSubjectRequest(
      req.actor!,
      validate(CreateDataSubjectRequestSchema, body),
      req.correlationId ?? 'corr-prv-dsr',
    );
  }

  @RequirePermissions('privacy:dsr:approve')
  @Post('privacy/dsr/:dsrId/resolve')
  resolveDsr(@Param('dsrId') dsrId: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.resolveDataSubjectRequest(
      req.actor!,
      dsrId,
      validate(ResolveDataSubjectRequestSchema, body),
      req.correlationId ?? 'corr-prv-dsrr',
    );
  }

  @RequireAnyPermissions('students:write', 'academics:attendance:mark', 'students:safeguarding:write')
  @Post(':id/discipline')
  logDiscipline(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.createDisciplineRecord(
      req.actor!,
      id,
      validate(CreateDisciplineRecordSchema, body),
      req.correlationId ?? 'corr-stu-dis',
    );
  }

  @RequireAnyPermissions('students:write', 'academics:attendance:mark', 'students:safeguarding:write')
  @Post(':id/interventions')
  logIntervention(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.createIntervention(
      req.actor!,
      id,
      validate(CreateInterventionSchema, body),
      req.correlationId ?? 'corr-stu-int',
    );
  }

  @RequirePermissions('students:gatepass:manage')
  @Post(':id/gate-passes')
  issueGatePass(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.issueGatePass(
      req.actor!,
      id,
      validate(IssueGatePassSchema, body),
      req.correlationId ?? 'corr-stu-gp',
    );
  }

  @RequirePermissions('students:gatepass:manage')
  @Post('gate-passes/verify')
  verifyGatePass(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.verifyGatePass(
      req.actor!,
      validate(VerifyGatePassSchema, body),
      req.correlationId ?? 'corr-stu-gpv',
    );
  }

  @RequirePermissions('students:transfer:manage')
  @Post(':id/transfers')
  requestTransfer(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.requestTransfer(
      req.actor!,
      id,
      validate(RequestTransferSchema, body),
      req.correlationId ?? 'corr-stu-trf',
    );
  }

  @RequirePermissions('students:transfer:manage')
  @Post('transfers/:transferId/approve-receiving')
  approveTransferReceiving(@Param('transferId') transferId: string, @Req() req: RequestWithActor) {
    return this.studentsService.approveTransferReceiving(
      req.actor!,
      transferId,
      req.correlationId ?? 'corr-stu-trfa',
    );
  }

  @RequirePermissions('students:transfer:manage')
  @Post('transfers/:transferId/complete')
  completeTransfer(
    @Param('transferId') transferId: string,
    @Body() body: unknown,
    @Req() req: RequestWithActor,
  ) {
    return this.studentsService.completeTransfer(
      req.actor!,
      transferId,
      validate(CompleteTransferSchema, body),
      req.correlationId ?? 'corr-stu-trfc',
    );
  }

  @RequirePermissions('students:rollover:manage')
  @Post('rollover/dry-run')
  dryRunRollover(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.createRolloverDryRun(
      req.actor!,
      validate(RolloverDryRunSchema, body),
      req.correlationId ?? 'corr-stu-rld',
    );
  }

  @RequirePermissions('students:rollover:manage')
  @Post('rollover/:batchId/commit')
  commitRollover(@Param('batchId') batchId: string, @Req() req: RequestWithActor) {
    return this.studentsService.commitRollover(
      req.actor!,
      batchId,
      req.correlationId ?? 'corr-stu-rlc',
    );
  }

  @RequirePermissions('students:rollover:manage')
  @Post('rollover/:batchId/undo')
  undoRollover(@Param('batchId') batchId: string, @Req() req: RequestWithActor) {
    return this.studentsService.undoRollover(
      req.actor!,
      batchId,
      req.correlationId ?? 'corr-stu-rlu',
    );
  }

  @RequirePermissions('students:certificates:issue')
  @Post(':id/certificates')
  issueCertificate(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.issueCertificate(
      req.actor!,
      id,
      validate(IssueCertificateSchema, body),
      req.correlationId ?? 'corr-stu-cert',
    );
  }

  @RequirePermissions('students:certificates:issue')
  @Post('certificates/:certId/revoke')
  revokeCertificate(@Param('certId') certId: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.studentsService.revokeCertificate(
      req.actor!,
      certId,
      validate(RevokeCertificateSchema, body),
      req.correlationId ?? 'corr-stu-certr',
    );
  }
}
