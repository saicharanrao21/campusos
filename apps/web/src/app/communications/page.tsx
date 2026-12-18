'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BellRing, FileText, MessageSquare, ShieldAlert } from 'lucide-react';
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

interface CommOverview {
  schools: { id: string; code: string; name: string }[];
  campuses: { id: string; name: string }[];
  providers: { id: string; channel: string; providerKey: string; isHealthy: boolean; costPerUnitPaise: number }[];
  templates: { id: string; code: string; name: string; channel: string; dltTemplateId: string | null }[];
  policies: {
    id: string;
    quietStartHour: number;
    quietEndHour: number;
    dailyCapPerRecipient: number;
    fallbackToSms: boolean;
  }[];
  wallets: { id: string; balancePaise: number }[];
  messages: {
    id: string;
    channel: string;
    resolvedChannel: string;
    recipientContact: string;
    renderedBody: string;
    status: string;
    isEmergency: boolean;
    retryCount: number;
  }[];
  deliveryAttempts: { id: string; messageId: string; channel: string; status: string; isFallback: boolean }[];
}

export default function CommunicationsPage() {
  const [tab, setTab] = useState('templates');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<CommOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [recipientContact, setRecipientContact] = useState('+919848000100');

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
      const ov = await apiFetch<CommOverview>('/communication/overview');
      setData(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load communication hub');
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
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>Communication Hub, DLT &amp; Failover Delivery</h1>
        <EmptyState
          title="Sign in to access School Communications"
          description="Register TRAI DLT templates, enforce quiet hours and WhatsApp opt-ins, fund messaging credits, dispatch campaigns, and inspect idempotent SMS fallbacks."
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
  const walletPaise = data?.wallets[0]?.balancePaise ?? 0;
  const smsTpl = data?.templates.find((t) => t.channel === 'sms');

  return (
    <AppShell
      workspaceLabel="COMMUNICATION HUB · PHASE 10"
      contextBanner="TRAI DLT COMPLIANCE · QUIET HOURS & DND · IDEMPOTENT RETRY · SMS FALLBACK"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'Communication Hub' },
      ]}
      navItems={[
        { id: 'templates', label: 'Templates, Providers & Credits', icon: <FileText size={18} aria-hidden="true" /> },
        { id: 'dispatch', label: 'Dispatch & Campaigns', icon: <MessageSquare size={18} aria-hidden="true" /> },
        { id: 'policies', label: 'Quiet Hours & Opt-In', icon: <ShieldAlert size={18} aria-hidden="true" /> },
        { id: 'logs', label: 'Delivery Logs & Failover', icon: <BellRing size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="Communication Hub, DLT & Failover Delivery"
      headerSubtitle="Multichannel SMS DLT, WhatsApp, Email & Push routing with quiet-hour protection, usage metering, and automatic SMS failover"
    >
      <ToastLiveRegion message={toast} />
      {error && (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="COMMUNICATIONS_ADMIN or SCHOOL_ADMIN" />
          ) : (
            <ErrorRecoveryPanel
              title="Communication Action Notice"
              message={error}
              onRetry={() => void loadOverview()}
            />
          )}
        </div>
      )}

      {Boolean(getStoredTokens().accessToken) && !data && !error ? <LoadingDashboardSkeleton /> : null}

      <KpiStrip
        items={[
          { id: 'kpi-wallet', label: 'Messaging Credits', value: formatInrFromPaise(walletPaise), statusText: 'School usage ledger', tone: 'success', icon: <BellRing size={18} aria-hidden="true" /> },
          { id: 'kpi-tpl', label: 'Approved Templates', value: String(data?.templates.length ?? 0), statusText: 'DLT validated', tone: 'neutral', icon: <FileText size={18} aria-hidden="true" /> },
          { id: 'kpi-msgs', label: 'Messages Logged', value: String(data?.messages.length ?? 0), statusText: 'Idempotent key locked', tone: 'neutral', icon: <MessageSquare size={18} aria-hidden="true" /> },
          { id: 'kpi-att', label: 'Delivery Attempts', value: String(data?.deliveryAttempts.length ?? 0), statusText: `${data?.deliveryAttempts.filter((a) => a.isFallback).length ?? 0} SMS fallbacks`, tone: 'warning', icon: <ShieldAlert size={18} aria-hidden="true" /> },
        ]}
      />

      {tab === 'templates' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Providers, DLT Templates & Messaging Usage Credits" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!schoolId}
              onClick={() =>
                void runAction('Topped up Messaging Wallet (+₹50)', async () => {
                  await apiFetch('/communication/wallet/topup', {
                    method: 'POST',
                    body: JSON.stringify({ schoolId, amountPaise: 5000, description: 'Monthly messaging recharge' }),
                  });
                })
              }
            >
              Top Up Credits (+₹50)
            </Button>

            <Button
              variant="secondary"
              disabled={!schoolId}
              onClick={() =>
                void runAction('Registered DLT SMS Template', async () => {
                  await apiFetch('/communication/templates', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      code: `ATTEND_${Date.now().toString().slice(-4)}`,
                      name: 'Daily Attendance & Fee Reminder SMS',
                      channel: 'sms',
                      locale: 'en',
                      dltTemplateId: '1107169000088888',
                      bodyTemplate: 'Dear Parent, update for {{studentName}}: {{note}}',
                      variables: ['studentName', 'note'],
                    }),
                  });
                })
              }
            >
              Register DLT SMS Template
            </Button>

            <Button
              variant="secondary"
              disabled={!schoolId}
              onClick={() =>
                void runAction('Configured Unhealthy WhatsApp + Healthy SMS Failover', async () => {
                  await apiFetch('/communication/providers', {
                    method: 'PUT',
                    body: JSON.stringify({
                      schoolId,
                      channel: 'sms',
                      providerKey: 'msg91_sandbox',
                      dltEntityId: '110100001234',
                      senderHeader: 'CAMPOS',
                      isHealthy: true,
                      costPerUnitPaise: 25,
                    }),
                  });
                  await apiFetch('/communication/providers', {
                    method: 'PUT',
                    body: JSON.stringify({
                      schoolId,
                      channel: 'whatsapp',
                      providerKey: 'gupshup_sandbox',
                      isHealthy: false,
                      costPerUnitPaise: 30,
                    }),
                  });
                })
              }
            >
              Simulate WhatsApp Outage + SMS Provider
            </Button>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {data?.templates.map((t) => (
              <div key={t.id} className="cos-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{t.code}</strong> ({t.channel}) · {t.name}
                  <div style={{ color: 'var(--cos-muted)', fontSize: 13 }}>
                    DLT ID: {t.dltTemplateId ?? 'N/A'}
                  </div>
                </div>
                <StatusBadge label="Approved" tone="success" />
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'dispatch' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Dispatch High-Impact & Emergency Notifications" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 20 }}>
            <label className="cos-field">
              <span>Recipient Phone / Email</span>
              <input value={recipientContact} onChange={(e) => setRecipientContact(e.target.value)} />
            </label>

            <Button
              variant="primary"
              disabled={!schoolId || !campusId || !smsTpl}
              onClick={() =>
                void runAction('Dispatched Daytime SMS (Idempotent Key)', async () => {
                  await apiFetch('/communication/dispatch', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      idempotencyKey: `ui-day-${Date.now()}`,
                      templateId: smsTpl!.id,
                      channel: 'sms',
                      recipientContact,
                      variables: { studentName: 'Ananya', note: 'Fee receipt issued' },
                      isEmergency: false,
                      simulatedHourIst: 11,
                    }),
                  });
                })
              }
            >
              Send Daytime DLT SMS
            </Button>

            <Button
              variant="secondary"
              disabled={!schoolId || !campusId}
              onClick={() =>
                void runAction('WhatsApp Outage -> Auto SMS Fallback Executed', async () => {
                  await apiFetch('/communication/preferences', {
                    method: 'PUT',
                    body: JSON.stringify({
                      schoolId,
                      recipientContact,
                      smsOptIn: true,
                      whatsappOptIn: true,
                      quietHoursDnd: true,
                    }),
                  });
                  await apiFetch('/communication/dispatch', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      idempotencyKey: `ui-wa-fb-${Date.now()}`,
                      channel: 'whatsapp',
                      recipientContact,
                      bodyOverride: 'Urgent PTM reminder with automatic SMS failover check',
                      simulatedHourIst: 12,
                    }),
                  });
                })
              }
            >
              Send WhatsApp (Triggers SMS Failover)
            </Button>

            <Button
              variant="secondary"
              disabled={!schoolId || !campusId || !smsTpl}
              onClick={() =>
                void runAction('Queued Quiet-Hours Deferred Notice (22:00 IST)', async () => {
                  await apiFetch('/communication/dispatch', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      idempotencyKey: `ui-quiet-${Date.now()}`,
                      templateId: smsTpl!.id,
                      channel: 'sms',
                      recipientContact,
                      variables: { studentName: 'Ananya', note: 'Sports uniform circular' },
                      isEmergency: false,
                      simulatedHourIst: 22,
                    }),
                  });
                })
              }
            >
              Send Non-Urgent at 22:00 IST (Defers)
            </Button>
          </div>
        </section>
      )}

      {tab === 'policies' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Campus Quiet Hours, Daily Caps & Failover Rules" />
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <Button
              variant="primary"
              disabled={!schoolId || !campusId}
              onClick={() =>
                void runAction('Saved Quiet Hours Policy (21:00-07:00 IST + SMS Failover)', async () => {
                  await apiFetch('/communication/policies', {
                    method: 'PUT',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      quietStartHour: 21,
                      quietEndHour: 7,
                      dailyCapPerRecipient: 10,
                      allowEmergencyBypass: true,
                      fallbackToSms: true,
                    }),
                  });
                })
              }
            >
              Save Quiet Hours (21:00–07:00 IST)
            </Button>
          </div>
          {data?.policies.map((p) => (
            <div key={p.id} className="cos-card" style={{ padding: 14 }}>
              Quiet Window: <strong>{p.quietStartHour}:00 – {p.quietEndHour}:00 IST</strong> · Daily Cap: {p.dailyCapPerRecipient} · Fallback to SMS: {String(p.fallbackToSms)}
            </div>
          ))}
        </section>
      )}

      {tab === 'logs' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Message Outbox, Delivery Attempts & Failover Trace" />
          <div style={{ display: 'grid', gap: 10 }}>
            {data?.messages.map((m) => (
              <div key={m.id} className="cos-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{m.channel.toUpperCase()} -&gt; {m.resolvedChannel.toUpperCase()}</strong> · {m.recipientContact}
                  <div style={{ color: 'var(--cos-muted)', fontSize: 13 }}>{m.renderedBody}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <StatusBadge
                    label={m.status}
                    tone={m.status === 'dispatched' || m.status === 'delivered' ? 'success' : m.status === 'deferred_quiet_hours' ? 'warning' : 'neutral'}
                  />
                  {m.status === 'deferred_quiet_hours' && (
                    <Button
                      variant="secondary"
                      onClick={() =>
                        void runAction('Released Quiet-Hours Message in Daytime Window', async () => {
                          await apiFetch(`/communication/messages/${m.id}/retry?simulatedHourIst=10`, {
                            method: 'POST',
                          });
                        })
                      }
                    >
                      Release Daytime
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </AppShell>
  );
}
