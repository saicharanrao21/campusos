import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  AddQuestionSchema,
  ApplyModerationSchema,
  ApproveModerationSchema,
  AutosaveCbtAttemptSchema,
  CreateAcademicInterventionSchema,
  CreateCurriculumOutcomeSchema,
  CreateExamRubricSchema,
  CreateExamScheduleSchema,
  CreateExamSchema,
  CreateExamTermSchema,
  CreateHomeworkSchema,
  CreateLessonPlanSchema,
  CreateQuestionBankSchema,
  DecideReevaluationSchema,
  GradeHomeworkSchema,
  IssueAdmitCardsSchema,
  LogSyllabusProgressSchema,
  PublishExamResultsSchema,
  RequestReevaluationSchema,
  ReviewLessonPlanSchema,
  StartCbtAttemptSchema,
  SubmitHomeworkSchema,
  UpdateAcademicInterventionSchema,
  UpsertMarksBatchSchema,
} from '@campusos/contracts';
import {
  AllowPublic,
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { ExamsService } from './exams.service.js';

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

@Controller('exams')
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @RequireAnyPermissions(
    'academics:curriculum:manage',
    'academics:lesson:manage',
    'exams:schedule:manage',
    'exams:marks:entry',
    'exams:publish',
  )
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.examsService.getOverview(req.actor!);
  }

  @RequireAnyPermissions('family:academics:read', 'student:academics:read', 'family:children:read')
  @Get('portal')
  portalView(@Req() req: RequestWithActor) {
    return this.examsService.getPortalExamView(req.actor!);
  }

  @AllowPublic()
  @Get('verify/:token')
  verifyCredential(@Param('token') token: string) {
    return this.examsService.verifyCredential(token);
  }

  @RequirePermissions('academics:curriculum:manage')
  @Post('curriculum/outcomes')
  createOutcome(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.createOutcome(req.actor!, validate(CreateCurriculumOutcomeSchema, body));
  }

  @RequirePermissions('academics:lesson:manage')
  @Post('lesson-plans')
  createLessonPlan(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.createLessonPlan(
      req.actor!,
      validate(CreateLessonPlanSchema, body),
      req.correlationId ?? 'corr-exm-lp',
    );
  }

  @RequirePermissions('academics:curriculum:manage')
  @Post('lesson-plans/:id/review')
  reviewLessonPlan(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.reviewLessonPlan(req.actor!, id, validate(ReviewLessonPlanSchema, body));
  }

  @RequirePermissions('academics:lesson:manage')
  @Post('homework')
  createHomework(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.createHomework(req.actor!, validate(CreateHomeworkSchema, body));
  }

  @RequireAnyPermissions('student:homework:submit', 'family:academics:read', 'academics:lesson:manage')
  @Post('homework/:id/submit')
  submitHomework(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.submitHomework(req.actor!, id, validate(SubmitHomeworkSchema, body));
  }

  @RequirePermissions('academics:lesson:manage')
  @Post('homework/submissions/:id/grade')
  gradeHomework(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.gradeHomework(req.actor!, id, validate(GradeHomeworkSchema, body));
  }

  @RequirePermissions('academics:lesson:manage')
  @Post('syllabus-progress')
  logSyllabus(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.logSyllabusProgress(
      req.actor!,
      validate(LogSyllabusProgressSchema, body),
    );
  }

  @RequirePermissions('academics:lesson:manage')
  @Post('interventions')
  createIntervention(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.createIntervention(
      req.actor!,
      validate(CreateAcademicInterventionSchema, body),
    );
  }

  @RequirePermissions('academics:lesson:manage')
  @Post('interventions/:id')
  updateIntervention(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.updateIntervention(
      req.actor!,
      id,
      validate(UpdateAcademicInterventionSchema, body),
    );
  }

  @RequirePermissions('exams:schedule:manage')
  @Post('terms')
  createTerm(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.createExamTerm(req.actor!, validate(CreateExamTermSchema, body));
  }

  @RequirePermissions('exams:schedule:manage')
  @Post()
  createExam(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.createExam(
      req.actor!,
      validate(CreateExamSchema, body),
      req.correlationId ?? 'corr-exm-crt',
    );
  }

  @RequirePermissions('exams:schedule:manage')
  @Post('schedules')
  createSchedule(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.createExamSchedule(req.actor!, validate(CreateExamScheduleSchema, body));
  }

  @RequireAnyPermissions('exams:schedule:manage', 'academics:lesson:manage')
  @Post('question-banks')
  createBank(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.createQuestionBank(req.actor!, validate(CreateQuestionBankSchema, body));
  }

  @RequireAnyPermissions('exams:schedule:manage', 'academics:lesson:manage')
  @Post('question-banks/:id/questions')
  addQuestion(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.addQuestion(req.actor!, id, validate(AddQuestionSchema, body));
  }

  @RequireAnyPermissions('exams:schedule:manage', 'academics:lesson:manage')
  @Post('question-banks/:id/generate-blueprint')
  generateBlueprint(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.examsService.generateBlueprintPaper(req.actor!, id);
  }

  @RequireAnyPermissions('exams:schedule:manage', 'academics:lesson:manage')
  @Post('rubrics')
  createRubric(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.createRubric(req.actor!, validate(CreateExamRubricSchema, body));
  }

  @RequireAnyPermissions('exams:cbt:attempt', 'exams:schedule:manage')
  @Post('cbt/start')
  startCbt(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.startCbtAttempt(req.actor!, validate(StartCbtAttemptSchema, body));
  }

  @RequireAnyPermissions('exams:cbt:attempt', 'exams:schedule:manage')
  @Post('cbt/:attemptId/autosave')
  autosaveCbt(
    @Param('attemptId') attemptId: string,
    @Body() body: unknown,
    @Req() req: RequestWithActor,
  ) {
    return this.examsService.autosaveCbtAttempt(
      req.actor!,
      attemptId,
      validate(AutosaveCbtAttemptSchema, body),
    );
  }

  @RequireAnyPermissions('exams:cbt:attempt', 'exams:schedule:manage')
  @Post('cbt/:attemptId/submit')
  submitCbt(
    @Param('attemptId') attemptId: string,
    @Body() body: unknown,
    @Req() req: RequestWithActor,
  ) {
    const parsed = body && Object.keys(body as object).length
      ? validate(AutosaveCbtAttemptSchema, body)
      : undefined;
    return this.examsService.submitCbtAttempt(
      req.actor!,
      attemptId,
      parsed,
      req.correlationId ?? 'corr-exm-cbt',
    );
  }

  @RequireAnyPermissions('exams:marks:entry', 'exams:publish', 'exams:schedule:manage')
  @Get('marks')
  getMarks(
    @Query('examScheduleId') examScheduleId: string,
    @Query('sectionId') sectionId: string,
    @Req() req: RequestWithActor,
  ) {
    if (!examScheduleId || !sectionId) {
      throw new BadRequestException('examScheduleId and sectionId query parameters are required');
    }
    return this.examsService.getSectionSubjectMarks(req.actor!, examScheduleId, sectionId);
  }

  @RequirePermissions('exams:marks:entry')
  @Post('marks')
  upsertMarks(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.upsertMarksBatch(
      req.actor!,
      validate(UpsertMarksBatchSchema, body),
      req.correlationId ?? 'corr-exm-mrk',
    );
  }

  @RequireAnyPermissions('exams:schedule:manage', 'exams:publish')
  @Post(':id/moderation')
  applyModeration(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.applyModeration(
      req.actor!,
      id,
      validate(ApplyModerationSchema, body),
      req.correlationId ?? 'corr-exm-mod',
    );
  }

  @RequirePermissions('exams:publish')
  @Post(':id/moderation/approve')
  approveModeration(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.approveModeration(
      req.actor!,
      id,
      validate(ApproveModerationSchema, body),
      req.correlationId ?? 'corr-exm-app',
    );
  }

  @RequirePermissions('exams:publish')
  @Post(':id/publish')
  publishExam(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.publishExamResults(
      req.actor!,
      id,
      validate(PublishExamResultsSchema, body ?? {}),
      req.correlationId ?? 'corr-exm-pub',
    );
  }

  @RequirePermissions('exams:schedule:manage')
  @Post('admit-cards/issue')
  issueAdmitCards(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.issueAdmitCards(req.actor!, validate(IssueAdmitCardsSchema, body));
  }

  @RequireAnyPermissions('family:academics:read', 'student:academics:read', 'exams:schedule:manage')
  @Post('reevaluations')
  requestReevaluation(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.requestReevaluation(
      req.actor!,
      validate(RequestReevaluationSchema, body),
      req.correlationId ?? 'corr-exm-reev',
    );
  }

  @RequirePermissions('exams:publish')
  @Post('reevaluations/:id/decide')
  decideReevaluation(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.examsService.decideReevaluation(
      req.actor!,
      id,
      validate(DecideReevaluationSchema, body),
      req.correlationId ?? 'corr-exm-dec',
    );
  }
}
