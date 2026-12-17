-- Migration: 0002_phase1_identity_rbac_rls (DOWN / ROLLBACK)
DROP TABLE IF EXISTS support_access_grants;
DROP TABLE IF EXISTS invitations;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS devices;
DROP TABLE IF EXISTS memberships;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS identities;
DROP TABLE IF EXISTS users;
