-- Stage 1 Security Hardening: least-privilege ROLE-019 (Auditor)
-- Removes mutating security/DR/legal-hold permissions from read-only Auditor role.
UPDATE roles
SET permissions = '["audit:read","finance:ledger:read","tenant:export:run","analytics:read","analytics:anomalies:manage"]'::jsonb
WHERE id = 'ROLE-019';
