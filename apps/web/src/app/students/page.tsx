'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  FileCheck2,
  HeartPulse,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  AppShell,
  Button,
  EmptyState,
  ErrorRecoveryPanel,
  KpiStrip,
  LoadingDashboardSkeleton,
  PageHeader,
  PermissionDeniedPanel,
  QrBadgeMatrix,
  StatusBadge,
  ToastLiveRegion,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface StudentsOverview {
  schools: { id: string; code: string; name: string }[];
  campuses: { id: string; schoolId: string; code: string; name: string }[];
  academicYears: { id: string; name: string }[];
  grades: { id: string; code: string; name: string }[];
  sections: { id: string; campusId: string; gradeId: string; academicYearId: string; name: string }[];
  students: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
    dob: string;
    status: string;
    campusId: string;
    currentGradeId: string;
    currentSectionId: string;
    academicYearId: string;
  }[];
  transfers: { id: string; studentId: string; targetCampusId: string; status: string; reason: string }[];
  promotionBatches: {
    id: string;
    mode: string;
    summaryStats: Record<string, number>;
    undoUntil: string | null;
  }[];
  certificates: {
    id: string;
    studentId: string;
    certificateType: string;
    certificateNumber: string;
    qrSignatureToken: string;
    status: string;
  }[];
  alumni: { id: string; studentId: string; cohortLabel: string; exitReason: string }[];
}

interface Student360 {
  student: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
    dob: string;
    status: string;
    campusId: string;
  };
  guardians: {
    linkId: string;
    relationship: string;
    isPrimary: boolean;
    canPickup: boolean;
    guardian: { id: string; fullName: string; phoneE164: string; email: string | null };
  }[];
  siblings: { id: string; admissionNumber: string; firstName: string; lastName: string }[];
  identifiers: { id: string; identifierType: string; identifierValue: string }[];
  addresses: { id: string; addressType: string; line1: string; city: string; postalCode: string }[];
  authorizedPickups: { id: string; fullName: string; relationship: string; idLast4: string }[];
  documents: { id: string; docType: string; fileName: string; verifyState: string }[];
  healthRecord: {
    bloodGroup: string;
    allergies: string[];
    emergencyContactName: string;
    emergencyContactPhone: string;
    criticalAlertFlag: boolean;
  } | null;
  healthAccessGranted: boolean;
  consents: { id: string; purpose: string; noticeVersion: string; status: string }[];
  disciplineRecords: { id: string; category: string; severity: string; summary: string; occurredOn: string }[];
  interventions: { id: string; goal: string; status: string; targetDate: string }[];
  gatePasses: { id: string; passCode: string; qrToken: string; status: string; reason: string }[];
  lifecycleEvents: { id: string; eventType: string; summary: string; effectiveDate: string }[];
  certificates: {
    id: string;
    certificateType: string;
    certificateNumber: string;
    qrSignatureToken: string;
    status: string;
  }[];
}

export default function StudentsPage() {
  const [tab, setTab] = useState('profile');
  const [hasToken, setHasToken] = useState(false);
  const [overview, setOverview] = useState<StudentsOverview | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [detail, setDetail] = useState<Student360 | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [studentQuery, setStudentQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const [apaarVal, setApaarVal] = useState('APAAR-9088-2026');
  const [pickupName, setPickupName] = useState('Lakshmi Devi (Aunt)');
  const [pickupPhone, setPickupPhone] = useState('9848055443');
  const [allergyInput, setAllergyInput] = useState('Peanuts');
  const [disciplineNote, setDisciplineNote] = useState('Won district mathematics olympiad medal');
  const [verifyCertNo, setVerifyCertNo] = useState('');
  const [verifyToken, setVerifyToken] = useState('');
  const [verifyResult, setVerifyResult] = useState<{
    valid: boolean;
    status: string;
    studentName: string;
    schoolName: string;
  } | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadStudent360 = useCallback(async (studentId: string) => {
    if (!studentId) return;
    const d = await apiFetch<Student360>(`/students/${studentId}/360`);
    setDetail(d);
    if (d.certificates[0]) {
      setVerifyCertNo(d.certificates[0].certificateNumber);
      setVerifyToken(d.certificates[0].qrSignatureToken);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    if (!getStoredTokens().accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    setError(null);
    try {
      const ov = await apiFetch<StudentsOverview>('/students/overview');
      setOverview(ov);
      const targetId = selectedStudentId || ov.students[0]?.id || '';
      if (targetId) {
        setSelectedStudentId(targetId);
        await loadStudent360(targetId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student directory');
    }
  }, [loadStudent360, selectedStudentId]);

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

  const checkCertificatePublic = async () => {
    setError(null);
    try {
      const qs = new URLSearchParams({ certificateNumber: verifyCertNo, token: verifyToken });
      const res = await apiFetch<{
        valid: boolean;
        status: string;
        studentName: string;
        schoolName: string;
      }>(`/students/certificates/verify?${qs.toString()}`, { token: null });
      setVerifyResult(res);
      notify(`Certificate ${verifyCertNo}: ${res.status}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Certificate verification failed');
    }
  };

  if (!hasToken) {
    return (
      <main style={{ maxWidth: 820, margin: '48px auto', padding: '0 20px', display: 'grid', gap: 20 }}>
        <h1 style={{ fontSize: 30, margin: 0 }}>Student 360 & Lifecycle Management</h1>
        <EmptyState
          title="Sign in to open Student 360 Directory"
          description="View enrolled students, guardian links, DPDP consents, QR gate passes, inter-campus transfers, promotion rollover, and certificates."
          action={
            <Link href="/login" className="cos-btn cos-btn-primary">
              Go to Sign In
            </Link>
          }
        />
        <section className="cos-card" aria-label="Public QR Certificate Verification">
          <PageHeader title="Public Certificate QR Verification" />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
            <div>
              <label htmlFor="pub-cert-no">Certificate Number</label>
              <input
                id="pub-cert-no"
                value={verifyCertNo}
                onChange={(e) => setVerifyCertNo(e.target.value)}
                placeholder="TC-2026-0001"
              />
            </div>
            <div>
              <label htmlFor="pub-cert-tok">QR Signature Token</label>
              <input
                id="pub-cert-tok"
                value={verifyToken}
                onChange={(e) => setVerifyToken(e.target.value)}
                placeholder="qr_cert_..."
              />
            </div>
            <Button variant="secondary" onClick={() => void checkCertificatePublic()}>
              Verify Certificate
            </Button>
          </div>
          {verifyResult ? (
            <div style={{ marginTop: 12, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <QrBadgeMatrix seed={verifyResult.studentName} size={76} label="QR Verified" />
              <StatusBadge
                label={`${verifyResult.studentName} (${verifyResult.schoolName}) · ${verifyResult.status}`}
                tone={verifyResult.valid ? 'success' : 'danger'}
              />
            </div>
          ) : null}
        </section>
      </main>
    );
  }

  return (
    <AppShell
      workspaceLabel="STUDENT 360 · PHASE 5"
      contextBanner="GUARDIAN CUSTODY · DPDP CONSENTS · HEALTH RBAC · ROLLOVER · QR CERTIFICATES"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'Student 360' },
      ]}
      navItems={[
        { id: 'profile', label: '360 Profile & Guardians', icon: <Users size={18} aria-hidden="true" /> },
        { id: 'health', label: 'Health & Pastoral', icon: <HeartPulse size={18} aria-hidden="true" /> },
        { id: 'privacy', label: 'DPDP Consents & Gate Pass', icon: <ShieldCheck size={18} aria-hidden="true" /> },
        { id: 'lifecycle', label: 'Transfers, Rollover & TC', icon: <Award size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="Student 360 & Lifecycle Management"
      headerSubtitle="Canonical student records, multi-guardian custody, consent enforcement, transfers, rollover, and verifiable certificates"
      headerActions={
        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/admissions" className="cos-btn cos-btn-secondary">
            Admissions CRM
          </Link>
          <Link href="/portal" className="cos-btn cos-btn-secondary">
            Family Portal
          </Link>
        </div>
      }
    >
      <ToastLiveRegion message={toast} />
      {error ? (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="SCHOOL_ADMIN, TEACHER, or COUNSELOR" />
          ) : (
            <ErrorRecoveryPanel
              title="Student lifecycle action interrupted"
              message={error}
              onRetry={() => void loadOverview()}
            />
          )}
        </div>
      ) : null}

      {!overview && !error ? <LoadingDashboardSkeleton /> : null}

      {overview ? (
        <div style={{ marginBottom: 16 }}>
          <KpiStrip
            items={[
              {
                id: 'stu-total',
                label: 'Enrolled Students',
                value: String(overview.students.length),
                statusText: `${overview.alumni.length} alumni`,
                tone: 'success',
                icon: <Users size={18} aria-hidden="true" />,
              },
              {
                id: 'stu-consents',
                label: 'Active Consents',
                value: String(detail?.consents.filter((c) => c.status === 'granted').length ?? 0),
                statusText: `${detail?.consents.filter((c) => c.status === 'withdrawn').length ?? 0} withdrawn`,
                tone: 'neutral',
                icon: <ShieldCheck size={18} aria-hidden="true" />,
              },
              {
                id: 'stu-trf',
                label: 'Campus Transfers',
                value: String(overview.transfers.length),
                statusText: `${overview.promotionBatches.length} rollover batches`,
                tone: 'neutral',
                icon: <FileCheck2 size={18} aria-hidden="true" />,
              },
              {
                id: 'stu-certs',
                label: 'Certificates Issued',
                value: String(overview.certificates.length),
                statusText: `${overview.certificates.filter((c) => c.status === 'revoked').length} revoked`,
                tone: overview.certificates.some((c) => c.status === 'revoked') ? 'warning' : 'success',
                icon: <Award size={18} aria-hidden="true" />,
              },
            ]}
          />
        </div>
      ) : null}

      {overview ? (
        <section className="cos-card" style={{ marginBottom: 16 }} aria-label="Select enrolled student">
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
            <div style={{ minWidth: 220, flex: '1 1 220px' }}>
              <label htmlFor="stu-filter">Search Student Directory</label>
              <input
                id="stu-filter"
                type="search"
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="Filter by admission # or student name..."
                className="cos-input"
              />
            </div>
            <div style={{ minWidth: 260, flex: '1 1 260px' }}>
              <label htmlFor="stu-select">Active Student</label>
              <select
                id="stu-select"
                value={selectedStudentId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedStudentId(id);
                  void loadStudent360(id);
                }}
              >
                {overview.students
                  .filter((s) => {
                    if (!studentQuery.trim()) return true;
                    const q = studentQuery.trim().toLowerCase();
                    return `${s.admissionNumber} ${s.firstName} ${s.lastName} ${s.status}`.toLowerCase().includes(q);
                  })
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.admissionNumber} — {s.firstName} {s.lastName} ({s.status})
                    </option>
                  ))}
              </select>
            </div>
            <Button variant="secondary" onClick={() => void loadOverview()}>
              <RefreshCw size={16} aria-hidden="true" /> Refresh
            </Button>
          </div>
        </section>
      ) : null}

      {tab === 'profile' && detail ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Student identifiers and guardians">
            <PageHeader title={`${detail.student.firstName} ${detail.student.lastName} (${detail.student.admissionNumber})`} />
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
                <div>
                  <label htmlFor="stu-apaar">APAAR / Govt ID</label>
                  <input id="stu-apaar" value={apaarVal} onChange={(e) => setApaarVal(e.target.value)} />
                </div>
                <Button
                  variant="secondary"
                  onClick={() =>
                    void runAction('Saved APAAR identifier', async () => {
                      await apiFetch(`/students/${detail.student.id}/identifiers`, {
                        method: 'PUT',
                        body: JSON.stringify({ identifierType: 'apaar_id', identifierValue: apaarVal }),
                      });
                    })
                  }
                >
                  Save APAAR ID
                </Button>
              </div>
              {detail.identifiers.map((idRow) => (
                <StatusBadge
                  key={idRow.id}
                  label={`${idRow.identifierType}: ${idRow.identifierValue}`}
                  tone="success"
                />
              ))}

              <h3 style={{ margin: '8px 0 0', fontSize: 16 }}>Guardians & Siblings</h3>
              {detail.guardians.map((g) => (
                <div
                  key={g.linkId}
                  style={{ border: '1px solid var(--cos-border)', borderRadius: 8, padding: 8 }}
                >
                  <strong>{g.guardian.fullName}</strong> ({g.relationship}) · {g.guardian.phoneE164}
                </div>
              ))}
              {detail.siblings.length > 0 ? (
                <p style={{ margin: 0, color: 'var(--cos-muted)' }}>
                  Linked Siblings:{' '}
                  {detail.siblings.map((s) => `${s.firstName} (${s.admissionNumber})`).join(', ')}
                </p>
              ) : null}
            </div>
          </section>

          <section className="cos-card" aria-label="Authorized pickups and documents">
            <PageHeader title="Authorized Pickups & Documents" />
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label htmlFor="pck-name">Pickup Person</label>
                  <input
                    id="pck-name"
                    value={pickupName}
                    onChange={(e) => setPickupName(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="pck-phone">Pickup Phone</label>
                  <input
                    id="pck-phone"
                    value={pickupPhone}
                    onChange={(e) => setPickupPhone(e.target.value)}
                  />
                </div>
              </div>
              <Button
                variant="secondary"
                onClick={() =>
                  void runAction('Registered authorized pickup person', async () => {
                    await apiFetch(`/students/${detail.student.id}/authorized-pickups`, {
                      method: 'POST',
                      body: JSON.stringify({
                        fullName: pickupName,
                        phone: pickupPhone,
                        relationship: 'Aunt',
                        idProofType: 'driving_license',
                        idLast4: '4821',
                      }),
                    });
                  })
                }
              >
                Add Authorized Pickup
              </Button>
              {detail.authorizedPickups.map((p) => (
                <div key={p.id} style={{ fontSize: 14 }}>
                  {p.fullName} ({p.relationship}) · ID ****{p.idLast4}
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'health' && detail ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Restricted health alerts">
            <PageHeader title="Emergency Health Record (RBAC Restricted)" />
            {detail.healthAccessGranted ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <label htmlFor="hlt-allergy">Allergy Flag</label>
                <input
                  id="hlt-allergy"
                  value={allergyInput}
                  onChange={(e) => setAllergyInput(e.target.value)}
                />
                <Button
                  variant="primary"
                  onClick={() =>
                    void runAction('Saved student health alert record', async () => {
                      await apiFetch(`/students/${detail.student.id}/health`, {
                        method: 'PUT',
                        body: JSON.stringify({
                          bloodGroup: 'O+',
                          allergies: [allergyInput],
                          emergencyContactName: detail.guardians[0]?.guardian.fullName ?? 'Guardian',
                          emergencyContactPhone: detail.guardians[0]?.guardian.phoneE164 ?? '9876543210',
                          criticalAlertFlag: true,
                        }),
                      });
                    })
                  }
                >
                  Save Health Record
                </Button>
                {detail.healthRecord ? (
                  <StatusBadge
                    label={`Blood ${detail.healthRecord.bloodGroup} · Allergies: ${detail.healthRecord.allergies.join(', ')}`}
                    tone="warning"
                  />
                ) : null}
              </div>
            ) : (
              <p style={{ color: 'var(--cos-muted)' }}>
                Your role does not have medical/health access (`students:health:read`), enforcing strict privacy isolation.
              </p>
            )}
          </section>

          <section className="cos-card" aria-label="Pastoral and discipline log">
            <PageHeader title="Pastoral & Merit Log" />
            <div style={{ display: 'grid', gap: 10 }}>
              <label htmlFor="pastoral-note">Note / Merit Summary</label>
              <input
                id="pastoral-note"
                value={disciplineNote}
                onChange={(e) => setDisciplineNote(e.target.value)}
              />
              <Button
                variant="secondary"
                onClick={() =>
                  void runAction('Recorded merit / pastoral entry', async () => {
                    await apiFetch(`/students/${detail.student.id}/discipline`, {
                      method: 'POST',
                      body: JSON.stringify({
                        category: 'merit',
                        severity: 'low',
                        summary: disciplineNote,
                        occurredOn: new Date().toISOString().slice(0, 10),
                      }),
                    });
                  })
                }
              >
                Log Pastoral Entry
              </Button>
              {detail.disciplineRecords.map((rec) => (
                <div key={rec.id} style={{ fontSize: 14 }}>
                  [{rec.category}] {rec.summary} ({rec.occurredOn})
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'privacy' && detail ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="DPDP purpose-based consents">
            <PageHeader title="DPDP Purpose-Specific Consents" />
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button
                  variant="primary"
                  onClick={() =>
                    void runAction('Granted transport_alerts DPDP consent', async () => {
                      await apiFetch(`/students/${detail.student.id}/consents/grant`, {
                        method: 'POST',
                        body: JSON.stringify({
                          purpose: 'transport_alerts',
                          noticeVersion: 'v1.0',
                          evidenceMethod: 'portal_click',
                        }),
                      });
                    })
                  }
                >
                  Grant Transport Consent
                </Button>
                <Button
                  variant="danger"
                  onClick={() =>
                    void runAction('Withdrew transport_alerts consent & revoked access', async () => {
                      await apiFetch(`/students/${detail.student.id}/consents/withdraw`, {
                        method: 'POST',
                        body: JSON.stringify({
                          purpose: 'transport_alerts',
                          reason: 'Guardian revoked consent via Student 360',
                        }),
                      });
                    })
                  }
                >
                  Withdraw Transport Consent
                </Button>
              </div>
              {detail.consents.map((c) => (
                <div
                  key={c.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    border: '1px solid var(--cos-border)',
                    borderRadius: 8,
                    padding: 8,
                  }}
                >
                  <span>
                    {c.purpose} ({c.noticeVersion})
                  </span>
                  <StatusBadge
                    label={c.status}
                    tone={c.status === 'granted' ? 'success' : 'danger'}
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="cos-card" aria-label="QR Gate Pass issuance and exit check">
            <PageHeader title="QR Gate Pass Issuance & Verification" />
            <div style={{ display: 'grid', gap: 10 }}>
              <Button
                variant="secondary"
                onClick={() =>
                  void runAction('Issued temporary QR Gate Pass', async () => {
                    await apiFetch(`/students/${detail.student.id}/gate-passes`, {
                      method: 'POST',
                      body: JSON.stringify({
                        reason: 'Early medical pickup with guardian',
                        validMinutes: 120,
                      }),
                    });
                  })
                }
              >
                <FileCheck2 size={16} aria-hidden="true" /> Issue QR Gate Pass
              </Button>
              {detail.gatePasses.map((gp) => (
                <div
                  key={gp.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    border: '1px solid var(--cos-border)',
                    borderRadius: 8,
                    padding: 8,
                  }}
                >
                  <span>
                    {gp.passCode} ({gp.status})
                  </span>
                  {gp.status === 'issued' ? (
                    <Button
                      variant="primary"
                      onClick={() =>
                        void runAction(`Verified exit on pass ${gp.passCode}`, async () => {
                          await apiFetch('/students/gate-passes/verify', {
                            method: 'POST',
                            body: JSON.stringify({ qrToken: gp.qrToken }),
                          });
                        })
                      }
                    >
                      Verify Exit
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'lifecycle' && detail ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Certificates and QR verification">
            <PageHeader title="Bonafide & Transfer Certificates (QR Verified)" />
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button
                  variant="primary"
                  onClick={() =>
                    void runAction('Issued Bonafide Certificate with QR token', async () => {
                      await apiFetch(`/students/${detail.student.id}/certificates`, {
                        method: 'POST',
                        body: JSON.stringify({ certificateType: 'bonafide', duesCleared: true }),
                      });
                    })
                  }
                >
                  Issue Bonafide Certificate
                </Button>
                <Button
                  variant="secondary"
                  onClick={() =>
                    void runAction('Issued Transfer Certificate & Alumni profile', async () => {
                      await apiFetch(`/students/${detail.student.id}/certificates`, {
                        method: 'POST',
                        body: JSON.stringify({
                          certificateType: 'tc',
                          duesCleared: true,
                          exitReason: 'family_relocation',
                        }),
                      });
                    })
                  }
                >
                  Issue TC (Exit)
                </Button>
              </div>
              {detail.certificates.map((c) => (
                <div
                  key={c.id}
                  style={{
                    border: '1px solid var(--cos-border)',
                    borderRadius: 8,
                    padding: 10,
                    display: 'grid',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{c.certificateNumber}</strong>
                    <StatusBadge
                      label={`${c.certificateType} · ${c.status}`}
                      tone={c.status === 'issued' ? 'success' : 'danger'}
                    />
                  </div>
                  <code style={{ fontSize: 12 }}>QR Token: {c.qrSignatureToken}</code>
                  {c.status === 'issued' ? (
                    <Button
                      variant="secondary"
                      onClick={() =>
                        void runAction(`Revoked certificate ${c.certificateNumber}`, async () => {
                          await apiFetch(`/students/certificates/${c.id}/revoke`, {
                            method: 'POST',
                            body: JSON.stringify({ reason: 'Superseded by corrected DOB reissue' }),
                          });
                        })
                      }
                    >
                      Revoke Certificate
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </section>

          <section className="cos-card" aria-label="Public certificate verifier">
            <PageHeader title="Public QR Certificate Verifier" />
            <div style={{ display: 'grid', gap: 10 }}>
              <label htmlFor="auth-cert-no">Certificate Number</label>
              <input
                id="auth-cert-no"
                value={verifyCertNo}
                onChange={(e) => setVerifyCertNo(e.target.value)}
              />
              <label htmlFor="auth-cert-tok">QR Signature Token</label>
              <input
                id="auth-cert-tok"
                value={verifyToken}
                onChange={(e) => setVerifyToken(e.target.value)}
              />
              <Button variant="primary" onClick={() => void checkCertificatePublic()}>
                Verify Certificate Publicly
              </Button>
              {verifyResult ? (
                <StatusBadge
                  label={`${verifyResult.studentName} · Valid=${String(verifyResult.valid)} (${verifyResult.status})`}
                  tone={verifyResult.valid ? 'success' : 'danger'}
                />
              ) : null}
            </div>
          </section>
        </div>
      ) : null}
    </AppShell>
  );
}
