'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Building,
  Flag,
  LifeBuoy,
  Shield,
  Smartphone,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AppShell,
  Button,
  DataTable,
  EmptyState,
  FilterBar,
  HeroBanner,
  KpiStrip,
  LoadingDashboardSkeleton,
  PageHeader,
  PermissionDeniedPanel,
  QuickAccessGrid,
  RuleNote,
  StatusBadge,
  ToastLiveRegion,
  type DataColumn,
  type QuickAccessTileItem,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface OrgRow {
  id: string;
  name: string;
  slug: string;
  status: string;
}

interface PlanRow {
  id: string;
  code: string;
  name: string;
  maxSchools: number;
  maxCampuses: number;
}

interface SupportGrantRow {
  id: string;
  ticketId: string;
  reason: string;
  status: string;
  durationMinutes: number;
}

interface SupportTicketRow {
  id: string;
  ticketNumber: string;
  subject: string;
  severity: string;
  status: string;
}

interface OverviewPayload {
  metrics: {
    totalOrganizations: number;
    activeSubscriptions: number;
    trialSubscriptions: number;
    suspendedSubscriptions: number;
    openIncidents: number;
  };
  organizations: OrgRow[];
  plans: { code: string; name: string; maxSchools: number; maxCampuses: number }[];
}

const INTEGRATION_MATRIX = [
  { id: 'int-db', name: 'PostgreSQL 18.6 + FORCE RLS', scope: 'Core Multi-Tenancy', status: 'Active (Local)', tone: 'success' as const },
  { id: 'int-upi', name: 'UPI / Razorpay Gateway (INT-001)', scope: 'Fees & Subscriptions', status: 'Config Required', tone: 'warning' as const },
  { id: 'int-dlt', name: 'TRAI DLT SMS Adapter (INT-002)', scope: 'Alerts & Failover', status: 'Config Required', tone: 'warning' as const },
  { id: 'int-wa', name: 'WhatsApp Business BSP (INT-003)', scope: 'Parent Notices', status: 'Config Required', tone: 'warning' as const },
  { id: 'int-fcm', name: 'FCM / APNs Push (INT-005)', scope: 'Mobile Alerts', status: 'Config Required', tone: 'warning' as const },
  { id: 'int-gps', name: 'Maps / Fleet GPS (INT-006)', scope: 'Transport Live ETA', status: 'Config Required', tone: 'warning' as const },
  { id: 'int-bio', name: 'ZKTeco / eSSL Edge Agent (INT-007)', scope: 'Biometric Sync', status: 'Protocol Ready', tone: 'neutral' as const },
  { id: 'int-tally', name: 'TallyPrime XML Bridge (INT-008)', scope: 'Accounting Export', status: 'Adapter Ready', tone: 'neutral' as const },
  { id: 'int-cctv', name: 'RTSP CCTV / NVR Bridge', scope: 'Campus Security', status: 'Config Required', tone: 'warning' as const },
];

export default function SuperAdminPage() {
  const [tab, setTab] = useState('tenants');
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [grants, setGrants] = useState<SupportGrantRow[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [infra, setInfra] = useState<{
    redis: { backend: string; connected: boolean };
    outbox: { running: boolean; queue: { pending: number; published: number; deadLettered: number } };
    storage: { bucket: string; status: string };
    adapters: { id: string; category: string; provider: string; status: string; notes: string }[];
  } | null>(null);
  const [planCode, setPlanCode] = useState('');
  const [planName, setPlanName] = useState('');
  const [planPriceRupees, setPlanPriceRupees] = useState('25000');
  const [incidentTitle, setIncidentTitle] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasToken, setHasToken] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    setLoading(true);
    Promise.allSettled([
      apiFetch<OverviewPayload>('/super-admin/overview'),
      apiFetch<SupportGrantRow[]>('/support-access'),
      apiFetch<{ tickets: SupportTicketRow[] }>('/support/tickets'),
      apiFetch<{
        redis: { backend: string; connected: boolean };
        outbox: { running: boolean; queue: { pending: number; published: number; deadLettered: number } };
        storage: { bucket: string; status: string };
        adapters: { id: string; category: string; provider: string; status: string; notes: string }[];
      }>('/extensions/infra-status'),
    ])
      .then(([ovRes, grRes, tktRes, infRes]) => {
        if (ovRes.status === 'fulfilled') {
          setData(ovRes.value);
          setError(null);
        } else {
          setError(ovRes.reason instanceof Error ? ovRes.reason.message : 'Platform admin access denied');
        }
        if (grRes.status === 'fulfilled') setGrants(grRes.value);
        if (tktRes.status === 'fulfilled') setTickets(tktRes.value.tickets ?? []);
        if (infRes.status === 'fulfilled') setInfra(infRes.value);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredOrgs = useMemo(() => {
    const list = data?.organizations ?? [];
    if (!search.trim()) return list;
    return list.filter((o) => `${o.name} ${o.slug} ${o.status}`.toLowerCase().includes(search.toLowerCase()));
  }, [data?.organizations, search]);

  const orgCols: DataColumn<OrgRow>[] = [
    { key: 'name', header: 'Organization', render: (r) => <strong>{r.name}</strong> },
    { key: 'slug', header: 'Slug', render: (r) => <code>{r.slug}</code> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge label={r.status} tone={r.status === 'active' ? 'success' : 'warning'} /> },
  ];

  const planRows: PlanRow[] = (data?.plans ?? []).map((p) => ({ id: p.code, ...p }));
  const planCols: DataColumn<PlanRow>[] = [
    { key: 'code', header: 'Code', render: (r) => <code>{r.code}</code> },
    { key: 'name', header: 'Plan Name', render: (r) => <strong>{r.name}</strong> },
    { key: 'schools', header: 'Max Schools', render: (r) => String(r.maxSchools) },
    { key: 'campuses', header: 'Max Campuses', render: (r) => String(r.maxCampuses) },
  ];

  const grantCols: DataColumn<SupportGrantRow>[] = [
    { key: 'ticket', header: 'Ticket ID', render: (r) => <code>{r.ticketId}</code> },
    { key: 'reason', header: 'Reason', render: (r) => r.reason },
    { key: 'duration', header: 'Window', render: (r) => `${r.durationMinutes} min` },
    { key: 'status', header: 'State', render: (r) => <StatusBadge label={r.status} tone={r.status === 'approved' ? 'success' : 'neutral'} /> },
  ];

  const ticketCols: DataColumn<SupportTicketRow>[] = [
    { key: 'num', header: 'Ticket', render: (r) => <code>{r.ticketNumber}</code> },
    { key: 'subject', header: 'Subject', render: (r) => <strong>{r.subject}</strong> },
    { key: 'sev', header: 'Severity', render: (r) => <StatusBadge label={r.severity} tone={r.severity === 'P1' ? 'danger' : 'warning'} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge label={r.status} tone={r.status === 'resolved' ? 'success' : 'neutral'} /> },
  ];

  const quickTiles: QuickAccessTileItem[] = [
    { id: 'sa-t', label: 'Organizations', subtitle: 'Multi-tenant RLS', tone: 'lavender', onClick: () => setTab('tenants'), icon: <Building size={20} /> },
    { id: 'sa-p', label: 'Plans', subtitle: 'SaaS entitlements', tone: 'mint', onClick: () => setTab('plans'), icon: <Flag size={20} /> },
    { id: 'sa-s', label: 'Support Access', subtitle: 'Consented grants', tone: 'sky', onClick: () => setTab('security'), icon: <Shield size={20} /> },
    { id: 'sa-k', label: 'Tickets SLA', subtitle: 'Live queue', tone: 'pink', onClick: () => setTab('tickets'), icon: <LifeBuoy size={20} /> },
    { id: 'sa-i', label: 'Integrations', subtitle: 'Honest key status', tone: 'peach', onClick: () => setTab('integrations'), icon: <SlidersHorizontal size={20} /> },
    { id: 'sa-a', label: 'Apps Center', subtitle: '6 standalone APKs', tone: 'purple', onClick: () => setTab('apps'), icon: <Smartphone size={20} /> },
  ];

  return (
    <AppShell
      workspaceLabel="COMPANY · SUPER ADMIN"
      contextBanner="PLATFORM ADMINISTRATION · MULTI-TENANT GOVERNANCE"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'Super Admin' },
      ]}
      navItems={[
        { id: 'tenants', label: 'Organizations & Tenants', icon: <Building size={18} aria-hidden="true" /> },
        { id: 'plans', label: 'Plans & Entitlements', icon: <Flag size={18} aria-hidden="true" /> },
        { id: 'security', label: 'Consented Support Access', icon: <Shield size={18} aria-hidden="true" /> },
        { id: 'tickets', label: 'Support Tickets SLA', icon: <LifeBuoy size={18} aria-hidden="true" /> },
        { id: 'integrations', label: 'Integrations Matrix', icon: <SlidersHorizontal size={18} aria-hidden="true" /> },
        { id: 'apps', label: 'Apps Center (6 APKs)', icon: <Smartphone size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="CampusOS Platform Console"
      headerSubtitle="Multi-tenant isolation, commercial plans, subscriptions, SLA tickets, integrations & audited support boundaries."
      headerActions={
        <>
          <Link href="/status" className="cos-btn cos-btn-secondary">Public Status</Link>
          <Link href="/erp" className="cos-btn cos-btn-secondary">Admin ERP</Link>
          <Link href="/" className="cos-btn cos-btn-primary">All surfaces</Link>
        </>
      }
    >
      <ToastLiveRegion message={toast} />
      <div style={{ display: 'grid', gap: 16 }}>
        <HeroBanner
          greeting="Platform Operations Cockpit"
          subtitle="Cross-tenant metadata overview with zero unconsented access to school student PII. Standalone company_app is archived here inside Web Super Admin."
          rightTitle="Isolation"
          rightValue="PostgreSQL FORCE RLS"
        />

        <QuickAccessGrid items={quickTiles} ariaLabel="Super Admin quick access" />

        {!hasToken && (tab === 'tenants' || tab === 'plans' || tab === 'security' || tab === 'tickets') ? (
          <EmptyState
            title="Platform Admin Sign-In Required"
            description="Sign in as ROLE-001 (Platform Admin) to inspect live cross-tenant overview, subscriptions, grants, and SLA tickets."
            action={<Link href="/login" className="cos-btn cos-btn-primary">Sign In</Link>}
          />
        ) : loading ? (
          <LoadingDashboardSkeleton />
        ) : error && (tab === 'tenants' || tab === 'plans' || tab === 'security' || tab === 'tickets') ? (
          <PermissionDeniedPanel
            title="Platform Access Denied"
            message={error}
            requiredPermission="platform:tenants:manage"
          />
        ) : null}

        {tab === 'integrations' ? (
          <section className="cos-card" aria-label="Honest integration matrix">
            <PageHeader title="Integration & Key Readiness Matrix" subtitle="Live adapter status from /extensions/infra-status (zero fake live claims)." />
            <RuleNote text="No fake live gateway or CCTV streams are claimed. Keys remain config_required until production credentials are provisioned." />
            {infra ? (
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}>
                <StatusBadge label={`Redis/Rate Limit: ${infra.redis.backend}`} tone={infra.redis.connected ? 'success' : 'warning'} />
                <StatusBadge label={`Outbox: ${infra.outbox.queue.pending} pending / ${infra.outbox.queue.published} published`} tone="neutral" />
                <StatusBadge label={`Storage (${infra.storage.bucket}): ${infra.storage.status}`} tone={infra.storage.status === 'configured' ? 'success' : 'warning'} />
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      const r = await apiFetch<{ published: number; scanned: number }>('/extensions/outbox/relay-once', { method: 'POST' });
                      setToast(`Outbox relay scanned ${r.scanned}, published ${r.published}`);
                      setTimeout(() => setToast(null), 4000);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Outbox relay failed');
                    }
                  }}
                >
                  Run Outbox Relay Now
                </Button>
              </div>
            ) : null}
            <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
              {(infra?.adapters ?? INTEGRATION_MATRIX.map((i) => ({ id: i.id, category: i.scope, provider: i.name, status: i.status, notes: i.scope }))).map((i) => (
                <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', border: '1px solid var(--cos-border)', borderRadius: 12, flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong>{i.provider}</strong>
                    <div style={{ fontSize: 12.5, color: 'var(--cos-text-secondary)' }}>{i.notes}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <StatusBadge
                      label={i.status}
                      tone={i.status === 'live_configured' || i.status === 'Active (Local)' ? 'success' : i.status === 'adapter_ready' ? 'neutral' : 'warning'}
                    />
                    {hasToken && infra ? (
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          try {
                            const res = await apiFetch<{ provider: string; connectionVerified: boolean; message: string }>(`/extensions/adapters/${i.id}/test`, { method: 'POST' });
                            setToast(`${res.provider}: ${res.connectionVerified ? 'Credentials present' : 'Config required'} — ${res.message}`);
                            setTimeout(() => setToast(null), 5000);
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Adapter test failed');
                          }
                        }}
                      >
                        Test Connection
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {tab === 'apps' ? (
          <section className="cos-card" aria-label="Apps center">
            <PageHeader title="Apps Center · 6 Standalone Flutter APKs" subtitle="All 6 native apps share one SchoolOne Material 3 design kit and API repository." />
            <div className="cos-kpi-grid">
              {[
                ['Parent App', 'campusos_parent_app', 'Multi-child, bus map, fees QR, DPDP'],
                ['Student App', 'campusos_student_app', 'CBT quizzes, LMS, HPC, bus map'],
                ['Teacher App', 'campusos_teacher_app', 'TST-021 <30s offline roll-call & marks'],
                ['Driver App', 'campusos_driver_app', 'Safety lock, live map, PIN board, SOS'],
                ['Admin App', 'campusos_admin_app', '9 school office roles w/ RBAC locks'],
                ['Company App', 'campusos_company_app', '5 SaaS roles & tenant control plane'],
              ].map(([name, pkg, desc]) => (
                <article key={pkg} style={{ border: '1px solid var(--cos-border)', borderRadius: 14, padding: 14, background: 'var(--cos-canvas)' }}>
                  <strong>{name}</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--cos-text-secondary)', margin: '4px 0' }}>{desc}</div>
                  <code style={{ fontSize: 11.5 }}>{pkg}</code>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {data && (tab === 'tenants' || tab === 'plans' || tab === 'security' || tab === 'tickets') ? (
          <>
            <KpiStrip
              items={[
                { id: 'orgs', label: 'Organizations', value: String(data.metrics.totalOrganizations), statusText: 'RLS Isolated', tone: 'success' },
                { id: 'act', label: 'Active Plans', value: String(data.metrics.activeSubscriptions), statusText: `${data.metrics.trialSubscriptions} on trial`, tone: 'success' },
                { id: 'sus', label: 'Suspended', value: String(data.metrics.suspendedSubscriptions), statusText: 'Export preserved', tone: data.metrics.suspendedSubscriptions > 0 ? 'warning' : 'success' },
                { id: 'inc', label: 'Open Incidents', value: String(data.metrics.openIncidents), statusText: 'Public status synced', tone: data.metrics.openIncidents > 0 ? 'warning' : 'success' },
              ]}
            />
            <section className="cos-card" aria-label="Control plane details">
              <PageHeader
                title={
                  tab === 'plans'
                    ? 'Published SaaS Plans'
                    : tab === 'security'
                      ? 'Consented Support Access Requests'
                      : tab === 'tickets'
                        ? 'Tenant Support Tickets SLA'
                        : 'Tenant Organizations'
                }
              />
              {tab === 'plans' ? (
                <>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!planCode.trim() || !planName.trim()) return;
                      try {
                        await apiFetch('/super-admin/plans', {
                          method: 'POST',
                          body: JSON.stringify({
                            code: planCode.trim().toUpperCase(),
                            name: planName.trim(),
                            monthlyPricePaise: Math.max(0, Number(planPriceRupees || 0) * 100),
                            maxSchools: 3,
                            maxCampuses: 6,
                            maxStudents: 2500,
                            entitlements: ['admissions', 'students', 'attendance', 'finance', 'exams', 'lms', 'transport'],
                          }),
                        });
                        setPlanCode('');
                        setPlanName('');
                        setToast('SaaS plan created');
                        setTimeout(() => setToast(null), 4000);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Unable to create plan');
                      }
                    }}
                    style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}
                  >
                    <input aria-label="Plan code" value={planCode} onChange={(e) => setPlanCode(e.target.value)} placeholder="Code (e.g. PRO_PLUS)" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                    <input aria-label="Plan name" value={planName} onChange={(e) => setPlanName(e.target.value)} placeholder="Plan name" style={{ minHeight: 48, minWidth: 220, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                    <input aria-label="Monthly price INR" type="number" value={planPriceRupees} onChange={(e) => setPlanPriceRupees(e.target.value)} placeholder="INR/mo" style={{ minHeight: 48, width: 120, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                    <Button type="submit">Create Plan</Button>
                  </form>
                  <DataTable caption="SaaS plans table" columns={planCols} rows={planRows} />
                </>
              ) : tab === 'security' ? (
                <DataTable
                  caption="Consented support grants table"
                  columns={grantCols}
                  rows={grants}
                  emptyTitle="No active support grants"
                  emptyDescription="Support agent access grants require explicit customer ticket approval."
                />
              ) : tab === 'tickets' ? (
                <DataTable
                  caption="Support tickets SLA table"
                  columns={ticketCols}
                  rows={tickets}
                  emptyTitle="No support tickets queued"
                  emptyDescription="Tickets created by schools in /billing or /help appear here with SLA windows."
                />
              ) : (
                <>
                  <FilterBar searchValue={search} onSearchChange={setSearch} searchPlaceholder="Filter tenant organization name or slug..." />
                  <DataTable caption="Tenant organizations table" columns={orgCols} rows={filteredOrgs} />
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14, alignItems: 'center' }}>
                    <input
                      aria-label="Platform incident title"
                      value={incidentTitle}
                      onChange={(e) => setIncidentTitle(e.target.value)}
                      placeholder="Publish public incident notice..."
                      style={{ minHeight: 48, minWidth: 260, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}
                    />
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        if (!incidentTitle.trim()) return;
                        try {
                          await apiFetch('/super-admin/incidents', {
                            method: 'POST',
                            body: JSON.stringify({
                              title: incidentTitle.trim(),
                              severity: 'minor',
                              component: 'api',
                              message: incidentTitle.trim(),
                            }),
                          });
                          setIncidentTitle('');
                          setToast('Incident posted to /status');
                          setTimeout(() => setToast(null), 4000);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Unable to post incident');
                        }
                      }}
                    >
                      Post Incident
                    </Button>
                  </div>
                </>
              )}
            </section>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
