'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building, Flag, Shield } from 'lucide-react';
import {
  AppShell,
  EmptyState,
  ErrorRecoveryPanel,
  KpiStrip,
  PageHeader,
  StatusBadge,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface OverviewPayload {
  metrics: {
    totalOrganizations: number;
    activeSubscriptions: number;
    trialSubscriptions: number;
    suspendedSubscriptions: number;
    openIncidents: number;
  };
  organizations: { id: string; name: string; slug: string; status: string }[];
  plans: { code: string; name: string; maxSchools: number; maxCampuses: number }[];
}

export default function SuperAdminPage() {
  const [tab, setTab] = useState('tenants');
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    apiFetch<OverviewPayload>('/super-admin/overview')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Platform admin access denied'));
  }, []);

  return (
    <AppShell
      workspaceLabel="SUPER ADMIN CONTROL PLANE"
      contextBanner="PLATFORM ADMINISTRATION · PHASE 2 LIVE API"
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
        ) : error ? (
          <ErrorRecoveryPanel title="Platform Access Denied" message={error} />
        ) : data ? (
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
              <PageHeader title={tab === 'plans' ? 'Published SaaS Plans' : 'Tenant Organizations'} />
              {tab === 'plans' ? (
                <div style={{ display: 'grid', gap: 10 }}>
                  {data.plans.map((p) => (
                    <div key={p.code} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{p.name} ({p.code})</strong>
                      <span>Max {p.maxSchools} schools / {p.maxCampuses} campuses</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {data.organizations.map((o) => (
                    <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{o.name} ({o.slug})</strong>
                      <StatusBadge label={o.status} tone="success" />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
