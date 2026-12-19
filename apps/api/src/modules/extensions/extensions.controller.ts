import { BadRequestException, Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  AllowPublic,
  AuthenticatedSelf,
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { ExtensionsService } from './extensions.service.js';

@Controller('extensions')
export class ExtensionsController {
  constructor(private readonly ext: ExtensionsService) {}

  // --- School Groups ---
  @RequireAnyPermissions('org:manage', 'schools:manage', 'schools:create', 'platform:tenants:manage')
  @Get('school-groups')
  listSchoolGroups(@Req() req: RequestWithActor) {
    return this.ext.listSchoolGroups(req.actor!);
  }

  @RequireAnyPermissions('org:manage', 'schools:create')
  @Post('school-groups')
  createSchoolGroup(@Body() body: { code?: string; name?: string; description?: string }, @Req() req: RequestWithActor) {
    if (!body?.code || !body?.name) throw new BadRequestException('code and name are required');
    return this.ext.createSchoolGroup(
      req.actor!,
      { code: body.code, name: body.name, description: body.description },
      req.correlationId ?? 'corr-grp',
    );
  }

  @RequireAnyPermissions('org:manage', 'schools:manage')
  @Patch('school-groups/:id/assign-school')
  assignSchool(@Param('id') groupId: string, @Body() body: { schoolId?: string }, @Req() req: RequestWithActor) {
    if (!body?.schoolId) throw new BadRequestException('schoolId is required');
    return this.ext.assignSchoolToGroup(req.actor!, groupId, body.schoolId, req.correlationId ?? 'corr-grp-assign');
  }

  // --- Roles & Custom Roles CRUD ---
  @RequireAnyPermissions('roles:assign', 'org:manage', 'users:manage', 'audit:read', 'platform:tenants:manage')
  @Get('roles')
  listRoles(@Req() req: RequestWithActor) {
    return this.ext.listRoles(req.actor!);
  }

  @RequireAnyPermissions('roles:assign', 'org:manage')
  @Post('roles')
  createCustomRole(
    @Body()
    body: {
      name?: string;
      description?: string;
      scopeLevel?: 'organization' | 'group' | 'school' | 'campus';
      permissions?: string[];
      clonedFromRoleId?: string;
    },
    @Req() req: RequestWithActor,
  ) {
    if (!body?.name || !Array.isArray(body?.permissions)) {
      throw new BadRequestException('name and permissions array are required');
    }
    return this.ext.createCustomRole(
      req.actor!,
      {
        name: body.name,
        description: body.description,
        scopeLevel: body.scopeLevel,
        permissions: body.permissions,
        clonedFromRoleId: body.clonedFromRoleId,
      },
      req.correlationId ?? 'corr-role-create',
    );
  }

  @RequireAnyPermissions('roles:assign', 'org:manage')
  @Post('roles/:roleId/duplicate')
  duplicateRole(@Param('roleId') roleId: string, @Body() body: { name?: string }, @Req() req: RequestWithActor) {
    return this.ext.duplicateRole(req.actor!, roleId, body?.name ?? '', req.correlationId ?? 'corr-role-dup');
  }

  @RequireAnyPermissions('roles:assign', 'org:manage')
  @Patch('roles/:roleId')
  updateCustomRole(
    @Param('roleId') roleId: string,
    @Body() body: { name?: string; description?: string; permissions?: string[] },
    @Req() req: RequestWithActor,
  ) {
    return this.ext.updateCustomRole(req.actor!, roleId, body ?? {}, req.correlationId ?? 'corr-role-upd');
  }

  // --- Phone OTP & Password Reset ---
  @AllowPublic()
  @Post('auth/otp/request')
  requestOtp(@Body() body: { identifier?: string; purpose?: string; channel?: 'sms' | 'email' | 'whatsapp' }) {
    if (!body?.identifier || !body?.purpose) throw new BadRequestException('identifier and purpose are required');
    return this.ext.requestOtp({ identifier: body.identifier, purpose: body.purpose, channel: body.channel });
  }

  @AllowPublic()
  @HttpCode(200)
  @Post('auth/otp/verify')
  verifyOtp(@Body() body: { challengeId?: string; identifier?: string; purpose?: string; code?: string }) {
    if (!body?.challengeId || !body?.identifier || !body?.purpose || !body?.code) {
      throw new BadRequestException('challengeId, identifier, purpose, and code are required');
    }
    return this.ext.verifyOtp({
      challengeId: body.challengeId,
      identifier: body.identifier,
      purpose: body.purpose,
      code: body.code,
    });
  }

  @AllowPublic()
  @Post('auth/password-reset/request')
  requestPasswordReset(@Body() body: { email?: string }) {
    if (!body?.email) throw new BadRequestException('email is required');
    return this.ext.requestPasswordReset(body.email);
  }

  @AllowPublic()
  @HttpCode(200)
  @Post('auth/password-reset/confirm')
  confirmPasswordReset(@Body() body: { token?: string; newPassword?: string }) {
    if (!body?.token || !body?.newPassword) throw new BadRequestException('token and newPassword are required');
    return this.ext.confirmPasswordReset(body.token, body.newPassword);
  }

  // --- PTM Appointments ---
  @RequireAnyPermissions('communication:inbox:read', 'communication:send', 'family:children:read', 'principal:dashboard:read')
  @Get('ptm')
  listPtm(@Req() req: RequestWithActor) {
    return this.ext.listPtm(req.actor!);
  }

  @RequireAnyPermissions('communication:send', 'family:children:read', 'principal:dashboard:read')
  @Post('ptm')
  createPtm(
    @Body()
    body: {
      schoolId?: string;
      campusId?: string;
      studentId?: string;
      guardianUserId?: string;
      teacherUserId?: string;
      slotStartIso?: string;
      slotEndIso?: string;
      mode?: 'in_person' | 'video';
      notes?: string;
    },
    @Req() req: RequestWithActor,
  ) {
    if (!body?.schoolId || !body?.studentId || !body?.guardianUserId || !body?.teacherUserId || !body?.slotStartIso || !body?.slotEndIso) {
      throw new BadRequestException('schoolId, studentId, guardianUserId, teacherUserId, slotStartIso, slotEndIso are required');
    }
    return this.ext.createPtm(req.actor!, {
      schoolId: body.schoolId,
      campusId: body.campusId,
      studentId: body.studentId,
      guardianUserId: body.guardianUserId,
      teacherUserId: body.teacherUserId,
      slotStartIso: body.slotStartIso,
      slotEndIso: body.slotEndIso,
      mode: body.mode,
      notes: body.notes,
    });
  }

  @RequireAnyPermissions('communication:send', 'family:children:read', 'principal:dashboard:read')
  @Patch('ptm/:id')
  updatePtm(@Param('id') id: string, @Body() body: { status?: string; notes?: string }, @Req() req: RequestWithActor) {
    if (!body?.status) throw new BadRequestException('status is required');
    return this.ext.updatePtmStatus(req.actor!, id, body.status, body.notes);
  }

  // --- Surveys ---
  @AuthenticatedSelf()
  @Get('surveys')
  listSurveys(@Req() req: RequestWithActor) {
    return this.ext.listSurveys(req.actor!);
  }

  @RequireAnyPermissions('communication:policy:manage', 'communication:send', 'principal:dashboard:read', 'school:setup:manage')
  @Post('surveys')
  createSurvey(
    @Body()
    body: {
      schoolId?: string;
      title?: string;
      description?: string;
      targetAudience?: string;
      questions?: { id: string; prompt: string; kind: string }[];
    },
    @Req() req: RequestWithActor,
  ) {
    if (!body?.schoolId || !body?.title || !Array.isArray(body?.questions)) {
      throw new BadRequestException('schoolId, title, and questions array are required');
    }
    return this.ext.createSurvey(req.actor!, {
      schoolId: body.schoolId,
      title: body.title,
      description: body.description,
      targetAudience: body.targetAudience,
      questions: body.questions,
    });
  }

  @AuthenticatedSelf()
  @Post('surveys/:id/responses')
  submitSurvey(@Param('id') surveyId: string, @Body() body: { answers?: Record<string, unknown> }, @Req() req: RequestWithActor) {
    return this.ext.submitSurveyResponse(req.actor!, surveyId, body?.answers ?? {});
  }

  // --- HR Recruitment ---
  @RequireAnyPermissions('hr:staff:manage', 'org:manage', 'principal:dashboard:read')
  @Get('recruitment')
  listRecruitment(@Req() req: RequestWithActor) {
    return this.ext.listRecruitment(req.actor!);
  }

  @RequirePermissions('hr:staff:manage')
  @Post('recruitment/jobs')
  createJob(
    @Body() body: { schoolId?: string; title?: string; department?: string; employmentType?: string; openings?: number },
    @Req() req: RequestWithActor,
  ) {
    if (!body?.schoolId || !body?.title) throw new BadRequestException('schoolId and title are required');
    return this.ext.createJobPosting(req.actor!, {
      schoolId: body.schoolId,
      title: body.title,
      department: body.department,
      employmentType: body.employmentType,
      openings: body.openings,
    });
  }

  @RequirePermissions('hr:staff:manage')
  @Post('recruitment/applicants')
  createApplicant(
    @Body() body: { jobPostingId?: string; fullName?: string; email?: string; phone?: string },
    @Req() req: RequestWithActor,
  ) {
    if (!body?.jobPostingId || !body?.fullName || !body?.email) {
      throw new BadRequestException('jobPostingId, fullName, and email are required');
    }
    return this.ext.createJobApplicant(req.actor!, {
      jobPostingId: body.jobPostingId,
      fullName: body.fullName,
      email: body.email,
      phone: body.phone,
    });
  }

  @RequirePermissions('hr:staff:manage')
  @Patch('recruitment/applicants/:id')
  updateApplicant(
    @Param('id') id: string,
    @Body() body: { stage?: string; interviewNotes?: string; offerSalaryPaise?: number },
    @Req() req: RequestWithActor,
  ) {
    return this.ext.updateJobApplicant(req.actor!, id, body ?? {});
  }

  // --- Procurement (PR / PO / GRN) ---
  @RequireAnyPermissions('operations:manage', 'finance:ledger:read', 'org:manage', 'school:setup:manage')
  @Get('procurement')
  listProcurement(@Req() req: RequestWithActor) {
    return this.ext.listProcurement(req.actor!);
  }

  @RequireAnyPermissions('operations:manage', 'school:setup:manage')
  @Post('procurement/requisitions')
  createRequisition(
    @Body() body: { schoolId?: string; department?: string; items?: { name: string; qty: number; unitPaise: number }[] },
    @Req() req: RequestWithActor,
  ) {
    if (!body?.schoolId || !body?.department || !Array.isArray(body?.items)) {
      throw new BadRequestException('schoolId, department, and items are required');
    }
    return this.ext.createRequisition(req.actor!, { schoolId: body.schoolId, department: body.department, items: body.items });
  }

  @RequireAnyPermissions('finance:refund:approve', 'org:manage', 'school:setup:manage', 'principal:dashboard:read')
  @Post('procurement/requisitions/:id/approve')
  approveRequisition(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.ext.approveRequisition(req.actor!, id);
  }

  @RequireAnyPermissions('operations:manage', 'finance:ledger:post', 'org:manage')
  @Post('procurement/orders')
  createPurchaseOrder(
    @Body()
    body: {
      schoolId?: string;
      requisitionId?: string;
      vendorName?: string;
      items?: { name: string; qty: number; unitPaise: number }[];
    },
    @Req() req: RequestWithActor,
  ) {
    if (!body?.schoolId || !body?.vendorName || !Array.isArray(body?.items)) {
      throw new BadRequestException('schoolId, vendorName, and items are required');
    }
    return this.ext.createPurchaseOrder(req.actor!, {
      schoolId: body.schoolId,
      requisitionId: body.requisitionId,
      vendorName: body.vendorName,
      items: body.items,
    });
  }

  @RequireAnyPermissions('operations:manage', 'org:manage')
  @Post('procurement/grn')
  recordGrn(
    @Body() body: { purchaseOrderId?: string; receivedItems?: { name: string; receivedQty: number }[]; inspectionStatus?: string },
    @Req() req: RequestWithActor,
  ) {
    if (!body?.purchaseOrderId || !Array.isArray(body?.receivedItems)) {
      throw new BadRequestException('purchaseOrderId and receivedItems are required');
    }
    return this.ext.recordGrn(req.actor!, {
      purchaseOrderId: body.purchaseOrderId,
      receivedItems: body.receivedItems,
      inspectionStatus: body.inspectionStatus,
    });
  }

  // --- Knowledge Base (DB-backed) ---
  @AllowPublic()
  @Get('kb')
  listKb(@Query('locale') locale: string | undefined) {
    return this.ext.listPublicKb(locale || 'en');
  }

  @RequireAnyPermissions('platform:tenants:manage', 'org:manage', 'school:setup:manage')
  @Post('kb')
  upsertKb(
    @Body() body: { slug?: string; category?: string; title?: string; body?: string; locale?: string },
    @Req() req: RequestWithActor,
  ) {
    if (!body?.slug || !body?.category || !body?.title || !body?.body) {
      throw new BadRequestException('slug, category, title, and body are required');
    }
    return this.ext.upsertKbArticle(req.actor!, {
      slug: body.slug,
      category: body.category,
      title: body.title,
      body: body.body,
      locale: body.locale,
    });
  }

  // --- Infra & Adapter Readiness ---
  @RequireAnyPermissions('platform:tenants:manage', 'integrations:manage', 'org:manage', 'audit:read')
  @Get('infra-status')
  infraStatus() {
    return this.ext.getInfraStatus();
  }

  @RequireAnyPermissions('platform:tenants:manage', 'integrations:manage', 'org:manage')
  @Post('adapters/:id/test')
  testAdapter(@Param('id') id: string) {
    return this.ext.testAdapterConnection(id);
  }

  @RequireAnyPermissions('platform:tenants:manage', 'org:manage')
  @Post('outbox/relay-once')
  relayOnce() {
    return this.ext.triggerOutboxRelayOnce();
  }

  @RequireAnyPermissions('platform:incidents:manage', 'platform:tenants:manage', 'org:manage', 'audit:read')
  @Get('outbox/dead-letter')
  listDeadLetter(@Req() req: RequestWithActor, @Query('limit') limit?: string) {
    return this.ext.listDeadLetterEvents(req.actor!, limit ? Number(limit) : 50);
  }

  @RequireAnyPermissions('platform:incidents:manage', 'platform:tenants:manage', 'org:manage')
  @Post('outbox/:id/replay')
  replayDeadLetter(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.ext.replayDeadLetterEvent(req.actor!, id, req.correlationId ?? 'corr-dlq-replay');
  }

  // --- Permission-Filtered Live Workspace Summary & Queues ---
  @AuthenticatedSelf()
  @Get('workspace-summary')
  workspaceSummary(@Req() req: RequestWithActor) {
    return this.ext.getWorkspaceSummary(req.actor!);
  }

  @AuthenticatedSelf()
  @Get('workspace-queues')
  workspaceQueues(@Req() req: RequestWithActor) {
    return this.ext.getWorkspaceQueues(req.actor!);
  }

  // --- Membership Role Assignment ---
  @RequireAnyPermissions('roles:assign', 'users:manage', 'org:manage')
  @Get('memberships')
  listMemberships(@Req() req: RequestWithActor) {
    return this.ext.listMemberships(req.actor!);
  }

  @RequireAnyPermissions('roles:assign', 'org:manage')
  @Patch('memberships/:id/role')
  assignMembershipRole(
    @Param('id') membershipId: string,
    @Body() body: { roleId?: string },
    @Req() req: RequestWithActor,
  ) {
    if (!body?.roleId) throw new BadRequestException('roleId is required');
    return this.ext.assignMembershipRole(req.actor!, membershipId, body.roleId, req.correlationId ?? 'corr-mem-role');
  }

  // --- S3 / MinIO Signed URLs ---
  @AuthenticatedSelf()
  @Post('storage/signed-url')
  createSignedUrl(
    @Body() body: { objectKey?: string; method?: 'GET' | 'PUT'; expiresInSeconds?: number },
    @Req() req: RequestWithActor,
  ) {
    if (!body?.objectKey || (body.method !== 'GET' && body.method !== 'PUT')) {
      throw new BadRequestException('objectKey and method (GET|PUT) are required');
    }
    return this.ext.createSignedStorageUrl(req.actor!, {
      objectKey: body.objectKey,
      method: body.method,
      expiresInSeconds: body.expiresInSeconds,
    });
  }

  // --- Real-time Tenant-Scoped Server-Sent Events (SSE) ---
  @AuthenticatedSelf()
  @Get('events/stream')
  streamEvents(@Req() req: FastifyRequest & RequestWithActor, @Res() reply: FastifyReply) {
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ orgId: req.actor!.scope.organizationId })}\n\n`);
    const unsubscribe = this.ext.subscribeTenantEvents(req.actor!.scope.organizationId, (evt) => {
      res.write(`event: outbox\ndata: ${JSON.stringify(evt)}\n\n`);
    });
    const ping = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25_000);
    req.raw.on('close', () => {
      clearInterval(ping);
      unsubscribe();
      res.end();
    });
  }
}
