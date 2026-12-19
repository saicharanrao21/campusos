-- Rollback Phase 21: remove domain orphan FKs and event_consumer_receipts table

ALTER TABLE visitor_passes DROP CONSTRAINT IF EXISTS fk_visitor_passes_campus;
ALTER TABLE visitor_passes DROP CONSTRAINT IF EXISTS fk_visitor_passes_school;
ALTER TABLE visitor_passes DROP CONSTRAINT IF EXISTS fk_visitor_passes_org;

ALTER TABLE front_office_logs DROP CONSTRAINT IF EXISTS fk_front_office_logs_user;
ALTER TABLE front_office_logs DROP CONSTRAINT IF EXISTS fk_front_office_logs_campus;
ALTER TABLE front_office_logs DROP CONSTRAINT IF EXISTS fk_front_office_logs_school;
ALTER TABLE front_office_logs DROP CONSTRAINT IF EXISTS fk_front_office_logs_org;

ALTER TABLE fixed_assets DROP CONSTRAINT IF EXISTS fk_fixed_assets_campus;
ALTER TABLE fixed_assets DROP CONSTRAINT IF EXISTS fk_fixed_assets_school;
ALTER TABLE fixed_assets DROP CONSTRAINT IF EXISTS fk_fixed_assets_org;

ALTER TABLE facility_bookings DROP CONSTRAINT IF EXISTS fk_facility_bookings_user;
ALTER TABLE facility_bookings DROP CONSTRAINT IF EXISTS fk_facility_bookings_campus;
ALTER TABLE facility_bookings DROP CONSTRAINT IF EXISTS fk_facility_bookings_school;
ALTER TABLE facility_bookings DROP CONSTRAINT IF EXISTS fk_facility_bookings_org;

DROP TABLE IF EXISTS event_consumer_receipts;
