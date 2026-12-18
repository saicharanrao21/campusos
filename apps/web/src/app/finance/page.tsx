'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpenCheck, Building, CreditCard, Receipt, RotateCcw } from 'lucide-react';
import { formatInrFromPaise } from '@campusos/contracts';
import {
  AppShell,
  Button,
  EmptyState,
  ErrorRecoveryPanel,
  KpiStrip,
  LoadingDashboardSkeleton,
  PageHeader,
  PermissionDeniedPanel,
  StatusBadge,
  ToastLiveRegion,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface FinanceOverview {
  schools: { id: string; code: string; name: string }[];
  feeHeads: { id: string; code: string; name: string; category: string }[];
  feeStructures: { id: string; name: string; totalAnnualPaise: number; campusId: string }[];
  invoices: {
    id: string;
    studentId: string;
    invoiceNumber: string;
    netAmountPaise: number;
    paidAmountPaise: number;
    balanceDuePaise: number;
    status: string;
    dueDate: string;
  }[];
  transactions: {
    id: string;
    invoiceId: string;
    receiptNumber: string;
    paymentMode: string;
    amountPaise: number;
    refundedPaise: number;
    status: string;
  }[];
  refunds: {
    id: string;
    paymentTransactionId: string;
    amountPaise: number;
    reason: string;
    status: string;
  }[];
  accounts: { id: string; code: string; name: string; accountType: string }[];
  journals: {
    id: string;
    voucherNumber: string;
    sourceType: string;
    narration: string;
    totalDebitPaise: number;
    reversalOfEntryId: string | null;
  }[];
  cashSessions: {
    id: string;
    openingBalancePaise: number;
    collectedCashPaise: number;
    status: string;
  }[];
  bankLines: {
    id: string;
    utrReference: string;
    amountPaise: number;
    status: string;
  }[];
  students: { id: string; admissionNumber: string; firstName: string; lastName: string }[];
  aging: { current: number; d1_30: number; d31_60: number; d61_plus: number };
  complianceGates: {
    splitSettlement: { enabled: boolean; reason: string };
    autopayMandates: { enabled: boolean; reason: string };
  };
}

export default function FinancePage() {
  const [tab, setTab] = useState('structures');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<FinanceOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tallyXmlPreview, setTallyXmlPreview] = useState<string | null>(null);

  const [schoolId, setSchoolId] = useState('');
  const [campusId, setCampusId] = useState('');
  const [ayId, setAyId] = useState('');
  const [gradeId, setGradeId] = useState('');
  const [headCode, setHeadCode] = useState('TUIT');
  const [headName, setHeadName] = useState('Annual Tuition Fee');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadOverview = useCallback(async () => {
    if (!getStoredTokens().accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    setError(null);
    try {
      const [ov, setup] = await Promise.all([
        apiFetch<FinanceOverview>('/finance/overview'),
        apiFetch<{
          campuses: { id: string }[];
          academicYears: { id: string }[];
          grades: { id: string }[];
        }>('/setup/overview'),
      ]);
      setData(ov);
      if (ov.schools[0] && !schoolId) setSchoolId(ov.schools[0].id);
      if (setup.campuses[0] && !campusId) setCampusId(setup.campuses[0].id);
      if (setup.academicYears[0] && !ayId) setAyId(setup.academicYears[0].id);
      if (setup.grades[0] && !gradeId) setGradeId(setup.grades[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load finance control panel');
    }
  }, [ayId, campusId, gradeId, schoolId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const runAction = async (label: string, fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
      notify(label);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : `${label} failed`);
    }
  };

  if (!hasToken) {
    return (
      <main style={{ maxWidth: 820, margin: '48px auto', padding: '0 20px' }}>
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>Fees, Receipts & Double-Entry Ledger</h1>
        <EmptyState
          title="Sign in to access School Finance & Ledger"
          description="Configure fee structures in paise, generate invoices, collect fees idempotently, approve capped refunds, reconcile banks, and export Tally XML."
          action={
            <Link href="/login" className="cos-btn cos-btn-primary">
              Go to Sign In
            </Link>
          }
        />
      </main>
    );
  }

  const totalCollected = data?.transactions
    .filter((t) => t.status !== 'cancelled')
    .reduce((sum, t) => sum + t.amountPaise - t.refundedPaise, 0) ?? 0;

  const totalOutstanding = data?.invoices.reduce((sum, inv) => sum + inv.balanceDuePaise, 0) ?? 0;

  return (
    <AppShell
      workspaceLabel="FEES & LEDGER · PHASE 8"
      contextBanner="INTEGER PAISE ACCOUNTING · APPEND-ONLY JOURNALS · HMAC WEBHOOKS · REFUND CAPS"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'Fees & Ledger' },
      ]}
      navItems={[
        { id: 'structures', label: 'Fee Heads & Demands', icon: <Building size={18} aria-hidden="true" /> },
        { id: 'collections', label: 'Collections & Cash', icon: <Receipt size={18} aria-hidden="true" /> },
        { id: 'refunds', label: 'Refunds & Approvals', icon: <RotateCcw size={18} aria-hidden="true" /> },
        { id: 'ledger', label: 'Journals, Bank & Tally', icon: <BookOpenCheck size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="Fees, Receipts & Double-Entry Ledger"
      headerSubtitle="Immutable double-entry accounting, idempotent receipts, signed gateway webhooks, refund caps, and Tally XML"
      headerActions={
        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/students" className="cos-btn cos-btn-secondary">
            Student 360
          </Link>
          <Link href="/" className="cos-btn cos-btn-secondary">
            All Surfaces
          </Link>
        </div>
      }
    >
      <ToastLiveRegion message={toast} />
      {error ? (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="FINANCE_ADMIN, ACCOUNTANT, or SCHOOL_ADMIN" />
          ) : (
            <ErrorRecoveryPanel
              title="Finance transaction blocked"
              message={error}
              onRetry={() => void loadOverview()}
            />
          )}
        </div>
      ) : null}

      {!data && !error ? <LoadingDashboardSkeleton /> : null}

      {data ? (
        <div style={{ marginBottom: 16 }}>
          <KpiStrip
            items={[
              {
                id: 'fin-col',
                label: 'Net Collected',
                value: formatInrFromPaise(totalCollected),
                statusText: `${data.transactions.length} receipts`,
                tone: 'success',
                icon: <CreditCard size={18} aria-hidden="true" />,
              },
              {
                id: 'fin-due',
                label: 'Receivables Balance',
                value: formatInrFromPaise(totalOutstanding),
                statusText: `${data.invoices.length} invoices`,
                tone: totalOutstanding > 0 ? 'warning' : 'success',
                icon: <Receipt size={18} aria-hidden="true" />,
              },
              {
                id: 'fin-jrn',
                label: 'Posted Journals',
                value: String(data.journals.length),
                statusText: `${data.accounts.length} CoA accounts`,
                tone: 'neutral',
                icon: <BookOpenCheck size={18} aria-hidden="true" />,
              },
              {
                id: 'fin-split',
                label: 'Split Settlement Gate',
                value: data.complianceGates.splitSettlement.enabled ? 'ENABLED' : 'GATED (ADR-007)',
                statusText: 'Requires KYC & legal review',
                tone: 'warning',
                icon: <RotateCcw size={18} aria-hidden="true" />,
              },
            ]}
          />
        </div>
      ) : null}

      {tab === 'structures' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Configure fee heads and demands">
            <PageHeader title="Fee Heads, Structures & Demands" />
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
                <div>
                  <label htmlFor="fin-head-code">Fee Head Code</label>
                  <input id="fin-head-code" value={headCode} onChange={(e) => setHeadCode(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="fin-head-name">Fee Head Name</label>
                  <input id="fin-head-name" value={headName} onChange={(e) => setHeadName(e.target.value)} />
                </div>
              </div>
              <Button
                variant="secondary"
                onClick={() =>
                  void runAction(`Created fee head ${headCode}`, async () => {
                    await apiFetch('/finance/fee-heads', {
                      method: 'POST',
                      body: JSON.stringify({ schoolId, code: headCode, name: headName, category: 'tuition' }),
                    });
                  })
                }
              >
                Create Fee Head
              </Button>

              {data.feeHeads[0] ? (
                <Button
                  variant="secondary"
                  onClick={() =>
                    void runAction('Published Grade 6 Tuition Fee Structure (₹25,000)', async () => {
                      await apiFetch('/finance/fee-structures', {
                        method: 'POST',
                        body: JSON.stringify({
                          schoolId,
                          campusId,
                          academicYearId: ayId,
                          gradeId,
                          name: 'Annual Tuition 2026-27',
                          items: [
                            {
                              feeHeadId: data.feeHeads[0]!.id,
                              installmentName: 'Term 1 & 2 Consolidated',
                              dueDate: '2026-07-15',
                              amountPaise: 2500000,
                            },
                          ],
                        }),
                      });
                    })
                  }
                >
                  Create Fee Structure (₹25,000)
                </Button>
              ) : null}

              {data.feeStructures[0] && data.students[0] ? (
                <Button
                  variant="primary"
                  onClick={() =>
                    void runAction('Generated fee demand invoice & AR journal', async () => {
                      await apiFetch('/finance/demands', {
                        method: 'POST',
                        body: JSON.stringify({
                          feeStructureId: data.feeStructures[0]!.id,
                          studentIds: [data.students[0]!.id],
                        }),
                      });
                    })
                  }
                >
                  Generate Demand Invoice for First Student
                </Button>
              ) : null}
            </div>
          </section>

          <section className="cos-card" aria-label="Issued fee invoices">
            <PageHeader title="Student Fee Invoices" />
            <div style={{ display: 'grid', gap: 8 }}>
              {data.invoices.map((inv) => (
                <div
                  key={inv.id}
                  style={{
                    border: '1px solid var(--cos-border)',
                    borderRadius: 8,
                    padding: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <span>
                    <strong>{inv.invoiceNumber}</strong> · Net {formatInrFromPaise(inv.netAmountPaise)} · Due{' '}
                    {formatInrFromPaise(inv.balanceDuePaise)}
                  </span>
                  <StatusBadge
                    label={inv.status}
                    tone={inv.status === 'paid' ? 'success' : 'warning'}
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'collections' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Fee collections">
            <PageHeader title="Collect Fee & Cash Session" />
            <div style={{ display: 'grid', gap: 10 }}>
              <Button
                variant="secondary"
                onClick={() =>
                  void runAction('Opened cash counter shift', async () => {
                    await apiFetch('/finance/cash-sessions/open', {
                      method: 'POST',
                      body: JSON.stringify({ schoolId, campusId, openingBalancePaise: 500000 }),
                    });
                  })
                }
              >
                Open Cash Shift
              </Button>
              {data.invoices
                .filter((i) => i.balanceDuePaise > 0)
                .map((inv) => (
                  <Button
                    key={inv.id}
                    variant="primary"
                    onClick={() =>
                      void runAction(`Collected full balance for ${inv.invoiceNumber}`, async () => {
                        await apiFetch('/finance/collections', {
                          method: 'POST',
                          body: JSON.stringify({
                            invoiceId: inv.id,
                            amountPaise: inv.balanceDuePaise,
                            paymentMode: 'upi_qr',
                            referenceNo: `UTR-${inv.invoiceNumber}`,
                            idempotencyKey: `ui-col-${inv.id}-${inv.balanceDuePaise}`,
                          }),
                        });
                      })
                    }
                  >
                    <CreditCard size={16} aria-hidden="true" /> Collect {inv.invoiceNumber} (
                    {formatInrFromPaise(inv.balanceDuePaise)})
                  </Button>
                ))}
            </div>
          </section>

          <section className="cos-card" aria-label="Payment receipts">
            <PageHeader title="Payment Receipts" />
            <div style={{ display: 'grid', gap: 8 }}>
              {data.transactions.map((tx) => (
                <div
                  key={tx.id}
                  style={{
                    border: '1px solid var(--cos-border)',
                    borderRadius: 8,
                    padding: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>
                    <strong>{tx.receiptNumber}</strong> · {formatInrFromPaise(tx.amountPaise)} (Refunded:{' '}
                    {formatInrFromPaise(tx.refundedPaise)})
                  </span>
                  <StatusBadge
                    label={tx.status}
                    tone={tx.status === 'captured' ? 'success' : 'warning'}
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'refunds' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Request fee refund">
            <PageHeader title="Request Refund & Principal Approval" />
            <div style={{ display: 'grid', gap: 8 }}>
              {data.transactions
                .filter((t) => t.status === 'captured' && t.amountPaise - t.refundedPaise > 0)
                .map((tx) => (
                  <Button
                    key={tx.id}
                    variant="secondary"
                    onClick={() =>
                      void runAction(`Requested ₹1,000 refund on ${tx.receiptNumber}`, async () => {
                        await apiFetch('/finance/refunds', {
                          method: 'POST',
                          body: JSON.stringify({
                            paymentTransactionId: tx.id,
                            amountPaise: Math.min(100000, tx.amountPaise - tx.refundedPaise),
                            reason: 'Mid-year transport withdrawal adjustment',
                          }),
                        });
                      })
                    }
                  >
                    Request Partial Refund on {tx.receiptNumber}
                  </Button>
                ))}
              {data.refunds.map((rf) => (
                <div
                  key={rf.id}
                  style={{
                    border: '1px solid var(--cos-border)',
                    borderRadius: 8,
                    padding: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>
                    {formatInrFromPaise(rf.amountPaise)} · {rf.reason} ({rf.status})
                  </span>
                  {rf.status === 'requested' ? (
                    <Button
                      variant="primary"
                      onClick={() =>
                        void runAction('Approved refund & posted reversal journal', async () => {
                          await apiFetch(`/finance/refunds/${rf.id}/review`, {
                            method: 'POST',
                            body: JSON.stringify({
                              decision: 'approved',
                              note: 'Verified fee ledger adjustment',
                            }),
                          });
                        })
                      }
                    >
                      Approve & Post Reversal
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </section>

          <section className="cos-card" aria-label="Compliance gates">
            <PageHeader title="Regulatory & Settlement Gates (ADR-007)" />
            <p style={{ margin: '0 0 8px' }}>
              <strong>Split Settlements (CAT-068):</strong>{' '}
              {data.complianceGates.splitSettlement.reason}
            </p>
            <p style={{ margin: 0 }}>
              <strong>RBI E-Mandates (CAT-079):</strong>{' '}
              {data.complianceGates.autopayMandates.reason}
            </p>
          </section>
        </div>
      ) : null}

      {tab === 'ledger' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Append-only journals and Tally export">
            <PageHeader title="Append-Only Journals & TallyPrime XML" />
            <div style={{ display: 'grid', gap: 8 }}>
              <Button
                variant="primary"
                onClick={() =>
                  void runAction('Exported TallyPrime Voucher XML', async () => {
                    const res = await apiFetch<{ xml: string; voucherCount: number }>(
                      `/finance/tally-export?schoolId=${schoolId}`,
                    );
                    setTallyXmlPreview(`${res.voucherCount} vouchers: ${res.xml.slice(0, 180)}...`);
                  })
                }
              >
                Generate TallyPrime Voucher XML
              </Button>
              {tallyXmlPreview ? (
                <code style={{ fontSize: 12, wordBreak: 'break-all' }}>{tallyXmlPreview}</code>
              ) : null}
              {data.journals.map((j) => (
                <div
                  key={j.id}
                  style={{ border: '1px solid var(--cos-border)', borderRadius: 8, padding: 8 }}
                >
                  <strong>{j.voucherNumber}</strong> ({j.sourceType}) · Dr/Cr{' '}
                  {formatInrFromPaise(j.totalDebitPaise)}
                  {j.reversalOfEntryId ? ' [REVERSAL]' : ''} — {j.narration}
                </div>
              ))}
            </div>
          </section>

          <section className="cos-card" aria-label="Bank reconciliation">
            <PageHeader title="Bank Statement Reconciliation" />
            <div style={{ display: 'grid', gap: 8 }}>
              {data.transactions[0] ? (
                <Button
                  variant="secondary"
                  onClick={() =>
                    void runAction('Matched bank UTR statement line against receipt', async () => {
                      const tx = data.transactions[0]!;
                      await apiFetch('/finance/bank-reconciliation', {
                        method: 'POST',
                        body: JSON.stringify({
                          schoolId,
                          campusId,
                          lines: [
                            {
                              valueDate: new Date().toISOString().slice(0, 10),
                              utrReference: tx.receiptNumber,
                              amountPaise: tx.amountPaise,
                              narration: `NEFT/UPI Settlement ${tx.receiptNumber}`,
                            },
                          ],
                        }),
                      });
                    })
                  }
                >
                  Import & Auto-Reconcile Latest Receipt
                </Button>
              ) : null}
              {data.bankLines.map((b) => (
                <div
                  key={b.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    border: '1px solid var(--cos-border)',
                    borderRadius: 8,
                    padding: 8,
                  }}
                >
                  <span>
                    {b.utrReference} · {formatInrFromPaise(b.amountPaise)}
                  </span>
                  <StatusBadge label={b.status} tone={b.status === 'matched' ? 'success' : 'warning'} />
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </AppShell>
  );
}
