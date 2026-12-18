import { BadRequestException, Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import {
  AllocateHostelBedSchema,
  CheckinVisitorSchema,
  CreateAlumniEventSchema,
  CreateCanteenItemSchema,
  CreateFacilityBookingSchema,
  CreateHostelRoomSchema,
  CreateInventoryItemSchema,
  CreateLibraryBookSchema,
  IssueLibraryLoanSchema,
  LogFrontOfficeSchema,
  PlaceCanteenOrderSchema,
  RecordClinicVisitSchema,
  RecordStockMovementSchema,
  RegisterFixedAssetSchema,
  ReturnLibraryLoanSchema,
} from '@campusos/contracts';
import {
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { OperationsService } from './operations.service.js';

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

@Controller('operations')
export class OperationsController {
  constructor(private readonly opsService: OperationsService) {}

  @RequireAnyPermissions(
    'operations:library:manage',
    'operations:manage',
    'operations:clinic:manage',
    'operations:facilities:book',
  )
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.opsService.getOverview(req.actor!);
  }

  @RequirePermissions('operations:library:manage')
  @Post('library/books')
  createBook(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.createBook(req.actor!, validate(CreateLibraryBookSchema, body));
  }

  @RequirePermissions('operations:library:manage')
  @Post('library/loans')
  issueLoan(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.issueBookLoan(
      req.actor!,
      validate(IssueLibraryLoanSchema, body),
      req.correlationId ?? 'corr-ops-lib',
    );
  }

  @RequirePermissions('operations:library:manage')
  @Post('library/loans/:id/return')
  returnLoan(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.returnBookLoan(req.actor!, id, validate(ReturnLibraryLoanSchema, body));
  }

  @RequirePermissions('operations:manage')
  @Post('hostel/rooms')
  createHostelRoom(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.createHostelRoom(req.actor!, validate(CreateHostelRoomSchema, body));
  }

  @RequirePermissions('operations:manage')
  @Post('hostel/allocations')
  allocateBed(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.allocateHostelBed(req.actor!, validate(AllocateHostelBedSchema, body));
  }

  @RequirePermissions('operations:manage')
  @Post('inventory/items')
  createItem(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.createInventoryItem(req.actor!, validate(CreateInventoryItemSchema, body));
  }

  @RequirePermissions('operations:manage')
  @Post('inventory/movements')
  moveStock(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.recordStockMovement(req.actor!, validate(RecordStockMovementSchema, body));
  }

  @RequirePermissions('operations:manage')
  @Post('assets')
  registerAsset(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.registerFixedAsset(req.actor!, validate(RegisterFixedAssetSchema, body));
  }

  @RequirePermissions('operations:manage')
  @Post('front-office')
  logFrontOffice(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.logFrontOffice(req.actor!, validate(LogFrontOfficeSchema, body));
  }

  @RequirePermissions('operations:manage')
  @Post('visitors/checkin')
  checkinVisitor(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.checkinVisitor(req.actor!, validate(CheckinVisitorSchema, body));
  }

  @RequirePermissions('operations:manage')
  @Post('visitors/:id/checkout')
  checkoutVisitor(@Param('id') id: string, @Req() req: RequestWithActor) {
    return this.opsService.checkoutVisitor(req.actor!, id);
  }

  @RequireAnyPermissions('operations:clinic:manage', 'students:health:write')
  @Post('clinic/visits')
  recordClinic(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.recordClinicVisit(
      req.actor!,
      validate(RecordClinicVisitSchema, body),
      req.correlationId ?? 'corr-ops-cln',
    );
  }

  @RequireAnyPermissions('operations:clinic:manage', 'students:health:read')
  @Get('clinic/visits')
  listClinic(@Query('studentId') studentId: string | undefined, @Req() req: RequestWithActor) {
    return this.opsService.listClinicVisits(req.actor!, studentId);
  }

  @RequirePermissions('operations:manage')
  @Post('canteen/items')
  createCanteenItem(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.createCanteenItem(req.actor!, validate(CreateCanteenItemSchema, body));
  }

  @RequireAnyPermissions('operations:manage', 'students:read', 'family:children:read')
  @Post('canteen/orders')
  placeOrder(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.placeCanteenOrder(req.actor!, validate(PlaceCanteenOrderSchema, body));
  }

  @RequireAnyPermissions('operations:facilities:book', 'operations:manage')
  @Post('facilities/bookings')
  bookFacility(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.bookFacility(req.actor!, validate(CreateFacilityBookingSchema, body));
  }

  @RequirePermissions('operations:manage')
  @Post('alumni/events')
  createAlumniEvent(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.opsService.createAlumniEvent(req.actor!, validate(CreateAlumniEventSchema, body));
  }
}
