import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import {
  AddLmsPortfolioArtifactSchema,
  AddLmsResourceSchema,
  AddLmsUnitSchema,
  CreateLmsAssignmentSchema,
  CreateLmsCourseSchema,
  CreateLmsDiscussionSchema,
  CreateLmsLiveSessionSchema,
  CreateLmsQuizSchema,
  GradeLmsAssignmentSchema,
  ModerateLmsDiscussionSchema,
  PublicEnquirySubmitSchema,
  SetWindowLockSchema,
  SubmitLmsAssignmentSchema,
  SubmitLmsQuizSchema,
  UpdateLocalePreferenceSchema,
} from '@campusos/contracts';
import {
  AllowPublic,
  AuthenticatedSelf,
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { LmsService } from './lms.service.js';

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

@Controller('lms')
export class LmsController {
  constructor(private readonly lmsService: LmsService) {}

  @RequireAnyPermissions('lms:courses:manage', 'lms:learn', 'principal:dashboard:read')
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.lmsService.getOverview(req.actor!);
  }

  @RequirePermissions('principal:dashboard:read')
  @Get('principal-dashboard')
  principalDashboard(@Req() req: RequestWithActor) {
    return this.lmsService.getPrincipalDashboard(req.actor!);
  }

  @RequirePermissions('lms:courses:manage')
  @Post('courses')
  createCourse(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.createCourse(req.actor!, validate(CreateLmsCourseSchema, body));
  }

  @RequirePermissions('lms:courses:manage')
  @Post('units')
  addUnit(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.addUnit(req.actor!, validate(AddLmsUnitSchema, body));
  }

  @RequirePermissions('lms:courses:manage')
  @Post('resources')
  addResource(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.addResource(req.actor!, validate(AddLmsResourceSchema, body));
  }

  @RequirePermissions('lms:courses:manage')
  @Post('assignments')
  createAssignment(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.createAssignment(req.actor!, validate(CreateLmsAssignmentSchema, body));
  }

  @RequirePermissions('lms:courses:manage')
  @Post('assignments/:id/window-lock')
  lockAssignment(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    const parsed = validate(SetWindowLockSchema, body);
    return this.lmsService.setAssignmentWindowLock(req.actor!, id, parsed.isWindowLocked);
  }

  @RequireAnyPermissions('lms:learn', 'lms:courses:manage', 'student:homework:submit')
  @Post('assignments/:id/submissions')
  submitAssignment(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.submitAssignment(
      req.actor!,
      id,
      validate(SubmitLmsAssignmentSchema, body),
      req.correlationId ?? 'corr-lms-sub',
    );
  }

  @RequireAnyPermissions('lms:courses:manage', 'lms:learn')
  @Get('assignments/:id/submissions')
  listAssignmentSubmissions(
    @Param('id') id: string,
    @Query('studentId') studentId: string | undefined,
    @Req() req: RequestWithActor,
  ) {
    return this.lmsService.listAssignmentSubmissions(req.actor!, id, studentId);
  }

  @RequireAnyPermissions('lms:courses:manage', 'lms:learn')
  @Get('submissions/:id')
  getSubmissionById(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.lmsService.getSubmissionById(req.actor!, id);
  }

  @RequirePermissions('lms:courses:manage')
  @Post('submissions/:id/grade')
  gradeSubmission(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.gradeSubmission(req.actor!, id, validate(GradeLmsAssignmentSchema, body));
  }

  @RequirePermissions('lms:courses:manage')
  @Post('live-sessions')
  createLiveSession(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.createLiveSession(req.actor!, validate(CreateLmsLiveSessionSchema, body));
  }

  @RequirePermissions('lms:courses:manage')
  @Post('quizzes')
  createQuiz(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.createQuiz(req.actor!, validate(CreateLmsQuizSchema, body));
  }

  @RequirePermissions('lms:courses:manage')
  @Post('quizzes/:id/window-lock')
  lockQuiz(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    const parsed = validate(SetWindowLockSchema, body);
    return this.lmsService.setQuizWindowLock(req.actor!, id, parsed.isWindowLocked);
  }

  @RequireAnyPermissions('lms:learn', 'lms:courses:manage', 'exams:cbt:attempt')
  @Post('quizzes/:id/submissions')
  submitQuiz(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.submitQuiz(
      req.actor!,
      id,
      validate(SubmitLmsQuizSchema, body),
      req.correlationId ?? 'corr-lms-qz',
    );
  }

  @RequireAnyPermissions('lms:courses:manage', 'lms:learn')
  @Get('quiz-submissions/:id')
  getQuizSubmission(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.lmsService.getQuizSubmissionById(req.actor!, id);
  }

  @RequireAnyPermissions('lms:learn', 'lms:courses:manage')
  @Post('portfolios')
  addPortfolio(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.addPortfolioArtifact(req.actor!, validate(AddLmsPortfolioArtifactSchema, body));
  }

  @RequireAnyPermissions('lms:learn', 'lms:courses:manage')
  @Post('discussions')
  createDiscussion(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.createDiscussion(req.actor!, validate(CreateLmsDiscussionSchema, body));
  }

  @RequirePermissions('lms:courses:manage')
  @Post('discussions/:id/moderate')
  moderateDiscussion(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.moderateDiscussion(req.actor!, id, validate(ModerateLmsDiscussionSchema, body));
  }

  @AuthenticatedSelf()
  @Patch('locale-preference')
  updateLocale(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.updateLocalePreference(req.actor!, validate(UpdateLocalePreferenceSchema, body));
  }

  // --- Public School Microsite Endpoints (CAT-128) ---

  @AllowPublic()
  @Get('public-site')
  getPublicSite(@Query('orgSlug') orgSlug: string, @Query('schoolCode') schoolCode: string) {
    if (!orgSlug || !schoolCode) {
      throw new BadRequestException('orgSlug and schoolCode query parameters are required');
    }
    return this.lmsService.getPublicMicrosite(orgSlug, schoolCode);
  }

  @AllowPublic()
  @Post('public-site/enquiry')
  submitPublicEnquiry(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.lmsService.submitPublicEnquiry(
      validate(PublicEnquirySubmitSchema, body),
      req.correlationId ?? 'corr-pub-enq',
    );
  }
}
