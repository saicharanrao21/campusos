import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApplyConcessionSchema,
  CancelReceiptSchema,
  CloseCashSessionSchema,
  CreateExpenseSchema,
  CreateFeeHeadSchema,
  CreateFeeStructureSchema,
  CreateJournalEntrySchema,
  CreateVendorSchema,
  GenerateFeeDemandSchema,
  ImportBankStatementSchema,
  InitiatePaymentIntentSchema,
  OpenCashSessionSchema,
  RecordFeeCollectionSchema,
  RequestRefundSchema,
  ReviewRefundSchema,
} from '@campusos/contracts';
import {
  AllowPublic,
  RequireAnyPermissions,
  RequirePermissions,
  type RequestWithActor,
} from '../../security/permissions.guard.js';
import { FinanceService } from './finance.service.js';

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

@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @RequireAnyPermissions(
    'finance:ledger:read',
    'finance:collection:record',
    'finance:structures:manage',
    'family:fees:pay',
  )
  @Get('overview')
  overview(@Req() req: RequestWithActor) {
    return this.financeService.getOverview(req.actor!);
  }

  @RequirePermissions('finance:structures:manage')
  @Post('fee-heads')
  createFeeHead(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.createFeeHead(
      req.actor!,
      validate(CreateFeeHeadSchema, body),
      req.correlationId ?? 'corr-fin-head',
    );
  }

  @RequirePermissions('finance:structures:manage')
  @Post('fee-structures')
  createFeeStructure(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.createFeeStructure(
      req.actor!,
      validate(CreateFeeStructureSchema, body),
      req.correlationId ?? 'corr-fin-str',
    );
  }

  @RequirePermissions('finance:structures:manage')
  @Post('demands')
  generateDemands(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.generateFeeDemands(
      req.actor!,
      validate(GenerateFeeDemandSchema, body),
      req.correlationId ?? 'corr-fin-dem',
    );
  }

  @RequirePermissions('finance:structures:manage')
  @Post('invoices/:id/concessions')
  applyConcession(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.applyConcession(
      req.actor!,
      id,
      validate(ApplyConcessionSchema, body),
      req.correlationId ?? 'corr-fin-con',
    );
  }

  @RequirePermissions('finance:collection:record')
  @Post('collections')
  recordCollection(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.recordCollection(
      req.actor!,
      validate(RecordFeeCollectionSchema, body),
      req.correlationId ?? 'corr-fin-col',
    );
  }

  @RequireAnyPermissions('family:fees:pay', 'finance:collection:record')
  @Post('payment-intents')
  initiatePaymentIntent(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.initiatePaymentIntent(
      req.actor!,
      validate(InitiatePaymentIntentSchema, body),
      req.correlationId ?? 'corr-fin-int',
    );
  }

  @AllowPublic()
  @HttpCode(200)
  @Post('webhooks/sandbox-razorpay')
  signedWebhook(
    @Headers('x-razorpay-signature') signatureHex: string | undefined,
    @Headers('x-webhook-timestamp') timestampHeader: string | undefined,
    @Body()
    body: {
      providerEventId: string;
      providerOrderId: string;
      providerPaymentId: string;
      eventType: string;
      amountPaise: number;
    },
    @Req() req: RequestWithActor,
  ) {
    if (process.env['NODE_ENV'] === 'production' && process.env['ALLOW_SANDBOX_PAYMENTS'] !== 'true') {
      throw new ForbiddenException('Sandbox Razorpay webhook endpoint is disabled in production');
    }
    if (!body?.providerEventId || !body?.providerOrderId || !body?.amountPaise) {
      throw new BadRequestException('Invalid webhook payload');
    }
    return this.financeService.processSignedWebhook(
      {
        rawBody: JSON.stringify(body),
        signatureHex,
        timestampHeader,
        body,
      },
      req.correlationId ?? 'corr-fin-wh',
    );
  }

  @RequirePermissions('finance:collection:record')
  @Post('receipts/:id/cancel')
  cancelReceipt(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.cancelReceipt(
      req.actor!,
      id,
      validate(CancelReceiptSchema, body),
      req.correlationId ?? 'corr-fin-canc',
    );
  }

  @RequirePermissions('finance:collection:record')
  @Post('refunds')
  requestRefund(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.requestRefund(
      req.actor!,
      validate(RequestRefundSchema, body),
      req.correlationId ?? 'corr-fin-rfdq',
    );
  }

  @RequirePermissions('finance:refund:approve')
  @Post('refunds/:id/review')
  reviewRefund(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.approveAndExecuteRefund(
      req.actor!,
      id,
      validate(ReviewRefundSchema, body),
      req.correlationId ?? 'corr-fin-rfdv',
    );
  }

  @RequirePermissions('finance:collection:record')
  @Post('cash-sessions/open')
  openCashSession(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.openCashSession(
      req.actor!,
      validate(OpenCashSessionSchema, body),
      req.correlationId ?? 'corr-fin-csho',
    );
  }

  @RequirePermissions('finance:collection:record')
  @Post('cash-sessions/:id/close')
  closeCashSession(@Param('id') id: string, @Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.closeCashSession(
      req.actor!,
      id,
      validate(CloseCashSessionSchema, body),
      req.correlationId ?? 'corr-fin-cshc',
    );
  }

  @RequirePermissions('finance:ledger:post')
  @Post('bank-reconciliation')
  importBankStatement(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.importAndReconcileBankStatement(
      req.actor!,
      validate(ImportBankStatementSchema, body),
      req.correlationId ?? 'corr-fin-bnk',
    );
  }

  @RequirePermissions('finance:ledger:post')
  @Post('vendors')
  createVendor(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.createVendor(req.actor!, validate(CreateVendorSchema, body));
  }

  @RequirePermissions('finance:ledger:post')
  @Post('expenses')
  createExpense(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.createExpense(
      req.actor!,
      validate(CreateExpenseSchema, body),
      req.correlationId ?? 'corr-fin-exp',
    );
  }

  @RequirePermissions('finance:ledger:post')
  @Post('journals')
  postJournal(@Body() body: unknown, @Req() req: RequestWithActor) {
    return this.financeService.postManualJournal(
      req.actor!,
      validate(CreateJournalEntrySchema, body),
      req.correlationId ?? 'corr-fin-jrn',
    );
  }

  @RequirePermissions('finance:ledger:read')
  @Get('tally-export')
  exportTally(@Query('schoolId') schoolId: string, @Req() req: RequestWithActor) {
    if (!schoolId) throw new BadRequestException('schoolId query parameter is required');
    return this.financeService.exportTallyVoucherXml(req.actor!, schoolId);
  }
}
