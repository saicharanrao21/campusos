'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, GraduationCap, LayoutGrid, ShieldCheck } from 'lucide-react';
import { formatInrFromPaise, type SupportedLocale } from '@campusos/contracts';
import { StatusBadge, TenantSwitcher } from '@campusos/ui';
import { WEB_TRANSLATIONS } from '../lib/i18n';

export default function HomePage() {
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const t = WEB_TRANSLATIONS[locale];

  const surfaces = [
    {
      href: '/login',
      title: 'Authentication & Tenant Security',
      description:
        'Live database-backed organization onboarding, password + TOTP MFA sign-in, session revocation, hierarchy management, and consented support grants.',
      badge: 'Phase 1 Live',
      icon: <ShieldCheck size={22} aria-hidden="true" />,
    },
    {
      href: '/billing',
      title: 'Organization Billing, Domains & Support',
      description:
        'Live SaaS commercial control plane: plan entitlements, GST billing profile, custom domain verification, white-label branding, and SLA support tickets.',
      badge: 'Phase 2 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/status',
      title: 'Public Platform Status',
      description: 'Public incident timeline and operational status feed.',
      badge: 'Phase 2 Live',
      icon: <ShieldCheck size={22} aria-hidden="true" />,
    },
    {
      href: '/setup',
      title: 'School Setup & Academic Structure',
      description:
        'Configure school profile, academic years, terms, holidays, buildings, rooms, grades, campus sections, subjects, numbering rules, and campus policies.',
      badge: 'Phase 3 Live',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/admissions',
      title: 'Admissions CRM & Enrolment',
      description:
        'Enquiries, follow-up SLA, campaign attribution, online applications, document verification, assessments, section waitlists, offers, and atomic student conversion.',
      badge: 'Phase 4 Live',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/students',
      title: 'Student 360 & Lifecycle',
      description:
        'Canonical Student 360, multi-guardian custody, health RBAC isolation, DPDP consents & DSRs, QR gate passes, inter-campus transfers, promotion rollover, and QR certificates.',
      badge: 'Phase 5 Live',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/migration',
      title: 'Migration Studio & Exit Export',
      description:
        'CSV/XLSX bulk roster mapping, fail-closed dry runs with row-level error diagnostics, atomic rollback, duplicate merge rollback, and verifiable tenant exit exports.',
      badge: 'Phase 6 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/attendance',
      title: 'Attendance, Timetable & Offline Sync',
      description:
        'Subject allocations, clash-free timetable auto-generation, staff substitutions, rapid attendance, durable offline queue sync, correction approvals, and leaves.',
      badge: 'Phase 7 Live',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/finance',
      title: 'Fees, Receipts & Double-Entry Ledger',
      description:
        'Fee structures in integer paise, idempotent UPI/cash collections, signed webhook verification, capped refunds with reversal journals, bank reconciliation, and Tally XML.',
      badge: 'Phase 8 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/exams',
      title: 'Curriculum, Exams, CBT & NEP HPC',
      description:
        'Curriculum outcomes, lesson plans, homework, syllabus tracking, question banks & CBT, Teacher-scoped marks entry, moderation approval gates, admit/report cards, and NEP 2020 HPC.',
      badge: 'Phase 9 Live',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/communications',
      title: 'Communication Hub, DLT & Failover',
      description:
        'TRAI SMS DLT templates, quiet-hours DND protection with emergency bypass, idempotent retry guard, WhatsApp/Push-to-SMS fallback, and school messaging credit ledger.',
      badge: 'Phase 10 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/hr',
      title: 'HR, Staff Attendance & Payroll',
      description:
        'Employee contracts, POCSO onboarding, attendance lock on finalized payroll, HR/Accountant salary visibility RBAC, PF/ESI/PT/TDS payslips, CPD, and exit access revocation.',
      badge: 'Phase 11 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/transport',
      title: 'Transport, Fleet Safety & Boarding',
      description:
        'Permit-checked buses, GPS ETA routes, pre-trip driver checklists, Driver route isolation, guardian-verified dropoff handoff, and SOS incident alerts.',
      badge: 'Phase 12 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/operations',
      title: t.operationsTitle,
      description:
        'Barcode-locked library circulation, hostel room capacities, GRN inventory, visitor gate badges, Nurse-restricted clinic, direct canteen billing, and lab bookings.',
      badge: 'Phase 13 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/lms',
      title: t.lmsTitle,
      description:
        'LMS courses & units, window-locked quizzes & assignments with peer isolation, live/recorded classrooms, portfolios, discussions, and Principal dashboard.',
      badge: 'Phase 14 Live',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/site',
      title: t.publicSiteTitle,
      description:
        'Public school microsite with live campus/grade discovery, custom branding, direct admissions enquiry intake, and Telugu/Hindi/English support.',
      badge: 'Phase 14 Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/integrations',
      title: 'Integrations Hub, Biometrics & Exports',
      description:
        'KMS credential refs, ZKTeco/eSSL biometric edge protocol with clock-drift & deduplication guards, signed webhook DLQ, TallyPrime bridge, and UDISE+ exports.',
      badge: 'Phase 16 Live',
      icon: <ShieldCheck size={22} aria-hidden="true" />,
    },
    {
      href: '/analytics',
      title: 'BI Analytics, Report Builder & Safe AI',
      description:
        'Multi-campus analytics, chronic absenteeism alerts, data completeness quality checks, custom saved reports, ADR-010 safe AI query guardrail, and drafting approvals.',
      badge: 'Phase 17 Live',
      icon: <LayoutGrid size={22} aria-hidden="true" />,
    },
    {
      href: '/compliance',
      title: 'Hardening, DPDP Erasure, KMS & DR Drills',
      description:
        'Data retention policies, active legal-hold erasure blocks, cryptographic anonymization certificates, KMS key rotation, and timed PostgreSQL backup/restore verification drills.',
      badge: 'Phase 18 Live',
      icon: <ShieldCheck size={22} aria-hidden="true" />,
    },
    {
      href: '/erp',
      title: t.erpTitle,
      description:
        'Principal & staff console covering overview priorities, 40-student rapid attendance, student directory, fees & reconciliation, admissions pipeline, and communication centre.',
      badge: 'Phase 0 Prototype',
      icon: <GraduationCap size={22} aria-hidden="true" />,
    },
    {
      href: '/super-admin',
      title: t.superAdminTitle,
      description:
        'Multi-tenant trust/school provisioning, subscription plans, entitlements, consented support access, and platform status controls.',
      badge: 'Phase 1–2 Surface',
      icon: <ShieldCheck size={22} aria-hidden="true" />,
    },
    {
      href: '/portal',
      title: t.portalTitle,
      description:
        'Multi-child parent dashboard, transparent fee ledger, purpose-specific consent controls, and live applicant admissions portal.',
      badge: 'Phase 4 Portal Live',
      icon: <Building2 size={22} aria-hidden="true" />,
    },
    {
      href: '/design-system',
      title: t.designSystemTitle,
      description:
        'Interactive catalog of all 25 CampusOS UI primitives, WCAG 2.2 AA contrast & 48px touch target checks, offline sync states, and Indic font rendering.',
      badge: 'Verified System',
      icon: <LayoutGrid size={22} aria-hidden="true" />,
    },
  ];

  return (
    <main style={{ maxWidth: 1180, margin: '0 auto', padding: '40px 20px' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 20,
          flexWrap: 'wrap',
          marginBottom: 32,
        }}
      >
        <div>
          <StatusBadge label="Phase 0 Foundation · Design & Architecture" tone="success" />
          <h1 style={{ fontSize: 'clamp(30px, 4vw, 42px)', margin: '12px 0 8px' }}>{t.appName}</h1>
          <p style={{ margin: 0, color: 'var(--cos-muted)', maxWidth: 680 }}>{t.tagline}</p>
        </div>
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
      </header>

      <section
        aria-label="CampusOS workspaces"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 18,
          marginBottom: 28,
        }}
      >
        {surfaces.map((s) => (
          <article key={s.href} className="cos-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: 'var(--cos-green-tint)',
                  color: 'var(--cos-green-dark)',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {s.icon}
              </span>
              <StatusBadge label={s.badge} tone="neutral" />
            </div>
            <h2 style={{ margin: 0, fontSize: 20 }}>{s.title}</h2>
            <p style={{ margin: 0, color: 'var(--cos-muted)', flexGrow: 1 }}>{s.description}</p>
            <Link href={s.href} className="cos-btn cos-btn-primary">
              <span>Open workspace</span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </article>
        ))}
      </section>

      <section className="cos-card" aria-label="Architecture baseline summary">
        <h2 style={{ margin: '0 0 10px', fontSize: 18 }}>Verified Phase 0 Baseline</h2>
        <p style={{ margin: 0, color: 'var(--cos-muted)' }}>
          Multi-tenant PostgreSQL RLS (`Organization → School → Campus`), append-only audit ledger, integer minor-unit
          money formatting ({formatInrFromPaise(1250000)}), WCAG 2.2 AA 48px touch targets, and Flutter 4-target
          monorepo (`Parent`, `Student`, `Teacher`, `Driver`).
        </p>
      </section>
    </main>
  );
}
