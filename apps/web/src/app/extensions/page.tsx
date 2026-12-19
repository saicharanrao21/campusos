'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  Building2,
  CalendarClock,
  ClipboardList,
  Copy,
  Shield,
  ShoppingCart,
} from 'lucide-react';
import { formatInrFromPaise, type SupportedLocale } from '@campusos/contracts';
import {
  AppShell,
  Button,
  DataTable,
  EmptyState,
  ErrorRecoveryPanel,
  HeroBanner,
  PageHeader,
  StatusBadge,
  ToastLiveRegion,
  type DataColumn,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';
import { WEB_TRANSLATIONS } from '../../lib/i18n';

interface SchoolGroupRow { id: string; code: string; name: string; description: string | null; status: string }
interface RoleRow { id: string; name: string; isSystem: boolean; isCustom: boolean; scopeLevel: string; description: string; permissions: string[] }
interface MembershipRow { id: string; userId: string; displayName: string; email: string; roleId: string; status: string }
interface PtmRow { id: string; slotStart: string; slotEnd: string; mode: string; status: string; notes: string | null }
interface SurveyRow { id: string; title: string; targetAudience: string; status: string }
interface JobRow { id: string; title: string; department: string; openings: number; status: string }
interface ApplicantRow { id: string; fullName: string; email: string; stage: string; offerSalaryPaise: number | null }
interface PrRow { id: string; requisitionNumber: string; department: string; estimatedTotalPaise: number; status: string }
interface PoRow { id: string; poNumber: string; vendorName: string; totalAmountPaise: number; status: string }
interface GrnRow { id: string; grnNumber: string; inspectionStatus: string }
interface SchoolOption { id: string; code: string; name: string }

const ASSIGNABLE_PERMISSIONS = [
  'students:read',
  'students:write',
  'admissions:manage',
  'academics:attendance:mark',
  'academics:timetable:manage',
  'exams:marks:entry',
  'exams:publish',
  'finance:collection:record',
  'finance:ledger:read',
  'hr:staff:manage',
  'transport:trips:monitor',
  'operations:manage',
  'operations:library:manage',
  'operations:facilities:book',
  'communication:send',
  'lms:courses:manage',
  'analytics:read',
  'audit:read',
];

export default function ExtensionsPage() {
  const [tab, setTab] = useState('roles');
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [hasToken, setHasToken] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [schoolId, setSchoolId] = useState('');
  const [currentUserId, setCurrentUserId] = useState('');

  const [groups, setGroups] = useState<SchoolGroupRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [members, setMembers] = useState<MembershipRow[]>([]);
  const [ptms, setPtms] = useState<PtmRow[]>([]);
  const [surveys, setSurveys] = useState<SurveyRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [applicants, setApplicants] = useState<ApplicantRow[]>([]);
  const [prs, setPrs] = useState<PrRow[]>([]);
  const [pos, setPos] = useState<PoRow[]>([]);
  const [grns, setGrns] = useState<GrnRow[]>([]);

  const [grpCode, setGrpCode] = useState('');
  const [grpName, setGrpName] = useState('');
  const [cloneName, setCloneName] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState('ROLE-021');
  const [newRoleName, setNewRoleName] = useState('');
  const [newRolePerms, setNewRolePerms] = useState<string[]>(['students:read', 'operations:manage']);
  const [assignMemberId, setAssignMemberId] = useState('');
  const [assignRoleId, setAssignRoleId] = useState('ROLE-021');

  const [ptmSlot, setPtmSlot] = useState('2026-12-22T10:00');
  const [ptmNotes, setPtmNotes] = useState('Term 1 progress review');
  const [surveyTitle, setSurveyTitle] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [appName, setAppName] = useState('');
  const [appEmail, setAppEmail] = useState('');
  const [selectedJobId, setSelectedJobId] = useState('');
  const [prDept, setPrDept] = useState('Science Lab');
  const [prItemName, setPrItemName] = useState('Lab Microscope');
  const [prItemRupees, setPrItemRupees] = useState('8500');
  const [poVendor, setPoVendor] = useState('LabTech India');

  const t = WEB_TRANSLATIONS[locale];
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadAll = useCallback(async () => {
    if (!getStoredTokens().accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    setError(null);
    const [me, hier, grp, rl, mem, ptm, srv, rec, proc] = await Promise.allSettled([
      apiFetch<{ userId: string }>('/auth/me'),
      apiFetch<{ schools: SchoolOption[] }>('/tenancy/hierarchy'),
      apiFetch<SchoolGroupRow[]>('/extensions/school-groups'),
      apiFetch<RoleRow[]>('/extensions/roles'),
      apiFetch<MembershipRow[]>('/extensions/memberships'),
      apiFetch<PtmRow[]>('/extensions/ptm'),
      apiFetch<{ surveys: SurveyRow[] }>('/extensions/surveys'),
      apiFetch<{ jobs: JobRow[]; applicants: ApplicantRow[] }>('/extensions/recruitment'),
      apiFetch<{ requisitions: PrRow[]; orders: PoRow[]; grns: GrnRow[] }>('/extensions/procurement'),
    ]);

    if (me.status === 'fulfilled') setCurrentUserId(me.value.userId);
    if (hier.status === 'fulfilled') {
      setSchools(hier.value.schools);
      if (hier.value.schools[0] && !schoolId) setSchoolId(hier.value.schools[0].id);
    }
    if (grp.status === 'fulfilled') setGroups(grp.value);
    if (rl.status === 'fulfilled') setRoles(rl.value);
    if (mem.status === 'fulfilled') {
      setMembers(mem.value);
      if (mem.value[0] && !assignMemberId) setAssignMemberId(mem.value[0].id);
    }
    if (ptm.status === 'fulfilled') setPtms(ptm.value);
    if (srv.status === 'fulfilled') setSurveys(srv.value.surveys ?? []);
    if (rec.status === 'fulfilled') {
      setJobs(rec.value.jobs ?? []);
      setApplicants(rec.value.applicants ?? []);
      if (rec.value.jobs[0] && !selectedJobId) setSelectedJobId(rec.value.jobs[0].id);
    }
    if (proc.status === 'fulfilled') {
      setPrs(proc.value.requisitions ?? []);
      setPos(proc.value.orders ?? []);
      setGrns(proc.value.grns ?? []);
    }
  }, [assignMemberId, schoolId, selectedJobId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const roleCols: DataColumn<RoleRow>[] = [
    { key: 'id', header: 'ID', render: (r) => <code>{r.id}</code> },
    { key: 'name', header: 'Role Name', render: (r) => <strong>{r.name}</strong> },
    { key: 'scope', header: 'Scope', render: (r) => <StatusBadge label={r.scopeLevel} tone={r.isCustom ? 'warning' : 'neutral'} /> },
    { key: 'perms', header: 'Permissions', render: (r) => String(r.permissions.length) },
    { key: 'desc', header: 'Responsibility', render: (r) => r.description || '—' },
  ];

  const groupCols: DataColumn<SchoolGroupRow>[] = [
    { key: 'code', header: 'Code', render: (r) => <code>{r.code}</code> },
    { key: 'name', header: 'School Group', render: (r) => <strong>{r.name}</strong> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge label={r.status} tone="success" /> },
  ];

  const prCols: DataColumn<PrRow>[] = [
    { key: 'num', header: 'PR #', render: (r) => <code>{r.requisitionNumber}</code> },
    { key: 'dept', header: 'Department', render: (r) => r.department },
    { key: 'amt', header: 'Estimate', render: (r) => formatInrFromPaise(r.estimatedTotalPaise) },
    { key: 'st', header: 'Status', render: (r) => <StatusBadge label={r.status} tone={r.status === 'approved' ? 'success' : 'warning'} /> },
    {
      key: 'act',
      header: 'Action',
      render: (r) =>
        r.status === 'pending' ? (
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                await apiFetch(`/extensions/procurement/requisitions/${r.id}/approve`, { method: 'POST' });
                notify(`Approved ${r.requisitionNumber}`);
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Approval failed');
              }
            }}
          >
            Approve
          </Button>
        ) : (
          <Button
            variant="secondary"
            onClick={async () => {
              if (!schoolId) return;
              try {
                await apiFetch('/extensions/procurement/orders', {
                  method: 'POST',
                  body: JSON.stringify({
                    schoolId,
                    requisitionId: r.id,
                    vendorName: poVendor.trim() || 'Verified Vendor',
                    items: [{ name: r.department, qty: 1, unitPaise: r.estimatedTotalPaise }],
                  }),
                });
                notify(`PO issued from ${r.requisitionNumber}`);
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'PO issuance failed');
              }
            }}
          >
            Issue PO
          </Button>
        ),
    },
  ];

  const poCols: DataColumn<PoRow>[] = [
    { key: 'num', header: 'PO #', render: (r) => <code>{r.poNumber}</code> },
    { key: 'vendor', header: 'Vendor', render: (r) => <strong>{r.vendorName}</strong> },
    { key: 'amt', header: 'Total', render: (r) => formatInrFromPaise(r.totalAmountPaise) },
    { key: 'st', header: 'Status', render: (r) => <StatusBadge label={r.status} tone={r.status === 'received' ? 'success' : 'neutral'} /> },
    {
      key: 'grn',
      header: 'Goods Receipt',
      render: (r) =>
        r.status !== 'received' ? (
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                await apiFetch('/extensions/procurement/grn', {
                  method: 'POST',
                  body: JSON.stringify({ purchaseOrderId: r.id, receivedItems: [{ name: 'PO Items', receivedQty: 1 }] }),
                });
                notify(`GRN recorded for ${r.poNumber}`);
                await loadAll();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'GRN failed');
              }
            }}
          >
            Record GRN
          </Button>
        ) : (
          <span style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>Received</span>
        ),
    },
  ];

  const grnCols: DataColumn<GrnRow>[] = [
    { key: 'num', header: 'GRN #', render: (r) => <code>{r.grnNumber}</code> },
    { key: 'st', header: 'Inspection', render: (r) => <StatusBadge label={r.inspectionStatus} tone="success" /> },
  ];

  return (
    <AppShell
      workspaceLabel="GROUPS, ROLES & WORKFLOWS"
      contextBanner="34 SYSTEM ROLES + CUSTOM RBAC · SCHOOL GROUPS · PTM · SURVEYS · RECRUITMENT · PR/PO/GRN"
      breadcrumbs={[{ label: 'Hub', href: '/' }, { label: 'Extensions Console' }]}
      navItems={[
        { id: 'roles', label: 'Roles & Custom RBAC', icon: <Shield size={18} aria-hidden="true" /> },
        { id: 'groups', label: 'School Groups', icon: <Building2 size={18} aria-hidden="true" /> },
        { id: 'ptm', label: 'PTM Appointments', icon: <CalendarClock size={18} aria-hidden="true" /> },
        { id: 'surveys', label: 'Surveys & Feedback', icon: <ClipboardList size={18} aria-hidden="true" /> },
        { id: 'recruitment', label: 'HR Recruitment', icon: <Briefcase size={18} aria-hidden="true" /> },
        { id: 'procurement', label: 'Procurement (PR/PO/GRN)', icon: <ShoppingCart size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="CampusOS Organization & Operations Extensions"
      headerSubtitle="Create/clone custom roles, assign memberships, manage school groups, PTM, surveys, hiring, and PR/PO/GRN."
      headerActions={
        <>
          {(['en', 'te', 'hi'] as const).map((loc) => (
            <button key={loc} type="button" onClick={() => setLocale(loc)} className={`cos-btn ${locale === loc ? 'cos-btn-primary' : 'cos-btn-secondary'}`}>
              {loc === 'en' ? 'EN' : loc === 'te' ? 'తెలుగు' : 'हिन्दी'}
            </button>
          ))}
          <Link href="/workspaces" className="cos-btn cos-btn-secondary">{t.workspacesTitle}</Link>
          <Link href="/super-admin" className="cos-btn cos-btn-secondary">Super Admin</Link>
          <Link href="/" className="cos-btn cos-btn-primary">All surfaces</Link>
        </>
      }
    >
      <ToastLiveRegion message={toast} />
      <div style={{ display: 'grid', gap: 16 }}>
        <HeroBanner
          greeting="Extended Governance & Operations"
          subtitle="Live PostgreSQL RLS-backed extensions preserving all 193 existing tables + 13 additive Phase 20 tables (206 domain tables total)."
          rightTitle="Roles Active"
          rightValue={`${roles.length || 34} Profiles`}
        />

        {!hasToken ? (
          <EmptyState
            title="Sign in to manage extended modules"
            description="Authenticate with an organization owner, school admin, or operational role at /login."
            action={<Link href="/login" className="cos-btn cos-btn-primary">Go to Sign In</Link>}
          />
        ) : null}

        {error ? <ErrorRecoveryPanel message={error} onRetry={() => setError(null)} /> : null}

        {hasToken && tab === 'roles' ? (
          <div style={{ display: 'grid', gap: 16 }}>
            <section className="cos-card" aria-label="Create custom role with permissions">
              <PageHeader title="Create Custom Role (Granular Permissions)" subtitle="platform:* permissions are automatically blocked for non-platform admins." />
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
                <input aria-label="New custom role name" value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} placeholder="e.g. Lab Safety Officer" style={{ minHeight: 48, minWidth: 240, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                <Button
                  onClick={async () => {
                    if (!newRoleName.trim()) return;
                    try {
                      await apiFetch('/extensions/roles', {
                        method: 'POST',
                        body: JSON.stringify({ name: newRoleName.trim(), permissions: newRolePerms, scopeLevel: 'school' }),
                      });
                      setNewRoleName('');
                      notify('Custom role created & audited');
                      await loadAll();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Unable to create custom role');
                    }
                  }}
                >
                  Create Custom Role
                </Button>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {ASSIGNABLE_PERMISSIONS.map((perm) => {
                  const checked = newRolePerms.includes(perm);
                  return (
                    <label key={perm} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 10px', border: '1px solid var(--cos-border)', borderRadius: 999, fontSize: 12.5, background: checked ? 'var(--cos-brand-100)' : 'var(--cos-surface)' }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setNewRolePerms((prev) =>
                            prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
                          )
                        }
                      />
                      <code>{perm}</code>
                    </label>
                  );
                })}
              </div>
            </section>

            <section className="cos-card" aria-label="Assign role to member">
              <PageHeader title="Duplicate Role & Assign Membership" subtitle="Audit-logged assignment protecting ROLE-001 escalation." />
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                <select aria-label="Source role to duplicate" value={selectedRoleId} onChange={(e) => setSelectedRoleId(e.target.value)} style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}>
                  {roles.map((r) => <option key={r.id} value={r.id}>{r.id} · {r.name}</option>)}
                </select>
                <input aria-label="Custom role clone name" placeholder="New clone name" value={cloneName} onChange={(e) => setCloneName(e.target.value)} style={{ minHeight: 48, minWidth: 200, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await apiFetch(`/extensions/roles/${selectedRoleId}/duplicate`, { method: 'POST', body: JSON.stringify({ name: cloneName }) });
                      setCloneName('');
                      notify('Role cloned and audited');
                      await loadAll();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Unable to duplicate role');
                    }
                  }}
                >
                  <Copy size={16} aria-hidden="true" /> Duplicate Role
                </Button>
              </div>
              {members.length > 0 ? (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                  <select aria-label="Member to reassign" value={assignMemberId} onChange={(e) => setAssignMemberId(e.target.value)} style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}>
                    {members.map((m) => <option key={m.id} value={m.id}>{m.displayName} ({m.roleId})</option>)}
                  </select>
                  <select aria-label="Target role ID" value={assignRoleId} onChange={(e) => setAssignRoleId(e.target.value)} style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}>
                    {roles.filter((r) => r.id !== 'ROLE-001').map((r) => <option key={r.id} value={r.id}>{r.id} · {r.name}</option>)}
                  </select>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await apiFetch(`/extensions/memberships/${assignMemberId}/role`, { method: 'PATCH', body: JSON.stringify({ roleId: assignRoleId }) });
                        notify(`Assigned ${assignRoleId}`);
                        await loadAll();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Assignment failed');
                      }
                    }}
                  >
                    Assign Role
                  </Button>
                </div>
              ) : null}
              <DataTable caption="Role profiles" columns={roleCols} rows={roles} />
            </section>
          </div>
        ) : null}

        {hasToken && tab === 'groups' ? (
          <section className="cos-card" aria-label="School groups">
            <PageHeader title="School Groups Hierarchy" subtitle="Group multiple schools and campuses under one educational trust." />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <input aria-label="Group code" placeholder="Code (e.g. TG-NORTH)" value={grpCode} onChange={(e) => setGrpCode(e.target.value)} style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input aria-label="Group name" placeholder="Group name" value={grpName} onChange={(e) => setGrpName(e.target.value)} style={{ minHeight: 48, minWidth: 240, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <Button
                onClick={async () => {
                  try {
                    await apiFetch('/extensions/school-groups', { method: 'POST', body: JSON.stringify({ code: grpCode, name: grpName }) });
                    setGrpCode('');
                    setGrpName('');
                    notify('School group created');
                    await loadAll();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to create group');
                  }
                }}
              >
                Create Group
              </Button>
            </div>
            <DataTable caption="School groups" columns={groupCols} rows={groups} />
          </section>
        ) : null}

        {hasToken && tab === 'ptm' ? (
          <section className="cos-card" aria-label="PTM appointments">
            <PageHeader title="Parent-Teacher Meeting (PTM) Slots" subtitle="Schedule, reschedule, and mark meetings completed." />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <input aria-label="PTM slot start" type="datetime-local" value={ptmSlot} onChange={(e) => setPtmSlot(e.target.value)} style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input aria-label="PTM notes" value={ptmNotes} onChange={(e) => setPtmNotes(e.target.value)} placeholder="Meeting notes" style={{ minHeight: 48, minWidth: 220, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <Button
                onClick={async () => {
                  if (!schoolId || !currentUserId) return;
                  const start = new Date(ptmSlot);
                  const end = new Date(start.getTime() + 15 * 60_000);
                  try {
                    await apiFetch('/extensions/ptm', {
                      method: 'POST',
                      body: JSON.stringify({
                        schoolId,
                        studentId: currentUserId,
                        guardianUserId: currentUserId,
                        teacherUserId: currentUserId,
                        slotStartIso: start.toISOString(),
                        slotEndIso: end.toISOString(),
                        notes: ptmNotes,
                      }),
                    });
                    notify('PTM slot scheduled');
                    await loadAll();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'PTM scheduling failed');
                  }
                }}
              >
                Schedule PTM Slot
              </Button>
            </div>
            <DataTable
              caption="PTM appointments"
              columns={[
                { key: 'slot', header: 'Slot Start', render: (r: PtmRow) => new Date(r.slotStart).toLocaleString() },
                { key: 'mode', header: 'Mode', render: (r: PtmRow) => r.mode },
                { key: 'status', header: 'Status', render: (r: PtmRow) => <StatusBadge label={r.status} tone={r.status === 'completed' ? 'success' : 'neutral'} /> },
                { key: 'notes', header: 'Notes', render: (r: PtmRow) => r.notes || '—' },
                {
                  key: 'act',
                  header: 'Action',
                  render: (r: PtmRow) =>
                    r.status === 'scheduled' ? (
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          try {
                            await apiFetch(`/extensions/ptm/${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'completed' }) });
                            notify('PTM marked completed');
                            await loadAll();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Update failed');
                          }
                        }}
                      >
                        Mark Complete
                      </Button>
                    ) : (
                      <span>—</span>
                    ),
                },
              ]}
              rows={ptms}
              emptyTitle="No PTM appointments scheduled yet"
            />
          </section>
        ) : null}

        {hasToken && tab === 'surveys' ? (
          <section className="cos-card" aria-label="Surveys and feedback">
            <PageHeader title="School Surveys & Feedback" subtitle="Collect structured parent, student, and staff feedback." />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <input aria-label="Survey title" placeholder="Survey title" value={surveyTitle} onChange={(e) => setSurveyTitle(e.target.value)} style={{ minHeight: 48, minWidth: 260, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <Button
                onClick={async () => {
                  if (!schoolId || !surveyTitle.trim()) return;
                  try {
                    await apiFetch('/extensions/surveys', {
                      method: 'POST',
                      body: JSON.stringify({
                        schoolId,
                        title: surveyTitle,
                        questions: [{ id: 'q1', prompt: 'Overall satisfaction (1-5)', kind: 'rating' }],
                      }),
                    });
                    setSurveyTitle('');
                    notify('Survey published');
                    await loadAll();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to publish survey');
                  }
                }}
              >
                Publish Survey
              </Button>
            </div>
            <DataTable
              caption="Surveys"
              columns={[
                { key: 'title', header: 'Title', render: (r: SurveyRow) => <strong>{r.title}</strong> },
                { key: 'aud', header: 'Audience', render: (r: SurveyRow) => r.targetAudience },
                { key: 'st', header: 'Status', render: (r: SurveyRow) => <StatusBadge label={r.status} tone="success" /> },
                {
                  key: 'resp',
                  header: 'Quick Respond',
                  render: (r: SurveyRow) => (
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        try {
                          await apiFetch(`/extensions/surveys/${r.id}/responses`, { method: 'POST', body: JSON.stringify({ answers: { q1: 5 } }) });
                          notify('Submitted 5/5 feedback');
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Already responded or failed');
                        }
                      }}
                    >
                      Submit 5/5
                    </Button>
                  ),
                },
              ]}
              rows={surveys}
            />
          </section>
        ) : null}

        {hasToken && tab === 'recruitment' ? (
          <section className="cos-card" aria-label="HR recruitment">
            <PageHeader title="HR Recruitment Pipeline" subtitle="Job postings, applicants, interview notes, and offer salary tracking." />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <input aria-label="Job posting title" placeholder="Role title (e.g. TGT Physics)" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} style={{ minHeight: 48, minWidth: 220, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <Button
                onClick={async () => {
                  if (!schoolId || !jobTitle.trim()) return;
                  try {
                    await apiFetch('/extensions/recruitment/jobs', { method: 'POST', body: JSON.stringify({ schoolId, title: jobTitle, openings: 1 }) });
                    setJobTitle('');
                    notify('Job posting created');
                    await loadAll();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to post job');
                  }
                }}
              >
                Create Opening
              </Button>
              {jobs.length > 0 ? (
                <>
                  <select aria-label="Select job posting" value={selectedJobId} onChange={(e) => setSelectedJobId(e.target.value)} style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}>
                    {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
                  </select>
                  <input aria-label="Applicant name" value={appName} onChange={(e) => setAppName(e.target.value)} placeholder="Candidate name" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                  <input aria-label="Applicant email" value={appEmail} onChange={(e) => setAppEmail(e.target.value)} placeholder="email@example.com" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      if (!selectedJobId || !appName.trim() || !appEmail.trim()) return;
                      try {
                        await apiFetch('/extensions/recruitment/applicants', {
                          method: 'POST',
                          body: JSON.stringify({ jobPostingId: selectedJobId, fullName: appName, email: appEmail }),
                        });
                        setAppName('');
                        setAppEmail('');
                        notify('Applicant added');
                        await loadAll();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Failed to add applicant');
                      }
                    }}
                  >
                    Add Applicant
                  </Button>
                </>
              ) : null}
            </div>
            <DataTable
              caption="Job postings"
              columns={[
                { key: 'title', header: 'Title', render: (r: JobRow) => <strong>{r.title}</strong> },
                { key: 'dept', header: 'Department', render: (r: JobRow) => r.department },
                { key: 'open', header: 'Openings', render: (r: JobRow) => String(r.openings) },
                { key: 'st', header: 'Status', render: (r: JobRow) => <StatusBadge label={r.status} tone="success" /> },
              ]}
              rows={jobs}
            />
            <div style={{ marginTop: 14 }}>
              <DataTable
                caption="Applicants"
                columns={[
                  { key: 'name', header: 'Candidate', render: (r: ApplicantRow) => <strong>{r.fullName}</strong> },
                  { key: 'email', header: 'Email', render: (r: ApplicantRow) => r.email },
                  { key: 'stage', header: 'Stage', render: (r: ApplicantRow) => <StatusBadge label={r.stage} tone={r.stage === 'offered' ? 'success' : 'neutral'} /> },
                  { key: 'offer', header: 'Offer', render: (r: ApplicantRow) => (r.offerSalaryPaise ? formatInrFromPaise(r.offerSalaryPaise) : '—') },
                  {
                    key: 'act',
                    header: 'Advance',
                    render: (r: ApplicantRow) =>
                      r.stage !== 'offered' ? (
                        <Button
                          variant="secondary"
                          onClick={async () => {
                            try {
                              await apiFetch(`/extensions/recruitment/applicants/${r.id}`, { method: 'PATCH', body: JSON.stringify({ stage: 'offered', offerSalaryPaise: 4200000 }) });
                              notify(`Extended offer to ${r.fullName}`);
                              await loadAll();
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Update failed');
                            }
                          }}
                        >
                          Extend Offer
                        </Button>
                      ) : (
                        <span>Offered</span>
                      ),
                  },
                ]}
                rows={applicants}
              />
            </div>
          </section>
        ) : null}

        {hasToken && tab === 'procurement' ? (
          <section className="cos-card" aria-label="Procurement PR PO GRN">
            <PageHeader title="Procurement: Requisitions → Purchase Orders → GRN" subtitle="Integer paise estimates with approval audit before PO issuance and goods receipt." />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <select aria-label="School" value={schoolId} onChange={(e) => setSchoolId(e.target.value)} style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}>
                {schools.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
              </select>
              <input aria-label="Department" value={prDept} onChange={(e) => setPrDept(e.target.value)} placeholder="Department" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input aria-label="Item name" value={prItemName} onChange={(e) => setPrItemName(e.target.value)} placeholder="Item" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input aria-label="Unit price INR" type="number" value={prItemRupees} onChange={(e) => setPrItemRupees(e.target.value)} placeholder="INR" style={{ minHeight: 48, width: 120, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input aria-label="Vendor name for PO" value={poVendor} onChange={(e) => setPoVendor(e.target.value)} placeholder="PO Vendor" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <Button
                onClick={async () => {
                  if (!schoolId) return;
                  try {
                    await apiFetch('/extensions/procurement/requisitions', {
                      method: 'POST',
                      body: JSON.stringify({
                        schoolId,
                        department: prDept,
                        items: [{ name: prItemName, qty: 1, unitPaise: Math.max(100, Number(prItemRupees || 0) * 100) }],
                      }),
                    });
                    notify('Purchase requisition raised');
                    await loadAll();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to create PR');
                  }
                }}
              >
                Raise PR
              </Button>
            </div>
            <DataTable caption="Purchase requisitions" columns={prCols} rows={prs} />
            <div style={{ marginTop: 14 }}><DataTable caption="Purchase orders" columns={poCols} rows={pos} /></div>
            <div style={{ marginTop: 14 }}><DataTable caption="Goods received notes" columns={grnCols} rows={grns} /></div>
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
