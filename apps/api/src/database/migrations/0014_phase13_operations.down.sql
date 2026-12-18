DROP TABLE IF EXISTS alumni_events CASCADE;
DROP TABLE IF EXISTS facility_bookings CASCADE;
DROP TABLE IF EXISTS canteen_orders CASCADE;
DROP TABLE IF EXISTS canteen_items CASCADE;
DROP TABLE IF EXISTS clinic_visits CASCADE;
DROP TABLE IF EXISTS visitor_passes CASCADE;
DROP TABLE IF EXISTS front_office_logs CASCADE;
DROP TABLE IF EXISTS fixed_assets CASCADE;
DROP TABLE IF EXISTS stock_movements CASCADE;
DROP TABLE IF EXISTS inventory_items CASCADE;
DROP TABLE IF EXISTS hostel_allocations CASCADE;
DROP TABLE IF EXISTS hostel_rooms CASCADE;
DROP TABLE IF EXISTS library_loans CASCADE;
DROP TABLE IF EXISTS library_copies CASCADE;
DROP TABLE IF EXISTS library_books CASCADE;

UPDATE roles SET permissions = COALESCE((
  SELECT jsonb_agg(elem) FROM jsonb_array_elements_text(permissions) AS elem
  WHERE elem NOT IN ('operations:library:manage','operations:manage','operations:clinic:manage','operations:facilities:book')
), '[]'::jsonb) WHERE id IN ('ROLE-002','ROLE-004','ROLE-005','ROLE-006','ROLE-007','ROLE-009','ROLE-010','ROLE-012','ROLE-013','ROLE-016');
