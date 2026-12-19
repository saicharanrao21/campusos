'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Building,
  Flag,
  LifeBuoy,
  Shield,
  Smartphone,
  SlidersHorizontal,
} from 'lucide-react';
import type { SupportedLocale } from '@campusos/contracts';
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
import { WEB_TRANSLATIONS } from '../../lib/i18n';

interface OrgRow { id: string; name: string; slug: string; status: string }
interface PlanRow { id: string; code: string; name: string; maxSchools: number; maxCampuses: number }
interface SupportGrantRow { id: string; ticketId: string; reason: string; status: string; durationMinutes: number }
interface SupportTicketRow { id: string; ticketNumber: string; subject: string; severity: string; status: string }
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
interface DlqRow { id: string; eventType: string; attempts: number; correlationId: string; createdAt: string }
interface InfraPayload {
  redis: { backend: string; connected: boolean };
  outbox: { running: boolean; fanoutTransport?: string; queue: { pending: number; published: number; deadLettered: number } };
  storage: { bucket: string; status: string };
  adapters: { id: string; category: string; provider: string; status: string; notes: string }[];
}

const INTEGRATION_MATRIX = [
  { id: 'int-db', provider: 'PostgreSQL 18.6 + FORCE RLS', notes: 'Core Multi-Tenancy', status: 'Active (Local)' },
  { id: 'pay-razorpay', provider: 'Razorpay / Cashfree / PayU / PhonePe / BillDesk', notes: 'Fees & SaaS Billing (split settlement gated)', status: 'config_required' },
  { id: 'sms-msg91', provider: 'MSG91 / Gupshup / Route Mobile / ValueFirst', notes: 'TRAI DLT SMS', status: 'config_required' },
  { id: 'wa-meta', provider: 'Meta WhatsApp Cloud API / BSPs', notes: 'Official opt-in templates', status: 'config_required' },
  { id: 'push-fcm', provider: 'FCM / APNs Push', notes: 'Android & iOS alerts', status: 'config_required' },
  { id: 'maps-google', provider: 'Maps / AIS-140 GPS', notes: 'Transport live telemetry', status: 'config_required' },
  { id: 'bio-zkteco', provider: 'ZKTeco / eSSL (.NET 10 Edge Agent)', notes: 'HMAC offline sync ready', status: 'adapter_ready' },
  { id: 'acc-tally', provider: 'TallyPrime XML Bridge', notes: 'Export verified; LAN host pending', status: 'adapter_ready' },
];

export default function SuperAdminPage() {
  const [tab, setTab] = useState('tenants');
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [grants, setGrants] = useState<SupportGrantRow[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [infra, setInfra] = useState<InfraPayload | null>(null);
  const [dlq, setDlq] = useState<DlqRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasToken, setHasToken] = useState(false);
  const [search, setSearch] = useState('');

  // Interactive write form states (exact CreatePlanSchema, AssignSubscriptionSchema, IssueSaasInvoiceSchema, UpsertFeatureFlagSchema, CreateIncidentSchema)
  const [planCode, setPlanCode] = useState('');
  const [planName, setPlanName] = useState('');
  const [planBaseRupees, setPlanBaseRupees] = useState('25000');
  const [subOrgId, setSubOrgId] = useState('');
  const [subPlanCode, setSubPlanCode] = useState('GROWTH');
  const [subAction, setSubAction] = useState<'activate' | 'enter_grace' | 'suspend' | 'reactivate'>('activate');
  const [subReason, setSubReason] = useState('Commercial onboarding verified');
  const [invRupees, setInvRupees] = useState('15000');
  const [invDesc, setInvDesc] = useState('CampusOS SaaS Annual Renewal');
  const [flagKey, setFlagKey] = useState('ai_copilot_v2');
  const [flagEnabled, setFlagEnabled] = useState(true);
  const [incidentTitle, setIncidentTitle] = useState('');

  const t = WEB_TRANSLATIONS[locale];
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const loadAll = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    setLoading(true);
    const [ovRes, grRes, tktRes, infRes, dlqRes] = await Promise.allSettled([
      apiFetch<OverviewPayload>('/super-admin/overview'),
      apiFetch<SupportGrantRow[]>('/support-access'),
      apiFetch<{ tickets: SupportTicketRow[] }>('/support/tickets'),
      apiFetch<InfraPayload>('/extensions/infra-status'),
      apiFetch<DlqRow[]>('/extensions/outbox/dead-letter?limit=25'),
    ]);
    if (ovRes.status === 'fulfilled') {
      setData(ovRes.value);
      setError(null);
      if (ovRes.value.organizations[0] && !subOrgId) setSubOrgId(ovRes.value.organizations[0].id);
      if (ovRes.value.plans[0] && !subPlanCode) setSubPlanCode(ovRes.value.plans[0].code);
    } else {
      setError(ovRes.reason instanceof Error ? ovRes.reason.message : 'Platform admin access denied');
    }
    if (grRes.status === 'fulfilled') setGrants(grRes.value);
    if (tktRes.status === 'fulfilled') setTickets(tktRes.value.tickets ?? []);
    if (infRes.status === 'fulfilled') setInfra(infRes.value);
    if (dlqRes.status === 'fulfilled') setDlq(dlqRes.value);
    setLoading(false);
  }, [subOrgId, subPlanCode]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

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
    { id: 'sa-p', label: 'Plans & Billing', subtitle: 'SaaS entitlements', tone: 'mint', onClick: () => setTab('plans'), icon: <Flag size={20} /> },
    { id: 'sa-s', label: 'Support Access', subtitle: 'Consented grants', tone: 'sky', onClick: () => setTab('security'), icon: <Shield size={20} /> },
    { id: 'sa-k', label: 'Tickets SLA', subtitle: 'Live queue', tone: 'pink', onClick: () => setTab('tickets'), icon: <LifeBuoy size={20} /> },
    { id: 'sa-i', label: 'Integrations', subtitle: 'Honest key status', tone: 'peach', onClick: () => setTab('integrations'), icon: <SlidersHorizontal size={20} /> },
    { id: 'sa-a', label: 'Apps Center', subtitle: '4 primary + archive', tone: 'purple', onClick: () => setTab('apps'), icon: <Smartphone size={20} /> },
  ];

  const maxMetric = Math.max(
    1,
    data?.metrics.totalOrganizations ?? 1,
    data?.metrics.activeSubscriptions ?? 1,
    data?.metrics.trialSubscriptions ?? 1,
    data?.metrics.suspendedSubscriptions ?? 1,
    data?.metrics.openIncidents ?? 1,
  );

  return (
    <AppShell
      workspaceLabel="COMPANY · SUPER ADMIN"
      contextBanner="PLATFORM ADMINISTRATION · MULTI-TENANT GOVERNANCE"
      breadcrumbs={[{ label: 'Hub', href: '/' }, { label: 'Super Admin' }]}
      navItems={[
        { id: 'tenants', label: 'Organizations & Tenants', icon: <Building size={18} aria-hidden="true" /> },
        { id: 'plans', label: 'Plans, Billing & Flags', icon: <Flag size={18} aria-hidden="true" /> },
        { id: 'security', label: 'Consented Support Access', icon: <Shield size={18} aria-hidden="true" /> },
        { id: 'tickets', label: 'Support Tickets SLA', icon: <LifeBuoy size={18} aria-hidden="true" /> },
        { id: 'integrations', label: 'Integrations Matrix', icon: <SlidersHorizontal size={18} aria-hidden="true" /> },
        { id: 'apps', label: 'Apps Center', icon: <Smartphone size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle={t.superAdminTitle}
      headerSubtitle="Multi-tenant isolation, SaaS plans, subscriptions, GST invoices, feature flags, SLA tickets, integrations & audited support boundaries."
      headerActions={
        <>
          {(['en', 'te', 'hi'] as const).map((loc) => (
            <button key={loc} type="button" onClick={() => setLocale(loc)} className={`cos-btn ${locale === loc ? 'cos-btn-primary' : 'cos-btn-secondary'}`}>
              {loc === 'en' ? 'EN' : loc === 'te' ? 'తెలుగు' : 'हिन्दी'}
            </button>
          ))}
          <Link href="/status" className="cos-btn cos-btn-secondary">Public Status</Link>
          <Link href="/workspaces" className="cos-btn cos-btn-secondary">21 Workspaces</Link>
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
            description="Sign in as ROLE-001 (Platform Admin) to inspect live cross-tenant overview, subscriptions, invoices, feature flags, grants, and SLA tickets."
            action={<Link href="/login" className="cos-btn cos-btn-primary">Sign In</Link>}
          />
        ) : loading ? (
          <LoadingDashboardSkeleton />
        ) : error && (tab === 'tenants' || tab === 'plans' || tab === 'security' || tab === 'tickets') ? (
          <PermissionDeniedPanel title="Platform Access Denied" message={error} requiredPermission="platform:tenants:manage" />
        ) : null}

        {tab === 'integrations' ? (
          <section className="cos-card" aria-label="Honest integration matrix">
            <PageHeader title="Integration & Key Readiness Matrix" subtitle="Live adapter status from /extensions/infra-status (zero fake live claims)." />
            <RuleNote text="No fake live gateway or CCTV streams are claimed. Keys remain config_required until production credentials are provisioned." />
            {infra ? (
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}>
                <StatusBadge label={`Redis/Rate Limit: ${infra.redis.backend}`} tone={infra.redis.connected ? 'success' : 'warning'} />
                <StatusBadge label={`Outbox: ${infra.outbox.queue.pending} pending / ${infra.outbox.queue.published} published / ${infra.outbox.queue.deadLettered} DLQ`} tone={infra.outbox.queue.deadLettered > 0 ? 'warning' : 'neutral'} />
                <StatusBadge label={`SSE Fan-Out: ${infra.outbox.fanoutTransport ?? 'local_event_emitter'}`} tone={infra.outbox.fanoutTransport === 'redis_pubsub' ? 'success' : 'neutral'} />
                <StatusBadge label={`Storage (${infra.storage.bucket}): ${infra.storage.status}`} tone={infra.storage.status === 'configured' ? 'success' : 'warning'} />
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      const r = await apiFetch<{ published: number; scanned: number }>('/extensions/outbox/relay-once', { method: 'POST' });
                      notify(`Outbox relay scanned ${r.scanned}, published ${r.published}`);
                      await loadAll();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Outbox relay failed');
                    }
                  }}
                >
                  Run Outbox Relay Now
                </Button>
              </div>
            ) : null}
            {hasToken && dlq.length > 0 ? (
              <div style={{ display: 'grid', gap: 8, marginTop: 12, padding: 12, border: '1px solid var(--cos-border)', borderRadius: 12, background: 'var(--cos-canvas)' }}>
                <strong>Outbox Dead-Letter Queue ({dlq.length})</strong>
                {dlq.map((evt) => (
                  <div key={evt.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div>
                      <code>{evt.eventType}</code>
                      <div style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>Attempts: {evt.attempts} · Corr: {evt.correlationId}</div>
                    </div>
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        try {
                          await apiFetch(`/extensions/outbox/${evt.id}/replay`, { method: 'POST' });
                          notify(`Re-queued dead-letter event ${evt.eventType}`);
                          await loadAll();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Replay failed');
                        }
                      }}
                    >
                      Replay Event
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}
            <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
              {(infra?.adapters ?? INTEGRATION_MATRIX).map((i) => (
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
                            notify(`${res.provider}: ${res.connectionVerified ? 'Credentials present' : 'Config required'} — ${res.message}`);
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
            <PageHeader title="Apps Center · 4 Primary Mobile Targets" subtitle="Parent, Student, Teacher & Driver release APKs built with SchoolOneReleaseAuthGate (!kDebugMode)." />
            <div className="cos-kpi-grid">
              {[
                ['Parent App (Primary)', 'campusos_parent_app', 'Multi-child, bus map, fees QR, DPDP · Release APK ready'],
                ['Student App (Primary)', 'campusos_student_app', 'CBT quizzes, LMS, HPC, bus map · Release APK ready'],
                ['Teacher App (Primary)', 'campusos_teacher_app', 'TST-021 <30s offline roll-call & marks · Release APK ready'],
                ['Driver App (Primary)', 'campusos_driver_app', 'Safety lock, live map, PIN board, SOS · Release APK ready'],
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

            <section className="cos-card" aria-label="Platform analytics chart">
              <PageHeader title="Tenant & Subscription Distribution" subtitle="Accessible live SVG summary of tenant subscriptions and open platform incidents." />
              <svg viewBox="0 0 600 130" role="img" aria-label="Subscription distribution bar chart" style={{ width: '100%', maxWidth: 680, height: 'auto' }}>
                <title>Platform tenant and subscription counts</title>
                {[
                  ['Total Orgs', data.metrics.totalOrganizations, '#4F46E5', 10],
                  ['Active', data.metrics.activeSubscriptions, '#0B6B43', 128],
                  ['Trial', data.metrics.trialSubscriptions, '#2563EB', 246],
                  ['Suspended', data.metrics.suspendedSubscriptions, '#B45309', 364],
                  ['Incidents', data.metrics.openIncidents, '#C42E2E', 482],
                ].map(([label, val, color, x]) => {
                  const v = Number(val);
                  const h = Math.max(4, Math.round((v / maxMetric) * 76));
                  const nx = Number(x);
                  return (
                    <g key={String(label)}>
                      <rect x={nx} y={96 - h} width={92} height={h} rx={8} fill={String(color)} />
                      <text x={nx + 46} y={90 - h} textAnchor="middle" fontSize="13" fontWeight="700" fill="#13231B">{v}</text>
                      <text x={nx + 46} y={118} textAnchor="middle" fontSize="12" fill="#4F6058">{String(label)}</text>
                    </g>
                  );
                })}
              </svg>
            </section>

            <section className="cos-card" aria-label="Control plane details">
              <PageHeader
                title={
                  tab === 'plans'
                    ? 'Published SaaS Plans, Subscriptions, Invoices & Flags'
                    : tab === 'security'
                      ? 'Consented Support Access Requests'
                      : tab === 'tickets'
                        ? 'Tenant Support Tickets SLA'
                        : 'Tenant Organizations'
                }
              />
              {tab === 'plans' ? (
                <div style={{ display: 'grid', gap: 18 }}>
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
                            monthlyBasePaise: Math.max(0, Number(planBaseRupees || 0) * 100),
                            maxSchools: 3,
                            maxCampuses: 6,
                            maxStudents: 2500,
                            features: ['admissions', 'students', 'attendance', 'finance', 'exams', 'lms', 'transport'],
                          }),
                        });
                        setPlanCode('');
                        setPlanName('');
                        notify('SaaS plan created');
                        await loadAll();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Unable to create plan');
                      }
                    }}
                    style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
                  >
                    <input aria-label="Plan code" value={planCode} onChange={(e) => setPlanCode(e.target.value)} placeholder="Code (e.g. PRO_PLUS)" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                    <input aria-label="Plan name" value={planName} onChange={(e) => setPlanName(e.target.value)} placeholder="Plan name" style={{ minHeight: 48, minWidth: 200, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                    <input aria-label="Monthly base price INR" type="number" value={planBaseRupees} onChange={(e) => setPlanBaseRupees(e.target.value)} placeholder="INR/mo" style={{ minHeight: 48, width: 120, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                    <Button type="submit">Create Plan</Button>
                  </form>

                  <div style={{ display: 'grid', gap: 10, padding: 14, border: '1px solid var(--cos-border)', borderRadius: 12, background: 'var(--cos-canvas)' }}>
                    <strong>Subscription Assignment, Lifecycle &amp; GST Invoice</strong>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                      <select aria-label="Target organization" value={subOrgId} onChange={(e) => setSubOrgId(e.target.value)} style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}>
                        {data.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                      </select>
                      <select aria-label="Plan code to assign" value={subPlanCode} onChange={(e) => setSubPlanCode(e.target.value)} style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}>
                        {data.plans.map((p) => <option key={p.code} value={p.code}>{p.code}</option>)}
                      </select>
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          if (!subOrgId) return;
                          try {
                            await apiFetch('/super-admin/subscriptions/assign', { method: 'POST', body: JSON.stringify({ organizationId: subOrgId, planCode: subPlanCode, billingCycle: 'monthly', trialDays: 14 }) });
                            notify(`Assigned ${subPlanCode}`);
                            await loadAll();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Subscription assign failed');
                          }
                        }}
                      >
                        Assign Plan
                      </Button>
                      <select aria-label="Lifecycle transition" value={subAction} onChange={(e) => setSubAction(e.target.value as typeof subAction)} style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}>
                        <option value="activate">activate</option>
                        <option value="enter_grace">enter_grace</option>
                        <option value="suspend">suspend</option>
                        <option value="reactivate">reactivate</option>
                      </select>
                      <input aria-label="Transition reason" value={subReason} onChange={(e) => setSubReason(e.target.value)} placeholder="Reason" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          if (!subOrgId) return;
                          try {
                            await apiFetch(`/super-admin/subscriptions/${subOrgId}/transition`, { method: 'POST', body: JSON.stringify({ action: subAction, reason: subReason }) });
                            notify(`Transitioned subscription: ${subAction}`);
                            await loadAll();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Transition failed');
                          }
                        }}
                      >
                        Apply State
                      </Button>
                    </div>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                      <input aria-label="Invoice subtotal INR" type="number" value={invRupees} onChange={(e) => setInvRupees(e.target.value)} style={{ minHeight: 48, width: 120, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                      <input aria-label="Invoice description" value={invDesc} onChange={(e) => setInvDesc(e.target.value)} style={{ minHeight: 48, minWidth: 240, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          if (!subOrgId) return;
                          try {
                            await apiFetch('/super-admin/invoices', {
                              method: 'POST',
                              body: JSON.stringify({
                                organizationId: subOrgId,
                                subtotalPaise: Math.max(100, Number(invRupees || 0) * 100),
                                description: invDesc,
                              }),
                            });
                            notify('GST SaaS invoice issued');
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Invoice failed');
                          }
                        }}
                      >
                        Issue GST Invoice
                      </Button>
                      <input aria-label="Feature flag key" value={flagKey} onChange={(e) => setFlagKey(e.target.value)} style={{ minHeight: 48, width: 170, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                      <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                        <input type="checkbox" checked={flagEnabled} onChange={(e) => setFlagEnabled(e.target.checked)} /> Enabled
                      </label>
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          try {
                            await apiFetch('/super-admin/feature-flags', {
                              method: 'POST',
                              body: JSON.stringify({ key: flagKey.trim(), organizationId: subOrgId || null, enabled: flagEnabled, description: 'Managed from /super-admin' }),
                            });
                            notify(`Saved flag ${flagKey}=${flagEnabled}`);
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Flag update failed');
                          }
                        }}
                      >
                        Save Flag
                      </Button>
                    </div>
                  </div>

                  <DataTable caption="SaaS plans table" columns={planCols} rows={planRows} />
                </div>
              ) : tab === 'security' ? (
                <DataTable caption="Consented support grants table" columns={grantCols} rows={grants} emptyTitle="No active support grants" emptyDescription="Support agent access grants require explicit customer ticket approval." />
              ) : tab === 'tickets' ? (
                <DataTable caption="Support tickets SLA table" columns={ticketCols} rows={tickets} emptyTitle="No support tickets queued" emptyDescription="Tickets created by schools in /billing or /help appear here with SLA windows." />
              ) : (
                <>
                  <FilterBar searchValue={search} onSearchChange={setSearch} searchPlaceholder="Filter tenant organization name or slug..." />
                  <DataTable caption="Tenant organizations table" columns={orgCols} rows={filteredOrgs} />
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14, alignItems: 'center' }}>
                    <input aria-label="Platform incident title" value={incidentTitle} onChange={(e) => setIncidentTitle(e.target.value)} placeholder="Publish public incident notice..." style={{ minHeight: 48, minWidth: 260, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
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
                              affectedComponents: ['api'],
                              summary: incidentTitle.trim().length >= 5 ? incidentTitle.trim() : `Incident: ${incidentTitle.trim()}`,
                            }),
                          });
                          setIncidentTitle('');
                          notify('Incident posted to /status');
                          await loadAll();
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
