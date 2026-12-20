import React, { createContext, useContext, useEffect, useId, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Building,
  Building2,
  Bus,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  CreditCard,
  DatabaseBackup,
  FileSpreadsheet,
  Flag,
  GraduationCap,
  HelpCircle,
  Home,
  IndianRupee,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  Mail,
  Menu,
  Plug,
  PlusCircle,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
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

export type AppShellMode = 'school' | 'platform';

export interface AppShellProps {
  brandTitle?: string;
  workspaceLabel: string;
  contextBanner: string;
  shellMode?: AppShellMode;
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

export interface CampusOsSessionUser {
  userId: string;
  roleId: string;
  roleName: string;
  permissions: readonly string[];
  isPlatformRole: boolean;
  onSignOut?: () => void;
}

export const CampusOsSessionContext = createContext<CampusOsSessionUser | null>(null);

interface SidebarNavLink {
  href: string;
  label: string;
  tabId?: string;
  badge?: string;
  requiredAnyPermissions?: readonly string[];
  icon: React.ReactNode;
}

interface SidebarNavGroup {
  id: string;
  title: string;
  links: readonly SidebarNavLink[];
}

export const PLATFORM_NAV_GROUPS: readonly SidebarNavGroup[] = [
  {
    id: 'p-schools',
    title: 'Schools Management',
    links: [
      { href: '/super-admin', tabId: 'tenants', label: 'All Schools & Tenants', icon: <Building size={15} aria-hidden="true" /> },
      { href: '/super-admin?tab=onboard', tabId: 'onboard', label: 'Add / Onboard School', badge: '+', icon: <PlusCircle size={15} aria-hidden="true" /> },
      { href: '/extensions', label: 'School Groups & 39 Roles', icon: <Users size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 'p-subs',
    title: 'Subscriptions & Billing',
    links: [
      { href: '/super-admin?tab=plans', tabId: 'plans', label: 'Plans, Billing & Flags', icon: <Flag size={15} aria-hidden="true" /> },
      { href: '/billing', label: 'Commercial GST & Domains', icon: <CreditCard size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 'p-adapters',
    title: 'Adapters & System',
    links: [
      { href: '/super-admin?tab=integrations', tabId: 'integrations', label: 'Adapters & Gateways', badge: '19', icon: <SlidersHorizontal size={15} aria-hidden="true" /> },
      { href: '/super-admin?tab=dlq', tabId: 'dlq', label: 'Outbox & Dead-Letter', icon: <Activity size={15} aria-hidden="true" /> },
      { href: '/integrations', label: 'Biometric Edge & Tally', icon: <Plug size={15} aria-hidden="true" /> },
      { href: '/super-admin?tab=apps', tabId: 'apps', label: 'Apps Center (4 APKs)', icon: <Smartphone size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 'p-security',
    title: 'Support & Governance',
    links: [
      { href: '/super-admin?tab=tickets', tabId: 'tickets', label: 'Support Tickets SLA', icon: <LifeBuoy size={15} aria-hidden="true" /> },
      { href: '/super-admin?tab=security', tabId: 'security', label: 'Consented Support Grants', icon: <Shield size={15} aria-hidden="true" /> },
      { href: '/compliance', label: 'Compliance, KMS & DR', icon: <DatabaseBackup size={15} aria-hidden="true" /> },
      { href: '/security', label: 'Platform Security & Audit', icon: <ShieldCheck size={15} aria-hidden="true" /> },
      { href: '/status', label: 'Public Status Feed', icon: <Activity size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 'p-switch',
    title: 'Switch Portal',
    links: [
      { href: '/erp', label: 'Open School Admin ERP', badge: 'ERP', icon: <LayoutGrid size={15} aria-hidden="true" /> },
      { href: '/workspaces', label: '26 Role Workspaces', icon: <Users size={15} aria-hidden="true" /> },
    ],
  },
];

export const SCHOOL_ERP_NAV_GROUPS: readonly SidebarNavGroup[] = [
  {
    id: 's-dash',
    title: 'Dashboard',
    links: [
      { href: '/erp', label: 'Admin Dashboard', icon: <LayoutGrid size={15} aria-hidden="true" /> },
      { href: '/workspaces', label: 'Role Workspaces', badge: '26', icon: <Users size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 's-students',
    title: 'Students',
    links: [
      { href: '/admissions', label: 'Admissions CRM', requiredAnyPermissions: ['admissions:manage', 'admissions:assess', 'admissions:offer', 'admissions:report:read', 'org:manage'], icon: <UserPlus size={15} aria-hidden="true" /> },
      { href: '/students', label: 'Students 360 & Health', requiredAnyPermissions: ['students:read', 'students:health:read', 'students:gatepass:manage', 'family:children:read', 'student:self:read', 'org:manage'], icon: <Users size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 's-academics',
    title: 'Academics',
    links: [
      { href: '/setup', label: 'School Setup & Sessions', requiredAnyPermissions: ['school:setup:manage', 'campus:setup:manage', 'schools:manage', 'org:manage'], icon: <Settings size={15} aria-hidden="true" /> },
      { href: '/attendance', label: 'Attendance & Timetable', requiredAnyPermissions: ['academics:attendance:mark', 'academics:attendance:correct_approve', 'academics:timetable:manage', 'academics:leave:approve', 'principal:dashboard:read', 'org:manage'], icon: <CalendarClock size={15} aria-hidden="true" /> },
      { href: '/exams', label: 'Exams, CBT & Report Cards', requiredAnyPermissions: ['exams:schedule:manage', 'exams:marks:entry', 'exams:publish', 'exams:cbt:attempt', 'student:academics:read', 'principal:dashboard:read', 'org:manage'], icon: <GraduationCap size={15} aria-hidden="true" /> },
      { href: '/lms', label: 'LMS & Live Classes', requiredAnyPermissions: ['lms:courses:manage', 'lms:learn', 'student:homework:submit', 'academics:curriculum:manage', 'org:manage'], icon: <BookOpen size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 's-finance',
    title: 'Finance',
    links: [
      { href: '/finance', label: 'Fees, Collections & Ledger', requiredAnyPermissions: ['finance:structures:manage', 'finance:collection:record', 'finance:refund:approve', 'finance:ledger:read', 'family:fees:pay', 'org:manage'], icon: <IndianRupee size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 's-hr',
    title: 'HR & Staff',
    links: [
      { href: '/hr', label: 'Staff, Leave & Payroll', requiredAnyPermissions: ['hr:staff:manage', 'hr:attendance:manage', 'hr:leave:approve', 'hr:salary:read', 'hr:payroll:run', 'org:manage'], icon: <Users size={15} aria-hidden="true" /> },
      { href: '/extensions', label: 'Roles, PTM & Procurement', badge: '39', requiredAnyPermissions: ['roles:assign', 'org:manage', 'operations:manage', 'hr:staff:manage', 'communication:send', 'family:children:read'], icon: <Settings size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 's-ops',
    title: 'Campus Operations',
    links: [
      { href: '/transport', label: 'Transport & Live GPS', requiredAnyPermissions: ['transport:fleet:manage', 'transport:trips:monitor', 'transport:trip:run', 'family:transport:read', 'org:manage'], icon: <Bus size={15} aria-hidden="true" /> },
      { href: '/operations', label: 'Library, Hostel & Canteen', requiredAnyPermissions: ['operations:library:manage', 'operations:manage', 'operations:clinic:manage', 'operations:facilities:book', 'students:gatepass:manage', 'org:manage'], icon: <Wrench size={15} aria-hidden="true" /> },
      { href: '/communications', label: 'Communication Hub', requiredAnyPermissions: ['communication:send', 'communication:policy:manage', 'communication:ledger:read', 'communication:inbox:read', 'org:manage'], icon: <Mail size={15} aria-hidden="true" /> },
      { href: '/site', label: 'School Website CMS', requiredAnyPermissions: ['lms:courses:manage', 'schools:manage', 'org:manage'], icon: <Building2 size={15} aria-hidden="true" /> },
    ],
  },
  {
    id: 's-reports',
    title: 'Reports & Settings',
    links: [
      { href: '/analytics', label: 'Reports, BI & Safe AI', requiredAnyPermissions: ['analytics:read', 'analytics:reports:build', 'principal:dashboard:read', 'org:manage'], icon: <BarChart3 size={15} aria-hidden="true" /> },
      { href: '/migration', label: 'Import / Export Studio', requiredAnyPermissions: ['migration:manage', 'tenant:export:run', 'org:manage'], icon: <FileSpreadsheet size={15} aria-hidden="true" /> },
      { href: '/integrations', label: 'Biometrics & Tally', requiredAnyPermissions: ['integrations:manage', 'integrations:tally:manage', 'integrations:regulatory:export', 'org:manage'], icon: <Plug size={15} aria-hidden="true" /> },
      { href: '/compliance', label: 'DPDP, KMS & DR', requiredAnyPermissions: ['privacy:dsr:approve', 'privacy:legal_hold:manage', 'audit:read', 'ops:dr:run', 'org:manage'], icon: <DatabaseBackup size={15} aria-hidden="true" /> },
      { href: '/billing', label: 'Plan & GST Billing', requiredAnyPermissions: ['org:manage', 'schools:manage', 'finance:ledger:read'], icon: <CreditCard size={15} aria-hidden="true" /> },
      { href: '/security', label: 'Security, MFA & Audit', icon: <ShieldCheck size={15} aria-hidden="true" /> },
    ],
  },
];

const QUICK_SWITCHER_LINKS = [
  { href: '/', label: 'CampusOS Hub', icon: <Home size={15} aria-hidden="true" /> },
  { href: '/super-admin', label: 'Super Admin SaaS', icon: <ShieldCheck size={15} aria-hidden="true" /> },
  { href: '/erp', label: 'School Admin ERP', icon: <LayoutGrid size={15} aria-hidden="true" /> },
  { href: '/workspaces', label: '26 Role Workspaces', icon: <Users size={15} aria-hidden="true" /> },
  { href: '/extensions', label: '39 Roles & Groups', icon: <Settings size={15} aria-hidden="true" /> },
  { href: '/admissions', label: 'Admissions CRM', icon: <UserPlus size={15} aria-hidden="true" /> },
  { href: '/students', label: 'Students 360', icon: <Users size={15} aria-hidden="true" /> },
  { href: '/attendance', label: 'Attendance', icon: <CalendarClock size={15} aria-hidden="true" /> },
  { href: '/exams', label: 'Exams & HPC', icon: <GraduationCap size={15} aria-hidden="true" /> },
  { href: '/finance', label: 'Fees & Finance', icon: <IndianRupee size={15} aria-hidden="true" /> },
  { href: '/hr', label: 'HR & Payroll', icon: <Users size={15} aria-hidden="true" /> },
  { href: '/transport', label: 'Transport', icon: <Bus size={15} aria-hidden="true" /> },
  { href: '/operations', label: 'Campus Ops', icon: <Wrench size={15} aria-hidden="true" /> },
  { href: '/lms', label: 'LMS & Live', icon: <BookOpen size={15} aria-hidden="true" /> },
  { href: '/communications', label: 'Comm Hub', icon: <Mail size={15} aria-hidden="true" /> },
  { href: '/analytics', label: 'BI & Safe AI', icon: <BarChart3 size={15} aria-hidden="true" /> },
  { href: '/integrations', label: 'Integrations', icon: <Plug size={15} aria-hidden="true" /> },
  { href: '/compliance', label: 'Compliance & DR', icon: <DatabaseBackup size={15} aria-hidden="true" /> },
  { href: '/setup', label: 'School Setup', icon: <Settings size={15} aria-hidden="true" /> },
  { href: '/security', label: 'Security & Audit', icon: <ShieldCheck size={15} aria-hidden="true" /> },
  { href: '/portal', label: 'Parent Portal', icon: <Users size={15} aria-hidden="true" /> },
  { href: '/help', label: 'Help & KB', icon: <HelpCircle size={15} aria-hidden="true" /> },
];

export function AppShell({
  brandTitle = 'CampusOS',
  workspaceLabel,
  contextBanner,
  shellMode,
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
  const session = useContext(CampusOsSessionContext);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [moduleFilter, setModuleFilter] = useState('');
  const [currentPath, setCurrentPath] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setCurrentPath(window.location.pathname);
    }
  }, []);

  const resolvedMode: AppShellMode =
    shellMode ??
    (currentPath.startsWith('/super-admin') || workspaceLabel.toUpperCase().includes('SUPER ADMIN')
      ? 'platform'
      : 'school');

  const navGroups = resolvedMode === 'platform' ? PLATFORM_NAV_GROUPS : SCHOOL_ERP_NAV_GROUPS;

  const filteredGroups = useMemo(() => {
    const q = moduleFilter.trim().toLowerCase();
    return navGroups
      .map((g) => ({
        ...g,
        links: g.links.filter((l) => {
          if (q && !`${l.label} ${l.href} ${g.title}`.toLowerCase().includes(q)) return false;
          // Permission-filter School ERP links when signed in (UX layer; backend PermissionsGuard enforces security).
          if (
            session &&
            resolvedMode === 'school' &&
            !session.isPlatformRole &&
            l.requiredAnyPermissions &&
            l.requiredAnyPermissions.length > 0
          ) {
            return l.requiredAnyPermissions.some((p) => session.permissions.includes(p));
          }
          return true;
        }),
      }))
      .filter((g) => g.links.length > 0);
  }, [moduleFilter, navGroups, session, resolvedMode]);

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
                href={resolvedMode === 'platform' ? '/super-admin' : '/erp'}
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
                  <div style={{ fontSize: 10.5, letterSpacing: '0.06em', color: '#eef0ff', marginTop: 2 }}>
                    {resolvedMode === 'platform' ? 'SUPER ADMIN · SAAS' : workspaceLabel}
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

          <div style={{ padding: '0 12px', flexShrink: 0 }}>
            <input
              type="search"
              aria-label="Filter menu"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              placeholder={resolvedMode === 'platform' ? 'Filter schools, adapters…' : 'Filter ERP menu…'}
              style={{
                width: '100%',
                minHeight: 38,
                borderRadius: 10,
                border: '1px solid var(--cos-border)',
                padding: '0 10px',
                fontSize: 12.5,
                background: 'var(--cos-canvas)',
                color: 'var(--cos-text-primary)',
              }}
            />
          </div>

          <nav
            aria-label={resolvedMode === 'platform' ? 'Super Admin navigation' : 'School ERP navigation'}
            style={{ display: 'grid', gap: 6, padding: '0 10px 8px', flex: 1, minHeight: 0, overflowY: 'auto', alignContent: 'start' }}
          >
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
                      minHeight: 32,
                      border: 'none',
                      borderRadius: 8,
                      background: 'transparent',
                      cursor: 'pointer',
                      fontSize: 10.5,
                      fontWeight: 800,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      color: 'var(--cos-text-secondary)',
                      textAlign: 'left',
                    }}
                  >
                    <span>{group.title}</span>
                    {isOpen ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
                  </button>
                  {isOpen ? (
                    <div style={{ display: 'grid', gap: 2 }}>
                      {group.links.map((mod) => {
                        const isActiveTab =
                          resolvedMode === 'platform' &&
                          currentPath === '/super-admin' &&
                          Boolean(mod.tabId) &&
                          mod.tabId === activeNavId;
                        const isActiveRoute = !mod.tabId && currentPath === mod.href;
                        const isCurrent = isActiveTab || isActiveRoute;
                        const itemStyle: React.CSSProperties = {
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '8px 10px',
                          minHeight: 38,
                          borderRadius: 10,
                          border: 'none',
                          width: '100%',
                          textAlign: 'left',
                          cursor: 'pointer',
                          textDecoration: 'none',
                          fontSize: 13,
                          fontWeight: isCurrent ? 800 : 600,
                          background: isCurrent ? 'var(--cos-brand-100)' : 'transparent',
                          color: isCurrent ? 'var(--cos-brand-700)' : '#1f2937',
                        };
                        const inner = (
                          <>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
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
                                  fontSize: 10.5,
                                  borderRadius: 999,
                                  padding: '1px 7px',
                                  background: isCurrent ? 'var(--cos-brand-600)' : '#eef0ff',
                                  color: isCurrent ? '#ffffff' : 'var(--cos-brand-700)',
                                  fontWeight: 800,
                                  flexShrink: 0,
                                }}
                              >
                                {mod.badge}
                              </span>
                            ) : null}
                          </>
                        );
                        if (resolvedMode === 'platform' && currentPath === '/super-admin' && mod.tabId) {
                          return (
                            <button
                              key={mod.href}
                              type="button"
                              aria-current={isCurrent ? 'page' : undefined}
                              style={itemStyle}
                              onClick={() => {
                                onNavigate(mod.tabId!);
                                setMobileMenuOpen(false);
                              }}
                            >
                              {inner}
                            </button>
                          );
                        }
                        return (
                          <a
                            key={mod.href}
                            href={mod.href}
                            aria-current={isCurrent ? 'page' : undefined}
                            style={itemStyle}
                          >
                            {inner}
                          </a>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>

          <div
            style={{
              flexShrink: 0,
              display: 'grid',
              gap: 10,
              padding: '6px 12px 0',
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 12.5, color: 'var(--cos-brand-700)' }}>
                <HelpCircle size={15} aria-hidden="true" />
                <span>Portals &amp; Help</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--cos-text-secondary)', marginTop: 4, lineHeight: 1.6 }}>
                {!session || session.isPlatformRole ? (
                  <>
                    <a href={resolvedMode === 'platform' ? '/erp' : '/super-admin'} style={{ color: 'var(--cos-brand-700)', fontWeight: 700, textDecoration: 'underline' }}>
                      {resolvedMode === 'platform' ? 'School ERP' : 'Super Admin'}
                    </a>{' '}
                    ·{' '}
                  </>
                ) : null}
                <a href="/portal" style={{ color: 'var(--cos-brand-700)', fontWeight: 700, textDecoration: 'underline' }}>
                  Parent
                </a>{' '}
                ·{' '}
                <a href="/help" style={{ color: 'var(--cos-brand-700)', fontWeight: 700, textDecoration: 'underline' }}>
                  Help
                </a>{' '}
                ·{' '}
                {session ? (
                  <button
                    type="button"
                    onClick={() => session.onSignOut?.()}
                    style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--cos-brand-700)', fontWeight: 700, textDecoration: 'underline', fontSize: 12 }}
                  >
                    Sign Out
                  </button>
                ) : (
                  <a href="/login" style={{ color: 'var(--cos-brand-700)', fontWeight: 700, textDecoration: 'underline' }}>
                    Sign In
                  </a>
                )}
              </div>
            </div>
            {footerNote ? (
              <p style={{ margin: 0, fontSize: 11.5, color: 'var(--cos-text-secondary)', padding: '0 4px' }}>{footerNote}</p>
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
                <span>Quick Jump</span>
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
                    gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
                    gap: 6,
                    padding: 12,
                    boxShadow: '0 16px 36px rgba(16, 27, 53, 0.18)',
                  }}
                >
                  {QUICK_SWITCHER_LINKS.map((mod) => (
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

              {session ? (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <a
                    href="/security"
                    className="cos-btn cos-btn-ghost"
                    style={{ padding: '0 10px', fontSize: 12.5, background: '#f5f6ff', borderRadius: 999 }}
                  >
                    <UserCircle2 size={17} aria-hidden="true" />
                    <span>{session.roleName}</span>
                  </a>
                  <button
                    type="button"
                    className="cos-btn cos-btn-secondary"
                    style={{ minHeight: 38, padding: '0 12px', fontSize: 12.5 }}
                    onClick={() => session.onSignOut?.()}
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <a href="/login" className="cos-btn cos-btn-ghost" style={{ padding: '0 12px' }}>
                  <UserCircle2 size={18} aria-hidden="true" />
                  <span>Sign In</span>
                </a>
              )}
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
                marginBottom: 16,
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

            {navItems.length > 0 ? (
              <nav aria-label="Primary sections" className="cos-page-tabs">
                {navItems.map((item) => {
                  const active = item.id === activeNavId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className="cos-page-tab-btn"
                    >
                      <span style={{ display: 'inline-flex', color: active ? '#ffffff' : '#6d5ef8' }}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                      {item.badge ? (
                        <span
                          style={{
                            fontSize: 11,
                            borderRadius: 999,
                            padding: '1px 7px',
                            background: active ? 'rgba(255,255,255,0.22)' : '#eef0ff',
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
            ) : null}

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
