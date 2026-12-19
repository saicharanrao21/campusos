'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  CheckSquare,
  ClipboardList,
  Coffee,
  GraduationCap,
  HeartPulse,
  HelpCircle,
  Home,
  IndianRupee,
  LifeBuoy,
  Package,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatInrFromPaise, type SupportedLocale } from '@campusos/contracts';
import {
  AppShell,
  HeroBanner,
  KpiStrip,
  PageHeader,
  QuickAccessGrid,
  RuleNote,
  StatusBadge,
  type QuickAccessTileItem,
  type SchoolOneTone,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';
import { WEB_TRANSLATIONS } from '../../lib/i18n';

interface RoleWorkspaceSpec {
  id: string;
  roleId: string;
  label: string;
  summary: string;
  tone: SchoolOneTone;
  modules: { label: string; href: string }[];
  tasks: string[];
  approvals: string[];
  reports: string[];
  quickActions: { label: string; href: string }[];
}

const ROLE_WORKSPACES: RoleWorkspaceSpec[] = [
  {
    id: 'owner',
    roleId: 'ROLE-002',
    label: 'Organization Owner',
    summary: 'Trust-wide governance, multiple schools, school groups, consolidated finance & compliance.',
    tone: 'purple',
    modules: [
      { label: 'School Groups & Custom Roles', href: '/extensions' },
      { label: 'Security & Tenancy', href: '/security' },
      { label: 'Billing & GST', href: '/billing' },
      { label: 'Analytics & AI', href: '/analytics' },
      { label: 'Compliance & Audit', href: '/compliance' },
    ],
    tasks: ['Review group-level fee collection vs budget', 'Audit custom role permission changes'],
    approvals: ['Support access grants', 'High-value purchase requisitions', 'DPDP DSR requests'],
    reports: ['Consolidated group strength', 'Net fee revenue & refunds', 'KMS & DR readiness'],
    quickActions: [
      { label: 'Manage Groups', href: '/extensions' },
      { label: 'Open Billing', href: '/billing' },
      { label: 'Executive BI', href: '/analytics' },
    ],
  },
  {
    id: 'group-admin',
    roleId: 'ROLE-003',
    label: 'Group Admin',
    summary: 'Cross-school performance monitoring, branch transfers, shared analytics & audits.',
    tone: 'lavender',
    modules: [
      { label: 'School Groups', href: '/extensions' },
      { label: 'Analytics & BI', href: '/analytics' },
      { label: 'Students 360', href: '/students' },
      { label: 'Finance Ledger', href: '/finance' },
      { label: 'Compliance', href: '/compliance' },
    ],
    tasks: ['Compare attendance rates across branches', 'Review pending inter-branch transfers'],
    approvals: ['Inter-campus student transfers'],
    reports: ['Branch KPI scorecard', 'Admissions funnel by campus'],
    quickActions: [
      { label: 'Group Analytics', href: '/analytics' },
      { label: 'Transfer Queue', href: '/students' },
    ],
  },
  {
    id: 'school-admin',
    roleId: 'ROLE-004',
    label: 'School Admin',
    summary: 'Complete individual school operations spanning setup, admissions, academics, finance & HR.',
    tone: 'blue',
    modules: [
      { label: 'Admin ERP', href: '/erp' },
      { label: 'School Setup', href: '/setup' },
      { label: 'Admissions CRM', href: '/admissions' },
      { label: 'Attendance & Timetable', href: '/attendance' },
      { label: 'Fees & Finance', href: '/finance' },
      { label: 'Integrations', href: '/integrations' },
    ],
    tasks: ['Verify academic year calendar & sections', 'Monitor daily pending attendance & sync conflicts'],
    approvals: ['Attendance corrections', 'Staff leaves', 'Certificate issues'],
    reports: ['Daily ops summary', 'Fee dues aging', 'Regulatory UDISE+ export'],
    quickActions: [
      { label: 'School Setup', href: '/setup' },
      { label: 'Admissions CRM', href: '/admissions' },
      { label: 'Import Studio', href: '/migration' },
    ],
  },
  {
    id: 'campus-admin',
    roleId: 'ROLE-005',
    label: 'Campus Admin',
    summary: 'Assigned campus operations, daily attendance exceptions, transport & facilities.',
    tone: 'sky',
    modules: [
      { label: 'Attendance', href: '/attendance' },
      { label: 'Students 360', href: '/students' },
      { label: 'Operations', href: '/operations' },
      { label: 'Transport', href: '/transport' },
    ],
    tasks: ['Resolve period substitution requests', 'Inspect daily campus visitor log'],
    approvals: ['Campus gate passes', 'Late-arrival corrections'],
    reports: ['Campus daily attendance', 'Facility utilization'],
    quickActions: [
      { label: 'Attendance Sheet', href: '/attendance' },
      { label: 'Visitor Desk', href: '/operations' },
    ],
  },
  {
    id: 'principal',
    roleId: 'ROLE-006',
    label: 'Principal',
    summary: 'Academic leadership, exam publication gate, safeguarding oversight & parent escalations.',
    tone: 'lavender',
    modules: [
      { label: 'Executive ERP', href: '/erp' },
      { label: 'Exams & NEP HPC', href: '/exams' },
      { label: 'LMS & Courses', href: '/lms' },
      { label: 'Students 360', href: '/students' },
      { label: 'Communications', href: '/communications' },
      { label: 'Analytics & Safe AI', href: '/analytics' },
    ],
    tasks: ['Review early-warning academic interventions', 'Monitor teacher syllabus coverage'],
    approvals: ['Exam results publication', 'Refund approvals', 'Safeguarding reviews'],
    reports: ['Term result distribution', 'Attendance anomaly alerts', 'Staff CPD completion'],
    quickActions: [
      { label: 'Publish Results', href: '/exams' },
      { label: 'Send Circular', href: '/communications' },
      { label: 'Safe AI Radar', href: '/analytics' },
    ],
  },
  {
    id: 'academic-coord',
    roleId: 'ROLE-007',
    label: 'Academic Coordinator',
    summary: 'Curriculum outcomes, clash-free timetable, syllabus tracking & assessment schedules.',
    tone: 'yellow',
    modules: [
      { label: 'Timetable & Setup', href: '/attendance' },
      { label: 'Exams & CBT', href: '/exams' },
      { label: 'LMS', href: '/lms' },
      { label: 'School Setup', href: '/setup' },
    ],
    tasks: ['Audit incomplete lesson plans', 'Check exam invigilation & room clashes'],
    approvals: ['Exam paper readiness'],
    reports: ['Syllabus completion %', 'Subject attainment trends'],
    quickActions: [
      { label: 'Timetable', href: '/attendance' },
      { label: 'Exam Schedule', href: '/exams' },
    ],
  },
  {
    id: 'admissions',
    roleId: 'ROLE-008',
    label: 'Admissions Officer',
    summary: 'Enquiry capture, SLA follow-ups, entrance assessments, waitlists & atomic enrolment.',
    tone: 'orange',
    modules: [
      { label: 'Admissions CRM', href: '/admissions' },
      { label: 'Applicant Portal', href: '/portal' },
      { label: 'Public Microsite', href: '/site' },
      { label: 'Communications', href: '/communications' },
    ],
    tasks: ['Follow up overdue SLA enquiries', 'Resolve duplicate candidate matches'],
    approvals: ['Document verification', 'Offer seat hold release'],
    reports: ['Enquiry-to-enrol funnel', 'Campaign source ROI'],
    quickActions: [
      { label: 'Open CRM Pipeline', href: '/admissions' },
      { label: 'View Microsite', href: '/site' },
    ],
  },
  {
    id: 'front-office',
    roleId: 'ROLE-009',
    label: 'Front Office',
    summary: 'Visitors, reception enquiries, early pickup verification, calls & gate passes.',
    tone: 'peach',
    modules: [
      { label: 'Visitors & Front Desk', href: '/operations' },
      { label: 'Admissions Intake', href: '/admissions' },
      { label: 'Gate Passes', href: '/students' },
    ],
    tasks: ['Check out open visitor passes before closing', 'Log walk-in admission enquiries'],
    approvals: ['Authorized guardian pickup verification'],
    reports: ['Daily visitor register', 'Gate pass movement log'],
    quickActions: [
      { label: 'Check In Visitor', href: '/operations' },
      { label: 'New Enquiry', href: '/admissions' },
    ],
  },
  {
    id: 'accountant',
    roleId: 'ROLE-010',
    label: 'Accountant',
    summary: 'Integer paise fee structures, cash/UPI collections, capped refunds, recon & Tally XML.',
    tone: 'aqua',
    modules: [
      { label: 'Fees & Double-Entry', href: '/finance' },
      { label: 'HR Payroll', href: '/hr' },
      { label: 'Procurement POs', href: '/extensions' },
      { label: 'Analytics', href: '/analytics' },
    ],
    tasks: ['Close daily cash counter session', 'Reconcile bank statement lines & webhook logs'],
    approvals: ['Fee concession applications', 'Vendor invoice posting'],
    reports: ['Daily collection ledger', 'Outstanding dues aging', 'TallyPrime XML export'],
    quickActions: [
      { label: 'Record Collection', href: '/finance' },
      { label: 'Export Tally XML', href: '/finance' },
    ],
  },
  {
    id: 'hr',
    roleId: 'ROLE-011',
    label: 'HR Manager',
    summary: 'Staff directory, recruitment pipeline, attendance, leave approvals, payroll & exits.',
    tone: 'pink',
    modules: [
      { label: 'HR & Payroll', href: '/hr' },
      { label: 'Recruitment Pipeline', href: '/extensions' },
      { label: 'Biometric Sync', href: '/integrations' },
    ],
    tasks: ['Verify biometric punch exceptions', 'Finalize monthly statutory payroll run'],
    approvals: ['Staff leave requests', 'Candidate offer stages'],
    reports: ['Payroll register (PF/ESI/PT/TDS)', 'Staff attendance & attrition'],
    quickActions: [
      { label: 'Run Payroll', href: '/hr' },
      { label: 'Post Job Opening', href: '/extensions' },
    ],
  },
  {
    id: 'teacher',
    roleId: 'ROLE-012',
    label: 'Teacher',
    summary: 'Assigned classes, rapid roll-call, offline sync conflicts, lessons, LMS, marks & PTM.',
    tone: 'mint',
    modules: [
      { label: 'Attendance & Timetable', href: '/attendance' },
      { label: 'Exams & Marks', href: '/exams' },
      { label: 'LMS & Assignments', href: '/lms' },
      { label: 'PTM & Surveys', href: '/extensions' },
      { label: 'Messages', href: '/communications' },
    ],
    tasks: ['Complete morning class roll-call', 'Grade submitted homework & enter unit marks'],
    approvals: ['Student leave recommendations', 'Offline conflict review'],
    reports: ['Class attendance %', 'Pending submissions list'],
    quickActions: [
      { label: 'Mark Attendance', href: '/attendance' },
      { label: 'Enter Marks', href: '/exams' },
    ],
  },
  {
    id: 'librarian',
    roleId: 'ROLE-013',
    label: 'Librarian',
    summary: 'Book catalog, ISBN copies, issue/return tracking, reservations & overdue fines.',
    tone: 'sky',
    modules: [
      { label: 'Library Module', href: '/operations' },
      { label: 'Students Lookup', href: '/students' },
    ],
    tasks: ['Process overdue return reminders', 'Catalog newly received book copies'],
    approvals: ['Fine waiver escalation'],
    reports: ['Circulation summary', 'Overdue books aging'],
    quickActions: [{ label: 'Issue / Return Book', href: '/operations' }],
  },
  {
    id: 'transport',
    roleId: 'ROLE-014',
    label: 'Transport Manager',
    summary: 'Vehicles, permit expiry, route stops, driver allocation, live GPS & SOS incidents.',
    tone: 'blue',
    modules: [
      { label: 'Transport Fleet', href: '/transport' },
      { label: 'Communications', href: '/communications' },
    ],
    tasks: ['Check upcoming insurance/fitness renewals', 'Monitor active morning/afternoon trips'],
    approvals: ['Route change & stop requests'],
    reports: ['Trip punctuality log', 'Fuel & maintenance log', 'Incident summary'],
    quickActions: [{ label: 'Live Fleet Map', href: '/transport' }],
  },
  {
    id: 'nurse',
    roleId: 'ROLE-016',
    label: 'Nurse / Health Staff',
    summary: 'Strictly RBAC-isolated clinic visits, authorized medical notes & parent alerts.',
    tone: 'pink',
    modules: [
      { label: 'Clinic Visits', href: '/operations' },
      { label: 'Student Health (Restricted)', href: '/students' },
    ],
    tasks: ['Log clinic observations with parent notification', 'Verify emergency contact cards'],
    approvals: ['Authorized medication notices'],
    reports: ['Restricted infirmary log (RBAC-locked)'],
    quickActions: [{ label: 'Log Clinic Visit', href: '/operations' }],
  },
  {
    id: 'warden',
    roleId: 'ROLE-021',
    label: 'Warden',
    summary: 'Hostel rooms/beds, roll call, student allocations, outpasses & incidents.',
    tone: 'peach',
    modules: [
      { label: 'Hostel Operations', href: '/operations' },
      { label: 'Gate Passes', href: '/students' },
    ],
    tasks: ['Complete evening hostel roll call', 'Track student weekend outpass returns'],
    approvals: ['Hostel leave & outpass requests'],
    reports: ['Bed occupancy & vacancy report'],
    quickActions: [{ label: 'Hostel Rooms', href: '/operations' }],
  },
  {
    id: 'canteen',
    roleId: 'ROLE-022',
    label: 'Canteen Operator',
    summary: 'Menu items, meal categories, student orders, meal ledger & daily sales.',
    tone: 'yellow',
    modules: [{ label: 'Canteen Orders', href: '/operations' }],
    tasks: ['Publish daily lunch menu & prices', 'Fulfill pre-ordered meal tokens'],
    approvals: ['Out-of-stock item updates'],
    reports: ['Daily canteen sales (no unregulated wallet)'],
    quickActions: [{ label: 'Manage Menu & Orders', href: '/operations' }],
  },
  {
    id: 'attendance-clerk',
    roleId: 'ROLE-027',
    label: 'Attendance Clerk',
    summary: 'Daily/period attendance recording, late entries & absence alert triggers.',
    tone: 'mint',
    modules: [
      { label: 'Attendance Register', href: '/attendance' },
      { label: 'Communications', href: '/communications' },
    ],
    tasks: ['Capture late arrivals at gate', 'Reconcile unmarked class registers'],
    approvals: ['Submit corrections to Campus Admin'],
    reports: ['Unmarked register list', 'Monthly absence summary'],
    quickActions: [{ label: 'Open Register', href: '/attendance' }],
  },
  {
    id: 'exam-controller',
    roleId: 'ROLE-026',
    label: 'Exam Controller',
    summary: 'Exam schedules, question banks, CBT windows, moderation & result publication.',
    tone: 'lime',
    modules: [
      { label: 'Exams, CBT & HPC', href: '/exams' },
      { label: 'Students 360', href: '/students' },
    ],
    tasks: ['Verify marks entry completeness', 'Generate admit & report cards'],
    approvals: ['Marks moderation & publish gate'],
    reports: ['Grade distribution analytics', 'Re-evaluation queue'],
    quickActions: [{ label: 'Exam Console', href: '/exams' }],
  },
  {
    id: 'inventory',
    roleId: 'ROLE-029',
    label: 'Inventory Manager',
    summary: 'Stock items, low-stock alerts, fixed assets, purchase requisitions, POs & GRNs.',
    tone: 'orange',
    modules: [
      { label: 'Procurement (PR/PO/GRN)', href: '/extensions' },
      { label: 'Inventory & Assets', href: '/operations' },
    ],
    tasks: ['Replenish low-stock lab/stationery items', 'Record incoming goods received notes'],
    approvals: ['Verify physical stock audit variances'],
    reports: ['Asset register', 'PO fulfillment log'],
    quickActions: [{ label: 'Raise PR / Record GRN', href: '/extensions' }],
  },
  {
    id: 'auditor',
    roleId: 'ROLE-019',
    label: 'Auditor (Read-Only)',
    summary: 'Strictly read-only financial, attendance, compliance & immutable audit inspection (SEC-08 fixed).',
    tone: 'aqua',
    modules: [
      { label: 'Compliance & Audit', href: '/compliance' },
      { label: 'Finance Ledger (Read)', href: '/finance' },
      { label: 'Analytics & Anomalies', href: '/analytics' },
    ],
    tasks: ['Review immutable audit trail & anomaly alerts', 'Verify refund journal balance'],
    approvals: ['Read-only role — mutations blocked at API & DB'],
    reports: ['Audit trail export', 'Financial reconciliation report'],
    quickActions: [{ label: 'Inspect Audit Log', href: '/compliance' }],
  },
  {
    id: 'support',
    roleId: 'ROLE-020',
    label: 'Support Agent',
    summary: 'Tenant SLA ticket queue, integration diagnostics & consented support-access requests.',
    tone: 'sky',
    modules: [
      { label: 'Help, KB & Tickets', href: '/help' },
      { label: 'Super Admin Tickets', href: '/super-admin' },
      { label: 'System Status', href: '/status' },
    ],
    tasks: ['Respond within P1–P4 SLA windows', 'Escalate integration adapter failures'],
    approvals: ['Time-limited consented impersonation required for PII'],
    reports: ['Ticket SLA compliance', 'Integration readiness catalog'],
    quickActions: [
      { label: 'Open Tickets', href: '/help' },
      { label: 'Public Status', href: '/status' },
    ],
  },
  {
    id: 'procurement',
    roleId: 'ROLE-035',
    label: 'Purchase / Procurement Manager',
    summary: 'Purchase requisitions, vendor approvals, purchase orders, GRN verification & spend analytics.',
    tone: 'mint',
    modules: [
      { label: 'Procurement (PR / PO / GRN)', href: '/extensions' },
      { label: 'Inventory & Assets', href: '/operations' },
      { label: 'Finance Ledger', href: '/finance' },
    ],
    tasks: ['Review pending purchase requisitions', 'Reconcile issued POs against GRNs'],
    approvals: ['Purchase requisitions', 'Vendor PO release'],
    reports: ['Procurement spend summary', 'Vendor delivery tracking'],
    quickActions: [
      { label: 'Open Procurement', href: '/extensions' },
      { label: 'Stock & Assets', href: '/operations' },
    ],
  },
  {
    id: 'reception-sup',
    roleId: 'ROLE-036',
    label: 'Reception Supervisor',
    summary: 'Front office supervision, visitor passes, admissions enquiry routing & pickup escalations.',
    tone: 'peach',
    modules: [
      { label: 'Visitors & Front Office', href: '/operations' },
      { label: 'Gate Passes', href: '/students' },
      { label: 'Admissions CRM', href: '/admissions' },
    ],
    tasks: ['Audit daily visitor check-out logs', 'Escalate delayed pickups'],
    approvals: ['Visitor badge overrides', 'Early pickup gate passes'],
    reports: ['Daily front-office log', 'Admission enquiry SLA'],
    quickActions: [
      { label: 'Visitors Desk', href: '/operations' },
      { label: 'Enquiries', href: '/admissions' },
    ],
  },
  {
    id: 'hostel-mgr',
    roleId: 'ROLE-037',
    label: 'Hostel Manager',
    summary: 'Multi-building residential governance, capacity planning, warden oversight & outpass policy.',
    tone: 'lavender',
    modules: [
      { label: 'Hostel Operations', href: '/operations' },
      { label: 'Students 360', href: '/students' },
      { label: 'Analytics', href: '/analytics' },
    ],
    tasks: ['Review bed occupancy across blocks', 'Audit overnight outpasses'],
    approvals: ['Hostel room transfers', 'Extended outpasses'],
    reports: ['Occupancy & mess roster', 'Residential incident log'],
    quickActions: [
      { label: 'Hostel Rooms', href: '/operations' },
      { label: 'Students', href: '/students' },
    ],
  },
  {
    id: 'activity-coord',
    roleId: 'ROLE-038',
    label: 'Activity Coordinator',
    summary: 'Clubs, cultural events, inter-school competitions, notices & facility reservations.',
    tone: 'yellow',
    modules: [
      { label: 'Facilities Booking', href: '/operations' },
      { label: 'LMS & Notices', href: '/lms' },
      { label: 'Communication', href: '/communications' },
    ],
    tasks: ['Schedule auditorium & club slots', 'Publish event circulars'],
    approvals: ['Club room reservations'],
    reports: ['Event participation summary'],
    quickActions: [
      { label: 'Book Facility', href: '/operations' },
      { label: 'Send Notice', href: '/communications' },
    ],
  },
  {
    id: 'sports-coord',
    roleId: 'ROLE-039',
    label: 'Sports Coordinator',
    summary: 'Houses, coaching schedules, sports fixtures, ground bookings & athletic achievements.',
    tone: 'sky',
    modules: [
      { label: 'Grounds & Facilities', href: '/operations' },
      { label: 'Attendance & Timetable', href: '/attendance' },
      { label: 'Communication', href: '/communications' },
    ],
    tasks: ['Allocate sports fields & equipment', 'Coordinate house competitions'],
    approvals: ['Outdoor facility bookings'],
    reports: ['House points & fixture schedule'],
    quickActions: [
      { label: 'Grounds Desk', href: '/operations' },
      { label: 'Students', href: '/students' },
    ],
  },
];

function iconForWorkspace(id: string) {
  switch (id) {
    case 'owner': return <Building2 size={20} />;
    case 'group-admin': return <Users size={20} />;
    case 'school-admin': return <Home size={20} />;
    case 'campus-admin': return <CheckSquare size={20} />;
    case 'principal': return <GraduationCap size={20} />;
    case 'academic-coord': return <BookOpen size={20} />;
    case 'admissions': return <UserPlus size={20} />;
    case 'front-office': return <ClipboardList size={20} />;
    case 'accountant': return <IndianRupee size={20} />;
    case 'hr': return <Briefcase size={20} />;
    case 'teacher': return <CheckSquare size={20} />;
    case 'librarian': return <BookOpen size={20} />;
    case 'transport': return <Bus size={20} />;
    case 'nurse': return <HeartPulse size={20} />;
    case 'warden': return <Home size={20} />;
    case 'canteen': return <Coffee size={20} />;
    case 'attendance-clerk': return <Activity size={20} />;
    case 'exam-controller': return <BarChart3 size={20} />;
    case 'inventory': return <Package size={20} />;
    case 'auditor': return <ShieldCheck size={20} />;
    default: return <LifeBuoy size={20} />;
  }
}

export default function RoleWorkspacesPage() {
  const [selectedId, setSelectedId] = useState('principal');
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [liveKpis, setLiveKpis] = useState<{
    attendancePct: number;
    collectedPaise: number;
    duePaise: number;
    enrolled: number;
  } | null>(null);
  const [wsSummary, setWsSummary] = useState<{
    roleId: string;
    metrics: Record<string, number>;
    generatedAt: string;
  } | null>(null);
  const [wsQueues, setWsQueues] = useState<
    { key: string; title: string; href: string; items: { id: string; label: string; meta: string; status: string }[] }[]
  >([]);
  const t = WEB_TRANSLATIONS[locale];

  useEffect(() => {
    if (!getStoredTokens().accessToken) return;
    void apiFetch<{
      roleId: string;
      metrics: Record<string, number>;
      generatedAt: string;
    }>('/extensions/workspace-summary')
      .then((res) => setWsSummary(res))
      .catch(() => {
        // Unauthenticated or expired session — stay cleanly scoped
      });
    void apiFetch<{
      queues: { key: string; title: string; href: string; items: { id: string; label: string; meta: string; status: string }[] }[];
    }>('/extensions/workspace-queues')
      .then((res) => setWsQueues(res.queues ?? []))
      .catch(() => {
        // Stay cleanly scoped on auth/expiry
      });
    void apiFetch<{
      attendanceSummary: { attendanceRatePct: number };
      feeAnalytics: { collectedPaise: number; balanceDuePaise: number };
      admissionsFunnel: { enrolled: number };
    }>('/analytics/overview')
      .then((res) =>
        setLiveKpis({
          attendancePct: res.attendanceSummary.attendanceRatePct,
          collectedPaise: res.feeAnalytics.collectedPaise,
          duePaise: res.feeAnalytics.balanceDuePaise,
          enrolled: res.admissionsFunnel.enrolled,
        }),
      )
      .catch(() => {
        // Role may not hold analytics:read — remain cleanly scoped
      });
  }, []);

  const active = useMemo(
    () => ROLE_WORKSPACES.find((w) => w.id === selectedId) ?? ROLE_WORKSPACES[0]!,
    [selectedId],
  );

  const tiles: QuickAccessTileItem[] = ROLE_WORKSPACES.map((w) => ({
    id: w.id,
    label: w.label,
    subtitle: w.roleId,
    tone: w.tone,
    onClick: () => setSelectedId(w.id),
    icon: iconForWorkspace(w.id),
  }));

  return (
        <AppShell
      workspaceLabel="ROLE-BASED WORKSPACES"
      contextBanner="26 FOCUSED STAFF & OPERATIONS DASHBOARDS · ZERO DUPLICATE MODULES"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'Role Workspaces' },
      ]}
      navItems={ROLE_WORKSPACES.slice(0, 12).map((w) => ({
        id: w.id,
        label: w.label,
        icon: iconForWorkspace(w.id),
      }))}
      activeNavId={selectedId}
      onNavigate={setSelectedId}
      headerTitle={t.workspacesTitle}
      headerSubtitle="Select any operational role to inspect its focused modules, approvals, reports, tasks, and quick actions."
      headerActions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(['en', 'te', 'hi'] as const).map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => setLocale(loc)}
              className={`cos-btn ${locale === loc ? 'cos-btn-primary' : 'cos-btn-secondary'}`}
            >
              {loc === 'en' ? 'EN' : loc === 'te' ? 'తెలుగు' : 'हिन्दी'}
            </button>
          ))}
          <Link href="/extensions" className="cos-btn cos-btn-secondary">Custom Roles</Link>
          <Link href="/" className="cos-btn cos-btn-primary">All surfaces</Link>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 16 }}>
        <HeroBanner
          greeting={`${active.label} Workspace`}
          subtitle={active.summary}
          rightTitle="RBAC Profile"
          rightValue={active.roleId}
        />

        {liveKpis ? (
          <KpiStrip
            items={[
              { id: 'k-enr', label: 'Enrolled Students', value: String(liveKpis.enrolled), statusText: 'Live PostgreSQL', tone: 'success' },
              { id: 'k-att', label: 'Attendance Rate', value: `${liveKpis.attendancePct}%`, statusText: 'Current period', tone: 'success' },
              { id: 'k-col', label: 'Fees Collected', value: formatInrFromPaise(liveKpis.collectedPaise), statusText: 'Double-entry ledger', tone: 'success' },
              { id: 'k-due', label: 'Balance Due', value: formatInrFromPaise(liveKpis.duePaise), statusText: 'Aging tracked', tone: liveKpis.duePaise > 0 ? 'warning' : 'success' },
            ]}
          />
        ) : wsSummary ? (
          <KpiStrip
            items={Object.entries(wsSummary.metrics).slice(0, 4).map(([k, v]) => ({
              id: `ws-${k}`,
              label: k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
              value: String(v),
              statusText: `Scoped to ${wsSummary.roleId}`,
              tone: 'neutral' as const,
            }))}
          />
        ) : (
          <RuleNote text="Backend APIs strictly enforce permissions per signed-in role. Sign in at /login to load live school metrics." />
        )}

        {wsSummary && Object.keys(wsSummary.metrics).length > 0 ? (
          <section className="cos-card" aria-label="Live role-scoped operational counts">
            <PageHeader
              title={`Live Operational Queues (${wsSummary.roleId})`}
              subtitle="Permission-filtered live counts from GET /api/v1/extensions/workspace-summary (RLS enforced)."
            />
            <div className="cos-kpi-grid">
              {Object.entries(wsSummary.metrics).map(([k, v]) => (
                <article key={k} style={{ border: '1px solid var(--cos-border)', borderRadius: 12, padding: 12, background: 'var(--cos-canvas)' }}>
                  <div style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>
                    {k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}
                  </div>
                  <strong style={{ fontSize: 22 }}>{v}</strong>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section className="cos-card" aria-label="Active role dashboard details">
          <PageHeader
            title={`${active.label} (${active.roleId})`}
            subtitle="Focused navigation, pending tasks, approvals, and reports — reusing existing ERP modules without duplication."
            actions={
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {active.quickActions.map((qa) => (
                  <Link key={qa.label} href={qa.href} className="cos-btn cos-btn-primary">
                    {qa.label}
                  </Link>
                ))}
              </div>
            }
          />
          <div className="cos-three-col">
            <article style={{ border: '1px solid var(--cos-border)', borderRadius: 14, padding: 14, background: 'var(--cos-canvas)' }}>
              <strong>Authorized Modules</strong>
              <ul style={{ paddingLeft: 18, margin: '8px 0 0', display: 'grid', gap: 6 }}>
                {active.modules.map((m) => (
                  <li key={m.label}>
                    <Link href={m.href} style={{ color: 'var(--cos-brand-700)', fontWeight: 600 }}>
                      {m.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </article>
            <article style={{ border: '1px solid var(--cos-border)', borderRadius: 14, padding: 14, background: 'var(--cos-canvas)' }}>
              <strong>Pending Tasks &amp; Approvals</strong>
              <div style={{ marginTop: 8, display: 'grid', gap: 6, fontSize: 13.5 }}>
                {active.tasks.map((tk) => (
                  <div key={tk}>• {tk}</div>
                ))}
                {active.approvals.map((ap) => (
                  <div key={ap} style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <StatusBadge label="Approval" tone="warning" />
                    <span>{ap}</span>
                  </div>
                ))}
              </div>
            </article>
            <article style={{ border: '1px solid var(--cos-border)', borderRadius: 14, padding: 14, background: 'var(--cos-canvas)' }}>
              <strong>Reports &amp; Help</strong>
              <ul style={{ paddingLeft: 18, margin: '8px 0 12px', display: 'grid', gap: 6, fontSize: 13.5 }}>
                {active.reports.map((rp) => (
                  <li key={rp}>{rp}</li>
                ))}
              </ul>
              <Link href="/help" className="cos-btn cos-btn-secondary">
                <HelpCircle size={16} aria-hidden="true" /> Help &amp; Safe AI
              </Link>
            </article>
          </div>
        </section>

        {wsQueues.length > 0 ? (
          <section className="cos-card" aria-label="Live actionable workspace queues">
            <PageHeader
              title={t.liveQueuesTitle}
              subtitle="Real pending records fetched from GET /api/v1/extensions/workspace-queues (RLS & permission scoped)."
            />
            <div className="cos-three-col">
              {wsQueues.map((q) => (
                <article key={q.key} style={{ border: '1px solid var(--cos-border)', borderRadius: 14, padding: 14, background: 'var(--cos-canvas)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>{q.title}</strong>
                    <Link href={q.href} style={{ color: 'var(--cos-brand-700)', fontSize: 12.5, fontWeight: 600 }}>
                      {t.openQueueLabel} →
                    </Link>
                  </div>
                  <div style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                    {q.items.map((it) => (
                      <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                        <span><strong>{it.label}</strong> · {it.meta}</span>
                        <StatusBadge label={it.status} tone="neutral" />
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section className="cos-card" aria-label="All 26 role workspaces switcher">
          <PageHeader title="All 26 Role-Based Workspaces" subtitle="Switch view to preview each staff, operations, audit, and support dashboard (ROLE-002..ROLE-039)." />
          <QuickAccessGrid items={tiles} ariaLabel="26 role workspaces grid" />
        </section>
      </div>
    </AppShell>
  );
}
