import { BadRequestException, Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import {
  AssignStudentRouteSchema,
  CreateTransportRouteSchema,
  CreateVehicleSchema,
  LogVehicleMaintenanceSchema,
  RecordBoardingOrDropSchema,
  RecordGpsTelemetrySchema,
  StartTripSchema,
  TriggerTransportIncidentSchema,
} from '@campusos/contracts';
import {
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { TransportService } from './transport.service.js';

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

@Controller('transport')
export class TransportController {
  constructor(private readonly transportService: TransportService) {}

  @RequireAnyPermissions('transport:fleet:manage', 'transport:trips:monitor', 'transport:trip:run')
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.transportService.getOverview(req.actor!);
  }

  @RequireAnyPermissions('family:transport:read', 'family:children:read')
  @Get('portal')
  portalView(@Req() req: RequestWithActor) {
    return this.transportService.getParentTransportView(req.actor!);
  }

  @RequirePermissions('transport:fleet:manage')
  @Post('vehicles')
  createVehicle(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.transportService.createVehicle(req.actor!, validate(CreateVehicleSchema, body));
  }

  @RequirePermissions('transport:fleet:manage')
  @Post('routes')
  createRoute(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.transportService.createRoute(req.actor!, validate(CreateTransportRouteSchema, body));
  }

  @RequirePermissions('transport:fleet:manage')
  @Post('assignments')
  assignStudent(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.transportService.assignStudentRoute(
      req.actor!,
      validate(AssignStudentRouteSchema, body),
    );
  }

  @RequireAnyPermissions('transport:trip:run', 'transport:trips:monitor')
  @Post('trips/start')
  startTrip(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.transportService.startTrip(
      req.actor!,
      validate(StartTripSchema, body),
      req.correlationId ?? 'corr-trn-strt',
    );
  }

  @RequireAnyPermissions('transport:trip:run', 'transport:trips:monitor')
  @Post('trips/:id/gps')
  recordGps(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.transportService.recordGps(req.actor!, id, validate(RecordGpsTelemetrySchema, body));
  }

  @RequireAnyPermissions('transport:trip:run', 'transport:trips:monitor')
  @Post('trips/:id/boarding')
  recordBoarding(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.transportService.recordBoardingOrDrop(
      req.actor!,
      id,
      validate(RecordBoardingOrDropSchema, body),
      req.correlationId ?? 'corr-trn-brd',
    );
  }

  @RequireAnyPermissions('transport:trip:run', 'transport:trips:monitor')
  @Post('trips/:id/complete')
  completeTrip(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.transportService.completeTrip(req.actor!, id);
  }

  @RequireAnyPermissions('transport:trip:run', 'transport:trips:monitor')
  @Post('incidents')
  triggerIncident(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.transportService.triggerIncident(
      req.actor!,
      validate(TriggerTransportIncidentSchema, body),
      req.correlationId ?? 'corr-trn-sos',
    );
  }

  @RequirePermissions('transport:fleet:manage')
  @Post('maintenance')
  logMaintenance(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.transportService.logMaintenance(
      req.actor!,
      validate(LogVehicleMaintenanceSchema, body),
    );
  }
}
