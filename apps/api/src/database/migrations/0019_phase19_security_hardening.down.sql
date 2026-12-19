-- Rollback Stage 1 Security Hardening (restore prior ROLE-019 grants)
UPDATE roles
SET permissions = '["audit:read","finance:ledger:read","tenant:export:run","analytics:read","analytics:anomalies:manage","privacy:legal_hold:manage","kms:keys:rotate","ops:dr:run"]'::jsonb
WHERE id = 'ROLE-019';
