'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Building2, KeyRound, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import {
  AppShell,
  Button,
  DataTable,
  EmptyState,
  ErrorRecoveryPanel,
  FilterBar,
  KpiStrip,
  LoadingDashboardSkeleton,
  PageHeader,
  PermissionDeniedPanel,
  StatusBadge,
  ToastLiveRegion,
  type DataColumn,
} from '@campusos/ui';
import { apiFetch, clearStoredTokens, getStoredTokens } from '../../lib/api-client';

interface HierarchyResponse {
  organization: { id: string; name: string; slug: string } | null;
  schools: { id: string; code: string; name: string; boardAffiliation: string }[];
  campuses: { id: string; schoolId: string; code: string; name: string; city: string | null }[];
}

interface SessionItem {
  id: string;
  mfaVerified: boolean;
  revokedAt: string | null;
  createdAt: string;
  expiresAt: string;
}

interface AuditItem {
  id: string;
  action: string;
  entityType: string;
  actorId: string;
  correlationId: string;
  occurredAt: string;
}

interface SupportGrant {
  id: string;
  ticketId: string;
  reason: string;
  status: string;
  durationMinutes: number;
}

export default function SecurityAndTenancyPage() {
  const router = useRouter();
  const [tab, setTab] = useState('hierarchy');
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [hasToken, setHasToken] = useState(false);

  const [hierarchy, setHierarchy] = useState<HierarchyResponse | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditItem[]>([]);
  const [auditQuery, setAuditQuery] = useState('');
  const [grants, setGrants] = useState<SupportGrant[]>([]);

  // Campus form state
  const [schoolCode, setSchoolCode] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [campusSchoolId, setCampusSchoolId] = useState('');
  const [campusCode, setCampusCode] = useState('');
  const [campusName, setCampusName] = useState('');

  // MFA enrollment state
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaOtpUri, setMfaOtpUri] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadAll = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    setError(null);
    try {
      const [h, s, g] = await Promise.all([
        apiFetch<HierarchyResponse>('/tenancy/hierarchy'),
        apiFetch<{ sessions: SessionItem[] }>('/auth/sessions'),
        apiFetch<SupportGrant[]>('/support-access'),
      ]);
      setHierarchy(h);
      if (h.schools[0] && !campusSchoolId) {
        setCampusSchoolId(h.schools[0].id);
      }
      setSessions(s.sessions);
      setGrants(g);

      try {
        const a = await apiFetch<{ events: AuditItem[] }>('/audit/events?limit=25');
        setAuditEvents(a.events);
      } catch {
        // Non-auditor roles gracefully skip audit list
        setAuditEvents([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workspace data');
    }
  }, [campusSchoolId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreateSchool(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/tenancy/schools', {
        method: 'POST',
        body: JSON.stringify({ code: schoolCode, name: schoolName }),
      });
      setSchoolCode('');
      setSchoolName('');
      notify('School created in tenant hierarchy');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create school');
    }
  }

  async function handleCreateCampus(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/tenancy/campuses', {
        method: 'POST',
        body: JSON.stringify({
          schoolId: campusSchoolId,
          code: campusCode,
          name: campusName,
        }),
      });
      setCampusCode('');
      setCampusName('');
      notify('Campus created');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create campus');
    }
  }

  async function handleSetupMfa() {
    try {
      const res = await apiFetch<{ secretBase32: string; otpAuthUri: string }>('/auth/mfa/setup', {
        method: 'POST',
      });
      setMfaSecret(res.secretBase32);
      setMfaOtpUri(res.otpAuthUri);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initiate MFA');
    }
  }

  async function handleVerifyMfa(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/auth/mfa/verify', {
        method: 'POST',
        body: JSON.stringify({ code: mfaCode }),
      });
      setMfaCode('');
      setMfaSecret(null);
      notify('TOTP MFA enabled and verified on session');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'MFA verification failed');
    }
  }

  if (!hasToken) {
    return (
      <main style={{ maxWidth: 680, margin: '40px auto', padding: '0 20px', display: 'grid', gap: 16 }}>
        <h1 style={{ margin: 0 }}>Tenant Security &amp; Hierarchy</h1>
        <EmptyState
          title="Authentication Required"
          description="Sign in or provision an organization to manage tenant hierarchy, MFA, sessions, and audit trails."
          action={
            <Link href="/login" className="cos-btn cos-btn-primary">
              Go to Sign In
            </Link>
          }
        />
      </main>
    );
  }

  const sessionColumns: DataColumn<SessionItem>[] = [
    { key: 'id', header: 'Session ID', render: (r) => <code>{r.id.slice(0, 8)}...</code> },
    {
      key: 'mfa',
      header: 'MFA',
      render: (r) => (
        <StatusBadge label={r.mfaVerified ? 'Verified' : 'Password Only'} tone={r.mfaVerified ? 'success' : 'warning'} />
      ),
    },
    {
      key: 'status',
      header: 'State',
      render: (r) => (
        <StatusBadge label={r.revokedAt ? 'Revoked' : 'Active'} tone={r.revokedAt ? 'danger' : 'success'} />
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (r) =>
        r.revokedAt ? (
          <span>Revoked</span>
        ) : (
          <Button
            variant="danger"
            onClick={async () => {
              await apiFetch(`/auth/sessions/${r.id}`, { method: 'DELETE' });
              notify('Session revoked');
              await loadAll();
            }}
          >
            Revoke
          </Button>
        ),
    },
  ];

  const auditColumns: DataColumn<AuditItem>[] = [
    { key: 'action', header: 'Action', render: (r) => <strong>{r.action}</strong> },
    { key: 'entityType', header: 'Entity', render: (r) => r.entityType },
    { key: 'correlationId', header: 'Correlation ID', render: (r) => <code>{r.correlationId}</code> },
    { key: 'occurredAt', header: 'Timestamp', render: (r) => new Date(r.occurredAt).toLocaleString() },
  ];

  return (
    <>
      <AppShell
        workspaceLabel="IDENTITY & TENANCY"
        contextBanner={
          hierarchy?.organization
            ? `${hierarchy.organization.name} (${hierarchy.organization.slug})`
            : 'Loading organization...'
        }
        breadcrumbs={[
          { label: 'CampusOS', href: '/' },
          { label: 'Admin ERP', href: '/erp' },
          { label: 'Tenant Security & Hierarchy' },
        ]}
        navItems={[
          { id: 'hierarchy', label: 'Hierarchy & Campuses', icon: <Building2 size={18} aria-hidden="true" /> },
          { id: 'mfa', label: 'MFA & Sessions', icon: <KeyRound size={18} aria-hidden="true" /> },
          { id: 'support', label: 'Support Access Grants', icon: <Users size={18} aria-hidden="true" /> },
          { id: 'audit', label: 'Immutable Audit Trail', icon: <ShieldAlert size={18} aria-hidden="true" /> },
        ]}
        activeNavId={tab}
        onNavigate={setTab}
        headerTitle="Tenant Security & Hierarchy"
        headerSubtitle="Database-backed Organization -> School -> Campus, TOTP MFA, session revocation & consented support."
        headerActions={
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                await apiFetch('/auth/logout', { method: 'POST' });
              } finally {
                clearStoredTokens();
                router.push('/login');
              }
            }}
          >
            Sign Out
          </Button>
        }
      >
        <KpiStrip
          items={[
            {
              id: 'schools',
              label: 'Schools & Campuses',
              value: hierarchy ? `${hierarchy.schools.length} / ${hierarchy.campuses.length}` : '—',
              statusText: hierarchy ? 'PostgreSQL RLS scoped' : 'Loading organization',
              tone: 'success',
              icon: <Building2 size={18} aria-hidden="true" />,
            },
            {
              id: 'sessions',
              label: 'Active Sessions',
              value: String(sessions.filter((s) => !s.revokedAt).length),
              statusText: `${sessions.length} total recorded`,
              tone: 'neutral',
              icon: <KeyRound size={18} aria-hidden="true" />,
            },
            {
              id: 'grants',
              label: 'Support Grants',
              value: String(grants.length),
              statusText: 'Ticket-bound consented access',
              tone: grants.length > 0 ? 'warning' : 'success',
              icon: <Users size={18} aria-hidden="true" />,
            },
            {
              id: 'audit',
              label: 'Audit Events',
              value: String(auditEvents.length),
              statusText: 'Append-only immutable log',
              tone: 'success',
              icon: <ShieldCheck size={18} aria-hidden="true" />,
            },
          ]}
        />

        {error ? (
          error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="ORGANIZATION_OWNER or SECURITY_ADMIN" />
          ) : (
            <ErrorRecoveryPanel message={error} onRetry={() => void loadAll()} />
          )
        ) : null}

        {hasToken && !hierarchy && !error ? <LoadingDashboardSkeleton /> : null}

        {tab === 'hierarchy' && hierarchy ? (
          <div style={{ display: 'grid', gap: 16 }}>
            <section className="cos-card" aria-label="Schools and Campuses">
              <PageHeader title="Schools & Campuses" subtitle="Scoped by PostgreSQL RLS" />
              <div style={{ display: 'grid', gap: 10 }}>
                {hierarchy.schools.map((sch) => (
                  <div key={sch.id} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--cos-line)' }}>
                    <strong>
                      {sch.code} · {sch.name}
                    </strong>{' '}
                    <StatusBadge label={sch.boardAffiliation} tone="neutral" />
                    <ul style={{ margin: '8px 0 0 18px' }}>
                      {hierarchy.campuses
                        .filter((c) => c.schoolId === sch.id)
                        .map((c) => (
                          <li key={c.id}>
                            {c.code} — {c.name}
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            <div className="cos-two-col">
              <form onSubmit={handleCreateSchool} className="cos-card" style={{ display: 'grid', gap: 10 }}>
                <h3 style={{ margin: 0 }}>Add School</h3>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span>School Code</span>
                  <input required value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} className="cos-input" />
                </label>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span>School Name</span>
                  <input required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} className="cos-input" />
                </label>
                <Button type="submit" variant="primary">Create School</Button>
              </form>

              <form onSubmit={handleCreateCampus} className="cos-card" style={{ display: 'grid', gap: 10 }}>
                <h3 style={{ margin: 0 }}>Add Campus</h3>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span>School</span>
                  <select value={campusSchoolId} onChange={(e) => setCampusSchoolId(e.target.value)} className="cos-input">
                    {hierarchy.schools.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </label>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span>Campus Code</span>
                  <input required value={campusCode} onChange={(e) => setCampusCode(e.target.value)} className="cos-input" />
                </label>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span>Campus Name</span>
                  <input required value={campusName} onChange={(e) => setCampusName(e.target.value)} className="cos-input" />
                </label>
                <Button type="submit" variant="primary">Create Campus</Button>
              </form>
            </div>
          </div>
        ) : null}

        {tab === 'mfa' ? (
          <div style={{ display: 'grid', gap: 16 }}>
            <section className="cos-card" aria-label="TOTP MFA setup">
              <PageHeader title="Multi-Factor Authentication (TOTP)" />
              {!mfaSecret ? (
                <Button variant="primary" onClick={handleSetupMfa}>
                  Enroll Authenticator App
                </Button>
              ) : (
                <form onSubmit={handleVerifyMfa} style={{ display: 'grid', gap: 10 }}>
                  <div>
                    <strong>Authenticator Secret:</strong> <code>{mfaSecret}</code>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--cos-muted)', wordBreak: 'break-all' }}>
                    {mfaOtpUri}
                  </div>
                  <label style={{ display: 'grid', gap: 4, maxWidth: 260 }}>
                    <span>Enter 6-digit verification code</span>
                    <input
                      required
                      pattern="\d{6}"
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      className="cos-input"
                    />
                  </label>
                  <Button type="submit" variant="primary">Verify & Activate MFA</Button>
                </form>
              )}
            </section>

            <section className="cos-card" aria-label="Active sessions">
              <PageHeader title="Sessions & Device Revocation" />
              <DataTable caption="User sessions" columns={sessionColumns} rows={sessions} />
            </section>
          </div>
        ) : null}

        {tab === 'support' ? (
          <section className="cos-card" aria-label="Consented support access grants">
            <PageHeader title="Consented Support Access Requests" subtitle="Ticket-bound, time-limited impersonation" />
            {grants.length === 0 ? (
              <EmptyState title="No active support access requests" description="Support impersonation is disabled unless you explicitly approve a ticket request." />
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {grants.map((g) => (
                  <div key={g.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 12, border: '1px solid var(--cos-line)', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <strong>Ticket {g.ticketId}</strong> · {g.reason} ({g.durationMinutes} min)
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <StatusBadge label={g.status} tone={g.status === 'approved' ? 'success' : g.status === 'revoked' ? 'danger' : 'warning'} />
                      {g.status === 'requested' ? (
                        <Button
                          variant="primary"
                          onClick={async () => {
                            await apiFetch(`/support-access/${g.id}/approve`, { method: 'POST' });
                            notify(`Approved support access for ${g.ticketId}`);
                            await loadAll();
                          }}
                        >
                          Approve
                        </Button>
                      ) : null}
                      {g.status === 'approved' ? (
                        <Button
                          variant="danger"
                          onClick={async () => {
                            await apiFetch(`/support-access/${g.id}/revoke`, { method: 'POST' });
                            notify(`Revoked support access for ${g.ticketId}`);
                            await loadAll();
                          }}
                        >
                          Revoke
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {tab === 'audit' ? (
          <section className="cos-card" aria-label="Immutable audit trail" style={{ display: 'grid', gap: 14 }}>
            <PageHeader title="Immutable Audit Events" subtitle="Protected by PostgreSQL append-only triggers" />
            <FilterBar
              searchValue={auditQuery}
              onSearchChange={setAuditQuery}
              searchPlaceholder="Filter audit trail by action, entity, or correlation ID..."
            />
            <DataTable
              caption="Tenant audit events"
              columns={auditColumns}
              rows={auditEvents.filter((evt) => {
                if (!auditQuery.trim()) return true;
                const q = auditQuery.trim().toLowerCase();
                return (
                  evt.action.toLowerCase().includes(q) ||
                  evt.entityType.toLowerCase().includes(q) ||
                  evt.correlationId.toLowerCase().includes(q)
                );
              })}
            />
          </section>
        ) : null}
      </AppShell>
      <ToastLiveRegion message={toast} />
    </>
  );
}
