'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AccessibleDatePicker,
  Button,
  ChartWithTable,
  EmptyState,
  ErrorRecoveryPanel,
  FieldErrorSummary,
  FormSection,
  OfflineSyncIndicator,
  Skeleton,
  StatusBadge,
  UploadDropzone,
} from '@campusos/ui';

export default function DesignSystemPage() {
  const [date, setDate] = useState('2026-12-17');
  const [uploadedFile, setUploadedFile] = useState<string | null>(null);

  return (
    <main style={{ maxWidth: 1120, margin: '0 auto', padding: '32px 20px', display: 'grid', gap: 20 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>CampusOS Design System & Accessibility Verification</h1>
          <p style={{ margin: '6px 0 0', color: 'var(--cos-muted)' }}>
            WCAG 2.2 AA · 48px touch targets · Ink #14213D · Board Green #1F6F5C · Chalk #F7FAF9 · Marigold #F2A900 ·
            Alert #B3261E
          </p>
        </div>
        <Link href="/" className="cos-btn cos-btn-secondary">
          Back to hub
        </Link>
      </header>

      <section className="cos-card" aria-label="Buttons and status badges">
        <h2 style={{ margin: '0 0 12px' }}>Buttons & Semantic Badges</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <Button variant="primary">Primary Action</Button>
          <Button variant="secondary">Secondary Action</Button>
          <Button variant="gold">Marigold Highlight</Button>
          <Button variant="danger">Destructive Action</Button>
          <Button variant="secondary" disabledReason="Permission required in Phase 1">
            Disabled with Reason
          </Button>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <StatusBadge label="Synced / Verified" tone="success" />
          <StatusBadge label="Pending Review" tone="warning" />
          <StatusBadge label="Action Blocked" tone="danger" />
          <OfflineSyncIndicator state="queued" queuedCount={4} />
          <OfflineSyncIndicator state="conflict" queuedCount={1} />
        </div>
      </section>

      <section className="cos-card" aria-label="Forms and inputs">
        <h2 style={{ margin: '0 0 12px' }}>Form Controls, Validation & Upload</h2>
        <FieldErrorSummary errors={['Sample validation summary: Guardian mobile must be E.164 format.']} />
        <FormSection title="Academic Calendar Input" description="Accessible date picker and dropzone">
          <AccessibleDatePicker label="Effective Date" value={date} onChange={setDate} />
          <UploadDropzone
            label={uploadedFile ? `Selected: ${uploadedFile}` : 'Select CSV or XLSX spreadsheet for dry-run'}
            accept=".csv,.xlsx"
            onFilesSelected={(files) => setUploadedFile(files[0]?.name ?? null)}
          />
        </FormSection>
      </section>

      <ChartWithTable
        title="Campus Attendance Rate (Accessible Chart + Table)"
        data={[
          { label: 'Karimnagar Main', value: 95, formattedValue: '95%' },
          { label: 'Hyderabad East', value: 92, formattedValue: '92%' },
        ]}
      />

      <div className="cos-two-col">
        <EmptyState
          title="No failed import rows"
          description="Empty states clearly describe the next available action."
          action={<Link href="/erp" className="cos-btn cos-btn-primary">Open ERP Workspace</Link>}
        />
        <ErrorRecoveryPanel
          message="Simulated recoverable failure with correlation trace ID."
          correlationId="corr-phase0-demo-123"
        />
      </div>

      <section className="cos-card" aria-label="Loading skeletons and multilingual scripts">
        <h2 style={{ margin: '0 0 10px' }}>Skeleton & Multilingual Typography (English / తెలుగు / हिन्दी)</h2>
        <div style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
          <Skeleton height={20} width="60%" />
          <Skeleton height={20} width="85%" />
        </div>
        <p style={{ margin: 0 }}>
          English: Atkinson Hyperlegible · తెలుగు: క్యాంపస్‌ఓఎస్ పాఠశాల నిర్వహణ · हिन्दी: कैंपसओएस विद्यालय संचालन प्रणाली
        </p>
      </section>
    </main>
  );
}
