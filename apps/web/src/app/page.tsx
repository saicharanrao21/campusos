'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  BookOpen,
  Building2,
  Bus,
  CheckSquare,
  FileSpreadsheet,
  GraduationCap,
  HeartHandshake,
  HelpCircle,
  IndianRupee,
  LayoutGrid,
  Mail,
  Palette,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import type { SupportedLocale } from '@campusos/contracts';
import {
  EventsCard,
  FilterBar,
  HeroBanner,
  QuickAccessGrid,
  RuleNote,
  StatusBadge,
  TenantSwitcher,
  type QuickAccessTileItem,
  type SchoolOneTone,
} from '@campusos/ui';
import { WEB_TRANSLATIONS } from '../lib/i18n';

interface SurfaceEntry {
  href: string;
  category: 'admin' | 'academics' | 'operations' | 'security' | 'portal';
  title: string;
  subtitle: string;
  description: string;
  badge: string;
  tone: SchoolOneTone;
  icon: React.ReactNode;
}

const HUB_EVENTS = [
  {
    id: 'ev-1',
    monthShort: 'DEC',
    dayNumber: '22',
    weekdayShort: 'Tue',
    title: 'Parent-Teacher Meeting (All Grades)',
    timeLabel: '09:30 AM',
    venue: 'Campus Blocks A–C',
  },
  {
    id: 'ev-2',
    monthShort: 'DEC',
    dayNumber: '26',
    weekdayShort: 'Sat',
    title: 'Unit Test 2 & CBT Windows Open',
    timeLabel: '09:00 AM',
    venue: 'Exam Halls & LMS',
  },
  {
    id: 'ev-3',
    monthShort: 'DEC',
    dayNumber: '29',
    weekdayShort: 'Tue',
    title: 'Annual Sports Day & Early Bus Drop',
    timeLabel: '08:00 AM',
    venue: 'School Playground',
  },
];

const FLUTTER_APPS = [
  { name: 'Parent App', pkg: 'campusos_parent_app', roles: 'Parent & Guardian', detail: 'Multi-child, live bus map, fees QR, canteen meal ledger, DPDP consents' },
  { name: 'Student App', pkg: 'campusos_student_app', roles: 'Student', detail: 'Timetable, window-locked tasks, CBT quizzes, LMS, NEP 2020 HPC' },
  { name: 'Teacher App', pkg: 'campusos_teacher_app', roles: 'Faculty', detail: '<30s 40-student offline roll-call (TST-021), conflict review, marks gate' },
  { name: 'Driver App', pkg: 'campusos_driver_app', roles: 'Fleet Driver', detail: 'Pre-trip safety lock, live route map, PIN boarding, SOS dispatch' },
  { name: 'Admin App', pkg: 'campusos_admin_app', roles: '9 Office Roles', detail: 'Principal, HR, Accounts, Desk, Library, Nurse, Fleet, Warden, Canteen' },
  { name: 'Company App', pkg: 'campusos_company_app', roles: '5 SaaS Roles', detail: 'Super Admin, Branch, Sales, Support, Finance · tenant & APK console' },
];

const BEYOND_MARKET_ITEMS = [
  { title: 'Zero-Silent-Overwrite Offline Sync', body: 'Durable queue preserves server-approved leaves and raises explicit human conflict resolution (no lost attendance on weak network).' },
  { title: 'PostgreSQL 18.6 FORCE RLS + Role Isolation', body: 'Tenant, campus, nurse clinic, HR payroll, and driver minimal-PII isolation enforced at the database policy level.' },
  { title: 'Permission-Aware Safe AI (ADR-010)', body: 'Answers questions grounded in authorized summaries while scrubbing restricted PII and blocking arbitrary SQL.' },
  { title: 'Double-Entry Paise Ledger + Tally XML', body: 'Integer paise math, signed webhook idempotency, capped refunds with reversal journals, and zero floating-point drift.' },
  { title: 'Verifiable QR Lifecycle Documents', body: 'Signed QR gate passes, fee receipts, ID cards, Bonafide and TC certificates backed by immutable audit logs.' },
  { title: 'Indic-First + WCAG 2.2 AA by Default', body: 'Atkinson Hyperlegible + Noto Telugu + Noto Devanagari, >=48px touch targets, and automated axe-core CI verification.' },
];

export default function HomePage() {
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const t = WEB_TRANSLATIONS[locale];

  const surfaces: SurfaceEntry[] = useMemo(
    () => [
      { href: '/erp', category: 'admin', title: t.erpTitle, subtitle: 'Principal & Office', description: 'SchoolOne-styled live Admin cockpit with KPI strip, 12 pastel quick tiles, rapid 40-student attendance, early-warning radar & audit feed.', badge: 'Admin Live', tone: 'lavender', icon: <LayoutGrid size={20} aria-hidden="true" /> },
      { href: '/workspaces', category: 'admin', title: t.workspacesTitle, subtitle: '21 Role Dashboards', description: 'Focused workspaces for Principal, Coordinator, Admissions, Front Desk, Accountant, HR, Teacher, Librarian, Fleet, Nurse, Warden, Canteen, Auditor & Support.', badge: '21 Roles', tone: 'blue', icon: <Users size={20} aria-hidden="true" /> },
      { href: '/super-admin', category: 'security', title: t.superAdminTitle, subtitle: 'Platform SaaS', description: 'Multi-tenant organizations, subscription plans, consented support access, SLA tickets & honest integration readiness matrix.', badge: 'Super Admin', tone: 'purple', icon: <ShieldCheck size={20} aria-hidden="true" /> },
      { href: '/portal', category: 'portal', title: t.portalTitle, subtitle: 'Multi-child & Apply', description: 'Parent dashboard with live bus map SVG, QR receipts, DPDP consents, canteen meal orders & live online admission tracker.', badge: 'Family Portal', tone: 'mint', icon: <HeartHandshake size={20} aria-hidden="true" /> },
      { href: '/extensions', category: 'admin', title: 'Groups, Roles & Workflows', subtitle: '34 Roles · PTM · PR/PO', description: 'School groups, 34 operational role profiles + custom role cloning, PTM slots, surveys, HR recruitment & PR/PO/GRN procurement.', badge: 'Extended', tone: 'purple', icon: <Settings size={20} aria-hidden="true" /> },
      { href: '/site', category: 'portal', title: t.publicSiteTitle, subtitle: 'Public Microsite', description: 'Custom-branded public school website with live campus/grade discovery and direct admissions enquiry CRM intake.', badge: 'Public Site', tone: 'sky', icon: <Building2 size={20} aria-hidden="true" /> },
      { href: '/login', category: 'security', title: 'Sign In & Onboard', subtitle: 'Auth + TOTP MFA', description: 'Database-backed organization provisioning, password + TOTP MFA login, session revocation, and role-aware workspace routing.', badge: 'Auth Live', tone: 'blue', icon: <ShieldCheck size={20} aria-hidden="true" /> },
      { href: '/setup', category: 'academics', title: 'School Setup', subtitle: 'AY, Grades & Rooms', description: 'Configure academic years, terms, holidays, buildings, rooms, grades, campus sections, subjects, and numbering rules.', badge: 'Core', tone: 'peach', icon: <Settings size={20} aria-hidden="true" /> },
      { href: '/admissions', category: 'academics', title: 'Admissions CRM', subtitle: 'Enquiry → Enrol', description: 'Enquiries, follow-up SLA, assessments, section waitlists, offers, and atomic Student 360 conversion.', badge: 'CRM', tone: 'orange', icon: <UserPlus size={20} aria-hidden="true" /> },
      { href: '/students', category: 'academics', title: 'Students 360', subtitle: 'Profile, Health & QR', description: 'Canonical Student 360, multi-guardian custody, health RBAC isolation, DPDP consents, QR ID/TC/Bonafide & rollover.', badge: 'SIS', tone: 'lavender', icon: <Users size={20} aria-hidden="true" /> },
      { href: '/attendance', category: 'academics', title: 'Attendance & Timetable', subtitle: 'Rapid & Offline Sync', description: 'Clash-free timetable generation, substitutions, rapid roll-call, durable offline queue sync & correction approvals.', badge: 'Daily Ops', tone: 'mint', icon: <CheckSquare size={20} aria-hidden="true" /> },
      { href: '/finance', category: 'admin', title: 'Fees & Double-Entry', subtitle: 'Paise & GST Ledger', description: 'Fee structures in integer paise, idempotent UPI/cash collections, capped refunds, bank reconciliation & Tally XML.', badge: 'Finance', tone: 'aqua', icon: <IndianRupee size={20} aria-hidden="true" /> },
      { href: '/exams', category: 'academics', title: 'Exams, CBT & HPC', subtitle: 'NEP 2020 Results', description: 'Curriculum outcomes, lesson plans, question banks & CBT, marks moderation gate, admit/report cards & NEP 2020 HPC.', badge: 'Academics', tone: 'yellow', icon: <GraduationCap size={20} aria-hidden="true" /> },
      { href: '/lms', category: 'academics', title: t.lmsTitle, subtitle: 'Courses & Live', description: 'LMS courses, window-locked assignments & quizzes with peer isolation, live classrooms, portfolios & discussions.', badge: 'LMS', tone: 'pink', icon: <BookOpen size={20} aria-hidden="true" /> },
      { href: '/communications', category: 'operations', title: 'Communication Hub', subtitle: 'DLT & Failover', description: 'TRAI SMS DLT templates, quiet-hours DND with emergency bypass, WhatsApp/Push-to-SMS failover & credit ledger.', badge: 'Messaging', tone: 'purple', icon: <Mail size={20} aria-hidden="true" /> },
      { href: '/hr', category: 'operations', title: 'HR & Payroll', subtitle: 'POCSO & Payslips', description: 'Staff contracts, POCSO onboarding, attendance lock on finalized payroll, PF/ESI/PT/TDS payslips & exit revocation.', badge: 'HR RBAC', tone: 'blue', icon: <Users size={20} aria-hidden="true" /> },
      { href: '/transport', category: 'operations', title: 'Transport & Fleet', subtitle: 'Live Map & SOS', description: 'Permit-checked buses, interactive live route map SVG, pre-trip safety checklists, PIN dropoff & SOS dispatch.', badge: 'Fleet', tone: 'orange', icon: <Bus size={20} aria-hidden="true" /> },
      { href: '/operations', category: 'operations', title: t.operationsTitle, subtitle: 'Library, Hostel & Care', description: 'Barcode library, hostel capacity, inventory GRN, visitor passes, Nurse clinic isolation, canteen billing & labs.', badge: 'Campus Ops', tone: 'lime', icon: <Wrench size={20} aria-hidden="true" /> },
      { href: '/migration', category: 'admin', title: 'Migration Studio', subtitle: 'CSV/XLSX & Exit', description: 'Bulk roster mapping, fail-closed dry runs with row-level errors, atomic rollback, dedupe merge & tenant exit export.', badge: 'Data Ops', tone: 'sky', icon: <FileSpreadsheet size={20} aria-hidden="true" /> },
      { href: '/analytics', category: 'admin', title: 'BI & Safe AI', subtitle: 'ADR-010 Copilot', description: 'Multi-campus analytics, chronic absenteeism alerts, data completeness checks, saved reports & PII-scrubbed safe AI.', badge: 'BI + AI', tone: 'aqua', icon: <BarChart3 size={20} aria-hidden="true" /> },
      { href: '/integrations', category: 'security', title: 'Integrations Hub', subtitle: 'Biometrics & Tally', description: 'KMS credential refs, ZKTeco/eSSL edge protocol, signed webhooks + DLQ, TallyPrime bridge & UDISE+ exports.', badge: 'Edge & API', tone: 'yellow', icon: <ShieldCheck size={20} aria-hidden="true" /> },
      { href: '/compliance', category: 'security', title: 'Compliance & DR', subtitle: 'DPDP & Backups', description: 'Retention policies, legal-hold erasure blocks, anonymization certificates, KMS key rotation & timed restore drills.', badge: 'Hardening', tone: 'pink', icon: <ShieldCheck size={20} aria-hidden="true" /> },
      { href: '/billing', category: 'admin', title: 'SaaS Billing & Domains', subtitle: 'Plans & White-Label', description: 'Plan entitlements, GST billing profile, DNS domain verification, white-label branding & SLA support tickets.', badge: 'Commercial', tone: 'mint', icon: <Building2 size={20} aria-hidden="true" /> },
      { href: '/security', category: 'security', title: 'Tenant Security', subtitle: 'MFA & Audit Log', description: 'School & campus hierarchy, active device sessions, TOTP MFA enrollment, support grants & immutable audit trail.', badge: 'Security', tone: 'lavender', icon: <ShieldCheck size={20} aria-hidden="true" /> },
      { href: '/help', category: 'portal', title: 'Help, KB & Safe AI', subtitle: 'Tickets & Guides', description: 'Unified SchoolOne Help Center with searchable Knowledge Base, live SLA Support Tickets & grounded Safe AI assistant.', badge: 'New Parity', tone: 'peach', icon: <HelpCircle size={20} aria-hidden="true" /> },
      { href: '/status', category: 'portal', title: 'Platform Status', subtitle: 'Public Incidents', description: 'Public operational status feed and incident timeline synced with Super Admin governance.', badge: 'Public', tone: 'lime', icon: <ShieldCheck size={20} aria-hidden="true" /> },
      { href: '/design-system', category: 'security', title: t.designSystemTitle, subtitle: 'SchoolOne Tokens', description: 'Interactive catalog of unified CampusOS × SchoolOne tokens, 11 pastel tiles, bus map SVG, QR matrix & WCAG 2.2 AA.', badge: 'UI Kit', tone: 'sky', icon: <Palette size={20} aria-hidden="true" /> },
    ],
    [t],
  );

  const visibleSurfaces = useMemo(() => {
    return surfaces.filter((s) => {
      if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
      if (!search.trim()) return true;
      return `${s.title} ${s.subtitle} ${s.description} ${s.href}`.toLowerCase().includes(search.toLowerCase());
    });
  }, [categoryFilter, search, surfaces]);

  const topQuickTiles: QuickAccessTileItem[] = visibleSurfaces.slice(0, 12).map((s) => ({
    id: s.href,
    label: s.title,
    subtitle: s.subtitle,
    tone: s.tone,
    icon: s.icon,
    href: s.href,
    badge: s.badge,
  }));

  return (
    <div style={{ minHeight: '100vh', background: 'var(--cos-canvas)' }}>
      <header style={{ background: '#ffffff', borderBottom: '1px solid var(--cos-border)', position: 'sticky', top: 0, zIndex: 30 }}>
        <div
          style={{
            maxWidth: 1280,
            margin: '0 auto',
            padding: '12px 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <span
              aria-hidden="true"
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'var(--so-hero-gradient)',
                color: '#ffffff',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 800,
                fontSize: 19,
              }}
            >
              C
            </span>
            <div>
              <div style={{ fontWeight: 800, fontSize: 18, color: 'var(--cos-text-primary)' }}>{t.appName}</div>
              <div style={{ fontSize: 11.5, color: 'var(--cos-text-secondary)' }}>Unified SchoolOne Design · Multi-Tenant K–12 OS</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <Link href="/help" className="cos-btn cos-btn-secondary">Help &amp; Safe AI</Link>
            <Link href="/super-admin" className="cos-btn cos-btn-secondary">Super Admin</Link>
            <Link href="/erp" className="cos-btn cos-btn-primary">Open Admin ERP</Link>
            <Link href="/login" className="cos-btn cos-btn-gold">Sign In</Link>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1280, margin: '0 auto', padding: '24px 20px 56px', display: 'grid', gap: 22 }}>
        <HeroBanner
          greeting={`${t.appName} — ${t.tagline}`}
          subtitle="One unified SchoolOne-inspired experience across 25+ Next.js Web ERP routes, NestJS APIs, PostgreSQL 18.6 FORCE RLS, and 6 standalone native Flutter Android apps."
          rightTitle="Platform Coverage"
          rightValue="25 Routes · 6 APKs · 20 Roles"
          actions={
            <>
              <Link href="/portal" className="cos-btn cos-btn-secondary">Parent &amp; Family Portal</Link>
              <Link href="/site" className="cos-btn cos-btn-gold">Public School Site</Link>
            </>
          }
        >
          <div style={{ maxWidth: 520, position: 'relative' }}>
            <Search
              size={18}
              aria-hidden="true"
              style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--cos-brand-600)' }}
            />
            <input
              type="search"
              aria-label="Search workspaces across CampusOS"
              placeholder="Search any module (Fees, Transport, Super Admin, Exams, AI)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                minHeight: 48,
                borderRadius: 999,
                border: 0,
                padding: '0 18px 0 44px',
                fontSize: 14,
                background: '#ffffff',
                color: '#13231b',
                boxShadow: '0 8px 24px rgba(19, 35, 27, 0.14)',
              }}
            />
          </div>
        </HeroBanner>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <h1 style={{ fontSize: 22, margin: 0, fontWeight: 800 }}>CampusOS Workspaces &amp; Portals</h1>
          <div style={{ minWidth: 210 }}>
            <TenantSwitcher
              label="Language / భాష / भाषा"
              value={locale}
              onChange={(val) => setLocale(val as SupportedLocale)}
              options={[
                { id: 'en', label: 'English (Atkinson)' },
                { id: 'te', label: 'తెలుగు (Noto Telugu)' },
                { id: 'hi', label: 'हिन्दी (Noto Devanagari)' },
              ]}
            />
          </div>
        </div>

        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Filter all workspaces..."
          chips={[
            { id: 'all', label: `All (${surfaces.length})`, active: categoryFilter === 'all' },
            { id: 'admin', label: 'Admin & Finance', active: categoryFilter === 'admin' },
            { id: 'academics', label: 'Academics & SIS', active: categoryFilter === 'academics' },
            { id: 'operations', label: 'Ops, HR & Fleet', active: categoryFilter === 'operations' },
            { id: 'security', label: 'Security & SaaS', active: categoryFilter === 'security' },
            { id: 'portal', label: 'Family & Public', active: categoryFilter === 'portal' },
          ]}
          onToggleChip={setCategoryFilter}
        />

        <section aria-label="Quick access tiles">
          <div className="so-section-head">
            <h2>Quick Access</h2>
            <span style={{ fontSize: 13, color: 'var(--cos-text-secondary)', fontWeight: 600 }}>
              Showing {visibleSurfaces.length} wired workspace(s)
            </span>
          </div>
          <QuickAccessGrid items={topQuickTiles} ariaLabel="Top workspace quick access tiles" />
        </section>

        <div className="cos-two-col">
          <EventsCard
            title="Campus Calendar Highlights"
            events={HUB_EVENTS}
            actionLabel="Open Attendance & Calendar"
            actionHref="/attendance"
          />
          <section className="cos-card" aria-label="Beyond-market differentiators">
            <div className="so-section-head">
              <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={18} color="var(--cos-brand-600)" aria-hidden="true" />
                <span>Beyond-Market Architecture</span>
              </h3>
              <StatusBadge label="Active" tone="success" />
            </div>
            <div style={{ display: 'grid', gap: 9 }}>
              {BEYOND_MARKET_ITEMS.slice(0, 4).map((b) => (
                <div key={b.title} style={{ paddingBottom: 8, borderBottom: '1px solid var(--cos-border)' }}>
                  <div style={{ fontWeight: 800, fontSize: 13.5 }}>{b.title}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--cos-text-secondary)' }}>{b.body}</div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="cos-card" aria-label="6 standalone Flutter Android apps">
          <div className="so-section-head">
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Smartphone size={19} color="var(--cos-brand-600)" aria-hidden="true" />
              <span>6 Standalone Native Flutter Apps (SchoolOne UI)</span>
            </h2>
            <StatusBadge label="6/6 APKs Built" tone="success" />
          </div>
          <RuleNote text="All 6 apps share campusos_design, campusos_core, campusos_l10n & campusos_offline with optional live API sync and graceful offline preview." />
          <div className="cos-kpi-grid" style={{ marginTop: 14 }}>
            {FLUTTER_APPS.map((app) => (
              <article
                key={app.pkg}
                style={{
                  border: '1px solid var(--cos-border)',
                  borderRadius: 14,
                  padding: 14,
                  background: 'var(--cos-canvas)',
                  display: 'grid',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{app.name}</strong>
                  <StatusBadge label={app.roles} tone="neutral" />
                </div>
                <span style={{ fontSize: 12.5, color: 'var(--cos-text-secondary)' }}>{app.detail}</span>
                <code style={{ fontSize: 11.5 }}>{app.pkg}</code>
              </article>
            ))}
          </div>
        </section>

        <section aria-label="All CampusOS workspaces">
          <h2 style={{ margin: '0 0 12px', fontSize: 18, fontWeight: 800 }}>Complete Module Directory</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(275px, 1fr))',
              gap: 14,
            }}
          >
            {visibleSurfaces.map((s) => (
              <article key={s.href} className="cos-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className={`so-quick-icon so-tone-${s.tone}`} style={{ width: 40, height: 40, borderRadius: 12, color: '#ffffff', display: 'grid', placeItems: 'center' }} aria-hidden="true">
                    {s.icon}
                  </span>
                  <StatusBadge label={s.badge} tone="neutral" />
                </div>
                <h3 style={{ margin: 0, fontSize: 16.5 }}>{s.title}</h3>
                <p style={{ margin: 0, color: 'var(--cos-text-secondary)', flexGrow: 1, fontSize: 13.5 }}>
                  {s.description}
                </p>
                <Link href={s.href} className="cos-btn cos-btn-primary">Open workspace</Link>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
