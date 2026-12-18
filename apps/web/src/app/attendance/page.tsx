'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, CheckSquare, FileWarning, PlaneTakeoff, Users, WifiOff } from 'lucide-react';
import {
  AppShell,
  Button,
  EmptyState,
  ErrorRecoveryPanel,
  KpiStrip,
  LoadingDashboardSkeleton,
  OfflineSyncIndicator,
  PageHeader,
  PermissionDeniedPanel,
  StatusBadge,
  ToastLiveRegion,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

const OFFLINE_STORAGE_KEY = 'campusos_attendance_offline_queue_v1';

interface QueuedAttendanceOp {
  clientOperationId: string;
  schoolId: string;
  campusId: string;
  academicYearId: string;
  sectionId: string;
  attendanceDate: string;
  studentId: string;
  status: 'present' | 'absent' | 'late' | 'half_day' | 'excused';
  clientBaseVersion: number;
  createdAtUtc: string;
}

interface AcademicsOverview {
  schools: { id: string; name: string }[];
  campuses: { id: string; name: string }[];
  academicYears: { id: string; name: string }[];
  sections: { id: string; campusId: string; name: string }[];
  subjects: { id: string; code: string; name: string }[];
  allocations: { id: string; sectionId: string; subjectId: string; teacherUserId: string; weeklyPeriods: number }[];
  periods: { id: string; periodOrder: number; name: string; startTime: string; endTime: string; isBreak: boolean }[];
  timetableEntries: { id: string; dayOfWeek: number; periodId: string; subjectId: string; status: string }[];
  attendanceRecords: {
    id: string;
    studentId: string;
    status: string;
    version: number;
    hasServerCorrection: boolean;
  }[];
  syncConflicts: {
    id: string;
    studentId: string;
    attendanceDate: string;
    conflictReason: string;
    status: string;
  }[];
  attendanceCorrections: {
    id: string;
    studentId: string;
    oldStatus: string;
    requestedStatus: string;
    reason: string;
    status: string;
  }[];
  studentLeaves: {
    id: string;
    studentId: string;
    leaveType: string;
    fromDate: string;
    toDate: string;
    status: string;
  }[];
  students: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
    currentSectionId: string;
  }[];
  staffDirectory: { userId: string; displayName: string; roleId: string }[];
}

export default function AttendanceAndTimetablePage() {
  const [tab, setTab] = useState('attendance');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<AcademicsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [schoolId, setSchoolId] = useState('');
  const [campusId, setCampusId] = useState('');
  const [ayId, setAyId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [offlineMode, setOfflineMode] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<QueuedAttendanceOp[]>([]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(OFFLINE_STORAGE_KEY);
      if (saved) {
        setOfflineQueue(JSON.parse(saved) as QueuedAttendanceOp[]);
      }
    } catch {
      // Ignore storage parse edge errors
    }
  }, []);

  const persistQueue = (items: QueuedAttendanceOp[]) => {
    setOfflineQueue(items);
    window.localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify(items));
  };

  const loadOverview = useCallback(async () => {
    if (!getStoredTokens().accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    setError(null);
    try {
      const ov = await apiFetch<AcademicsOverview>('/academics/overview');
      setData(ov);
      if (ov.schools[0] && !schoolId) setSchoolId(ov.schools[0].id);
      if (ov.campuses[0] && !campusId) setCampusId(ov.campuses[0].id);
      if (ov.academicYears[0] && !ayId) setAyId(ov.academicYears[0].id);
      if (ov.sections[0] && !sectionId) setSectionId(ov.sections[0].id);
      if (ov.subjects[0] && !subjectId) setSubjectId(ov.subjects[0].id);
      if (ov.staffDirectory[0] && !teacherId) setTeacherId(ov.staffDirectory[0].userId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load academics console');
    }
  }, [ayId, campusId, schoolId, sectionId, subjectId, teacherId]);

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

  const markStudentStatus = async (
    studentId: string,
    status: 'present' | 'absent' | 'late',
  ) => {
    if (offlineMode) {
      const op: QueuedAttendanceOp = {
        clientOperationId: `op-${Date.now()}-${studentId.slice(0, 8)}-${Math.random().toString(16).slice(2, 6)}`,
        schoolId,
        campusId,
        academicYearId: ayId,
        sectionId,
        attendanceDate: attDate,
        studentId,
        status,
        clientBaseVersion: 0,
        createdAtUtc: new Date().toISOString(),
      };
      persistQueue([...offlineQueue, op]);
      notify(`Queued offline attendance (${status})`);
      return;
    }

    await runAction(`Saved ${status} attendance online`, async () => {
      await apiFetch('/academics/attendance/submit', {
        method: 'POST',
        body: JSON.stringify({
          schoolId,
          campusId,
          academicYearId: ayId,
          sectionId,
          attendanceDate: attDate,
          mode: 'daily',
          records: [{ studentId, status }],
        }),
      });
    });
  };

  const syncOfflineQueueNow = async () => {
    if (offlineQueue.length === 0) return;
    await runAction('Reconciled offline attendance queue', async () => {
      const res = await apiFetch<{
        results: { outcome: string; conflictReason?: string }[];
      }>('/academics/attendance/sync', {
        method: 'POST',
        body: JSON.stringify({ items: offlineQueue }),
      });
      persistQueue([]);
      const conflicts = res.results.filter((r) => r.outcome === 'serverConflict').length;
      if (conflicts > 0) {
        notify(`Synced with ${conflicts} server-correction conflict(s) preserved safely`);
      }
    });
  };

  if (!hasToken) {
    return (
      <main style={{ maxWidth: 820, margin: '48px auto', padding: '0 20px' }}>
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>Attendance, Timetable & Offline Sync</h1>
        <EmptyState
          title="Sign in to access Attendance & Timetable"
          description="Mark rapid section attendance online or offline, resolve server corrections, manage timetables, substitutions, and student leaves."
          action={
            <Link href="/login" className="cos-btn cos-btn-primary">
              Go to Sign In
            </Link>
          }
        />
      </main>
    );
  }

  const openConflicts = data?.syncConflicts.filter((c) => c.status === 'open').length ?? 0;
  const syncState =
    openConflicts > 0 ? 'conflict' : offlineQueue.length > 0 ? 'queued' : 'synced';

  return (
    <AppShell
      workspaceLabel="ACADEMICS & ATTENDANCE · PHASE 7"
      contextBanner="ALLOCATIONS → TIMETABLE → RAPID ATTENDANCE & DETERMINISTIC OFFLINE SYNC"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'Attendance & Timetable' },
      ]}
      navItems={[
        { id: 'attendance', label: 'Attendance & Offline Queue', icon: <CheckSquare size={18} aria-hidden="true" /> },
        { id: 'timetable', label: 'Allocations & Timetable', icon: <CalendarClock size={18} aria-hidden="true" /> },
        { id: 'corrections', label: 'Corrections & Conflicts', icon: <FileWarning size={18} aria-hidden="true" /> },
        { id: 'leaves', label: 'Student Leaves', icon: <PlaneTakeoff size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="Attendance, Timetable & Offline Sync"
      headerSubtitle="Rapid section roll-call, durable offline queue recovery, conflict-safe corrections, and clash-free timetables"
      headerActions={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <OfflineSyncIndicator
            state={syncState}
            queuedCount={openConflicts > 0 ? openConflicts : offlineQueue.length}
            onRetry={offlineQueue.length > 0 && !offlineMode ? () => void syncOfflineQueueNow() : undefined}
          />
          <Link href="/students" className="cos-btn cos-btn-secondary">
            Student 360
          </Link>
        </div>
      }
    >
      <ToastLiveRegion message={toast} />
      {error ? (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="TEACHER, ACADEMIC_COORDINATOR, or SCHOOL_ADMIN" />
          ) : (
            <ErrorRecoveryPanel
              title="Academics action blocked"
              message={error}
              onRetry={() => void loadOverview()}
            />
          )}
        </div>
      ) : null}

      {hasToken && !data && !error ? <LoadingDashboardSkeleton /> : null}

      {data ? (
        <div style={{ marginBottom: 16 }}>
          <KpiStrip
            items={[
              {
                id: 'att-stu',
                label: 'Students in Scope',
                value: String(data.students.length),
                statusText: `${data.attendanceRecords.length} marks recorded`,
                tone: 'neutral',
                icon: <Users size={18} aria-hidden="true" />,
              },
              {
                id: 'att-tt',
                label: 'Timetable Slots',
                value: String(data.timetableEntries.length),
                statusText: `${data.periods.length} periods configured`,
                tone: 'success',
                icon: <CalendarClock size={18} aria-hidden="true" />,
              },
              {
                id: 'att-q',
                label: 'Offline Queue Depth',
                value: String(offlineQueue.length),
                statusText: offlineMode ? 'Offline mode active' : 'Online ready',
                tone: offlineQueue.length > 0 ? 'warning' : 'success',
                icon: <WifiOff size={18} aria-hidden="true" />,
              },
              {
                id: 'att-conf',
                label: 'Sync Conflicts',
                value: String(openConflicts),
                statusText: `${data.attendanceCorrections.length} corrections`,
                tone: openConflicts > 0 ? 'danger' : 'success',
                icon: <FileWarning size={18} aria-hidden="true" />,
              },
            ]}
          />
        </div>
      ) : null}

      {tab === 'attendance' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Attendance controls and offline simulation">
            <PageHeader title="Rapid Attendance & Offline Toggle" />
            <div style={{ display: 'grid', gap: 10 }}>
              <label htmlFor="att-section">Section</label>
              <select
                id="att-section"
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
              >
                {data.sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    Section {s.name}
                  </option>
                ))}
              </select>
              <label htmlFor="att-date">Attendance Date</label>
              <input
                id="att-date"
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button
                  variant={offlineMode ? 'danger' : 'secondary'}
                  onClick={() => setOfflineMode((prev) => !prev)}
                >
                  <WifiOff size={16} aria-hidden="true" />{' '}
                  {offlineMode ? 'Go Back Online' : 'Switch to Offline Mode'}
                </Button>
                {offlineQueue.length > 0 && !offlineMode ? (
                  <Button variant="primary" onClick={() => void syncOfflineQueueNow()}>
                    Sync Offline Queue ({offlineQueue.length})
                  </Button>
                ) : null}
              </div>
              {offlineQueue.length > 0 ? (
                <div style={{ fontSize: 13, color: 'var(--cos-muted)' }}>
                  Durable queue persisted across reloads: {offlineQueue.length} item(s) waiting.
                </div>
              ) : null}
            </div>
          </section>

          <section className="cos-card" aria-label="Section roster roll-call">
            <PageHeader title="Student Roll-Call" />
            <div style={{ display: 'grid', gap: 8 }}>
              {data.students
                .filter((s) => !sectionId || s.currentSectionId === sectionId)
                .map((stu) => {
                  const latest = data.attendanceRecords.find((r) => r.studentId === stu.id);
                  return (
                    <div
                      key={stu.id}
                      style={{
                        border: '1px solid var(--cos-border)',
                        borderRadius: 8,
                        padding: 10,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <div>
                        <strong>
                          {stu.firstName} {stu.lastName}
                        </strong>{' '}
                        ({stu.admissionNumber})
                        {latest ? (
                          <span style={{ marginLeft: 8 }}>
                            <StatusBadge
                              label={
                                latest.hasServerCorrection
                                  ? `${latest.status} · Server Corrected`
                                  : latest.status
                              }
                              tone={latest.status === 'present' ? 'success' : 'warning'}
                            />
                          </span>
                        ) : null}
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Button
                          variant="secondary"
                          onClick={() => void markStudentStatus(stu.id, 'present')}
                        >
                          Present
                        </Button>
                        <Button
                          variant="danger"
                          onClick={() => void markStudentStatus(stu.id, 'absent')}
                        >
                          Absent
                        </Button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'timetable' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Configure periods and subject allocations">
            <PageHeader title="Period Bell Schedule & Subject Allocation" />
            <div style={{ display: 'grid', gap: 10 }}>
              <Button
                variant="secondary"
                onClick={() =>
                  void runAction('Created Period 1 (09:00-09:45)', async () => {
                    await apiFetch('/academics/timetable/periods', {
                      method: 'PUT',
                      body: JSON.stringify({
                        schoolId,
                        campusId,
                        periodOrder: 1,
                        name: 'Period 1',
                        startTime: '09:00',
                        endTime: '09:45',
                      }),
                    });
                  })
                }
              >
                Configure Period 1
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  void runAction('Allocated subject teacher to section', async () => {
                    await apiFetch('/academics/allocations', {
                      method: 'PUT',
                      body: JSON.stringify({
                        schoolId,
                        campusId,
                        academicYearId: ayId,
                        sectionId,
                        subjectId,
                        teacherUserId: teacherId,
                        isClassTeacher: true,
                        weeklyPeriods: 5,
                      }),
                    });
                  })
                }
              >
                Allocate Selected Subject
              </Button>
              <Button
                variant="primary"
                onClick={() =>
                  void runAction('Auto-generated conflict-free timetable', async () => {
                    await apiFetch('/academics/timetable/auto-generate', {
                      method: 'POST',
                      body: JSON.stringify({
                        schoolId,
                        campusId,
                        academicYearId: ayId,
                        sectionId,
                        publishImmediately: true,
                      }),
                    });
                  })
                }
              >
                Auto-Generate Timetable
              </Button>
            </div>
          </section>

          <section className="cos-card" aria-label="Published timetable entries">
            <PageHeader title="Published Timetable Slots" />
            <div style={{ display: 'grid', gap: 6 }}>
              {data.timetableEntries.map((tt) => (
                <div
                  key={tt.id}
                  style={{ border: '1px solid var(--cos-border)', borderRadius: 8, padding: 8 }}
                >
                  Day {tt.dayOfWeek} · Status: {tt.status}
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'corrections' && data ? (
        <div className="cos-two-col">
          <section className="cos-card" aria-label="Attendance corrections">
            <PageHeader title="Attendance Correction Approvals" />
            <div style={{ display: 'grid', gap: 8 }}>
              {data.attendanceRecords[0] ? (
                <Button
                  variant="secondary"
                  onClick={() =>
                    void runAction('Requested attendance correction', async () => {
                      await apiFetch(
                        `/academics/attendance/records/${data.attendanceRecords[0]!.id}/corrections`,
                        {
                          method: 'POST',
                          body: JSON.stringify({
                            requestedStatus: 'excused',
                            reason: 'Medical note verified with parent',
                          }),
                        },
                      );
                    })
                  }
                >
                  Request Correction on Latest Record
                </Button>
              ) : null}
              {data.attendanceCorrections.map((c) => (
                <div
                  key={c.id}
                  style={{
                    border: '1px solid var(--cos-border)',
                    borderRadius: 8,
                    padding: 8,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>
                    {c.oldStatus} → {c.requestedStatus} ({c.status})
                  </span>
                  {c.status === 'pending' ? (
                    <Button
                      variant="primary"
                      onClick={() =>
                        void runAction('Approved attendance correction (locks offline overwrite)', async () => {
                          await apiFetch(`/academics/attendance/corrections/${c.id}/review`, {
                            method: 'POST',
                            body: JSON.stringify({
                              decision: 'approved',
                              reviewNote: 'Verified medical certificate',
                            }),
                          });
                        })
                      }
                    >
                      Approve Correction
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </section>

          <section className="cos-card" aria-label="Sync conflict resolution">
            <PageHeader title="Offline Sync Conflicts" />
            <div style={{ display: 'grid', gap: 8 }}>
              {data.syncConflicts.map((sc) => (
                <div
                  key={sc.id}
                  style={{
                    border: '1px solid var(--cos-danger)',
                    borderRadius: 8,
                    padding: 10,
                    display: 'grid',
                    gap: 6,
                  }}
                >
                  <strong>
                    {sc.attendanceDate} · {sc.status}
                  </strong>
                  <span style={{ fontSize: 13 }}>{sc.conflictReason}</span>
                  {sc.status === 'open' ? (
                    <Button
                      variant="secondary"
                      onClick={() =>
                        void runAction('Kept server-corrected attendance', async () => {
                          await apiFetch(`/academics/sync-conflicts/${sc.id}/resolve`, {
                            method: 'POST',
                            body: JSON.stringify({ resolution: 'keep_server', note: 'Principal record authoritative' }),
                          });
                        })
                      }
                    >
                      Keep Server Correction
                    </Button>
                  ) : null}
                </div>
              ))}
              {data.syncConflicts.length === 0 ? (
                <p style={{ color: 'var(--cos-muted)' }}>No open offline sync conflicts.</p>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'leaves' && data ? (
        <section className="cos-card" aria-label="Student leave requests">
          <PageHeader title="Student Leave Requests" />
          <div style={{ display: 'grid', gap: 10 }}>
            {data.students[0] ? (
              <Button
                variant="secondary"
                onClick={() =>
                  void runAction('Submitted medical leave request', async () => {
                    await apiFetch('/academics/leaves', {
                      method: 'POST',
                      body: JSON.stringify({
                        studentId: data.students[0]!.id,
                        leaveType: 'medical',
                        fromDate: attDate,
                        toDate: attDate,
                        reason: 'Seasonal fever recovery rest',
                      }),
                    });
                  })
                }
              >
                Submit Medical Leave for First Student
              </Button>
            ) : null}
            {data.studentLeaves.map((lv) => (
              <div
                key={lv.id}
                style={{
                  border: '1px solid var(--cos-border)',
                  borderRadius: 8,
                  padding: 8,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>
                  {lv.leaveType} · {lv.fromDate}..{lv.toDate} ({lv.status})
                </span>
                {lv.status === 'pending' ? (
                  <Button
                    variant="primary"
                    onClick={() =>
                      void runAction('Approved student leave', async () => {
                        await apiFetch(`/academics/leaves/${lv.id}/review`, {
                          method: 'POST',
                          body: JSON.stringify({ decision: 'approved', reviewNote: 'Approved' }),
                        });
                      })
                    }
                  >
                    Approve Leave
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </AppShell>
  );
}
