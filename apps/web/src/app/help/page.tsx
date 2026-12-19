'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bus,
  CreditCard,
  HeartHandshake,
  HelpCircle,
  Search,
  Send,
  Users,
} from 'lucide-react';
import { formatInrFromPaise } from '@campusos/contracts';
import {
  AiCopilotPanel,
  AppShell,
  Button,
  ErrorRecoveryPanel,
  KbArticleList,
  PageHeader,
  RuleNote,
  StatusBadge,
  ToastLiveRegion,
  type KbArticleItem,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface TicketRow {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  severity: string;
  status: string;
  slaDueAt?: string;
}

const KB_ARTICLES: KbArticleItem[] = [
  {
    id: 'kb-1',
    category: 'Multi-Tenancy & Security',
    title: 'How CampusOS enforces tenant, campus & role isolation',
    body: 'PostgreSQL 18.6 FORCE RLS scopes every query by organization_id and role permissions. Clinical health records open only for Nurse/Admin, payroll runs only for HR/Admin, and Driver screens expose strictly assigned stop/PIN data.',
  },
  {
    id: 'kb-2',
    category: 'Offline Attendance (TST-021)',
    title: 'Zero-silent-overwrite conflict resolution',
    body: 'Teachers can mark all 40 students offline under 30 seconds. When syncing back, server-approved leaves raise an explicit conflict alert instead of silently overwriting approved truth.',
  },
  {
    id: 'kb-3',
    category: 'Fees & Accounting',
    title: 'Integer paise ledger & Tally XML exports',
    body: 'All fee invoices, payments, waivers, and capped refunds compute in exact integer paise with idempotent webhook handling and double-entry reversal journals.',
  },
  {
    id: 'kb-4',
    category: 'DPDP Compliance',
    title: 'Purpose-specific consents, legal holds & erasure proofs',
    body: 'Parents can grant or withdraw transport, WhatsApp, and photo consents directly inside /portal or the Parent App. Legal holds block erasure requests until cleared.',
  },
  {
    id: 'kb-5',
    category: 'External Integrations',
    title: 'Sandbox vs production credentials',
    body: 'UPI/Razorpay (INT-001), TRAI SMS DLT (INT-002), WhatsApp BSP (INT-003), FCM/APNs (INT-005), GPS/Maps (INT-006), ZKTeco Edge (INT-007), and RTSP CCTV show honest Config Required status until real keys are provided.',
  },
  {
    id: 'kb-6',
    category: '6 Mobile Apps',
    title: 'Using Parent, Student, Teacher, Driver, Admin & Company APKs',
    body: 'Each role builds as an independent Android APK from the shared Flutter workspace using the unified SchoolOne Material 3 design kit.',
  },
];

export default function HelpCenterPage() {
  const [tab, setTab] = useState('ai');
  const [hasToken, setHasToken] = useState(false);
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [kbItems, setKbItems] = useState<KbArticleItem[]>(KB_ARTICLES);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<'P1' | 'P2' | 'P3' | 'P4'>('P3');
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadTickets = useCallback(async () => {
    if (!getStoredTokens().accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    try {
      const res = await apiFetch<{ tickets: TicketRow[] }>('/support/tickets');
      setTickets(res.tickets ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load support tickets');
    }
  }, []);

  useEffect(() => {
    void loadTickets();
    void apiFetch<{ id: string; category: string; title: string; body: string }[]>('/extensions/kb?locale=en', { token: null })
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          setKbItems(rows.map((r) => ({ id: r.id, category: r.category, title: r.title, body: r.body })));
        }
      })
      .catch(() => {
        // Keep bundled fallback KB articles when offline
      });
  }, [loadTickets]);

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) return;
    setError(null);
    try {
      await apiFetch('/support/tickets', {
        method: 'POST',
        body: JSON.stringify({
          subject: subject.trim(),
          description: description.trim(),
          severity,
          workflowArea: 'general',
        }),
      });
      setSubject('');
      setDescription('');
      notify('Support ticket submitted with SLA tracking');
      await loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create ticket');
    }
  };

  const answerQuery = async (q: string): Promise<string> => {
    const s = q.toLowerCase();
    if (getStoredTokens().accessToken && (s.includes('att') || s.includes('fee') || s.includes('student'))) {
      try {
        const anl = await apiFetch<{
          attendanceSummary: { attendanceRatePct: number; presentCount: number };
          feeAnalytics: { collectedPaise: number; balanceDuePaise: number };
          admissionsFunnel: { enrolled: number };
        }>('/analytics/overview');
        if (s.includes('fee') || s.includes('due')) {
          return `Live DB Ledger: ${formatInrFromPaise(anl.feeAnalytics.collectedPaise)} collected, ${formatInrFromPaise(anl.feeAnalytics.balanceDuePaise)} pending balance.`;
        }
        if (s.includes('att')) {
          return `Live DB Attendance: ${anl.attendanceSummary.attendanceRatePct}% present rate (${anl.attendanceSummary.presentCount} present marks recorded).`;
        }
        return `Live DB Snapshot: ${anl.admissionsFunnel.enrolled} enrolled students, ${anl.attendanceSummary.attendanceRatePct}% attendance.`;
      } catch {
        // Fall back safely to policy answer below
      }
    }
    if (s.includes('offline') || s.includes('conflict')) {
      return 'Teacher attendance queues deterministically offline (TST-021 <30s for 40 students). Conflicts with server-approved leaves always prompt explicit human resolution.';
    }
    if (s.includes('app') || s.includes('apk')) {
      return 'All 6 standalone Flutter Android APKs are built: Parent, Student, Teacher, Driver, Admin (9 roles), and Company (5 roles).';
    }
    if (s.includes('integ') || s.includes('cctv') || s.includes('whatsapp')) {
      return 'External integrations (UPI/Razorpay, SMS DLT, WhatsApp BSP, FCM/APNs, GPS, RTSP NVR) remain Config Required until production credentials are supplied.';
    }
    if (s.includes('fee') || s.includes('tally')) {
      return 'CampusOS computes all fees in exact integer paise with double-entry reversal journals and TallyPrime XML exports. Sign in at /login for live ledger metrics.';
    }
    return 'Try asking about "attendance", "fees due", "offline conflict", "6 APKs", or "integrations status".';
  };

  return (
    <AppShell
      workspaceLabel="HELP, KB & SAFE AI"
      contextBanner="SCHOOLONE PARITY · KNOWLEDGE BASE · SLA TICKETS · ADR-010 SAFE AI"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'Help, KB & Safe AI' },
      ]}
      navItems={[
        { id: 'ai', label: 'Safe AI Assistant', icon: <HelpCircle size={18} aria-hidden="true" /> },
        { id: 'kb', label: 'Knowledge Base', icon: <Search size={18} aria-hidden="true" /> },
        { id: 'tickets', label: 'Support Tickets', icon: <Send size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="Help Center, Knowledge Base & Safe AI"
      headerSubtitle="Matches SchoolOne's KB, Tickets & AI views while strictly wired to CampusOS /support/tickets and /analytics/overview APIs."
      headerActions={
        <>
          <Link href="/erp" className="cos-btn cos-btn-secondary">Admin ERP</Link>
          <Link href="/super-admin" className="cos-btn cos-btn-secondary">Super Admin</Link>
          <Link href="/" className="cos-btn cos-btn-primary">All surfaces</Link>
        </>
      }
    >
      <ToastLiveRegion message={toast} />
      {error ? (
        <div style={{ marginBottom: 14 }}>
          <ErrorRecoveryPanel message={error} onRetry={() => setError(null)} />
        </div>
      ) : null}

      {tab === 'ai' ? (
        <div style={{ display: 'grid', gap: 16 }}>
          <AiCopilotPanel
            greeting="Hello! Ask about live attendance, fees due, offline conflicts, the 6 Flutter apps, or integration readiness."
            quickPrompts={['Attendance', 'Fees due', 'Offline conflict', '6 APKs', 'Integrations status']}
            onAsk={answerQuery}
          />
          <div className="cos-three-col">
            <Link href="/erp" className="cos-card" style={{ textDecoration: 'none', color: 'inherit', display: 'flex', gap: 12, alignItems: 'center' }}>
              <Users size={20} color="var(--cos-brand-600)" aria-hidden="true" />
              <div><strong>Admin ERP</strong><div style={{ fontSize: 12.5, color: 'var(--cos-text-secondary)' }}>SchoolOne cockpit</div></div>
            </Link>
            <Link href="/portal" className="cos-card" style={{ textDecoration: 'none', color: 'inherit', display: 'flex', gap: 12, alignItems: 'center' }}>
              <HeartHandshake size={20} color="var(--cos-success)" aria-hidden="true" />
              <div><strong>Family Portal</strong><div style={{ fontSize: 12.5, color: 'var(--cos-text-secondary)' }}>Bus map &amp; DPDP</div></div>
            </Link>
            <Link href="/transport" className="cos-card" style={{ textDecoration: 'none', color: 'inherit', display: 'flex', gap: 12, alignItems: 'center' }}>
              <Bus size={20} color="var(--cos-warning)" aria-hidden="true" />
              <div><strong>Transport Fleet</strong><div style={{ fontSize: 12.5, color: 'var(--cos-text-secondary)' }}>Safety &amp; SOS</div></div>
            </Link>
          </div>
        </div>
      ) : null}

      {tab === 'kb' ? <KbArticleList articles={kbItems} /> : null}

      {tab === 'tickets' ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Create support ticket">
            <PageHeader title="Submit Support Ticket" subtitle="Creates a persisted SLA-tracked ticket via /support/tickets" />
            {!hasToken ? (
              <RuleNote text="Sign in at /login to submit and track live PostgreSQL support tickets with automatic P1–P4 SLA windows." />
            ) : (
              <form onSubmit={(e) => void submitTicket(e)} style={{ display: 'grid', gap: 12 }}>
                <label>
                  Subject
                  <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Configure Telugu receipt template" />
                </label>
                <label>
                  Severity
                  <select value={severity} onChange={(e) => setSeverity(e.target.value as 'P1' | 'P2' | 'P3' | 'P4')}>
                    <option value="P1">P1 · Critical (2h SLA)</option>
                    <option value="P2">P2 · High (8h SLA)</option>
                    <option value="P3">P3 · Normal (24h SLA)</option>
                    <option value="P4">P4 · Low (72h SLA)</option>
                  </select>
                </label>
                <label>
                  Description
                  <textarea required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the issue or request..." />
                </label>
                <Button type="submit" variant="primary">Create SLA Ticket</Button>
              </form>
            )}
          </section>

          <section className="cos-card" aria-label="Active support tickets">
            <PageHeader title="Ticket Queue" subtitle={`${tickets.length} live ticket(s)`} />
            {tickets.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--cos-text-secondary)' }}>
                {hasToken ? 'No tickets logged for this organization yet.' : 'Sign in to inspect your school support queue.'}
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {tickets.map((t) => (
                  <div key={t.id} style={{ padding: 12, border: '1px solid var(--cos-border)', borderRadius: 12, display: 'grid', gap: 4 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <code>{t.ticketNumber}</code>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <StatusBadge label={t.severity} tone={t.severity === 'P1' ? 'danger' : 'warning'} />
                        <StatusBadge label={t.status} tone={t.status === 'resolved' ? 'success' : 'neutral'} />
                      </div>
                    </div>
                    <strong>{t.subject}</strong>
                    <span style={{ fontSize: 13, color: 'var(--cos-text-secondary)' }}>{t.description}</span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ marginTop: 12 }}>
              <Link href="/billing" className="cos-btn cos-btn-secondary">
                <CreditCard size={16} aria-hidden="true" />
                <span>Billing &amp; Tickets Console</span>
              </Link>
            </div>
          </section>
        </div>
      ) : null}
    </AppShell>
  );
}
