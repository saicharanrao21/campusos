import { BadRequestException, Body, Controller, Get, Post, Put, Req } from '@nestjs/common';
import {
  CreateAcademicYearSchema,
  CreateBuildingSchema,
  CreateCurriculumSchema,
  CreateCustomFormSchema,
  CreateDelegationSchema,
  CreateGradeSchema,
  CreateHolidaySchema,
  CreateHouseSchema,
  CreateRoomSchema,
  CreateSectionSchema,
  CreateSubjectSchema,
  CreateTermSchema,
  UpsertCampusPolicySchema,
  UpsertNumberingRuleSchema,
  UpsertSchoolProfileSchema,
} from '@campusos/contracts';
import {
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { SchoolSetupService } from './school-setup.service.js';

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

@Controller('setup')
export class SchoolSetupController {
  constructor(private readonly setupService: SchoolSetupService) {}

  @RequireAnyPermissions(
    'org:manage',
    'schools:manage',
    'school:setup:manage',
    'campus:setup:manage',
    'academics:timetable:manage',
    'academics:curriculum:manage',
    'academics:attendance:mark',
    'admissions:manage',
    'students:read',
    'principal:dashboard:read',
  )
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.setupService.getSetupOverview(req.actor!);
  }

  @RequirePermissions('school:setup:manage')
  @Put('school-profile')
  upsertProfile(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.upsertSchoolProfile(
      req.actor!,
      validate(UpsertSchoolProfileSchema, body),
      req.correlationId ?? 'corr-prof',
    );
  }

  @RequirePermissions('campus:setup:manage')
  @Post('buildings')
  createBuilding(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.createBuilding(
      req.actor!,
      validate(CreateBuildingSchema, body),
      req.correlationId ?? 'corr-bld',
    );
  }

  @RequirePermissions('campus:setup:manage')
  @Post('rooms')
  createRoom(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.createRoom(
      req.actor!,
      validate(CreateRoomSchema, body),
      req.correlationId ?? 'corr-rm',
    );
  }

  @RequirePermissions('school:setup:manage')
  @Post('academic-years')
  createAcademicYear(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.createAcademicYear(
      req.actor!,
      validate(CreateAcademicYearSchema, body),
      req.correlationId ?? 'corr-ay',
    );
  }

  @RequirePermissions('school:setup:manage')
  @Post('terms')
  createTerm(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.createTerm(req.actor!, validate(CreateTermSchema, body));
  }

  @RequirePermissions('campus:setup:manage')
  @Post('holidays')
  createHoliday(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.createHoliday(req.actor!, validate(CreateHolidaySchema, body));
  }

  @RequirePermissions('school:setup:manage')
  @Post('grades')
  createGrade(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.createGrade(req.actor!, validate(CreateGradeSchema, body));
  }

  @RequirePermissions('campus:setup:manage')
  @Post('sections')
  createSection(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.createSection(
      req.actor!,
      validate(CreateSectionSchema, body),
      req.correlationId ?? 'corr-sec',
    );
  }

  @RequirePermissions('school:setup:manage')
  @Post('houses')
  createHouse(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.createHouse(req.actor!, validate(CreateHouseSchema, body));
  }

  @RequirePermissions('school:setup:manage')
  @Post('curriculum-frameworks')
  createCurriculum(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.createCurriculum(req.actor!, validate(CreateCurriculumSchema, body));
  }

  @RequirePermissions('school:setup:manage')
  @Post('subjects')
  createSubject(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.createSubject(req.actor!, validate(CreateSubjectSchema, body));
  }

  @RequirePermissions('school:setup:manage')
  @Post('custom-forms')
  createCustomForm(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.createCustomForm(req.actor!, validate(CreateCustomFormSchema, body));
  }

  @RequirePermissions('school:setup:manage')
  @Put('numbering-rules')
  upsertNumbering(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.upsertNumberingRule(
      req.actor!,
      validate(UpsertNumberingRuleSchema, body),
    );
  }

  @RequirePermissions('roles:delegate')
  @Post('delegations')
  createDelegation(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.createDelegation(
      req.actor!,
      validate(CreateDelegationSchema, body),
      req.correlationId ?? 'corr-del',
    );
  }

  @RequirePermissions('campus:setup:manage')
  @Put('campus-policies')
  upsertCampusPolicy(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.setupService.upsertCampusPolicy(
      req.actor!,
      validate(UpsertCampusPolicySchema, body),
      req.correlationId ?? 'corr-pol',
    );
  }
}
