import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  WifiOff,
  XCircle,
} from 'lucide-react';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral';

export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: BadgeTone;
}) {
  const styles: Record<BadgeTone, { bg: string; fg: string; icon: React.ReactNode }> = {
    success: {
      bg: 'var(--cos-green-tint)',
      fg: 'var(--cos-green-dark)',
      icon: <CheckCircle2 size={14} aria-hidden="true" />,
    },
    warning: {
      bg: 'var(--cos-gold-bg)',
      fg: 'var(--cos-gold-text)',
      icon: <Clock size={14} aria-hidden="true" />,
    },
    danger: {
      bg: 'var(--cos-red-bg)',
      fg: 'var(--cos-red)',
      icon: <XCircle size={14} aria-hidden="true" />,
    },
    neutral: {
      bg: '#eef2f1',
      fg: 'var(--cos-ink)',
      icon: <ShieldAlert size={14} aria-hidden="true" />,
    },
  };

  const s = styles[tone];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        borderRadius: 999,
        padding: '4px 10px',
        fontSize: 13,
        fontWeight: 600,
        background: s.bg,
        color: s.fg,
        whiteSpace: 'nowrap',
      }}
    >
      {s.icon}
      <span>{label}</span>
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        flexWrap: 'wrap',
        marginBottom: 16,
      }}
    >
      <div>
        <h2 style={{ margin: 0, fontSize: 20 }}>{title}</h2>
        {subtitle ? <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--cos-muted)' }}>{subtitle}</p> : null}
      </div>
      {actions ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</div> : null}
    </div>
  );
}

export interface KpiItem {
  id: string;
  label: string;
  value: string;
  statusText: string;
  tone?: BadgeTone;
}

export function KpiStrip({ items }: { items: readonly KpiItem[] }) {
  return (
    <section aria-label="Key metrics" className="cos-kpi-grid">
      {items.map((item) => (
        <article key={item.id} className="cos-card">
          <div style={{ fontSize: 14, color: 'var(--cos-muted)', fontWeight: 500 }}>{item.label}</div>
          <div style={{ fontSize: 28, fontWeight: 800, margin: '6px 0 10px', fontVariantNumeric: 'tabular-nums' }}>
            {item.value}
          </div>
          <StatusBadge label={item.statusText} tone={item.tone ?? 'success'} />
        </article>
      ))}
    </section>
  );
}

export interface FilterChip {
  id: string;
  label: string;
  active: boolean;
}

export function FilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Filter records...',
  chips,
  onToggleChip,
}: {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  chips?: readonly FilterChip[];
  onToggleChip?: (id: string) => void;
}) {
  return (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
      <div style={{ flex: '1 1 240px', maxWidth: 360 }}>
        <input
          type="search"
          aria-label={searchPlaceholder}
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          className="cos-input"
        />
      </div>
      {chips?.map((chip) => (
        <button
          key={chip.id}
          type="button"
          onClick={() => onToggleChip?.(chip.id)}
          aria-pressed={chip.active}
          className={`cos-btn ${chip.active ? 'cos-btn-primary' : 'cos-btn-secondary'}`}
          style={{ minHeight: 48 }}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}

export interface DataColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T extends { id: string }>({
  caption,
  columns,
  rows,
  selectedIds,
  onToggleSelect,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try clearing active filters or add a new item.',
  emptyAction,
}: {
  caption: string;
  columns: readonly DataColumn<T>[];
  rows: readonly T[];
  selectedIds?: ReadonlySet<string>;
  onToggleSelect?: (id: string) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
}) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <caption className="sr-only" style={{ position: 'absolute', left: -9999 }}>
          {caption}
        </caption>
        <thead>
          <tr>
            {onToggleSelect ? <th style={{ width: 48, textAlign: 'left', padding: '12px 8px' }}>Select</th> : null}
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                style={{
                  textAlign: 'left',
                  padding: '12px 10px',
                  borderBottom: '2px solid var(--cos-line)',
                  fontSize: 13,
                  color: 'var(--cos-muted)',
                  fontWeight: 700,
                }}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} style={{ borderBottom: '1px solid var(--cos-line)' }}>
              {onToggleSelect ? (
                <td style={{ padding: '12px 8px' }}>
                  <input
                    type="checkbox"
                    aria-label={`Select row ${row.id}`}
                    checked={selectedIds?.has(row.id) ?? false}
                    onChange={() => onToggleSelect(row.id)}
                    style={{ width: 22, height: 22, cursor: 'pointer' }}
                  />
                </td>
              ) : null}
              {columns.map((col) => (
                <td key={col.key} style={{ padding: '12px 10px', verticalAlign: 'middle' }}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BulkActionBar({
  selectedCount,
  onClear,
  actions,
}: {
  selectedCount: number;
  onClear: () => void;
  actions: React.ReactNode;
}) {
  if (selectedCount <= 0) return null;
  return (
    <div
      role="region"
      aria-label="Bulk selection actions"
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        padding: '12px 16px',
        marginBottom: 12,
        borderRadius: 14,
        background: 'var(--cos-ink)',
        color: '#ffffff',
        flexWrap: 'wrap',
      }}
    >
      <strong>{selectedCount} selected</strong>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {actions}
        <button type="button" onClick={onClear} className="cos-btn cos-btn-secondary">
          Clear selection
        </button>
      </div>
    </div>
  );
}

export interface TimelineEntry {
  id: string;
  timestamp: string;
  title: string;
  detail: string;
  tone?: BadgeTone;
}

export function Timeline({ entries }: { entries: readonly TimelineEntry[] }) {
  return (
    <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 12 }}>
      {entries.map((entry) => (
        <li
          key={entry.id}
          style={{
            borderLeft: '3px solid var(--cos-green)',
            paddingLeft: 14,
            display: 'grid',
            gap: 4,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <strong>{entry.title}</strong>
            <span style={{ fontSize: 12, color: 'var(--cos-muted)' }}>{entry.timestamp}</span>
          </div>
          <div style={{ fontSize: 14, color: 'var(--cos-muted)' }}>{entry.detail}</div>
        </li>
      ))}
    </ol>
  );
}

export type SyncState = 'queued' | 'syncing' | 'synced' | 'conflict';

export function OfflineSyncIndicator({
  state,
  queuedCount = 0,
  onRetry,
}: {
  state: SyncState;
  queuedCount?: number;
  onRetry?: () => void;
}) {
  const map: Record<SyncState, { label: string; tone: BadgeTone; icon: React.ReactNode }> = {
    queued: {
      label: `Queued offline (${queuedCount})`,
      tone: 'warning',
      icon: <WifiOff size={15} aria-hidden="true" />,
    },
    syncing: {
      label: `Syncing (${queuedCount} pending)`,
      tone: 'neutral',
      icon: <RefreshCw size={15} aria-hidden="true" />,
    },
    synced: {
      label: 'Synced with server',
      tone: 'success',
      icon: <CheckCircle2 size={15} aria-hidden="true" />,
    },
    conflict: {
      label: `Conflict needs review (${queuedCount})`,
      tone: 'danger',
      icon: <AlertTriangle size={15} aria-hidden="true" />,
    },
  };
  const cfg = map[state];
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }} aria-live="polite">
      <StatusBadge label={`${cfg.label}`} tone={cfg.tone} />
      {onRetry && (state === 'queued' || state === 'conflict') ? (
        <button type="button" onClick={onRetry} className="cos-btn cos-btn-secondary">
          Retry sync
        </button>
      ) : null}
    </div>
  );
}

export function Skeleton({ height = 24, width = '100%' }: { height?: number; width?: string | number }) {
  return (
    <div
      aria-hidden="true"
      style={{
        height,
        width,
        borderRadius: 10,
        background: '#e5ece9',
      }}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      style={{
        textAlign: 'center',
        padding: '32px 20px',
        border: '1px dashed var(--cos-line)',
        borderRadius: 16,
        background: 'var(--cos-chalk)',
      }}
    >
      <h3 style={{ margin: '0 0 6px', fontSize: 18 }}>{title}</h3>
      <p style={{ margin: '0 0 16px', color: 'var(--cos-muted)' }}>{description}</p>
      {action}
    </div>
  );
}

export function ErrorRecoveryPanel({
  title = 'Something went wrong',
  message,
  correlationId,
  onRetry,
}: {
  title?: string;
  message: string;
  correlationId?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      style={{
        padding: 18,
        borderRadius: 16,
        border: '1px solid #f0b5b0',
        background: 'var(--cos-red-bg)',
        color: 'var(--cos-ink)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, color: 'var(--cos-red)' }}>
        <AlertTriangle size={20} aria-hidden="true" />
        <span>{title}</span>
      </div>
      <p style={{ margin: '8px 0' }}>{message}</p>
      {correlationId ? (
        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--cos-muted)' }}>
          Reference ID: <code>{correlationId}</code>
        </p>
      ) : null}
      {onRetry ? (
        <button type="button" onClick={onRetry} className="cos-btn cos-btn-danger">
          Retry request
        </button>
      ) : null}
    </div>
  );
}

export interface ChartDatum {
  label: string;
  value: number;
  formattedValue: string;
}

export function ChartWithTable({
  title,
  data,
}: {
  title: string;
  data: readonly ChartDatum[];
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="cos-card">
      <h3 style={{ margin: '0 0 14px', fontSize: 18 }}>{title}</h3>
      <div style={{ display: 'grid', gap: 10 }} aria-hidden="true">
        {data.map((d) => (
          <div key={d.label} style={{ display: 'grid', gridTemplateColumns: '140px 1fr 72px', gap: 10, alignItems: 'center' }}>
            <span style={{ fontSize: 14 }}>{d.label}</span>
            <div style={{ background: '#e7efec', borderRadius: 999, height: 12, overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.round((d.value / max) * 100)}%`,
                  height: '100%',
                  background: 'var(--cos-green)',
                  borderRadius: 999,
                }}
              />
            </div>
            <strong style={{ fontSize: 13, textAlign: 'right' }}>{d.formattedValue}</strong>
          </div>
        ))}
      </div>
      <details style={{ marginTop: 14 }}>
        <summary className="cos-focusable" style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
          View accessible data table
        </summary>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
          <thead>
            <tr>
              <th scope="col" style={{ textAlign: 'left', padding: 6, borderBottom: '1px solid var(--cos-line)' }}>
                Category
              </th>
              <th scope="col" style={{ textAlign: 'right', padding: 6, borderBottom: '1px solid var(--cos-line)' }}>
                Value
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <td style={{ padding: 6, borderBottom: '1px solid var(--cos-line)' }}>{d.label}</td>
                <td style={{ padding: 6, textAlign: 'right', borderBottom: '1px solid var(--cos-line)' }}>
                  {d.formattedValue}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
