'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PageHeader, StatusBadge } from '@campusos/ui';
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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<StatusPayload>('/status', { token: null })
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Status unavailable'));
  }, []);

  return (
    <main style={{ maxWidth: 880, margin: '0 auto', padding: '40px 20px', display: 'grid', gap: 18 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: '0 0 6px' }}>CampusOS Service Status</h1>
          <p style={{ margin: 0, color: 'var(--cos-muted)' }}>Live platform availability and incident log.</p>
        </div>
        <Link href="/" className="cos-btn cos-btn-secondary">Back to Hub</Link>
      </header>

      <section className="cos-card" aria-label="Overall health">
        <PageHeader title="Current Platform State" />
        {error ? (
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
        {!data || data.incidents.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--cos-muted)' }}>No reported incidents.</p>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {data.incidents.map((inc) => (
              <article key={inc.id} style={{ paddingBottom: 10, borderBottom: '1px solid var(--cos-line)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{inc.title}</strong>
                  <StatusBadge label={inc.status} tone={inc.status === 'resolved' ? 'success' : 'warning'} />
                </div>
                <p style={{ margin: '6px 0 0', color: 'var(--cos-muted)' }}>{inc.summary}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
