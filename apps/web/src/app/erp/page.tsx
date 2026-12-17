'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckSquare,
  Home,
  IndianRupee,
  Mail,
  Plus,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatInrFromPaise, type SupportedLocale } from '@campusos/contracts';
import {
  AppShell,
  BulkActionBar,
  Button,
  CommandSearch,
  ConfirmDialog,
  DataTable,
  FilterBar,
  KpiStrip,
  OfflineSyncIndicator,
  PageHeader,
  SideDrawer,
  StatusBadge,
  StepperWizard,
  TenantSwitcher,
  ToastLiveRegion,
  type DataColumn,
  type SyncState,
} from '@campusos/ui';
import { WEB_TRANSLATIONS } from '../../lib/i18n';

interface SampleStudent {
  id: string;
  name: string;
  section: string;
  admissionNo: string;
  guardian: string;
  status: 'Active' | 'Transfer Pending';
  duesPaise: number;
}

const SAMPLE_STUDENTS: SampleStudent[] = [
  { id: 'STU-1024', name: 'Aarav Rao', section: '6B', admissionNo: 'GVS-2026-1024', guardian: 'Srinivas Rao', status: 'Active', duesPaise: 1250000 },
  { id: 'STU-1025', name: 'Diya Sharma', section: '6B', admissionNo: 'GVS-2026-1025', guardian: 'Ananya Sharma', status: 'Active', duesPaise: 0 },
  { id: 'STU-1026', name: 'Kabir Reddy', section: '6A', admissionNo: 'GVS-2026-1026', guardian: 'Prakash Reddy', status: 'Active', duesPaise: 625000 },
  { id: 'STU-1027', name: 'Meera Khan', section: '7B', admissionNo: 'GVS-2026-1027', guardian: 'Zara Khan', status: 'Transfer Pending', duesPaise: 0 },
  { id: 'STU-1028', name: 'Sana Patel', section: '6B', admissionNo: 'GVS-2026-1028', guardian: 'Rohan Patel', status: 'Active', duesPaise: 1250000 },
];

const ATTENDANCE_ROSTER = [
  'Aarav Rao',
  'Diya Sharma',
  'Kabir Reddy',
  'Meera Khan',
  'Sana Patel',
  'Vihaan Verma',
  'Anika Iyer',
  'Reyansh Nair',
];

export default function ErpPrototypePage() {
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const t = WEB_TRANSLATIONS[locale];

  const [section, setSection] = useState('overview');
  const [campus, setCampus] = useState('krm');
  const [academicYear, setAcademicYear] = useState('2026-27');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<SampleStudent | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Attendance interactive state
  const [attendanceMap, setAttendanceMap] = useState<Record<string, 'present' | 'absent'>>({});
  const [syncState, setSyncState] = useState<SyncState>('synced');

  // Students directory state
  const [studentFilter, setStudentFilter] = useState('');
  const [onlyDues, setOnlyDues] = useState(false);
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());

  // Fee payment 3-step stepper prototype state
  const [payStep, setPayStep] = useState(0);
  const [confirmPayOpen, setConfirmPayOpen] = useState(false);
  const [demoPaid, setDemoPaid] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const markedCount = Object.keys(attendanceMap).length;

  const filteredStudents = useMemo(() => {
    return SAMPLE_STUDENTS.filter((s) => {
      if (onlyDues && s.duesPaise <= 0) return false;
      if (!studentFilter) return true;
      return `${s.name} ${s.section} ${s.admissionNo} ${s.guardian}`
        .toLowerCase()
        .includes(studentFilter.toLowerCase());
    });
  }, [onlyDues, studentFilter]);

  const studentColumns: DataColumn<SampleStudent>[] = [
    { key: 'name', header: 'Student', render: (r) => <strong>{r.name}</strong> },
    { key: 'section', header: 'Class', render: (r) => r.section },
    { key: 'admissionNo', header: 'Admission ID', render: (r) => <code>{r.admissionNo}</code> },
    { key: 'guardian', header: 'Primary Guardian', render: (r) => r.guardian },
    {
      key: 'dues',
      header: 'Term Dues',
      render: (r) =>
        r.duesPaise > 0 ? (
          <StatusBadge label={formatInrFromPaise(r.duesPaise)} tone="warning" />
        ) : (
          <StatusBadge label="Cleared" tone="success" />
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <Button
          variant="secondary"
          onClick={() => {
            setSelectedStudent(r);
            setDrawerOpen(true);
          }}
        >
          View 360
        </Button>
      ),
    },
  ];

  const navItems = [
    { id: 'overview', label: t.overview, icon: <Home size={18} aria-hidden="true" /> },
    { id: 'attendance', label: t.attendance, icon: <CheckSquare size={18} aria-hidden="true" />, badge: `${markedCount}/${ATTENDANCE_ROSTER.length}` },
    { id: 'students', label: t.students, icon: <Users size={18} aria-hidden="true" /> },
    { id: 'fees', label: t.fees, icon: <IndianRupee size={18} aria-hidden="true" /> },
    { id: 'admissions', label: t.admissions, icon: <UserPlus size={18} aria-hidden="true" />, badge: '23' },
    { id: 'communication', label: t.communication, icon: <Mail size={18} aria-hidden="true" /> },
  ];

  return (
    <>
      <AppShell
        workspaceLabel="SCHOOL ERP WORKSPACE"
        contextBanner={`GREEN VALLEY SCHOOL · ${campus === 'krm' ? 'KARIMNAGAR MAIN' : 'HYDERABAD EAST'} · ${academicYear}`}
        navItems={navItems}
        activeNavId={section}
        onNavigate={setSection}
        headerTitle={section === 'overview' ? t.greetingPrincipal : navItems.find((n) => n.id === section)?.label ?? t.overview}
        headerSubtitle={t.prioritiesSub}
        onOpenSearch={() => setSearchOpen(true)}
        footerNote={t.prototypeBanner}
        topControls={
          <div style={{ display: 'grid', gap: 10 }}>
            <TenantSwitcher
              label="Campus"
              value={campus}
              onChange={(val) => {
                setCampus(val);
                showToast(`Switched campus context to ${val.toUpperCase()}`);
              }}
              options={[
                { id: 'krm', label: 'Karimnagar Main' },
                { id: 'hyd', label: 'Hyderabad East' },
              ]}
            />
            <TenantSwitcher
              label="Academic Year"
              value={academicYear}
              onChange={setAcademicYear}
              options={[
                { id: '2026-27', label: '2026–27 (Active)' },
                { id: '2025-26', label: '2025–26 (Archived)' },
              ]}
            />
            <TenantSwitcher
              label="Language / భాష / भाषा"
              value={locale}
              onChange={(val) => setLocale(val as SupportedLocale)}
              options={[
                { id: 'en', label: 'English' },
                { id: 'te', label: 'తెలుగు' },
                { id: 'hi', label: 'हिन्दी' },
              ]}
            />
          </div>
        }
        headerActions={
          <>
            <Link href="/" className="cos-btn cos-btn-secondary">
              All surfaces
            </Link>
            <Button
              variant="primary"
              onClick={() => {
                setSection('attendance');
                showToast('Opened fast attendance marking queue');
              }}
            >
              <Plus size={18} aria-hidden="true" />
              <span>Quick attendance</span>
            </Button>
          </>
        }
      >
        {section === 'overview' ? (
          <div style={{ display: 'grid', gap: 16 }}>
            <KpiStrip
              items={[
                { id: 'stu', label: 'Students (Sample)', value: '1,248', statusText: 'Across 2 campuses', tone: 'success' },
                { id: 'att', label: 'Attendance today', value: '94.8%', statusText: '1,183 present', tone: 'success' },
                { id: 'fee', label: 'Fee collection', value: '₹18.4L', statusText: '₹2.1L overdue', tone: 'warning' },
                { id: 'adm', label: 'Admissions pipeline', value: '86', statusText: '23 assessments pending', tone: 'warning' },
              ]}
            />

            <div className="cos-two-col">
              <section className="cos-card" aria-label="Today's priorities">
                <PageHeader title="Today's priorities" subtitle="Prototype exception queue" />
                <div style={{ display: 'grid', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10, borderBottom: '1px solid var(--cos-line)' }}>
                    <span>Attendance not submitted · Class 6B</span>
                    <Button variant="secondary" onClick={() => setSection('attendance')}>
                      Open roster
                    </Button>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10, borderBottom: '1px solid var(--cos-line)' }}>
                    <span>12 admission applications awaiting review</span>
                    <Button variant="secondary" onClick={() => setSection('admissions')}>
                      Review pipeline
                    </Button>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>3 payment reconciliation exceptions</span>
                    <Button variant="secondary" onClick={() => setSection('fees')}>
                      Inspect ledger
                    </Button>
                  </div>
                </div>
              </section>

              <section className="cos-card" aria-label="Role & security boundary note">
                <PageHeader title="Prototype security posture" />
                <p style={{ margin: '0 0 12px', color: 'var(--cos-muted)' }}>
                  Sample figures are isolated to the browser UI during Phase 0. Real tenant isolation (PostgreSQL RLS),
                  authentication, and payment webhook verification activate sequentially across Phases 1–10.
                </p>
                <OfflineSyncIndicator state={syncState} queuedCount={syncState === 'queued' ? markedCount : 0} />
              </section>
            </div>
          </div>
        ) : null}

        {section === 'attendance' ? (
          <section className="cos-card" aria-label="Rapid class attendance">
            <PageHeader
              title="Class 6B · Rapid Attendance"
              subtitle="Designed for <30s class marking with durable offline queue"
              actions={
                <OfflineSyncIndicator
                  state={syncState}
                  queuedCount={syncState === 'queued' ? markedCount : 0}
                  onRetry={() => {
                    setSyncState('synced');
                    showToast('Prototype offline queue reconciled');
                  }}
                />
              }
            />

            <div style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
              {ATTENDANCE_ROSTER.map((studentName) => {
                const state = attendanceMap[studentName];
                return (
                  <div
                    key={studentName}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      padding: '10px 12px',
                      borderRadius: 14,
                      border: '1px solid var(--cos-line)',
                      background: '#ffffff',
                    }}
                  >
                    <strong>{studentName}</strong>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Button
                        variant={state === 'present' ? 'primary' : 'secondary'}
                        aria-pressed={state === 'present'}
                        onClick={() => {
                          setAttendanceMap((prev) => ({ ...prev, [studentName]: 'present' }));
                          setSyncState('queued');
                        }}
                      >
                        Present
                      </Button>
                      <Button
                        variant={state === 'absent' ? 'danger' : 'secondary'}
                        aria-pressed={state === 'absent'}
                        onClick={() => {
                          setAttendanceMap((prev) => ({ ...prev, [studentName]: 'absent' }));
                          setSyncState('queued');
                        }}
                      >
                        Absent
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <Button
                variant="primary"
                onClick={() => {
                  const next: Record<string, 'present' | 'absent'> = {};
                  for (const name of ATTENDANCE_ROSTER) next[name] = 'present';
                  setAttendanceMap(next);
                  setSyncState('queued');
                  showToast('Marked all 8 sample students present (queued)');
                }}
              >
                {t.markAllPresent}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setAttendanceMap({});
                  setSyncState('synced');
                }}
              >
                {t.reset}
              </Button>
              <span aria-live="polite" style={{ color: 'var(--cos-muted)', fontSize: 14 }}>
                {markedCount} of {ATTENDANCE_ROSTER.length} marked
              </span>
            </div>
          </section>
        ) : null}

        {section === 'students' ? (
          <section className="cos-card" aria-label="Student directory">
            <PageHeader title="Student Directory" subtitle="Search by student, class, admission ID, or guardian" />
            <FilterBar
              searchValue={studentFilter}
              onSearchChange={setStudentFilter}
              searchPlaceholder="Search sample student records..."
              chips={[
                { id: 'dues', label: 'Has overdue fees', active: onlyDues },
              ]}
              onToggleChip={() => setOnlyDues((prev) => !prev)}
            />
            <BulkActionBar
              selectedCount={selectedRowIds.size}
              onClear={() => setSelectedRowIds(new Set())}
              actions={
                <Button
                  variant="gold"
                  onClick={() => {
                    showToast(`Prepared notice draft for ${selectedRowIds.size} selected student(s)`);
                    setSelectedRowIds(new Set());
                  }}
                >
                  Draft guardian notice
                </Button>
              }
            />
            <DataTable
              caption="Sample student directory"
              columns={studentColumns}
              rows={filteredStudents}
              selectedIds={selectedRowIds}
              onToggleSelect={(id) => {
                setSelectedRowIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(id)) next.delete(id);
                  else next.add(id);
                  return next;
                });
              }}
            />
          </section>
        ) : null}

        {section === 'fees' ? (
          <div className="cos-two-col">
            <section className="cos-card" aria-label="Three-step fee payment preview">
              <PageHeader title="Fee Collection · 3-Step Flow" subtitle="Demo simulation only (no gateway connected)" />
              <StepperWizard steps={['Review Dues', 'Select Method', 'Confirm Receipt']} currentStepIndex={payStep} />
              <div style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Aarav Rao · Term 2 Tuition</span>
                  <strong>{formatInrFromPaise(1250000)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Status</span>
                  <StatusBadge label={demoPaid ? 'Simulated Demo Paid' : 'Due'} tone={demoPaid ? 'success' : 'warning'} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {payStep < 2 ? (
                  <Button variant="gold" onClick={() => setPayStep((s) => Math.min(2, s + 1))}>
                    Continue to step {payStep + 2}
                  </Button>
                ) : (
                  <Button variant="primary" onClick={() => setConfirmPayOpen(true)}>
                    Simulate sandbox confirmation
                  </Button>
                )}
                {payStep > 0 ? (
                  <Button variant="secondary" onClick={() => setPayStep((s) => Math.max(0, s - 1))}>
                    Back
                  </Button>
                ) : null}
              </div>
            </section>

            <section className="cos-card" aria-label="Reconciliation posture">
              <PageHeader title="Reconciliation Guardrails" />
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Webhook signature check</span>
                  <StatusBadge label="HMAC + timestamp" tone="success" />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Ledger immutability</span>
                  <StatusBadge label="Append-only + reversals" tone="success" />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Gateway sandbox</span>
                  <StatusBadge label="Scheduled Phase 8" tone="warning" />
                </div>
              </div>
            </section>
          </div>
        ) : null}

        {section === 'admissions' ? (
          <section className="cos-card" aria-label="Admissions pipeline summary">
            <PageHeader title="Admissions Funnel (Phase 4 Target)" />
            <div style={{ display: 'grid', gap: 12 }}>
              {[
                ['New enquiry', '24'],
                ['Application submitted', '31'],
                ['Assessment pending', '23'],
                ['Offer issued', '8'],
                ['Enrolled', '14'],
              ].map(([stage, count]) => (
                <div key={stage} style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 10, borderBottom: '1px solid var(--cos-line)' }}>
                  <span>{stage}</span>
                  <strong>{count}</strong>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {section === 'communication' ? (
          <section className="cos-card" aria-label="Communication adapters status">
            <PageHeader title="Communication Centre (Phase 10 Target)" />
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>SMS DLT Adapter (MSG91 / Gupshup)</span>
                <StatusBadge label="Not connected (Phase 10)" tone="warning" />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>WhatsApp Business Cloud API</span>
                <StatusBadge label="Not connected (Phase 10)" tone="warning" />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Email / Push Fallback Policy</span>
                <StatusBadge label="Contract defined" tone="neutral" />
              </div>
            </div>
          </section>
        ) : null}
      </AppShell>

      <SideDrawer
        open={drawerOpen}
        title={selectedStudent ? `${selectedStudent.name} · Student 360 Preview` : 'Student 360'}
        onClose={() => setDrawerOpen(false)}
      >
        {selectedStudent ? (
          <div style={{ display: 'grid', gap: 12 }}>
            <div>
              <strong>Admission ID:</strong> {selectedStudent.admissionNo}
            </div>
            <div>
              <strong>Class / Section:</strong> {selectedStudent.section}
            </div>
            <div>
              <strong>Primary Guardian:</strong> {selectedStudent.guardian}
            </div>
            <div>
              <strong>Outstanding Dues:</strong> {formatInrFromPaise(selectedStudent.duesPaise)}
            </div>
            <p style={{ color: 'var(--cos-muted)', fontSize: 14 }}>
              Full guardian relationships, custody flags, medical allergy restrictions, and DPDP consent proof will be
              persisted in Phase 5.
            </p>
          </div>
        ) : null}
      </SideDrawer>

      <ConfirmDialog
        open={confirmPayOpen}
        title="Confirm prototype payment simulation"
        impactSummary="This Phase 0 prototype does NOT contact any payment gateway or post real money."
        confirmLabel="Mark simulated demo paid"
        onConfirm={() => {
          setDemoPaid(true);
          setConfirmPayOpen(false);
          showToast('Simulated demo payment recorded in browser state only');
        }}
        onCancel={() => setConfirmPayOpen(false)}
      />

      <CommandSearch
        open={searchOpen}
        query={searchQuery}
        onQueryChange={setSearchQuery}
        onClose={() => setSearchOpen(false)}
        onSelect={(id) => setSection(id)}
        items={navItems.map((n) => ({ id: n.id, label: n.label, category: 'ERP Section' }))}
      />

      <ToastLiveRegion message={toast} />
    </>
  );
}
