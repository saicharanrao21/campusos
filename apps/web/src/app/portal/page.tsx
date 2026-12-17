'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CreditCard, FileCheck2, Users } from 'lucide-react';
import { formatInrFromPaise } from '@campusos/contracts';
import { AppShell, PageHeader, StatusBadge, TenantSwitcher, Timeline } from '@campusos/ui';

export default function PortalPage() {
  const [tab, setTab] = useState('family');
  const [childId, setChildId] = useState('aarav');

  const childSummary =
    childId === 'aarav'
      ? { name: 'Aarav Rao', classLabel: 'Class 6B · Karimnagar Main', duePaise: 1250000 }
      : { name: 'Anvi Rao', classLabel: 'Class 3A · Karimnagar Main', duePaise: 0 };

  return (
    <AppShell
      workspaceLabel="PARENT & APPLICANT PORTAL"
      contextBanner="GREEN VALLEY SCHOOL · MULTI-CHILD FAMILY VIEW"
      navItems={[
        { id: 'family', label: 'My Children', icon: <Users size={18} aria-hidden="true" /> },
        { id: 'fees', label: 'Fee Ledger', icon: <CreditCard size={18} aria-hidden="true" /> },
        { id: 'consents', label: 'DPDP Consents', icon: <FileCheck2 size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle={childSummary.name}
      headerSubtitle={childSummary.classLabel}
      topControls={
        <TenantSwitcher
          label="Selected Child"
          value={childId}
          onChange={setChildId}
          options={[
            { id: 'aarav', label: 'Aarav Rao (Class 6B)' },
            { id: 'anvi', label: 'Anvi Rao (Class 3A)' },
          ]}
        />
      }
      headerActions={
        <Link href="/" className="cos-btn cos-btn-secondary">
          All surfaces
        </Link>
      }
    >
      <div className="cos-two-col">
        <section className="cos-card" aria-label="Child summary">
          <PageHeader title="Current Fee & Attendance Summary" />
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <span>Fee Ledger Balance</span>
            <StatusBadge
              label={
                childSummary.duePaise > 0 ? `Due ${formatInrFromPaise(childSummary.duePaise)}` : 'No dues'
              }
              tone={childSummary.duePaise > 0 ? 'warning' : 'success'}
            />
          </div>
          <p style={{ margin: 0, color: 'var(--cos-muted)' }}>
            Wallet displays verified ledger entries only; CampusOS never holds stored customer funds without RBI/legal
            approval.
          </p>
        </section>

        <section className="cos-card" aria-label="Timeline">
          <PageHeader title="Recent Updates (Sample)" />
          <Timeline
            entries={[
              {
                id: 't1',
                timestamp: 'Today, 09:05 AM',
                title: 'Morning attendance marked present',
                detail: 'Recorded by Class Teacher · Section attendance synced',
              },
              {
                id: 't2',
                timestamp: 'Yesterday, 04:15 PM',
                title: 'Purpose-specific transport alert consent active',
                detail: 'DPDP Consent Notice v1.0 · Guardian verified',
              },
            ]}
          />
        </section>
      </div>
    </AppShell>
  );
}
