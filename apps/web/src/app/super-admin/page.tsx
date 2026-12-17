'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Building, Flag, Shield } from 'lucide-react';
import { AppShell, KpiStrip, PageHeader, StatusBadge } from '@campusos/ui';

export default function SuperAdminPage() {
  const [tab, setTab] = useState('tenants');

  return (
    <AppShell
      workspaceLabel="SUPER ADMIN CONTROL PLANE"
      contextBanner="PLATFORM ADMINISTRATION · PHASE 1–2 ARCHITECTURE SHELL"
      navItems={[
        { id: 'tenants', label: 'Organizations & Tenants', icon: <Building size={18} aria-hidden="true" /> },
        { id: 'flags', label: 'Feature Flags & Status', icon: <Flag size={18} aria-hidden="true" /> },
        { id: 'security', label: 'Consented Support Access', icon: <Shield size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="CampusOS Platform Console"
      headerSubtitle="Multi-tenant isolation, plans, entitlements, and audited support boundaries."
      headerActions={
        <Link href="/" className="cos-btn cos-btn-secondary">
          All surfaces
        </Link>
      }
    >
      <div style={{ display: 'grid', gap: 16 }}>
        <KpiStrip
          items={[
            { id: 'rls', label: 'PostgreSQL RLS Mode', value: 'FORCED', statusText: 'Non-superuser app role', tone: 'success' },
            { id: 'roles', label: 'Canonical RBAC Roles', value: '20', statusText: 'ROLE-001 .. ROLE-020', tone: 'success' },
            { id: 'providers', label: 'External Gateways', value: '0 Live', statusText: 'Sandbox phases 8 & 10', tone: 'warning' },
            { id: 'audit', label: 'Audit Table Policy', value: 'Append-Only', statusText: 'DB trigger enforced', tone: 'success' },
          ]}
        />
        <section className="cos-card" aria-label="Control plane view">
          <PageHeader
            title={
              tab === 'tenants'
                ? 'Tenant Provisioning (Activates Phase 1–2)'
                : tab === 'flags'
                  ? 'Feature Flags & Status Page (Activates Phase 2)'
                  : 'Consented Support Impersonation (Activates Phase 1)'
            }
          />
          <p style={{ margin: '0 0 12px', color: 'var(--cos-muted)' }}>
            All platform mutations require MFA, server-side permission checks, and ticket-bound tenant consent for
            impersonation.
          </p>
          <StatusBadge label="Phase 0 Foundation Ready · Phase 1–2 Implementation Next" tone="neutral" />
        </section>
      </div>
    </AppShell>
  );
}
