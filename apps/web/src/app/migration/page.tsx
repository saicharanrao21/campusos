'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, FileSpreadsheet, GitMerge, RotateCcw, ShieldAlert } from 'lucide-react';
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

interface MigrationOverview {
  schools: { id: string; code: string; name: string }[];
  campuses: { id: string; schoolId: string; code: string; name: string }[];
  academicYears: { id: string; name: string }[];
  importJobs: {
    id: string;
    fileName: string;
    fileFormat: string;
    totalRows: number;
    validRows: number;
    errorRows: number;
    duplicateRows: number;
    status: string;
    rawHeaders: string[];
    columnMapping: Record<string, string>;
  }[];
  mergeLogs: {
    id: string;
    primaryStudentId: string;
    secondaryStudentId: string;
    status: string;
    reason: string;
  }[];
  exportJobs: {
    id: string;
    exportScope: string;
    format: string;
    checksumSha256: string;
    recordCounts: Record<string, number>;
    status: string;
  }[];
  students: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
    status: string;
  }[];
}

interface DataQualityReport {
  totalActiveStudents: number;
  issues: {
    missingApaarIdentifier: number;
    missingPrimaryGuardian: number;
    openDuplicateCandidates: number;
    failedMigrationDryRuns: number;
  };
}

export default function MigrationStudioPage() {
  const [tab, setTab] = useState('import');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<MigrationOverview | null>(null);
  const [quality, setQuality] = useState<DataQualityReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [schoolId, setSchoolId] = useState('');
  const [campusId, setCampusId] = useState('');
  const [csvInput, setCsvInput] = useState(
    'first_name,last_name,dob,grade_code,section_name,guardian_name,guardian_phone\n' +
      'Karthik,Reddy,2015-03-18,6,A,Mohan Reddy,9848055111\n' +
      'Sneha,Rao,2015-07-22,6,A,Lakshmi Rao,9848055222',
  );
  const [activeJobId, setActiveJobId] = useState('');
  const [dryRunErrors, setDryRunErrors] = useState<
    { rowNumber: number; field: string; message: string }[]
  >([]);
  const [primaryStudentId, setPrimaryStudentId] = useState('');
  const [secondaryStudentId, setSecondaryStudentId] = useState('');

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
      const [ov, dq] = await Promise.all([
        apiFetch<MigrationOverview>('/migration/overview'),
        apiFetch<DataQualityReport>('/migration/data-quality'),
      ]);
      setData(ov);
      setQuality(dq);
      if (ov.schools[0] && !schoolId) setSchoolId(ov.schools[0].id);
      if (ov.campuses[0] && !campusId) setCampusId(ov.campuses[0].id);
      if (ov.importJobs[0] && !activeJobId) setActiveJobId(ov.importJobs[0].id);
      if (ov.students[0] && !primaryStudentId) setPrimaryStudentId(ov.students[0].id);
      if (ov.students[1] && !secondaryStudentId) setSecondaryStudentId(ov.students[1].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load migration studio');
    }
  }, [activeJobId, campusId, primaryStudentId, schoolId, secondaryStudentId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const activeJob = data?.importJobs.find((j) => j.id === activeJobId) ?? data?.importJobs[0];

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
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>Migration Studio & Tenant Exit Export</h1>
        <EmptyState
          title="Sign in to access Migration Studio"
          description="Upload CSV/XLSX rosters, validate with dry-run row checks, resolve duplicates with rollback, and export verifiable tenant bundles."
          action={
            <Link href="/login" className="cos-btn cos-btn-primary">
              Go to Sign In
            </Link>
          }
        />
      </main>
    );
  }

  return (
    <AppShell
      workspaceLabel="MIGRATION STUDIO · PHASE 6"
      contextBanner="CSV/XLSX MAP → DRY-RUN VALIDATION → ATOMIC COMMIT & ROLLBACK → EXIT EXPORT"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'Migration Studio' },
      ]}
      navItems={[
        { id: 'import', label: 'CSV / XLSX Import', icon: <FileSpreadsheet size={18} aria-hidden="true" /> },
        { id: 'merge', label: 'Duplicate Merge & Data Quality', icon: <GitMerge size={18} aria-hidden="true" /> },
        { id: 'export', label: 'Tenant Exit Export', icon: <Download size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="Migration Studio & Tenant Exit Export"
      headerSubtitle="Deterministic CSV/XLSX mapping, fail-closed dry runs, batch rollback, student merges, and exit packages"
      headerActions={
        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/students" className="cos-btn cos-btn-secondary">
            Student 360
          </Link>
          <Link href="/setup" className="cos-btn cos-btn-secondary">
            School Setup
          </Link>
        </div>
      }
    >
      <ToastLiveRegion message={toast} />
      {error ? (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="SCHOOL_ADMIN or DATA_STEWARD" />
          ) : (
            <ErrorRecoveryPanel
              title="Migration validation / action blocked"
              message={error}
              onRetry={() => void loadOverview()}
            />
          )}
        </div>
      ) : null}

      {hasToken && (!data || !quality) && !error ? <LoadingDashboardSkeleton /> : null}

      {data && quality ? (
        <div style={{ marginBottom: 16 }}>
          <KpiStrip
            items={[
              {
                id: 'mig-jobs',
                label: 'Import Jobs',
                value: String(data.importJobs.length),
                statusText: `${data.importJobs.filter((j) => j.status === 'committed').length} committed`,
                tone: 'neutral',
                icon: <FileSpreadsheet size={18} aria-hidden="true" />,
              },
              {
                id: 'mig-dq-apaar',
                label: 'Missing APAAR IDs',
                value: String(quality.issues.missingApaarIdentifier),
                statusText: `Out of ${quality.totalActiveStudents} active`,
                tone: quality.issues.missingApaarIdentifier > 0 ? 'warning' : 'success',
                icon: <ShieldAlert size={18} aria-hidden="true" />,
              },
              {
                id: 'mig-merges',
                label: 'Student Merges',
                value: String(data.mergeLogs.length),
                statusText: `${data.mergeLogs.filter((m) => m.status === 'rolled_back').length} rolled back`,
                tone: 'neutral',
                icon: <GitMerge size={18} aria-hidden="true" />,
              },
              {
                id: 'mig-exp',
                label: 'Exit Exports',
                value: String(data.exportJobs.length),
                statusText: 'SHA-256 verified',
                tone: 'success',
                icon: <Download size={18} aria-hidden="true" />,
              },
            ]}
          />
        </div>
      ) : null}

      {tab === 'import' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Upload CSV and map columns">
            <PageHeader title="Step 1 · Parse CSV / XLSX Roster" />
            <div style={{ display: 'grid', gap: 10 }}>
              <label htmlFor="mig-csv">CSV Roster Input (headers + rows)</label>
              <textarea
                id="mig-csv"
                rows={6}
                value={csvInput}
                onChange={(e) => setCsvInput(e.target.value)}
                style={{ fontFamily: 'monospace', fontSize: 13 }}
              />
              <Button
                variant="primary"
                onClick={() =>
                  void runAction('Parsed CSV roster into staging rows', async () => {
                    const parsed = await apiFetch<{ job: { id: string } }>('/migration/jobs/parse', {
                      method: 'POST',
                      body: JSON.stringify({
                        schoolId,
                        campusId,
                        entityType: 'students_guardians',
                        fileName: 'students-batch.csv',
                        fileFormat: 'csv',
                        csvContent: csvInput,
                      }),
                    });
                    setActiveJobId(parsed.job.id);
                    setDryRunErrors([]);
                  })
                }
              >
                Upload & Auto-Map CSV
              </Button>
            </div>
          </section>

          <section className="cos-card" aria-label="Dry run validation and commit">
            <PageHeader title="Step 2 · Dry Run, Commit & Rollback" />
            {activeJob ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>
                    {activeJob.fileName} ({activeJob.totalRows} rows)
                  </strong>
                  <StatusBadge
                    label={activeJob.status}
                    tone={
                      activeJob.status === 'dry_run_passed' || activeJob.status === 'committed'
                        ? 'success'
                        : activeJob.status === 'dry_run_failed'
                          ? 'danger'
                          : 'warning'
                    }
                  />
                </div>
                <div style={{ fontSize: 14, color: 'var(--cos-muted)' }}>
                  Valid: {activeJob.validRows} · Errors: {activeJob.errorRows} · Duplicates:{' '}
                  {activeJob.duplicateRows}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      void runAction('Completed dry-run validation', async () => {
                        const res = await apiFetch<{
                          errors: { rowNumber: number; field: string; message: string }[];
                        }>(`/migration/jobs/${activeJob.id}/dry-run`, {
                          method: 'POST',
                          body: JSON.stringify({
                            columnMapping: {
                              firstName: 'first_name',
                              lastName: 'last_name',
                              dob: 'dob',
                              gradeCode: 'grade_code',
                              sectionName: 'section_name',
                              guardianName: 'guardian_name',
                              guardianPhone: 'guardian_phone',
                              ...activeJob.columnMapping,
                            },
                          }),
                        });
                        setDryRunErrors(res.errors);
                      })
                    }
                  >
                    Run Dry-Run Validation
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() =>
                      void runAction('Committed validated import batch', async () => {
                        await apiFetch(`/migration/jobs/${activeJob.id}/commit`, {
                          method: 'POST',
                          body: JSON.stringify({ approvalNote: 'Dry-run clean' }),
                        });
                      })
                    }
                  >
                    Commit Validated Batch
                  </Button>
                  {activeJob.status === 'committed' ? (
                    <Button
                      variant="danger"
                      onClick={() =>
                        void runAction('Rolled back committed import batch', async () => {
                          await apiFetch(`/migration/jobs/${activeJob.id}/rollback`, {
                            method: 'POST',
                          });
                        })
                      }
                    >
                      <RotateCcw size={16} aria-hidden="true" /> Rollback Batch
                    </Button>
                  ) : null}
                </div>

                {dryRunErrors.length > 0 ? (
                  <div
                    role="alert"
                    style={{
                      border: '1px solid var(--cos-danger)',
                      borderRadius: 8,
                      padding: 10,
                      display: 'grid',
                      gap: 4,
                    }}
                  >
                    <strong>
                      <ShieldAlert size={16} aria-hidden="true" /> Row Validation Errors:
                    </strong>
                    {dryRunErrors.map((e, idx) => (
                      <div key={idx} style={{ fontSize: 13 }}>
                        Row {e.rowNumber} ({e.field}): {e.message}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <p style={{ color: 'var(--cos-muted)' }}>Parse a CSV/XLSX roster to inspect mapping & dry-run.</p>
            )}
          </section>
        </div>
      ) : null}

      {tab === 'merge' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Student duplicate merge">
            <PageHeader title="Duplicate Student Merge & Rollback" />
            <div style={{ display: 'grid', gap: 10 }}>
              <label htmlFor="mrg-primary">Primary Student (Keep)</label>
              <select
                id="mrg-primary"
                value={primaryStudentId}
                onChange={(e) => setPrimaryStudentId(e.target.value)}
              >
                {data.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.admissionNumber} · {s.firstName} {s.lastName} ({s.status})
                  </option>
                ))}
              </select>
              <label htmlFor="mrg-secondary">Secondary Duplicate Student</label>
              <select
                id="mrg-secondary"
                value={secondaryStudentId}
                onChange={(e) => setSecondaryStudentId(e.target.value)}
              >
                {data.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.admissionNumber} · {s.firstName} {s.lastName} ({s.status})
                  </option>
                ))}
              </select>
              <Button
                variant="primary"
                onClick={() =>
                  void runAction('Committed duplicate student merge', async () => {
                    await apiFetch('/migration/merges/commit', {
                      method: 'POST',
                      body: JSON.stringify({
                        primaryStudentId,
                        secondaryStudentId,
                        reason: 'Confirmed duplicate admission record',
                      }),
                    });
                  })
                }
              >
                Merge Duplicate Records
              </Button>
            </div>
          </section>

          <section className="cos-card" aria-label="Merge history">
            <PageHeader title="Merge Audit & Rollback History" />
            <div style={{ display: 'grid', gap: 8 }}>
              {data.mergeLogs.map((m) => (
                <div
                  key={m.id}
                  style={{
                    border: '1px solid var(--cos-border)',
                    borderRadius: 8,
                    padding: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>
                    {m.reason} ({m.status})
                  </span>
                  {m.status === 'committed' ? (
                    <Button
                      variant="secondary"
                      onClick={() =>
                        void runAction('Rolled back student merge cleanly', async () => {
                          await apiFetch(`/migration/merges/${m.id}/rollback`, { method: 'POST' });
                        })
                      }
                    >
                      Rollback Merge
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'export' && data ? (
        <section className="cos-card" aria-label="Tenant exit export">
          <PageHeader title="Tenant Exit Data Portability Export (JSON / CSV / XLSX)" />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <Button
              variant="primary"
              onClick={() =>
                void runAction('Generated verifiable JSON tenant exit bundle', async () => {
                  await apiFetch('/migration/exports', {
                    method: 'POST',
                    body: JSON.stringify({ schoolId, exportScope: 'full_tenant_exit', format: 'json_bundle' }),
                  });
                })
              }
            >
              Export Full JSON Bundle
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                void runAction('Generated Excel (.xlsx) directory export', async () => {
                  await apiFetch('/migration/exports', {
                    method: 'POST',
                    body: JSON.stringify({ schoolId, exportScope: 'student_directory', format: 'xlsx' }),
                  });
                })
              }
            >
              Export Student XLSX
            </Button>
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {data.exportJobs.map((ex) => (
              <div
                key={ex.id}
                style={{
                  border: '1px solid var(--cos-border)',
                  borderRadius: 8,
                  padding: 10,
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span>
                  {ex.exportScope} ({ex.format}) · Students:{' '}
                  {ex.recordCounts['students'] ?? 0}
                </span>
                <code style={{ fontSize: 12 }}>SHA256: {ex.checksumSha256.slice(0, 18)}...</code>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </AppShell>
  );
}
