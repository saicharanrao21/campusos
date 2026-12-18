-- Phase 13: Campus Operations (Library, Hostel, Inventory/Assets, Front Office/Visitors, Nurse Clinic RBAC, Canteen Direct Billing, Labs/Facilities & Alumni Events)
UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["operations:library:manage","operations:manage","operations:facilities:book"]'::jsonb
  ) AS elem
) WHERE id IN ('ROLE-002','ROLE-004','ROLE-005');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["operations:library:manage","operations:manage","operations:clinic:manage","operations:facilities:book"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-006';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["operations:manage"]'::jsonb
  ) AS elem
) WHERE id IN ('ROLE-009','ROLE-010');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["operations:facilities:book"]'::jsonb
  ) AS elem
) WHERE id IN ('ROLE-007','ROLE-012');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["operations:library:manage"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-013';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["operations:clinic:manage"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-016';

CREATE TABLE IF NOT EXISTS library_books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  isbn text NOT NULL,
  title text NOT NULL,
  author text NOT NULL,
  category text NOT NULL DEFAULT 'General',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS library_books_campus_isbn_uq ON library_books(campus_id, isbn);

CREATE TABLE IF NOT EXISTS library_copies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  book_id uuid NOT NULL REFERENCES library_books(id) ON DELETE CASCADE,
  barcode text NOT NULL,
  status text NOT NULL DEFAULT 'available',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS library_copies_campus_barcode_uq ON library_copies(campus_id, barcode);

CREATE TABLE IF NOT EXISTS library_loans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  copy_id uuid NOT NULL REFERENCES library_copies(id) ON DELETE CASCADE,
  borrower_user_id uuid,
  student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  due_date text NOT NULL,
  status text NOT NULL DEFAULT 'issued',
  fine_paise integer NOT NULL DEFAULT 0,
  issued_by_user_id uuid NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  returned_at timestamptz
);

CREATE TABLE IF NOT EXISTS hostel_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  block_name text NOT NULL,
  room_number text NOT NULL,
  bed_capacity integer NOT NULL DEFAULT 4
);
CREATE UNIQUE INDEX IF NOT EXISTS hostel_rooms_campus_block_room_uq ON hostel_rooms(campus_id, block_name, room_number);

CREATE TABLE IF NOT EXISTS hostel_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  hostel_room_id uuid NOT NULL REFERENCES hostel_rooms(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  bed_number text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  allocated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS hostel_alloc_stu_uq ON hostel_allocations(student_id);

CREATE TABLE IF NOT EXISTS inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  sku text NOT NULL,
  name text NOT NULL,
  unit text NOT NULL DEFAULT 'pcs',
  qty_on_hand integer NOT NULL DEFAULT 0,
  unit_cost_paise integer NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS inventory_items_campus_sku_uq ON inventory_items(campus_id, sku);

CREATE TABLE IF NOT EXISTS stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  movement_type text NOT NULL,
  quantity integer NOT NULL,
  reference_note text NOT NULL,
  recorded_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fixed_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  asset_tag text NOT NULL,
  name text NOT NULL,
  category text NOT NULL,
  purchase_cost_paise integer NOT NULL,
  location_name text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS fixed_assets_campus_tag_uq ON fixed_assets(campus_id, asset_tag);

CREATE TABLE IF NOT EXISTS front_office_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  log_type text NOT NULL,
  contact_name text NOT NULL,
  purpose text NOT NULL,
  logged_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS visitor_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  visitor_name text NOT NULL,
  phone text NOT NULL,
  host_name text NOT NULL,
  purpose text NOT NULL,
  badge_code text NOT NULL,
  status text NOT NULL DEFAULT 'checked_in',
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  checked_out_at timestamptz
);

CREATE TABLE IF NOT EXISTS clinic_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  symptoms text NOT NULL,
  medication_or_first_aid text NOT NULL,
  parent_notified boolean NOT NULL DEFAULT true,
  recorded_by_nurse_user_id uuid NOT NULL,
  visited_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS canteen_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  name text NOT NULL,
  price_paise integer NOT NULL,
  is_available boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS canteen_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  item_id uuid NOT NULL REFERENCES canteen_items(id) ON DELETE RESTRICT,
  quantity integer NOT NULL,
  total_paise integer NOT NULL,
  settlement_mode text NOT NULL,
  ordered_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS facility_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  facility_name text NOT NULL,
  facility_type text NOT NULL,
  booking_date text NOT NULL,
  time_slot text NOT NULL,
  safety_checklist_passed boolean NOT NULL DEFAULT true,
  booked_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS facility_booking_slot_uq ON facility_bookings(campus_id, facility_name, booking_date, time_slot);

CREATE TABLE IF NOT EXISTS alumni_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title text NOT NULL,
  event_date text NOT NULL,
  cohort_label text NOT NULL DEFAULT 'All Cohorts',
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE tbl text;
BEGIN
  ALTER TABLE alumni_events ENABLE ROW LEVEL SECURITY;
  ALTER TABLE alumni_events FORCE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS alumni_events_isolation ON alumni_events;
  CREATE POLICY alumni_events_isolation ON alumni_events USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (NULLIF(current_setting('app.school_id', true), '') IS NULL OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid)
    )
  ) WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (NULLIF(current_setting('app.school_id', true), '') IS NULL OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid)
    )
  );

  FOREACH tbl IN ARRAY ARRAY[
    'library_books', 'library_copies', 'library_loans', 'hostel_rooms', 'hostel_allocations',
    'inventory_items', 'stock_movements', 'fixed_assets', 'front_office_logs', 'visitor_passes',
    'clinic_visits', 'canteen_items', 'canteen_orders', 'facility_bookings'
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
      library_books, library_copies, library_loans, hostel_rooms, hostel_allocations,
      inventory_items, stock_movements, fixed_assets, front_office_logs, visitor_passes,
      clinic_visits, canteen_items, canteen_orders, facility_bookings, alumni_events
    TO campusos_app;
  END IF;
END
$$;
