'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, BookOpen, ClipboardCheck, FileSpreadsheet } from 'lucide-react';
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

interface ExamsOverview {
  schools: { id: string; code: string; name: string }[];
  campuses: { id: string; name: string }[];
  academicYears: { id: string; name: string }[];
  grades: { id: string; code: string; name: string }[];
  sections: { id: string; name: string; gradeId: string; campusId: string; academicYearId: string }[];
  subjects: { id: string; code: string; name: string }[];
  students: { id: string; admissionNumber: string; fullName: string; currentSectionId: string }[];
  outcomes: { id: string; code: string; title: string; competencyDomain: string; bloomLevel: string }[];
  lessonPlans: { id: string; unitTitle: string; plannedDate: string; status: string }[];
  homeworkAssignments: { id: string; title: string; maxMarks: number; status: string }[];
  syllabusProgress: { id: string; unitName: string; completionPct: number; status: string }[];
  interventions: { id: string; interventionType: string; actionPlan: string; status: string }[];
  examTerms: { id: string; name: string; code: string }[];
  exams: {
    id: string;
    name: string;
    examType: string;
    moderationStatus: string;
    approvalNotes: string | null;
  }[];
  examSchedules: {
    id: string;
    examId: string;
    gradeId: string;
    subjectId: string;
    examDate: string;
    maxMarks: number;
    passMarks: number;
  }[];
  questionBanks: { id: string; name: string; blueprint: { totalMarks?: number } }[];
  rubrics: { id: string; title: string }[];
  marksEntries: {
    id: string;
    examId: string;
    examScheduleId: string;
    sectionId: string;
    studentId: string;
    rawMarks: number;
    moderatedMarks: number;
    gradeLetter: string;
    moderationApplied: boolean;
  }[];
  admitCards: {
    id: string;
    studentId: string;
    rollNumber: string;
    seatNumber: string;
    verificationToken: string;
    status: string;
  }[];
  reportCards: {
    id: string;
    studentId: string;
    cardType: string;
    templateName: string;
    overallPercentageBp: number;
    verificationToken: string;
    status: string;
  }[];
  reevaluations: {
    id: string;
    marksEntryId: string;
    previousMarks: number;
    revisedMarks: number | null;
    reason: string;
    status: string;
  }[];
}

export default function ExamsPage() {
  const [tab, setTab] = useState('curriculum');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<ExamsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [marksScore, setMarksScore] = useState('82');
  const [verifyOutput, setVerifyOutput] = useState<string | null>(null);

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
      const ov = await apiFetch<ExamsOverview>('/exams/overview');
      setData(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load exams & curriculum studio');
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
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>Curriculum, Exams, CBT &amp; NEP 2020 HPC</h1>
        <EmptyState
          title="Sign in to access Exams & Academic Assessment"
          description="Define CBSE/ICSE curriculum outcomes, approve lesson plans, deliver blueprint-driven CBT tests, moderate marks with Principal sign-off, and publish NEP 2020 Holistic Progress Cards."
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
  const ayId = data?.academicYears[0]?.id ?? '';
  const gradeId = data?.grades[0]?.id ?? '';
  const sectionId = data?.sections[0]?.id ?? '';
  const subjectId = data?.subjects[0]?.id ?? '';
  const studentId = data?.students[0]?.id ?? '';
  const latestExam = data?.exams[0];
  const latestSchedule = data?.examSchedules[0];
  const latestBank = data?.questionBanks[0];
  const latestMark = data?.marksEntries[0];

  const publishedCount = data?.reportCards.filter((r) => r.status === 'published').length ?? 0;

  return (
    <AppShell
      workspaceLabel="EXAMS & CURRICULUM · PHASE 9"
      contextBanner="TEACHER SUBJECT/SECTION ABAC · MANDATORY MODERATION APPROVAL · NEP 2020 HPC"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'Exams & Curriculum' },
      ]}
      navItems={[
        { id: 'curriculum', label: 'Curriculum & Homework', icon: <BookOpen size={18} aria-hidden="true" /> },
        { id: 'exams', label: 'Exams, Banks & CBT', icon: <FileSpreadsheet size={18} aria-hidden="true" /> },
        { id: 'moderation', label: 'Marks & Moderation Gate', icon: <ClipboardCheck size={18} aria-hidden="true" /> },
        { id: 'results', label: 'Report Cards & HPC', icon: <Award size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="Curriculum, Exams, CBT & NEP 2020 HPC"
      headerSubtitle="Curriculum outcomes, lesson approvals, question banks, teacher-scoped marks, moderation lock, and QR-verifiable progress cards"
    >
      <ToastLiveRegion message={toast} />
      {error && (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="EXAM_CONTROLLER, TEACHER, or SCHOOL_ADMIN" />
          ) : (
            <ErrorRecoveryPanel
              title="Academic Operation Blocked"
              message={error}
              onRetry={() => void loadOverview()}
            />
          )}
        </div>
      )}

      {Boolean(getStoredTokens().accessToken) && !data && !error ? <LoadingDashboardSkeleton /> : null}

      <KpiStrip
        items={[
          { id: 'kpi-outcomes', label: 'Curriculum Outcomes', value: String(data?.outcomes.length ?? 0), statusText: 'Bloom mapped', tone: 'neutral', icon: <BookOpen size={18} aria-hidden="true" /> },
          { id: 'kpi-exams', label: 'Exams Configured', value: String(data?.exams.length ?? 0), statusText: latestExam?.moderationStatus ?? 'No exams', tone: 'warning', icon: <FileSpreadsheet size={18} aria-hidden="true" /> },
          { id: 'kpi-marks', label: 'Marks Recorded', value: String(data?.marksEntries.length ?? 0), statusText: 'ABAC section-locked', tone: 'neutral', icon: <ClipboardCheck size={18} aria-hidden="true" /> },
          { id: 'kpi-cards', label: 'Published Cards (Acad+HPC)', value: String(publishedCount), statusText: `${data?.admitCards.length ?? 0} admit cards`, tone: 'success', icon: <Award size={18} aria-hidden="true" /> },
        ]}
      />

      {tab === 'curriculum' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Curriculum Outcomes, Lesson Plans & Homework" />
          <p style={{ color: 'var(--cos-muted)', marginTop: 0, marginBottom: 12 }}>
            Map competency outcomes, submit &amp; approve lesson plans, assign homework, and log syllabus coverage.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!schoolId || !gradeId || !subjectId}
              onClick={() =>
                void runAction('Created Curriculum Outcome CBSE-M01', async () => {
                  await apiFetch('/exams/curriculum/outcomes', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      gradeId,
                      subjectId,
                      code: `CBSE-${Date.now().toString().slice(-4)}`,
                      title: 'Reason with algebraic identities & linear relationships',
                      competencyDomain: 'Mathematical Reasoning',
                      bloomLevel: 'apply',
                    }),
                  });
                })
              }
            >
              Add Curriculum Outcome
            </Button>

            <Button
              variant="secondary"
              disabled={!schoolId || !campusId || !ayId || !sectionId || !subjectId}
              onClick={() =>
                void runAction('Submitted Lesson Plan', async () => {
                  await apiFetch('/exams/lesson-plans', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      academicYearId: ayId,
                      sectionId,
                      subjectId,
                      unitTitle: 'Foundations of Linear Modeling',
                      objectives: 'Model real-world word problems with one-variable equations.',
                      outcomeIds: data?.outcomes[0] ? [data.outcomes[0].id] : [],
                      plannedDate: '2026-07-15',
                      submitForApproval: true,
                    }),
                  });
                })
              }
            >
              Submit Lesson Plan
            </Button>

            <Button
              variant="secondary"
              disabled={!schoolId || !campusId || !ayId || !sectionId || !subjectId}
              onClick={() =>
                void runAction('Published Homework Assignment', async () => {
                  await apiFetch('/exams/homework', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      academicYearId: ayId,
                      sectionId,
                      subjectId,
                      title: 'Problem Set 1: Equations',
                      instructions: 'Solve all 10 balanced equation problems.',
                      dueAt: '2026-07-22T12:00:00.000Z',
                      maxMarks: 20,
                    }),
                  });
                })
              }
            >
              Publish Homework
            </Button>
          </div>

          <div style={{ display: 'grid', gap: 12 }}>
            {data?.outcomes.map((o) => (
              <div key={o.id} className="cos-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{o.code}</strong> · {o.title}
                  <div style={{ color: 'var(--cos-muted)', fontSize: 13 }}>
                    Domain: {o.competencyDomain} · Bloom: {o.bloomLevel}
                  </div>
                </div>
                <StatusBadge label={o.bloomLevel} tone="neutral" />
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'exams' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Exam Terms, Dated Schedules, Question Banks & Admit Cards" />
          <p style={{ color: 'var(--cos-muted)', marginTop: 0, marginBottom: 12 }}>
            Configure term exams, paper blueprints with MCQ bank items, and issue QR-verifiable hall tickets.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!schoolId || !campusId || !ayId}
              onClick={() =>
                void runAction('Created Term 1 & Half-Yearly Exam', async () => {
                  const term = await apiFetch<{ id: string }>('/exams/terms', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      academicYearId: ayId,
                      name: 'Term 1 Assessment',
                      code: `T1-${Date.now().toString().slice(-3)}`,
                      startDate: '2026-09-01',
                      endDate: '2026-09-25',
                    }),
                  });
                  await apiFetch('/exams', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      examTermId: term.id,
                      academicYearId: ayId,
                      name: 'Half-Yearly Assessment 2026',
                      examType: 'mid_term',
                    }),
                  });
                })
              }
            >
              Create Term &amp; Half-Yearly Exam
            </Button>

            <Button
              variant="secondary"
              disabled={!latestExam || !gradeId || !subjectId}
              onClick={() =>
                void runAction('Scheduled Subject Exam Slot', async () => {
                  await apiFetch('/exams/schedules', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      examId: latestExam!.id,
                      gradeId,
                      subjectId,
                      examDate: '2026-09-12',
                      startTime: '09:30',
                      endTime: '11:30',
                      maxMarks: 100,
                      passMarks: 33,
                    }),
                  });
                })
              }
            >
              Schedule Subject Exam Slot
            </Button>

            <Button
              variant="secondary"
              disabled={!schoolId || !gradeId || !subjectId}
              onClick={() =>
                void runAction('Created Question Bank & Sample MCQ', async () => {
                  const bank = await apiFetch<{ id: string }>('/exams/question-banks', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      gradeId,
                      subjectId,
                      name: 'Grade 6 Half-Yearly Question Bank',
                      blueprint: { easyCount: 1, mediumCount: 0, hardCount: 0, totalMarks: 5 },
                    }),
                  });
                  await apiFetch(`/exams/question-banks/${bank.id}/questions`, {
                    method: 'POST',
                    body: JSON.stringify({
                      questionType: 'mcq',
                      prompt: 'What is 3x = 15?',
                      options: ['3', '5', '12', '15'],
                      correctOptionIndex: 1,
                      marks: 5,
                      difficulty: 'easy',
                    }),
                  });
                })
              }
            >
              Create CBT Question Bank
            </Button>

            <Button
              variant="secondary"
              disabled={!latestExam || !sectionId}
              onClick={() =>
                void runAction('Issued QR-Verifiable Admit Cards', async () => {
                  await apiFetch('/exams/admit-cards/issue', {
                    method: 'POST',
                    body: JSON.stringify({
                      examId: latestExam!.id,
                      sectionId,
                      rollPrefix: 'EXAM26',
                    }),
                  });
                })
              }
            >
              Issue Admit Cards for Section
            </Button>
          </div>

          <div style={{ display: 'grid', gap: 12 }}>
            {data?.exams.map((ex) => (
              <div key={ex.id} className="cos-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{ex.name}</strong> ({ex.examType})
                  <div style={{ color: 'var(--cos-muted)', fontSize: 13 }}>
                    Approval status: {ex.moderationStatus} {ex.approvalNotes ? `· ${ex.approvalNotes}` : ''}
                  </div>
                </div>
                <StatusBadge
                  label={ex.moderationStatus}
                  tone={
                    ex.moderationStatus === 'published'
                      ? 'success'
                      : ex.moderationStatus === 'moderation_approved'
                        ? 'neutral'
                        : 'warning'
                  }
                />
              </div>
            ))}
            {latestBank && (
              <div className="cos-card" style={{ padding: 14 }}>
                Active Question Bank: <strong>{latestBank.name}</strong> (Blueprint total: {latestBank.blueprint.totalMarks ?? 0} marks)
              </div>
            )}
          </div>
        </section>
      )}

      {tab === 'moderation' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Marks Entry, Moderation & Principal Sign-Off Gate" />
          <p style={{ color: 'var(--cos-muted)', marginTop: 0, marginBottom: 12 }}>
            Teacher ABAC locks marks entry to allocated sections. Moderation MUST be approved before publication is permitted.
          </p>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 20 }}>
            <label className="cos-field">
              <span>Raw Marks (out of 100)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={marksScore}
                onChange={(e) => setMarksScore(e.target.value)}
              />
            </label>

            <Button
              variant="primary"
              disabled={!latestExam || !latestSchedule || !sectionId || !studentId}
              onClick={() =>
                void runAction('Saved Student Marks Entry', async () => {
                  await apiFetch('/exams/marks', {
                    method: 'POST',
                    body: JSON.stringify({
                      examId: latestExam!.id,
                      examScheduleId: latestSchedule!.id,
                      sectionId,
                      entries: [
                        {
                          studentId,
                          rawMarks: Number(marksScore) || 82,
                          isAbsent: false,
                          rubricScores: { ConceptualClarity: 'Proficient' },
                        },
                      ],
                    }),
                  });
                })
              }
            >
              Save Marks for First Student
            </Button>

            <Button
              variant="secondary"
              disabled={!latestExam || !data?.marksEntries.length}
              onClick={() =>
                void runAction('Applied +3 Grace Moderation Rule', async () => {
                  await apiFetch(`/exams/${latestExam!.id}/moderation`, {
                    method: 'POST',
                    body: JSON.stringify({
                      strategy: 'grace_marks',
                      deltaValue: 3,
                      rationale: 'Standard board ambiguity grace adjustment',
                    }),
                  });
                })
              }
            >
              Apply +3 Grace Moderation
            </Button>

            <Button
              variant="secondary"
              disabled={!latestExam || latestExam.moderationStatus === 'published'}
              onClick={() =>
                void runAction('Approved Exam Moderation for Publication', async () => {
                  await apiFetch(`/exams/${latestExam!.id}/moderation/approve`, {
                    method: 'POST',
                    body: JSON.stringify({ approvalNotes: 'Approved by Examination Committee' }),
                  });
                })
              }
            >
              Approve Moderation Gate
            </Button>

            <Button
              variant="primary"
              disabled={!latestExam || latestExam.moderationStatus !== 'moderation_approved'}
              onClick={() =>
                void runAction('Published Academic Report Card & NEP 2020 HPC', async () => {
                  await apiFetch(`/exams/${latestExam!.id}/publish`, {
                    method: 'POST',
                    body: JSON.stringify({ includeHpc: true }),
                  });
                })
              }
            >
              Publish Report Cards &amp; HPC
            </Button>
          </div>

          <div style={{ display: 'grid', gap: 12 }}>
            {data?.marksEntries.map((m) => {
              const stuName = data.students.find((s) => s.id === m.studentId)?.fullName ?? m.studentId;
              return (
                <div key={m.id} className="cos-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong>{stuName}</strong> · Raw: {m.rawMarks} · Moderated: {m.moderatedMarks} · Grade: {m.gradeLetter}
                  </div>
                  <StatusBadge label={m.moderationApplied ? 'Moderated' : 'Raw Saved'} tone={m.moderationApplied ? 'success' : 'neutral'} />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {tab === 'results' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Report Cards, NEP 2020 Holistic Progress Cards & Re-evaluation" />
          <p style={{ color: 'var(--cos-muted)', marginTop: 0, marginBottom: 12 }}>
            Inspect published report cards, verify cryptographic QR tokens, and manage marks re-evaluation appeals.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!latestMark || latestExam?.moderationStatus !== 'published'}
              onClick={() =>
                void runAction('Submitted Marks Re-evaluation Request', async () => {
                  await apiFetch('/exams/reevaluations', {
                    method: 'POST',
                    body: JSON.stringify({
                      marksEntryId: latestMark!.id,
                      reason: 'Recount step marks in section B',
                    }),
                  });
                })
              }
            >
              Request Re-evaluation Appeal
            </Button>

            {data?.reevaluations.find((r) => r.status === 'pending') && (
              <Button
                variant="secondary"
                onClick={() =>
                  void runAction('Approved Re-evaluation (+2 Revised Marks)', async () => {
                    const pending = data.reevaluations.find((r) => r.status === 'pending')!;
                    await apiFetch(`/exams/reevaluations/${pending.id}/decide`, {
                      method: 'POST',
                      body: JSON.stringify({
                        decision: 'approved',
                        revisedMarks: Math.min(100, pending.previousMarks + 2),
                        decisionNotes: 'Rechecked step marks added',
                      }),
                    });
                  })
                }
              >
                Approve Pending Re-evaluation (+2)
              </Button>
            )}

            {data?.reportCards[0] && (
              <Button
                variant="secondary"
                onClick={() =>
                  void runAction('Verified Report Card QR Credential', async () => {
                    const res = await apiFetch<{ valid: boolean; studentName: string; kind: string }>(
                      `/exams/verify/${data.reportCards[0]!.verificationToken}`,
                    );
                    setVerifyOutput(`Verified ${res.kind} for ${res.studentName} (valid=${String(res.valid)})`);
                  })
                }
              >
                Verify Published Report Card QR
              </Button>
            )}
          </div>

          {verifyOutput && (
            <div className="cos-card" style={{ padding: 12, marginBottom: 14 }}>
              <strong>QR Credential Verification:</strong> {verifyOutput}
            </div>
          )}

          <div style={{ display: 'grid', gap: 12 }}>
            {data?.reportCards.map((rc) => (
              <div key={rc.id} className="cos-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{rc.templateName}</strong> ({rc.cardType}) · Overall {(rc.overallPercentageBp / 100).toFixed(2)}%
                  <div style={{ color: 'var(--cos-muted)', fontSize: 13 }}>
                    QR Token: {rc.verificationToken}
                  </div>
                </div>
                <StatusBadge label={rc.status} tone="success" />
              </div>
            ))}
          </div>
        </section>
      )}
    </AppShell>
  );
}
