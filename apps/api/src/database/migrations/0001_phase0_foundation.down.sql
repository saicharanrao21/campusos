-- Migration: 0001_phase0_foundation (DOWN / ROLLBACK)
DROP TABLE IF EXISTS outbox_events;
DROP TRIGGER IF EXISTS trg_audit_events_immutable ON audit_events;
DROP FUNCTION IF EXISTS prevent_audit_events_mutation();
DROP TABLE IF EXISTS audit_events;
DROP TABLE IF EXISTS campuses;
DROP TABLE IF EXISTS schools;
DROP TABLE IF EXISTS organizations;
