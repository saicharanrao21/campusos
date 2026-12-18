'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { HeroBanner, PageHeader, Skeleton, StatusBadge } from '@campusos/ui';
import { apiFetch } from '../../lib/api-client';

interface StatusPayload {
  overall: string;
  incidents: {
    id: string;
    title: string;
    severity: string;
    status: string;
    summary: string;
    startedAt: string;
  }[];
}

export default function PublicStatusPage() {
  const [data, setData] = useState<StatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<StatusPayload>('/status', { token: null })
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Status unavailable'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--cos-canvas)' }}>
      <header style={{ background: 'var(--cos-brand-950)', color: '#ffffff', borderBottom: '1px solid #1d2e53' }}>
        <div style={{ maxWidth: 960, margin: '0 auto', padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link href="/" style={{ color: '#ffffff', fontWeight: 800, fontSize: 18, textDecoration: 'none' }}>
            CampusOS Status
          </Link>
          <Link href="/" className="cos-btn cos-btn-secondary">Back to Hub</Link>
        </div>
      </header>

      <main style={{ maxWidth: 960, margin: '0 auto', padding: '28px 20px', display: 'grid', gap: 18 }}>
        <HeroBanner
          greeting="CampusOS Service Status"
          subtitle="Live platform availability and verified operational incident timeline."
          rightTitle="Telemetry"
          rightValue={data?.overall === 'operational' ? 'Operational' : data?.overall ?? 'Checking...'}
        />

        <section className="cos-card" aria-label="Overall health">
          <h1 style={{ fontSize: 22, margin: '0 0 10px' }}>Current Platform State</h1>
          {loading ? (
            <Skeleton height={32} width={220} />
          ) : error ? (
            <StatusBadge label="API offline in static preview" tone="warning" />
          ) : (
            <StatusBadge
              label={data?.overall === 'operational' ? 'All Systems Operational' : data?.overall ?? 'Checking...'}
              tone={data?.overall === 'operational' ? 'success' : 'warning'}
            />
          )}
        </section>

        <section className="cos-card" aria-label="Recent incidents">
          <PageHeader title="Recent Incidents" />
          {loading ? (
            <Skeleton height={72} />
          ) : !data || data.incidents.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--cos-text-secondary)' }}>No reported incidents.</p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {data.incidents.map((inc) => (
                <article key={inc.id} style={{ paddingBottom: 10, borderBottom: '1px solid var(--cos-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>{inc.title}</strong>
                    <StatusBadge label={inc.status} tone={inc.status === 'resolved' ? 'success' : 'warning'} />
                  </div>
                  <p style={{ margin: '6px 0 0', color: 'var(--cos-text-secondary)' }}>{inc.summary}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
