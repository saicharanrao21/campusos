-- Phase 22: Seed ROLE-035..ROLE-039 operational profiles + schools.school_group_id FK

INSERT INTO roles (id, name, is_system, permissions) VALUES
  ('ROLE-035', 'Purchase / Procurement Manager', true, '["operations:manage","finance:ledger:read","analytics:read"]'::jsonb),
  ('ROLE-036', 'Reception Supervisor', true, '["operations:manage","students:gatepass:manage","admissions:report:read","communication:send"]'::jsonb),
  ('ROLE-037', 'Hostel Manager', true, '["operations:manage","students:read","students:gatepass:manage","communication:send","analytics:read"]'::jsonb),
  ('ROLE-038', 'Activity Coordinator', true, '["operations:facilities:book","communication:send","students:read","lms:courses:manage"]'::jsonb),
  ('ROLE-039', 'Sports Coordinator', true, '["operations:facilities:book","communication:send","students:read","academics:lesson:manage"]'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO role_profiles (role_id, organization_id, description, scope_level, is_custom) VALUES
  ('ROLE-035', NULL, 'Purchase requisitions, vendor approvals, purchase orders, GRN verification, and procurement spend analytics', 'school', false),
  ('ROLE-036', NULL, 'Supervises front office receptionists, visitor passes, admission enquiries, and pickup escalations', 'campus', false),
  ('ROLE-037', NULL, 'Multi-building hostel governance, room capacity, warden oversight, outpass escalations, and residential analytics', 'school', false),
  ('ROLE-038', NULL, 'Clubs, cultural events, competitions, activity calendars, and facility bookings', 'school', false),
  ('ROLE-039', NULL, 'Houses, sports fixtures, coaching schedules, grounds/facility bookings, and athletic achievements', 'school', false)
ON CONFLICT (role_id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_schools_school_group') THEN
    ALTER TABLE schools
      ADD CONSTRAINT fk_schools_school_group
      FOREIGN KEY (school_group_id) REFERENCES school_groups(id) ON DELETE SET NULL NOT VALID;
    ALTER TABLE schools VALIDATE CONSTRAINT fk_schools_school_group;
  END IF;
END $$;
