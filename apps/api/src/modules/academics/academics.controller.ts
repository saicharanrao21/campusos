import { BadRequestException, Body, Controller, Get, Param, Post, Put, Req } from '@nestjs/common';
import {
  AutoGenerateTimetableSchema,
  CreateStudentLeaveSchema,
  CreateSubjectAllocationSchema,
  CreateSubstitutionSchema,
  CreateTimetableEntrySchema,
  OfflineAttendanceSyncBatchSchema,
  RequestAttendanceCorrectionSchema,
  ResolveSyncConflictSchema,
  ReviewAttendanceCorrectionSchema,
  ReviewStudentLeaveSchema,
  SubmitAttendanceSchema,
  UpsertTimetablePeriodSchema,
} from '@campusos/contracts';
import {
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { AcademicsService } from './academics.service.js';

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

@Controller('academics')
export class AcademicsController {
  constructor(private readonly academicsService: AcademicsService) {}

  @RequireAnyPermissions(
    'academics:attendance:mark',
    'academics:timetable:manage',
    'academics:attendance:correct_approve',
  )
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.academicsService.getOverview(req.actor!);
  }

  @RequirePermissions('academics:timetable:manage')
  @Put('allocations')
  upsertAllocation(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.academicsService.createAllocation(
      req.actor!,
      validate(CreateSubjectAllocationSchema, body),
      req.correlationId ?? 'corr-acd-alloc',
    );
  }

  @RequirePermissions('academics:timetable:manage')
  @Put('timetable/periods')
  upsertPeriod(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.academicsService.upsertPeriod(
      req.actor!,
      validate(UpsertTimetablePeriodSchema, body),
      req.correlationId ?? 'corr-acd-per',
    );
  }

  @RequirePermissions('academics:timetable:manage')
  @Post('timetable/entries')
  createEntry(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.academicsService.createTimetableEntry(
      req.actor!,
      validate(CreateTimetableEntrySchema, body),
      req.correlationId ?? 'corr-acd-tte',
    );
  }

  @RequirePermissions('academics:timetable:manage')
  @Post('timetable/auto-generate')
  autoGenerate(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.academicsService.autoGenerateTimetable(
      req.actor!,
      validate(AutoGenerateTimetableSchema, body),
      req.correlationId ?? 'corr-acd-ttgen',
    );
  }

  @RequirePermissions('academics:timetable:manage')
  @Post('substitutions')
  createSubstitution(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.academicsService.createSubstitution(
      req.actor!,
      validate(CreateSubstitutionSchema, body),
      req.correlationId ?? 'corr-acd-subs',
    );
  }

  @RequirePermissions('academics:attendance:mark')
  @Post('attendance/submit')
  submitAttendance(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.academicsService.submitAttendance(
      req.actor!,
      validate(SubmitAttendanceSchema, body),
      req.correlationId ?? 'corr-att-sub',
    );
  }

  @RequirePermissions('academics:attendance:mark')
  @Post('attendance/sync')
  syncOffline(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.academicsService.syncOfflineAttendanceBatch(
      req.actor!,
      validate(OfflineAttendanceSyncBatchSchema, body),
      req.correlationId ?? 'corr-att-sync',
    );
  }

  @RequirePermissions('academics:attendance:correct_approve')
  @Post('sync-conflicts/:id/resolve')
  resolveConflict(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.academicsService.resolveSyncConflict(
      req.actor!,
      id,
      validate(ResolveSyncConflictSchema, body),
      req.correlationId ?? 'corr-att-conf',
    );
  }

  @RequireAnyPermissions('academics:attendance:mark', 'academics:attendance:correct_approve')
  @Post('attendance/records/:recordId/corrections')
  requestCorrection(
    @Param('recordId') recordId: string,
    @Body() body: unknown,
    @Req() req: RequestWithActor,
  ) {
    return this.academicsService.requestCorrection(
      req.actor!,
      recordId,
      validate(RequestAttendanceCorrectionSchema, body),
      req.correlationId ?? 'corr-att-corrq',
    );
  }

  @RequirePermissions('academics:attendance:correct_approve')
  @Post('attendance/corrections/:id/review')
  reviewCorrection(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithActor,
  ) {
    return this.academicsService.reviewCorrection(
      req.actor!,
      id,
      validate(ReviewAttendanceCorrectionSchema, body),
      req.correlationId ?? 'corr-att-corrv',
    );
  }

  @RequireAnyPermissions('family:leave:request', 'academics:attendance:mark', 'academics:leave:approve')
  @Post('leaves')
  createLeave(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.academicsService.createStudentLeave(
      req.actor!,
      validate(CreateStudentLeaveSchema, body),
      req.correlationId ?? 'corr-acd-lv',
    );
  }

  @RequirePermissions('academics:leave:approve')
  @Post('leaves/:id/review')
  reviewLeave(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.academicsService.reviewStudentLeave(
      req.actor!,
      id,
      validate(ReviewStudentLeaveSchema, body),
      req.correlationId ?? 'corr-acd-lvv',
    );
  }
}
