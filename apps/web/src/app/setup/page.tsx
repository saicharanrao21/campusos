'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Building, Calendar, Layers, ShieldCheck, Sliders } from 'lucide-react';
import {
  AppShell,
  Button,
  EmptyState,
  ErrorRecoveryPanel,
  KpiStrip,
  LoadingDashboardSkeleton,
  PageHeader,
  PermissionDeniedPanel,
  StatusBadge,
  ToastLiveRegion,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface SetupOverview {
  schools: { id: string; code: string; name: string }[];
  campuses: { id: string; schoolId: string; code: string; name: string }[];
  academicYears: { id: string; name: string; startDate: string; endDate: string; isActive: boolean }[];
  grades: { id: string; code: string; name: string }[];
  sections: { id: string; name: string; capacity: number; campusId: string; gradeId: string }[];
  buildings: { id: string; code: string; name: string; campusId: string }[];
  rooms: { id: string; code: string; name: string; roomType: string; capacity: number }[];
  subjects: { id: string; code: string; name: string; subjectType: string }[];
  houses: { id: string; name: string; colorHex: string }[];
  numberingRules: { id: string; entityKey: string; prefix: string; nextSequence: number; padDigits: number }[];
}

export default function SchoolSetupPage() {
  const [tab, setTab] = useState('calendar');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<SetupOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [selectedSchoolId, setSelectedSchoolId] = useState('');
  const [selectedCampusId, setSelectedCampusId] = useState('');

  // Form states
  const [ayName, setAyName] = useState('2026-27');
  const [ayStart, setAyStart] = useState('2026-06-01');
  const [ayEnd, setAyEnd] = useState('2027-04-30');
  const [gradeCode, setGradeCode] = useState('6');
  const [gradeName, setGradeName] = useState('Grade 6');
  const [sectionName, setSectionName] = useState('A');
  const [selectedAyId, setSelectedAyId] = useState('');
  const [selectedGradeId, setSelectedGradeId] = useState('');
  const [subjectCode, setSubjectCode] = useState('MATH');
  const [subjectName, setSubjectName] = useState('Mathematics');
  const [buildingCode, setBuildingCode] = useState('BLK-A');
  const [buildingName, setBuildingName] = useState('Main Academic Block');
  const [udiseCode, setUdiseCode] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadOverview = useCallback(async () => {
    if (!getStoredTokens().accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    setError(null);
    try {
      const res = await apiFetch<SetupOverview>('/setup/overview');
      setData(res);
      if (res.schools[0] && !selectedSchoolId) setSelectedSchoolId(res.schools[0].id);
      if (res.campuses[0] && !selectedCampusId) setSelectedCampusId(res.campuses[0].id);
      if (res.academicYears[0] && !selectedAyId) setSelectedAyId(res.academicYears[0].id);
      if (res.grades[0] && !selectedGradeId) setSelectedGradeId(res.grades[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load school setup');
    }
  }, [selectedAyId, selectedCampusId, selectedGradeId, selectedSchoolId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (!hasToken) {
    return (
      <main style={{ maxWidth: 680, margin: '40px auto', padding: '0 20px', display: 'grid', gap: 16 }}>
        <h1 style={{ margin: 0 }}>School Setup &amp; Academic Governance</h1>
        <EmptyState
          title="Authentication Required"
          description="Sign in as a School Admin or Campus Admin to configure academic years, grades, sections, rooms, subjects, and policies."
          action={<Link href="/login" className="cos-btn cos-btn-primary">Sign In</Link>}
        />
      </main>
    );
  }

  return (
    <>
      <AppShell
        workspaceLabel="SCHOOL SETUP STUDIO"
        contextBanner={`CAMPUSES: ${data?.campuses.length ?? 0} · ACADEMIC YEARS: ${data?.academicYears.length ?? 0}`}
        breadcrumbs={[
          { label: 'Hub', href: '/' },
          { label: 'ERP Dashboard', href: '/erp' },
          { label: 'School Setup' },
        ]}
        navItems={[
          { id: 'calendar', label: 'Academic Years & Profile', icon: <Calendar size={18} aria-hidden="true" /> },
          { id: 'classes', label: 'Grades & Sections', icon: <Layers size={18} aria-hidden="true" /> },
          { id: 'facilities', label: 'Buildings & Rooms', icon: <Building size={18} aria-hidden="true" /> },
          { id: 'subjects', label: 'Subjects & Curriculum', icon: <BookOpen size={18} aria-hidden="true" /> },
          { id: 'policies', label: 'Numbering & Policies', icon: <Sliders size={18} aria-hidden="true" /> },
        ]}
        activeNavId={tab}
        onNavigate={setTab}
        headerTitle="School Setup & Academic Structure"
        headerSubtitle="Database-backed academic years, campus-isolated sections & facilities, subjects, and numbering rules."
        headerActions={
          <Link href="/" className="cos-btn cos-btn-secondary">All surfaces</Link>
        }
      >
        {data ? (
          <div style={{ marginBottom: 16 }}>
            <KpiStrip
              items={[
                {
                  id: 'stp-ay',
                  label: 'Academic Years',
                  value: String(data.academicYears.length),
                  statusText: `${data.academicYears.filter((y) => y.isActive).length} active cycle(s)`,
                  tone: data.academicYears.some((y) => y.isActive) ? 'success' : 'warning',
                  icon: <Calendar size={18} aria-hidden="true" />,
                },
                {
                  id: 'stp-sec',
                  label: 'Grades & Sections',
                  value: `${data.grades.length} / ${data.sections.length}`,
                  statusText: `${data.campuses.length} campus(es)`,
                  tone: 'neutral',
                  icon: <Layers size={18} aria-hidden="true" />,
                },
                {
                  id: 'stp-fac',
                  label: 'Buildings & Rooms',
                  value: `${data.buildings.length} / ${data.rooms.length}`,
                  statusText: 'Facility capacity registry',
                  tone: 'neutral',
                  icon: <Building size={18} aria-hidden="true" />,
                },
                {
                  id: 'stp-sub',
                  label: 'Subjects & Policies',
                  value: `${data.subjects.length} / ${data.numberingRules.length}`,
                  statusText: 'UDISE+ & sequence rules',
                  tone: 'success',
                  icon: <ShieldCheck size={18} aria-hidden="true" />,
                },
              ]}
            />
          </div>
        ) : null}

        {error ? (
          error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="SCHOOL_ADMIN or CAMPUS_ADMIN" />
          ) : (
            <ErrorRecoveryPanel message={error} onRetry={() => void loadOverview()} />
          )
        ) : null}

        {hasToken && !data && !error ? <LoadingDashboardSkeleton /> : null}

        {tab === 'calendar' && data ? (
          <div className="cos-two-col">
            <form
              className="cos-card"
              style={{ display: 'grid', gap: 10 }}
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                try {
                  const created = await apiFetch<{ id: string }>('/setup/academic-years', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId: selectedSchoolId,
                      name: ayName,
                      startDate: ayStart,
                      endDate: ayEnd,
                      isActive: true,
                    }),
                  });
                  setSelectedAyId(created.id);
                  notify(`Created Academic Year ${ayName}`);
                  await loadOverview();
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Failed to create academic year');
                }
              }}
            >
              <h2 style={{ margin: 0 }}>Create Academic Year</h2>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>Academic Year Name</span>
                <input required value={ayName} onChange={(e) => setAyName(e.target.value)} className="cos-input" />
              </label>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>Start Date</span>
                <input type="date" required value={ayStart} onChange={(e) => setAyStart(e.target.value)} className="cos-input" />
              </label>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>End Date</span>
                <input type="date" required value={ayEnd} onChange={(e) => setAyEnd(e.target.value)} className="cos-input" />
              </label>
              <Button type="submit" variant="primary">Save Academic Year</Button>
            </form>

            <div style={{ display: 'grid', gap: 16 }}>
              <section className="cos-card" aria-label="Configured academic years">
                <PageHeader title="Academic Years" />
                {data.academicYears.map((y) => (
                  <div key={y.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--cos-line)' }}>
                    <strong>{y.name}</strong>
                    <StatusBadge label={y.isActive ? 'Active' : 'Inactive'} tone={y.isActive ? 'success' : 'neutral'} />
                  </div>
                ))}
              </section>

              <form
                className="cos-card"
                style={{ display: 'grid', gap: 10 }}
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/setup/school-profile', {
                    method: 'PUT',
                    body: JSON.stringify({
                      schoolId: selectedSchoolId,
                      udiseCode: udiseCode || null,
                      mediumOfInstruction: 'English',
                    }),
                  });
                  notify('Saved school affiliation profile');
                }}
              >
                <h3 style={{ margin: 0 }}>School Affiliation Profile</h3>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span>UDISE+ Code</span>
                  <input value={udiseCode} onChange={(e) => setUdiseCode(e.target.value)} className="cos-input" />
                </label>
                <Button type="submit" variant="secondary">Save Profile</Button>
              </form>
            </div>
          </div>
        ) : null}

        {tab === 'classes' && data ? (
          <div className="cos-two-col">
            <form
              className="cos-card"
              style={{ display: 'grid', gap: 10 }}
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const created = await apiFetch<{ id: string }>('/setup/grades', {
                    method: 'POST',
                    body: JSON.stringify({ schoolId: selectedSchoolId, code: gradeCode, name: gradeName, sortOrder: 6 }),
                  });
                  setSelectedGradeId(created.id);
                  notify(`Created Grade ${gradeName}`);
                  await loadOverview();
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Failed to create grade');
                }
              }}
            >
              <h2 style={{ margin: 0 }}>Add Grade / Class</h2>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>Grade Code</span>
                <input required value={gradeCode} onChange={(e) => setGradeCode(e.target.value)} className="cos-input" />
              </label>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>Grade Name</span>
                <input required value={gradeName} onChange={(e) => setGradeName(e.target.value)} className="cos-input" />
              </label>
              <Button type="submit" variant="primary">Create Grade</Button>
            </form>

            <form
              className="cos-card"
              style={{ display: 'grid', gap: 10 }}
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch('/setup/sections', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId: selectedSchoolId,
                      campusId: selectedCampusId,
                      academicYearId: selectedAyId,
                      gradeId: selectedGradeId,
                      name: sectionName,
                      capacity: 40,
                    }),
                  });
                  notify(`Created Section ${sectionName}`);
                  await loadOverview();
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Failed to create section');
                }
              }}
            >
              <h2 style={{ margin: 0 }}>Add Campus Section</h2>
              <label style={{ display: 'grid', gap: 4 }}>
                <span>Section Name</span>
                <input required value={sectionName} onChange={(e) => setSectionName(e.target.value)} className="cos-input" />
              </label>
              <Button type="submit" variant="primary">Create Section</Button>
              <div style={{ marginTop: 10 }}>
                <strong>Configured Sections ({data.sections.length})</strong>
                <ul>
                  {data.sections.map((s) => (
                    <li key={s.id}>Section {s.name} · Capacity {s.capacity}</li>
                  ))}
                </ul>
              </div>
            </form>
          </div>
        ) : null}

        {tab === 'facilities' && data ? (
          <form
            className="cos-card"
            style={{ display: 'grid', gap: 10, maxWidth: 520 }}
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/setup/buildings', {
                method: 'POST',
                body: JSON.stringify({
                  schoolId: selectedSchoolId,
                  campusId: selectedCampusId,
                  code: buildingCode,
                  name: buildingName,
                  floors: 3,
                }),
              });
              notify(`Created Building ${buildingName}`);
              await loadOverview();
            }}
          >
            <h2 style={{ margin: 0 }}>Campus Buildings ({data.buildings.length})</h2>
            <label style={{ display: 'grid', gap: 4 }}>
              <span>Building Code</span>
              <input required value={buildingCode} onChange={(e) => setBuildingCode(e.target.value)} className="cos-input" />
            </label>
            <label style={{ display: 'grid', gap: 4 }}>
              <span>Building Name</span>
              <input required value={buildingName} onChange={(e) => setBuildingName(e.target.value)} className="cos-input" />
            </label>
            <Button type="submit" variant="primary">Add Building</Button>
          </form>
        ) : null}

        {tab === 'subjects' && data ? (
          <form
            className="cos-card"
            style={{ display: 'grid', gap: 10, maxWidth: 520 }}
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/setup/subjects', {
                method: 'POST',
                body: JSON.stringify({
                  schoolId: selectedSchoolId,
                  code: subjectCode,
                  name: subjectName,
                  subjectType: 'core',
                }),
              });
              notify(`Added Subject ${subjectName}`);
              await loadOverview();
            }}
          >
            <h2 style={{ margin: 0 }}>Subjects ({data.subjects.length})</h2>
            <label style={{ display: 'grid', gap: 4 }}>
              <span>Subject Code</span>
              <input required value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)} className="cos-input" />
            </label>
            <label style={{ display: 'grid', gap: 4 }}>
              <span>Subject Name</span>
              <input required value={subjectName} onChange={(e) => setSubjectName(e.target.value)} className="cos-input" />
            </label>
            <Button type="submit" variant="primary">Add Subject</Button>
            <ul>
              {data.subjects.map((sub) => (
                <li key={sub.id}>{sub.code} — {sub.name}</li>
              ))}
            </ul>
          </form>
        ) : null}

        {tab === 'policies' && data ? (
          <section className="cos-card" aria-label="Numbering rules">
            <PageHeader title="Numbering Rules & Campus Policies" />
            <Button
              variant="primary"
              onClick={async () => {
                await apiFetch('/setup/numbering-rules', {
                  method: 'PUT',
                  body: JSON.stringify({
                    schoolId: selectedSchoolId,
                    entityKey: 'admission_no',
                    prefix: 'GVS-2026-',
                    padDigits: 4,
                    nextSequence: 101,
                  }),
                });
                notify('Saved admission numbering rule GVS-2026-0101');
                await loadOverview();
              }}
            >
              Configure Default Admission Numbering
            </Button>
            <ul style={{ marginTop: 12 }}>
              {data.numberingRules.map((r) => (
                <li key={r.id}>{r.entityKey}: {r.prefix}{String(r.nextSequence).padStart(r.padDigits, '0')}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </AppShell>
      <ToastLiveRegion message={toast} />
    </>
  );
}
