import React, { useId } from 'react';
import { Menu, Search } from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string;
}

export interface AppShellProps {
  brandTitle?: string;
  workspaceLabel: string;
  contextBanner: string;
  navItems: readonly NavItem[];
  activeNavId: string;
  onNavigate: (id: string) => void;
  headerTitle: string;
  headerSubtitle?: string;
  headerActions?: React.ReactNode;
  topControls?: React.ReactNode;
  footerNote?: string;
  onOpenSearch?: () => void;
  children: React.ReactNode;
}

export function AppShell({
  brandTitle = 'CampusOS',
  workspaceLabel,
  contextBanner,
  navItems,
  activeNavId,
  onNavigate,
  headerTitle,
  headerSubtitle,
  headerActions,
  topControls,
  footerNote,
  onOpenSearch,
  children,
}: AppShellProps) {
  const mainId = useId();
  const mobileSlice = navItems.slice(0, 4);

  return (
    <>
      <a href={`#${mainId}`} className="cos-skip-link">
        Skip to main content
      </a>
      <div className="cos-shell">
        <aside className="cos-sidebar" aria-label="Workspace navigation">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 8px' }}>
            <span
              aria-hidden="true"
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                background: 'var(--cos-green)',
                color: '#ffffff',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 800,
                fontSize: 18,
              }}
            >
              C
            </span>
            <div>
              <div style={{ fontWeight: 800, fontSize: 19, lineHeight: 1.1 }}>{brandTitle}</div>
              <div style={{ fontSize: 11, letterSpacing: '0.06em', color: 'var(--cos-muted)' }}>
                {workspaceLabel}
              </div>
            </div>
          </div>

          {topControls}

          <nav aria-label="Primary sections" style={{ display: 'grid', gap: 6 }}>
            {navItems.map((item) => {
              const active = item.id === activeNavId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className="cos-btn cos-btn-ghost"
                  style={{
                    width: '100%',
                    justifyContent: 'space-between',
                    borderRadius: 12,
                    background: active ? 'var(--cos-green-tint)' : 'transparent',
                    color: active ? 'var(--cos-green-dark)' : 'var(--cos-ink)',
                    fontWeight: active ? 700 : 500,
                    padding: '0 14px',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span
                      style={{
                        fontSize: 12,
                        borderRadius: 999,
                        padding: '2px 8px',
                        background: active ? '#ffffff' : 'var(--cos-green-tint)',
                        color: 'var(--cos-green-dark)',
                      }}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {footerNote ? (
            <p style={{ marginTop: 'auto', fontSize: 12, color: 'var(--cos-muted)', padding: '0 6px' }}>
              {footerNote}
            </p>
          ) : null}
        </aside>

        <main id={mainId} className="cos-main" tabIndex={-1}>
          <header
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: 16,
              flexWrap: 'wrap',
              marginBottom: 22,
            }}
          >
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--cos-muted)', letterSpacing: '0.03em' }}>
                {contextBanner}
              </div>
              <h1 style={{ fontSize: 'clamp(26px, 3vw, 34px)', margin: '4px 0 0', lineHeight: 1.2 }}>
                {headerTitle}
              </h1>
              {headerSubtitle ? (
                <p style={{ margin: '6px 0 0', color: 'var(--cos-muted)' }}>{headerSubtitle}</p>
              ) : null}
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              {onOpenSearch ? (
                <button
                  type="button"
                  onClick={onOpenSearch}
                  className="cos-btn cos-btn-secondary"
                  aria-label="Open command search"
                >
                  <Search size={18} aria-hidden="true" />
                  <span>Search</span>
                </button>
              ) : null}
              {headerActions}
            </div>
          </header>

          {children}
        </main>
      </div>

      <nav className="cos-mobilebar" aria-label="Mobile navigation">
        {mobileSlice.map((item) => {
          const active = item.id === activeNavId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className="cos-btn cos-btn-ghost"
              style={{
                padding: '0 10px',
                fontSize: 13,
                color: active ? 'var(--cos-green-dark)' : 'var(--cos-ink)',
                fontWeight: active ? 700 : 500,
              }}
            >
              {item.icon ?? <Menu size={16} aria-hidden="true" />}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
