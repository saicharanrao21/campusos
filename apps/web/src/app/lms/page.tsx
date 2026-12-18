'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, BookOpen, ClipboardCheck, MessageSquare, Video } from 'lucide-react';
import { formatInrFromPaise, type SupportedLocale } from '@campusos/contracts';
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
  TenantSwitcher,
  ToastLiveRegion,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';
import { WEB_TRANSLATIONS } from '../../lib/i18n';

interface LmsOverview {
  currentUserId: string;
  preferredLocale: SupportedLocale;
  schools: { id: string; code: string; name: string }[];
  campuses: { id: string; name: string }[];
  academicYears: { id: string; name: string }[];
  grades: { id: string; name: string }[];
  subjects: { id: string; name: string }[];
  sections: { id: string; name: string }[];
  courses: { id: string; title: string; description: string }[];
  units: { id: string; courseId: string; title: string }[];
  resources: { id: string; title: string; resourceType: string; url: string }[];
  assignments: { id: string; courseId: string; title: string; isWindowLocked: boolean; dueAt: string }[];
  submissions: { id: string; assignmentId: string; contentText: string; status: string }[];
  liveSessions: { id: string; title: string; provider: string; joinUrl: string }[];
  quizzes: { id: string; title: string; isWindowLocked: boolean; maxMarks: number }[];
  quizSubmissions: { id: string; quizId: string; autoScore: number; status: string }[];
  portfolios: { id: string; title: string; artifactType: string; reflectionText: string }[];
  discussions: { id: string; title: string; body: string; isPinned: boolean; isLocked: boolean }[];
  students: { id: string; admissionNumber: string; fullName: string }[];
}

interface PrincipalDashboard {
  totalStudents: number;
  attendanceRatePercent: number;
  totalAttendanceMarks: number;
  openApplications: number;
  capturedFeesPaise: number;
  activeLmsCourses: number;
  lmsSubmissionsCount: number;
  pendingStudentLeaves: number;
  openTransportIncidents: number;
}

export default function LmsPage() {
  const [tab, setTab] = useState('courses');
  const [hasToken, setHasToken] = useState(false);
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [data, setData] = useState<LmsOverview | null>(null);
  const [principalDash, setPrincipalDash] = useState<PrincipalDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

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
      const ov = await apiFetch<LmsOverview>('/lms/overview');
      setData(ov);
      if (ov.preferredLocale === 'en' || ov.preferredLocale === 'te' || ov.preferredLocale === 'hi') {
        setLocale(ov.preferredLocale);
      }
      try {
        const pd = await apiFetch<PrincipalDashboard>('/lms/principal-dashboard');
        setPrincipalDash(pd);
      } catch {
        setPrincipalDash(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load LMS workspace');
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
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>LMS, Quizzes, Live Classes &amp; Principal Dashboard</h1>
        <EmptyState
          title="Sign in to access CampusOS LMS"
          description="Deliver structured courses, units, PDF/video resources, window-locked quizzes & assignments, student portfolios, moderated discussions, and executive Principal insights."
          action={
            <Link href="/login" className="cos-btn cos-btn-primary">
              Go to Sign In
            </Link>
          }
        />
      </main>
    );
  }

  const t = WEB_TRANSLATIONS[locale];
  const schoolId = data?.schools[0]?.id ?? '';
  const campusId = data?.campuses[0]?.id ?? '';
  const ayId = data?.academicYears[0]?.id ?? '';
  const gradeId = data?.grades[0]?.id ?? '';
  const subjectId = data?.subjects[0]?.id ?? '';
  const firstCourse = data?.courses[0];
  const firstUnit = data?.units[0];
  const firstAssignment = data?.assignments[0];
  const firstQuiz = data?.quizzes[0];
  const firstStudent = data?.students[0];
  const firstDiscussion = data?.discussions[0];

  return (
    <AppShell
      workspaceLabel="LMS & PORTALS · PHASE 14"
      contextBanner="COURSES & UNITS · ASSESSMENT WINDOW LOCK · STUDENT SUBMISSION ISOLATION · EN/TE/HI"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'LMS & Principal Dashboard' },
      ]}
      navItems={[
        { id: 'courses', label: 'Courses & Resources', icon: <BookOpen size={18} aria-hidden="true" /> },
        { id: 'assignments', label: 'Assignments', icon: <ClipboardCheck size={18} aria-hidden="true" /> },
        { id: 'quizzes', label: 'Quizzes & Live Classes', icon: <Video size={18} aria-hidden="true" /> },
        { id: 'discussions', label: 'Portfolios & Forum', icon: <MessageSquare size={18} aria-hidden="true" /> },
        { id: 'principal', label: t.principalDashboard, icon: <BarChart3 size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle={t.lmsTitle}
      headerSubtitle="Digital curriculum studio, window-locked assessments, live/recorded classrooms, and executive Principal health analytics"
    >
      <ToastLiveRegion message={toast} />
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <div style={{ minWidth: 210 }}>
          <TenantSwitcher
            label="Language / భాష / भाषा"
            value={locale}
            onChange={(val) => {
              const next = val as SupportedLocale;
              setLocale(next);
              void runAction(`Saved preferred language (${next.toUpperCase()})`, async () => {
                await apiFetch('/lms/locale-preference', {
                  method: 'PATCH',
                  body: JSON.stringify({ preferredLocale: next }),
                });
              });
            }}
            options={[
              { id: 'en', label: 'English (Atkinson)' },
              { id: 'te', label: 'తెలుగు (Noto Telugu)' },
              { id: 'hi', label: 'हिन्दी (Noto Devanagari)' },
            ]}
          />
        </div>
      </div>
      {error && (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="TEACHER, STUDENT, or PRINCIPAL" />
          ) : (
            <ErrorRecoveryPanel title="LMS Workspace Guard" message={error} onRetry={() => void loadOverview()} />
          )}
        </div>
      )}

      {Boolean(getStoredTokens().accessToken) && !data && !error ? <LoadingDashboardSkeleton /> : null}

      <KpiStrip
        items={[
          { id: 'kpi-crs', label: 'Courses', value: String(data?.courses.length ?? 0), statusText: `${data?.resources.length ?? 0} resources`, tone: 'neutral', icon: <BookOpen size={18} aria-hidden="true" /> },
          { id: 'kpi-asg', label: 'Assignments', value: String(data?.assignments.length ?? 0), statusText: `${data?.submissions.length ?? 0} submissions`, tone: 'success', icon: <ClipboardCheck size={18} aria-hidden="true" /> },
          { id: 'kpi-qz', label: 'Online Quizzes', value: String(data?.quizzes.length ?? 0), statusText: `${data?.liveSessions.length ?? 0} live sessions`, tone: 'neutral', icon: <Video size={18} aria-hidden="true" /> },
          { id: 'kpi-pri', label: 'Student Strength', value: principalDash ? String(principalDash.totalStudents) : String(data?.students.length ?? 0), statusText: principalDash ? `${principalDash.attendanceRatePercent}% attendance` : 'Student/Staff view', tone: 'success', icon: <BarChart3 size={18} aria-hidden="true" /> },
        ]}
      />

      {tab === 'courses' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="LMS Courses, Syllabus Units & Learning Resources" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!schoolId || !campusId || !ayId || !gradeId || !subjectId}
              onClick={() =>
                void runAction('Created LMS Course', async () => {
                  await apiFetch('/lms/courses', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      academicYearId: ayId,
                      gradeId,
                      subjectId,
                      title: 'NEP Foundation Mathematics',
                      description: 'Interactive geometry, algebra and visual proofs',
                    }),
                  });
                })
              }
            >
              Create LMS Course
            </Button>

            <Button
              variant="secondary"
              disabled={!firstCourse}
              onClick={() =>
                void runAction('Added Syllabus Unit 1', async () => {
                  await apiFetch('/lms/units', {
                    method: 'POST',
                    body: JSON.stringify({
                      courseId: firstCourse!.id,
                      unitOrder: 1,
                      title: 'Unit 1: Number Systems & Logic',
                      summary: 'Rational numbers and algebraic identities',
                    }),
                  });
                })
              }
            >
              Add Course Unit
            </Button>

            <Button
              variant="secondary"
              disabled={!firstCourse}
              onClick={() =>
                void runAction('Uploaded Video & PDF Resource', async () => {
                  await apiFetch('/lms/resources', {
                    method: 'POST',
                    body: JSON.stringify({
                      courseId: firstCourse!.id,
                      unitId: firstUnit?.id,
                      title: 'Visual Algebra Walkthrough Video',
                      resourceType: 'video',
                      url: 'https://cdn.campusos.local/videos/algebra-intro.mp4',
                      durationMinutes: 18,
                    }),
                  });
                })
              }
            >
              Add Learning Resource
            </Button>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {data?.courses.map((c) => (
              <div key={c.id} className="cos-card" style={{ padding: 14 }}>
                <strong>{c.title}</strong> · {c.description}
              </div>
            ))}
            {data?.resources.map((r) => (
              <div key={r.id} className="cos-card" style={{ padding: 14 }}>
                <strong>[{r.resourceType.toUpperCase()}]</strong> {r.title}
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'assignments' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Assignments, Ownership-Isolated Submissions & Window Locks" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!firstCourse}
              onClick={() =>
                void runAction('Published Assignment (Open Window)', async () => {
                  await apiFetch('/lms/assignments', {
                    method: 'POST',
                    body: JSON.stringify({
                      courseId: firstCourse!.id,
                      title: 'Algebra Proof Worksheet 1',
                      instructions: 'Write step-by-step proof',
                      maxMarks: 20,
                      dueAt: new Date(Date.now() + 86_400_000).toISOString(),
                      allowLateSubmission: false,
                      isWindowLocked: false,
                    }),
                  });
                })
              }
            >
              Create Assignment
            </Button>

            <Button
              variant="secondary"
              disabled={!firstAssignment || !firstStudent || firstAssignment.isWindowLocked}
              onClick={() =>
                void runAction('Submitted Student Assignment', async () => {
                  await apiFetch(`/lms/assignments/${firstAssignment!.id}/submissions`, {
                    method: 'POST',
                    body: JSON.stringify({
                      studentId: firstStudent!.id,
                      contentText: 'Verified step-by-step solution submitted',
                    }),
                  });
                })
              }
            >
              Submit Assignment
            </Button>

            <Button
              variant="danger"
              disabled={!firstAssignment || firstAssignment.isWindowLocked}
              onClick={() =>
                void runAction('Locked Assignment Submission Window', async () => {
                  await apiFetch(`/lms/assignments/${firstAssignment!.id}/window-lock`, {
                    method: 'POST',
                    body: JSON.stringify({ isWindowLocked: true }),
                  });
                })
              }
            >
              Lock Assignment Window
            </Button>
          </div>
          {data?.assignments.map((a) => (
            <div key={a.id} className="cos-card" style={{ padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
              <span><strong>{a.title}</strong></span>
              <StatusBadge label={a.isWindowLocked ? 'Window Locked' : 'Open Window'} tone={a.isWindowLocked ? 'danger' : 'success'} />
            </div>
          ))}
        </section>
      )}

      {tab === 'quizzes' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Online Quizzes, Window Lock & Live Classrooms" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!firstCourse}
              onClick={() =>
                void runAction('Created Online Assessment Quiz', async () => {
                  await apiFetch('/lms/quizzes', {
                    method: 'POST',
                    body: JSON.stringify({
                      courseId: firstCourse!.id,
                      title: 'Weekly Checkpoint Quiz',
                      opensAt: new Date(Date.now() - 600_000).toISOString(),
                      closesAt: new Date(Date.now() + 86_400_000).toISOString(),
                      isWindowLocked: false,
                      durationMinutes: 15,
                      questions: [
                        { prompt: '2^5 equals?', options: ['16', '32', '64'], correctOptionIndex: 1, marks: 5 },
                      ],
                    }),
                  });
                })
              }
            >
              Create Online Quiz
            </Button>

            <Button
              variant="secondary"
              disabled={!firstCourse}
              onClick={() =>
                void runAction('Scheduled Live Class Session', async () => {
                  await apiFetch('/lms/live-sessions', {
                    method: 'POST',
                    body: JSON.stringify({
                      courseId: firstCourse!.id,
                      title: 'Live Interactive Problem Solving',
                      provider: 'internal_room',
                      scheduledAt: new Date(Date.now() + 86_400_000).toISOString(),
                      durationMinutes: 45,
                      joinUrl: 'https://meet.campusos.local/live-class-1',
                    }),
                  });
                })
              }
            >
              Schedule Live Class
            </Button>

            <Button
              variant="danger"
              disabled={!firstQuiz || firstQuiz.isWindowLocked}
              onClick={() =>
                void runAction('Locked Quiz Window', async () => {
                  await apiFetch(`/lms/quizzes/${firstQuiz!.id}/window-lock`, {
                    method: 'POST',
                    body: JSON.stringify({ isWindowLocked: true }),
                  });
                })
              }
            >
              Lock Quiz Window
            </Button>
          </div>
          {data?.quizzes.map((q) => (
            <div key={q.id} className="cos-card" style={{ padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
              <span><strong>{q.title}</strong> · {q.maxMarks} marks</span>
              <StatusBadge label={q.isWindowLocked ? 'Window Locked' : 'Active'} tone={q.isWindowLocked ? 'danger' : 'success'} />
            </div>
          ))}
        </section>
      )}

      {tab === 'discussions' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Student Portfolios & Moderated Course Discussions" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            <Button
              variant="primary"
              disabled={!firstStudent}
              onClick={() =>
                void runAction('Published Portfolio Artifact', async () => {
                  await apiFetch('/lms/portfolios', {
                    method: 'POST',
                    body: JSON.stringify({
                      studentId: firstStudent!.id,
                      courseId: firstCourse?.id,
                      title: 'Solar Geometry Model',
                      artifactType: 'project',
                      reflectionText: 'Measured shadow angles at solar noon',
                    }),
                  });
                })
              }
            >
              Add Portfolio Artifact
            </Button>

            <Button
              variant="secondary"
              disabled={!firstCourse}
              onClick={() =>
                void runAction('Posted Course Discussion Topic', async () => {
                  await apiFetch('/lms/discussions', {
                    method: 'POST',
                    body: JSON.stringify({
                      courseId: firstCourse!.id,
                      title: 'Exam Prep Q&A Thread',
                      body: 'Post unit doubts here before Friday review.',
                    }),
                  });
                })
              }
            >
              Start Discussion
            </Button>

            <Button
              variant="secondary"
              disabled={!firstDiscussion}
              onClick={() =>
                void runAction('Pinned & Moderated Discussion', async () => {
                  await apiFetch(`/lms/discussions/${firstDiscussion!.id}/moderate`, {
                    method: 'POST',
                    body: JSON.stringify({ isPinned: true }),
                  });
                })
              }
            >
              Pin Latest Thread
            </Button>
          </div>
          {data?.discussions.map((d) => (
            <div key={d.id} className="cos-card" style={{ padding: 14, marginBottom: 8 }}>
              <strong>{d.isPinned ? '[Pinned] ' : ''}{d.title}</strong> · {d.body}
            </div>
          ))}
        </section>
      )}

      {tab === 'principal' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title={t.principalDashboard} />
          {principalDash ? (
            <div className="cos-card" style={{ padding: 18, display: 'grid', gap: 10 }}>
              <div><strong>Enrolled Students:</strong> {principalDash.totalStudents}</div>
              <div><strong>Live Attendance Rate:</strong> {principalDash.attendanceRatePercent}% ({principalDash.totalAttendanceMarks} marks)</div>
              <div><strong>Open Admissions Pipeline:</strong> {principalDash.openApplications}</div>
              <div><strong>Captured Fee Ledger:</strong> {formatInrFromPaise(principalDash.capturedFeesPaise)}</div>
              <div><strong>Active LMS Courses / Submissions:</strong> {principalDash.activeLmsCourses} / {principalDash.lmsSubmissionsCount}</div>
              <div><strong>Pending Student Leaves / Open Bus Incidents:</strong> {principalDash.pendingStudentLeaves} / {principalDash.openTransportIncidents}</div>
            </div>
          ) : (
            <div className="cos-card" style={{ padding: 16 }}>
              Principal analytics summary is restricted to Principal, Vice Principal, School Admin, and Director roles.
            </div>
          )}
        </section>
      )}
    </AppShell>
  );
}
