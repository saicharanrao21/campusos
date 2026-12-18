DROP TABLE IF EXISTS vehicle_maintenance_logs CASCADE;
DROP TABLE IF EXISTS transport_incidents CASCADE;
DROP TABLE IF EXISTS trip_boarding_events CASCADE;
DROP TABLE IF EXISTS trip_gps_events CASCADE;
DROP TABLE IF EXISTS transport_trips CASCADE;
DROP TABLE IF EXISTS student_route_assignments CASCADE;
DROP TABLE IF EXISTS route_stops CASCADE;
DROP TABLE IF EXISTS transport_routes CASCADE;
DROP TABLE IF EXISTS vehicles CASCADE;

UPDATE roles SET permissions = COALESCE((
  SELECT jsonb_agg(elem) FROM jsonb_array_elements_text(permissions) AS elem
  WHERE elem NOT IN ('transport:fleet:manage','family:transport:read')
), '[]'::jsonb) WHERE id IN ('ROLE-002','ROLE-004','ROLE-005','ROLE-006','ROLE-014','ROLE-017');

UPDATE roles SET permissions = COALESCE((
  SELECT jsonb_agg(elem) FROM jsonb_array_elements_text(permissions) AS elem
  WHERE elem NOT IN ('transport:trips:monitor','transport:trip:run')
), '[]'::jsonb) WHERE id IN ('ROLE-002','ROLE-004','ROLE-005','ROLE-006');

UPDATE roles SET permissions = COALESCE((
  SELECT jsonb_agg(elem) FROM jsonb_array_elements_text(permissions) AS elem
  WHERE elem <> 'transport:trips:monitor'
), '[]'::jsonb) WHERE id = 'ROLE-014';
