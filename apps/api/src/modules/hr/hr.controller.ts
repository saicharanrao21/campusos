import { BadRequestException, Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import {
  CompleteOnboardingSchema,
  CreateDepartmentSchema,
  CreateEmployeeSchema,
  CreateExpenseClaimSchema,
  CreateLeaveTypeSchema,
  ProcessStaffExitSchema,
  RecordCpdOrAppraisalSchema,
  RecordStaffAttendanceSchema,
  RequestStaffLeaveSchema,
  ReviewExpenseClaimSchema,
  ReviewStaffLeaveSchema,
  RunPayrollSchema,
  UpsertSalaryStructureSchema,
} from '@campusos/contracts';
import {
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { HrService } from './hr.service.js';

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

@Controller('hr')
export class HrController {
  constructor(private readonly hrService: HrService) {}

  @RequireAnyPermissions(
    'hr:staff:manage',
    'hr:attendance:manage',
    'hr:salary:read',
    'hr:payroll:run',
    'hr:self:read',
  )
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.hrService.getOverview(req.actor!);
  }

  @RequirePermissions('hr:staff:manage')
  @Post('departments')
  createDepartment(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.createDepartment(req.actor!, validate(CreateDepartmentSchema, body));
  }

  @RequirePermissions('hr:staff:manage')
  @Post('employees')
  createEmployee(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.createEmployee(
      req.actor!,
      validate(CreateEmployeeSchema, body),
      req.correlationId ?? 'corr-hr-emp',
    );
  }

  @RequirePermissions('hr:staff:manage')
  @Post('employees/:id/onboarding')
  completeOnboarding(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.completeOnboarding(
      req.actor!,
      id,
      validate(CompleteOnboardingSchema, body),
    );
  }

  @RequirePermissions('hr:attendance:manage')
  @Post('attendance')
  recordAttendance(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.recordStaffAttendance(
      req.actor!,
      validate(RecordStaffAttendanceSchema, body),
      req.correlationId ?? 'corr-hr-att',
    );
  }

  @RequirePermissions('hr:staff:manage')
  @Post('leave-types')
  createLeaveType(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.createLeaveType(req.actor!, validate(CreateLeaveTypeSchema, body));
  }

  @RequireAnyPermissions('hr:self:read', 'hr:leave:approve', 'hr:staff:manage')
  @Post('leaves')
  requestLeave(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.requestLeave(req.actor!, validate(RequestStaffLeaveSchema, body));
  }

  @RequirePermissions('hr:leave:approve')
  @Post('leaves/:id/review')
  reviewLeave(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.reviewLeave(req.actor!, id, validate(ReviewStaffLeaveSchema, body));
  }

  @RequireAnyPermissions('hr:salary:read', 'hr:payroll:run')
  @Get('salaries')
  listSalaries(@Req() req: RequestWithActor) {
    return this.hrService.listSalaries(req.actor!);
  }

  @RequireAnyPermissions('hr:salary:read', 'hr:payroll:run')
  @Post('salaries')
  upsertSalary(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.upsertSalaryStructure(
      req.actor!,
      validate(UpsertSalaryStructureSchema, body),
      req.correlationId ?? 'corr-hr-sal',
    );
  }

  @RequireAnyPermissions('hr:salary:read', 'hr:payroll:run')
  @Get('payroll/runs')
  listPayrollRuns(@Req() req: RequestWithActor) {
    return this.hrService.listPayrollRuns(req.actor!);
  }

  @RequirePermissions('hr:payroll:run')
  @Post('payroll/run')
  runPayroll(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.runPayroll(
      req.actor!,
      validate(RunPayrollSchema, body),
      req.correlationId ?? 'corr-hr-pay',
    );
  }

  @RequirePermissions('hr:self:read')
  @Get('my-payslips')
  myPayslips(@Req() req: RequestWithActor) {
    return this.hrService.getMyPayslips(req.actor!);
  }

  @RequireAnyPermissions('hr:self:read', 'hr:staff:manage')
  @Post('claims')
  createClaim(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.createClaim(req.actor!, validate(CreateExpenseClaimSchema, body));
  }

  @RequireAnyPermissions('hr:salary:read', 'hr:payroll:run', 'hr:staff:manage')
  @Post('claims/:id/review')
  reviewClaim(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.reviewClaim(req.actor!, id, validate(ReviewExpenseClaimSchema, body));
  }

  @RequirePermissions('hr:staff:manage')
  @Post('cpd')
  recordCpd(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.recordCpdOrAppraisal(req.actor!, validate(RecordCpdOrAppraisalSchema, body));
  }

  @RequirePermissions('hr:staff:manage')
  @Post('exits')
  processExit(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.hrService.processExit(
      req.actor!,
      validate(ProcessStaffExitSchema, body),
      req.correlationId ?? 'corr-hr-ext',
    );
  }
}
