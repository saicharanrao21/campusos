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
  SideDrawer,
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
interface SchoolRow {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  boardAffiliation: string;
  schoolGroupId?: string | null;
  status: string;
}
interface CampusRow {
  id: string;
  organizationId: string;
  schoolId: string;
  code: string;
  name: string;
  city?: string | null;
  status: string;
}
interface SubscriptionRow {
  id: string;
  organizationId: string;
  planCode: string;
  status: string;
  billingCycle: string;
  trialEndsAt?: string | null;
  currentPeriodEnd?: string | null;
  graceEndsAt?: string | null;
}
interface OverviewPayload {
  metrics: {
    totalOrganizations: number;
    totalSchools?: number;
    totalCampuses?: number;
    activeSubscriptions: number;
    trialSubscriptions: number;
    suspendedSubscriptions: number;
    openIncidents: number;
  };
  organizations: OrgRow[];
  schools?: SchoolRow[];
  campuses?: CampusRow[];
  subscriptions?: SubscriptionRow[];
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
  { id: 'int-db', category: 'core', provider: 'PostgreSQL 18.6 + FORCE RLS (208 tables, 402 FKs)', notes: 'Core Multi-Tenancy · 22 reversible migrations', status: 'Active (Local)' },
  { id: 'int-redis', category: 'core', provider: 'Redis 8.10.1 / Valkey', notes: 'Rate limiting & distributed SSE Pub/Sub fan-out', status: 'Active (Local)' },
  { id: 'int-outbox', category: 'core', provider: 'Transactional Outbox + 16 Domain Consumers', notes: 'Two-phase SKIP LOCKED relay + DLQ replay + idempotency receipts', status: 'Active (Local)' },
  { id: 'pay-razorpay', category: 'payments', provider: 'Razorpay PG', notes: 'Live HTTP v1/orders ready; split settlement gated KYC/RBI', status: 'config_required' },
  { id: 'pay-cashfree', category: 'payments', provider: 'Cashfree Payments', notes: 'Live HTTP pg/orders ready; school fee & SaaS segregated', status: 'config_required' },
  { id: 'pay-others', category: 'payments', provider: 'PayU / PhonePe PG / BillDesk', notes: 'Redirect-form sandbox contracts ready', status: 'config_required' },
  { id: 'sms-msg91', category: 'sms_dlt', provider: 'MSG91 (TRAI DLT)', notes: 'Live HTTP flow v5 ready; DLT entity/templates required', status: 'config_required' },
  { id: 'sms-others', category: 'sms_dlt', provider: 'Gupshup / Route Mobile / ValueFirst', notes: 'DLT catalog entries registered', status: 'config_required' },
  { id: 'wa-meta', category: 'whatsapp', provider: 'Meta WhatsApp Cloud API', notes: 'Live Graph v21.0 template dispatch ready', status: 'config_required' },
  { id: 'wa-others', category: 'whatsapp', provider: 'Gupshup BSP / AiSensy / Interakt', notes: 'Official opt-in BSPs only', status: 'config_required' },
  { id: 'email-ses', category: 'email', provider: 'Amazon SES v2 (AWS SigV4)', notes: 'Zero-dep AWS4-HMAC-SHA256 HTTP send() ready', status: 'config_required' },
  { id: 'email-others', category: 'email', provider: 'SendGrid / Postmark / SMTP Mailpit', notes: 'Live HTTP send() for SendGrid & Postmark', status: 'config_required' },
  { id: 'storage-s3', category: 'storage', provider: 'S3 / MinIO / R2 (AWS SigV4)', notes: 'Tenant-prefixed AWS4-HMAC-SHA256 presigned URLs', status: 'config_required' },
  { id: 'push-fcm', category: 'push', provider: 'Firebase Cloud Messaging (FCM) & APNs', notes: 'Device registration DB & API wired; certs required', status: 'config_required' },
  { id: 'maps-google', category: 'maps_gps', provider: 'Google Maps / Mapbox / HERE / AIS-140', notes: 'Vector route map live; live tiles await key', status: 'config_required' },
  { id: 'bio-zkteco', category: 'biometric', provider: 'ZKTeco / eSSL (.NET 10 Edge Agent)', notes: 'HMAC offline sync API verified; SDK/lab pending', status: 'adapter_ready' },
  { id: 'acc-tally', category: 'accounting', provider: 'TallyPrime XML Bridge', notes: 'Export verified; LAN host pending', status: 'adapter_ready' },
  { id: 'lms-video', category: 'video_lms', provider: 'Google Meet / Microsoft Teams / Zoom', notes: 'Meeting links stored; tenant OAuth keys required', status: 'config_required' },
  { id: 'reg-udise', category: 'regulatory', provider: 'UDISE+ / CBSE / State Board Exports', notes: 'CSV schema exports ready; verify official board spec', status: 'gated_approval' },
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
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);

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

  // Add / Onboard New School form (calls real POST /api/v1/auth/register-org)
  const [obOrgName, setObOrgName] = useState('');
  const [obOrgSlug, setObOrgSlug] = useState('');
  const [obSchoolCode, setObSchoolCode] = useState('MAIN');
  const [obSchoolName, setObSchoolName] = useState('');
  const [obCampusCode, setObCampusCode] = useState('CMP1');
  const [obCampusName, setObCampusName] = useState('Main Campus');
  const [obOwnerName, setObOwnerName] = useState('');
  const [obOwnerEmail, setObOwnerEmail] = useState('');
  const [obPassword, setObPassword] = useState('');
  const [obResult, setObResult] = useState<{ orgName: string; schoolName: string; ownerEmail: string } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const qTab = new URLSearchParams(window.location.search).get('tab');
      if (qTab && ['tenants', 'onboard', 'plans', 'security', 'tickets', 'integrations', 'dlq', 'apps'].includes(qTab)) {
        setTab(qTab);
      }
    }
  }, []);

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
    {
      key: 'actions',
      header: 'Inspect',
      render: (r) => (
        <Button
          variant="secondary"
          onClick={() => setSelectedOrgId(r.id)}
          style={{ minHeight: 36, fontSize: 12.5, padding: '0 12px' }}
        >
          View Details
        </Button>
      ),
    },
  ];

  const selectedOrg = useMemo(
    () => (data?.organizations ?? []).find((o) => o.id === selectedOrgId) ?? null,
    [data?.organizations, selectedOrgId],
  );
  const selectedOrgSchools = useMemo(
    () => (data?.schools ?? []).filter((s) => s.organizationId === selectedOrgId),
    [data?.schools, selectedOrgId],
  );
  const selectedOrgCampuses = useMemo(
    () => (data?.campuses ?? []).filter((c) => c.organizationId === selectedOrgId),
    [data?.campuses, selectedOrgId],
  );
  const selectedOrgSub = useMemo(
    () => (data?.subscriptions ?? []).find((s) => s.organizationId === selectedOrgId) ?? null,
    [data?.subscriptions, selectedOrgId],
  );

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
    { id: 'sa-i', label: 'Adapters & Keys', subtitle: '19+ live/gated', tone: 'peach', onClick: () => setTab('integrations'), icon: <SlidersHorizontal size={20} /> },
    { id: 'sa-s', label: 'Support Access', subtitle: 'Consented grants', tone: 'sky', onClick: () => setTab('security'), icon: <Shield size={20} /> },
    { id: 'sa-k', label: 'Tickets SLA', subtitle: 'Live queue', tone: 'pink', onClick: () => setTab('tickets'), icon: <LifeBuoy size={20} /> },
    { id: 'sa-a', label: 'Apps Center', subtitle: '4 primary APKs', tone: 'purple', onClick: () => setTab('apps'), icon: <Smartphone size={20} /> },
    { id: 'sa-r', label: 'Roles & Groups', subtitle: '39 system + custom', tone: 'blue', href: '/extensions', icon: <Shield size={20} /> },
    { id: 'sa-w', label: 'Role Workspaces', subtitle: '26 dashboards', tone: 'aqua', href: '/workspaces', icon: <Building size={20} /> },
    { id: 'sa-ed', label: 'Biometric & Tally', subtitle: 'Edge sync & exports', tone: 'yellow', href: '/integrations', icon: <SlidersHorizontal size={20} /> },
    { id: 'sa-cp', label: 'Compliance & DR', subtitle: 'DPDP, KMS, restore', tone: 'lime', href: '/compliance', icon: <Shield size={20} /> },
    { id: 'sa-au', label: 'Security & Audit', subtitle: 'MFA & immutable log', tone: 'orange', href: '/security', icon: <Shield size={20} /> },
    { id: 'sa-erp', label: 'School ERP', subtitle: 'Full admin cockpit', tone: 'lavender', href: '/erp', icon: <Building size={20} /> },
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
      shellMode="platform"
      workspaceLabel="SUPER ADMIN · SAAS"
      contextBanner="PLATFORM CONTROL PLANE · MULTI-SCHOOL GOVERNANCE"
      breadcrumbs={[{ label: 'Hub', href: '/' }, { label: 'Super Admin' }]}
      navItems={[
        { id: 'tenants', label: 'All Schools & Tenants', icon: <Building size={18} aria-hidden="true" /> },
        { id: 'onboard', label: 'Add / Onboard School', icon: <Building size={18} aria-hidden="true" /> },
        { id: 'plans', label: 'Plans, Billing & Flags', icon: <Flag size={18} aria-hidden="true" /> },
        { id: 'integrations', label: 'Adapters & Integrations', icon: <SlidersHorizontal size={18} aria-hidden="true" /> },
        { id: 'dlq', label: 'Outbox & DLQ', badge: dlq.length > 0 ? String(dlq.length) : undefined, icon: <SlidersHorizontal size={18} aria-hidden="true" /> },
        { id: 'tickets', label: 'Support Tickets SLA', icon: <LifeBuoy size={18} aria-hidden="true" /> },
        { id: 'security', label: 'Consented Support Access', icon: <Shield size={18} aria-hidden="true" /> },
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
          <Link href="/extensions" className="cos-btn cos-btn-secondary">39 Roles &amp; Groups</Link>
          <Link href="/workspaces" className="cos-btn cos-btn-secondary">26 Workspaces</Link>
          <Link href="/status" className="cos-btn cos-btn-secondary">Public Status</Link>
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

        {tab === 'onboard' ? (
          <section className="cos-card" aria-label="Onboard new school wizard">
            <PageHeader
              title="Add / Onboard New School"
              subtitle="Creates a real isolated Organization, School, Campus, and School Admin owner account inside PostgreSQL (POST /api/v1/auth/register-org)."
            />
            {obResult ? (
              <div style={{ padding: 14, borderRadius: 12, border: '1px solid #0B6B43', background: '#ecfdf5', marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <strong>Onboarded: {obResult.schoolName} ({obResult.orgName})</strong>
                  <div style={{ fontSize: 13 }}>School Admin sign-in: <code>{obResult.ownerEmail}</code></div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Link href="/erp" className="cos-btn cos-btn-primary">Open School Admin ERP →</Link>
                  <Button variant="secondary" onClick={() => setTab('tenants')}>View All Schools</Button>
                </div>
              </div>
            ) : null}
            <form
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                try {
                  const res = await apiFetch<{ organization: { name: string }; school: { name: string } }>('/auth/register-org', {
                    method: 'POST',
                    body: JSON.stringify({
                      organizationName: obOrgName.trim(),
                      organizationSlug: obOrgSlug.trim().toLowerCase(),
                      schoolCode: obSchoolCode.trim().toUpperCase(),
                      schoolName: obSchoolName.trim(),
                      campusCode: obCampusCode.trim().toUpperCase(),
                      campusName: obCampusName.trim(),
                      ownerName: obOwnerName.trim(),
                      ownerEmail: obOwnerEmail.trim(),
                      password: obPassword,
                    }),
                  });
                  setObResult({ orgName: res.organization.name, schoolName: res.school.name, ownerEmail: obOwnerEmail.trim() });
                  notify(`Onboarded ${res.school.name} successfully`);
                  setObOrgName('');
                  setObOrgSlug('');
                  setObSchoolName('');
                  setObOwnerName('');
                  setObOwnerEmail('');
                  setObPassword('');
                  await loadAll();
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Onboarding failed');
                }
              }}
            >
              <input required aria-label="Organization or trust name" value={obOrgName} onChange={(e) => setObOrgName(e.target.value)} placeholder="Trust / Organization Name" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input required aria-label="Organization slug" value={obOrgSlug} onChange={(e) => setObOrgSlug(e.target.value)} placeholder="Slug (e.g. sunrise-trust)" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input required aria-label="School name" value={obSchoolName} onChange={(e) => setObSchoolName(e.target.value)} placeholder="School Name" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input required aria-label="School code" value={obSchoolCode} onChange={(e) => setObSchoolCode(e.target.value)} placeholder="School Code (e.g. SRS)" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input required aria-label="Campus name" value={obCampusName} onChange={(e) => setObCampusName(e.target.value)} placeholder="Main Campus Name" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input required aria-label="Campus code" value={obCampusCode} onChange={(e) => setObCampusCode(e.target.value)} placeholder="Campus Code (e.g. MAIN)" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input required aria-label="School admin full name" value={obOwnerName} onChange={(e) => setObOwnerName(e.target.value)} placeholder="School Admin Full Name" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input required type="email" aria-label="School admin email" value={obOwnerEmail} onChange={(e) => setObOwnerEmail(e.target.value)} placeholder="School Admin Email" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input required minLength={10} type="password" aria-label="Initial strong password" value={obPassword} onChange={(e) => setObPassword(e.target.value)} placeholder="Initial Password (10+ chars)" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Button type="submit">Create School &amp; Provision Admin</Button>
                <Button variant="secondary" onClick={() => setTab('tenants')}>Cancel</Button>
              </div>
            </form>
          </section>
        ) : null}

        {tab === 'dlq' ? (
          <section className="cos-card" aria-label="Outbox relay and dead-letter queue">
            <PageHeader
              title="Outbox Relay & Dead-Letter Queue"
              subtitle="Live transactional outbox monitoring across 16 idempotent domain consumers (event_consumer_receipts)."
              actions={
                hasToken ? (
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
                ) : null
              }
            />
            {infra ? (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                <StatusBadge label={`Redis: ${infra.redis.backend}`} tone={infra.redis.connected ? 'success' : 'warning'} />
                <StatusBadge label={`SSE Fan-Out: ${infra.outbox.fanoutTransport ?? 'local_event_emitter'}`} tone={infra.outbox.fanoutTransport === 'redis_pubsub' ? 'success' : 'neutral'} />
                <StatusBadge label={`Pending: ${infra.outbox.queue.pending}`} tone="neutral" />
                <StatusBadge label={`Published: ${infra.outbox.queue.published}`} tone="success" />
                <StatusBadge label={`Dead-Letter: ${infra.outbox.queue.deadLettered}`} tone={infra.outbox.queue.deadLettered > 0 ? 'warning' : 'success'} />
              </div>
            ) : (
              <RuleNote text="Sign in as Platform Admin (ROLE-001) to inspect live outbox queues and replay dead-letter events." />
            )}
            {dlq.length === 0 ? (
              <EmptyState title="Dead-letter queue is empty" description="All relayed domain events processed cleanly within retry limits." />
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                {dlq.map((evt) => (
                  <div key={evt.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: 12, border: '1px solid var(--cos-border)', borderRadius: 12, flexWrap: 'wrap' }}>
                    <div>
                      <code>{evt.eventType}</code>
                      <div style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>Attempts: {evt.attempts} · Corr: {evt.correlationId}</div>
                    </div>
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        try {
                          await apiFetch(`/extensions/outbox/${evt.id}/replay`, { method: 'POST' });
                          notify(`Re-queued ${evt.eventType}`);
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
            )}
          </section>
        ) : null}

        {tab === 'tenants' ? (
          <section className="cos-card" aria-label="Platform adapters snapshot">
            <PageHeader
              title="Connected Adapters & Infrastructure Snapshot"
              subtitle="Visible directly inside Super Admin overview — open Adapters & Integrations tab for live connection tests and DLQ replay."
              actions={
                <Button variant="secondary" onClick={() => setTab('integrations')}>
                  Open Full Adapters Console
                </Button>
              }
            />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
              {(infra?.adapters ?? INTEGRATION_MATRIX).slice(0, 12).map((a) => (
                <article key={a.id} style={{ border: '1px solid var(--cos-border)', borderRadius: 12, padding: 12, background: 'var(--cos-canvas)', display: 'grid', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: 13.5 }}>{a.provider}</strong>
                    <StatusBadge
                      label={a.status}
                      tone={a.status === 'live_configured' || a.status === 'Active (Local)' ? 'success' : a.status === 'adapter_ready' ? 'neutral' : 'warning'}
                    />
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>{a.notes}</div>
                </article>
              ))}
            </div>
          </section>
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
                { id: 'orgs', label: 'Organizations', value: String(data.metrics.totalOrganizations), statusText: `${data.metrics.totalSchools ?? 0} schools · ${data.metrics.totalCampuses ?? 0} campuses`, tone: 'success' },
                { id: 'act', label: 'Active Plans', value: String(data.metrics.activeSubscriptions), statusText: `${data.metrics.trialSubscriptions} on trial`, tone: 'success' },
                { id: 'sus', label: 'Suspended', value: String(data.metrics.suspendedSubscriptions), statusText: 'Export preserved', tone: data.metrics.suspendedSubscriptions > 0 ? 'warning' : 'success' },
                { id: 'inc', label: 'Open Incidents', value: String(data.metrics.openIncidents), statusText: 'Public status synced', tone: data.metrics.openIncidents > 0 ? 'warning' : 'success' },
              ]}
            />

            {tab === 'tenants' && data.schools && data.schools.length > 0 ? (
              <section className="cos-card" aria-label="All schools hierarchy">
                <PageHeader
                  title={`All Registered Schools (${data.schools.length})`}
                  subtitle="Click Open School ERP to work inside the School Admin portal with full left-bar modules."
                  actions={
                    <Button onClick={() => setTab('onboard')}>+ Add / Onboard School</Button>
                  }
                />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 10 }}>
                  {data.schools.slice(0, 12).map((sch) => {
                    const org = data.organizations.find((o) => o.id === sch.organizationId);
                    const cmpCount = (data.campuses ?? []).filter((c) => c.schoolId === sch.id).length;
                    return (
                      <article key={sch.id} style={{ border: '1px solid var(--cos-border)', borderRadius: 12, padding: 12, background: 'var(--cos-canvas)', display: 'grid', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong>{sch.name}</strong>
                          <StatusBadge label={sch.status} tone={sch.status === 'active' ? 'success' : 'warning'} />
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>
                          {org?.name ?? 'Tenant Org'} · Code: <code>{sch.code}</code> · {sch.boardAffiliation} · {cmpCount} campus{cmpCount === 1 ? '' : 'es'}
                        </div>
                        <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                          <Button
                            onClick={() => setSelectedOrgId(sch.organizationId)}
                            style={{ minHeight: 36, fontSize: 12.5, padding: '0 12px' }}
                          >
                            Tenant Details
                          </Button>
                          <Link href="/erp" className="cos-btn cos-btn-secondary" style={{ minHeight: 36, fontSize: 12.5, padding: '0 12px' }}>
                            School ERP →
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ) : null}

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

      <SideDrawer
        open={Boolean(selectedOrg)}
        title={selectedOrg ? `${selectedOrg.name} — Tenant Profile` : 'Tenant Profile'}
        onClose={() => setSelectedOrgId(null)}
      >
        {selectedOrg ? (
          <div style={{ display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>Organization Slug</div>
                <code>{selectedOrg.slug}</code>
              </div>
              <StatusBadge label={selectedOrg.status} tone={selectedOrg.status === 'active' ? 'success' : 'warning'} />
            </div>

            <div style={{ border: '1px solid var(--cos-border)', borderRadius: 12, padding: 12, background: 'var(--cos-canvas)', display: 'grid', gap: 6 }}>
              <strong>Subscription &amp; Billing State</strong>
              {selectedOrgSub ? (
                <>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <StatusBadge label={selectedOrgSub.planCode} tone="neutral" />
                    <StatusBadge label={selectedOrgSub.status} tone={selectedOrgSub.status === 'active' ? 'success' : 'warning'} />
                    <span style={{ fontSize: 12.5, color: 'var(--cos-text-secondary)' }}>{selectedOrgSub.billingCycle}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--cos-text-secondary)' }}>
                    {selectedOrgSub.currentPeriodEnd ? `Period ends: ${selectedOrgSub.currentPeriodEnd.slice(0, 10)}` : 'Period active'}
                    {selectedOrgSub.trialEndsAt ? ` · Trial ends: ${selectedOrgSub.trialEndsAt.slice(0, 10)}` : ''}
                    {selectedOrgSub.graceEndsAt ? ` · Grace ends: ${selectedOrgSub.graceEndsAt.slice(0, 10)}` : ''}
                  </div>
                </>
              ) : (
                <div style={{ fontSize: 12.5, color: 'var(--cos-text-secondary)' }}>
                  No subscription assigned yet. Use Assign Plan below to provision entitlements.
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              <strong>Schools &amp; Campuses ({selectedOrgSchools.length} school{selectedOrgSchools.length === 1 ? '' : 's'} · {selectedOrgCampuses.length} campus{selectedOrgCampuses.length === 1 ? '' : 'es'})</strong>
              {selectedOrgSchools.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--cos-text-secondary)' }}>No schools registered under this organization yet.</div>
              ) : (
                selectedOrgSchools.map((sch) => {
                  const childCampuses = selectedOrgCampuses.filter((c) => c.schoolId === sch.id);
                  return (
                    <div key={sch.id} style={{ border: '1px solid var(--cos-border)', borderRadius: 12, padding: 10, display: 'grid', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong>{sch.name}</strong>
                        <StatusBadge label={sch.code} tone="neutral" />
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>
                        Board: {sch.boardAffiliation} · Status: {sch.status}
                      </div>
                      {childCampuses.length > 0 ? (
                        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--cos-text-primary)' }}>
                          {childCampuses.map((cmp) => (
                            <li key={cmp.id}>
                              {cmp.name} (<code>{cmp.code}</code>{cmp.city ? ` · ${cmp.city}` : ''})
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <div style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>No campuses linked.</div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              <strong>Quick Commercial Actions</strong>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button
                  onClick={() => {
                    setSubOrgId(selectedOrg.id);
                    setTab('plans');
                    setSelectedOrgId(null);
                  }}
                >
                  Assign Plan / Transition
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSubOrgId(selectedOrg.id);
                    setTab('plans');
                    setSelectedOrgId(null);
                  }}
                >
                  Issue GST Invoice
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setTab('security');
                    setSelectedOrgId(null);
                  }}
                >
                  Support Access Grants
                </Button>
              </div>
            </div>

            <RuleNote text="Tenant PII Isolation: Platform Admin (ROLE-001) manages commercial subscriptions, plans, feature flags, and incidents. Viewing student, parent, medical, or fee ledger records inside a school requires a School Admin session or an explicitly approved, time-bound Support Access Grant." />
          </div>
        ) : null}
      </SideDrawer>
    </AppShell>
  );
}
