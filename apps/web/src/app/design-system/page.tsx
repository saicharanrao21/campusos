'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  Bus,
  CheckSquare,
  GraduationCap,
  IndianRupee,
  Palette,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  AccessibleDatePicker,
  AlertCard,
  Button,
  ChartWithTable,
  EmptyState,
  ErrorRecoveryPanel,
  EventsCard,
  FieldErrorSummary,
  FormSection,
  HeroBanner,
  LiveBusMapSvg,
  LoadingDashboardSkeleton,
  OfflineBanner,
  OfflineSyncIndicator,
  PermissionDeniedPanel,
  QrBadgeMatrix,
  QuickAccessGrid,
  RuleNote,
  Skeleton,
  StatusBadge,
  UploadDropzone,
} from '@campusos/ui';

export default function DesignSystemPage() {
  const [date, setDate] = useState('2026-12-19');
  const [uploadedFile, setUploadedFile] = useState<string | null>(null);
  const [busProgress, setBusProgress] = useState(0.38);

  return (
    <main style={{ maxWidth: 1160, margin: '0 auto', padding: '28px 20px 56px', display: 'grid', gap: 20 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>CampusOS × SchoolOne Design System</h1>
          <p style={{ margin: '6px 0 0', color: 'var(--cos-text-secondary)' }}>
            WCAG 2.2 AA · 48px touch targets · Gradient #5B4BF5 → #4F46E5 → #3B6CF6 · Canvas #F2F6F3 · 11 Pastel Tile Tones · Offline Vector Map &amp; QR Matrix
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link href="/erp" className="cos-btn cos-btn-primary">Open Admin ERP</Link>
          <Link href="/" className="cos-btn cos-btn-secondary">Back to hub</Link>
        </div>
      </header>

      <HeroBanner
        greeting="Unified Web & Mobile Theme"
        subtitle="Exact visual parity between Next.js Web ERP and all 6 standalone native Flutter Material 3 apps."
        rightTitle="WCAG 2.2 AA"
        rightValue="4.5:1+ Text Contrast"
      />

      <section className="cos-card" aria-label="Pastel quick access tiles">
        <h2 style={{ margin: '0 0 12px', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Palette size={19} color="var(--cos-brand-600)" aria-hidden="true" />
          <span>Pastel Quick Access Tiles</span>
        </h2>
        <QuickAccessGrid
          items={[
            { id: 't1', label: 'Students', subtitle: 'Lavender', tone: 'lavender', icon: <Users size={19} /> },
            { id: 't2', label: 'Attendance', subtitle: 'Mint', tone: 'mint', icon: <CheckSquare size={19} /> },
            { id: 't3', label: 'Fees', subtitle: 'Aqua', tone: 'aqua', icon: <IndianRupee size={19} /> },
            { id: 't4', label: 'Exams', subtitle: 'Yellow', tone: 'yellow', icon: <GraduationCap size={19} /> },
            { id: 't5', label: 'Transport', subtitle: 'Blue', tone: 'blue', icon: <Bus size={19} /> },
            { id: 't6', label: 'Alerts', subtitle: 'Pink', tone: 'pink', icon: <Bell size={19} /> },
            { id: 't7', label: 'Security', subtitle: 'Purple', tone: 'purple', icon: <ShieldCheck size={19} /> },
            { id: 't8', label: 'Admissions', subtitle: 'Peach', tone: 'peach', icon: <Users size={19} /> },
          ]}
        />
      </section>

      <div className="cos-two-col">
        <section className="cos-card" aria-label="Live vector bus map">
          <div className="so-section-head">
            <h2 style={{ margin: 0, fontSize: 17 }}>Offline-Safe Bus Map SVG</h2>
            <Button variant="secondary" onClick={() => setBusProgress((p) => (p >= 0.9 ? 0.2 : Number((p + 0.2).toFixed(2))))}>
              Advance Bus
            </Button>
          </div>
          <LiveBusMapSvg
            busLabel="Bus 12"
            progress={busProgress}
            highlightStopId="ra"
            stops={[
              { id: 'gp', name: 'Green Park', time: '07:05', dx: 0.14, dy: 0.78 },
              { id: 'ra', name: 'Rose Avenue', time: '07:15', dx: 0.34, dy: 0.56 },
              { id: 'cm', name: 'City Mall', time: '07:25', dx: 0.56, dy: 0.44 },
              { id: 'sg', name: 'School Gate', time: '07:50', dx: 0.85, dy: 0.2 },
            ]}
          />
        </section>

        <section className="cos-card" aria-label="QR verification & events" style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <QrBadgeMatrix seed="COS-DESIGN-2026" size={96} label="Signed QR Token" />
            <div style={{ display: 'grid', gap: 8 }}>
              <RuleNote text="Deterministic SVG QR matrix powers Fee GST Receipts, Gate Passes, Student ID Cards, and TC/Bonafide Certificates." />
              <AlertCard
                title="Attention row"
                items={[
                  { id: 'a1', title: 'Exam Publish Gate Ready', subtitle: 'Class 6B Mathematics', badgeLabel: 'Review', tone: 'warning', icon: <GraduationCap size={17} /> },
                ]}
              />
            </div>
          </div>
        </section>
      </div>

      <EventsCard
        events={[
          { id: 'e1', monthShort: 'DEC', dayNumber: '22', weekdayShort: 'Tue', title: 'Parent-Teacher Meeting', timeLabel: '09:30 AM', venue: 'Main Block' },
          { id: 'e2', monthShort: 'DEC', dayNumber: '29', weekdayShort: 'Tue', title: 'Annual Sports Day', timeLabel: '08:00 AM', venue: 'Playground' },
        ]}
      />

      <section className="cos-card" aria-label="Buttons and status badges">
        <h2 style={{ margin: '0 0 12px' }}>Buttons &amp; Semantic Badges</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <Button variant="primary">Primary Action</Button>
          <Button variant="secondary">Secondary Action</Button>
          <Button variant="gold">Attention Highlight</Button>
          <Button variant="danger">Destructive Action</Button>
          <Button variant="secondary" disabledReason="Permission required by role policy">Disabled with Reason</Button>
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
        <h2 style={{ margin: '0 0 12px' }}>Form Controls, Validation &amp; Upload</h2>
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
        unitLabel="Percentage"
        data={[
          { label: 'Karimnagar Main', value: 95, formattedValue: '95%' },
          { label: 'Hyderabad East', value: 92, formattedValue: '92%' },
        ]}
      />

      <OfflineBanner />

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

      <PermissionDeniedPanel requiredPermission="finance:ledger:read" />

      <section className="cos-card" aria-label="Loading skeletons and multilingual scripts">
        <h2 style={{ margin: '0 0 10px' }}>Skeleton &amp; Multilingual Typography (English / తెలుగు / हिन्दी)</h2>
        <LoadingDashboardSkeleton />
        <div style={{ display: 'grid', gap: 8, marginTop: 12, marginBottom: 14 }}>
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
