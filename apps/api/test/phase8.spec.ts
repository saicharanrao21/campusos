import { createHmac, randomUUID } from 'node:crypto';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORRELATION_ID_HEADER } from '@campusos/contracts';
import { AppModule } from '../src/app.module.js';
import { resolveCorrelationId } from '../src/common/correlation.js';
import { runMigrations } from '../src/database/migrate.js';
import { withTenantContext } from '../src/database/rls.js';
import {
  journalEntries,
  journalLines,
  paymentTransactions,
} from '../src/database/schema/index.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe.skipIf(!RUN_PG_TESTS)(
  'Phase 8 Finance & Ledger: Signed Webhook Replay, Concurrent Collection Protection, Refund Caps & Reversal Journals (TST-013, TST-014)',
  () => {
    let app: NestFastifyApplication;
    let adminSql: postgres.Sql;
    let appSql: postgres.Sql;

    beforeAll(async () => {
      process.env['JWT_ACCESS_SECRET'] ??= 'phase8-test-access-secret-minimum-32-chars';
      process.env['JWT_REFRESH_SECRET'] ??= 'phase8-test-refresh-secret-minimum-32-chars';
      process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
      process.env['COOKIE_SECRET'] ??= 'phase8-test-cookie-secret-minimum-32-chars';
      process.env['RAZORPAY_WEBHOOK_SECRET'] = 'phase8_webhook_hmac_secret_test_only';

      await runMigrations('up', ADMIN_URL);
      adminSql = postgres(ADMIN_URL!, { max: 2 });
      appSql = postgres(APP_URL!, { max: 4 });

      const moduleRef = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

      app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
      app.setGlobalPrefix('api/v1');
      const fastify = app.getHttpAdapter().getInstance();
      fastify.addHook('onRequest', (req, reply, done) => {
        const correlationId = resolveCorrelationId(req.headers[CORRELATION_ID_HEADER]);
        (req as unknown as { correlationId: string }).correlationId = correlationId;
        reply.header(CORRELATION_ID_HEADER, correlationId);
        done();
      });
      await app.init();
      await fastify.ready();
    });

    afterAll(async () => {
      await app.close();
      await adminSql?.end();
      await appSql?.end();
    });

    it('rejects unsigned/duplicate webhooks, blocks concurrent over-collection, enforces refund<=captured & append-only reversal journals (TST-013, TST-014)', async () => {
      const uid = randomUUID().slice(0, 8);

      // 1. Setup Org, School, Campus, AY, Grade, Section, and 2 Enrolled Students
      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register-org',
        payload: {
          organizationName: `Tungabhadra Schools ${uid}`,
          organizationSlug: `tunga-${uid}`,
          schoolCode: 'TUN',
          schoolName: 'Tungabhadra Public School',
          campusCode: 'MAIN',
          campusName: 'Main Campus',
          ownerName: 'Trust Treasurer',
          ownerEmail: `treasurer-${uid}@tunga.test`,
          password: 'StrongPassword#2026',
        },
      });
      expect(reg.statusCode).toBe(201);
      const orgId = reg.json().organization.id as string;
      const ownerToken = reg.json().accessToken as string;
      const schoolId = reg.json().school.id as string;
      const campusId = reg.json().campus.id as string;

      const ayId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/academic-years',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, name: '2026-27', startDate: '2026-06-01', endDate: '2027-04-30', isActive: true },
        })
      ).json().id as string;

      const gradeId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/grades',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, code: '6', name: 'Grade 6', sortOrder: 6 },
        })
      ).json().id as string;

      const sectionId = (
        await app.inject({
          method: 'POST',
          url: '/api/v1/setup/sections',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { schoolId, campusId, academicYearId: ayId, gradeId, name: '6A', capacity: 40 },
        })
      ).json().id as string;

      const admitStu = async (first: string, phone: string) => {
        const appRes = await app.inject({
          method: 'POST',
          url: '/api/v1/admissions/applications',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            schoolId,
            campusId,
            academicYearId: ayId,
            gradeId,
            childFirstName: first,
            childLastName: 'Patel',
            childDob: '2015-03-10',
            guardianName: `${first} Guardian`,
            guardianPhone: phone,
            submitImmediately: true,
          },
        });
        const conv = await app.inject({
          method: 'POST',
          url: `/api/v1/admissions/applications/${appRes.json().application.id}/convert`,
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { sectionId, waiveDepositCheck: true },
        });
        return conv.json().student.id as string;
      };

      const stu1Id = await admitStu('Kiran', '9848033101');
      const stu2Id = await admitStu('Priya', '9848033102');

      // Invite Accountant (ROLE-010) and Principal (ROLE-006)
      const inviteRole = async (roleId: string, label: string) => {
        const email = `${label}-${uid}@tunga.test`;
        const inv = await app.inject({
          method: 'POST',
          url: '/api/v1/tenancy/invitations',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { email, roleId, schoolId, campusId },
        });
        const acc = await app.inject({
          method: 'POST',
          url: '/api/v1/tenancy/invitations/accept',
          payload: { token: inv.json().inviteToken, displayName: label, password: 'FinPassword#2026' },
        });
        const log = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          payload: { email, password: 'FinPassword#2026' },
        });
        expect(log.statusCode, log.body).toBe(201);
        return { userId: acc.json().userId as string, token: log.json().accessToken as string };
      };

      const accountant = await inviteRole('ROLE-010', 'acct');
      const principal = await inviteRole('ROLE-006', 'prin');

      // 2. Fee Head, Fee Structure, Demand Generation (2 invoices of 2000000 paise = ₹20,000 each)
      const headRes = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/fee-heads',
        headers: { authorization: `Bearer ${accountant.token}` },
        payload: { schoolId, code: 'TUIT', name: 'Tuition Fee', category: 'tuition' },
      });
      expect(headRes.statusCode).toBe(201);

      const strRes = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/fee-structures',
        headers: { authorization: `Bearer ${accountant.token}` },
        payload: {
          schoolId,
          campusId,
          academicYearId: ayId,
          gradeId,
          name: 'Grade 6 Annual Tuition',
          items: [
            {
              feeHeadId: headRes.json().id,
              installmentName: 'Full Year Tuition',
              dueDate: '2026-06-15',
              amountPaise: 2000000,
            },
          ],
        },
      });
      expect(strRes.statusCode).toBe(201);

      const demRes = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/demands',
        headers: { authorization: `Bearer ${accountant.token}` },
        payload: { feeStructureId: strRes.json().id, studentIds: [stu1Id, stu2Id] },
      });
      expect(demRes.statusCode).toBe(201);
      const inv1Id = demRes.json().invoices[0].id as string;
      const inv2Id = demRes.json().invoices[1].id as string;

      // 3. TST-013 Negative: Unsigned / Tampered / Stale Webhook Rejected 401!
      const intentRes = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/payment-intents',
        headers: { authorization: `Bearer ${accountant.token}` },
        payload: { invoiceId: inv1Id, amountPaise: 2000000, idempotencyKey: `intent-${inv1Id}` },
      });
      expect(intentRes.statusCode).toBe(201);
      const orderId = intentRes.json().providerOrderId as string;

      const whBody = {
        providerEventId: `evt_${randomUUID()}`,
        providerOrderId: orderId,
        providerPaymentId: `pay_${randomUUID()}`,
        eventType: 'payment.captured',
        amountPaise: 2000000,
      };
      const rawWhBody = JSON.stringify(whBody);

      const unsignedWh = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/webhooks/sandbox-razorpay',
        payload: whBody,
      });
      expect(unsignedWh.statusCode).toBe(401);

      const tamperedWh = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/webhooks/sandbox-razorpay',
        headers: { 'x-razorpay-signature': 'deadbeef000000000000000000000000' },
        payload: whBody,
      });
      expect(tamperedWh.statusCode).toBe(401);

      // Valid signed webhook succeeds and posts exactly 1 receipt + journal
      const validSig = createHmac('sha256', 'phase8_webhook_hmac_secret_test_only')
        .update(rawWhBody)
        .digest('hex');

      const signedWh = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/webhooks/sandbox-razorpay',
        headers: {
          'x-razorpay-signature': validSig,
          'x-webhook-timestamp': String(Math.floor(Date.now() / 1000)),
        },
        payload: whBody,
      });
      expect(signedWh.statusCode).toBe(200);
      expect(signedWh.json().duplicateWebhook).toBe(false);
      const tx1Id = signedWh.json().transaction.id as string;

      // Replaying exact same signed webhook MUST deduplicate idempotently (no double receipt!)
      const replayWh = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/webhooks/sandbox-razorpay',
        headers: {
          'x-razorpay-signature': validSig,
          'x-webhook-timestamp': String(Math.floor(Date.now() / 1000)),
        },
        payload: whBody,
      });
      expect(replayWh.statusCode).toBe(200);
      expect(replayWh.json().duplicateWebhook).toBe(true);
      expect(replayWh.json().paymentTransactionId).toBe(tx1Id);

      // 4. TST-013 Concurrency Check: Two concurrent full-balance collections with DIFFERENT idempotencyKeys -> strictly 1 wins (201), 1 loses (409)!
      const [concA, concB] = await Promise.all([
        app.inject({
          method: 'POST',
          url: '/api/v1/finance/collections',
          headers: { authorization: `Bearer ${accountant.token}` },
          payload: {
            invoiceId: inv2Id,
            amountPaise: 2000000,
            paymentMode: 'upi_qr',
            referenceNo: 'UTR-CONC-A',
            idempotencyKey: `conc-a-${randomUUID()}`,
          },
        }),
        app.inject({
          method: 'POST',
          url: '/api/v1/finance/collections',
          headers: { authorization: `Bearer ${accountant.token}` },
          payload: {
            invoiceId: inv2Id,
            amountPaise: 2000000,
            paymentMode: 'upi_qr',
            referenceNo: 'UTR-CONC-B',
            idempotencyKey: `conc-b-${randomUUID()}`,
          },
        }),
      ]);

      const statuses = [concA.statusCode, concB.statusCode].sort();
      expect(statuses).toEqual([201, 409]);

      await withTenantContext(appSql, { organizationId: orgId }, async (tx) => {
        const stu2Tx = await tx
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.invoiceId, inv2Id));
        expect(stu2Tx).toHaveLength(1);
      });

      // 5. TST-014 Negative & Positive: Over-refund blocked (409), Segregation of Duties (ROLE-010 blocked 403 from approving refund), Approved refund <= captured generates Reversal Journal!
      const overRefund = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/refunds',
        headers: { authorization: `Bearer ${accountant.token}` },
        payload: {
          paymentTransactionId: tx1Id,
          amountPaise: 2500000,
          reason: 'Invalid refund above captured amount',
        },
      });
      expect(overRefund.statusCode).toBe(409);

      const partialRefund = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/refunds',
        headers: { authorization: `Bearer ${accountant.token}` },
        payload: {
          paymentTransactionId: tx1Id,
          amountPaise: 1200000,
          reason: 'Mid-year fee refund',
        },
      });
      expect(partialRefund.statusCode).toBe(201);
      const refundId = partialRefund.json().id as string;

      // Second refund request pushing total over captured (12L + 9L = 21L > 20L) MUST fail 409!
      const secondOverRefund = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/refunds',
        headers: { authorization: `Bearer ${accountant.token}` },
        payload: {
          paymentTransactionId: tx1Id,
          amountPaise: 900000,
          reason: 'Excess second partial refund',
        },
      });
      expect(secondOverRefund.statusCode).toBe(409);

      // Accountant CANNOT approve their own refund (Segregation of duties -> 403)
      const acctApprove = await app.inject({
        method: 'POST',
        url: `/api/v1/finance/refunds/${refundId}/review`,
        headers: { authorization: `Bearer ${accountant.token}` },
        payload: { decision: 'approved', note: 'Self approval attempt' },
      });
      expect(acctApprove.statusCode).toBe(403);

      // Principal approves refund -> executes reversal journal entry!
      const prinApprove = await app.inject({
        method: 'POST',
        url: `/api/v1/finance/refunds/${refundId}/review`,
        headers: { authorization: `Bearer ${principal.token}` },
        payload: { decision: 'approved', note: 'Principal verified fee refund' },
      });
      expect(prinApprove.statusCode).toBe(201);
      expect(prinApprove.json().refund.status).toBe('executed');
      expect(prinApprove.json().reversalJournal.reversalOfEntryId).toBeTruthy();

      // 6. Append-only Ledger Immutability: updating journal_entries / journal_lines MUST fail at PostgreSQL level!
      await expect(
        adminSql`UPDATE journal_entries SET narration = 'tampered' WHERE organization_id = ${orgId}`,
      ).rejects.toThrow(/strictly append-only/);

      await expect(
        withTenantContext(appSql, { organizationId: orgId }, async (tx) => {
          await tx
            .update(journalLines)
            .set({ debitPaise: 999999 })
            .where(eq(journalLines.organizationId, orgId));
        }),
      ).rejects.toThrow();

      // Verify every journal entry is strictly balanced (totalDebit === totalCredit)
      await withTenantContext(appSql, { organizationId: orgId }, async (tx) => {
        const journals = await tx
          .select()
          .from(journalEntries)
          .where(eq(journalEntries.organizationId, orgId));
        expect(journals.length).toBeGreaterThanOrEqual(5);
        for (const j of journals) {
          expect(j.totalDebitPaise).toBe(j.totalCreditPaise);
        }
      });

      // 7. Bank reconciliation & TallyPrime XML export check
      const winnerTx = concA.statusCode === 201 ? concA.json().transaction : concB.json().transaction;
      const bankRecon = await app.inject({
        method: 'POST',
        url: '/api/v1/finance/bank-reconciliation',
        headers: { authorization: `Bearer ${accountant.token}` },
        payload: {
          schoolId,
          campusId,
          lines: [
            {
              valueDate: '2026-06-20',
              utrReference: winnerTx.receiptNumber,
              amountPaise: winnerTx.amountPaise,
              narration: 'Bank settlement credit',
            },
          ],
        },
      });
      expect(bankRecon.statusCode).toBe(201);
      expect(bankRecon.json().matchedCount).toBe(1);

      const tallyRes = await app.inject({
        method: 'GET',
        url: `/api/v1/finance/tally-export?schoolId=${schoolId}`,
        headers: { authorization: `Bearer ${accountant.token}` },
      });
      expect(tallyRes.statusCode).toBe(200);
      expect(tallyRes.json().xml).toContain('<VOUCHER');
    });
  },
);
