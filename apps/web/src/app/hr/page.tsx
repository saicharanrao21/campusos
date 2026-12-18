'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Briefcase, CalendarClock, IndianRupee, UserCheck } from 'lucide-react';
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

interface HrOverview {
  schools: { id: string; code: string; name: string }[];
  campuses: { id: string; name: string }[];
  departments: { id: string; code: string; name: string }[];
  employees: { id: string; employeeCode: string; fullName: string; designation: string; status: string }[];
  onboarding: { employeeId: string; policeVerificationStatus: string; pocsoDeclarationSigned: boolean; documentsVerified: boolean }[];
  attendanceLogs: { id: string; employeeId: string; attendanceDate: string; status: string }[];
  leaveTypes: { id: string; code: string; name: string }[];
  leaveRequests: { id: string; employeeId: string; monthKey: string; daysCount: number; status: string }[];
  expenseClaims: { id: string; employeeId: string; amountPaise: number; status: string }[];
  cpdRecords: { id: string; title: string; hoursLogged: number; ratingOrOutcome: string }[];
  exits: { id: string; employeeId: string; finalSettlementPaise: number }[];
  salaryAccessRestricted: boolean;
  salaryStructures: { id: string; employeeId: string; basicPaise: number; hraPaise: number; allowancesPaise: number }[];
  payrollRuns: { id: string; monthKey: string; status: string; totalNetPaise: number }[];
  payslips: { id: string; employeeId: string; monthKey: string; netPayablePaise: number; lopDays: number }[];
}

export default function HrPage() {
  const [tab, setTab] = useState('directory');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<HrOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [monthKey, setMonthKey] = useState('2026-08');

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
      const ov = await apiFetch<HrOverview>('/hr/overview');
      setData(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load HR & Payroll control panel');
    }
  }, []);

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
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>HR, Staff Attendance &amp; Statutory Payroll</h1>
        <EmptyState
          title="Sign in to access HR & Payroll"
          description="Onboard staff with POCSO/police background checks, track biometric/daily attendance, enforce salary RBAC for HR Manager/Accountant, run payroll with attendance lock, and process exits."
          action={
            <Link href="/login" className="cos-btn cos-btn-primary">
              Go to Sign In
            </Link>
          }
        />
      </main>
    );
  }

  const schoolId = data?.schools[0]?.id ?? '';
  const campusId = data?.campuses[0]?.id ?? '';
  const firstEmp = data?.employees[0];
  const latestPayrollNet = data?.payrollRuns[0]?.totalNetPaise ?? 0;

  return (
    <AppShell
      workspaceLabel="HR & PAYROLL · PHASE 11"
      contextBanner="POCSO VERIFIED ONBOARDING · HR/ACCOUNTANT SALARY RBAC · PAYROLL ATTENDANCE LOCK"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'HR & Payroll' },
      ]}
      navItems={[
        { id: 'directory', label: 'Staff & Onboarding', icon: <UserCheck size={18} aria-hidden="true" /> },
        { id: 'attendance', label: 'Attendance & Leaves', icon: <CalendarClock size={18} aria-hidden="true" /> },
        { id: 'payroll', label: 'Salaries & Payroll Run', icon: <IndianRupee size={18} aria-hidden="true" /> },
        { id: 'cpd', label: 'CPD & Exit Settlement', icon: <Briefcase size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="HR, Staff Attendance & Statutory Payroll"
      headerSubtitle="Contract records, POCSO onboarding, attendance lock on payroll finalization, PF/ESI/PT/TDS payslips, and access revocation"
    >
      <ToastLiveRegion message={toast} />
      {error && (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="HR_MANAGER, ACCOUNTANT, or PRINCIPAL" />
          ) : (
            <ErrorRecoveryPanel title="HR / Payroll Control Notice" message={error} onRetry={() => void loadOverview()} />
          )}
        </div>
      )}

      {Boolean(getStoredTokens().accessToken) && !data && !error ? <LoadingDashboardSkeleton /> : null}

      <KpiStrip
        items={[
          { id: 'kpi-staff', label: 'Staff Directory', value: String(data?.employees.length ?? 0), statusText: 'Active & onboarding', tone: 'neutral', icon: <UserCheck size={18} aria-hidden="true" /> },
          { id: 'kpi-att', label: 'Attendance Logs', value: String(data?.attendanceLogs.length ?? 0), statusText: data?.payrollRuns[0]?.status === 'finalized_locked' ? 'Month locked' : 'Editable', tone: 'warning', icon: <CalendarClock size={18} aria-hidden="true" /> },
          {
            id: 'kpi-sal',
            label: 'Salary Visibility',
            value: data?.salaryAccessRestricted ? 'Restricted' : `${data?.salaryStructures.length ?? 0} profiles`,
            statusText: 'HR Manager / Accountant only',
            tone: data?.salaryAccessRestricted ? 'danger' : 'success',
            icon: <Briefcase size={18} aria-hidden="true" />,
          },
          { id: 'kpi-pay', label: 'Latest Payroll Net', value: formatInrFromPaise(latestPayrollNet), statusText: `${data?.payslips.length ?? 0} payslips`, tone: 'success', icon: <IndianRupee size={18} aria-hidden="true" /> },
        ]}
      />

      {tab === 'directory' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Departments, Staff Contracts & POCSO Onboarding" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!schoolId || !campusId}
              onClick={() =>
                void runAction('Created Department & Onboarded Staff Member', async () => {
                  const dept = await apiFetch<{ id: string }>('/hr/departments', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      code: `ACAD-${Date.now().toString().slice(-3)}`,
                      name: 'Mathematics Faculty',
                    }),
                  });
                  await apiFetch('/hr/employees', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      departmentId: dept.id,
                      employeeCode: `EMP-${Date.now().toString().slice(-4)}`,
                      fullName: 'Meenakshi Iyer',
                      designation: 'PGT Mathematics',
                      contractType: 'permanent',
                      joiningDate: '2026-06-01',
                      pfUan: '100998877665',
                    }),
                  });
                })
              }
            >
              Onboard Mathematics Teacher
            </Button>

            <Button
              variant="secondary"
              disabled={!firstEmp}
              onClick={() =>
                void runAction('Completed Police & POCSO Onboarding Checklist', async () => {
                  await apiFetch(`/hr/employees/${firstEmp!.id}/onboarding`, {
                    method: 'POST',
                    body: JSON.stringify({
                      policeVerificationStatus: 'verified',
                      pocsoDeclarationSigned: true,
                      documentsVerified: true,
                    }),
                  });
                })
              }
            >
              Verify Police &amp; POCSO Compliance
            </Button>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {data?.employees.map((e) => (
              <div key={e.id} className="cos-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{e.fullName}</strong> ({e.employeeCode}) · {e.designation}
                </div>
                <StatusBadge label={e.status} tone={e.status === 'active' ? 'success' : e.status === 'exited' ? 'danger' : 'warning'} />
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'attendance' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Staff Attendance, Biometric Logs & Leave Requests" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 20 }}>
            <label className="cos-field">
              <span>Payroll Month (YYYY-MM)</span>
              <input value={monthKey} onChange={(e) => setMonthKey(e.target.value)} />
            </label>

            <Button
              variant="primary"
              disabled={!firstEmp}
              onClick={() =>
                void runAction('Logged Biometric Present Day', async () => {
                  await apiFetch('/hr/attendance', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      employeeId: firstEmp!.id,
                      attendanceDate: `${monthKey}-10`,
                      status: 'present',
                      source: 'biometric_edge',
                    }),
                  });
                })
              }
            >
              Record Staff Present ({monthKey}-10)
            </Button>

            <Button
              variant="secondary"
              disabled={!firstEmp}
              onClick={() =>
                void runAction('Updated Attendance Correction Log', async () => {
                  await apiFetch('/hr/attendance', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      employeeId: firstEmp!.id,
                      attendanceDate: `${monthKey}-11`,
                      status: 'absent',
                      source: 'manual',
                      correctionReason: 'LOP verification',
                    }),
                  });
                })
              }
            >
              Correct Attendance ({monthKey}-11)
            </Button>
          </div>
        </section>
      )}

      {tab === 'payroll' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Salary Structures, Statutory Payroll Run & Lock" />
          {data?.salaryAccessRestricted ? (
            <div className="cos-card" style={{ padding: 16 }}>
              <StatusBadge label="Salary Visibility Restricted (TST-017)" tone="danger" />
              <p style={{ marginTop: 8, marginBottom: 0 }}>
                Salary structures, PF/ESI/TDS breakdowns, and payroll execution are strictly restricted to HR Manager (ROLE-011) and Accountant (ROLE-010) roles.
              </p>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
                <Button
                  variant="primary"
                  disabled={!firstEmp}
                  onClick={() =>
                    void runAction('Configured Salary Structure (₹65,000 Gross)', async () => {
                      await apiFetch('/hr/salaries', {
                        method: 'POST',
                        body: JSON.stringify({
                          schoolId,
                          campusId,
                          employeeId: firstEmp!.id,
                          basicPaise: 4000000,
                          hraPaise: 1500000,
                          allowancesPaise: 1000000,
                          pfEmployeePaise: 480000,
                          pfEmployerPaise: 480000,
                          esiPaise: 0,
                          professionalTaxPaise: 20000,
                          tdsPaise: 250000,
                        }),
                      });
                    })
                  }
                >
                  Save Salary Structure (₹65,000)
                </Button>

                <Button
                  variant="primary"
                  disabled={!schoolId || !campusId || !data?.salaryStructures.length}
                  onClick={() =>
                    void runAction(`Finalized & Locked Payroll for ${monthKey}`, async () => {
                      await apiFetch('/hr/payroll/run', {
                        method: 'POST',
                        body: JSON.stringify({
                          schoolId,
                          campusId,
                          monthKey,
                          finalizeLock: true,
                        }),
                      });
                    })
                  }
                >
                  Run &amp; Lock Payroll ({monthKey})
                </Button>
              </div>

              <div style={{ display: 'grid', gap: 10 }}>
                {data?.payslips.map((ps) => (
                  <div key={ps.id} className="cos-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <strong>Payslip {ps.monthKey}</strong> · LOP Days: {ps.lopDays} · Net Payable: {formatInrFromPaise(ps.netPayablePaise)}
                    </div>
                    <StatusBadge label="Finalized & Posted to Ledger" tone="success" />
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {tab === 'cpd' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="CPD Hours, Performance Appraisals & Exit Settlement" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              disabled={!firstEmp}
              onClick={() =>
                void runAction('Logged NEP 50h CPD Training', async () => {
                  await apiFetch('/hr/cpd', {
                    method: 'POST',
                    body: JSON.stringify({
                      employeeId: firstEmp!.id,
                      recordType: 'cpd_training',
                      title: 'CBSE NEP 2020 Experiential Pedagogy',
                      hoursLogged: 15,
                      ratingOrOutcome: 'Completed with Distinction',
                      completedDate: '2026-08-20',
                    }),
                  });
                })
              }
            >
              Log CPD Training (15 hrs)
            </Button>

            <Button
              variant="danger"
              disabled={!firstEmp || firstEmp.status === 'exited'}
              onClick={() =>
                void runAction('Processed Final Exit & Revoked Staff Access', async () => {
                  await apiFetch('/hr/exits', {
                    method: 'POST',
                    body: JSON.stringify({
                      employeeId: firstEmp!.id,
                      lastWorkingDay: '2026-09-30',
                      exitReason: 'Relocation resignation complete',
                      noticeRecoveryPaise: 0,
                      gratuityOrBonusPaise: 1500000,
                    }),
                  });
                })
              }
            >
              Process Full &amp; Final Exit
            </Button>
          </div>
        </section>
      )}
    </AppShell>
  );
}
