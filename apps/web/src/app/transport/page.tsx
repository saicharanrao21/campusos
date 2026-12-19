'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Bus, MapPin, Wrench } from 'lucide-react';
import { formatInrFromPaise } from '@campusos/contracts';
import {
  AppShell,
  Button,
  EmptyState,
  ErrorRecoveryPanel,
  KpiStrip,
  LiveBusMapSvg,
  LoadingDashboardSkeleton,
  PageHeader,
  PermissionDeniedPanel,
  StatusBadge,
  ToastLiveRegion,
} from '@campusos/ui';
import { apiFetch, getStoredTokens } from '../../lib/api-client';

interface TransportOverview {
  currentUserId: string;
  schools: { id: string; code: string; name: string }[];
  campuses: { id: string; name: string }[];
  vehicles: { id: string; registrationNo: string; capacity: number; permitExpiryDate: string }[];
  routes: { id: string; code: string; name: string; assignedDriverUserId: string }[];
  stops: { id: string; routeId: string; name: string; scheduledTime: string }[];
  assignments: { id: string; routeId: string; studentId: string; status: string }[];
  trips: { id: string; routeId: string; tripDate: string; status: string }[];
  gpsEvents: { id: string; etaMinutes: number; speedKmh: number }[];
  boardingEvents: { id: string; studentId: string; eventType: string; verificationMethod: string }[];
  incidents: { id: string; incidentType: string; severity: string; description: string }[];
  maintenanceLogs: { id: string; logType: string; costPaise: number; vendorName: string }[];
  students: { id: string; admissionNumber: string; fullName: string }[];
}

export default function TransportPage() {
  const [tab, setTab] = useState('fleet');
  const [hasToken, setHasToken] = useState(false);
  const [data, setData] = useState<TransportOverview | null>(null);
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
      const ov = await apiFetch<TransportOverview>('/transport/overview');
      setData(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load transport operations');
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
        <h1 style={{ fontSize: 30, marginBottom: 16 }}>Transport, Fleet Safety &amp; Boarding Control</h1>
        <EmptyState
          title="Sign in to access School Transport"
          description="Manage buses with permit expiry guards, define GPS routes and stops, run pre-trip driver safety checklists, verify authorized pickups, and monitor live ETA & SOS alerts."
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
  const firstVehicle = data?.vehicles[0];
  const firstRoute = data?.routes[0];
  const firstStop = data?.stops[0];
  const firstStudent = data?.students[0];
  const activeTrip = data?.trips[0];

  return (
    <AppShell
      workspaceLabel="TRANSPORT & SAFETY · PHASE 12"
      contextBanner="PERMIT EXPIRY LOCK · DRIVER ROUTE ABAC · AUTHORIZED PICKUP GUARD · SOS"
      breadcrumbs={[
        { label: 'Hub', href: '/' },
        { label: 'ERP Dashboard', href: '/erp' },
        { label: 'Transport & Fleet' },
      ]}
      navItems={[
        { id: 'fleet', label: 'Fleet & Routes', icon: <Bus size={18} aria-hidden="true" /> },
        { id: 'trips', label: 'Trips, GPS & Boarding', icon: <MapPin size={18} aria-hidden="true" /> },
        { id: 'incidents', label: 'SOS & Incidents', icon: <AlertTriangle size={18} aria-hidden="true" /> },
        { id: 'maintenance', label: 'Fuel & Maintenance', icon: <Wrench size={18} aria-hidden="true" /> },
      ]}
      activeNavId={tab}
      onNavigate={setTab}
      headerTitle="Transport, Fleet Safety & Boarding Control"
      headerSubtitle="Permit/fitness compliance, GPS ETA estimation, driver route isolation, guardian-verified dropoff, and emergency SOS"
    >
      <ToastLiveRegion message={toast} />
      {error && (
        <div style={{ marginBottom: 16 }}>
          {error.toLowerCase().includes('403') || error.toLowerCase().includes('forbidden') ? (
            <PermissionDeniedPanel requiredPermission="TRANSPORT_MANAGER, DRIVER, or SCHOOL_ADMIN" />
          ) : (
            <ErrorRecoveryPanel title="Transport Safety Guard" message={error} onRetry={() => void loadOverview()} />
          )}
        </div>
      )}

      {Boolean(getStoredTokens().accessToken) && !data && !error ? <LoadingDashboardSkeleton /> : null}

      <KpiStrip
        items={[
          { id: 'kpi-veh', label: 'Active Vehicles', value: String(data?.vehicles.length ?? 0), statusText: `${data?.routes.length ?? 0} routes`, tone: 'neutral', icon: <Bus size={18} aria-hidden="true" /> },
          { id: 'kpi-trp', label: 'Trips Logged', value: String(data?.trips.length ?? 0), statusText: activeTrip?.status ?? 'No trips yet', tone: 'success', icon: <MapPin size={18} aria-hidden="true" /> },
          { id: 'kpi-eta', label: 'Latest ETA', value: data?.gpsEvents[0] ? `${data.gpsEvents[0].etaMinutes} min` : '—', statusText: `${data?.boardingEvents.length ?? 0} boarding events`, tone: 'neutral', icon: <Wrench size={18} aria-hidden="true" /> },
          { id: 'kpi-sos', label: 'Incidents & Fuel Logs', value: `${data?.incidents.length ?? 0} / ${data?.maintenanceLogs.length ?? 0}`, statusText: 'Live telemetry', tone: (data?.incidents.length ?? 0) > 0 ? 'warning' : 'success', icon: <AlertTriangle size={18} aria-hidden="true" /> },
        ]}
      />

      {tab === 'fleet' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Vehicles, Routes, Stops & Student Assignments" />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!schoolId || !campusId}
              onClick={() =>
                void runAction('Registered School Bus KA-01-SB-2026', async () => {
                  await apiFetch('/transport/vehicles', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      registrationNo: `KA01SB${Date.now().toString().slice(-4)}`,
                      capacity: 40,
                      vehicleType: 'bus',
                      permitExpiryDate: '2027-12-31',
                      fitnessExpiryDate: '2027-12-31',
                    }),
                  });
                })
              }
            >
              Register Permitted Bus
            </Button>

            <Button
              variant="secondary"
              disabled={!firstVehicle}
              onClick={() =>
                void runAction('Created North Loop Bus Route & 2 GPS Stops', async () => {
                  await apiFetch('/transport/routes', {
                    method: 'POST',
                    body: JSON.stringify({
                      schoolId,
                      campusId,
                      code: `RT-${Date.now().toString().slice(-3)}`,
                      name: 'North Express Loop',
                      vehicleId: firstVehicle!.id,
                      assignedDriverUserId: data!.currentUserId,
                      attendantName: 'Shankar Attendant',
                      stops: [
                        { stopOrder: 1, name: 'Jayanagar Stop 1', latMicrodeg: 12930770, lngMicrodeg: 77583830, scheduledTime: '07:45' },
                        { stopOrder: 2, name: 'Campus Main Gate', latMicrodeg: 12971590, lngMicrodeg: 77594560, scheduledTime: '08:15' },
                      ],
                    }),
                  });
                })
              }
            >
              Create Route &amp; Stops
            </Button>

            <Button
              variant="secondary"
              disabled={!firstRoute || !firstStop || !firstStudent}
              onClick={() =>
                void runAction('Assigned Student to Route Stop', async () => {
                  await apiFetch('/transport/assignments', {
                    method: 'POST',
                    body: JSON.stringify({
                      routeId: firstRoute!.id,
                      stopId: firstStop!.id,
                      studentId: firstStudent!.id,
                    }),
                  });
                })
              }
            >
              Assign First Student to Route
            </Button>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {data?.routes.map((r) => (
              <div key={r.id} className="cos-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{r.code}</strong> · {r.name}
                </div>
                <StatusBadge label="Active Route" tone="success" />
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'trips' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Pre-Trip Safety Checklist, GPS ETA & Student Boarding" />
          <div style={{ marginBottom: 16 }}>
            <LiveBusMapSvg
              busLabel={firstRoute?.code ?? 'Bus 12'}
              progress={activeTrip ? 0.52 : 0.18}
              highlightStopId="st-2"
              stops={[
                { id: 'st-1', name: firstStop?.name ?? 'Jayanagar Stop 1', time: firstStop?.scheduledTime ?? '07:45', dx: 0.16, dy: 0.72 },
                { id: 'st-2', name: 'Midtown Junction', time: '08:00', dx: 0.5, dy: 0.46 },
                { id: 'st-3', name: 'Campus Main Gate', time: '08:15', dx: 0.84, dy: 0.24 },
              ]}
            />
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
            <Button
              variant="primary"
              disabled={!firstRoute}
              onClick={() =>
                void runAction('Passed Safety Precheck & Started Trip', async () => {
                  await apiFetch('/transport/trips/start', {
                    method: 'POST',
                    body: JSON.stringify({
                      routeId: firstRoute!.id,
                      tripDate: '2026-09-01',
                      tripType: 'morning_pickup',
                      precheckPassed: true,
                    }),
                  });
                })
              }
            >
              Pass Checklist &amp; Start Trip
            </Button>

            <Button
              variant="secondary"
              disabled={!activeTrip}
              onClick={() =>
                void runAction('Ingested GPS Telemetry & Updated ETA', async () => {
                  await apiFetch(`/transport/trips/${activeTrip!.id}/gps`, {
                    method: 'POST',
                    body: JSON.stringify({ latMicrodeg: 12945000, lngMicrodeg: 77589000, speedKmh: 28 }),
                  });
                })
              }
            >
              Send GPS Ping
            </Button>

            <Button
              variant="secondary"
              disabled={!activeTrip || !firstStudent}
              onClick={() =>
                void runAction('Verified Student Boarding', async () => {
                  await apiFetch(`/transport/trips/${activeTrip!.id}/boarding`, {
                    method: 'POST',
                    body: JSON.stringify({
                      studentId: firstStudent!.id,
                      clientOperationId: `ui-brd-${Date.now()}`,
                      eventType: 'boarded',
                    }),
                  });
                })
              }
            >
              Board Assigned Student
            </Button>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {data?.boardingEvents.map((b) => (
              <div key={b.id} className="cos-card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between' }}>
                <span>Student Event: <strong>{b.eventType}</strong> ({b.verificationMethod})</span>
                <StatusBadge label={b.eventType} tone="success" />
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'incidents' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Emergency SOS & Route Delay Alerts" />
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <Button
              variant="danger"
              disabled={!activeTrip}
              onClick={() =>
                void runAction('Triggered Transport Incident Alert', async () => {
                  await apiFetch('/transport/incidents', {
                    method: 'POST',
                    body: JSON.stringify({
                      tripId: activeTrip!.id,
                      incidentType: 'traffic_delay',
                      severity: 'medium',
                      description: 'Heavy rain junction delay (+12m)',
                    }),
                  });
                })
              }
            >
              Trigger Delay / SOS Alert
            </Button>
          </div>
          {data?.incidents.map((inc) => (
            <div key={inc.id} className="cos-card" style={{ padding: 14, marginBottom: 8 }}>
              <strong>{inc.incidentType}</strong> ({inc.severity}) · {inc.description}
            </div>
          ))}
        </section>
      )}

      {tab === 'maintenance' && (
        <section style={{ marginTop: 20 }}>
          <PageHeader title="Vehicle Fuel & Maintenance Ledger" />
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <Button
              variant="primary"
              disabled={!firstVehicle}
              onClick={() =>
                void runAction('Logged Diesel Refill Voucher', async () => {
                  await apiFetch('/transport/maintenance', {
                    method: 'POST',
                    body: JSON.stringify({
                      vehicleId: firstVehicle!.id,
                      logType: 'fuel',
                      odometerKm: 31200,
                      costPaise: 380000,
                      vendorName: 'Bharat Petroleum Station',
                      serviceDate: '2026-09-01',
                    }),
                  });
                })
              }
            >
              Log Fuel Refill (₹3,800)
            </Button>
          </div>
          {data?.maintenanceLogs.map((m) => (
            <div key={m.id} className="cos-card" style={{ padding: 14, marginBottom: 8 }}>
              <strong>{m.logType.toUpperCase()}</strong> · {m.vendorName} · {formatInrFromPaise(m.costPaise)}
            </div>
          ))}
        </section>
      )}
    </AppShell>
  );
}
