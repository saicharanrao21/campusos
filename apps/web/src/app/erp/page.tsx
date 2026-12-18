'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CheckSquare,
  GraduationCap,
  Home,
  IndianRupee,
  Mail,
  Plus,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatInrFromPaise, type SupportedLocale } from '@campusos/contracts';
import {
  AppShell,
  BulkActionBar,
  Button,
  ChartWithTable,
  CommandSearch,
  ConfirmDialog,
  DataTable,
  FilterBar,
  HeroBanner,
  KpiStrip,
  LoadingDashboardSkeleton,
  OfflineBanner,
  OfflineSyncIndicator,
  PageHeader,
  PermissionDeniedPanel,
  SideDrawer,
  StatusBadge,
  StepperWizard,
  TenantSwitcher,
  ToastLiveRegion,
  type DataColumn,
  type SyncState,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';
import { WEB_TRANSLATIONS } from '../../lib/i18n';

interface StudentRow {
  id: string;
  name: string;
  section: string;
  admissionNo: string;
  guardian: string;
  status: string;
  duesPaise: number;
}

const PREVIEW_STUDENTS: StudentRow[] = [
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

interface LiveDashboardState {
  schoolName: string;
  campuses: { id: string; code: string; name: string }[];
  academicYears: { id: string; name: string; isActive: boolean }[];
  sectionsCount: number;
  students: StudentRow[];
  employeesCount: number | null;
  attendanceRatePct: number;
  presentCount: number;
  feeCollectedPaise: number | null;
  feeDuePaise: number | null;
  admissionsEnquiries: number;
  admissionsApplications: number;
  admissionsEnrolled: number;
  overdueInvoicesCount: number;
  recentAudit: { id: string; action: string; entityType: string; occurredAt: string }[];
  restrictedFinance: boolean;
}

export default function ErpDashboardPage() {
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const t = WEB_TRANSLATIONS[locale];

  const [section, setSection] = useState('overview');
  const [campus, setCampus] = useState('krm');
  const [academicYear, setAcademicYear] = useState('2026-27');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<StudentRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [hasToken, setHasToken] = useState(false);
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveData, setLiveData] = useState<LiveDashboardState | null>(null);

  // Rapid attendance & sandbox interactive states
  const [attendanceMap, setAttendanceMap] = useState<Record<string, 'present' | 'absent'>>({});
  const [syncState, setSyncState] = useState<SyncState>('synced');
  const [studentFilter, setStudentFilter] = useState('');
  const [onlyDues, setOnlyDues] = useState(false);
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());
  const [payStep, setPayStep] = useState(0);
  const [confirmPayOpen, setConfirmPayOpen] = useState(false);
  const [demoPaid, setDemoPaid] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadLiveDashboard = useCallback(async () => {
    if (!getStoredTokens().accessToken) {
      setHasToken(false);
      setLiveData(null);
      return;
    }
    setHasToken(true);
    setLoadingLive(true);
    try {
      const [setupRes, stuRes, finRes, anlRes, admRes, audRes, hrRes] = await Promise.allSettled([
        apiFetch<{
          schools: { id: string; name: string }[];
          campuses: { id: string; code: string; name: string }[];
          academicYears: { id: string; name: string; isActive: boolean }[];
          sections: { id: string }[];
        }>('/setup/overview'),
        apiFetch<{
          students: { id: string; admissionNumber: string; firstName: string; lastName: string; status: string }[];
        }>('/students/overview'),
        apiFetch<{
          invoices: { studentId: string; balanceDuePaise: number; status: string }[];
        }>('/finance/overview'),
        apiFetch<{
          attendanceSummary: { attendanceRatePct: number; presentCount: number };
          admissionsFunnel: { enquiries: number; applications: number; enrolled: number };
          feeAnalytics: { collectedPaise: number; balanceDuePaise: number; overdueCount: number };
        }>('/analytics/overview'),
        apiFetch<{
          enquiries: { id: string }[];
          applications: { id: string }[];
        }>('/admissions/overview'),
        apiFetch<{
          events: { id: string; action: string; entityType: string; occurredAt: string }[];
        }>('/audit/events?limit=6'),
        apiFetch<{
          employees: { id: string }[];
        }>('/hr/overview'),
      ]);

      const setup = setupRes.status === 'fulfilled' ? setupRes.value : null;
      const stu = stuRes.status === 'fulfilled' ? stuRes.value : null;
      const fin = finRes.status === 'fulfilled' ? finRes.value : null;
      const anl = anlRes.status === 'fulfilled' ? anlRes.value : null;
      const adm = admRes.status === 'fulfilled' ? admRes.value : null;
      const aud = audRes.status === 'fulfilled' ? audRes.value : null;
      const hr = hrRes.status === 'fulfilled' ? hrRes.value : null;

      const duesByStudent = new Map<string, number>();
      if (fin) {
        for (const inv of fin.invoices) {
          duesByStudent.set(inv.studentId, (duesByStudent.get(inv.studentId) ?? 0) + inv.balanceDuePaise);
        }
      }

      const mappedStudents: StudentRow[] = (stu?.students ?? []).map((s) => ({
        id: s.id,
        name: `${s.firstName} ${s.lastName}`,
        section: 'Enrolled',
        admissionNo: s.admissionNumber,
        guardian: 'Verified Guardian',
        status: s.status,
        duesPaise: duesByStudent.get(s.id) ?? 0,
      }));

      if (setup?.campuses[0]) setCampus(setup.campuses[0].id);
      if (setup?.academicYears[0]) setAcademicYear(setup.academicYears[0].name);

      setLiveData({
        schoolName: setup?.schools[0]?.name ?? 'CampusOS School',
        campuses: setup?.campuses ?? [],
        academicYears: setup?.academicYears ?? [],
        sectionsCount: setup?.sections.length ?? 0,
        students: mappedStudents,
        employeesCount: hr ? hr.employees.length : null,
        attendanceRatePct: anl?.attendanceSummary.attendanceRatePct ?? 100,
        presentCount: anl?.attendanceSummary.presentCount ?? 0,
        feeCollectedPaise: anl ? anl.feeAnalytics.collectedPaise : null,
        feeDuePaise: anl ? anl.feeAnalytics.balanceDuePaise : null,
        admissionsEnquiries: adm?.enquiries.length ?? anl?.admissionsFunnel.enquiries ?? 0,
        admissionsApplications: adm?.applications.length ?? anl?.admissionsFunnel.applications ?? 0,
        admissionsEnrolled: anl?.admissionsFunnel.enrolled ?? mappedStudents.length,
        overdueInvoicesCount: anl?.feeAnalytics.overdueCount ?? 0,
        recentAudit: aud?.events ?? [],
        restrictedFinance: finRes.status === 'rejected',
      });
    } finally {
      setLoadingLive(false);
    }
  }, []);

  useEffect(() => {
    void loadLiveDashboard();
  }, [loadLiveDashboard]);

  const markedCount = Object.keys(attendanceMap).length;
  const activeRosterStudents = hasToken && liveData ? liveData.students : PREVIEW_STUDENTS;

  const filteredStudents = useMemo(() => {
    return activeRosterStudents.filter((s) => {
      if (onlyDues && s.duesPaise <= 0) return false;
      if (!studentFilter) return true;
      return `${s.name} ${s.section} ${s.admissionNo} ${s.guardian}`
        .toLowerCase()
        .includes(studentFilter.toLowerCase());
    });
  }, [activeRosterStudents, onlyDues, studentFilter]);

  const studentColumns: DataColumn<StudentRow>[] = [
    { key: 'name', header: 'Student', render: (r) => <strong>{r.name}</strong> },
    { key: 'section', header: 'Class / Status', render: (r) => r.section },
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
    {
      id: 'attendance',
      label: t.attendance,
      icon: <CheckSquare size={18} aria-hidden="true" />,
      badge: `${markedCount}/${ATTENDANCE_ROSTER.length}`,
    },
    { id: 'students', label: t.students, icon: <Users size={18} aria-hidden="true" /> },
    { id: 'fees', label: t.fees, icon: <IndianRupee size={18} aria-hidden="true" /> },
    {
      id: 'admissions',
      label: t.admissions,
      icon: <UserPlus size={18} aria-hidden="true" />,
      badge: hasToken && liveData ? String(liveData.admissionsApplications) : '23',
    },
    { id: 'communication', label: t.communication, icon: <Mail size={18} aria-hidden="true" /> },
  ];

  const activeCampusLabel =
    hasToken && liveData?.campuses.find((c) => c.id === campus)?.name
      ? liveData.campuses.find((c) => c.id === campus)!.name
      : campus === 'hyd'
        ? 'HYDERABAD EAST'
        : 'KARIMNAGAR MAIN';

  return (
    <>
      <AppShell
        workspaceLabel={hasToken ? 'SCHOOL ERP · LIVE DATA' : 'SCHOOL ERP WORKSPACE'}
        contextBanner={`${hasToken && liveData ? liveData.schoolName.toUpperCase() : 'GREEN VALLEY SCHOOL'} · ${activeCampusLabel.toUpperCase()} · ${academicYear}`}
        breadcrumbs={[
          { label: 'Hub', href: '/' },
          { label: 'ERP Dashboard' },
        ]}
        navItems={navItems}
        activeNavId={section}
        onNavigate={setSection}
        headerTitle={
          section === 'overview'
            ? t.greetingPrincipal
            : navItems.find((n) => n.id === section)?.label ?? t.overview
        }
        headerSubtitle={t.prioritiesSub}
        onOpenSearch={() => setSearchOpen(true)}
        footerNote={
          hasToken
            ? 'Connected to PostgreSQL 18.6 live APIs with role-scoped RLS.'
            : t.prototypeBanner
        }
        topControls={
          <div style={{ display: 'grid', gap: 10 }}>
            <TenantSwitcher
              label="Campus"
              value={campus}
              onChange={(val) => {
                setCampus(val);
                showToast(`Switched campus context`);
              }}
              options={
                hasToken && liveData && liveData.campuses.length > 0
                  ? liveData.campuses.map((c) => ({ id: c.id, label: c.name }))
                  : [
                      { id: 'krm', label: 'Karimnagar Main' },
                      { id: 'hyd', label: 'Hyderabad East' },
                    ]
              }
            />
            <TenantSwitcher
              label="Academic Year"
              value={academicYear}
              onChange={setAcademicYear}
              options={
                hasToken && liveData && liveData.academicYears.length > 0
                  ? liveData.academicYears.map((y) => ({ id: y.name, label: `${y.name}${y.isActive ? ' (Active)' : ''}` }))
                  : [
                      { id: '2026-27', label: '2026–27 (Active)' },
                      { id: '2025-26', label: '2025–26 (Archived)' },
                    ]
              }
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
            {!hasToken ? (
              <Link href="/login" className="cos-btn cos-btn-secondary">
                Sign In for Live Data
              </Link>
            ) : null}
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
        {!hasToken ? (
          <OfflineBanner message="Preview Sandbox Mode: Sign in at /login to load your live multi-tenant PostgreSQL school data." />
        ) : null}

        {loadingLive ? <LoadingDashboardSkeleton /> : null}

        {!loadingLive && section === 'overview' ? (
          <div style={{ display: 'grid', gap: 16 }}>
            <HeroBanner
              greeting={t.greetingPrincipal}
              subtitle={
                hasToken && liveData
                  ? `Live operational cockpit for ${liveData.schoolName}. Permissions & tenant RLS active.`
                  : t.prioritiesSub
              }
              rightTitle="Academic Year"
              rightValue={`${academicYear} · ${hasToken ? 'Live DB' : 'Preview'}`}
            />

            <KpiStrip
              items={[
                {
                  id: 'stu',
                  label: hasToken ? 'Total Students' : 'Students (Sample)',
                  value: hasToken && liveData ? String(liveData.students.length) : '1,248',
                  statusText: hasToken && liveData ? `${liveData.campuses.length} campus(es)` : 'Across 2 campuses',
                  tone: 'success',
                  icon: <Users size={18} aria-hidden="true" />,
                },
                {
                  id: 'stf',
                  label: hasToken ? 'Staff Roster' : 'Teaching Staff',
                  value:
                    hasToken && liveData
                      ? liveData.employeesCount !== null
                        ? String(liveData.employeesCount)
                        : 'Role-Gated'
                      : '82',
                  statusText:
                    hasToken && liveData?.employeesCount === null ? 'Requires HR scope' : 'Verified staff',
                  tone: hasToken && liveData?.employeesCount === null ? 'neutral' : 'success',
                  icon: <ShieldCheck size={18} aria-hidden="true" />,
                },
                {
                  id: 'sec',
                  label: 'Classes & Sections',
                  value: hasToken && liveData ? String(liveData.sectionsCount) : '42',
                  statusText: 'Structured schedule',
                  tone: 'success',
                  icon: <BookOpen size={18} aria-hidden="true" />,
                },
                {
                  id: 'att',
                  label: 'Attendance Today',
                  value: hasToken && liveData ? `${liveData.attendanceRatePct}%` : '94.8%',
                  statusText: hasToken && liveData ? `${liveData.presentCount} present marks` : '1,183 present',
                  tone: 'success',
                  icon: <CheckSquare size={18} aria-hidden="true" />,
                },
                {
                  id: 'fee',
                  label: 'Fee Collection (AY)',
                  value:
                    hasToken && liveData
                      ? liveData.feeCollectedPaise !== null
                        ? formatInrFromPaise(liveData.feeCollectedPaise)
                        : 'Restricted'
                      : '₹18.4L',
                  statusText:
                    hasToken && liveData
                      ? liveData.overdueInvoicesCount > 0
                        ? `${liveData.overdueInvoicesCount} invoices due`
                        : 'Ledger reconciled'
                      : '₹2.1L overdue',
                  tone:
                    hasToken && liveData && liveData.overdueInvoicesCount === 0
                      ? 'success'
                      : 'warning',
                  icon: <IndianRupee size={18} aria-hidden="true" />,
                },
              ]}
            />

            <div className="cos-three-col">
              <section className="cos-card" aria-label="Today's priorities">
                <PageHeader
                  title="Today's Overview"
                  subtitle={hasToken ? 'Live database queues' : 'Prototype exception queue'}
                />
                <div style={{ display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, borderBottom: '1px solid var(--cos-border)' }}>
                    <span>Daily class attendance</span>
                    <Button variant="secondary" onClick={() => setSection('attendance')}>
                      Open roster
                    </Button>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, borderBottom: '1px solid var(--cos-border)' }}>
                    <span>
                      {hasToken && liveData
                        ? `${liveData.admissionsApplications} active applications`
                        : '12 admission applications awaiting review'}
                    </span>
                    <Button variant="secondary" onClick={() => setSection('admissions')}>
                      Review pipeline
                    </Button>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>
                      {hasToken && liveData
                        ? `${liveData.overdueInvoicesCount} fee due items`
                        : '3 payment reconciliation exceptions'}
                    </span>
                    <Button variant="secondary" onClick={() => setSection('fees')}>
                      Inspect ledger
                    </Button>
                  </div>
                </div>
              </section>

              <ChartWithTable
                title="Admissions & Enrollment Funnel"
                unitLabel={hasToken ? 'Live counts' : 'Sample preview'}
                accentColor="var(--cos-brand-600)"
                data={
                  hasToken && liveData
                    ? [
                        { label: 'Enquiries', value: liveData.admissionsEnquiries, formattedValue: String(liveData.admissionsEnquiries) },
                        { label: 'Applications', value: liveData.admissionsApplications, formattedValue: String(liveData.admissionsApplications) },
                        { label: 'Enrolled', value: liveData.admissionsEnrolled, formattedValue: String(liveData.admissionsEnrolled) },
                      ]
                    : [
                        { label: 'Primary', value: 420, formattedValue: '420' },
                        { label: 'Middle', value: 312, formattedValue: '312' },
                        { label: 'Secondary', value: 286, formattedValue: '286' },
                        { label: 'Senior Sec.', value: 230, formattedValue: '230' },
                      ]
                }
              />

              <section className="cos-card" aria-label="Quick Actions">
                <PageHeader title="Quick Actions" subtitle="Direct module jump shortcuts" />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                  <Link href="/students" className="cos-btn cos-btn-secondary" style={{ fontSize: 13 }}>Add Student</Link>
                  <Link href="/admissions" className="cos-btn cos-btn-secondary" style={{ fontSize: 13 }}>New Admission</Link>
                  <Link href="/finance" className="cos-btn cos-btn-secondary" style={{ fontSize: 13 }}>Collect Fee</Link>
                  <Link href="/attendance" className="cos-btn cos-btn-secondary" style={{ fontSize: 13 }}>Mark Attendance</Link>
                  <Link href="/exams" className="cos-btn cos-btn-secondary" style={{ fontSize: 13 }}>Create Exam</Link>
                  <Link href="/communications" className="cos-btn cos-btn-secondary" style={{ fontSize: 13 }}>Send Message</Link>
                  <Link href="/analytics" className="cos-btn cos-btn-secondary" style={{ fontSize: 13 }}>Generate Report</Link>
                  <Link href="/migration" className="cos-btn cos-btn-secondary" style={{ fontSize: 13 }}>Bulk Import</Link>
                </div>
              </section>
            </div>

            <div className="cos-two-col">
              <section className="cos-card" aria-label="Recent audit activities">
                <PageHeader title="Recent Audit Activities" subtitle={hasToken ? 'Append-only audit trail' : 'Sign in for audit trail'} />
                {hasToken && liveData && liveData.recentAudit.length > 0 ? (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {liveData.recentAudit.map((ev) => (
                      <div key={ev.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--cos-border)' }}>
                        <span><strong>{ev.action}</strong> ({ev.entityType})</span>
                        <span className="cos-tabular" style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>
                          {new Date(ev.occurredAt).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ margin: 0, color: 'var(--cos-text-secondary)' }}>
                    {hasToken ? 'No audit events recorded yet for this scope.' : 'Sample preview mode active; sign in to view live append-only tenant audit logs.'}
                  </p>
                )}
              </section>

              <section className="cos-card" aria-label="Module shortcuts">
                <PageHeader title="Module Shortcuts" subtitle="Open dedicated ERP workflows" />
                <div className="cos-shortcuts-grid">
                  {[
                    { href: '/setup', label: 'Setup' },
                    { href: '/hr', label: 'HR & Payroll' },
                    { href: '/transport', label: 'Transport' },
                    { href: '/operations', label: 'Operations' },
                    { href: '/lms', label: 'LMS' },
                    { href: '/integrations', label: 'Integrations' },
                    { href: '/compliance', label: 'Compliance' },
                    { href: '/billing', label: 'Billing' },
                  ].map((m) => (
                    <Link
                      key={m.href}
                      href={m.href}
                      className="cos-btn cos-btn-secondary"
                      style={{ minHeight: 48, borderRadius: 12, fontSize: 13 }}
                    >
                      <TrendingUp size={15} aria-hidden="true" />
                      <span>{m.label}</span>
                    </Link>
                  ))}
                </div>
              </section>
            </div>
          </div>
        ) : null}

        {!loadingLive && section === 'attendance' ? (
          <section className="cos-card" aria-label="Rapid class attendance">
            <PageHeader
              title="Class 6B · Rapid Attendance"
              subtitle="Designed for <30s class marking with durable offline queue"
              actions={
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <OfflineSyncIndicator
                    state={syncState}
                    queuedCount={syncState === 'queued' ? markedCount : 0}
                    onRetry={() => {
                      setSyncState('synced');
                      showToast('Offline queue reconciled');
                    }}
                  />
                  <Link href="/attendance" className="cos-btn cos-btn-secondary">
                    Open Full Attendance Module
                  </Link>
                </div>
              }
            />

            <div style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
              {ATTENDANCE_ROSTER.map((student) => {
                const status = attendanceMap[student];
                return (
                  <div
                    key={student}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      border: '1px solid var(--cos-border)',
                      borderRadius: 12,
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <strong>{student}</strong>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Button
                        variant={status === 'present' ? 'primary' : 'secondary'}
                        onClick={() => {
                          setAttendanceMap((prev) => ({ ...prev, [student]: 'present' }));
                          setSyncState('queued');
                        }}
                      >
                        Present
                      </Button>
                      <Button
                        variant={status === 'absent' ? 'danger' : 'secondary'}
                        onClick={() => {
                          setAttendanceMap((prev) => ({ ...prev, [student]: 'absent' }));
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

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <span aria-live="polite" style={{ color: 'var(--cos-text-secondary)' }}>
                {markedCount} of {ATTENDANCE_ROSTER.length} marked
              </span>
              <div style={{ display: 'flex', gap: 10 }}>
                <Button
                  variant="primary"
                  onClick={() => {
                    const next: Record<string, 'present'> = {};
                    ATTENDANCE_ROSTER.forEach((s) => {
                      next[s] = 'present';
                    });
                    setAttendanceMap(next);
                    setSyncState('synced');
                    showToast('Marked all students present');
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
              </div>
            </div>
          </section>
        ) : null}

        {!loadingLive && section === 'students' ? (
          <section className="cos-card" aria-label="Student directory">
            <PageHeader
              title="Student Directory"
              subtitle={hasToken ? 'Live enrolled school students' : 'Sample student roster'}
              actions={
                <Link href="/students" className="cos-btn cos-btn-primary">
                  Open Full Student 360
                </Link>
              }
            />
            <FilterBar
              searchValue={studentFilter}
              onSearchChange={setStudentFilter}
              searchPlaceholder="Search student, class, admission ID, or guardian..."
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
                    showToast(`Queued SMS fee reminder for ${selectedRowIds.size} selected students`);
                    setSelectedRowIds(new Set());
                  }}
                >
                  Send reminder notice
                </Button>
              }
            />
            <DataTable
              caption="Student directory rows"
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

        {!loadingLive && section === 'fees' ? (
          <section className="cos-card" aria-label="Fee collection flow">
            {hasToken && liveData?.restrictedFinance ? (
              <PermissionDeniedPanel
                title="Finance Ledger Restricted"
                message="Your current account role does not permit finance fee collection visibility."
                requiredPermission="finance:ledger:read"
              />
            ) : (
              <>
                <PageHeader
                  title="Fee Collection · 3-Step Flow"
                  subtitle="Integer paise calculations with gateway webhook idempotency (ADR-005 / ADR-007)"
                  actions={
                    <Link href="/finance" className="cos-btn cos-btn-primary">
                      Open Full Finance Module
                    </Link>
                  }
                />
                <StepperWizard
                  steps={['Review demand', 'Confirm mode & amount', 'Receipt & audit']}
                  currentStepIndex={payStep}
                />
                <div className="cos-card" style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span>Aarav Rao · Term 2 Tuition</span>
                    <strong className="cos-tabular">{formatInrFromPaise(1250000)}</strong>
                  </div>
                  <StatusBadge
                    label={demoPaid ? 'Receipt Recorded (Preview)' : 'Due · 10 Jan 2027'}
                    tone={demoPaid ? 'success' : 'warning'}
                  />
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <Button variant="secondary" onClick={() => setPayStep((s) => Math.max(0, s - 1))} disabled={payStep === 0}>
                    Previous step
                  </Button>
                  {payStep < 2 ? (
                    <Button variant="primary" onClick={() => setPayStep((s) => s + 1)}>
                      Continue
                    </Button>
                  ) : (
                    <Button variant="gold" onClick={() => setConfirmPayOpen(true)}>
                      Preview Payment Confirmation
                    </Button>
                  )}
                </div>
              </>
            )}
          </section>
        ) : null}

        {!loadingLive && section === 'admissions' ? (
          <section className="cos-card" aria-label="Admissions funnel">
            <PageHeader
              title="Admissions CRM Pipeline"
              subtitle="Enquiry → Assessment → Offer → Enrolment conversion"
              actions={
                <Link href="/admissions" className="cos-btn cos-btn-primary">
                  Open Full Admissions CRM
                </Link>
              }
            />
            <div style={{ display: 'grid', gap: 10 }}>
              {[
                ['New Enquiries', String(hasToken && liveData ? liveData.admissionsEnquiries : 24), 'neutral'],
                ['Applications Submitted', String(hasToken && liveData ? liveData.admissionsApplications : 31), 'warning'],
                ['Enrolled Students', String(hasToken && liveData ? liveData.admissionsEnrolled : 14), 'success'],
              ].map(([stage, count, tone]) => (
                <div
                  key={stage}
                  style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 10, borderBottom: '1px solid var(--cos-border)' }}
                >
                  <strong>{stage}</strong>
                  <StatusBadge label={count ?? '0'} tone={(tone ?? 'neutral') as 'neutral' | 'warning' | 'success'} />
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {!loadingLive && section === 'communication' ? (
          <section className="cos-card" aria-label="Communication health">
            <PageHeader
              title="Communication Centre"
              subtitle="SMS DLT, WhatsApp Business & Email failover policy"
              actions={
                <Link href="/communications" className="cos-btn cos-btn-primary">
                  Open Full Communication Hub
                </Link>
              }
            />
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>SMS DLT Adapter</span>
                <StatusBadge label="DLT Template Registry Ready" tone="success" />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>WhatsApp Cloud Adapter</span>
                <StatusBadge label="Awaiting Customer API Key (INT-003)" tone="warning" />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Automatic Critical SMS Failover</span>
                <StatusBadge label="Policy Enabled" tone="success" />
              </div>
            </div>
          </section>
        ) : null}
      </AppShell>

      <SideDrawer
        open={drawerOpen}
        title={selectedStudent ? `Student 360 · ${selectedStudent.name}` : 'Student 360'}
        onClose={() => setDrawerOpen(false)}
      >
        {selectedStudent ? (
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="cos-card">
              <div><strong>Admission ID:</strong> <code>{selectedStudent.admissionNo}</code></div>
              <div><strong>Primary Guardian:</strong> {selectedStudent.guardian}</div>
              <div><strong>Status:</strong> {selectedStudent.status}</div>
              <div><strong>Term Dues:</strong> {formatInrFromPaise(selectedStudent.duesPaise)}</div>
            </div>
            <Link href="/students" className="cos-btn cos-btn-primary">
              <GraduationCap size={17} aria-hidden="true" />
              <span>Manage Full 360 Record</span>
            </Link>
          </div>
        ) : null}
      </SideDrawer>

      <ConfirmDialog
        open={confirmPayOpen}
        title="Confirm Preview Payment"
        impactSummary="Explicit preview action inside /erp sandbox. Use /finance for real database-backed ledger receipts."
        confirmLabel="Mark preview paid"
        onCancel={() => setConfirmPayOpen(false)}
        onConfirm={() => {
          setDemoPaid(true);
          setConfirmPayOpen(false);
          showToast('Preview receipt recorded');
        }}
      />

      <CommandSearch
        open={searchOpen}
        query={searchQuery}
        onQueryChange={setSearchQuery}
        onClose={() => setSearchOpen(false)}
        items={navItems.map((n) => ({ id: n.id, label: n.label, category: 'ERP Section' }))}
        onSelect={(id) => {
          setSection(id);
          showToast(`Navigated to ${id}`);
        }}
      />

      <ToastLiveRegion message={toast} />
    </>
  );
}
