import React, { useState } from 'react';
import {
  ChevronRight,
  Info,
  Send,
  Sparkles,
} from 'lucide-react';
import { StatusBadge, type BadgeTone } from './DataDisplay.js';

export type SchoolOneTone =
  | 'lavender'
  | 'peach'
  | 'sky'
  | 'mint'
  | 'pink'
  | 'yellow'
  | 'aqua'
  | 'lime'
  | 'blue'
  | 'purple'
  | 'orange';

export interface QuickAccessTileItem {
  id: string;
  label: string;
  subtitle: string;
  tone: SchoolOneTone;
  icon: React.ReactNode;
  href?: string;
  onClick?: () => void;
  badge?: string;
}

export function QuickAccessGrid({
  items,
  ariaLabel = 'Quick access modules',
}: {
  items: readonly QuickAccessTileItem[];
  ariaLabel?: string;
}) {
  return (
    <div className="so-quick-grid" role="region" aria-label={ariaLabel}>
      {items.map((item) => {
        const inner = (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%' }}>
              <span className="so-quick-icon" aria-hidden="true">
                {item.icon}
              </span>
              {item.badge ? (
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 800,
                    padding: '2px 7px',
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.85)',
                    color: '#13231b',
                  }}
                >
                  {item.badge}
                </span>
              ) : null}
            </div>
            <div style={{ width: '100%' }}>
              <div className="so-quick-title">{item.label}</div>
              <div className="so-quick-sub">
                <span>{item.subtitle}</span>
                <ChevronRight size={14} aria-hidden="true" />
              </div>
            </div>
          </>
        );

        if (item.href) {
          return (
            <a
              key={item.id}
              href={item.href}
              className={`so-quick-tile so-tone-${item.tone} cos-focusable`}
            >
              {inner}
            </a>
          );
        }

        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`so-quick-tile so-tone-${item.tone} cos-focusable`}
          >
            {inner}
          </button>
        );
      })}
    </div>
  );
}

export interface SchoolOneEventItem {
  id: string;
  monthShort: string;
  dayNumber: string;
  weekdayShort: string;
  title: string;
  timeLabel: string;
  venue: string;
}

export function EventsCard({
  title = 'Upcoming Events',
  events,
  actionLabel,
  actionHref,
}: {
  title?: string;
  events: readonly SchoolOneEventItem[];
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <section className="cos-card" aria-label={title}>
      <div className="so-section-head">
        <h3>{title}</h3>
        {actionLabel && actionHref ? (
          <a href={actionHref} style={{ fontSize: 13, fontWeight: 700, color: 'var(--cos-brand-700)', textDecoration: 'none' }}>
            {actionLabel}
          </a>
        ) : null}
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        {events.map((ev) => (
          <div
            key={ev.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '8px 0',
              borderBottom: '1px solid var(--cos-border)',
            }}
          >
            <div className="so-date-box" aria-hidden="true">
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.04em' }}>{ev.monthShort}</div>
              <div className="cos-tabular" style={{ fontSize: 18, fontWeight: 800 }}>{ev.dayNumber}</div>
              <div style={{ fontSize: 10, fontWeight: 600 }}>{ev.weekdayShort}</div>
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 14 }}>{ev.title}</div>
              <div style={{ fontSize: 12.5, color: 'var(--cos-text-secondary)' }}>
                {ev.timeLabel} · {ev.venue}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export interface AlertRowItem {
  id: string;
  title: string;
  subtitle: string;
  badgeLabel: string;
  tone?: BadgeTone;
  href?: string;
  onClick?: () => void;
  icon: React.ReactNode;
}

export function AlertCard({
  title = 'Needs attention',
  items,
}: {
  title?: string;
  items: readonly AlertRowItem[];
}) {
  return (
    <section className="cos-card" aria-label={title}>
      <div className="so-section-head">
        <h3>{title}</h3>
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        {items.map((item) => {
          const content = (
            <>
              <span
                aria-hidden="true"
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  background: 'var(--cos-brand-100)',
                  color: 'var(--cos-brand-700)',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                {item.icon}
              </span>
              <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                <span style={{ display: 'block', fontWeight: 700, fontSize: 14, color: 'var(--cos-text-primary)' }}>
                  {item.title}
                </span>
                <span style={{ display: 'block', fontSize: 12.5, color: 'var(--cos-text-secondary)' }}>
                  {item.subtitle}
                </span>
              </span>
              <StatusBadge label={item.badgeLabel} tone={item.tone ?? 'warning'} />
            </>
          );

          const rowStyle: React.CSSProperties = {
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            width: '100%',
            padding: '10px 12px',
            borderRadius: 12,
            border: '1px solid var(--cos-border)',
            background: '#ffffff',
            textDecoration: 'none',
            cursor: item.href || item.onClick ? 'pointer' : 'default',
            font: 'inherit',
            minHeight: 56,
          };

          if (item.href) {
            return (
              <a key={item.id} href={item.href} style={rowStyle} className="cos-focusable">
                {content}
              </a>
            );
          }

          return (
            <button key={item.id} type="button" onClick={item.onClick} style={rowStyle} className="cos-focusable">
              {content}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function RuleNote({ text }: { text: string }) {
  return (
    <div className="so-rule-note" role="note">
      <Info size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
      <span>{text}</span>
    </div>
  );
}

export interface BusMapStop {
  id: string;
  name: string;
  time: string;
  dx: number;
  dy: number;
}

/**
 * Offline-safe SVG vector bus route map with pill labels that mirrors
 * Flutter's SchoolOneBusMap widget across Web ERP & Family Portal.
 */
export function LiveBusMapSvg({
  busLabel,
  stops,
  progress,
  highlightStopId,
}: {
  busLabel: string;
  stops: readonly BusMapStop[];
  progress: number;
  highlightStopId?: string;
}) {
  const w = 640;
  const h = 260;
  const clamped = Math.max(0, Math.min(1, progress));
  const pts = stops.map((s) => ({ ...s, x: s.dx * w, y: s.dy * h }));
  const segScaled = clamped * Math.max(1, pts.length - 1);
  const segIdx = Math.min(Math.max(0, Math.floor(segScaled)), Math.max(0, pts.length - 2));
  const segT = segScaled - segIdx;
  const a = pts[segIdx] ?? { x: w * 0.2, y: h * 0.5 };
  const b = pts[Math.min(segIdx + 1, pts.length - 1)] ?? a;
  const busX = a.x + (b.x - a.x) * segT;
  const busY = a.y + (b.y - a.y) * segT;
  const polylinePoints = pts.map((p) => `${p.x},${p.y}`).join(' ');

  const busRect = {
    x: Math.max(8, Math.min(w - 72, busX - 32)),
    y: Math.max(8, busY - 40),
    width: 64,
    height: 21,
  };
  const overlaps = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
    a.x < b.x + b.width + 4 && a.x + a.width + 4 > b.x && a.y < b.y + b.height + 4 && a.y + a.height + 4 > b.y;
  const placed: { x: number; y: number; width: number; height: number }[] = [busRect];

  return (
    <div
      style={{
        borderRadius: 14,
        overflow: 'hidden',
        border: '1px solid var(--cos-border)',
        background: '#eaf4ee',
      }}
    >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={`Live route map for ${busLabel}, ${Math.round(clamped * 100)} percent complete`}
        style={{ display: 'block', height: 'auto' }}
      >
        <rect width={w} height={h} fill="#eaf4ee" />
        {/* Road grid */}
        <line x1={0} y1={h * 0.34} x2={w} y2={h * 0.34} stroke="#d5e2db" strokeWidth={10} />
        <line x1={0} y1={h * 0.68} x2={w} y2={h * 0.68} stroke="#d5e2db" strokeWidth={10} />
        <line x1={w * 0.24} y1={0} x2={w * 0.24} y2={h} stroke="#d5e2db" strokeWidth={10} />
        <line x1={w * 0.56} y1={0} x2={w * 0.56} y2={h} stroke="#d5e2db" strokeWidth={10} />
        <line x1={w * 0.8} y1={0} x2={w * 0.8} y2={h} stroke="#d5e2db" strokeWidth={8} />

        {/* Route polyline */}
        <polyline
          points={polylinePoints}
          fill="none"
          stroke="#0b6b43"
          strokeWidth={4.5}
          strokeDasharray="10 7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Stops & collision-free white pill labels */}
        {pts.map((s, idx) => {
          const passed = idx / Math.max(1, pts.length - 1) <= clamped + 0.005;
          const isMine = s.id === highlightStopId;
          const labelW = Math.max(78, s.name.length * 7.2 + 16);
          const candidates = [
            { x: s.x - labelW / 2, y: s.y + 15 },
            { x: s.x - labelW / 2, y: s.y - 36 },
            { x: s.x - labelW - 12, y: s.y - 10 },
            { x: s.x + 12, y: s.y - 10 },
            { x: s.x - labelW - 8, y: s.y + 18 },
            { x: s.x + 8, y: s.y - 42 },
          ];
          let chosen = {
            x: Math.max(8, Math.min(w - labelW - 8, candidates[0]!.x)),
            y: Math.max(8, Math.min(h - 28, candidates[0]!.y)),
            width: labelW,
            height: 21,
          };
          for (const c of candidates) {
            const box = {
              x: Math.max(8, Math.min(w - labelW - 8, c.x)),
              y: Math.max(8, Math.min(h - 28, c.y)),
              width: labelW,
              height: 21,
            };
            if (!placed.some((p) => overlaps(p, box))) {
              chosen = box;
              break;
            }
          }
          placed.push(chosen);
          return (
            <g key={s.id}>
              <circle
                cx={s.x}
                cy={s.y}
                r={isMine ? 9 : 6.5}
                fill={passed ? '#0b6b43' : '#ffffff'}
                stroke={isMine ? '#f59e0b' : '#0b6b43'}
                strokeWidth={isMine ? 3.5 : 2.5}
              />
              <rect x={chosen.x} y={chosen.y} width={chosen.width} height={chosen.height} rx={6} fill="#ffffff" fillOpacity={0.94} />
              <text
                x={chosen.x + chosen.width / 2}
                y={chosen.y + 14.5}
                textAnchor="middle"
                fontSize={11.5}
                fontWeight={700}
                fill="#13231b"
              >
                {s.name}
              </text>
            </g>
          );
        })}

        {/* Bus marker & amber pill */}
        <circle cx={busX} cy={busY} r={15} fill="#f59e0b" fillOpacity={0.28} />
        <circle cx={busX} cy={busY} r={9.5} fill="#f59e0b" stroke="#7c2d12" strokeWidth={2.5} />
        <rect
          x={busRect.x}
          y={busRect.y}
          width={busRect.width}
          height={busRect.height}
          rx={6}
          fill="#fff4dc"
          stroke="#f59e0b"
          strokeWidth={1.5}
        />
        <text
          x={busRect.x + busRect.width / 2}
          y={busRect.y + 14.5}
          textAnchor="middle"
          fontSize={11.5}
          fontWeight={800}
          fill="#78350f"
        >
          {busLabel}
        </text>
      </svg>
    </div>
  );
}

/** Deterministic SVG QR verification badge for receipts, gate passes, ID cards, & TC/Bonafide certs. */
export function QrBadgeMatrix({
  seed,
  size = 96,
  label,
}: {
  seed: string;
  size?: number;
  label?: string;
}) {
  const n = 15;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }

  const cells: React.ReactElement[] = [];
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      const inFinder =
        (r < 4 && c < 4) || (r < 4 && c >= n - 4) || (r >= n - 4 && c < 4);
      const borderFinder =
        inFinder &&
        (r === 0 || r === 3 || c === 0 || c === 3 || r === n - 4 || r === n - 1 || c === n - 4 || c === n - 1);
      const centerFinder =
        (r === 1 || r === 2) && ((c === 1 || c === 2) || (c === n - 3 || c === n - 2)) ||
        ((r === n - 3 || r === n - 2) && (c === 1 || c === 2));
      const bit = ((hash ^ Math.imul(r * 31 + c * 17, 2654435761)) >>> 0) % 3 !== 0;
      if (inFinder ? borderFinder || centerFinder : bit) {
        cells.push(<rect key={`${r}-${c}`} x={c} y={r} width={0.95} height={0.95} fill="#13231b" />);
      }
    }
  }

  return (
    <div style={{ display: 'inline-grid', justifyItems: 'center', gap: 6 }}>
      <svg
        width={size}
        height={size}
        viewBox={`-1 -1 ${n + 2} ${n + 2}`}
        role="img"
        aria-label={label ?? `Verification QR code for ${seed}`}
        style={{ background: '#ffffff', borderRadius: 10, border: '1px solid var(--cos-border)' }}
      >
        <rect x={-1} y={-1} width={n + 2} height={n + 2} fill="#ffffff" />
        {cells}
      </svg>
      {label ? <span style={{ fontSize: 11.5, color: 'var(--cos-text-secondary)', fontWeight: 600 }}>{label}</span> : null}
    </div>
  );
}

export interface KbArticleItem {
  id: string;
  category: string;
  title: string;
  body: string;
}

export function KbArticleList({ articles }: { articles: readonly KbArticleItem[] }) {
  const [query, setQuery] = useState('');
  const filtered = articles.filter((a) =>
    `${a.title} ${a.category} ${a.body}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <input
        type="search"
        className="cos-input"
        aria-label="Search knowledge base articles"
        placeholder="Search guides, policies, RBAC, DPDP, offline sync..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {filtered.map((a) => (
        <article key={a.id} className="cos-card" style={{ display: 'grid', gap: 6 }}>
          <div><StatusBadge label={a.category} tone="neutral" /></div>
          <h3 style={{ margin: 0, fontSize: 16 }}>{a.title}</h3>
          <p style={{ margin: 0, color: 'var(--cos-text-secondary)', fontSize: 14 }}>{a.body}</p>
        </article>
      ))}
    </div>
  );
}

export function AiCopilotPanel({
  title = 'CampusOS Safe AI Assistant',
  greeting,
  quickPrompts,
  onAsk,
}: {
  title?: string;
  greeting: string;
  quickPrompts: readonly string[];
  onAsk: (question: string) => Promise<string> | string;
}) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<{ role: 'ai' | 'user'; text: string }[]>([
    { role: 'ai', text: greeting },
  ]);
  const [busy, setBusy] = useState(false);

  const send = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || busy) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setBusy(true);
    try {
      const answer = await onAsk(trimmed);
      setMessages((prev) => [...prev, { role: 'ai', text: answer }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="cos-card" aria-label={title} style={{ display: 'grid', gap: 12 }}>
      <div className="so-section-head" style={{ marginBottom: 0 }}>
        <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={18} color="var(--cos-brand-600)" aria-hidden="true" />
          <span>{title}</span>
        </h3>
        <StatusBadge label="ADR-010 Grounded" tone="success" />
      </div>
      <RuleNote text="Permission-aware semantic helper: strips unauthorized PII, blocks arbitrary SQL, and uses local/live DB summaries (no unconfigured external LLM)." />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {quickPrompts.map((p) => (
          <button
            key={p}
            type="button"
            className="cos-btn cos-btn-secondary"
            style={{ minHeight: 40, fontSize: 13 }}
            onClick={() => void send(p)}
          >
            {p}
          </button>
        ))}
      </div>
      <div
        role="log"
        aria-live="polite"
        style={{
          display: 'grid',
          gap: 8,
          maxHeight: 280,
          overflowY: 'auto',
          padding: 10,
          borderRadius: 12,
          background: 'var(--cos-canvas)',
          border: '1px solid var(--cos-border)',
        }}
      >
        {messages.map((m, idx) => (
          <div
            key={`${m.role}-${idx}`}
            style={{
              justifySelf: m.role === 'user' ? 'end' : 'start',
              maxWidth: '88%',
              padding: '9px 13px',
              borderRadius: 14,
              background: m.role === 'user' ? 'var(--cos-brand-600)' : '#ffffff',
              color: m.role === 'user' ? '#ffffff' : 'var(--cos-text-primary)',
              border: m.role === 'user' ? 'none' : '1px solid var(--cos-border)',
              fontSize: 13.5,
            }}
          >
            {m.text}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        style={{ display: 'flex', gap: 8 }}
      >
        <input
          type="text"
          className="cos-input"
          aria-label="Ask CampusOS assistant"
          placeholder="Ask about attendance, fees due, fleet, or readiness..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" className="cos-btn cos-btn-primary" disabled={busy}>
          <Send size={16} aria-hidden="true" />
          <span>Ask</span>
        </button>
      </form>
    </section>
  );
}
