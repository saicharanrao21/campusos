import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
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
      bg: 'var(--cos-success-bg)',
      fg: 'var(--cos-success-text)',
      icon: <CheckCircle2 size={14} aria-hidden="true" />,
    },
    warning: {
      bg: 'var(--cos-warning-bg)',
      fg: 'var(--cos-warning-text)',
      icon: <Clock size={14} aria-hidden="true" />,
    },
    danger: {
      bg: 'var(--cos-danger-bg)',
      fg: 'var(--cos-danger-text)',
      icon: <XCircle size={14} aria-hidden="true" />,
    },
    neutral: {
      bg: '#eef2f9',
      fg: 'var(--cos-text-primary)',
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
        fontSize: 12,
        fontWeight: 700,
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
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{title}</h2>
        {subtitle ? (
          <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--cos-text-secondary)' }}>{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</div> : null}
    </div>
  );
}

export function HeroBanner({
  greeting,
  subtitle,
  rightTitle,
  rightValue,
  actions,
  children,
}: {
  greeting: string;
  subtitle: string;
  rightTitle?: string;
  rightValue?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="cos-hero-banner" aria-label="Workspace welcome summary">
      <div style={{ flex: '1 1 360px', minWidth: 0 }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 25, fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>{greeting}</h2>
        <p style={{ margin: 0, color: '#eef0ff', fontSize: 15 }}>{subtitle}</p>
        {children ? <div style={{ marginTop: 14 }}>{children}</div> : null}
        {actions ? <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>{actions}</div> : null}
      </div>
      {rightTitle || rightValue ? (
        <div
          style={{
            background: '#ffffff',
            color: 'var(--cos-text-primary)',
            borderRadius: 16,
            padding: '14px 18px',
            minWidth: 186,
            boxShadow: '0 8px 20px rgba(19, 35, 27, 0.14)',
          }}
        >
          {rightTitle ? (
            <div style={{ fontSize: 12, color: 'var(--cos-text-secondary)', fontWeight: 700 }}>{rightTitle}</div>
          ) : null}
          {rightValue ? <div className="cos-tabular" style={{ fontWeight: 800, fontSize: 16, marginTop: 2 }}>{rightValue}</div> : null}
        </div>
      ) : null}
    </section>
  );
}

export interface KpiItem {
  id: string;
  label: string;
  value: string;
  statusText: string;
  tone?: BadgeTone;
  icon?: React.ReactNode;
}

export function KpiStrip({ items }: { items: readonly KpiItem[] }) {
  return (
    <section aria-label="Key metrics" className="cos-kpi-grid">
      {items.map((item) => (
        <article key={item.id} className="cos-card" style={{ display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 13, color: 'var(--cos-text-secondary)', fontWeight: 600 }}>{item.label}</span>
            {item.icon ? (
              <span
                aria-hidden="true"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: 'var(--cos-brand-100)',
                  color: 'var(--cos-brand-700)',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {item.icon}
              </span>
            ) : null}
          </div>
          <div className="cos-tabular" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15 }}>
            {item.value}
          </div>
          <div>
            <StatusBadge label={item.statusText} tone={item.tone ?? 'success'} />
          </div>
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
      <div style={{ flex: '1 1 240px', maxWidth: 380 }}>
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
    <div style={{ overflowX: 'auto', border: '1px solid var(--cos-border)', borderRadius: 12, background: '#ffffff' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <caption style={{ position: 'absolute', left: -9999 }}>{caption}</caption>
        <thead>
          <tr style={{ background: '#f8fafc' }}>
            {onToggleSelect ? (
              <th style={{ width: 48, textAlign: 'left', padding: '12px 10px', borderBottom: '1px solid var(--cos-border)' }}>
                Select
              </th>
            ) : null}
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                style={{
                  textAlign: 'left',
                  padding: '12px 12px',
                  borderBottom: '1px solid var(--cos-border)',
                  fontSize: 12,
                  textTransform: 'uppercase',
                  letterSpacing: '0.03em',
                  color: 'var(--cos-text-secondary)',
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
            <tr key={row.id} style={{ borderBottom: '1px solid var(--cos-border)' }}>
              {onToggleSelect ? (
                <td style={{ padding: '12px 10px' }}>
                  <input
                    type="checkbox"
                    aria-label={`Select row ${row.id}`}
                    checked={selectedIds?.has(row.id) ?? false}
                    onChange={() => onToggleSelect(row.id)}
                    style={{ width: 20, height: 20, cursor: 'pointer' }}
                  />
                </td>
              ) : null}
              {columns.map((col) => (
                <td key={col.key} className="cos-tabular" style={{ padding: '12px 12px', verticalAlign: 'middle' }}>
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
        borderRadius: 12,
        background: 'var(--cos-brand-950)',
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
            borderLeft: '3px solid var(--cos-brand-600)',
            paddingLeft: 14,
            display: 'grid',
            gap: 4,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <strong>{entry.title}</strong>
            <span className="cos-tabular" style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>
              {entry.timestamp}
            </span>
          </div>
          <div style={{ fontSize: 14, color: 'var(--cos-text-secondary)' }}>{entry.detail}</div>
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
  const map: Record<SyncState, { label: string; tone: BadgeTone }> = {
    queued: { label: `Queued offline (${queuedCount})`, tone: 'warning' },
    syncing: { label: `Syncing (${queuedCount} pending)`, tone: 'neutral' },
    synced: { label: 'Synced with server', tone: 'success' },
    conflict: { label: `Conflict needs review (${queuedCount})`, tone: 'danger' },
  };
  const cfg = map[state];
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }} aria-live="polite">
      <StatusBadge label={cfg.label} tone={cfg.tone} />
      {onRetry && (state === 'queued' || state === 'conflict') ? (
        <button type="button" onClick={onRetry} className="cos-btn cos-btn-secondary">
          <RefreshCw size={15} aria-hidden="true" />
          <span>Retry sync</span>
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
        background: '#e6ecf6',
      }}
    />
  );
}

export function LoadingDashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading workspace data" style={{ display: 'grid', gap: 16 }}>
      <Skeleton height={108} />
      <div className="cos-kpi-grid">
        <Skeleton height={96} />
        <Skeleton height={96} />
        <Skeleton height={96} />
        <Skeleton height={96} />
      </div>
      <Skeleton height={220} />
    </div>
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
        border: '1px dashed #c5d1e5',
        borderRadius: 14,
        background: '#fafcff',
      }}
    >
      <h3 style={{ margin: '0 0 6px', fontSize: 18 }}>{title}</h3>
      <p style={{ margin: '0 0 16px', color: 'var(--cos-text-secondary)' }}>{description}</p>
      {action}
    </div>
  );
}

export function PermissionDeniedPanel({
  title = 'Access Restricted by Role Policy',
  message = 'Your current account role does not include permission to inspect or mutate this resource.',
  requiredPermission,
}: {
  title?: string;
  message?: string;
  requiredPermission?: string;
}) {
  return (
    <div
      role="alert"
      className="cos-card"
      style={{
        borderColor: '#f3d098',
        background: '#fffaf0',
        display: 'grid',
        gap: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, color: 'var(--cos-warning-text)' }}>
        <Lock size={19} aria-hidden="true" />
        <span>{title}</span>
      </div>
      <p style={{ margin: 0, color: 'var(--cos-text-primary)' }}>{message}</p>
      {requiredPermission ? (
        <p style={{ margin: 0, fontSize: 13, color: 'var(--cos-text-secondary)' }}>
          Required scope/permission: <code>{requiredPermission}</code>
        </p>
      ) : null}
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
        borderRadius: 14,
        border: '1px solid #f0b5b0',
        background: 'var(--cos-danger-bg)',
        color: 'var(--cos-text-primary)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, color: 'var(--cos-danger-text)' }}>
        <AlertTriangle size={20} aria-hidden="true" />
        <span>{title}</span>
      </div>
      <p style={{ margin: '8px 0' }}>{message}</p>
      {correlationId ? (
        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--cos-text-secondary)' }}>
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

export function OfflineBanner({ message = 'Offline mode: queued actions will sync automatically when online.' }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '10px 14px',
        borderRadius: 10,
        background: 'var(--cos-warning-bg)',
        color: 'var(--cos-warning-text)',
        fontWeight: 600,
        marginBottom: 14,
      }}
    >
      <WifiOff size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
      <span>{message}</span>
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
  unitLabel,
  accentColor = 'var(--cos-brand-600)',
}: {
  title: string;
  data: readonly ChartDatum[];
  unitLabel?: string;
  accentColor?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="cos-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h3>
        {unitLabel ? <span style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>{unitLabel}</span> : null}
      </div>
      <div style={{ display: 'grid', gap: 10 }} aria-hidden="true">
        {data.map((d) => (
          <div key={d.label} style={{ display: 'grid', gridTemplateColumns: '130px 1fr 80px', gap: 10, alignItems: 'center' }}>
            <span style={{ fontSize: 13 }}>{d.label}</span>
            <div style={{ background: '#ecf1f9', borderRadius: 999, height: 11, overflow: 'hidden' }}>
              <div
                style={{
                  width: d.value > 0 ? `${Math.max(4, Math.round((d.value / max) * 100))}%` : '0%',
                  height: '100%',
                  background: accentColor,
                  borderRadius: 999,
                }}
              />
            </div>
            <strong className="cos-tabular" style={{ fontSize: 13, textAlign: 'right' }}>
              {d.formattedValue}
            </strong>
          </div>
        ))}
      </div>
      <details style={{ marginTop: 14 }}>
        <summary className="cos-focusable" style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--cos-brand-700)' }}>
          View accessible data table
        </summary>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
          <thead>
            <tr>
              <th scope="col" style={{ textAlign: 'left', padding: 6, borderBottom: '1px solid var(--cos-border)' }}>
                Category
              </th>
              <th scope="col" style={{ textAlign: 'right', padding: 6, borderBottom: '1px solid var(--cos-border)' }}>
                Value
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <td style={{ padding: 6, borderBottom: '1px solid var(--cos-border)' }}>{d.label}</td>
                <td className="cos-tabular" style={{ padding: 6, textAlign: 'right', borderBottom: '1px solid var(--cos-border)' }}>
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
