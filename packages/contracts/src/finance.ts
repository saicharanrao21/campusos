import { z } from 'zod';

export const CreateFeeHeadSchema = z.object({
  schoolId: z.string().uuid(),
  code: z.string().min(2).max(24),
  name: z.string().min(2).max(120),
  category: z.enum(['tuition', 'transport', 'hostel', 'exam', 'lab', 'misc']).default('tuition'),
  taxRateBps: z.number().int().min(0).max(2800).default(0),
});

export const CreateFeeStructureSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  name: z.string().min(2).max(120),
  items: z
    .array(
      z.object({
        feeHeadId: z.string().uuid(),
        installmentName: z.string().min(2).max(60),
        dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        amountPaise: z.number().int().min(100).max(100_000_000),
      }),
    )
    .min(1),
});

export const GenerateFeeDemandSchema = z.object({
  feeStructureId: z.string().uuid(),
  studentIds: z.array(z.string().uuid()).min(1),
  concessionPaise: z.number().int().min(0).max(50_000_000).default(0),
  concessionReason: z.string().max(240).optional(),
});

export const ApplyConcessionSchema = z.object({
  amountPaise: z.number().int().min(100).max(50_000_000),
  concessionType: z.enum(['sibling_discount', 'merit_scholarship', 'staff_ward', 'hardship']),
  reason: z.string().min(4).max(300),
});

export const RecordFeeCollectionSchema = z.object({
  invoiceId: z.string().uuid(),
  amountPaise: z.number().int().min(100).max(100_000_000),
  paymentMode: z.enum(['cash', 'cheque', 'bank_transfer', 'upi_qr', 'sandbox_gateway']),
  referenceNo: z.string().max(80).optional(),
  cashSessionId: z.string().uuid().optional().nullable(),
  idempotencyKey: z.string().min(4).max(120),
});

export const InitiatePaymentIntentSchema = z.object({
  invoiceId: z.string().uuid(),
  amountPaise: z.number().int().min(100).max(100_000_000),
  provider: z.enum(['sandbox_razorpay']).default('sandbox_razorpay'),
  idempotencyKey: z.string().min(4).max(120),
});

export const CancelReceiptSchema = z.object({
  reason: z.string().min(4).max(300),
});

export const RequestRefundSchema = z.object({
  paymentTransactionId: z.string().uuid(),
  amountPaise: z.number().int().min(100).max(100_000_000),
  reason: z.string().min(4).max(300),
});

export const ReviewRefundSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  note: z.string().min(3).max(300),
});

export const OpenCashSessionSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  openingBalancePaise: z.number().int().min(0).default(0),
});

export const CloseCashSessionSchema = z.object({
  declaredClosingPaise: z.number().int().min(0),
  notes: z.string().max(300).optional(),
});

export const ImportBankStatementSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  lines: z
    .array(
      z.object({
        valueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        utrReference: z.string().min(3).max(120),
        amountPaise: z.number().int().min(100),
        narration: z.string().min(2).max(240),
      }),
    )
    .min(1),
});

export const CreateVendorSchema = z.object({
  schoolId: z.string().uuid(),
  name: z.string().min(2).max(160),
  gstin: z.string().max(24).optional().nullable(),
  email: z.string().email().optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
});

export const CreateExpenseSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  vendorId: z.string().uuid().optional().nullable(),
  category: z.enum(['utilities', 'maintenance', 'supplies', 'transport_fuel', 'it', 'events']),
  description: z.string().min(3).max(300),
  baseAmountPaise: z.number().int().min(100).max(500_000_000),
  gstPaise: z.number().int().min(0).max(150_000_000).default(0),
  incurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  markPaid: z.boolean().default(true),
});

export const CreateJournalEntrySchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  narration: z.string().min(4).max(300),
  lines: z
    .array(
      z.object({
        accountCode: z.string().min(2).max(20),
        debitPaise: z.number().int().min(0),
        creditPaise: z.number().int().min(0),
      }),
    )
    .min(2),
});
