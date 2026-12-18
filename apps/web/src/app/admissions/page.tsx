'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileCheck2,
  GitMerge,
  UserPlus,
} from 'lucide-react';
import { formatInrFromPaise } from '@campusos/contracts';
import {
  AppShell,
  Button,
  EmptyState,
  ErrorRecoveryPanel,
  KpiStrip,
  LoadingDashboardSkeleton,
  PageHeader,
  PermissionDeniedPanel,
  StatusBadge,
  ToastLiveRegion,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface AdmissionsOverview {
  schools: { id: string; code: string; name: string }[];
  campuses: { id: string; schoolId: string; code: string; name: string }[];
  academicYears: { id: string; name: string }[];
  grades: { id: string; code: string; name: string }[];
  sections: {
    id: string;
    campusId: string;
    gradeId: string;
    academicYearId: string;
    name: string;
    capacity: number;
    enrolledCount: number;
    heldOfferCount: number;
    availableSeats: number;
  }[];
  sources: { id: string; name: string; channel: string; budgetPaise: number; utmCampaign: string | null }[];
  enquiries: {
    id: string;
    childName: string;
    guardianName: string;
    guardianPhone: string;
    stage: string;
    gradeId: string;
    campusId: string;
    assignedToUserId: string | null;
  }[];
  followups: {
    id: string;
    enquiryId: string;
    channel: string;
    summary: string;
    outcome: string;
    slaStatus: string;
  }[];
  applications: {
    id: string;
    trackingCode: string;
    childFirstName: string;
    childLastName: string;
    childDob: string;
    guardianName: string;
    guardianPhone: string;
    gradeId: string;
    campusId: string;
    academicYearId: string;
    stage: string;
    applicationFeeStatus: string;
    convertedStudentId: string | null;
  }[];
  documents: {
    id: string;
    applicationId: string;
    docType: string;
    fileName: string;
    verifyState: string;
  }[];
  assessments: {
    id: string;
    applicationId: string;
    mode: string;
    totalScore: number | null;
    recommendation: string | null;
    scheduledAt: string;
  }[];
  waitlists: {
    id: string;
    applicationId: string;
    position: number;
    priorityReason: string;
    status: string;
  }[];
  offers: {
    id: string;
    applicationId: string;
    sectionId: string;
    offerCode: string;
    depositAmountPaise: number;
    status: string;
  }[];
  payments: {
    id: string;
    applicationId: string;
    purpose: string;
    amountPaise: number;
    receiptNumber: string | null;
    status: string;
  }[];
  duplicates: {
    id: string;
    sourceEntityType: string;
    matchedEntityType: string;
    matchScore: number;
    matchReasons: string[];
    status: string;
  }[];
  recentStudents: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
    status: string;
  }[];
  staffDirectory: { userId: string; displayName: string; roleId: string }[];
}

export default function AdmissionsPage() {
  const [tab, setTab] = useState('enquiries');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<AdmissionsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [selectedSchoolId, setSelectedSchoolId] = useState('');
  const [selectedCampusId, setSelectedCampusId] = useState('');
  const [selectedAyId, setSelectedAyId] = useState('');
  const [selectedGradeId, setSelectedGradeId] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');

  // Form inputs
  const [srcName, setSrcName] = useState('Karimnagar Summer Drive');
  const [enqChildName, setEnqChildName] = useState('Aarav Sharma');
  const [enqGuardianName, setEnqGuardianName] = useState('Rajesh Sharma');
  const [enqGuardianPhone, setEnqGuardianPhone] = useState('9876543210');
  const [enqDob, setEnqDob] = useState('2015-05-12');
  const [enqFollowupSummary, setEnqFollowupSummary] = useState('Parent visited campus & requested Grade 6 syllabus');
  const [selectedAppId, setSelectedAppId] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadOverview = useCallback(async () => {
    if (!getStoredTokens().accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    setError(null);
    try {
      const res = await apiFetch<AdmissionsOverview>('/admissions/overview');
      setData(res);
      if (res.schools[0] && !selectedSchoolId) setSelectedSchoolId(res.schools[0].id);
      if (res.campuses[0] && !selectedCampusId) setSelectedCampusId(res.campuses[0].id);
      if (res.academicYears[0] && !selectedAyId) setSelectedAyId(res.academicYears[0].id);
      if (res.grades[0] && !selectedGradeId) setSelectedGradeId(res.grades[0].id);
      if (res.sections[0] && !selectedSectionId) setSelectedSectionId(res.sections[0].id);
      if (res.applications[0] && !selectedAppId) setSelectedAppId(res.applications[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admissions pipeline');
    }
  }, [selectedAppId, selectedAyId, selectedCampusId, selectedGradeId, selectedSchoolId, selectedSectionId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const runAction = async (label: string, fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
      notify(label);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : `${label} failed`);
    }
  };

  if (!hasToken) {
    return (
      <main style={{ maxWidth: 820, margin: '48px auto', padding: '0 20px' }}>
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>Admissions CRM & Enrolment</h1>
        <EmptyState
          title="Sign in as Admissions Officer or School Admin"
          description="Use an authenticated session with admissions permissions, or visit the Applicant Portal for prospective parents."
          action={
            <div style={{ display: 'flex', gap: 10 }}>
              <Link href="/login" className="cos-btn cos-btn-primary">
                Go to Sign In
              </Link>
              <Link href="/portal" className="cos-btn cos-btn-secondary">
                Applicant Portal
              </Link>
            </div>
          }
        />
      </main>
    );
  }

  return (
    <AppShell
      workspaceLabel="ADMISSIONS CRM · PHASE 4"
      contextBanner="ENQUIRY → APPLICATION → ASSESSMENT → OFFER → CANONICAL STUDENT"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'Admissions CRM' },
      ]}
      navItems={[
        { id: 'enquiries', label: 'Enquiries & Attribution', icon: <UserPlus size={18} aria-hidden="true" /> },
        { id: 'applications', label: 'Applications & Docs', icon: <FileCheck2 size={18} aria-hidden="true" /> },
        { id: 'capacity', label: 'Assessments & Waitlist', icon: <ClipboardList size={18} aria-hidden="true" /> },
        { id: 'offers', label: 'Offers, Payments & Convert', icon: <CreditCard size={18} aria-hidden="true" /> },
        { id: 'duplicates', label: 'Duplicate Queue', icon: <GitMerge size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="Admissions CRM & Enrolment"
      headerSubtitle="Manage campaigns, SLA follow-ups, section capacities, sandbox deposits, and atomic student conversion"
      headerActions={
        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/setup" className="cos-btn cos-btn-secondary">
            School Setup
          </Link>
          <Link href="/portal" className="cos-btn cos-btn-secondary">
            Applicant Portal
          </Link>
        </div>
      }
    >
      <ToastLiveRegion message={toast} />
      {error ? (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="ADMISSIONS_COUNSELOR or SCHOOL_ADMIN" />
          ) : (
            <ErrorRecoveryPanel
              title="Admissions operation interrupted"
              message={error}
              onRetry={() => void loadOverview()}
            />
          )}
        </div>
      ) : null}

      {!data && !error ? <LoadingDashboardSkeleton /> : null}

      {data ? (
        <div style={{ marginBottom: 20 }}>
          <KpiStrip
            items={[
              {
                id: 'kpi-enq',
                label: 'Active Enquiries',
                value: String(data.enquiries.length),
                statusText: `${data.sources.length} sources`,
                tone: 'neutral',
                icon: <UserPlus size={18} aria-hidden="true" />,
              },
              {
                id: 'kpi-app',
                label: 'Applications',
                value: String(data.applications.length),
                statusText: `${data.waitlists.filter((w) => w.status === 'waiting').length} waitlisted`,
                tone: 'warning',
                icon: <FileCheck2 size={18} aria-hidden="true" />,
              },
              {
                id: 'kpi-ofr',
                label: 'Offers Issued',
                value: String(data.offers.length),
                statusText: `${data.offers.filter((o) => o.status === 'accepted').length} accepted`,
                tone: 'success',
                icon: <CheckCircle2 size={18} aria-hidden="true" />,
              },
              {
                id: 'kpi-conv',
                label: 'Enrolled Students',
                value: String(data.recentStudents.length),
                statusText: `${data.duplicates.filter((d) => d.status === 'open').length} dup flags`,
                tone: data.duplicates.some((d) => d.status === 'open') ? 'warning' : 'success',
                icon: <GitMerge size={18} aria-hidden="true" />,
              },
            ]}
          />
        </div>
      ) : null}

      {/* Context bar */}
      {data ? (
        <section className="cos-card" style={{ marginBottom: 16 }} aria-label="Target admissions context">
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
            <div style={{ minWidth: 170 }}>
              <label htmlFor="adm-school">School</label>
              <select
                id="adm-school"
                value={selectedSchoolId}
                onChange={(e) => setSelectedSchoolId(e.target.value)}
              >
                {data.schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ minWidth: 170 }}>
              <label htmlFor="adm-campus">Campus</label>
              <select
                id="adm-campus"
                value={selectedCampusId}
                onChange={(e) => setSelectedCampusId(e.target.value)}
              >
                {data.campuses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ minWidth: 140 }}>
              <label htmlFor="adm-ay">Academic Year</label>
              <select id="adm-ay" value={selectedAyId} onChange={(e) => setSelectedAyId(e.target.value)}>
                {data.academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ minWidth: 140 }}>
              <label htmlFor="adm-grade">Grade</label>
              <select
                id="adm-grade"
                value={selectedGradeId}
                onChange={(e) => setSelectedGradeId(e.target.value)}
              >
                {data.grades.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ minWidth: 160 }}>
              <label htmlFor="adm-section">Target Section</label>
              <select
                id="adm-section"
                value={selectedSectionId}
                onChange={(e) => setSelectedSectionId(e.target.value)}
              >
                {data.sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.availableSeats}/{s.capacity} open)
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>
      ) : null}

      {tab === 'enquiries' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Capture enquiry">
            <PageHeader title="Enquiry Capture & Campaign Source" />
            <div style={{ display: 'grid', gap: 10 }}>
              <div>
                <label htmlFor="src-name">Campaign Source Name</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input id="src-name" value={srcName} onChange={(e) => setSrcName(e.target.value)} />
                  <Button
                    variant="secondary"
                    onClick={() =>
                      void runAction(`Added source ${srcName}`, async () => {
                        await apiFetch('/admissions/sources', {
                          method: 'POST',
                          body: JSON.stringify({
                            schoolId: selectedSchoolId,
                            channel: 'campaign',
                            name: srcName,
                            utmSource: 'meta',
                            utmCampaign: 'admissions-2026',
                            budgetPaise: 2500000,
                          }),
                        });
                      })
                    }
                  >
                    Add Source
                  </Button>
                </div>
              </div>

              <div>
                <label htmlFor="enq-child">Child Full Name</label>
                <input
                  id="enq-child"
                  value={enqChildName}
                  onChange={(e) => setEnqChildName(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="enq-guardian">Guardian Name</label>
                <input
                  id="enq-guardian"
                  value={enqGuardianName}
                  onChange={(e) => setEnqGuardianName(e.target.value)}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label htmlFor="enq-phone">Guardian Phone</label>
                  <input
                    id="enq-phone"
                    value={enqGuardianPhone}
                    onChange={(e) => setEnqGuardianPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="enq-dob">Child Date of Birth</label>
                  <input id="enq-dob" type="date" value={enqDob} onChange={(e) => setEnqDob(e.target.value)} />
                </div>
              </div>
              <Button
                variant="primary"
                onClick={() =>
                  void runAction(`Captured enquiry for ${enqChildName}`, async () => {
                    await apiFetch('/admissions/enquiries', {
                      method: 'POST',
                      body: JSON.stringify({
                        schoolId: selectedSchoolId,
                        campusId: selectedCampusId,
                        academicYearId: selectedAyId,
                        gradeId: selectedGradeId,
                        childName: enqChildName,
                        childDob: enqDob,
                        guardianName: enqGuardianName,
                        guardianPhone: enqGuardianPhone,
                        sourceId: data.sources[0]?.id ?? null,
                      }),
                    });
                  })
                }
              >
                Capture Enquiry
              </Button>
            </div>
          </section>

          <section className="cos-card" aria-label="Enquiry pipeline and follow-ups">
            <PageHeader title="Enquiries & Follow-ups" />
            <div style={{ marginBottom: 10 }}>
              <label htmlFor="fup-summary">Follow-up Call / Visit Note</label>
              <input
                id="fup-summary"
                value={enqFollowupSummary}
                onChange={(e) => setEnqFollowupSummary(e.target.value)}
              />
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              {data.enquiries.map((enq) => (
                <div
                  key={enq.id}
                  style={{
                    border: '1px solid var(--cos-border)',
                    borderRadius: 10,
                    padding: 12,
                    display: 'grid',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{enq.childName}</strong>
                    <StatusBadge label={enq.stage} tone="neutral" />
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--cos-muted)' }}>
                    {enq.guardianName} · {enq.guardianPhone}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <Button
                      variant="secondary"
                      onClick={() =>
                        void runAction(`Logged follow-up for ${enq.childName}`, async () => {
                          await apiFetch(`/admissions/enquiries/${enq.id}/followups`, {
                            method: 'POST',
                            body: JSON.stringify({
                              channel: 'campus_visit',
                              summary: enqFollowupSummary,
                              outcome: 'visit_booked',
                            }),
                          });
                        })
                      }
                    >
                      Log Visit Follow-up
                    </Button>
                    <Button
                      variant="primary"
                      onClick={() =>
                        void runAction(`Created application from enquiry`, async () => {
                          const parts = enq.childName.trim().split(/\s+/);
                          await apiFetch('/admissions/applications', {
                            method: 'POST',
                            body: JSON.stringify({
                              schoolId: selectedSchoolId,
                              campusId: selectedCampusId,
                              academicYearId: selectedAyId,
                              gradeId: selectedGradeId,
                              enquiryId: enq.id,
                              childFirstName: parts[0] ?? enq.childName,
                              childLastName: parts.slice(1).join(' ') || 'Student',
                              childDob: enqDob,
                              guardianName: enq.guardianName,
                              guardianPhone: enq.guardianPhone,
                              submitImmediately: true,
                            }),
                          });
                          setTab('applications');
                        })
                      }
                    >
                      Start Application
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'applications' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Direct online application">
            <PageHeader title="Online Application Entry" />
            <div style={{ display: 'grid', gap: 10 }}>
              <label htmlFor="app-select">Active Application</label>
              <select
                id="app-select"
                value={selectedAppId}
                onChange={(e) => setSelectedAppId(e.target.value)}
              >
                {data.applications.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.trackingCode} — {a.childFirstName} {a.childLastName} ({a.stage})
                  </option>
                ))}
              </select>
              <Button
                variant="primary"
                onClick={() =>
                  void runAction('Created & submitted online application', async () => {
                    const parts = enqChildName.trim().split(/\s+/);
                    const created = await apiFetch<{ application: { id: string } }>(
                      '/admissions/applications',
                      {
                        method: 'POST',
                        body: JSON.stringify({
                          schoolId: selectedSchoolId,
                          campusId: selectedCampusId,
                          academicYearId: selectedAyId,
                          gradeId: selectedGradeId,
                          childFirstName: parts[0] ?? 'Diya',
                          childLastName: parts.slice(1).join(' ') || 'Rao',
                          childDob: enqDob,
                          guardianName: enqGuardianName,
                          guardianPhone: enqGuardianPhone,
                          submitImmediately: true,
                        }),
                      },
                    );
                    setSelectedAppId(created.application.id);
                  })
                }
              >
                Submit Direct Application
              </Button>
            </div>
          </section>

          <section className="cos-card" aria-label="Applicant document checklist">
            <PageHeader title="Document Checklist & Verification" />
            {selectedAppId ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <Button
                  variant="secondary"
                  onClick={() =>
                    void runAction('Uploaded birth certificate checklist record', async () => {
                      await apiFetch(`/admissions/applications/${selectedAppId}/documents`, {
                        method: 'POST',
                        body: JSON.stringify({
                          docType: 'birth_certificate',
                          fileName: 'birth-certificate.pdf',
                          mimeType: 'application/pdf',
                          sizeBytes: 245760,
                        }),
                      });
                    })
                  }
                >
                  Upload Birth Certificate Metadata
                </Button>
                {data.documents
                  .filter((d) => d.applicationId === selectedAppId)
                  .map((doc) => (
                    <div
                      key={doc.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        border: '1px solid var(--cos-border)',
                        borderRadius: 10,
                        padding: 10,
                      }}
                    >
                      <span>
                        {doc.docType} · {doc.fileName}
                      </span>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <StatusBadge
                          label={doc.verifyState}
                          tone={doc.verifyState === 'verified' ? 'success' : 'warning'}
                        />
                        {doc.verifyState !== 'verified' ? (
                          <Button
                            variant="primary"
                            onClick={() =>
                              void runAction(`Verified ${doc.docType}`, async () => {
                                await apiFetch(`/admissions/documents/${doc.id}/verify`, {
                                  method: 'POST',
                                  body: JSON.stringify({ verifyState: 'verified' }),
                                });
                              })
                            }
                          >
                            Verify Doc
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <p>Select or create an application first.</p>
            )}
          </section>
        </div>
      ) : null}

      {tab === 'capacity' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Assessment scoring">
            <PageHeader title="Assessment & Interaction Rubric" />
            {selectedAppId ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <Button
                  variant="secondary"
                  onClick={() =>
                    void runAction('Scheduled interaction assessment', async () => {
                      await apiFetch(`/admissions/applications/${selectedAppId}/assessments`, {
                        method: 'POST',
                        body: JSON.stringify({
                          scheduledAt: new Date(Date.now() + 86_400_000).toISOString(),
                          mode: 'interaction',
                          notes: 'Student readiness check',
                        }),
                      });
                    })
                  }
                >
                  Schedule Interaction
                </Button>
                {data.assessments
                  .filter((a) => a.applicationId === selectedAppId)
                  .map((ass) => (
                    <div
                      key={ass.id}
                      style={{
                        border: '1px solid var(--cos-border)',
                        borderRadius: 10,
                        padding: 10,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span>
                        {ass.mode} · {ass.totalScore !== null ? `${ass.totalScore}/100` : 'Pending scoring'}
                      </span>
                      {ass.totalScore === null ? (
                        <Button
                          variant="primary"
                          onClick={() =>
                            void runAction('Scored assessment rubric (92/100)', async () => {
                              await apiFetch(`/admissions/assessments/${ass.id}/score`, {
                                method: 'POST',
                                body: JSON.stringify({
                                  rubricScores: {
                                    readiness: 23,
                                    literacy: 23,
                                    numeracy: 22,
                                    interaction: 24,
                                  },
                                  recommendation: 'strongly_recommend',
                                }),
                              });
                            })
                          }
                        >
                          Record Rubric Score
                        </Button>
                      ) : (
                        <StatusBadge label={ass.recommendation ?? 'scored'} tone="success" />
                      )}
                    </div>
                  ))}
              </div>
            ) : null}
          </section>

          <section className="cos-card" aria-label="Section capacity and waitlist">
            <PageHeader title="Section Capacity & Waitlist" />
            <div style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
              {data.sections.map((s) => (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    border: '1px solid var(--cos-border)',
                    borderRadius: 8,
                    padding: 8,
                  }}
                >
                  <span>Section {s.name}</span>
                  <span>
                    Enrolled {s.enrolledCount} + Held {s.heldOfferCount} / Cap {s.capacity} (Open:{' '}
                    {s.availableSeats})
                  </span>
                </div>
              ))}
            </div>
            {selectedAppId ? (
              <Button
                variant="secondary"
                onClick={() =>
                  void runAction('Added application to grade waitlist', async () => {
                    await apiFetch('/admissions/waitlists', {
                      method: 'POST',
                      body: JSON.stringify({
                        applicationId: selectedAppId,
                        priorityReason: 'seat_full',
                      }),
                    });
                  })
                }
              >
                Add Selected to Waitlist
              </Button>
            ) : null}
            {data.waitlists.map((w) => (
              <div
                key={w.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 8,
                  padding: 8,
                  border: '1px solid var(--cos-border)',
                  borderRadius: 8,
                }}
              >
                <span>
                  #{w.position} · {w.priorityReason} ({w.status})
                </span>
                {w.status === 'waiting' ? (
                  <Button
                    variant="primary"
                    onClick={() =>
                      void runAction('Promoted waitlisted applicant', async () => {
                        await apiFetch(`/admissions/waitlists/${w.id}/promote`, {
                          method: 'POST',
                        });
                      })
                    }
                  >
                    Promote
                  </Button>
                ) : null}
              </div>
            ))}
          </section>
        </div>
      ) : null}

      {tab === 'offers' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Offers and conversion">
            <PageHeader title="Offers, Sandbox Deposit & Student Conversion" />
            {selectedAppId && selectedSectionId ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <Button
                  variant="primary"
                  onClick={() =>
                    void runAction('Issued admission offer & reserved section seat', async () => {
                      await apiFetch(`/admissions/applications/${selectedAppId}/offers`, {
                        method: 'POST',
                        body: JSON.stringify({
                          sectionId: selectedSectionId,
                          depositAmountPaise: 1500000,
                          expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
                        }),
                      });
                    })
                  }
                >
                  Issue Offer (Deposit {formatInrFromPaise(1500000)})
                </Button>

                {data.offers
                  .filter((o) => o.applicationId === selectedAppId)
                  .map((ofr) => (
                    <div
                      key={ofr.id}
                      style={{
                        border: '1px solid var(--cos-border)',
                        borderRadius: 10,
                        padding: 10,
                        display: 'grid',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{ofr.offerCode}</strong>
                        <StatusBadge
                          label={ofr.status}
                          tone={ofr.status === 'accepted' ? 'success' : 'neutral'}
                        />
                      </div>
                      {ofr.status === 'issued' ? (
                        <Button
                          variant="secondary"
                          onClick={() =>
                            void runAction(`Accepted offer ${ofr.offerCode}`, async () => {
                              await apiFetch(`/admissions/offers/${ofr.id}/respond`, {
                                method: 'POST',
                                body: JSON.stringify({ decision: 'accepted' }),
                              });
                            })
                          }
                        >
                          Accept Offer on Guardian Confirmation
                        </Button>
                      ) : null}
                    </div>
                  ))}

                <Button
                  variant="secondary"
                  onClick={() =>
                    void runAction('Captured sandbox admission deposit receipt', async () => {
                      const intent = await apiFetch<{ id: string }>(
                        `/admissions/applications/${selectedAppId}/payment-intents`,
                        {
                          method: 'POST',
                          body: JSON.stringify({
                            purpose: 'admission_deposit',
                            amountPaise: 1500000,
                          }),
                        },
                      );
                      await apiFetch(`/admissions/payments/${intent.id}/capture-sandbox`, {
                        method: 'POST',
                        body: JSON.stringify({}),
                      });
                    })
                  }
                >
                  Record Sandbox Deposit Payment
                </Button>

                <Button
                  variant="primary"
                  onClick={() =>
                    void runAction('Converted application to canonical Student + Guardian', async () => {
                      await apiFetch(`/admissions/applications/${selectedAppId}/convert`, {
                        method: 'POST',
                        body: JSON.stringify({
                          sectionId: selectedSectionId,
                          waiveDepositCheck: true,
                        }),
                      });
                    })
                  }
                >
                  <CheckCircle2 size={16} aria-hidden="true" /> Convert to Enrolled Student
                </Button>
              </div>
            ) : null}
          </section>

          <section className="cos-card" aria-label="Canonical converted students">
            <PageHeader title="Canonical Enrolled Students" />
            <div style={{ display: 'grid', gap: 8 }}>
              {data.recentStudents.map((stu) => (
                <div
                  key={stu.id}
                  style={{
                    border: '1px solid var(--cos-border)',
                    borderRadius: 10,
                    padding: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>
                    <strong>{stu.admissionNumber}</strong> · {stu.firstName} {stu.lastName}
                  </span>
                  <StatusBadge label={stu.status} tone="success" />
                </div>
              ))}
              {data.recentStudents.length === 0 ? (
                <p style={{ color: 'var(--cos-muted)' }}>
                  No students converted yet. Convert an accepted application to generate sequential Admission No and canonical Student/Guardian lineage.
                </p>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'duplicates' && data ? (
        <section className="cos-card" aria-label="Duplicate resolution queue">
          <PageHeader title="Possible Duplicate Leads & Applications" />
          <div style={{ display: 'grid', gap: 10 }}>
            {data.duplicates.map((dup) => (
              <div
                key={dup.id}
                style={{
                  border: '1px solid var(--cos-border)',
                  borderRadius: 10,
                  padding: 12,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div>
                  <strong>
                    Score {dup.matchScore} · {dup.sourceEntityType} ↔ {dup.matchedEntityType}
                  </strong>
                  <div style={{ fontSize: 13, color: 'var(--cos-muted)' }}>
                    Reasons: {dup.matchReasons.join(', ')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <StatusBadge
                    label={dup.status}
                    tone={dup.status === 'open' ? 'warning' : 'success'}
                  />
                  {dup.status === 'open' ? (
                    <>
                      <Button
                        variant="secondary"
                        onClick={() =>
                          void runAction('Linked sibling / duplicate record', async () => {
                            await apiFetch(`/admissions/duplicates/${dup.id}/resolve`, {
                              method: 'POST',
                              body: JSON.stringify({
                                decision: 'linked',
                                notes: 'Verified guardian match',
                              }),
                            });
                          })
                        }
                      >
                        Link Family
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() =>
                          void runAction('Dismissed false-positive duplicate', async () => {
                            await apiFetch(`/admissions/duplicates/${dup.id}/resolve`, {
                              method: 'POST',
                              body: JSON.stringify({ decision: 'ignored' }),
                            });
                          })
                        }
                      >
                        Ignore
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
            {data.duplicates.length === 0 ? (
              <p style={{ color: 'var(--cos-muted)' }}>Zero open duplicate candidates flagged.</p>
            ) : null}
          </div>
        </section>
      ) : null}
    </AppShell>
  );
}
