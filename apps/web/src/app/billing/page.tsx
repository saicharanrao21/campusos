'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CreditCard, Globe, LifeBuoy, Palette, ShieldCheck, Ticket } from 'lucide-react';
import { formatInrFromPaise } from '@campusos/contracts';
import {
  AppShell,
  Button,
  DataTable,
  EmptyState,
  ErrorRecoveryPanel,
  KpiStrip,
  LoadingDashboardSkeleton,
  PageHeader,
  PermissionDeniedPanel,
  StatusBadge,
  ToastLiveRegion,
  type DataColumn,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface SubResponse {
  subscription: { id: string; planCode: string; status: string; billingCycle: string } | null;
  plan: { code: string; name: string; maxSchools: number; maxCampuses: number; maxStudents: number } | null;
}

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  totalPaise: number;
  status: string;
  issuedAt: string;
}

interface DomainRow {
  id: string;
  domain: string;
  verificationToken: string;
  verifiedAt: string | null;
}

interface TicketRow {
  id: string;
  ticketNumber: string;
  subject: string;
  severity: string;
  status: string;
}

export default function TenantBillingAndSupportPage() {
  const [tab, setTab] = useState('subscription');
  const [hasToken, setHasToken] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [subData, setSubData] = useState<SubResponse | null>(null);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [domains, setDomains] = useState<DomainRow[]>([]);
  const [tickets, setTickets] = useState<TicketRow[]>([]);

  const [gstin, setGstin] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [domainInput, setDomainInput] = useState('');
  const [portalTitle, setPortalTitle] = useState('CampusOS');
  const [primaryHex, setPrimaryHex] = useState('#2949A6');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadAll = useCallback(async () => {
    if (!getStoredTokens().accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    setError(null);
    try {
      const [sub, inv, dom, brand, tkt] = await Promise.all([
        apiFetch<SubResponse>('/saas/subscription'),
        apiFetch<{ invoices: InvoiceRow[] }>('/saas/invoices'),
        apiFetch<DomainRow[]>('/saas/domains'),
        apiFetch<{ portalTitle: string; primaryHex: string }>('/saas/branding'),
        apiFetch<{ tickets: TicketRow[] }>('/support/tickets'),
      ]);
      setSubData(sub);
      setInvoices(inv.invoices);
      setDomains(dom);
      setPortalTitle(brand.portalTitle);
      setPrimaryHex(brand.primaryHex);
      setTickets(tkt.tickets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load commercial control plane');
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!hasToken) {
    return (
      <main style={{ maxWidth: 680, margin: '40px auto', padding: '0 20px', display: 'grid', gap: 16 }}>
        <h1 style={{ margin: 0 }}>Organization Billing, Branding &amp; Support</h1>
        <EmptyState
          title="Authentication Required"
          description="Sign in as an Organization Owner or Admin to manage plan entitlements, custom domains, branding, GST invoices, and support tickets."
          action={
            <Link href="/login" className="cos-btn cos-btn-primary">
              Sign In
            </Link>
          }
        />
      </main>
    );
  }

  const invoiceCols: DataColumn<InvoiceRow>[] = [
    { key: 'num', header: 'Invoice #', render: (r) => <code>{r.invoiceNumber}</code> },
    { key: 'amt', header: 'Total (incl. GST)', render: (r) => formatInrFromPaise(r.totalPaise) },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge label={r.status} tone="success" /> },
  ];

  const ticketCols: DataColumn<TicketRow>[] = [
    { key: 'num', header: 'Ticket #', render: (r) => <code>{r.ticketNumber}</code> },
    { key: 'sub', header: 'Subject', render: (r) => r.subject },
    { key: 'sev', header: 'Severity', render: (r) => <StatusBadge label={r.severity} tone="warning" /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge label={r.status} tone="neutral" /> },
  ];

  return (
    <>
      <AppShell
        workspaceLabel="COMMERCIAL & SUPPORT"
        contextBanner={`PLAN: ${subData?.plan?.name ?? 'Trial'} · STATUS: ${subData?.subscription?.status?.toUpperCase() ?? 'LOADING'}`}
        breadcrumbs={[
          { label: 'CampusOS', href: '/' },
          { label: 'Admin ERP', href: '/erp' },
          { label: 'Commercial & Billing' },
        ]}
        navItems={[
          { id: 'subscription', label: 'Plan & Org Profile', icon: <ShieldCheck size={18} aria-hidden="true" /> },
          { id: 'invoices', label: 'GST Invoices', icon: <CreditCard size={18} aria-hidden="true" /> },
          { id: 'domains', label: 'Domains & White-Label', icon: <Globe size={18} aria-hidden="true" /> },
          { id: 'support', label: 'Support Tickets', icon: <LifeBuoy size={18} aria-hidden="true" /> },
        ]}
        activeNavId={tab}
        onNavigate={setTab}
        headerTitle="Organization Billing & Support"
        headerSubtitle="Manage plan entitlements, GST billing profile, custom domains, white-label theme, and SLA tickets."
        headerActions={
          <Link href="/security" className="cos-btn cos-btn-secondary">
            Security &amp; Hierarchy
          </Link>
        }
      >
        <KpiStrip
          items={[
            {
              id: 'plan',
              label: 'Active Plan',
              value: subData?.plan?.name ?? (hasToken ? 'Loading...' : 'Unauthenticated'),
              statusText: subData?.subscription ? `Cycle: ${subData.subscription.billingCycle}` : 'PostgreSQL SaaS tier',
              tone: subData?.subscription?.status === 'active' ? 'success' : 'neutral',
              icon: <CreditCard size={18} aria-hidden="true" />,
            },
            {
              id: 'invoices',
              label: 'GST Invoices',
              value: String(invoices.length),
              statusText: 'Integer paise ledger',
              tone: 'neutral',
              icon: <ShieldCheck size={18} aria-hidden="true" />,
            },
            {
              id: 'domains',
              label: 'Verified Domains',
              value: `${domains.filter((d) => Boolean(d.verifiedAt)).length}/${domains.length}`,
              statusText: 'DNS TXT verified',
              tone: domains.some((d) => Boolean(d.verifiedAt)) ? 'success' : 'warning',
              icon: <Globe size={18} aria-hidden="true" />,
            },
            {
              id: 'tickets',
              label: 'Support Tickets',
              value: String(tickets.length),
              statusText: 'SLA-tracked queue',
              tone: tickets.length > 0 ? 'warning' : 'success',
              icon: <Ticket size={18} aria-hidden="true" />,
            },
          ]}
        />

        {error ? (
          error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="ORGANIZATION_OWNER or FINANCE_ADMIN" />
          ) : (
            <ErrorRecoveryPanel message={error} onRetry={() => void loadAll()} />
          )
        ) : null}

        {hasToken && !subData && !error ? <LoadingDashboardSkeleton /> : null}

        {tab === 'subscription' ? (
          <div className="cos-two-col">
            <section className="cos-card" aria-label="Plan Entitlements">
              <PageHeader title="Active Subscription & Quotas" />
              {subData?.plan ? (
                <div style={{ display: 'grid', gap: 10 }}>
                  <div><strong>Plan:</strong> {subData.plan.name} ({subData.plan.code})</div>
                  <div><strong>Status:</strong> <StatusBadge label={subData.subscription?.status ?? 'trial'} tone={subData.subscription?.status === 'suspended' ? 'danger' : 'success'} /></div>
                  <div><strong>Max Schools:</strong> {subData.plan.maxSchools}</div>
                  <div><strong>Max Campuses:</strong> {subData.plan.maxCampuses}</div>
                  <div><strong>Max Students:</strong> {subData.plan.maxStudents}</div>
                </div>
              ) : null}
            </section>

            <form
              className="cos-card"
              style={{ display: 'grid', gap: 10 }}
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                try {
                  await apiFetch('/saas/organization', {
                    method: 'PATCH',
                    body: JSON.stringify({
                      ...(gstin ? { gstin } : {}),
                      ...(billingEmail ? { billingEmail } : {}),
                    }),
                  });
                  notify('Updated organization GST/billing profile');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Failed to save billing profile');
                }
              }}
            >
              <h3 style={{ margin: 0 }}>Billing &amp; GST Profile</h3>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>15-Character GSTIN</span>
                <input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="36AABCU9603R1ZM"
                  className="cos-input"
                />
              </label>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>Billing Email</span>
                <input
                  type="email"
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  className="cos-input"
                />
              </label>
              <Button type="submit" variant="primary">Save Billing Profile</Button>
            </form>
          </div>
        ) : null}

        {tab === 'invoices' ? (
          <section className="cos-card" aria-label="GST Invoices">
            <PageHeader title="SaaS GST Invoices" subtitle="Integer paise ledger (subject to CA review)" />
            <DataTable caption="SaaS invoices" columns={invoiceCols} rows={invoices} />
          </section>
        ) : null}

        {tab === 'domains' ? (
          <div className="cos-two-col">
            <form
              className="cos-card"
              style={{ display: 'grid', gap: 12 }}
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/saas/domains', {
                  method: 'POST',
                  body: JSON.stringify({ domain: domainInput, isPrimary: true }),
                });
                setDomainInput('');
                notify('Domain registered');
                await loadAll();
              }}
            >
              <h3 style={{ margin: 0 }}>Custom Domains</h3>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>Domain / Subdomain</span>
                <input
                  required
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  placeholder="portal.greenvalley.edu.in"
                  className="cos-input"
                />
              </label>
              <Button type="submit" variant="primary">Register Domain</Button>

              {domains.map((d) => (
                <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 8, borderTop: '1px solid var(--cos-line)' }}>
                  <div>
                    <strong>{d.domain}</strong>
                    <div style={{ fontSize: 12, color: 'var(--cos-muted)' }}>{d.verificationToken}</div>
                  </div>
                  {d.verifiedAt ? (
                    <StatusBadge label="Verified" tone="success" />
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={async () => {
                        await apiFetch(`/saas/domains/${d.id}/verify`, { method: 'POST' });
                        notify(`Verified ${d.domain}`);
                        await loadAll();
                      }}
                    >
                      Verify DNS
                    </Button>
                  )}
                </div>
              ))}
            </form>

            <form
              className="cos-card"
              style={{ display: 'grid', gap: 12 }}
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/saas/branding', {
                  method: 'PUT',
                  body: JSON.stringify({
                    portalTitle,
                    primaryHex,
                    accentHex: '#F2A900',
                  }),
                });
                notify('Saved white-label branding');
              }}
            >
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Palette size={18} aria-hidden="true" /> White-Label Branding
              </h3>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>Portal Title</span>
                <input required value={portalTitle} onChange={(e) => setPortalTitle(e.target.value)} className="cos-input" />
              </label>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>Primary Brand Color Hex</span>
                <input required value={primaryHex} onChange={(e) => setPrimaryHex(e.target.value)} className="cos-input" />
              </label>
              <Button type="submit" variant="primary">Save Branding</Button>
            </form>
          </div>
        ) : null}

        {tab === 'support' ? (
          <div style={{ display: 'grid', gap: 16 }}>
            <form
              className="cos-card"
              style={{ display: 'grid', gap: 10 }}
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/support/tickets', {
                  method: 'POST',
                  body: JSON.stringify({
                    subject: ticketSubject,
                    description: ticketDesc,
                    severity: 'P2',
                  }),
                });
                setTicketSubject('');
                setTicketDesc('');
                notify('Support ticket logged with SLA timer');
                await loadAll();
              }}
            >
              <h3 style={{ margin: 0 }}>Open Support Ticket</h3>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>Subject</span>
                <input required value={ticketSubject} onChange={(e) => setTicketSubject(e.target.value)} className="cos-input" />
              </label>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>Description</span>
                <textarea required rows={3} value={ticketDesc} onChange={(e) => setTicketDesc(e.target.value)} className="cos-input" />
              </label>
              <Button type="submit" variant="primary">Submit Ticket</Button>
            </form>

            <section className="cos-card" aria-label="Ticket History">
              <PageHeader title="Support Tickets" />
              <DataTable caption="Organization support tickets" columns={ticketCols} rows={tickets} />
            </section>
          </div>
        ) : null}
      </AppShell>
      <ToastLiveRegion message={toast} />
    </>
  );
}
