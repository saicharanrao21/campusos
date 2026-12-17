# CampusOS Secrets & Credential Management Policy

## Core Rules
1. **Zero secrets in Git**: Never commit `.env`, API keys, webhook secrets, KMS keys, TLS private keys, Firebase service account JSONs, or Android keystores.
2. **Secret References Only**: Tenant integration configurations in PostgreSQL (`credential_refs`, `provider_accounts`) store only a KMS/Secret-Manager reference ID (e.g. `kms://tenant/<id>/razorpay`), never plaintext credentials, and never expose secret references or secret values to browser/mobile clients.
3. **Log & Error Redaction**: Structured logs, OpenTelemetry traces, audit diffs, and API error responses must automatically redact `authorization`, `cookie`, `password`, `token`, `secret`, `otp`, `aadhaar`, `pan`, `cvv`, and PII fields (`phone`, `email` hashed/masked in debug logs).
4. **Least-Privilege Database Roles**:
   - `campusos_owner` (migrations/DDL only, `BYPASSRLS` NOT granted unless owner owns tables; runtime MUST NOT use this role).
   - `campusos_app` (runtime API/worker role, `NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`, subject to `FORCE ROW LEVEL SECURITY` on all tenant-scoped tables).
5. **Webhook Verification**: All provider callbacks (payments, SMS DLT, WhatsApp, email bounces) require cryptographic signature validation, timestamp tolerance checks, replay protection (`webhook_events` unique constraint), and idempotent processing.
6. **Sandbox vs Production**: No production provider credentials or live customer messaging/charging actions may be invoked without explicit human authorization.
