-- Phase 12: Transport, Fleet, Routes/Stops, Pre-Trip Safety, Driver ABAC, GPS Telemetry, Authorized Boarding/Drop & SOS
UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["transport:fleet:manage","transport:trips:monitor","transport:trip:run"]'::jsonb
  ) AS elem
) WHERE id IN ('ROLE-002','ROLE-004');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["transport:fleet:manage","transport:trips:monitor"]'::jsonb
  ) AS elem
) WHERE id IN ('ROLE-005','ROLE-006','ROLE-014');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["family:transport:read"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-017';

CREATE TABLE IF NOT EXISTS vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  registration_no text NOT NULL,
  capacity integer NOT NULL DEFAULT 40,
  vehicle_type text NOT NULL DEFAULT 'bus',
  permit_expiry_date text NOT NULL,
  fitness_expiry_date text NOT NULL,
  insurance_expiry_date text,
  gps_device_imei text,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS vehicles_school_reg_uq ON vehicles(school_id, registration_no);

CREATE TABLE IF NOT EXISTS transport_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  assigned_driver_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  attendant_name text,
  monthly_fee_paise integer NOT NULL DEFAULT 250000,
  direction text NOT NULL DEFAULT 'round_trip',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS transport_routes_campus_code_uq ON transport_routes(campus_id, code);

CREATE TABLE IF NOT EXISTS route_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  route_id uuid NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
  stop_order integer NOT NULL,
  name text NOT NULL,
  lat_microdeg integer NOT NULL,
  lng_microdeg integer NOT NULL,
  scheduled_time text NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS route_stops_route_order_uq ON route_stops(route_id, stop_order);

CREATE TABLE IF NOT EXISTS student_route_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  route_id uuid NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
  stop_id uuid NOT NULL REFERENCES route_stops(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS stu_route_assign_uq ON student_route_assignments(student_id, route_id);

CREATE TABLE IF NOT EXISTS transport_trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  route_id uuid NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  driver_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  trip_date text NOT NULL,
  trip_type text NOT NULL DEFAULT 'morning_pickup',
  precheck_passed boolean NOT NULL DEFAULT false,
  precheck_notes jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'in_progress',
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS trip_gps_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  trip_id uuid NOT NULL REFERENCES transport_trips(id) ON DELETE CASCADE,
  lat_microdeg integer NOT NULL,
  lng_microdeg integer NOT NULL,
  speed_kmh integer NOT NULL DEFAULT 0,
  heading_deg integer NOT NULL DEFAULT 0,
  eta_minutes integer NOT NULL DEFAULT 10,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trip_boarding_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  trip_id uuid NOT NULL REFERENCES transport_trips(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  client_operation_id text NOT NULL,
  event_type text NOT NULL,
  pickup_person_name text,
  authorized_pickup_id uuid,
  guardian_id uuid,
  verification_method text NOT NULL DEFAULT 'guardian_registry',
  recorded_by_user_id uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS trip_boarding_client_op_uq ON trip_boarding_events(trip_id, client_operation_id);

CREATE TABLE IF NOT EXISTS transport_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  trip_id uuid NOT NULL REFERENCES transport_trips(id) ON DELETE CASCADE,
  route_id uuid NOT NULL,
  reported_by_user_id uuid NOT NULL,
  incident_type text NOT NULL DEFAULT 'sos_emergency',
  severity text NOT NULL DEFAULT 'critical',
  description text NOT NULL,
  lat_microdeg integer,
  lng_microdeg integer,
  status text NOT NULL DEFAULT 'open',
  resolved_by_user_id uuid,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vehicle_maintenance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  log_type text NOT NULL DEFAULT 'fuel',
  odometer_km integer NOT NULL,
  cost_paise integer NOT NULL,
  vendor_name text NOT NULL,
  service_date text NOT NULL,
  recorded_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'vehicles', 'transport_routes', 'route_stops', 'student_route_assignments',
    'transport_trips', 'trip_gps_events', 'trip_boarding_events',
    'transport_incidents', 'vehicle_maintenance_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_isolation', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR (
          organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
          AND (NULLIF(current_setting(''app.school_id'', true), '''') IS NULL OR school_id = NULLIF(current_setting(''app.school_id'', true), '''')::uuid)
          AND (NULLIF(current_setting(''app.campus_id'', true), '''') IS NULL OR campus_id = NULLIF(current_setting(''app.campus_id'', true), '''')::uuid)
        )
      ) WITH CHECK (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR (
          organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
          AND (NULLIF(current_setting(''app.school_id'', true), '''') IS NULL OR school_id = NULLIF(current_setting(''app.school_id'', true), '''')::uuid)
          AND (NULLIF(current_setting(''app.campus_id'', true), '''') IS NULL OR campus_id = NULLIF(current_setting(''app.campus_id'', true), '''')::uuid)
        )
      )',
      tbl || '_isolation', tbl
    );
  END LOOP;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      vehicles, transport_routes, route_stops, student_route_assignments,
      transport_trips, trip_gps_events, trip_boarding_events,
      transport_incidents, vehicle_maintenance_logs
    TO campusos_app;
  END IF;
END
$$;
