-- Migration: 0003_phase2_saas_control_plane (DOWN / ROLLBACK)
DROP TABLE IF EXISTS incidents;
DROP TABLE IF EXISTS feature_flags;
DROP TABLE IF EXISTS ticket_comments;
DROP TABLE IF EXISTS support_tickets;
DROP TABLE IF EXISTS branding_configs;
DROP TABLE IF EXISTS tenant_domains;
DROP TABLE IF EXISTS usage_ledger;
DROP TABLE IF EXISTS saas_credit_notes;
DROP TABLE IF EXISTS saas_invoices;
DROP TABLE IF EXISTS subscription_events;
DROP TABLE IF EXISTS subscriptions;
DROP TABLE IF EXISTS plans;

ALTER TABLE organizations
  DROP COLUMN IF EXISTS billing_state,
  DROP COLUMN IF EXISTS billing_email,
  DROP COLUMN IF EXISTS gstin;
