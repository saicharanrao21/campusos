'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, GraduationCap, LayoutGrid, ShieldCheck } from 'lucide-react';
import type { SupportedLocale } from '@campusos/contracts';
import { FilterBar, HeroBanner, StatusBadge, TenantSwitcher } from '@campusos/ui';
import { WEB_TRANSLATIONS } from '../lib/i18n';

export default function HomePage() {
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const t = WEB_TRANSLATIONS[locale];

  const surfaces = [
    {
      href: '/erp',
      category: 'admin',
      title: t.erpTitle,
      description:
        'Live role-aware Principal & Admin dashboard with KPI strip, rapid 40-student attendance, student directory, fees, admissions & audit trail.',
      badge: 'Live Dashboard',
      icon: <LayoutGrid size={22} aria-hidden="true" />,
    },
    {
      href: '/login',
      category: 'security',
      title: 'Authentication & Tenant Security',
      description:
        'Live database-backed organization onboarding, password + TOTP MFA sign-in, session revocation, hierarchy management, and consented support grants.',
      badge: 'Phase 1 Live',
      icon: <ShieldCheck size={22} aria-hidden="true" />,
    },
    {
      href: '/setup',
      category: 'academics',
      title: 'School Setup & Academic Structure',
      description:
        'Configure school profile, academic years, terms, holidays, buildings, rooms, grades, campus sections, subjects, numbering rules, and campus policies.',
      badge: 'Phase 3 Live',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/admissions',
      category: 'academics',
      title: 'Admissions CRM & Enrolment',
      description:
        'Enquiries, follow-up SLA, campaign attribution, online applications, document verification, assessments, section waitlists, offers, and atomic student conversion.',
      badge: 'Phase 4 Live',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/students',
      category: 'academics',
      title: 'Student 360 & Lifecycle',
      description:
        'Canonical Student 360, multi-guardian custody, health RBAC isolation, DPDP consents & DSRs, QR gate passes, inter-campus transfers, promotion rollover, and QR certificates.',
      badge: 'Phase 5 Live',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/migration',
      category: 'admin',
      title: 'Migration Studio & Exit Export',
      description:
        'CSV/XLSX bulk roster mapping, fail-closed dry runs with row-level error diagnostics, atomic rollback, duplicate merge rollback, and verifiable tenant exit exports.',
      badge: 'Phase 6 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/attendance',
      category: 'academics',
      title: 'Attendance, Timetable & Offline Sync',
      description:
        'Subject allocations, clash-free timetable auto-generation, staff substitutions, rapid attendance, durable offline queue sync, correction approvals, and leaves.',
      badge: 'Phase 7 Live',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/finance',
      category: 'admin',
      title: 'Fees, Receipts & Double-Entry Ledger',
      description:
        'Fee structures in integer paise, idempotent UPI/cash collections, signed webhook verification, capped refunds with reversal journals, bank reconciliation, and Tally XML.',
      badge: 'Phase 8 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/exams',
      category: 'academics',
      title: 'Curriculum, Exams, CBT & NEP HPC',
      description:
        'Curriculum outcomes, lesson plans, homework, syllabus tracking, question banks & CBT, Teacher-scoped marks entry, moderation approval gates, admit/report cards, and NEP 2020 HPC.',
      badge: 'Phase 9 Live',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/communications',
      category: 'operations',
      title: 'Communication Hub, DLT & Failover',
      description:
        'TRAI SMS DLT templates, quiet-hours DND protection with emergency bypass, idempotent retry guard, WhatsApp/Push-to-SMS fallback, and school messaging credit ledger.',
      badge: 'Phase 10 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/hr',
      category: 'operations',
      title: 'HR, Staff Attendance & Payroll',
      description:
        'Employee contracts, POCSO onboarding, attendance lock on finalized payroll, HR/Accountant salary visibility RBAC, PF/ESI/PT/TDS payslips, CPD, and exit access revocation.',
      badge: 'Phase 11 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/transport',
      category: 'operations',
      title: 'Transport, Fleet Safety & Boarding',
      description:
        'Permit-checked buses, GPS ETA routes, pre-trip driver checklists, Driver route isolation, guardian-verified dropoff handoff, and SOS incident alerts.',
      badge: 'Phase 12 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/operations',
      category: 'operations',
      title: t.operationsTitle,
      description:
        'Barcode-locked library circulation, hostel room capacities, GRN inventory, visitor gate badges, Nurse-restricted clinic, direct canteen billing, and lab bookings.',
      badge: 'Phase 13 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/lms',
      category: 'academics',
      title: t.lmsTitle,
      description:
        'LMS courses & units, window-locked quizzes & assignments with peer isolation, live/recorded classrooms, portfolios, discussions, and Principal dashboard.',
      badge: 'Phase 14 Live',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/site',
      category: 'portal',
      title: t.publicSiteTitle,
      description:
        'Public school microsite with live campus/grade discovery, custom branding, direct admissions enquiry intake, and Telugu/Hindi/English support.',
      badge: 'Public Portal',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/portal',
      category: 'portal',
      title: t.portalTitle,
      description:
        'Multi-child parent dashboard, transparent fee ledger, purpose-specific consent controls, and live applicant admissions portal.',
      badge: 'Family Portal',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/analytics',
      category: 'admin',
      title: 'BI Analytics, Report Builder & Safe AI',
      description:
        'Multi-campus analytics, chronic absenteeism alerts, data completeness quality checks, custom saved reports, ADR-010 safe AI query guardrail, and drafting approvals.',
      badge: 'Phase 17 Live',
      icon: <LayoutGrid size={22} aria-hidden="true" />,
    },
    {
      href: '/integrations',
      category: 'security',
      title: 'Integrations Hub, Biometrics & Exports',
      description:
        'KMS credential refs, ZKTeco/eSSL biometric edge protocol with clock-drift & deduplication guards, signed webhook DLQ, TallyPrime bridge, and UDISE+ exports.',
      badge: 'Phase 16 Live',
      icon: <ShieldCheck size={22} aria-hidden="true" />,
    },
    {
      href: '/compliance',
      category: 'security',
      title: 'Hardening, DPDP Erasure, KMS & DR Drills',
      description:
        'Data retention policies, active legal-hold erasure blocks, cryptographic anonymization certificates, KMS key rotation, and timed PostgreSQL backup/restore verification drills.',
      badge: 'Phase 18 Live',
      icon: <ShieldCheck size={22} aria-hidden="true" />,
    },
    {
      href: '/billing',
      category: 'admin',
      title: 'Organization Billing, Domains & Support',
      description:
        'Live SaaS commercial control plane: plan entitlements, GST billing profile, custom domain verification, white-label branding, and SLA support tickets.',
      badge: 'Phase 2 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/security',
      category: 'security',
      title: 'Tenant Security, Sessions & Audit Log',
      description:
        'School & campus hierarchy, active device session management, TOTP MFA enrollment, support grants, and immutable append-only audit trail.',
      badge: 'Security Console',
      icon: <ShieldCheck size={22} aria-hidden="true" />,
    },
    {
      href: '/super-admin',
      category: 'security',
      title: t.superAdminTitle,
      description:
        'Multi-tenant trust/school provisioning, subscription plans, entitlements, consented support access, and platform status controls.',
      badge: 'Platform Console',
      icon: <ShieldCheck size={22} aria-hidden="true" />,
    },
    {
      href: '/status',
      category: 'portal',
      title: 'Public Platform Status',
      description: 'Public incident timeline and operational status feed.',
      badge: 'Operational Status',
      icon: <ShieldCheck size={22} aria-hidden="true" />,
    },
    {
      href: '/design-system',
      category: 'security',
      title: t.designSystemTitle,
      description:
        'Interactive catalog of CampusOS UI primitives, WCAG 2.2 AA contrast & 48px touch target checks, offline sync states, and Indic font rendering.',
      badge: 'UI Kit',
      icon: <LayoutGrid size={22} aria-hidden="true" />,
    },
  ];

  const visibleSurfaces = useMemo(() => {
    return surfaces.filter((s) => {
      if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
      if (!search.trim()) return true;
      return `${s.title} ${s.description} ${s.href}`.toLowerCase().includes(search.toLowerCase());
    });
  }, [categoryFilter, search, surfaces]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--cos-canvas)' }}>
      <header
        style={{
          background: 'var(--cos-brand-950)',
          color: '#ffffff',
          borderBottom: '1px solid #1d2e53',
        }}
      >
        <div
          style={{
            maxWidth: 1240,
            margin: '0 auto',
            padding: '16px 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span
              aria-hidden="true"
              style={{
                width: 40,
                height: 40,
                borderRadius: 11,
                background: 'var(--cos-brand-600)',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 800,
                fontSize: 20,
              }}
            >
              C
            </span>
            <div>
              <div style={{ fontWeight: 800, fontSize: 19 }}>{t.appName}</div>
              <div style={{ fontSize: 12, color: '#b8c5df' }}>Multi-Tenant K–12 School Operating System</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <Link href="/erp" className="cos-btn cos-btn-primary">
              Open ERP Dashboard
            </Link>
            <Link href="/login" className="cos-btn cos-btn-secondary">
              Sign In / Onboard
            </Link>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1240, margin: '0 auto', padding: '28px 20px 56px', display: 'grid', gap: 22 }}>
        <HeroBanner
          greeting={`${t.appName} — ${t.tagline}`}
          subtitle="India-first multi-tenant K-12 operating system with PostgreSQL 18.6 FORCE RLS, 20-role RBAC, append-only ledger, 25 web consoles, and 4 native Flutter apps."
          rightTitle="Platform Coverage"
          rightValue="25 Routes · 303 APIs · 4 Mobile Apps"
          actions={
            <>
              <Link href="/site" className="cos-btn cos-btn-secondary">
                Public School Site
              </Link>
              <Link href="/portal" className="cos-btn cos-btn-gold">
                Parent &amp; Applicant Portal
              </Link>
            </>
          }
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <h1 style={{ fontSize: 24, margin: 0 }}>CampusOS Workspaces &amp; Portals</h1>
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
          searchPlaceholder="Filter workspaces (e.g. Finance, Admissions, LMS, Compliance)..."
          chips={[
            { id: 'all', label: `All (${surfaces.length})`, active: categoryFilter === 'all' },
            { id: 'admin', label: 'Admin & Finance', active: categoryFilter === 'admin' },
            { id: 'academics', label: 'Academics & Students', active: categoryFilter === 'academics' },
            { id: 'operations', label: 'Ops, HR & Fleet', active: categoryFilter === 'operations' },
            { id: 'security', label: 'Security & DR', active: categoryFilter === 'security' },
            { id: 'portal', label: 'Public & Family Portals', active: categoryFilter === 'portal' },
          ]}
          onToggleChip={setCategoryFilter}
        />

        <section
          aria-label="CampusOS workspaces"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(275px, 1fr))',
            gap: 16,
          }}
        >
          {visibleSurfaces.map((s) => (
            <article key={s.href} className="cos-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 10,
                    background: 'var(--cos-brand-100)',
                    color: 'var(--cos-brand-700)',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  {s.icon}
                </span>
                <StatusBadge label={s.badge} tone="neutral" />
              </div>
              <h2 style={{ margin: 0, fontSize: 18 }}>{s.title}</h2>
              <p style={{ margin: 0, color: 'var(--cos-text-secondary)', flexGrow: 1, fontSize: 14 }}>
                {s.description}
              </p>
              <Link href={s.href} className="cos-btn cos-btn-primary">
                <span>Open workspace</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
