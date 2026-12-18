'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Building, FlaskConical, HeartPulse, Package, ShieldAlert, UtensilsCrossed } from 'lucide-react';
import { formatInrFromPaise } from '@campusos/contracts';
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

interface OperationsOverview {
  schools: { id: string; code: string; name: string }[];
  campuses: { id: string; name: string }[];
  books: { id: string; isbn: string; title: string; author: string }[];
  copies: { id: string; bookId: string; barcode: string; status: string }[];
  loans: { id: string; copyId: string; status: string; dueDate: string; finePaise: number }[];
  hostelRooms: { id: string; blockName: string; roomNumber: string; bedCapacity: number }[];
  hostelAllocations: { id: string; hostelRoomId: string; bedNumber: string; status: string }[];
  inventoryItems: { id: string; sku: string; name: string; unit: string; qtyOnHand: number }[];
  fixedAssets: { id: string; assetTag: string; name: string; locationName: string }[];
  frontOfficeLogs: { id: string; logType: string; contactName: string; purpose: string }[];
  visitors: { id: string; visitorName: string; badgeCode: string; status: string }[];
  clinicAccessRestricted: boolean;
  clinicVisits: { id: string; symptoms: string; medicationOrFirstAid: string; parentNotified: boolean }[];
  canteenItems: { id: string; name: string; pricePaise: number }[];
  canteenOrders: { id: string; totalPaise: number; settlementMode: string; quantity: number }[];
  facilityBookings: { id: string; facilityName: string; facilityType: string; bookingDate: string; timeSlot: string }[];
  alumniEvents: { id: string; title: string; eventDate: string; cohortLabel: string }[];
  students: { id: string; admissionNumber: string; fullName: string }[];
}

export default function OperationsPage() {
  const [tab, setTab] = useState('library');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<OperationsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadOverview = useCallback(async () => {
    if (!getStoredTokens().accessToken) {
      setHasToken(false);
      return;
    }
    setHasToken(true);
    setError(null);
    try {
      const ov = await apiFetch<OperationsOverview>('/operations/overview');
      setData(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load campus operations');
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const runAction = async (label: string, fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
      notify(label);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : `${label} failed`);
    }
  };

  if (!hasToken) {
    return (
      <main style={{ maxWidth: 820, margin: '48px auto', padding: '0 20px' }}>
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>Campus Operations, Library, Clinic &amp; Facilities</h1>
        <EmptyState
          title="Sign in to access Campus Operations"
          description="Manage Library barcode circulation locks, Hostel capacity, Inventory GRN & Assets, Front-Office Visitor badges, Nurse-restricted Clinic visits, Direct Canteen orders, and Labs."
          action={
            <Link href="/login" className="cos-btn cos-btn-primary">
              Go to Sign In
            </Link>
          }
        />
      </main>
    );
  }

  const schoolId = data?.schools[0]?.id ?? '';
  const campusId = data?.campuses[0]?.id ?? '';
  const availableCopy = data?.copies.find((c) => c.status === 'available');
  const activeLoan = data?.loans.find((l) => l.status === 'issued');
  const firstStudent = data?.students[0];
  const firstRoom = data?.hostelRooms[0];
  const firstItem = data?.inventoryItems[0];
  const checkedInVisitor = data?.visitors.find((v) => v.status === 'checked_in');
  const firstCanteenItem = data?.canteenItems[0];

  return (
    <AppShell
      workspaceLabel="CAMPUS OPERATIONS · PHASE 13"
      contextBanner="BARCODE COPY LOCK · NURSE CLINIC PRIVACY · LAB SAFETY GATES · DIRECT CANTEEN BILLING"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'Campus Operations' },
      ]}
      navItems={[
        { id: 'library', label: 'Library', icon: <BookOpen size={18} aria-hidden="true" /> },
        { id: 'hostel', label: 'Hostel & Assets', icon: <Building size={18} aria-hidden="true" /> },
        { id: 'inventory', label: 'Inventory & Visitors', icon: <Package size={18} aria-hidden="true" /> },
        { id: 'clinic', label: 'Medical & Clinic', icon: <HeartPulse size={18} aria-hidden="true" /> },
        { id: 'canteen', label: 'Canteen (Direct)', icon: <UtensilsCrossed size={18} aria-hidden="true" /> },
        { id: 'facilities', label: 'Labs & Alumni', icon: <FlaskConical size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="Campus Operations, Library, Clinic & Facilities"
      headerSubtitle="Physical campus suite: Library copy locking, hostel bed caps, GRN inventory, visitor badges, confidential infirmary, direct canteen, and lab safety"
    >
      <ToastLiveRegion message={toast} />
      {error && (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="CAMPUS_ADMIN, LIBRARIAN, or SCHOOL_NURSE" />
          ) : (
            <ErrorRecoveryPanel title="Operations Safety Guard" message={error} onRetry={() => void loadOverview()} />
          )}
        </div>
      )}

      {Boolean(getStoredTokens().accessToken) && !data && !error ? <LoadingDashboardSkeleton /> : null}

      <KpiStrip
        items={[
          { id: 'kpi-lib', label: 'Library Books', value: String(data?.books.length ?? 0), statusText: `${data?.copies.filter((c) => c.status === 'issued').length ?? 0} copies issued`, tone: 'neutral', icon: <BookOpen size={18} aria-hidden="true" /> },
          { id: 'kpi-inv', label: 'Inventory SKUs', value: String(data?.inventoryItems.length ?? 0), statusText: `${data?.fixedAssets.length ?? 0} fixed assets`, tone: 'neutral', icon: <Package size={18} aria-hidden="true" /> },
          { id: 'kpi-vis', label: 'Visitors Active', value: String(data?.visitors.filter((v) => v.status === 'checked_in').length ?? 0), statusText: `${data?.hostelRooms.length ?? 0} hostel rooms`, tone: 'success', icon: <Building size={18} aria-hidden="true" /> },
          { id: 'kpi-cln', label: 'Clinic Visibility', value: data?.clinicAccessRestricted ? 'Locked' : String(data?.clinicVisits.length ?? 0), statusText: `${data?.facilityBookings.length ?? 0} lab/hall bookings`, tone: data?.clinicAccessRestricted ? 'warning' : 'success', icon: <HeartPulse size={18} aria-hidden="true" /> },
        ]}
      />

      {tab === 'library' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Library Catalog & Physical Copy Circulation Lock" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!schoolId || !campusId}
              onClick={() =>
                void runAction('Cataloged Book with Barcode Copy', async () => {
                  const suf = Date.now().toString().slice(-4);
                  await apiFetch('/operations/library/books', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      isbn: `978-81-${suf}`,
                      title: 'Concepts of Physics Vol 1',
                      author: 'H.C. Verma',
                      category: 'Science',
                      barcodes: [`LIB-HCP-${suf}`],
                    }),
                  });
                })
              }
            >
              Add Catalog Book &amp; Copy
            </Button>

            <Button
              variant="secondary"
              disabled={!availableCopy || !firstStudent}
              onClick={() =>
                void runAction('Issued Locked Physical Book Copy', async () => {
                  await apiFetch('/operations/library/loans', {
                    method: 'POST',
                    body: JSON.stringify({
                      copyId: availableCopy!.id,
                      studentId: firstStudent!.id,
                      dueDate: '2026-09-30',
                    }),
                  });
                })
              }
            >
              Issue Available Copy
            </Button>

            <Button
              variant="secondary"
              disabled={!activeLoan}
              onClick={() =>
                void runAction('Returned Copy & Released Lock', async () => {
                  await apiFetch(`/operations/library/loans/${activeLoan!.id}/return`, {
                    method: 'POST',
                    body: JSON.stringify({ finePaise: 0 }),
                  });
                })
              }
            >
              Return Active Copy
            </Button>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {data?.copies.map((c) => {
              const book = data.books.find((b) => b.id === c.bookId);
              return (
                <div key={c.id} className="cos-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong>{book?.title ?? 'Book'}</strong> · Barcode: <code>{c.barcode}</code>
                  </div>
                  <StatusBadge label={c.status} tone={c.status === 'available' ? 'success' : 'warning'} />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {tab === 'hostel' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Hostel Room Capacity & Fixed Asset Registry" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!schoolId || !campusId}
              onClick={() =>
                void runAction('Created Hostel Room (2-Bed)', async () => {
                  await apiFetch('/operations/hostel/rooms', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      blockName: 'Nehru Hostel',
                      roomNumber: `H-${Date.now().toString().slice(-3)}`,
                      bedCapacity: 2,
                    }),
                  });
                })
              }
            >
              Create Hostel Room
            </Button>

            <Button
              variant="secondary"
              disabled={!firstRoom || !firstStudent}
              onClick={() =>
                void runAction('Allocated Hostel Bed', async () => {
                  await apiFetch('/operations/hostel/allocations', {
                    method: 'POST',
                    body: JSON.stringify({
                      hostelRoomId: firstRoom!.id,
                      studentId: firstStudent!.id,
                      bedNumber: `B-${Date.now().toString().slice(-2)}`,
                    }),
                  });
                })
              }
            >
              Allocate Student Bed
            </Button>

            <Button
              variant="secondary"
              disabled={!schoolId || !campusId}
              onClick={() =>
                void runAction('Registered Fixed Asset', async () => {
                  await apiFetch('/operations/assets', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      assetTag: `AST-${Date.now().toString().slice(-4)}`,
                      name: 'Laser Projector Setup',
                      category: 'AV Equipment',
                      purchaseCostPaise: 6500000,
                      locationName: 'Auditorium',
                    }),
                  });
                })
              }
            >
              Register Fixed Asset
            </Button>
          </div>

          {data?.hostelRooms.map((r) => (
            <div key={r.id} className="cos-card" style={{ padding: 14, marginBottom: 8 }}>
              <strong>{r.blockName}</strong> · Room {r.roomNumber} · Capacity {r.bedCapacity} beds
            </div>
          ))}
        </section>
      )}

      {tab === 'inventory' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Inventory GRN / Issue & Visitor Gate Passes" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!schoolId || !campusId}
              onClick={() =>
                void runAction('Added Inventory SKU', async () => {
                  const suf = Date.now().toString().slice(-4);
                  await apiFetch('/operations/inventory/items', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      sku: `SKU-${suf}`,
                      name: 'Whiteboard Markers Box',
                      unit: 'box',
                      initialQty: 12,
                      unitCostPaise: 18000,
                    }),
                  });
                })
              }
            >
              Add Inventory SKU (Qty 12)
            </Button>

            <Button
              variant="secondary"
              disabled={!firstItem}
              onClick={() =>
                void runAction('Recorded GRN Stock Receipt (+5)', async () => {
                  await apiFetch('/operations/inventory/movements', {
                    method: 'POST',
                    body: JSON.stringify({
                      itemId: firstItem!.id,
                      movementType: 'grn_in',
                      quantity: 5,
                      referenceNote: 'Monthly Store Restock',
                    }),
                  });
                })
              }
            >
              Record GRN (+5)
            </Button>

            <Button
              variant="secondary"
              disabled={!schoolId || !campusId}
              onClick={() =>
                void runAction('Checked In Campus Visitor', async () => {
                  await apiFetch('/operations/visitors/checkin', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      visitorName: 'Arvind Parent',
                      phone: '9848011223',
                      hostName: 'Admissions Desk',
                      purpose: 'Document Submission',
                    }),
                  });
                })
              }
            >
              Check-In Visitor
            </Button>

            <Button
              variant="secondary"
              disabled={!checkedInVisitor}
              onClick={() =>
                void runAction('Checked Out Visitor Badge', async () => {
                  await apiFetch(`/operations/visitors/${checkedInVisitor!.id}/checkout`, { method: 'POST' });
                })
              }
            >
              Check-Out Latest Visitor
            </Button>
          </div>

          <div style={{ display: 'grid', gap: 8 }}>
            {data?.inventoryItems.map((i) => (
              <div key={i.id} className="cos-card" style={{ padding: 14 }}>
                <strong>{i.sku}</strong> · {i.name} · On hand: {i.qtyOnHand} {i.unit}
              </div>
            ))}
            {data?.visitors.map((v) => (
              <div key={v.id} className="cos-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <strong>{v.visitorName}</strong> · Badge {v.badgeCode}
                </div>
                <StatusBadge label={v.status} tone={v.status === 'checked_in' ? 'warning' : 'success'} />
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'clinic' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="School Infirmary & Confidential Clinic Logs" />
          {data?.clinicAccessRestricted ? (
            <div className="cos-card" style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
              <ShieldAlert size={20} aria-hidden="true" />
              <span>Clinic medical logs are restricted to School Nurse (ROLE-016) and Principal (ROLE-006).</span>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
                <Button
                  variant="primary"
                  disabled={!schoolId || !campusId || !firstStudent}
                  onClick={() =>
                    void runAction('Recorded Student Infirmary Visit', async () => {
                      await apiFetch('/operations/clinic/visits', {
                        method: 'POST',
                        body: JSON.stringify({
                          schoolId,
                          campusId,
                          studentId: firstStudent!.id,
                          symptoms: 'Minor playground abrasion',
                          medicationOrFirstAid: 'Antiseptic dressing applied',
                          parentNotified: true,
                        }),
                      });
                    })
                  }
                >
                  Record Clinic Visit
                </Button>
              </div>
              {data?.clinicVisits.map((cv) => (
                <div key={cv.id} className="cos-card" style={{ padding: 14, marginBottom: 8 }}>
                  <strong>{cv.symptoms}</strong> · Care: {cv.medicationOrFirstAid}
                </div>
              ))}
            </>
          )}
        </section>
      )}

      {tab === 'canteen' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Canteen Menu & Direct Cash/UPI Settlement (Zero Prepaid Wallet)" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            <Button
              variant="primary"
              disabled={!schoolId || !campusId}
              onClick={() =>
                void runAction('Added Healthy Canteen Menu Item', async () => {
                  await apiFetch('/operations/canteen/items', {
                    method: 'POST',
                    body: JSON.stringify({ schoolId, campusId, name: 'Ragi Dosa & Chutney', pricePaise: 5000 }),
                  });
                })
              }
            >
              Add Menu Item (₹50)
            </Button>

            <Button
              variant="secondary"
              disabled={!firstCanteenItem}
              onClick={() =>
                void runAction('Recorded Direct UPI Canteen Order', async () => {
                  await apiFetch('/operations/canteen/orders', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      studentId: firstStudent?.id,
                      itemId: firstCanteenItem!.id,
                      quantity: 2,
                      settlementMode: 'upi_direct',
                    }),
                  });
                })
              }
            >
              Place Direct UPI Order (Qty 2)
            </Button>
          </div>
          {data?.canteenOrders.map((o) => (
            <div key={o.id} className="cos-card" style={{ padding: 14, marginBottom: 8 }}>
              <strong>{o.settlementMode.toUpperCase()}</strong> · Qty {o.quantity} · Total {formatInrFromPaise(o.totalPaise)}
            </div>
          ))}
        </section>
      )}

      {tab === 'facilities' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Lab / Facility Safety Bookings & Alumni Events" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            <Button
              variant="primary"
              disabled={!schoolId || !campusId}
              onClick={() =>
                void runAction('Booked Physics Lab with Safety Sign-Off', async () => {
                  await apiFetch('/operations/facilities/bookings', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      facilityName: 'Physics Optics Lab',
                      facilityType: 'science_lab',
                      bookingDate: '2026-09-12',
                      timeSlot: `09:${Date.now().toString().slice(-2)}-10:30`,
                      safetyChecklistPassed: true,
                    }),
                  });
                })
              }
            >
              Book Science Lab (Safety Passed)
            </Button>

            <Button
              variant="secondary"
              disabled={!schoolId}
              onClick={() =>
                void runAction('Published Alumni Meet Event', async () => {
                  await apiFetch('/operations/alumni/events', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      title: 'Silver Jubilee Alumni Meet',
                      eventDate: '2026-12-20',
                      cohortLabel: 'Class of 2001-2025',
                    }),
                  });
                })
              }
            >
              Schedule Alumni Event
            </Button>
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {data?.facilityBookings.map((fb) => (
              <div key={fb.id} className="cos-card" style={{ padding: 14 }}>
                <strong>{fb.facilityName}</strong> ({fb.facilityType}) · {fb.bookingDate} · {fb.timeSlot}
              </div>
            ))}
            {data?.alumniEvents.map((ae) => (
              <div key={ae.id} className="cos-card" style={{ padding: 14 }}>
                <strong>{ae.title}</strong> · {ae.eventDate} · {ae.cohortLabel}
              </div>
            ))}
          </div>
        </section>
      )}
    </AppShell>
  );
}
