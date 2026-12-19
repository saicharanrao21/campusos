import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Bus,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  CreditCard,
  DatabaseBackup,
  FileSpreadsheet,
  GraduationCap,
  HeartHandshake,
  HelpCircle,
  Home,
  IndianRupee,
  LayoutDashboard,
  LayoutGrid,
  LogIn,
  Mail,
  Menu,
  Palette,
  Plug,
  Search,
  Settings,
  ShieldCheck,
  UserCircle2,
  UserPlus,
  Users,
  Wrench,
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

interface GlobalNavLink {
  href: string;
  label: string;
  badge?: string;
  icon: React.ReactNode;
}

interface GlobalNavGroup {
  id: string;
  title: string;
  links: readonly GlobalNavLink[];
}

export const GLOBAL_ERP_NAV_GROUPS: readonly GlobalNavGroup[] = [
  {
    id: 'core',
    title: 'Core & Roles',
    links: [
      { href: '/', label: 'CampusOS Hub', icon: <Home size={15} aria-hidden="true" /> },
      { href: '/erp', label: 'Admin ERP Dashboard', badge: 'ERP', icon: <LayoutGrid size={15} aria-hidden="true" /> },
      { href: '/workspaces', label: 'Role Workspaces', badge: '26', icon: <Users size={15} aria-hidden="true" /> },
      { href: '/extensions', label: 'Groups, Roles & Workflows', badge: '39', icon: <Settings size={15} aria-hidden="true" /> },
      { href: '/super-admin', label: 'Super Admin & Adapters', badge: 'SaaS', icon: <ShieldCheck size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 'academics',
    title: 'Academics & Students',
    links: [
      { href: '/setup', label: 'School Setup & Years', icon: <Settings size={15} aria-hidden="true" /> },
      { href: '/admissions', label: 'Admissions CRM', icon: <UserPlus size={15} aria-hidden="true" /> },
      { href: '/students', label: 'Students 360 & Health', icon: <Users size={15} aria-hidden="true" /> },
      { href: '/attendance', label: 'Attendance & Timetable', icon: <CalendarClock size={15} aria-hidden="true" /> },
      { href: '/exams', label: 'Exams, CBT & HPC', icon: <GraduationCap size={15} aria-hidden="true" /> },
      { href: '/lms', label: 'LMS & Live Classes', icon: <BookOpen size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 'ops',
    title: 'Finance, HR & Ops',
    links: [
      { href: '/finance', label: 'Fees & Double-Entry', icon: <IndianRupee size={15} aria-hidden="true" /> },
      { href: '/hr', label: 'HR & Payroll', icon: <Users size={15} aria-hidden="true" /> },
      { href: '/transport', label: 'Transport & Live GPS', icon: <Bus size={15} aria-hidden="true" /> },
      { href: '/operations', label: 'Library, Hostel & Canteen', icon: <Wrench size={15} aria-hidden="true" /> },
      { href: '/communications', label: 'Communication Hub', icon: <Mail size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 'platform',
    title: 'Data, Security & Adapters',
    links: [
      { href: '/analytics', label: 'BI Analytics & Safe AI', icon: <BarChart3 size={15} aria-hidden="true" /> },
      { href: '/migration', label: 'Migration & Exports', icon: <FileSpreadsheet size={15} aria-hidden="true" /> },
      { href: '/integrations', label: 'Integrations & Edge', icon: <Plug size={15} aria-hidden="true" /> },
      { href: '/compliance', label: 'Compliance, KMS & DR', icon: <DatabaseBackup size={15} aria-hidden="true" /> },
      { href: '/billing', label: 'SaaS Billing & Domains', icon: <CreditCard size={15} aria-hidden="true" /> },
      { href: '/security', label: 'Tenant Security & Audit', icon: <ShieldCheck size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 'portals',
    title: 'Portals, Help & UI Kit',
    links: [
      { href: '/portal', label: 'Parent & Applicant Portal', icon: <HeartHandshake size={15} aria-hidden="true" /> },
      { href: '/site', label: 'Public School Site', icon: <Building2 size={15} aria-hidden="true" /> },
      { href: '/help', label: 'Help, KB & Safe AI', icon: <HelpCircle size={15} aria-hidden="true" /> },
      { href: '/status', label: 'Platform Status', icon: <Activity size={15} aria-hidden="true" /> },
      { href: '/design-system', label: 'SchoolOne UI Kit', icon: <Palette size={15} aria-hidden="true" /> },
      { href: '/login', label: 'Sign In & Onboard', icon: <LogIn size={15} aria-hidden="true" /> },
    ],
  },
];

const ALL_MODULE_LINKS = GLOBAL_ERP_NAV_GROUPS.flatMap((g) => g.links);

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
  const [moduleFilter, setModuleFilter] = useState('');
  const [currentPath, setCurrentPath] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    core: true,
    academics: true,
    ops: true,
    platform: true,
    portals: false,
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setCurrentPath(window.location.pathname);
    }
  }, []);

  const filteredGroups = useMemo(() => {
    const q = moduleFilter.trim().toLowerCase();
    if (!q) return GLOBAL_ERP_NAV_GROUPS;
    return GLOBAL_ERP_NAV_GROUPS.map((g) => ({
      ...g,
      links: g.links.filter((l) => `${l.label} ${l.href} ${g.title}`.toLowerCase().includes(q)),
    })).filter((g) => g.links.length > 0);
  }, [moduleFilter]);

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
          <div className="so-sidebar-hero">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', zIndex: 1 }}>
              <a
                href="/"
                style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#ffffff', textDecoration: 'none' }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    background: '#ffffff',
                    color: 'var(--cos-brand-600)',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 800,
                    fontSize: 19,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.14)',
                  }}
                >
                  C
                </span>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 18, lineHeight: 1.1 }}>{brandTitle}</div>
                  <div style={{ fontSize: 11, letterSpacing: '0.05em', color: '#eef0ff', marginTop: 2 }}>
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
                className="cos-sidebar-controls"
                style={{
                  marginTop: 12,
                  background: 'rgba(255, 255, 255, 0.16)',
                  borderRadius: 14,
                  padding: 10,
                  border: '1px solid rgba(255, 255, 255, 0.24)',
                  position: 'relative',
                  zIndex: 1,
                }}
              >
                {topControls}
              </div>
            ) : null}
          </div>

          <nav aria-label="Primary sections" style={{ display: 'grid', gap: 4, padding: '0 10px' }}>
            <div
              style={{
                fontSize: 10.5,
                fontWeight: 800,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--cos-text-secondary)',
                padding: '4px 10px 2px',
              }}
            >
              This Page
            </div>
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
                    <span style={{ color: active ? 'var(--cos-brand-700)' : '#6d5ef8', display: 'inline-flex' }}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span
                      style={{
                        fontSize: 11,
                        borderRadius: 999,
                        padding: '2px 8px',
                        background: active ? 'var(--cos-brand-600)' : '#eef0ff',
                        color: active ? '#ffffff' : 'var(--cos-brand-700)',
                        fontWeight: 800,
                      }}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div style={{ borderTop: '1px solid var(--cos-border)', margin: '4px 12px 0', paddingTop: 10 }}>
            <div
              style={{
                fontSize: 10.5,
                fontWeight: 800,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--cos-text-secondary)',
                padding: '0 4px 6px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>All Modules ({ALL_MODULE_LINKS.length})</span>
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--cos-brand-700)' }}>39 Roles</span>
            </div>
            <input
              type="search"
              aria-label="Filter ERP modules"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              placeholder="Filter modules, roles, adapters…"
              style={{
                width: '100%',
                minHeight: 38,
                borderRadius: 10,
                border: '1px solid var(--cos-border)',
                padding: '0 10px',
                fontSize: 12.5,
                marginBottom: 8,
                background: 'var(--cos-canvas)',
                color: 'var(--cos-text-primary)',
              }}
            />
            <nav aria-label="All CampusOS modules" style={{ display: 'grid', gap: 6 }}>
              {filteredGroups.map((group) => {
                const isOpen = moduleFilter.trim().length > 0 || (openGroups[group.id] ?? true);
                return (
                  <div key={group.id} style={{ display: 'grid', gap: 2 }}>
                    <button
                      type="button"
                      onClick={() => setOpenGroups((prev) => ({ ...prev, [group.id]: !(prev[group.id] ?? true) }))}
                      aria-expanded={isOpen}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        width: '100%',
                        padding: '6px 8px',
                        minHeight: 34,
                        border: 'none',
                        borderRadius: 8,
                        background: 'transparent',
                        cursor: 'pointer',
                        fontSize: 11.5,
                        fontWeight: 800,
                        color: 'var(--cos-brand-700)',
                        textAlign: 'left',
                      }}
                    >
                      <span>{group.title}</span>
                      {isOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                    </button>
                    {isOpen ? (
                      <div style={{ display: 'grid', gap: 2, paddingLeft: 4 }}>
                        {group.links.map((mod) => {
                          const isCurrent = currentPath === mod.href;
                          return (
                            <a
                              key={mod.href}
                              href={mod.href}
                              aria-current={isCurrent ? 'page' : undefined}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                padding: '7px 10px',
                                minHeight: 36,
                                borderRadius: 9,
                                textDecoration: 'none',
                                fontSize: 12.5,
                                fontWeight: isCurrent ? 800 : 600,
                                background: isCurrent ? 'var(--cos-brand-100)' : 'transparent',
                                color: isCurrent ? 'var(--cos-brand-700)' : '#374151',
                              }}
                            >
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                <span style={{ color: isCurrent ? 'var(--cos-brand-700)' : '#6d5ef8', display: 'inline-flex', flexShrink: 0 }}>
                                  {mod.icon}
                                </span>
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {mod.label}
                                </span>
                              </span>
                              {mod.badge ? (
                                <span
                                  style={{
                                    fontSize: 10,
                                    borderRadius: 999,
                                    padding: '1px 6px',
                                    background: isCurrent ? 'var(--cos-brand-600)' : '#eef0ff',
                                    color: isCurrent ? '#ffffff' : 'var(--cos-brand-700)',
                                    fontWeight: 800,
                                    flexShrink: 0,
                                  }}
                                >
                                  {mod.badge}
                                </span>
                              ) : null}
                            </a>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </nav>
          </div>

          <div
            style={{
              marginTop: 'auto',
              display: 'grid',
              gap: 10,
              padding: '10px 12px 0',
            }}
          >
            <div
              style={{
                background: 'var(--cos-brand-100)',
                borderRadius: 14,
                padding: 12,
                border: '1px solid #d6dbff',
                color: 'var(--cos-text-primary)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 13, color: 'var(--cos-brand-700)' }}>
                <HelpCircle size={16} aria-hidden="true" />
                <span>Need Help?</span>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--cos-text-secondary)', marginTop: 4 }}>
                <a href="/help" style={{ color: 'var(--cos-brand-700)', fontWeight: 700, textDecoration: 'underline' }}>
                  KB &amp; Safe AI
                </a>{' '}
                ·{' '}
                <a href="/billing" style={{ color: 'var(--cos-brand-700)', fontWeight: 700, textDecoration: 'underline' }}>
                  Tickets
                </a>{' '}
                ·{' '}
                <a href="/status" style={{ color: 'var(--cos-brand-700)', fontWeight: 700, textDecoration: 'underline' }}>
                  Status
                </a>
              </div>
            </div>
            {footerNote ? (
              <p style={{ margin: 0, fontSize: 12, color: 'var(--cos-text-secondary)', padding: '0 4px' }}>{footerNote}</p>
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
                <span>Modules ({ALL_MODULE_LINKS.length})</span>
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
                    width: 'min(520px, 94vw)',
                    maxHeight: '72vh',
                    overflowY: 'auto',
                    zIndex: 70,
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                    gap: 6,
                    padding: 12,
                    boxShadow: '0 16px 36px rgba(16, 27, 53, 0.18)',
                  }}
                >
                  {ALL_MODULE_LINKS.map((mod) => (
                    <a
                      key={mod.href}
                      href={mod.href}
                      className="cos-btn cos-btn-ghost"
                      style={{
                        justifyContent: 'flex-start',
                        minHeight: 40,
                        borderRadius: 8,
                        fontSize: 12.5,
                        padding: '0 10px',
                        gap: 8,
                      }}
                    >
                      <span style={{ color: '#6d5ef8', display: 'inline-flex' }}>{mod.icon}</span>
                      <span>{mod.label}</span>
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

              <a
                href="/help"
                className="so-bell-btn cos-focusable"
                aria-label="Help, notifications and knowledge base"
              >
                <Bell size={18} aria-hidden="true" />
                <span
                  className="so-bell-dot"
                  aria-hidden="true"
                  style={{ minWidth: 10, width: 10, height: 10, top: 8, right: 8, padding: 0 }}
                />
              </a>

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
                flexDirection: 'column',
                gap: 2,
                padding: '6px 6px',
                fontSize: 11,
                lineHeight: 1.1,
                minWidth: 0,
                color: active ? 'var(--cos-brand-700)' : 'var(--cos-text-primary)',
                fontWeight: active ? 800 : 600,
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
