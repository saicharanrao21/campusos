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
import { formatInrFromPaise } from '@campusos/contracts';
import {
  AppShell,
  Button,
  DataTable,
  EmptyState,
  ErrorRecoveryPanel,
  HeroBanner,
  PageHeader,
  RuleNote,
  StatusBadge,
  ToastLiveRegion,
  type DataColumn,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface SchoolGroupRow { id: string; code: string; name: string; description: string | null; status: string }
interface RoleRow { id: string; name: string; isSystem: boolean; isCustom: boolean; scopeLevel: string; description: string; permissions: string[] }
interface PtmRow { id: string; slotStart: string; slotEnd: string; mode: string; status: string; notes: string | null }
interface SurveyRow { id: string; title: string; targetAudience: string; status: string }
interface JobRow { id: string; title: string; department: string; openings: number; status: string }
interface ApplicantRow { id: string; fullName: string; email: string; stage: string; offerSalaryPaise: number | null }
interface PrRow { id: string; requisitionNumber: string; department: string; estimatedTotalPaise: number; status: string }
interface PoRow { id: string; poNumber: string; vendorName: string; totalAmountPaise: number; status: string }
interface GrnRow { id: string; grnNumber: string; inspectionStatus: string }
interface SchoolOption { id: string; code: string; name: string }

export default function ExtensionsPage() {
  const [tab, setTab] = useState('roles');
  const [hasToken, setHasToken] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [schoolId, setSchoolId] = useState('');

  const [groups, setGroups] = useState<SchoolGroupRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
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
  const [surveyTitle, setSurveyTitle] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [prDept, setPrDept] = useState('Science Lab');
  const [prItemName, setPrItemName] = useState('Lab Microscope');
  const [prItemRupees, setPrItemRupees] = useState('8500');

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
    const [hier, grp, rl, ptm, srv, rec, proc] = await Promise.allSettled([
      apiFetch<{ schools: SchoolOption[] }>('/tenancy/hierarchy'),
      apiFetch<SchoolGroupRow[]>('/extensions/school-groups'),
      apiFetch<RoleRow[]>('/extensions/roles'),
      apiFetch<PtmRow[]>('/extensions/ptm'),
      apiFetch<{ surveys: SurveyRow[] }>('/extensions/surveys'),
      apiFetch<{ jobs: JobRow[]; applicants: ApplicantRow[] }>('/extensions/recruitment'),
      apiFetch<{ requisitions: PrRow[]; orders: PoRow[]; grns: GrnRow[] }>('/extensions/procurement'),
    ]);

    if (hier.status === 'fulfilled') {
      setSchools(hier.value.schools);
      if (hier.value.schools[0] && !schoolId) setSchoolId(hier.value.schools[0].id);
    }
    if (grp.status === 'fulfilled') setGroups(grp.value);
    if (rl.status === 'fulfilled') setRoles(rl.value);
    if (ptm.status === 'fulfilled') setPtms(ptm.value);
    if (srv.status === 'fulfilled') setSurveys(srv.value.surveys ?? []);
    if (rec.status === 'fulfilled') {
      setJobs(rec.value.jobs ?? []);
      setApplicants(rec.value.applicants ?? []);
    }
    if (proc.status === 'fulfilled') {
      setPrs(proc.value.requisitions ?? []);
      setPos(proc.value.orders ?? []);
      setGrns(proc.value.grns ?? []);
    }
  }, [schoolId]);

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
          <span style={{ fontSize: 12, color: 'var(--cos-text-secondary)' }}>Approved</span>
        ),
    },
  ];

  const poCols: DataColumn<PoRow>[] = [
    { key: 'num', header: 'PO #', render: (r) => <code>{r.poNumber}</code> },
    { key: 'vendor', header: 'Vendor', render: (r) => <strong>{r.vendorName}</strong> },
    { key: 'amt', header: 'Total', render: (r) => formatInrFromPaise(r.totalAmountPaise) },
    { key: 'st', header: 'Status', render: (r) => <StatusBadge label={r.status} tone={r.status === 'received' ? 'success' : 'neutral'} /> },
  ];

  const grnCols: DataColumn<GrnRow>[] = [
    { key: 'num', header: 'GRN #', render: (r) => <code>{r.grnNumber}</code> },
    { key: 'st', header: 'Inspection', render: (r) => <StatusBadge label={r.inspectionStatus} tone="success" /> },
  ];

  return (
    <AppShell
      workspaceLabel="GROUPS, ROLES & WORKFLOWS"
      contextBanner="34 SYSTEM ROLES + CUSTOM CLONES · SCHOOL GROUPS · PTM · SURVEYS · RECRUITMENT · PR/PO/GRN"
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
      headerSubtitle="Manage 34 operational roles, custom role cloning, school groups, PTM, surveys, hiring, and procurement."
      headerActions={
        <>
          <Link href="/erp" className="cos-btn cos-btn-secondary">Admin ERP</Link>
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
          rightTitle="Roles Seeded"
          rightValue={`${roles.length || 34} Active`}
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
          <section className="cos-card" aria-label="Roles and custom RBAC">
            <PageHeader title="System & Custom Role Profiles (ROLE-001..ROLE-034)" subtitle="Clone any operational role into a tenant-scoped custom role without escalating to platform:* permissions." />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <select
                aria-label="Source role to duplicate"
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
                style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>{r.id} · {r.name}</option>
                ))}
              </select>
              <input
                aria-label="Custom role name"
                placeholder="New custom role name (e.g. Senior Warden)"
                value={cloneName}
                onChange={(e) => setCloneName(e.target.value)}
                style={{ minHeight: 48, minWidth: 260, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}
              />
              <Button
                onClick={async () => {
                  try {
                    await apiFetch(`/extensions/roles/${selectedRoleId}/duplicate`, {
                      method: 'POST',
                      body: JSON.stringify({ name: cloneName }),
                    });
                    setCloneName('');
                    notify('Custom role created and audited');
                    await loadAll();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Unable to duplicate role');
                  }
                }}
              >
                <Copy size={16} aria-hidden="true" /> Duplicate Role
              </Button>
            </div>
            <DataTable caption="Role profiles" columns={roleCols} rows={roles} />
          </section>
        ) : null}

        {hasToken && tab === 'groups' ? (
          <section className="cos-card" aria-label="School groups">
            <PageHeader title="School Groups Hierarchy" subtitle="Group multiple schools and campuses under one educational trust." />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <input
                aria-label="Group code"
                placeholder="Code (e.g. TG-NORTH)"
                value={grpCode}
                onChange={(e) => setGrpCode(e.target.value)}
                style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}
              />
              <input
                aria-label="Group name"
                placeholder="Group name"
                value={grpName}
                onChange={(e) => setGrpName(e.target.value)}
                style={{ minHeight: 48, minWidth: 240, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}
              />
              <Button
                onClick={async () => {
                  try {
                    await apiFetch('/extensions/school-groups', {
                      method: 'POST',
                      body: JSON.stringify({ code: grpCode, name: grpName }),
                    });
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
            <PageHeader title="Parent-Teacher Meeting (PTM) Slots" subtitle="Persisted scheduling across guardians, students, and teachers." />
            <RuleNote text="Use /extensions/ptm API from Parent & Teacher apps to schedule, reschedule, and mark meetings completed." />
            <DataTable
              caption="PTM appointments"
              columns={[
                { key: 'slot', header: 'Slot Start', render: (r: PtmRow) => new Date(r.slotStart).toLocaleString() },
                { key: 'mode', header: 'Mode', render: (r: PtmRow) => r.mode },
                { key: 'status', header: 'Status', render: (r: PtmRow) => <StatusBadge label={r.status} tone="neutral" /> },
                { key: 'notes', header: 'Notes', render: (r: PtmRow) => r.notes || '—' },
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
              <input
                aria-label="Survey title"
                placeholder="Survey title"
                value={surveyTitle}
                onChange={(e) => setSurveyTitle(e.target.value)}
                style={{ minHeight: 48, minWidth: 260, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}
              />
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
              ]}
              rows={surveys}
            />
          </section>
        ) : null}

        {hasToken && tab === 'recruitment' ? (
          <section className="cos-card" aria-label="HR recruitment">
            <PageHeader title="HR Recruitment Pipeline" subtitle="Job postings, applicants, interview notes, and offer salary tracking." />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <input
                aria-label="Job posting title"
                placeholder="Role title (e.g. TGT Physics)"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                style={{ minHeight: 48, minWidth: 260, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}
              />
              <Button
                onClick={async () => {
                  if (!schoolId || !jobTitle.trim()) return;
                  try {
                    await apiFetch('/extensions/recruitment/jobs', {
                      method: 'POST',
                      body: JSON.stringify({ schoolId, title: jobTitle, openings: 1 }),
                    });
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
              <select
                aria-label="School"
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }}
              >
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>{s.code} · {s.name}</option>
                ))}
              </select>
              <input aria-label="Department" value={prDept} onChange={(e) => setPrDept(e.target.value)} placeholder="Department" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input aria-label="Item name" value={prItemName} onChange={(e) => setPrItemName(e.target.value)} placeholder="Item" style={{ minHeight: 48, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
              <input aria-label="Unit price INR" type="number" value={prItemRupees} onChange={(e) => setPrItemRupees(e.target.value)} placeholder="INR" style={{ minHeight: 48, width: 120, borderRadius: 10, border: '1px solid var(--cos-border)', padding: '0 12px' }} />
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
