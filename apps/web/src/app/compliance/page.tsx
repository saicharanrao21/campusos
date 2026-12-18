'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { DatabaseBackup, KeyRound, Lock, ShieldAlert } from 'lucide-react';
import {
  AppShell,
  Button,
  EmptyState,
  ErrorRecoveryPanel,
  KpiStrip,
  LoadingDashboardSkeleton,
  PermissionDeniedPanel,
  StatusBadge,
  ToastLiveRegion,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface ComplianceOverview {
  schools: { id: string; code: string; name: string }[];
  students: { id: string; admissionNumber: string; firstName: string; lastName: string; status: string }[];
  retentionPolicies: { id: string; category: string; retentionDays: number; autoAnonymize: boolean }[];
  legalHolds: { id: string; targetType: string; targetId: string; caseReference: string; status: string }[];
  erasureJobs: { id: string; studentId: string; status: string; certificateHash: string | null }[];
  kmsKeyRotations: { id: string; keyAlias: string; fromVersion: number; toVersion: number; reencryptedRecordCount: number }[];
  backupRestoreDrills: {
    id: string;
    mode: string;
    dumpBytes: number;
    tableCount: number;
    rtoMs: number;
    checksumSha256: string;
    status: string;
  }[];
}

export default function CompliancePage() {
  const [tab, setTab] = useState('privacy');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<ComplianceOverview | null>(null);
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
      const ov = await apiFetch<ComplianceOverview>('/compliance/overview');
      setData(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load compliance console');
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
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>Hardening, DPDP Erasure, KMS Rotation &amp; DR Drills</h1>
        <EmptyState
          title="Sign in to access Security Hardening & DR Console"
          description="Configure retention policies, place/release legal holds, run cryptographic DPDP erasure checks, rotate KMS wrapping keys, and run timed PostgreSQL backup/restore verification drills."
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
  const activeHold = data?.legalHolds.find((h) => h.status === 'active');

  return (
    <AppShell
      workspaceLabel="HARDENING & DR · PHASE 18"
      contextBanner="DPDP LEGAL-HOLD ERASURE GUARD · KMS KEY ROTATION · TIMED PG_DUMP/RESTORE CHECKSUM DRILL"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'Hardening & DR' },
      ]}
      navItems={[
        { id: 'privacy', label: 'Retention & Legal Holds', icon: <Lock size={18} aria-hidden="true" /> },
        { id: 'kms', label: 'KMS Key Rotation', icon: <KeyRound size={18} aria-hidden="true" /> },
        { id: 'dr', label: 'Backup & DR Drills', icon: <DatabaseBackup size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="Security Hardening, DPDP Lifecycle, KMS & Disaster Recovery"
      headerSubtitle="Manage retention policies, legal-hold erasure protections, KMS envelope rotation, and live PostgreSQL backup/restore checksum drills."
      headerActions={
        <Button variant="secondary" onClick={() => void loadOverview()}>
          Refresh Status
        </Button>
      }
    >
      {error ? (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="DPO, SECURITY_ADMIN, or ORGANIZATION_OWNER" />
          ) : (
            <ErrorRecoveryPanel title="Compliance & Guardrail Alert" message={error} onRetry={() => void loadOverview()} />
          )}
        </div>
      ) : null}

      {!data && !error ? <LoadingDashboardSkeleton /> : null}

      {data ? (
        <div style={{ marginBottom: 20 }}>
          <KpiStrip
            items={[
              {
                id: 'kpi-ret',
                label: 'Retention Policies',
                value: String(data.retentionPolicies.length),
                statusText: 'Configured',
                tone: 'success',
                icon: <Lock size={18} aria-hidden="true" />,
              },
              {
                id: 'kpi-hold',
                label: 'Active Legal Holds',
                value: String(data.legalHolds.filter((h) => h.status === 'active').length),
                statusText: 'Blocks erasure 409',
                tone: activeHold ? 'warning' : 'success',
                icon: <ShieldAlert size={18} aria-hidden="true" />,
              },
              {
                id: 'kpi-kms',
                label: 'KMS Key Rotations',
                value: String(data.kmsKeyRotations.length),
                statusText: data.kmsKeyRotations[0] ? `v${data.kmsKeyRotations[0].toVersion}` : 'v1 active',
                tone: 'success',
                icon: <KeyRound size={18} aria-hidden="true" />,
              },
              {
                id: 'kpi-dr',
                label: 'DR Restore Drills',
                value: String(data.backupRestoreDrills.length),
                statusText: data.backupRestoreDrills[0] ? `RTO ${data.backupRestoreDrills[0].rtoMs}ms` : 'Ready',
                tone: data.backupRestoreDrills.length > 0 ? 'success' : 'neutral',
                icon: <DatabaseBackup size={18} aria-hidden="true" />,
              },
            ]}
          />
        </div>
      ) : null}

      {tab === 'privacy' && data ? (
        <div style={{ display: 'grid', gap: 18 }}>
          <section className="cos-card" style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Data Retention &amp; Legal Holds</h2>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Button
                  variant="secondary"
                  disabled={!schoolId}
                  onClick={() =>
                    void runAction('Retention policy saved (2555 days)', async () => {
                      await apiFetch('/compliance/retention-policies', {
                        method: 'PUT',
                        body: JSON.stringify({
                          schoolId,
                          category: 'student_profile',
                          retentionDays: 2555,
                          autoAnonymize: true,
                        }),
                      });
                    })
                  }
                >
                  Save Retention Policy
                </Button>
                <Button
                  variant="primary"
                  disabled={!schoolId}
                  onClick={() =>
                    void runAction('Placed school legal hold', async () => {
                      await apiFetch('/compliance/legal-holds', {
                        method: 'POST',
                        body: JSON.stringify({
                          schoolId,
                          targetType: 'school',
                          targetId: schoolId,
                          reason: 'Statutory audit compliance freeze',
                          caseReference: `LH-${Date.now().toString().slice(-4)}`,
                        }),
                      });
                    })
                  }
                >
                  Place Legal Hold
                </Button>
                {activeHold ? (
                  <Button
                    variant="danger"
                    onClick={() =>
                      void runAction('Released active legal hold', async () => {
                        await apiFetch(`/compliance/legal-holds/${activeHold.id}/release`, {
                          method: 'POST',
                          body: '{}',
                        });
                      })
                    }
                  >
                    Release Legal Hold
                  </Button>
                ) : null}
              </div>
            </div>
            {data.retentionPolicies.map((rp) => (
              <div
                key={rp.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'var(--cos-bg-soft)',
                }}
              >
                <strong>{rp.category}</strong>
                <StatusBadge label={`${rp.retentionDays} days · Auto: ${rp.autoAnonymize}`} tone="success" />
              </div>
            ))}
            {data.legalHolds.map((lh) => (
              <div
                key={lh.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'var(--cos-bg-soft)',
                }}
              >
                <span>
                  <ShieldAlert size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} aria-hidden="true" />
                  <strong>{lh.caseReference}</strong> ({lh.targetType})
                </span>
                <StatusBadge label={lh.status} tone={lh.status === 'active' ? 'warning' : 'success'} />
              </div>
            ))}
          </section>
        </div>
      ) : null}

      {tab === 'kms' && data ? (
        <section className="cos-card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>KMS Key Rotation &amp; Re-encryption</h2>
            <Button
              variant="primary"
              disabled={!schoolId}
              onClick={() =>
                void runAction('KMS wrapping key rotated and verified', async () => {
                  await apiFetch('/compliance/kms/rotate', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      keyAlias: `kms://ap-south-1/campusos/${schoolId}`,
                      reason: 'Scheduled cryptographic key rotation',
                    }),
                  });
                })
              }
            >
              Rotate KMS Key
            </Button>
          </div>
          {data.kmsKeyRotations.map((rot) => (
            <div
              key={rot.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--cos-bg-soft)',
              }}
            >
              <span>
                <strong>{rot.keyAlias}</strong> · v{rot.fromVersion} → v{rot.toVersion}
              </span>
              <StatusBadge label={`${rot.reencryptedRecordCount} records re-encrypted`} tone="success" />
            </div>
          ))}
        </section>
      ) : null}

      {tab === 'dr' && data ? (
        <section className="cos-card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>PostgreSQL Backup &amp; Isolated Restore Verification Drills</h2>
            <Button
              variant="primary"
              onClick={() =>
                void runAction('Timed pg_dump + isolated restore DR drill passed', async () => {
                  await apiFetch('/compliance/dr-drills', {
                    method: 'POST',
                    body: JSON.stringify({
                      mode: 'pg_dump_isolated_restore',
                      notes: 'Web console triggered live PostgreSQL restore drill',
                    }),
                  });
                })
              }
            >
              Run Timed DR Drill
            </Button>
          </div>
          {data.backupRestoreDrills.map((dr) => (
            <div
              key={dr.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--cos-bg-soft)',
              }}
            >
              <div>
                <strong>{dr.mode}</strong> · {dr.tableCount} tables · {Math.round(dr.dumpBytes / 1024)} KB · RTO{' '}
                {dr.rtoMs}ms
              </div>
              <StatusBadge label={`${dr.status} · ${dr.checksumSha256.slice(0, 12)}`} tone="success" />
            </div>
          ))}
        </section>
      ) : null}

      <ToastLiveRegion message={toast} />
    </AppShell>
  );
}
