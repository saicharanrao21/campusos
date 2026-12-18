'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Cpu, FileSpreadsheet, KeyRound, Webhook } from 'lucide-react';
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

interface IntegrationsOverview {
  schools: { id: string; code: string; name: string }[];
  campuses: { id: string; name: string }[];
  credentialRefs: { id: string; providerCategory: string; providerKey: string; kmsRef: string }[];
  apiClients: { id: string; name: string; keyPrefix: string; isActive: boolean }[];
  webhookEndpoints: { id: string; url: string; events: string[] }[];
  webhookDeliveries: { id: string; eventType: string; status: string; attemptCount: number }[];
  biometricDevices: { id: string; deviceCode: string; vendorModel: string; maxClockDriftSeconds: number }[];
  biometricPunches: { id: string; clientOperationId: string; status: string; driftSeconds: number }[];
  integrationJobs: { id: string; jobType: string; status: string; checksumSha256: string }[];
}

export default function IntegrationsPage() {
  const [tab, setTab] = useState('biometrics');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<IntegrationsOverview | null>(null);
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
      const ov = await apiFetch<IntegrationsOverview>('/integrations/overview');
      setData(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load integrations');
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
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>Integrations Hub, Biometric Edge &amp; Regulatory Exports</h1>
        <EmptyState
          title="Sign in to access Integrations & Edge Agent"
          description="Pair ZKTeco/eSSL biometric devices, manage KMS credential refs, outbound webhooks with DLQ replay, TallyPrime ledger mappings, and UDISE+/CBSE census exports."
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
  const firstEndpoint = data?.webhookEndpoints[0];

  return (
    <AppShell
      workspaceLabel="INTEGRATIONS & EDGE · PHASE 16"
      contextBanner="KMS SECRET REFS · CLOCK-DRIFT BIOMETRIC DEDUPE · SIGNED WEBHOOK DLQ · UDISE+ XML"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'Integrations & Edge' },
      ]}
      navItems={[
        { id: 'biometrics', label: 'Biometric Edge', icon: <Cpu size={18} aria-hidden="true" /> },
        { id: 'webhooks', label: 'API Keys & Webhooks', icon: <Webhook size={18} aria-hidden="true" /> },
        { id: 'kms', label: 'KMS Credential Refs', icon: <KeyRound size={18} aria-hidden="true" /> },
        { id: 'regulatory', label: 'Tally & UDISE+ Export', icon: <FileSpreadsheet size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="Integrations Hub, Edge Agent & Regulatory Exports"
      headerSubtitle="KMS-referenced adapters, signed outbound webhooks with DLQ replay, ZKTeco/eSSL clock-drift edge ingestion, TallyPrime sync, and UDISE+/CBSE exports"
    >
      <ToastLiveRegion message={toast} />
      {error && (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="ORGANIZATION_OWNER or IT_INTEGRATIONS_ADMIN" />
          ) : (
            <ErrorRecoveryPanel title="Integrations Guard" message={error} onRetry={() => void loadOverview()} />
          )}
        </div>
      )}

      {Boolean(getStoredTokens().accessToken) && !data && !error ? <LoadingDashboardSkeleton /> : null}

      <KpiStrip
        items={[
          { id: 'kpi-dev', label: 'Biometric Devices', value: String(data?.biometricDevices.length ?? 0), statusText: `${data?.biometricPunches.length ?? 0} punches logged`, tone: 'neutral', icon: <Cpu size={18} aria-hidden="true" /> },
          { id: 'kpi-wh', label: 'Webhook Endpoints', value: String(data?.webhookEndpoints.length ?? 0), statusText: `${data?.webhookDeliveries.length ?? 0} deliveries`, tone: 'success', icon: <Webhook size={18} aria-hidden="true" /> },
          { id: 'kpi-kms', label: 'KMS Refs', value: String(data?.credentialRefs.length ?? 0), statusText: `${data?.apiClients.length ?? 0} API clients`, tone: 'neutral', icon: <KeyRound size={18} aria-hidden="true" /> },
          { id: 'kpi-job', label: 'Bridge / Export Jobs', value: String(data?.integrationJobs.length ?? 0), statusText: 'SHA-256 verified', tone: 'success', icon: <FileSpreadsheet size={18} aria-hidden="true" /> },
        ]}
      />

      {tab === 'biometrics' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Biometric Edge Devices & Clock-Drift Guard (.NET 10 Protocol)" />
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <Button
              variant="primary"
              disabled={!schoolId || !campusId}
              onClick={() =>
                void runAction('Paired ZKTeco Biometric Edge Terminal', async () => {
                  await apiFetch('/integrations/biometric/devices', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      deviceCode: `ZKT-${Date.now().toString().slice(-4)}`,
                      vendorModel: 'zkteco',
                      maxClockDriftSeconds: 120,
                    }),
                  });
                })
              }
            >
              Pair ZKTeco Edge Device
            </Button>
          </div>
          {data?.biometricDevices.map((d) => (
            <div key={d.id} className="cos-card" style={{ padding: 14, marginBottom: 8 }}>
              <strong>{d.deviceCode}</strong> ({d.vendorModel.toUpperCase()}) · Max drift {d.maxClockDriftSeconds}s
            </div>
          ))}
        </section>
      )}

      {tab === 'webhooks' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Scoped API Clients, Signed Outbound Webhooks & DLQ" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            <Button
              variant="primary"
              disabled={!schoolId}
              onClick={() =>
                void runAction('Generated Scoped API Client', async () => {
                  await apiFetch('/integrations/api-clients', {
                    method: 'POST',
                    body: JSON.stringify({ schoolId, name: 'External Payroll BI', scopes: ['hr:self:read'] }),
                  });
                })
              }
            >
              Create API Client
            </Button>

            <Button
              variant="secondary"
              disabled={!schoolId}
              onClick={() =>
                void runAction('Registered Signed Webhook Endpoint', async () => {
                  await apiFetch('/integrations/webhooks', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      url: 'https://hooks.school.test/campusos',
                      events: ['finance.payment.captured.v1'],
                    }),
                  });
                })
              }
            >
              Register Webhook Endpoint
            </Button>

            <Button
              variant="secondary"
              disabled={!firstEndpoint}
              onClick={() =>
                void runAction('Sent Signed Test Webhook Delivery', async () => {
                  await apiFetch(`/integrations/webhooks/${firstEndpoint!.id}/test-dispatch`, {
                    method: 'POST',
                    body: JSON.stringify({ simulateDown: false }),
                  });
                })
              }
            >
              Dispatch Test Webhook
            </Button>
          </div>
          {data?.webhookDeliveries.map((del) => (
            <div key={del.id} className="cos-card" style={{ padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
              <span><strong>{del.eventType}</strong> (Attempt {del.attemptCount})</span>
              <StatusBadge label={del.status} tone={del.status === 'delivered' ? 'success' : 'danger'} />
            </div>
          ))}
        </section>
      )}

      {tab === 'kms' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Zero-Plaintext KMS Credential References" />
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <Button
              variant="primary"
              disabled={!schoolId}
              onClick={() =>
                void runAction('Registered KMS Credential Reference', async () => {
                  await apiFetch('/integrations/credential-refs', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      providerCategory: 'payments',
                      providerKey: 'razorpay',
                      kmsRef: `kms://ap-south-1/campusos/${schoolId}/razorpay`,
                    }),
                  });
                })
              }
            >
              Register KMS Reference
            </Button>
          </div>
          {data?.credentialRefs.map((c) => (
            <div key={c.id} className="cos-card" style={{ padding: 14, marginBottom: 8 }}>
              <strong>{c.providerCategory} / {c.providerKey}</strong> · <code>{c.kmsRef}</code>
            </div>
          ))}
        </section>
      )}

      {tab === 'regulatory' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="TallyPrime Bridge & Regulatory UDISE+ / CBSE Exports" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            <Button
              variant="primary"
              disabled={!schoolId}
              onClick={() =>
                void runAction('Executed TallyPrime Bridge Voucher Sync', async () => {
                  await apiFetch('/integrations/tally/bridge-sync', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      companyName: 'School Trust Ledger FY26',
                      ledgerMappings: { '1100': 'Fee Receivable A/c' },
                    }),
                  });
                })
              }
            >
              Sync TallyPrime Bridge
            </Button>

            <Button
              variant="secondary"
              disabled={!schoolId}
              onClick={() =>
                void runAction('Generated UDISE+ Regulatory XML Export', async () => {
                  await apiFetch('/integrations/regulatory/export', {
                    method: 'POST',
                    body: JSON.stringify({ schoolId, framework: 'udise_plus', academicYearLabel: '2026-27' }),
                  });
                })
              }
            >
              Export UDISE+ XML
            </Button>
          </div>
          {data?.integrationJobs.map((j) => (
            <div key={j.id} className="cos-card" style={{ padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
              <span><strong>{j.jobType}</strong> · SHA-256: <code>{j.checksumSha256.slice(0, 12)}...</code></span>
              <StatusBadge label={j.status} tone="success" />
            </div>
          ))}
        </section>
      )}
    </AppShell>
  );
}
