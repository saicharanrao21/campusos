-- Phase 21: Transactional outbox consumer idempotency receipts + missing domain FKs

CREATE TABLE IF NOT EXISTS event_consumer_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  consumer_name text NOT NULL,
  event_id uuid NOT NULL REFERENCES outbox_events(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'processed',
  processed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (consumer_name, event_id)
);

CREATE INDEX IF NOT EXISTS event_consumer_receipts_org_idx
  ON event_consumer_receipts (organization_id, processed_at DESC);

ALTER TABLE event_consumer_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_consumer_receipts FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS event_consumer_receipts_isolation ON event_consumer_receipts;
CREATE POLICY event_consumer_receipts_isolation ON event_consumer_receipts
  USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
  );

GRANT SELECT, INSERT, UPDATE ON event_consumer_receipts TO campusos_app;

-- Add relational integrity FKs on the 4 domain FK-orphan tables (additive, NOT VALID -> VALIDATE)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_facility_bookings_org') THEN
    ALTER TABLE facility_bookings
      ADD CONSTRAINT fk_facility_bookings_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE facility_bookings VALIDATE CONSTRAINT fk_facility_bookings_org;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_facility_bookings_school') THEN
    ALTER TABLE facility_bookings
      ADD CONSTRAINT fk_facility_bookings_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE facility_bookings VALIDATE CONSTRAINT fk_facility_bookings_school;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_facility_bookings_campus') THEN
    ALTER TABLE facility_bookings
      ADD CONSTRAINT fk_facility_bookings_campus FOREIGN KEY (campus_id) REFERENCES campuses(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE facility_bookings VALIDATE CONSTRAINT fk_facility_bookings_campus;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_facility_bookings_user') THEN
    ALTER TABLE facility_bookings
      ADD CONSTRAINT fk_facility_bookings_user FOREIGN KEY (booked_by_user_id) REFERENCES users(id) ON DELETE RESTRICT NOT VALID;
    ALTER TABLE facility_bookings VALIDATE CONSTRAINT fk_facility_bookings_user;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_fixed_assets_org') THEN
    ALTER TABLE fixed_assets
      ADD CONSTRAINT fk_fixed_assets_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE fixed_assets VALIDATE CONSTRAINT fk_fixed_assets_org;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_fixed_assets_school') THEN
    ALTER TABLE fixed_assets
      ADD CONSTRAINT fk_fixed_assets_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE fixed_assets VALIDATE CONSTRAINT fk_fixed_assets_school;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_fixed_assets_campus') THEN
    ALTER TABLE fixed_assets
      ADD CONSTRAINT fk_fixed_assets_campus FOREIGN KEY (campus_id) REFERENCES campuses(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE fixed_assets VALIDATE CONSTRAINT fk_fixed_assets_campus;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_front_office_logs_org') THEN
    ALTER TABLE front_office_logs
      ADD CONSTRAINT fk_front_office_logs_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE front_office_logs VALIDATE CONSTRAINT fk_front_office_logs_org;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_front_office_logs_school') THEN
    ALTER TABLE front_office_logs
      ADD CONSTRAINT fk_front_office_logs_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE front_office_logs VALIDATE CONSTRAINT fk_front_office_logs_school;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_front_office_logs_campus') THEN
    ALTER TABLE front_office_logs
      ADD CONSTRAINT fk_front_office_logs_campus FOREIGN KEY (campus_id) REFERENCES campuses(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE front_office_logs VALIDATE CONSTRAINT fk_front_office_logs_campus;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_front_office_logs_user') THEN
    ALTER TABLE front_office_logs
      ADD CONSTRAINT fk_front_office_logs_user FOREIGN KEY (logged_by_user_id) REFERENCES users(id) ON DELETE RESTRICT NOT VALID;
    ALTER TABLE front_office_logs VALIDATE CONSTRAINT fk_front_office_logs_user;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_visitor_passes_org') THEN
    ALTER TABLE visitor_passes
      ADD CONSTRAINT fk_visitor_passes_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE visitor_passes VALIDATE CONSTRAINT fk_visitor_passes_org;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_visitor_passes_school') THEN
    ALTER TABLE visitor_passes
      ADD CONSTRAINT fk_visitor_passes_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE visitor_passes VALIDATE CONSTRAINT fk_visitor_passes_school;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_visitor_passes_campus') THEN
    ALTER TABLE visitor_passes
      ADD CONSTRAINT fk_visitor_passes_campus FOREIGN KEY (campus_id) REFERENCES campuses(id) ON DELETE CASCADE NOT VALID;
    ALTER TABLE visitor_passes VALIDATE CONSTRAINT fk_visitor_passes_campus;
  END IF;
END $$;
