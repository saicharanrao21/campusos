'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { GraduationCap, MapPin, Send } from 'lucide-react';
import type { SupportedLocale } from '@campusos/contracts';
import {
  Button,
  ErrorRecoveryPanel,
  LoadingDashboardSkeleton,
  PageHeader,
  StatusBadge,
  TenantSwitcher,
  ToastLiveRegion,
} from '@campusos/ui';
import { apiFetch } from '../../lib/api-client';
import { WEB_TRANSLATIONS } from '../../lib/i18n';

interface PublicSiteCatalog {
  organizationId: string;
  schoolId: string;
  schoolName: string;
  brandTitle: string;
  primaryColor: string;
  campuses: { id: string; code: string; name: string; city: string | null }[];
  grades: { id: string; code: string; name: string }[];
  academicYears: { id: string; name: string; isActive: boolean }[];
  featuredCourses: string[];
}

export default function PublicMicrositePage() {
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [orgSlug, setOrgSlug] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [site, setSite] = useState<PublicSiteCatalog | null>(null);
  const [childName, setChildName] = useState('Saanvi Rao');
  const [parentName, setParentName] = useState('Prakash Rao');
  const [parentPhone, setParentPhone] = useState('9848055443');
  const [notes, setNotes] = useState('Seeking admission enquiry for 2026-27');
  const [submittedEnquiryId, setSubmittedEnquiryId] = useState<string | null>(null);
  const [loadingSite, setLoadingSite] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const t = WEB_TRANSLATIONS[locale];

  const loadSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedEnquiryId(null);
    setLoadingSite(true);
    try {
      const res = await apiFetch<PublicSiteCatalog>(
        `/lms/public-site?orgSlug=${encodeURIComponent(orgSlug.trim())}&schoolCode=${encodeURIComponent(schoolCode.trim())}`,
        { token: null },
      );
      setSite(res);
    } catch (err) {
      setSite(null);
      setError(err instanceof Error ? err.message : 'Unable to load school microsite');
    } finally {
      setLoadingSite(false);
    }
  };

  const submitEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!site || !site.campuses[0]) return;
    setError(null);
    try {
      const res = await apiFetch<{ id: string }>('/lms/public-site/enquiry', {
        method: 'POST',
        token: null,
        body: JSON.stringify({
          organizationSlug: orgSlug.trim(),
          schoolCode: schoolCode.trim(),
          campusId: site.campuses[0].id,
          academicYearId: site.academicYears[0]?.id,
          gradeId: site.grades[0]?.id,
          childName,
          parentName,
          parentPhone,
          notes,
        }),
      });
      setSubmittedEnquiryId(res.id);
      setToast('Admissions enquiry submitted to school counselors!');
      setTimeout(() => setToast(null), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit public enquiry');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--cos-canvas)' }}>
      <ToastLiveRegion message={toast} />
      <header
        style={{
          background: 'linear-gradient(135deg, #101b35 0%, #142544 100%)',
          color: '#ffffff',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div
          style={{
            maxWidth: 960,
            margin: '0 auto',
            padding: '14px 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <GraduationCap size={20} color="#93c5fd" aria-hidden="true" />
            <span style={{ fontWeight: 700, fontSize: 16 }}>CampusOS Public School Microsite</span>
          </div>
          <nav aria-label="Microsite links" style={{ display: 'flex', gap: 8 }}>
            <Link
              href="/portal"
              className="cos-btn cos-btn-ghost"
              style={{ color: '#e2e8f0', border: '1px solid rgba(255,255,255,0.2)' }}
            >
              Applicant Portal
            </Link>
            <Link href="/login" className="cos-btn cos-btn-secondary">
              Staff Sign In
            </Link>
          </nav>
        </div>
      </header>

      <main style={{ maxWidth: 960, margin: '28px auto', padding: '0 20px 44px' }}>
        <section
          className="cos-hero-banner"
          aria-label="Public microsite overview"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 16,
            flexWrap: 'wrap',
            marginBottom: 20,
          }}
        >
          <div style={{ flex: '1 1 320px' }}>
            <StatusBadge label="Public School Website · CAT-128" tone="success" />
            <h1 style={{ fontSize: 30, margin: '10px 0 6px', color: '#ffffff' }}>{t.publicSiteTitle}</h1>
            <p style={{ margin: 0, color: '#e2e8f0' }}>
              Explore verified school campuses, CBSE/State programs, and submit an admissions enquiry directly to the school CRM.
            </p>
          </div>
          <div
            style={{
              minWidth: 210,
              background: '#ffffff',
              color: 'var(--cos-text)',
              padding: 10,
              borderRadius: 12,
            }}
          >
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
        </section>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorRecoveryPanel title="School Lookup Error" message={error} />
        </div>
      )}

      <section className="cos-card" aria-label="Look up school microsite" style={{ marginBottom: 20 }}>
        <PageHeader title="Find Your School Microsite" />
        <form onSubmit={(e) => void loadSite(e)} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label style={{ display: 'grid', gap: 6, flex: '1 1 200px' }}>
            <span>Organization Slug</span>
            <input
              type="text"
              required
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
              placeholder="e.g. nalanda-school"
              style={{ minHeight: 48, padding: '0 12px', borderRadius: 10, border: '1px solid var(--cos-line)' }}
            />
          </label>
          <label style={{ display: 'grid', gap: 6, flex: '1 1 160px' }}>
            <span>School Code</span>
            <input
              type="text"
              required
              value={schoolCode}
              onChange={(e) => setSchoolCode(e.target.value)}
              placeholder="e.g. NLD"
              style={{ minHeight: 48, padding: '0 12px', borderRadius: 10, border: '1px solid var(--cos-line)' }}
            />
          </label>
          <Button type="submit" variant="primary">
            Load School Microsite
          </Button>
        </form>
      </section>

      {loadingSite ? <LoadingDashboardSkeleton /> : null}

      {site && (
        <div style={{ display: 'grid', gap: 20 }}>
          <section className="cos-card" aria-label="School highlights">
            <h2 style={{ margin: '0 0 8px' }}>{site.brandTitle}</h2>
            <p style={{ margin: '0 0 12px', color: 'var(--cos-muted)' }}>
              Official School Portal: <strong>{site.schoolName}</strong> · Academic Years: {site.academicYears.map((y) => y.name).join(', ') || '2026-27'}
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {site.campuses.map((c) => (
                <div key={c.id} className="cos-card" style={{ padding: 12, flex: '1 1 200px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={16} aria-hidden="true" />
                    <strong>{c.name}</strong>
                  </div>
                  <div style={{ color: 'var(--cos-muted)', fontSize: 14 }}>Code: {c.code}{c.city ? ` · ${c.city}` : ''}</div>
                </div>
              ))}
              {site.grades.length > 0 && (
                <div className="cos-card" style={{ padding: 12, flex: '1 1 200px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <GraduationCap size={16} aria-hidden="true" />
                    <strong>Grades Offered</strong>
                  </div>
                  <div style={{ color: 'var(--cos-muted)', fontSize: 14 }}>
                    {site.grades.map((g) => g.name).join(', ')}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="cos-card" aria-label="Public admissions enquiry form">
            <PageHeader title="Submit Admissions Enquiry" />
            <form onSubmit={(e) => void submitEnquiry(e)} style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                <label style={{ display: 'grid', gap: 6 }}>
                  <span>Child Full Name</span>
                  <input
                    type="text"
                    required
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    style={{ minHeight: 48, padding: '0 12px', borderRadius: 10, border: '1px solid var(--cos-line)' }}
                  />
                </label>
                <label style={{ display: 'grid', gap: 6 }}>
                  <span>Parent / Guardian Name</span>
                  <input
                    type="text"
                    required
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    style={{ minHeight: 48, padding: '0 12px', borderRadius: 10, border: '1px solid var(--cos-line)' }}
                  />
                </label>
                <label style={{ display: 'grid', gap: 6 }}>
                  <span>Mobile Number</span>
                  <input
                    type="tel"
                    required
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    style={{ minHeight: 48, padding: '0 12px', borderRadius: 10, border: '1px solid var(--cos-line)' }}
                  />
                </label>
              </div>
              <label style={{ display: 'grid', gap: 6 }}>
                <span>Enquiry Notes</span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  style={{ minHeight: 48, padding: '0 12px', borderRadius: 10, border: '1px solid var(--cos-line)' }}
                />
              </label>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <Button type="submit" variant="primary">
                  <Send size={16} aria-hidden="true" />
                  <span>Submit Public Enquiry</span>
                </Button>
                <Link href="/portal" className="cos-btn cos-btn-secondary">
                  Continue to Applicant Portal
                </Link>
              </div>
              {submittedEnquiryId && (
                <StatusBadge label={`Enquiry Logged: ${submittedEnquiryId.slice(0, 8)}`} tone="success" />
              )}
            </form>
          </section>
        </div>
      )}
      </main>
    </div>
  );
}
