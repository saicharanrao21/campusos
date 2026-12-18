import React, { useId, useState } from 'react';
import {
  ChevronRight,
  HelpCircle,
  LayoutDashboard,
  Menu,
  Search,
  UserCircle2,
  X,
} from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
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
  breadcrumbs?: readonly BreadcrumbItem[];
  footerNote?: string;
  onOpenSearch?: () => void;
  children: React.ReactNode;
}

const MODULE_SWITCHER_LINKS = [
  { href: '/erp', label: 'ERP Dashboard' },
  { href: '/admissions', label: 'Admissions CRM' },
  { href: '/students', label: 'Students 360' },
  { href: '/attendance', label: 'Attendance & Timetable' },
  { href: '/finance', label: 'Fees & Finance' },
  { href: '/exams', label: 'Exams & Report Cards' },
  { href: '/communications', label: 'Communication Hub' },
  { href: '/hr', label: 'HR & Payroll' },
  { href: '/transport', label: 'Transport' },
  { href: '/operations', label: 'Operations & Library' },
  { href: '/lms', label: 'LMS & Portals' },
  { href: '/analytics', label: 'Analytics & Safe AI' },
  { href: '/integrations', label: 'Integrations Hub' },
  { href: '/compliance', label: 'Compliance & DR' },
  { href: '/setup', label: 'School Setup' },
  { href: '/security', label: 'Tenant Security' },
  { href: '/billing', label: 'Billing & Domains' },
] as const;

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
  breadcrumbs,
  footerNote,
  onOpenSearch,
  children,
}: AppShellProps) {
  const mainId = useId();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const mobileSlice = navItems.slice(0, 4);

  return (
    <>
      <a href={`#${mainId}`} className="cos-skip-link">
        Skip to main content
      </a>

      <div className="cos-shell">
        <aside
          className={`cos-sidebar ${mobileMenuOpen ? 'cos-sidebar-open' : ''}`.trim()}
          aria-label="Workspace navigation"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 6px' }}>
            <a
              href="/"
              style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#ffffff', textDecoration: 'none' }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: 'var(--cos-brand-600)',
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
                <div style={{ fontWeight: 800, fontSize: 18, lineHeight: 1.1 }}>{brandTitle}</div>
                <div style={{ fontSize: 11, letterSpacing: '0.06em', color: '#b8c5df' }}>
                  {workspaceLabel}
                </div>
              </div>
            </a>
            {mobileMenuOpen ? (
              <button
                type="button"
                className="cos-btn cos-btn-ghost cos-mobile-menu-trigger"
                aria-label="Close workspace navigation"
                onClick={() => setMobileMenuOpen(false)}
                style={{ color: '#ffffff' }}
              >
                <X size={20} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {topControls ? (
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                borderRadius: 12,
                padding: 10,
                border: '1px solid rgba(255, 255, 255, 0.14)',
              }}
            >
              {topControls}
            </div>
          ) : null}

          <nav aria-label="Primary sections" style={{ display: 'grid', gap: 5 }}>
            {navItems.map((item) => {
              const active = item.id === activeNavId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    setMobileMenuOpen(false);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className="cos-btn cos-sidebar-nav-btn"
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, textAlign: 'left' }}>
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span
                      style={{
                        fontSize: 11,
                        borderRadius: 999,
                        padding: '2px 8px',
                        background: active ? '#17264a' : 'rgba(255,255,255,0.16)',
                        color: '#ffffff',
                        fontWeight: 700,
                      }}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div
            style={{
              marginTop: 'auto',
              display: 'grid',
              gap: 10,
            }}
          >
            <div
              style={{
                background: '#223466',
                borderRadius: 12,
                padding: 12,
                border: '1px solid rgba(255,255,255,0.12)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13 }}>
                <HelpCircle size={16} aria-hidden="true" />
                <span>Need Help?</span>
              </div>
              <div style={{ fontSize: 12, color: '#dce5f7', marginTop: 4 }}>
                <a href="/billing" style={{ color: '#ffffff', textDecoration: 'underline' }}>
                  Support Tickets
                </a>{' '}
                ·{' '}
                <a href="/status" style={{ color: '#ffffff', textDecoration: 'underline' }}>
                  Status
                </a>
              </div>
            </div>
            {footerNote ? (
              <p style={{ margin: 0, fontSize: 12, color: '#b8c5df', padding: '0 4px' }}>{footerNote}</p>
            ) : null}
          </div>
        </aside>

        <div className="cos-workspace-frame">
          <div className="cos-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="cos-btn cos-btn-secondary cos-mobile-menu-trigger"
                aria-label="Open workspace navigation"
                onClick={() => setMobileMenuOpen((v) => !v)}
              >
                <Menu size={18} aria-hidden="true" />
              </button>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--cos-text-primary)' }}>
                {contextBanner}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', position: 'relative' }}>
              <button
                type="button"
                className="cos-btn cos-btn-secondary"
                aria-expanded={switcherOpen}
                onClick={() => setSwitcherOpen((o) => !o)}
              >
                <LayoutDashboard size={17} aria-hidden="true" />
                <span>Modules</span>
              </button>
              {switcherOpen ? (
                <div
                  role="region"
                  aria-label="Switch ERP module"
                  className="cos-card"
                  style={{
                    position: 'absolute',
                    top: 56,
                    right: 0,
                    width: 'min(420px, 92vw)',
                    zIndex: 70,
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: 6,
                    padding: 12,
                    boxShadow: '0 16px 36px rgba(16, 27, 53, 0.18)',
                  }}
                >
                  {MODULE_SWITCHER_LINKS.map((mod) => (
                    <a
                      key={mod.href}
                      href={mod.href}
                      className="cos-btn cos-btn-ghost"
                      style={{
                        justifyContent: 'flex-start',
                        minHeight: 40,
                        borderRadius: 8,
                        fontSize: 13,
                        padding: '0 10px',
                      }}
                    >
                      {mod.label}
                    </a>
                  ))}
                </div>
              ) : null}

              {onOpenSearch ? (
                <button
                  type="button"
                  onClick={onOpenSearch}
                  className="cos-btn cos-btn-secondary"
                  aria-label="Open command search"
                >
                  <Search size={17} aria-hidden="true" />
                  <span>Search</span>
                </button>
              ) : null}

              <a href="/security" className="cos-btn cos-btn-ghost" style={{ padding: '0 12px' }}>
                <UserCircle2 size={18} aria-hidden="true" />
                <span>Account</span>
              </a>
            </div>
          </div>

          <main id={mainId} className="cos-main" tabIndex={-1}>
            {breadcrumbs && breadcrumbs.length > 0 ? (
              <nav aria-label="Breadcrumb" style={{ marginBottom: 8 }}>
                <ol
                  style={{
                    listStyle: 'none',
                    margin: 0,
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    flexWrap: 'wrap',
                    fontSize: 13,
                    color: 'var(--cos-text-secondary)',
                  }}
                >
                  {breadcrumbs.map((crumb, idx) => (
                    <li key={crumb.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {idx > 0 ? <ChevronRight size={14} aria-hidden="true" /> : null}
                      {crumb.href ? (
                        <a href={crumb.href} style={{ color: 'var(--cos-brand-700)', textDecoration: 'none', fontWeight: 600 }}>
                          {crumb.label}
                        </a>
                      ) : (
                        <span aria-current="location" style={{ fontWeight: 600 }}>
                          {crumb.label}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>
            ) : null}

            <header
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 16,
                flexWrap: 'wrap',
                marginBottom: 20,
              }}
            >
              <div>
                <h1 style={{ fontSize: 'clamp(24px, 2.6vw, 30px)', margin: 0, lineHeight: 1.2, fontWeight: 700 }}>
                  {headerTitle}
                </h1>
                {headerSubtitle ? (
                  <p style={{ margin: '6px 0 0', color: 'var(--cos-text-secondary)', maxWidth: 820 }}>
                    {headerSubtitle}
                  </p>
                ) : null}
              </div>

              {headerActions ? (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  {headerActions}
                </div>
              ) : null}
            </header>

            {children}
          </main>
        </div>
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
                fontSize: 12,
                color: active ? 'var(--cos-brand-700)' : 'var(--cos-text-primary)',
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
