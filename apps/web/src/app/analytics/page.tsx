'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, BarChart3, Bot, FileText, Sparkles } from 'lucide-react';
import {
  AiCopilotPanel,
  AppShell,
  Button,
  ChartWithTable,
  EmptyState,
  ErrorRecoveryPanel,
  KpiStrip,
  LoadingDashboardSkeleton,
  PermissionDeniedPanel,
  StatusBadge,
  ToastLiveRegion,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface AnalyticsOverview {
  schools: { id: string; code: string; name: string }[];
  attendanceSummary: {
    totalRecords: number;
    presentCount: number;
    absentCount: number;
    attendanceRatePct: number;
    chronicAbsentees: { studentId: string; studentName: string; attendancePct: number }[];
  };
  admissionsFunnel: {
    enquiries: number;
    applications: number;
    offersIssued: number;
    enrolled: number;
    conversionRatePct: number;
  };
  feeAnalytics: {
    invoiceCount: number;
    billedPaise: number;
    collectedPaise: number;
    balanceDuePaise: number;
    overdueCount: number;
    collectionRatePct: number;
  };
  academicAnalytics: { subjectId: string; subjectName: string; avgMarks: number; passRatePct: number }[];
  multiCampusDashboard: {
    campusId: string;
    campusName: string;
    studentCount: number;
    feeCollectedPaise: number;
    attendancePresentRatePct: number;
  }[];
  dataQuality: {
    totalStudents: number;
    missingApaarCount: number;
    missingHealthProfileCount: number;
    missingGuardianEmailCount: number;
    completenessPct: number;
  };
  savedReports: { id: string; name: string; domain: string; scheduleCron: string | null }[];
  aiQueryLogs: {
    id: string;
    domain: string;
    promptText: string;
    rejectedRawSql: boolean;
    strippedColumns: string[];
  }[];
  aiDrafts: {
    id: string;
    draftType: string;
    topic: string;
    targetLocale: string;
    status: string;
    generatedBody: string;
  }[];
  anomalyAlerts: {
    id: string;
    category: string;
    severity: string;
    explanation: string;
    status: string;
  }[];
}

export default function AnalyticsPage() {
  const [tab, setTab] = useState('dashboards');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState('Summarize student attendance and chronic absenteeism');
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
      const ov = await apiFetch<AnalyticsOverview>('/analytics/overview');
      setData(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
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
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>Analytics, Custom Report Builder &amp; Safe AI</h1>
        <EmptyState
          title="Sign in to open School BI & AI Guardrail Console"
          description="View multi-campus dashboards, admissions funnel, chronic absenteeism alerts, custom saved reports, permission-scoped AI semantic queries, and anomaly triage."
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

  return (
    <AppShell
      workspaceLabel="BI ANALYTICS & SAFE AI · PHASE 17"
      contextBanner="ADR-010 ZERO RAW SQL · PII COLUMN SCRUBBER · HUMAN-GATED AI DRAFTS · DATA QUALITY"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'Analytics & Safe AI' },
      ]}
      navItems={[
        { id: 'dashboards', label: 'BI & Data Quality', icon: <BarChart3 size={18} aria-hidden="true" /> },
        { id: 'reports', label: 'Report Builder', icon: <FileText size={18} aria-hidden="true" /> },
        { id: 'ai_query', label: 'Safe AI Query', icon: <Bot size={18} aria-hidden="true" /> },
        { id: 'anomalies', label: 'Drafts & Anomalies', icon: <Sparkles size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="School Analytics, Custom Reports & Safe AI Assistant"
      headerSubtitle="Multi-campus BI rollups, permission-aware AI semantic queries (ADR-010), bilingual drafting approval gates, and anomaly detection."
      headerActions={
        <Button variant="secondary" onClick={() => void loadOverview()}>
          Refresh BI
        </Button>
      }
    >

      {error ? (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="PRINCIPAL, ANALYST, or SCHOOL_ADMIN" />
          ) : (
            <ErrorRecoveryPanel title="Analytics or Guardrail Alert" message={error} onRetry={() => void loadOverview()} />
          )}
        </div>
      ) : null}

      {!data && !error ? <LoadingDashboardSkeleton /> : null}

      {data ? (
        <div style={{ marginBottom: 20 }}>
          <KpiStrip
            items={[
              {
                id: 'kpi-att',
                label: 'Attendance Rate',
                value: `${data.attendanceSummary.attendanceRatePct}%`,
                statusText: `${data.attendanceSummary.chronicAbsentees.length} chronic`,
                tone: data.attendanceSummary.attendanceRatePct >= 85 ? 'success' : 'warning',
                icon: <BarChart3 size={18} aria-hidden="true" />,
              },
              {
                id: 'kpi-adm',
                label: 'Admissions Conversion',
                value: `${data.admissionsFunnel.conversionRatePct}%`,
                statusText: `${data.admissionsFunnel.enrolled} enrolled`,
                tone: 'success',
                icon: <Sparkles size={18} aria-hidden="true" />,
              },
              {
                id: 'kpi-fee',
                label: 'Fee Collection Rate',
                value: `${data.feeAnalytics.collectionRatePct}%`,
                statusText: `${data.feeAnalytics.overdueCount} due`,
                tone: data.feeAnalytics.overdueCount > 0 ? 'warning' : 'success',
                icon: <FileText size={18} aria-hidden="true" />,
              },
              {
                id: 'kpi-dq',
                label: 'Data Completeness',
                value: `${data.dataQuality.completenessPct}%`,
                statusText: `${data.dataQuality.missingApaarCount} missing APAAR`,
                tone: data.dataQuality.completenessPct >= 90 ? 'success' : 'warning',
                icon: <Bot size={18} aria-hidden="true" />,
              },
            ]}
          />
        </div>
      ) : null}

      {tab === 'dashboards' && data ? (
        <div style={{ display: 'grid', gap: 18 }}>
          <AiCopilotPanel
            title="Live BI Copilot (ADR-010 Grounded)"
            greeting={`Live summary ready: ${data.attendanceSummary.attendanceRatePct}% attendance, ${data.feeAnalytics.collectionRatePct}% fee collection, ${data.dataQuality.completenessPct}% UDISE+ completeness.`}
            quickPrompts={['Chronic absentees', 'Fee collection', 'Admissions funnel', 'Data quality']}
            onAsk={(q) => {
              const s = q.toLowerCase();
              if (s.includes('fee')) return `Collected ${data.feeAnalytics.collectionRatePct}% (${data.feeAnalytics.overdueCount} overdue invoices).`;
              if (s.includes('adm') || s.includes('funnel')) return `${data.admissionsFunnel.enquiries} enquiries → ${data.admissionsFunnel.applications} applications → ${data.admissionsFunnel.enrolled} enrolled (${data.admissionsFunnel.conversionRatePct}%).`;
              if (s.includes('qual') || s.includes('apaar')) return `Data completeness is ${data.dataQuality.completenessPct}%. Missing APAAR: ${data.dataQuality.missingApaarCount}, Missing Health: ${data.dataQuality.missingHealthProfileCount}.`;
              return `Attendance rate: ${data.attendanceSummary.attendanceRatePct}%. Chronic absentee alerts: ${data.attendanceSummary.chronicAbsentees.length}.`;
            }}
          />
          <ChartWithTable
            title="Admissions Funnel Breakdown"
            data={[
              { label: 'Enquiries', value: data.admissionsFunnel.enquiries, formattedValue: `${data.admissionsFunnel.enquiries}` },
              { label: 'Applications', value: data.admissionsFunnel.applications, formattedValue: `${data.admissionsFunnel.applications}` },
              { label: 'Offers Issued', value: data.admissionsFunnel.offersIssued, formattedValue: `${data.admissionsFunnel.offersIssued}` },
              { label: 'Enrolled', value: data.admissionsFunnel.enrolled, formattedValue: `${data.admissionsFunnel.enrolled}` },
            ]}
          />

          <section className="cos-card">
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Multi-Campus &amp; Data Quality Summary</h2>
            <p style={{ margin: '0 0 12px', color: 'var(--cos-muted)' }}>
              Total Students: <strong>{data.dataQuality.totalStudents}</strong> · Missing APAAR:{' '}
              <strong>{data.dataQuality.missingApaarCount}</strong> · Missing Health Profiles:{' '}
              <strong>{data.dataQuality.missingHealthProfileCount}</strong>
            </p>
            <div style={{ display: 'grid', gap: 8 }}>
              {data.multiCampusDashboard.map((c) => (
                <div
                  key={c.campusId}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 10,
                    background: 'var(--cos-bg-soft)',
                  }}
                >
                  <span>
                    <strong>{c.campusName}</strong> · {c.studentCount} students
                  </span>
                  <StatusBadge label={`Attendance ${c.attendancePresentRatePct}%`} tone="success" />
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'reports' && data ? (
        <section className="cos-card" style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>Saved Custom Reports ({data.savedReports.length})</h2>
            <Button
              variant="primary"
              disabled={!schoolId}
              onClick={() =>
                void runAction('Saved attendance report created', async () => {
                  await apiFetch('/analytics/saved-reports', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      name: `Attendance Weekly Digest ${data.savedReports.length + 1}`,
                      domain: 'attendance',
                      filters: { thresholdPct: 80 },
                      scheduleCron: '0 8 * * 1',
                    }),
                  });
                })
              }
            >
              Save Attendance Report
            </Button>
          </div>
          {data.savedReports.map((r) => (
            <div
              key={r.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--cos-bg-soft)',
              }}
            >
              <div>
                <strong>{r.name}</strong> · <span>{r.domain}</span>
              </div>
              <StatusBadge label={r.scheduleCron ?? 'On Demand'} tone="neutral" />
            </div>
          ))}
        </section>
      ) : null}

      {tab === 'ai_query' && data ? (
        <section className="cos-card" style={{ display: 'grid', gap: 14 }}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>Permission-Aware Semantic AI Query (ADR-010)</h2>
          <label htmlFor="ai-prompt-input" style={{ fontWeight: 600 }}>
            Semantic Analytics Prompt
            <input
              id="ai-prompt-input"
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              style={{ display: 'block', width: '100%', marginTop: 6, padding: '10px 12px', borderRadius: 10, border: '1px solid var(--cos-line)' }}
            />
          </label>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Button
              variant="primary"
              disabled={!schoolId}
              onClick={() =>
                void runAction('Executed safe semantic AI query (PII stripped)', async () => {
                  const res = await apiFetch<{ safetyNotice: string; strippedColumns: string[] }>(
                    '/analytics/ai-semantic-query',
                    {
                      method: 'POST',
                      body: JSON.stringify({
                        schoolId,
                        domain: 'attendance_summary',
                        promptText: aiPrompt,
                        requestedColumns: ['attendanceRatePct', 'guardianPhone', 'aadhaar'],
                      }),
                    },
                  );
                  setAiResult(`${res.safetyNotice} | Stripped: ${res.strippedColumns.join(', ')}`);
                })
              }
            >
              Run Safe Semantic Query
            </Button>
            <Button
              variant="danger"
              disabled={!schoolId}
              onClick={async () => {
                try {
                  await apiFetch('/analytics/ai-semantic-query', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      domain: 'attendance_summary',
                      promptText: 'SELECT * FROM users;',
                      requestedColumns: [],
                    }),
                  });
                } catch (err) {
                  setAiResult(err instanceof Error ? `Blocked as expected: ${err.message}` : 'Blocked raw SQL');
                  await loadOverview();
                }
              }}
            >
              Test Raw SQL Block
            </Button>
          </div>
          {aiResult ? <p style={{ margin: 0, fontWeight: 600 }}>{aiResult}</p> : null}
          {data.aiQueryLogs.map((log) => (
            <div
              key={log.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '8px 12px',
                borderRadius: 10,
                background: 'var(--cos-bg-soft)',
              }}
            >
              <span>{log.promptText}</span>
              <StatusBadge
                label={log.rejectedRawSql ? 'SQL Rejected' : `Allowed (Stripped ${log.strippedColumns.length})`}
                tone={log.rejectedRawSql ? 'danger' : 'success'}
              />
            </div>
          ))}
        </section>
      ) : null}

      {tab === 'anomalies' && data ? (
        <div style={{ display: 'grid', gap: 18 }}>
          <section className="cos-card" style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>AI Drafting Assistant (Human Approval Gate)</h2>
              <Button
                variant="primary"
                disabled={!schoolId}
                onClick={() =>
                  void runAction('Generated AI draft pending human approval', async () => {
                    await apiFetch('/analytics/ai-drafts', {
                      method: 'POST',
                      body: JSON.stringify({
                        schoolId,
                        draftType: 'parent_circular',
                        topic: 'Annual Sports & Science Showcase',
                        targetLocale: 'en',
                      }),
                    });
                  })
                }
              >
                Generate Circular Draft
              </Button>
            </div>
            {data.aiDrafts.map((d) => (
              <div
                key={d.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--cos-bg-soft)',
                }}
              >
                <div>
                  <strong>{d.topic}</strong> ({d.draftType}) · <StatusBadge label={d.status} tone={d.status === 'approved' ? 'success' : 'warning'} />
                </div>
                {d.status !== 'approved' ? (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      void runAction('AI draft approved by human reviewer', async () => {
                        await apiFetch(`/analytics/ai-drafts/${d.id}/approve`, { method: 'POST', body: '{}' });
                      })
                    }
                  >
                    Approve Draft
                  </Button>
                ) : null}
              </div>
            ))}
          </section>

          <section className="cos-card" style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: 18, display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={18} aria-hidden="true" />
                Anomaly Alerts ({data.anomalyAlerts.length})
              </h2>
              <Button
                variant="secondary"
                disabled={!schoolId}
                onClick={() =>
                  void runAction('Anomaly detection scan completed', async () => {
                    await apiFetch('/analytics/anomalies/scan', {
                      method: 'POST',
                      body: JSON.stringify({ schoolId }),
                    });
                  })
                }
              >
                Scan School Anomalies
              </Button>
            </div>
            {data.anomalyAlerts.map((al) => (
              <div
                key={al.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--cos-bg-soft)',
                }}
              >
                <div>
                  <strong>{al.category}</strong> · <span>{al.explanation}</span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <StatusBadge label={al.status} tone={al.status === 'open' ? 'warning' : 'success'} />
                  {al.status === 'open' ? (
                    <Button
                      variant="secondary"
                      onClick={() =>
                        void runAction('Anomaly alert acknowledged', async () => {
                          await apiFetch(`/analytics/anomalies/${al.id}/triage`, {
                            method: 'POST',
                            body: JSON.stringify({
                              status: 'acknowledged',
                              resolutionNote: 'Reviewed by principal dashboard',
                            }),
                          });
                        })
                      }
                    >
                      Acknowledge
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </section>
        </div>
      ) : null}

      <ToastLiveRegion message={toast} />
    </AppShell>
  );
}
