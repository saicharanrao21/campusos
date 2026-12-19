'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CreditCard, FileCheck2, Search, Send, Users } from 'lucide-react';
import { formatInrFromPaise } from '@campusos/contracts';
import {
  AppShell,
  Button,
  ErrorRecoveryPanel,
  KpiStrip,
  LiveBusMapSvg,
  PageHeader,
  PermissionDeniedPanel,
  QrBadgeMatrix,
  RuleNote,
  StatusBadge,
  TenantSwitcher,
  Timeline,
  ToastLiveRegion,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface PortalCatalog {
  schoolName: string;
  campuses: { id: string; code: string; name: string; city: string | null }[];
  academicYears: { id: string; name: string; isActive: boolean }[];
  grades: { id: string; code: string; name: string }[];
}

interface TrackedApplication {
  application: {
    id: string;
    trackingCode: string;
    childName: string;
    guardianName: string;
    guardianPhone: string;
    stage: string;
    applicationFeePaise: number;
    applicationFeeStatus: string;
    convertedStudentId: string | null;
  };
  documents: { id: string; docType: string; fileName: string; verifyState: string }[];
  assessments: { id: string; scheduledAt: string; mode: string; completedAt: string | null }[];
  offers: {
    id: string;
    offerCode: string;
    depositAmountPaise: number;
    status: string;
  }[];
  payments: {
    id: string;
    purpose: string;
    amountPaise: number;
    receiptNumber: string | null;
    status: string;
  }[];
  convertedStudent: {
    id: string;
    admissionNumber: string;
    status: string;
  } | null;
}

export default function PortalPage() {
  const [tab, setTab] = useState('apply');
  const [childId, setChildId] = useState('aarav');
  const [familyChildren, setFamilyChildren] = useState<
    { id: string; admissionNumber: string; firstName: string; lastName: string; status: string }[]
  >([]);
  const [liveConsents, setLiveConsents] = useState<
    { id: string; purpose: string; noticeVersion: string; status: string }[]
  >([]);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Applicant portal state
  const [orgSlug, setOrgSlug] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [catalog, setCatalog] = useState<PortalCatalog | null>(null);
  const [campusId, setCampusId] = useState('');
  const [academicYearId, setAcademicYearId] = useState('');
  const [gradeId, setGradeId] = useState('');
  const [childFirstName, setChildFirstName] = useState('Meera');
  const [childLastName, setChildLastName] = useState('Nair');
  const [childDob, setChildDob] = useState('2015-08-14');
  const [guardianName, setGuardianName] = useState('Priya Nair');
  const [guardianPhone, setGuardianPhone] = useState('9876501234');
  const [trackingCode, setTrackingCode] = useState('');
  const [trackPhone, setTrackPhone] = useState('9876501234');
  const [tracked, setTracked] = useState<TrackedApplication | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadFamilyPortal = useCallback(async () => {
    if (!getStoredTokens().accessToken) return;
    try {
      const ov = await apiFetch<{
        students: {
          id: string;
          admissionNumber: string;
          firstName: string;
          lastName: string;
          status: string;
        }[];
      }>('/students/overview');
      setFamilyChildren(ov.students);
      if (ov.students[0]) {
        const target = ov.students.some((s) => s.id === childId) ? childId : ov.students[0].id;
        setChildId(target);
        const detail = await apiFetch<{
          consents: { id: string; purpose: string; noticeVersion: string; status: string }[];
        }>(`/students/${target}/360`);
        setLiveConsents(detail.consents);
      }
    } catch {
      // Guest applicant mode remains available without login
    }
  }, [childId]);

  useEffect(() => {
    void loadFamilyPortal();
  }, [loadFamilyPortal]);

  const activeLiveChild = familyChildren.find((s) => s.id === childId);
  const childSummary = activeLiveChild
    ? {
        name: `${activeLiveChild.firstName} ${activeLiveChild.lastName}`,
        classLabel: `${activeLiveChild.admissionNumber} · Status: ${activeLiveChild.status}`,
        duePaise: 0,
      }
    : childId === 'aarav'
      ? { name: 'Aarav Rao', classLabel: 'Class 6B · Karimnagar Main', duePaise: 1250000 }
      : { name: 'Anvi Rao', classLabel: 'Class 3A · Karimnagar Main', duePaise: 0 };

  const loadSchoolPortalCatalog = async () => {
    setError(null);
    try {
      const params = new URLSearchParams({ orgSlug: orgSlug.trim(), schoolCode: schoolCode.trim() });
      const res = await apiFetch<PortalCatalog>(
        `/admissions/portal/catalog?${params.toString()}`,
        { token: null },
      );
      setCatalog(res);
      if (res.campuses[0]) setCampusId(res.campuses[0].id);
      if (res.academicYears[0]) setAcademicYearId(res.academicYears[0].id);
      if (res.grades[0]) setGradeId(res.grades[0].id);
      notify(`Loaded admissions form for ${res.schoolName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to find active school portal');
    }
  };

  const submitPublicApplication = async () => {
    setError(null);
    try {
      const res = await apiFetch<{ application: { trackingCode: string } }>(
        '/admissions/portal/apply',
        {
          method: 'POST',
          token: null,
          body: JSON.stringify({
            organizationSlug: orgSlug.trim(),
            schoolCode: schoolCode.trim(),
            campusId,
            academicYearId,
            gradeId,
            childFirstName,
            childLastName,
            childDob,
            guardianName,
            guardianPhone,
            submitImmediately: true,
          }),
        },
      );
      setTrackingCode(res.application.trackingCode);
      setTrackPhone(guardianPhone);
      notify(`Application submitted! Tracking ID: ${res.application.trackingCode}`);
      setTab('track');
      const details = await apiFetch<TrackedApplication>('/admissions/portal/track', {
        method: 'POST',
        token: null,
        body: JSON.stringify({
          trackingCode: res.application.trackingCode,
          guardianPhone,
        }),
      });
      setTracked(details);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit application');
    }
  };

  const trackApplication = async () => {
    setError(null);
    try {
      const details = await apiFetch<TrackedApplication>('/admissions/portal/track', {
        method: 'POST',
        token: null,
        body: JSON.stringify({
          trackingCode: trackingCode.trim(),
          guardianPhone: trackPhone.trim(),
        }),
      });
      setTracked(details);
      notify(`Loaded status for ${details.application.trackingCode}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Application lookup failed');
    }
  };

  return (
    <AppShell
      workspaceLabel="APPLICANT & FAMILY PORTAL"
      contextBanner="APPLICANT TRACKER (PHASE 4 LIVE) · MULTI-CHILD FAMILY (PHASE 5)"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'Public Microsite', href: '/site' },
        { label: 'Applicant & Family Portal' },
      ]}
      navItems={[
        { id: 'apply', label: 'Apply Online', icon: <Send size={18} aria-hidden="true" /> },
        { id: 'track', label: 'Track Application', icon: <Search size={18} aria-hidden="true" /> },
        { id: 'family', label: 'My Children', icon: <Users size={18} aria-hidden="true" /> },
        { id: 'fees', label: 'Fee Ledger', icon: <CreditCard size={18} aria-hidden="true" /> },
        { id: 'consents', label: 'DPDP Consents', icon: <FileCheck2 size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle={
        tab === 'apply' || tab === 'track' ? 'Applicant & Parent Portal' : childSummary.name
      }
      headerSubtitle={
        tab === 'apply' || tab === 'track'
          ? 'Submit an online admission application, upload documents, accept offers, and pay sandbox deposits'
          : childSummary.classLabel
      }
      topControls={
        <TenantSwitcher
          label="Selected Child"
          value={childId}
          onChange={setChildId}
          options={
            familyChildren.length > 0
              ? familyChildren.map((c) => ({
                  id: c.id,
                  label: `${c.firstName} ${c.lastName} (${c.admissionNumber})`,
                }))
              : [
                  { id: 'aarav', label: 'Aarav Rao (Class 6B)' },
                  { id: 'anvi', label: 'Anvi Rao (Class 3A)' },
                ]
          }
        />
      }
      headerActions={
        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/admissions" className="cos-btn cos-btn-secondary">
            Admissions CRM
          </Link>
          <Link href="/" className="cos-btn cos-btn-secondary">
            All surfaces
          </Link>
        </div>
      }
    >
      <ToastLiveRegion message={toast} />
      {error ? (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="GUARDIAN or APPLICANT" />
          ) : (
            <ErrorRecoveryPanel title="Portal request blocked" message={error} onRetry={() => setError(null)} />
          )}
        </div>
      ) : null}

      {tab === 'family' || tab === 'fees' || tab === 'consents' ? (
        <div style={{ marginBottom: 16 }}>
          <KpiStrip
            items={[
              {
                id: 'ptl-kids',
                label: 'Linked Children',
                value: String(familyChildren.length > 0 ? familyChildren.length : 2),
                statusText: familyChildren.length > 0 ? 'Live DB records' : 'Sample preview',
                tone: 'success',
                icon: <Users size={18} aria-hidden="true" />,
              },
              {
                id: 'ptl-con',
                label: 'Active Consents',
                value: String(liveConsents.filter((c) => c.status === 'granted').length),
                statusText: 'DPDP purpose scoped',
                tone: 'neutral',
                icon: <FileCheck2 size={18} aria-hidden="true" />,
              },
            ]}
          />
        </div>
      ) : null}

      {tab === 'apply' ? (
        <section className="cos-card" aria-label="Public online application">
          <PageHeader title="Online Admission Application" />
          <div style={{ display: 'grid', gap: 12, maxWidth: 620 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label htmlFor="portal-org-slug">School Organization Slug</label>
                <input
                  id="portal-org-slug"
                  placeholder="e.g. green-valley"
                  value={orgSlug}
                  onChange={(e) => setOrgSlug(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="portal-school-code">School Code</label>
                <input
                  id="portal-school-code"
                  placeholder="e.g. GVS"
                  value={schoolCode}
                  onChange={(e) => setSchoolCode(e.target.value)}
                />
              </div>
            </div>
            <Button variant="secondary" onClick={() => void loadSchoolPortalCatalog()}>
              Load School Admissions Form
            </Button>

            {catalog ? (
              <>
                <StatusBadge label={`Applying to ${catalog.schoolName}`} tone="success" />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div>
                    <label htmlFor="portal-campus">Campus</label>
                    <select id="portal-campus" value={campusId} onChange={(e) => setCampusId(e.target.value)}>
                      {catalog.campuses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="portal-ay">Academic Year</label>
                    <select
                      id="portal-ay"
                      value={academicYearId}
                      onChange={(e) => setAcademicYearId(e.target.value)}
                    >
                      {catalog.academicYears.map((y) => (
                        <option key={y.id} value={y.id}>
                          {y.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="portal-grade">Applying Grade</label>
                    <select id="portal-grade" value={gradeId} onChange={(e) => setGradeId(e.target.value)}>
                      {catalog.grades.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label htmlFor="portal-first">Child First Name</label>
                    <input
                      id="portal-first"
                      value={childFirstName}
                      onChange={(e) => setChildFirstName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="portal-last">Child Last Name</label>
                    <input
                      id="portal-last"
                      value={childLastName}
                      onChange={(e) => setChildLastName(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div>
                    <label htmlFor="portal-dob">Date of Birth</label>
                    <input
                      id="portal-dob"
                      type="date"
                      value={childDob}
                      onChange={(e) => setChildDob(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="portal-gname">Guardian Name</label>
                    <input
                      id="portal-gname"
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="portal-gphone">Guardian Mobile</label>
                    <input
                      id="portal-gphone"
                      value={guardianPhone}
                      onChange={(e) => setGuardianPhone(e.target.value)}
                    />
                  </div>
                </div>
                <Button variant="primary" onClick={() => void submitPublicApplication()}>
                  Submit Online Application
                </Button>
              </>
            ) : null}
          </div>
        </section>
      ) : null}

      {tab === 'track' ? (
        <section className="cos-card" aria-label="Track application status">
          <PageHeader title="Track Application, Accept Offer & Pay Sandbox Deposit" />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end', marginBottom: 16 }}>
            <div>
              <label htmlFor="track-code">Tracking Code</label>
              <input
                id="track-code"
                placeholder="APP-2026-XXXXXX"
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="track-phone">Guardian Phone</label>
              <input
                id="track-phone"
                value={trackPhone}
                onChange={(e) => setTrackPhone(e.target.value)}
              />
            </div>
            <Button variant="primary" onClick={() => void trackApplication()}>
              Check Application Status
            </Button>
          </div>

          {tracked ? (
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <strong>
                  {tracked.application.trackingCode} · {tracked.application.childName}
                </strong>
                <StatusBadge label={`Stage: ${tracked.application.stage}`} tone="neutral" />
                <StatusBadge
                  label={`App Fee: ${tracked.application.applicationFeeStatus}`}
                  tone={tracked.application.applicationFeeStatus === 'sandbox_paid' ? 'success' : 'warning'}
                />
                {tracked.convertedStudent ? (
                  <StatusBadge
                    label={`Enrolled · ${tracked.convertedStudent.admissionNumber}`}
                    tone="success"
                  />
                ) : null}
              </div>

              {tracked.application.applicationFeeStatus === 'unpaid' ? (
                <Button
                  variant="secondary"
                  onClick={() =>
                    void (async () => {
                      const intent = await apiFetch<{ id: string }>(
                        `/admissions/portal/applications/${tracked.application.id}/payment-intents`,
                        {
                          method: 'POST',
                          token: null,
                          body: JSON.stringify({
                            purpose: 'application_fee',
                            amountPaise: tracked.application.applicationFeePaise,
                            trackingCode: tracked.application.trackingCode,
                            guardianPhone: tracked.application.guardianPhone,
                          }),
                        },
                      );
                      await apiFetch(`/admissions/portal/payments/${intent.id}/capture-sandbox`, {
                        method: 'POST',
                        token: null,
                        body: JSON.stringify({
                          trackingCode: tracked.application.trackingCode,
                          guardianPhone: tracked.application.guardianPhone,
                        }),
                      });
                      notify('Application fee sandbox payment captured');
                      await trackApplication();
                    })()
                  }
                >
                  Pay Sandbox Application Fee ({formatInrFromPaise(tracked.application.applicationFeePaise)})
                </Button>
              ) : null}

              {tracked.offers.map((ofr) => (
                <div
                  key={ofr.id}
                  style={{
                    border: '1px solid var(--cos-border)',
                    borderRadius: 10,
                    padding: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>
                    Offer {ofr.offerCode} · Deposit {formatInrFromPaise(ofr.depositAmountPaise)} ({ofr.status})
                  </span>
                  {ofr.status === 'issued' ? (
                    <Button
                      variant="primary"
                      onClick={() =>
                        void (async () => {
                          await apiFetch(`/admissions/portal/offers/${ofr.id}/respond`, {
                            method: 'POST',
                            token: null,
                            body: JSON.stringify({
                              decision: 'accepted',
                              trackingCode: tracked.application.trackingCode,
                              guardianPhone: tracked.application.guardianPhone,
                            }),
                          });
                          notify(`Accepted offer ${ofr.offerCode}`);
                          await trackApplication();
                        })()
                      }
                    >
                      Accept Admission Offer
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === 'family' || tab === 'fees' || tab === 'consents' ? (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="cos-two-col">
            <section className="cos-card" aria-label="Child summary and DPDP consent control">
              <PageHeader title="DPDP Consent & Fee Ledger Summary" />
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <span>Fee Ledger Balance</span>
                <StatusBadge
                  label={
                    childSummary.duePaise > 0 ? `Due ${formatInrFromPaise(childSummary.duePaise)}` : 'No dues'
                  }
                  tone={childSummary.duePaise > 0 ? 'warning' : 'success'}
                />
              </div>
              {activeLiveChild ? (
                <div style={{ display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <Button
                      variant="primary"
                      onClick={() =>
                        void (async () => {
                          await apiFetch(`/students/${activeLiveChild.id}/consents/grant`, {
                            method: 'POST',
                            body: JSON.stringify({
                              purpose: 'transport_alerts',
                              noticeVersion: 'v1.0',
                              evidenceMethod: 'portal_click',
                            }),
                          });
                          notify('Granted transport_alerts consent');
                          await loadFamilyPortal();
                        })()
                      }
                    >
                      Grant Transport Consent
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() =>
                        void (async () => {
                          await apiFetch(`/students/${activeLiveChild.id}/consents/withdraw`, {
                            method: 'POST',
                            body: JSON.stringify({
                              purpose: 'transport_alerts',
                              reason: 'Guardian revoked consent from Portal',
                            }),
                          });
                          notify('Withdrew transport_alerts consent');
                          await loadFamilyPortal();
                        })()
                      }
                    >
                      Withdraw Transport Consent
                    </Button>
                  </div>
                  {liveConsents.map((c) => (
                    <StatusBadge
                      key={c.id}
                      label={`${c.purpose} (${c.noticeVersion}): ${c.status}`}
                      tone={c.status === 'granted' ? 'success' : 'danger'}
                    />
                  ))}
                </div>
              ) : (
                <p style={{ margin: 0, color: 'var(--cos-muted)' }}>
                  Sign in as a Parent/Guardian to manage live DPDP consent grants/withdrawals and view linked children. Wallet displays verified ledger entries only.
                </p>
              )}
            </section>

            <section className="cos-card" aria-label="Timeline">
              <PageHeader title="Recent Updates" />
              <Timeline
                entries={[
                  {
                    id: 't1',
                    timestamp: 'Today, 09:05 AM',
                    title: 'Student 360 & DPDP consent registry active',
                    detail: 'Live family access strictly isolated per verified guardian custody link',
                  },
                  {
                    id: 't2',
                    timestamp: 'Yesterday, 04:15 PM',
                    title: 'Purpose-specific consent ledger initialized',
                    detail: 'DPDP Consent Notice v1.0 · Immutable evidence hash recorded',
                  },
                ]}
              />
            </section>
          </div>

          <div className="cos-two-col">
            <section className="cos-card" aria-label="Live bus map preview">
              <PageHeader title="Live Bus Position (SchoolOne Parity)" subtitle="Bus 12 · North Route · Stop: Rose Avenue" />
              <LiveBusMapSvg
                busLabel="Bus 12"
                progress={0.34}
                highlightStopId="ra"
                stops={[
                  { id: 'gp', name: 'Green Park', time: '07:05', dx: 0.14, dy: 0.78 },
                  { id: 'ra', name: 'Rose Avenue', time: '07:15', dx: 0.34, dy: 0.56 },
                  { id: 'cm', name: 'City Mall', time: '07:25', dx: 0.56, dy: 0.44 },
                  { id: 'lv', name: 'Lake View', time: '07:35', dx: 0.74, dy: 0.3 },
                  { id: 'sg', name: 'School Gate', time: '07:50', dx: 0.88, dy: 0.18 },
                ]}
              />
              <div style={{ marginTop: 10 }}>
                <RuleNote text="Live GPS telemetry connects once INT-006 Maps/GPS credentials are configured. Same vector map ships inside Parent & Driver Flutter apps." />
              </div>
            </section>

            <section className="cos-card" aria-label="QR gate pass and fee receipt" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
              <QrBadgeMatrix seed={`GATE-${childId.toUpperCase()}-2026`} size={104} label="QR Gate Pass" />
              <div style={{ display: 'grid', gap: 6, flex: '1 1 200px' }}>
                <h3 style={{ margin: 0, fontSize: 16 }}>Gate Pass, Receipts &amp; Canteen</h3>
                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--cos-text-secondary)' }}>
                  Show signed QR verification for early pickups, GST receipts, and Bonafide certificates. Manage canteen wallet top-ups inside the Parent App.
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <StatusBadge label="Signed QR Ready" tone="success" />
                  <Link href="/help" className="cos-btn cos-btn-secondary">Help &amp; Support</Link>
                </div>
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
