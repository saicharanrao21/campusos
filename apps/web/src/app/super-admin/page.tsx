'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Building, Flag, Shield } from 'lucide-react';
import {
  AppShell,
  DataTable,
  EmptyState,
  FilterBar,
  HeroBanner,
  KpiStrip,
  LoadingDashboardSkeleton,
  PageHeader,
  PermissionDeniedPanel,
  StatusBadge,
  type DataColumn,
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

export default function SuperAdminPage() {
  const [tab, setTab] = useState('tenants');
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [grants, setGrants] = useState<SupportGrantRow[]>([]);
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
    ])
      .then(([ovRes, grRes]) => {
        if (ovRes.status === 'fulfilled') {
          setData(ovRes.value);
          setError(null);
        } else {
          setError(ovRes.reason instanceof Error ? ovRes.reason.message : 'Platform admin access denied');
        }
        if (grRes.status === 'fulfilled') {
          setGrants(grRes.value);
        }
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
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge label={r.status} tone={r.status === 'active' ? 'success' : 'warning'} />,
    },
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

  return (
    <AppShell
      workspaceLabel="SUPER ADMIN CONTROL PLANE"
      contextBanner="PLATFORM ADMINISTRATION · MULTI-TENANT GOVERNANCE"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'Super Admin' },
      ]}
      navItems={[
        { id: 'tenants', label: 'Organizations & Tenants', icon: <Building size={18} aria-hidden="true" /> },
        { id: 'plans', label: 'Plans & Entitlements', icon: <Flag size={18} aria-hidden="true" /> },
        { id: 'security', label: 'Consented Support Access', icon: <Shield size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="CampusOS Platform Console"
      headerSubtitle="Multi-tenant isolation, commercial plans, subscriptions, and audited support boundaries."
      headerActions={
        <>
          <Link href="/status" className="cos-btn cos-btn-secondary">Public Status</Link>
          <Link href="/" className="cos-btn cos-btn-secondary">All surfaces</Link>
        </>
      }
    >
      <div style={{ display: 'grid', gap: 16 }}>
        {!hasToken ? (
          <EmptyState
            title="Platform Admin Sign-In Required"
            description="Sign in as ROLE-001 (Platform Admin) to inspect cross-tenant overview and commercial subscriptions."
            action={<Link href="/login" className="cos-btn cos-btn-primary">Sign In</Link>}
          />
        ) : loading ? (
          <LoadingDashboardSkeleton />
        ) : error ? (
          <PermissionDeniedPanel
            title="Platform Access Denied"
            message={error}
            requiredPermission="platform:tenants:manage"
          />
        ) : data ? (
          <>
            <HeroBanner
              greeting="Platform Operations Cockpit"
              subtitle="Cross-tenant metadata overview with zero unconsented access to school student PII."
              rightTitle="Isolation"
              rightValue="PostgreSQL FORCE RLS"
            />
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
                      : 'Tenant Organizations'
                }
              />
              {tab === 'plans' ? (
                <DataTable caption="SaaS plans table" columns={planCols} rows={planRows} />
              ) : tab === 'security' ? (
                <DataTable
                  caption="Consented support grants table"
                  columns={grantCols}
                  rows={grants}
                  emptyTitle="No active support grants"
                  emptyDescription="Support agent access grants require explicit customer ticket approval."
                />
              ) : (
                <>
                  <FilterBar searchValue={search} onSearchChange={setSearch} searchPlaceholder="Filter tenant organization name or slug..." />
                  <DataTable caption="Tenant organizations table" columns={orgCols} rows={filteredOrgs} />
                </>
              )}
            </section>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
