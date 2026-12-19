import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  type ApplyConcessionSchema,
  type CancelReceiptSchema,
  type CloseCashSessionSchema,
  type CreateExpenseSchema,
  type CreateFeeHeadSchema,
  type CreateFeeStructureSchema,
  type CreateJournalEntrySchema,
  type CreateVendorSchema,
  type GenerateFeeDemandSchema,
  type ImportBankStatementSchema,
  type InitiatePaymentIntentSchema,
  type OpenCashSessionSchema,
  type RecordFeeCollectionSchema,
  type RequestRefundSchema,
  type ReviewRefundSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { verifyWebhookSignature } from '../../common/crypto.service.js';
import { DatabaseService } from '../../database/db.module.js';
import type { CampusOsTransaction } from '../../database/rls.js';
import {
  bankStatementLines,
  cashSessions,
  expenses,
  feeConcessions,
  feeHeads,
  feeInstallments,
  feeInvoiceLines,
  feeInvoices,
  feeRefunds,
  feeStructures,
  guardians,
  journalEntries,
  journalLines,
  ledgerAccounts,
  numberingRules,
  paymentIntents,
  paymentTransactions,
  paymentWebhookEvents,
  schools,
  studentGuardians,
  students,
  vendors,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

const DEFAULT_ACCOUNTS: { code: string; name: string; accountType: string }[] = [
  { code: '1000', name: 'Cash in Hand', accountType: 'asset' },
  { code: '1010', name: 'Bank Clearing Account', accountType: 'asset' },
  { code: '1020', name: 'Payment Gateway Escrow Clearing', accountType: 'asset' },
  { code: '1100', name: 'Tuition & Academic Fee Receivable', accountType: 'asset' },
  { code: '2000', name: 'Advance Fees & Refunds Payable', accountType: 'liability' },
  { code: '2100', name: 'Vendor Accounts Payable', accountType: 'liability' },
  { code: '4000', name: 'Tuition & Academic Fee Income', accountType: 'income' },
  { code: '5000', name: 'Fee Concessions & Scholarships', accountType: 'expense' },
  { code: '5100', name: 'School Operating Expenses & GST', accountType: 'expense' },
];

@Injectable()
export class FinanceService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
  ) {}

  private assertScope(actor: AuthenticatedActor, schoolId: string, campusId?: string | null) {
    if (actor.scope.schoolId && actor.scope.schoolId !== schoolId) {
      throw new ForbiddenException('School-scoped user cannot mutate another school');
    }
    if (campusId && actor.scope.campusId && actor.scope.campusId !== campusId) {
      throw new ForbiddenException('Campus-scoped user cannot mutate another campus');
    }
  }

  private getWebhookSecret(): string {
    const envSecret = process.env['RAZORPAY_WEBHOOK_SECRET'];
    if (envSecret && envSecret.length >= 16) return envSecret;
    if (process.env['NODE_ENV'] === 'production' && process.env['ALLOW_SANDBOX_PAYMENTS'] !== 'true') {
      throw new UnauthorizedException('Gateway webhook secret not configured in production');
    }
    if (
      process.env['NODE_ENV'] !== 'development' &&
      process.env['NODE_ENV'] !== 'test' &&
      process.env['ALLOW_SANDBOX_PAYMENTS'] !== 'true'
    ) {
      throw new UnauthorizedException('RAZORPAY_WEBHOOK_SECRET is required outside local dev/test');
    }
    return 'sandbox_razorpay_webhook_secret_local_only';
  }

  private async ensureChartOfAccounts(
    tx: CampusOsTransaction,
    organizationId: string,
    schoolId: string,
  ): Promise<Map<string, typeof ledgerAccounts.$inferSelect>> {
    const existing = await tx
      .select()
      .from(ledgerAccounts)
      .where(eq(ledgerAccounts.schoolId, schoolId));

    const byCode = new Map(existing.map((a) => [a.code, a]));
    for (const def of DEFAULT_ACCOUNTS) {
      if (!byCode.has(def.code)) {
        const [created] = await tx
          .insert(ledgerAccounts)
          .values({
            organizationId,
            schoolId,
            code: def.code,
            name: def.name,
            accountType: def.accountType,
          })
          .onConflictDoNothing()
          .returning();
        if (created) byCode.set(created.code, created);
      }
    }
    if (byCode.size < DEFAULT_ACCOUNTS.length) {
      const reloaded = await tx
        .select()
        .from(ledgerAccounts)
        .where(eq(ledgerAccounts.schoolId, schoolId));
      return new Map(reloaded.map((a) => [a.code, a]));
    }
    return byCode;
  }

  private async postBalancedJournal(
    tx: CampusOsTransaction,
    input: {
      organizationId: string;
      schoolId: string;
      campusId: string;
      entryDate: string;
      sourceType: string;
      sourceId?: string;
      reversalOfEntryId?: string;
      narration: string;
      postedByUserId?: string;
      lines: { accountId: string; debitPaise: number; creditPaise: number }[];
    },
  ) {
    const totalDebit = input.lines.reduce((s, l) => s + l.debitPaise, 0);
    const totalCredit = input.lines.reduce((s, l) => s + l.creditPaise, 0);
    if (totalDebit <= 0 || totalDebit !== totalCredit) {
      throw new BadRequestException(
        `Double-entry journal imbalance: debit ${totalDebit} != credit ${totalCredit}`,
      );
    }

    const voucherNumber = `JV-${new Date().getUTCFullYear()}-${randomBytes(4).toString('hex').toUpperCase()}`;
    const [entry] = await tx
      .insert(journalEntries)
      .values({
        organizationId: input.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        voucherNumber,
        entryDate: input.entryDate,
        sourceType: input.sourceType,
        sourceId: input.sourceId ?? null,
        reversalOfEntryId: input.reversalOfEntryId ?? null,
        narration: input.narration,
        totalDebitPaise: totalDebit,
        totalCreditPaise: totalCredit,
        status: 'posted',
        postedByUserId: input.postedByUserId ?? null,
      })
      .returning();

    for (const l of input.lines) {
      if (l.debitPaise === 0 && l.creditPaise === 0) continue;
      await tx.insert(journalLines).values({
        organizationId: input.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        journalEntryId: entry!.id,
        accountId: l.accountId,
        debitPaise: l.debitPaise,
        creditPaise: l.creditPaise,
      });
    }

    return entry!;
  }

  private async nextReceiptNumber(tx: CampusOsTransaction, organizationId: string, schoolId: string) {
    const locked = await tx.execute<{
      id: string;
      prefix: string;
      pad_digits: number;
      next_sequence: number;
    }>(
      sql`SELECT id, prefix, pad_digits, next_sequence FROM numbering_rules
          WHERE school_id = ${schoolId} AND entity_key = 'receipt_no'
          FOR UPDATE`,
    );

    if (locked[0]) {
      const rule = locked[0];
      const no = `${rule.prefix}${String(rule.next_sequence).padStart(rule.pad_digits, '0')}`;
      await tx
        .update(numberingRules)
        .set({ nextSequence: rule.next_sequence + 1, updatedAt: new Date() })
        .where(eq(numberingRules.id, rule.id));
      return no;
    }

    const prefix = `RCPT-${new Date().getUTCFullYear()}-`;
    await tx.insert(numberingRules).values({
      organizationId,
      schoolId,
      entityKey: 'receipt_no',
      prefix,
      padDigits: 4,
      nextSequence: 2,
    });
    return `${prefix}0001`;
  }

  async getOverview(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        if (actor.roleId === 'ROLE-017') {
          const myChildIds = (
            await tx
              .select({ studentId: studentGuardians.studentId })
              .from(studentGuardians)
              .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
              .where(eq(guardians.userId, actor.userId))
          ).map((r) => r.studentId);

          const myInvoices =
            myChildIds.length > 0
              ? await tx
                  .select()
                  .from(feeInvoices)
                  .where(inArray(feeInvoices.studentId, myChildIds))
                  .orderBy(desc(feeInvoices.createdAt))
              : [];
          const myTx =
            myChildIds.length > 0
              ? await tx
                  .select()
                  .from(paymentTransactions)
                  .where(inArray(paymentTransactions.studentId, myChildIds))
                  .orderBy(desc(paymentTransactions.capturedAt))
              : [];

          return {
            schools: [],
            feeHeads: [],
            feeStructures: [],
            invoices: myInvoices,
            transactions: myTx,
            refunds: [],
            accounts: [],
            journals: [],
            cashSessions: [],
            bankLines: [],
            vendors: [],
            expenses: [],
            students: [],
            complianceGates: this.evaluateComplianceGates(),
          };
        }

        const [
          schoolList,
          headList,
          structureList,
          invoiceList,
          txList,
          refundList,
          accountList,
          journalList,
          cashList,
          bankList,
          vendorList,
          expenseList,
          studentList,
        ] = await Promise.all([
          tx.select().from(schools).orderBy(asc(schools.code)),
          tx.select().from(feeHeads).orderBy(asc(feeHeads.code)),
          tx.select().from(feeStructures).orderBy(desc(feeStructures.createdAt)),
          tx.select().from(feeInvoices).orderBy(desc(feeInvoices.createdAt)).limit(100),
          tx.select().from(paymentTransactions).orderBy(desc(paymentTransactions.capturedAt)).limit(100),
          tx.select().from(feeRefunds).orderBy(desc(feeRefunds.createdAt)).limit(50),
          tx.select().from(ledgerAccounts).orderBy(asc(ledgerAccounts.code)),
          tx.select().from(journalEntries).orderBy(desc(journalEntries.postedAt)).limit(50),
          tx.select().from(cashSessions).orderBy(desc(cashSessions.openedAt)).limit(20),
          tx.select().from(bankStatementLines).orderBy(desc(bankStatementLines.createdAt)).limit(50),
          tx.select().from(vendors).orderBy(asc(vendors.name)),
          tx.select().from(expenses).orderBy(desc(expenses.createdAt)).limit(50),
          tx.select().from(students).where(eq(students.status, 'active')).orderBy(asc(students.firstName)),
        ]);

        // Compute Aging summary
        const today = new Date();
        const aging = { current: 0, d1_30: 0, d31_60: 0, d61_plus: 0 };
        for (const inv of invoiceList) {
          if (inv.balanceDuePaise <= 0) continue;
          const due = new Date(`${inv.dueDate}T00:00:00Z`);
          const daysPast = Math.floor((today.getTime() - due.getTime()) / 86_400_000);
          if (daysPast <= 0) aging.current += inv.balanceDuePaise;
          else if (daysPast <= 30) aging.d1_30 += inv.balanceDuePaise;
          else if (daysPast <= 60) aging.d31_60 += inv.balanceDuePaise;
          else aging.d61_plus += inv.balanceDuePaise;
        }

        return {
          schools: schoolList,
          feeHeads: headList,
          feeStructures: structureList,
          invoices: invoiceList,
          transactions: txList,
          refunds: refundList,
          accounts: accountList,
          journals: journalList,
          cashSessions: cashList,
          bankLines: bankList,
          vendors: vendorList,
          expenses: expenseList,
          students: studentList,
          aging,
          complianceGates: this.evaluateComplianceGates(),
        };
      },
    );
  }

  evaluateComplianceGates() {
    return {
      splitSettlement: {
        featureId: 'CAT-068',
        enabled: false,
        reason: 'ADR-007 gated: requires verified school KYC, legal sign-off, and live Razorpay Route merchant credentials',
      },
      autopayMandates: {
        featureId: 'CAT-079',
        enabled: false,
        reason: 'Gated: requires RBI e-mandate registration, live NPCI/gateway credentials, and explicit guardian opt-in',
      },
      tallyLiveBridge: {
        featureId: 'CAT-078',
        mode: 'XML_VOUCHER_EXPORT',
        reason: 'Voucher XML generation verified; live localhost/LAN bridge connects via Windows edge agent in Phase 16',
      },
    };
  }

  async createFeeHead(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateFeeHeadSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        await this.ensureChartOfAccounts(tx, actor.scope.organizationId, input.schoolId);

        const [created] = await tx
          .insert(feeHeads)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            code: input.code.toUpperCase(),
            name: input.name,
            category: input.category,
            taxRateBps: input.taxRateBps,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.fee_head.created',
          entityType: 'fee_head',
          entityId: created!.id,
          correlationId,
          diff: { code: created!.code },
        });
        return created!;
      },
    );
  }

  async createFeeStructure(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateFeeStructureSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);
    const totalAnnualPaise = input.items.reduce((sum, item) => sum + item.amountPaise, 0);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [structure] = await tx
          .insert(feeStructures)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            academicYearId: input.academicYearId,
            gradeId: input.gradeId,
            name: input.name,
            totalAnnualPaise,
          })
          .returning();

        for (const item of input.items) {
          await tx.insert(feeInstallments).values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            feeStructureId: structure!.id,
            feeHeadId: item.feeHeadId,
            installmentName: item.installmentName,
            dueDate: item.dueDate,
            amountPaise: item.amountPaise,
          });
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.fee_structure.created',
          entityType: 'fee_structure',
          entityId: structure!.id,
          correlationId,
          diff: { totalAnnualPaise, installmentsCount: input.items.length },
        });
        return structure!;
      },
    );
  }

  async generateFeeDemands(
    actor: AuthenticatedActor,
    input: z.infer<typeof GenerateFeeDemandSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [structure] = await tx
          .select()
          .from(feeStructures)
          .where(eq(feeStructures.id, input.feeStructureId))
          .limit(1);
        if (!structure) throw new NotFoundException('Fee structure not found');
        this.assertScope(actor, structure.schoolId, structure.campusId);

        const installments = await tx
          .select()
          .from(feeInstallments)
          .where(eq(feeInstallments.feeStructureId, structure.id));
        const grossAmountPaise = structure.totalAnnualPaise;
        if (input.concessionPaise > grossAmountPaise) {
          throw new BadRequestException('Concession cannot exceed gross fee demand');
        }
        const netAmountPaise = grossAmountPaise - input.concessionPaise;
        const earliestDue = installments[0]?.dueDate ?? new Date().toISOString().slice(0, 10);

        const accounts = await this.ensureChartOfAccounts(tx, structure.organizationId, structure.schoolId);
        const arAcc = accounts.get('1100')!;
        const incAcc = accounts.get('4000')!;
        const concAcc = accounts.get('5000')!;

        const createdInvoices = [];
        for (const studentId of input.studentIds) {
          const [stu] = await tx.select().from(students).where(eq(students.id, studentId)).limit(1);
          if (!stu) throw new NotFoundException(`Student ${studentId} not found`);

          const invoiceNumber = `INV-${new Date().getUTCFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
          const [inv] = await tx
            .insert(feeInvoices)
            .values({
              organizationId: structure.organizationId,
              schoolId: structure.schoolId,
              campusId: structure.campusId,
              studentId: stu.id,
              feeStructureId: structure.id,
              invoiceNumber,
              dueDate: earliestDue,
              grossAmountPaise,
              concessionPaise: input.concessionPaise,
              netAmountPaise,
              paidAmountPaise: 0,
              balanceDuePaise: netAmountPaise,
              status: netAmountPaise === 0 ? 'paid' : 'issued',
            })
            .returning();

          await this.auditOutbox.enqueueOutboxEvent(tx, {
            eventType: 'fee.invoice.created.v1',
            scope: {
              organizationId: structure.organizationId,
              schoolId: structure.schoolId,
              campusId: structure.campusId,
            },
            actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
            correlationId,
            payload: {
              invoiceId: inv!.id,
              invoiceNumber,
              studentId: stu.id,
              netAmountPaise,
              dueDate: earliestDue,
            },
          });

          for (const inst of installments) {
            await tx.insert(feeInvoiceLines).values({
              organizationId: structure.organizationId,
              schoolId: structure.schoolId,
              campusId: structure.campusId,
              invoiceId: inv!.id,
              feeHeadId: inst.feeHeadId,
              description: inst.installmentName,
              amountPaise: inst.amountPaise,
            });
          }

          if (input.concessionPaise > 0) {
            await tx.insert(feeConcessions).values({
              organizationId: structure.organizationId,
              schoolId: structure.schoolId,
              campusId: structure.campusId,
              invoiceId: inv!.id,
              studentId: stu.id,
              concessionType: 'merit_scholarship',
              amountPaise: input.concessionPaise,
              reason: input.concessionReason ?? 'Demand-level concession',
              approvedByUserId: actor.userId,
            });
          }

          await this.postBalancedJournal(tx, {
            organizationId: structure.organizationId,
            schoolId: structure.schoolId,
            campusId: structure.campusId,
            entryDate: new Date().toISOString().slice(0, 10),
            sourceType: 'fee_demand',
            sourceId: inv!.id,
            narration: `Fee demand ${invoiceNumber} for ${stu.admissionNumber}`,
            postedByUserId: actor.userId,
            lines: [
              { accountId: arAcc.id, debitPaise: netAmountPaise, creditPaise: 0 },
              ...(input.concessionPaise > 0
                ? [{ accountId: concAcc.id, debitPaise: input.concessionPaise, creditPaise: 0 }]
                : []),
              { accountId: incAcc.id, debitPaise: 0, creditPaise: grossAmountPaise },
            ],
          });

          createdInvoices.push(inv!);
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: structure.organizationId, schoolId: structure.schoolId, campusId: structure.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.demands.generated',
          entityType: 'fee_structure',
          entityId: structure.id,
          correlationId,
          diff: { invoiceCount: createdInvoices.length },
        });
        return { invoices: createdInvoices };
      },
    );
  }

  async applyConcession(
    actor: AuthenticatedActor,
    invoiceId: string,
    input: z.infer<typeof ApplyConcessionSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [inv] = await tx
          .select()
          .from(feeInvoices)
          .where(eq(feeInvoices.id, invoiceId))
          .limit(1);
        if (!inv) throw new NotFoundException('Fee invoice not found');
        this.assertScope(actor, inv.schoolId, inv.campusId);

        if (input.amountPaise > inv.balanceDuePaise) {
          throw new ConflictException('Concession cannot exceed remaining unpaid invoice balance');
        }

        const [concession] = await tx
          .insert(feeConcessions)
          .values({
            organizationId: inv.organizationId,
            schoolId: inv.schoolId,
            campusId: inv.campusId,
            invoiceId: inv.id,
            studentId: inv.studentId,
            concessionType: input.concessionType,
            amountPaise: input.amountPaise,
            reason: input.reason,
            approvedByUserId: actor.userId,
          })
          .returning();

        const newBalance = inv.balanceDuePaise - input.amountPaise;
        await tx
          .update(feeInvoices)
          .set({
            concessionPaise: inv.concessionPaise + input.amountPaise,
            netAmountPaise: inv.netAmountPaise - input.amountPaise,
            balanceDuePaise: newBalance,
            status: newBalance === 0 ? 'paid' : inv.status,
            updatedAt: new Date(),
          })
          .where(eq(feeInvoices.id, inv.id));

        const accounts = await this.ensureChartOfAccounts(tx, inv.organizationId, inv.schoolId);
        await this.postBalancedJournal(tx, {
          organizationId: inv.organizationId,
          schoolId: inv.schoolId,
          campusId: inv.campusId,
          entryDate: new Date().toISOString().slice(0, 10),
          sourceType: 'fee_concession',
          sourceId: concession!.id,
          narration: `Concession on ${inv.invoiceNumber}: ${input.reason}`,
          postedByUserId: actor.userId,
          lines: [
            { accountId: accounts.get('5000')!.id, debitPaise: input.amountPaise, creditPaise: 0 },
            { accountId: accounts.get('1100')!.id, debitPaise: 0, creditPaise: input.amountPaise },
          ],
        });

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: inv.organizationId, schoolId: inv.schoolId, campusId: inv.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.concession.applied',
          entityType: 'fee_concession',
          entityId: concession!.id,
          reason: input.reason,
          correlationId,
          diff: { amountPaise: input.amountPaise, type: input.concessionType },
        });
        return concession!;
      },
    );
  }

  private async capturePaymentInTx(
    tx: CampusOsTransaction,
    input: {
      invoiceId: string;
      amountPaise: number;
      paymentMode: string;
      idempotencyKey: string;
      referenceNo?: string | null;
      providerPaymentId?: string | null;
      paymentIntentId?: string | null;
      cashSessionId?: string | null;
      collectedByUserId?: string;
    },
    correlationId: string,
  ) {
    // 1. Check idempotency key FIRST before locking invoice row? Lock invoice first to serialize concurrent same-invoice calls cleanly!
    const lockedInvRows = await tx.execute<typeof feeInvoices.$inferSelect>(
      sql`SELECT * FROM fee_invoices WHERE id = ${input.invoiceId} FOR UPDATE`,
    );
    const invRaw = lockedInvRows[0];
    if (!invRaw) throw new NotFoundException('Fee invoice not found');

    const [inv] = await tx.select().from(feeInvoices).where(eq(feeInvoices.id, input.invoiceId)).limit(1);
    if (!inv) throw new NotFoundException('Fee invoice not found');

    // Idempotent duplicate check (handles identical idempotencyKey retry cleanly without double receipt!)
    const [existingIdem] = await tx
      .select()
      .from(paymentTransactions)
      .where(
        and(
          eq(paymentTransactions.schoolId, inv.schoolId),
          eq(paymentTransactions.idempotencyKey, input.idempotencyKey),
        ),
      )
      .limit(1);

    if (existingIdem) {
      return { transaction: existingIdem, idempotentReplay: true };
    }

    if (input.amountPaise > inv.balanceDuePaise) {
      throw new ConflictException(
        `Collection ${input.amountPaise} exceeds remaining invoice balance ${inv.balanceDuePaise}`,
      );
    }

    const receiptNumber = await this.nextReceiptNumber(tx, inv.organizationId, inv.schoolId);
    const accounts = await this.ensureChartOfAccounts(tx, inv.organizationId, inv.schoolId);
    const debitAccCode =
      input.paymentMode === 'cash'
        ? '1000'
        : input.paymentMode === 'sandbox_gateway'
          ? '1020'
          : '1010';

    const journal = await this.postBalancedJournal(tx, {
      organizationId: inv.organizationId,
      schoolId: inv.schoolId,
      campusId: inv.campusId,
      entryDate: new Date().toISOString().slice(0, 10),
      sourceType: 'fee_collection',
      sourceId: inv.id,
      narration: `Fee collection receipt ${receiptNumber} (${input.paymentMode})`,
      postedByUserId: input.collectedByUserId,
      lines: [
        { accountId: accounts.get(debitAccCode)!.id, debitPaise: input.amountPaise, creditPaise: 0 },
        { accountId: accounts.get('1100')!.id, debitPaise: 0, creditPaise: input.amountPaise },
      ],
    });

    const [createdTx] = await tx
      .insert(paymentTransactions)
      .values({
        organizationId: inv.organizationId,
        schoolId: inv.schoolId,
        campusId: inv.campusId,
        invoiceId: inv.id,
        studentId: inv.studentId,
        paymentIntentId: input.paymentIntentId ?? null,
        cashSessionId: input.cashSessionId ?? null,
        paymentMode: input.paymentMode,
        receiptNumber,
        providerPaymentId: input.providerPaymentId ?? null,
        referenceNo: input.referenceNo ?? null,
        idempotencyKey: input.idempotencyKey,
        amountPaise: input.amountPaise,
        refundedPaise: 0,
        status: 'captured',
        journalEntryId: journal.id,
        collectedByUserId: input.collectedByUserId ?? null,
      })
      .returning();

    const newPaid = inv.paidAmountPaise + input.amountPaise;
    const newBalance = inv.balanceDuePaise - input.amountPaise;
    await tx
      .update(feeInvoices)
      .set({
        paidAmountPaise: newPaid,
        balanceDuePaise: newBalance,
        status: newBalance === 0 ? 'paid' : 'partially_paid',
        updatedAt: new Date(),
      })
      .where(eq(feeInvoices.id, inv.id));

    if (input.cashSessionId && input.paymentMode === 'cash') {
      await tx.execute(
        sql`UPDATE cash_sessions SET collected_cash_paise = collected_cash_paise + ${input.amountPaise}
            WHERE id = ${input.cashSessionId}`,
      );
    }

    await this.auditOutbox.recordAudit(tx, {
      scope: { organizationId: inv.organizationId, schoolId: inv.schoolId, campusId: inv.campusId },
      actorType: input.collectedByUserId ? 'user' : 'webhook',
      actorId: input.collectedByUserId ?? 'payment-webhook',
      action: 'finance.payment.captured',
      entityType: 'payment_transaction',
      entityId: createdTx!.id,
      correlationId,
      diff: { receiptNumber, amountPaise: input.amountPaise, mode: input.paymentMode },
    });

    await this.auditOutbox.enqueueOutboxEvent(tx, {
      eventType: 'finance.payment.captured.v1',
      scope: { organizationId: inv.organizationId, schoolId: inv.schoolId, campusId: inv.campusId },
      actor: { actor_type: input.collectedByUserId ? 'user' : 'webhook', actor_id: input.collectedByUserId ?? 'gateway' },
      correlationId,
      payload: {
        paymentTransactionId: createdTx!.id,
        invoiceId: inv.id,
        studentId: inv.studentId,
        receiptNumber,
        amountPaise: input.amountPaise,
      },
    });

    return { transaction: createdTx!, idempotentReplay: false };
  }

  async recordCollection(
    actor: AuthenticatedActor,
    input: z.infer<typeof RecordFeeCollectionSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) =>
        this.capturePaymentInTx(
          tx,
          {
            invoiceId: input.invoiceId,
            amountPaise: input.amountPaise,
            paymentMode: input.paymentMode,
            idempotencyKey: input.idempotencyKey,
            referenceNo: input.referenceNo,
            cashSessionId: input.cashSessionId,
            collectedByUserId: actor.userId,
          },
          correlationId,
        ),
    );
  }

  async initiatePaymentIntent(
    actor: AuthenticatedActor,
    input: z.infer<typeof InitiatePaymentIntentSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [inv] = await tx
          .select()
          .from(feeInvoices)
          .where(eq(feeInvoices.id, input.invoiceId))
          .limit(1);
        if (!inv) throw new NotFoundException('Fee invoice not found');

        if (actor.roleId === 'ROLE-017') {
          const link = await tx
            .select()
            .from(studentGuardians)
            .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
            .where(and(eq(studentGuardians.studentId, inv.studentId), eq(guardians.userId, actor.userId)))
            .limit(1);
          if (link.length === 0) {
            throw new ForbiddenException('Guardian cannot pay another family fee invoice');
          }
        }

        const [existing] = await tx
          .select()
          .from(paymentIntents)
          .where(
            and(
              eq(paymentIntents.schoolId, inv.schoolId),
              eq(paymentIntents.idempotencyKey, input.idempotencyKey),
            ),
          )
          .limit(1);
        if (existing) return existing;

        const providerOrderId = `order_fee_${randomBytes(5).toString('hex')}`;
        const [created] = await tx
          .insert(paymentIntents)
          .values({
            organizationId: inv.organizationId,
            schoolId: inv.schoolId,
            campusId: inv.campusId,
            invoiceId: inv.id,
            studentId: inv.studentId,
            provider: input.provider,
            providerOrderId,
            idempotencyKey: input.idempotencyKey,
            amountPaise: input.amountPaise,
            status: 'created',
            createdByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: inv.organizationId, schoolId: inv.schoolId, campusId: inv.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.payment_intent.created',
          entityType: 'payment_intent',
          entityId: created!.id,
          correlationId,
          diff: { providerOrderId, amountPaise: input.amountPaise },
        });
        return created!;
      },
    );
  }

  async processSignedWebhook(
    input: {
      rawBody: string;
      signatureHex?: string;
      timestampHeader?: string;
      body: {
        providerEventId: string;
        providerOrderId: string;
        providerPaymentId: string;
        eventType: string;
        amountPaise: number;
      };
    },
    correlationId: string,
  ) {
    if (!input.signatureHex) {
      throw new UnauthorizedException('Missing webhook HMAC signature header');
    }

    const secret = this.getWebhookSecret();
    const tsSeconds = input.timestampHeader ? Number.parseInt(input.timestampHeader, 10) : undefined;
    const valid = verifyWebhookSignature({
      payload: input.rawBody,
      signatureHex: input.signatureHex,
      secret,
      ...(Number.isFinite(tsSeconds) ? { timestampSeconds: tsSeconds } : {}),
    });
    if (!valid) {
      throw new UnauthorizedException('Invalid or stale webhook HMAC signature');
    }

    const scope = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const rows = await tx.execute<{
        organization_id: string;
        school_id: string;
        campus_id: string;
        intent_id: string;
        invoice_id: string;
      }>(
        sql`SELECT * FROM resolve_payment_intent_scope(${input.body.providerOrderId})`,
      );
      return rows[0] ?? null;
    });

    if (!scope) {
      throw new NotFoundException('Payment intent order ID not recognized');
    }

    return this.dbService.withTenant(
      {
        organizationId: scope.organization_id,
        schoolId: scope.school_id,
        campusId: scope.campus_id,
      },
      async (tx) => {
        const [dupEvt] = await tx
          .select()
          .from(paymentWebhookEvents)
          .where(
            and(
              eq(paymentWebhookEvents.organizationId, scope.organization_id),
              eq(paymentWebhookEvents.provider, 'sandbox_razorpay'),
              eq(paymentWebhookEvents.providerEventId, input.body.providerEventId),
            ),
          )
          .limit(1);

        if (dupEvt) {
          return {
            duplicateWebhook: true,
            paymentTransactionId: dupEvt.paymentTransactionId,
          };
        }

        const captureRes = await this.capturePaymentInTx(
          tx,
          {
            invoiceId: scope.invoice_id,
            amountPaise: input.body.amountPaise,
            paymentMode: 'sandbox_gateway',
            idempotencyKey: `wh-${input.body.providerEventId}`,
            providerPaymentId: input.body.providerPaymentId,
            paymentIntentId: scope.intent_id,
          },
          correlationId,
        );

        await tx
          .update(paymentIntents)
          .set({ status: 'captured' })
          .where(eq(paymentIntents.id, scope.intent_id));

        await tx.insert(paymentWebhookEvents).values({
          organizationId: scope.organization_id,
          schoolId: scope.school_id,
          campusId: scope.campus_id,
          provider: 'sandbox_razorpay',
          providerEventId: input.body.providerEventId,
          eventType: input.body.eventType,
          signatureVerified: true,
          payloadHash: createHash('sha256').update(input.rawBody).digest('hex'),
          paymentTransactionId: captureRes.transaction.id,
        });

        return {
          duplicateWebhook: false,
          transaction: captureRes.transaction,
        };
      },
    );
  }

  async cancelReceipt(
    actor: AuthenticatedActor,
    txId: string,
    input: z.infer<typeof CancelReceiptSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [pt] = await tx
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.id, txId))
          .limit(1);
        if (!pt) throw new NotFoundException('Payment receipt not found');
        this.assertScope(actor, pt.schoolId, pt.campusId);

        if (pt.status !== 'captured') {
          throw new ConflictException(`Receipt in status ${pt.status} cannot be cancelled`);
        }

        const accounts = await this.ensureChartOfAccounts(tx, pt.organizationId, pt.schoolId);
        const origAccCode =
          pt.paymentMode === 'cash'
            ? '1000'
            : pt.paymentMode === 'sandbox_gateway'
              ? '1020'
              : '1010';

        // Reversal journal entry instead of mutating posted journal
        const reversal = await this.postBalancedJournal(tx, {
          organizationId: pt.organizationId,
          schoolId: pt.schoolId,
          campusId: pt.campusId,
          entryDate: new Date().toISOString().slice(0, 10),
          sourceType: 'cancellation',
          sourceId: pt.id,
          reversalOfEntryId: pt.journalEntryId ?? undefined,
          narration: `Cancel receipt ${pt.receiptNumber}: ${input.reason}`,
          postedByUserId: actor.userId,
          lines: [
            { accountId: accounts.get('1100')!.id, debitPaise: pt.amountPaise, creditPaise: 0 },
            { accountId: accounts.get(origAccCode)!.id, debitPaise: 0, creditPaise: pt.amountPaise },
          ],
        });

        const [cancelled] = await tx
          .update(paymentTransactions)
          .set({ status: 'cancelled', cancellationReason: input.reason })
          .where(eq(paymentTransactions.id, pt.id))
          .returning();

        const [inv] = await tx.select().from(feeInvoices).where(eq(feeInvoices.id, pt.invoiceId)).limit(1);
        if (inv) {
          const newPaid = Math.max(0, inv.paidAmountPaise - pt.amountPaise);
          const newBal = inv.balanceDuePaise + pt.amountPaise;
          await tx
            .update(feeInvoices)
            .set({
              paidAmountPaise: newPaid,
              balanceDuePaise: newBal,
              status: newPaid === 0 ? 'issued' : 'partially_paid',
              updatedAt: new Date(),
            })
            .where(eq(feeInvoices.id, inv.id));
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: pt.organizationId, schoolId: pt.schoolId, campusId: pt.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.receipt.cancelled',
          entityType: 'payment_transaction',
          entityId: pt.id,
          reason: input.reason,
          correlationId,
          diff: { reversalJournalId: reversal.id },
        });
        return { transaction: cancelled!, reversalJournal: reversal };
      },
    );
  }

  async requestRefund(
    actor: AuthenticatedActor,
    input: z.infer<typeof RequestRefundSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        await tx.execute(
          sql`SELECT id FROM payment_transactions WHERE id = ${input.paymentTransactionId} FOR UPDATE`,
        );
        const [pt] = await tx
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.id, input.paymentTransactionId))
          .limit(1);
        if (!pt) throw new NotFoundException('Captured payment transaction not found');
        this.assertScope(actor, pt.schoolId, pt.campusId);

        if (pt.status === 'cancelled') {
          throw new ConflictException('Cannot refund a cancelled payment receipt');
        }

        const existingRefunds = await tx
          .select()
          .from(feeRefunds)
          .where(eq(feeRefunds.paymentTransactionId, pt.id));
        const committedOrPending = existingRefunds
          .filter((r) => r.status !== 'rejected')
          .reduce((sum, r) => sum + r.amountPaise, 0);

        if (committedOrPending + input.amountPaise > pt.amountPaise) {
          throw new ConflictException(
            `Requested refund ${input.amountPaise} plus prior refunds ${committedOrPending} exceeds captured amount ${pt.amountPaise}`,
          );
        }

        const [created] = await tx
          .insert(feeRefunds)
          .values({
            organizationId: pt.organizationId,
            schoolId: pt.schoolId,
            campusId: pt.campusId,
            paymentTransactionId: pt.id,
            invoiceId: pt.invoiceId,
            studentId: pt.studentId,
            amountPaise: input.amountPaise,
            reason: input.reason,
            status: 'requested',
            requestedByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: pt.organizationId, schoolId: pt.schoolId, campusId: pt.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.refund.requested',
          entityType: 'fee_refund',
          entityId: created!.id,
          reason: input.reason,
          correlationId,
          diff: { amountPaise: input.amountPaise },
        });
        return created!;
      },
    );
  }

  async approveAndExecuteRefund(
    actor: AuthenticatedActor,
    refundId: string,
    input: z.infer<typeof ReviewRefundSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [refund] = await tx
          .select()
          .from(feeRefunds)
          .where(eq(feeRefunds.id, refundId))
          .limit(1);
        if (!refund) throw new NotFoundException('Refund request not found');
        this.assertScope(actor, refund.schoolId, refund.campusId);

        if (refund.status !== 'requested') {
          throw new ConflictException(`Refund is already ${refund.status}`);
        }

        if (input.decision === 'rejected') {
          const [rejected] = await tx
            .update(feeRefunds)
            .set({
              status: 'rejected',
              reviewedByUserId: actor.userId,
              reviewNote: input.note,
            })
            .where(eq(feeRefunds.id, refund.id))
            .returning();
          return { refund: rejected!, reversalJournal: null };
        }

        await tx.execute(
          sql`SELECT id FROM payment_transactions WHERE id = ${refund.paymentTransactionId} FOR UPDATE`,
        );
        const [pt] = await tx
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.id, refund.paymentTransactionId))
          .limit(1);
        if (!pt || pt.refundedPaise + refund.amountPaise > pt.amountPaise) {
          throw new ConflictException('Refund exceeds remaining refundable captured balance');
        }

        const accounts = await this.ensureChartOfAccounts(tx, refund.organizationId, refund.schoolId);
        const reversal = await this.postBalancedJournal(tx, {
          organizationId: refund.organizationId,
          schoolId: refund.schoolId,
          campusId: refund.campusId,
          entryDate: new Date().toISOString().slice(0, 10),
          sourceType: 'refund',
          sourceId: refund.id,
          reversalOfEntryId: pt.journalEntryId ?? undefined,
          narration: `Refund on receipt ${pt.receiptNumber}: ${refund.reason}`,
          postedByUserId: actor.userId,
          lines: [
            { accountId: accounts.get('4000')!.id, debitPaise: refund.amountPaise, creditPaise: 0 },
            { accountId: accounts.get('1010')!.id, debitPaise: 0, creditPaise: refund.amountPaise },
          ],
        });

        const newRefunded = pt.refundedPaise + refund.amountPaise;
        await tx
          .update(paymentTransactions)
          .set({
            refundedPaise: newRefunded,
            status: newRefunded === pt.amountPaise ? 'refunded' : 'partially_refunded',
          })
          .where(eq(paymentTransactions.id, pt.id));

        const [executed] = await tx
          .update(feeRefunds)
          .set({
            status: 'executed',
            reversalJournalEntryId: reversal.id,
            reviewedByUserId: actor.userId,
            reviewNote: input.note,
            executedAt: new Date(),
          })
          .where(eq(feeRefunds.id, refund.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: refund.organizationId, schoolId: refund.schoolId, campusId: refund.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.refund.executed',
          entityType: 'fee_refund',
          entityId: refund.id,
          reason: input.note,
          correlationId,
          diff: { amountPaise: refund.amountPaise, reversalJournalId: reversal.id },
        });

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'finance.refund.executed.v1',
          scope: { organizationId: refund.organizationId, schoolId: refund.schoolId, campusId: refund.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: { refundId: refund.id, amountPaise: refund.amountPaise, reversalJournalId: reversal.id },
        });

        return { refund: executed!, reversalJournal: reversal };
      },
    );
  }

  async openCashSession(
    actor: AuthenticatedActor,
    input: z.infer<typeof OpenCashSessionSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [session] = await tx
          .insert(cashSessions)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            openedByUserId: actor.userId,
            openingBalancePaise: input.openingBalancePaise,
            status: 'open',
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.cash_session.opened',
          entityType: 'cash_session',
          entityId: session!.id,
          correlationId,
          diff: { openingBalancePaise: input.openingBalancePaise },
        });
        return session!;
      },
    );
  }

  async closeCashSession(
    actor: AuthenticatedActor,
    sessionId: string,
    input: z.infer<typeof CloseCashSessionSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [sess] = await tx
          .select()
          .from(cashSessions)
          .where(eq(cashSessions.id, sessionId))
          .limit(1);
        if (!sess) throw new NotFoundException('Cash session not found');
        this.assertScope(actor, sess.schoolId, sess.campusId);

        const expectedClosing = sess.openingBalancePaise + sess.collectedCashPaise;
        const variancePaise = input.declaredClosingPaise - expectedClosing;

        const [closed] = await tx
          .update(cashSessions)
          .set({
            declaredClosingPaise: input.declaredClosingPaise,
            variancePaise,
            status: 'closed',
            notes: input.notes ?? null,
            closedAt: new Date(),
          })
          .where(eq(cashSessions.id, sess.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: sess.organizationId, schoolId: sess.schoolId, campusId: sess.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.cash_session.closed',
          entityType: 'cash_session',
          entityId: sess.id,
          correlationId,
          diff: { expectedClosing, declaredClosingPaise: input.declaredClosingPaise, variancePaise },
        });
        return closed!;
      },
    );
  }

  async importAndReconcileBankStatement(
    actor: AuthenticatedActor,
    input: z.infer<typeof ImportBankStatementSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const txs = await tx
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.campusId, input.campusId));

        let matchedCount = 0;
        const inserted = [];
        for (const line of input.lines) {
          const match = txs.find(
            (t) =>
              t.amountPaise === line.amountPaise &&
              ((t.referenceNo && t.referenceNo === line.utrReference) ||
                t.providerPaymentId === line.utrReference ||
                t.receiptNumber === line.utrReference),
          );
          if (match) matchedCount += 1;
          const [saved] = await tx
            .insert(bankStatementLines)
            .values({
              organizationId: actor.scope.organizationId,
              schoolId: input.schoolId,
              campusId: input.campusId,
              valueDate: line.valueDate,
              utrReference: line.utrReference,
              amountPaise: line.amountPaise,
              narration: line.narration,
              matchedTransactionId: match?.id ?? null,
              status: match ? 'matched' : 'unmatched',
            })
            .returning();
          inserted.push(saved!);
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.bank_statement.reconciled',
          entityType: 'bank_statement',
          entityId: inserted[0]?.id ?? input.campusId,
          correlationId,
          diff: { totalLines: inserted.length, matchedCount },
        });
        return { lines: inserted, matchedCount };
      },
    );
  }

  async createVendor(actor: AuthenticatedActor, input: z.infer<typeof CreateVendorSchema>) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [created] = await tx
          .insert(vendors)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            name: input.name,
            gstin: input.gstin ?? null,
            email: input.email ?? null,
            phone: input.phone ?? null,
          })
          .returning();
        return created!;
      },
    );
  }

  async createExpense(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateExpenseSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);
    const totalPaise = input.baseAmountPaise + input.gstPaise;

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const accounts = await this.ensureChartOfAccounts(tx, actor.scope.organizationId, input.schoolId);
        const creditAcc = input.markPaid ? accounts.get('1010')! : accounts.get('2100')!;
        const journal = await this.postBalancedJournal(tx, {
          organizationId: actor.scope.organizationId,
          schoolId: input.schoolId,
          campusId: input.campusId,
          entryDate: input.incurredOn,
          sourceType: 'expense',
          narration: `${input.category} expense: ${input.description}`,
          postedByUserId: actor.userId,
          lines: [
            { accountId: accounts.get('5100')!.id, debitPaise: totalPaise, creditPaise: 0 },
            { accountId: creditAcc.id, debitPaise: 0, creditPaise: totalPaise },
          ],
        });

        const [created] = await tx
          .insert(expenses)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            vendorId: input.vendorId ?? null,
            category: input.category,
            description: input.description,
            baseAmountPaise: input.baseAmountPaise,
            gstPaise: input.gstPaise,
            totalPaise,
            incurredOn: input.incurredOn,
            status: input.markPaid ? 'paid' : 'approved',
            journalEntryId: journal.id,
            recordedByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.expense.recorded',
          entityType: 'expense',
          entityId: created!.id,
          correlationId,
          diff: { totalPaise, journalEntryId: journal.id },
        });
        return created!;
      },
    );
  }

  async postManualJournal(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateJournalEntrySchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const accounts = await this.ensureChartOfAccounts(tx, actor.scope.organizationId, input.schoolId);
        const mappedLines = input.lines.map((l) => {
          const acc = accounts.get(l.accountCode);
          if (!acc) throw new BadRequestException(`Unknown ledger account code ${l.accountCode}`);
          return { accountId: acc.id, debitPaise: l.debitPaise, creditPaise: l.creditPaise };
        });

        const entry = await this.postBalancedJournal(tx, {
          organizationId: actor.scope.organizationId,
          schoolId: input.schoolId,
          campusId: input.campusId,
          entryDate: input.entryDate,
          sourceType: 'manual',
          narration: input.narration,
          postedByUserId: actor.userId,
          lines: mappedLines,
        });

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'finance.journal.posted',
          entityType: 'journal_entry',
          entityId: entry.id,
          correlationId,
          diff: { voucherNumber: entry.voucherNumber, totalDebitPaise: entry.totalDebitPaise },
        });
        return entry;
      },
    );
  }

  async exportTallyVoucherXml(actor: AuthenticatedActor, schoolId: string) {
    this.assertScope(actor, schoolId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [entries, lines, accounts] = await Promise.all([
          tx
            .select()
            .from(journalEntries)
            .where(eq(journalEntries.schoolId, schoolId))
            .orderBy(asc(journalEntries.postedAt)),
          tx.select().from(journalLines).where(eq(journalLines.schoolId, schoolId)),
          tx.select().from(ledgerAccounts).where(eq(ledgerAccounts.schoolId, schoolId)),
        ]);

        const accById = new Map(accounts.map((a) => [a.id, a]));
        const linesByEntry = new Map<string, (typeof lines)[number][]>();
        for (const l of lines) {
          const list = linesByEntry.get(l.journalEntryId) ?? [];
          list.push(l);
          linesByEntry.set(l.journalEntryId, list);
        }

        const vouchersXml = entries
          .map((e) => {
            const eLines = linesByEntry.get(e.id) ?? [];
            const ledgerXml = eLines
              .map((l) => {
                const acc = accById.get(l.accountId);
                const amountRupees =
                  l.debitPaise > 0
                    ? `-${(l.debitPaise / 100).toFixed(2)}`
                    : `${(l.creditPaise / 100).toFixed(2)}`;
                return `<ALLLEDGERENTRIES.LIST><LEDGERNAME>${acc?.name ?? l.accountId}</LEDGERNAME><AMOUNT>${amountRupees}</AMOUNT></ALLLEDGERENTRIES.LIST>`;
              })
              .join('');
            return `<TALLYMESSAGE><VOUCHER VCHTYPE="Journal" ACTION="Create"><DATE>${e.entryDate.replace(/-/g, '')}</DATE><VOUCHERNUMBER>${e.voucherNumber}</VOUCHERNUMBER><NARRATION>${e.narration}</NARRATION>${ledgerXml}</VOUCHER></TALLYMESSAGE>`;
          })
          .join('');

        return {
          voucherCount: entries.length,
          xml: `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME></REQUESTDESC><REQUESTDATA>${vouchersXml}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`,
        };
      },
    );
  }
}
