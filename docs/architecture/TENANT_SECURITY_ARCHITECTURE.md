# CampusOS — Tenant Isolation & Security Architecture

## 1. Defense-in-Depth Model

CampusOS enforces tenant isolation and authorization across **five independent layers**:

1. **Transport & HTTP Edge (`apps/api/src/main.ts`)**: `@fastify/helmet` (`frameguard: deny`, `strict-origin-when-cross-origin`), strict `CORS_ORIGINS` allowlist, `2 MB` body cap, configurable `TRUST_PROXY`, Swagger disabled when `NODE_ENV === 'production'` unless `ENABLE_SWAGGER === 'true'`, Redis-backed rate limiting (`30/min` sensitive endpoints, `2000/min` standard).
2. **Authentication (`AuthSessionGuard` + `identity`)**: Bearer JWT access token (default `900s`) + refresh token rotation (`2,592,000s`), MFA setup/verify, session listing/revocation, employee offboarding session revocation (`revoke_employee_sessions()`), `bootstrap-super-admin.ts` with mandatory MFA.
3. **Fail-Closed Authorization (`PermissionsGuard`)**: Registered globally via `APP_GUARD`. Every route across all `23` controllers (`338/338`) carries an explicit decorator (`182` `ALL_PERM`, `113` `ANY_PERM`, `28` `PUBLIC`, `15` `AUTH_SELF`, `0` unannotated).
4. **PostgreSQL Row-Level Security (`withTenantContext`)**: `DatabaseService.withTenant()` runs `set_config(..., true)` inside a transaction (`is_local = true`) for `app.org_id`, `app.school_id`, `app.campus_id`, `app.user_id`, `app.is_platform_admin`, `app.auth_lookup`. **`201/207` tables enforce `ENABLE` + `FORCE ROW LEVEL SECURITY`**, connecting as non-superuser `campusos_app`.
5. **Immutable Audit & Role Guards (DB Triggers)**: `trg_audit_events_immutable`, `trg_journal_entries_immutable`, `trg_journal_lines_immutable`, and `trg_protect_system_roles` block destructive updates/deletes even if application code regresses.

## 2. Role & Data-Sensitivity Boundaries

- **Parent (`ROLE-017`)**: Scoped via verified `student_guardians` relationship (`GET /students/family/children`).
- **Student (`ROLE-018`)**: Self-only records; no fee payment mutation, HR, or medical write permissions.
- **Auditor (`ROLE-019`)**: Fixed in migration `0019` to **5 read-only permissions** only (no mutating permissions).
- **Support Agent (`ROLE-020`)**: Request-only impersonation (`platform:impersonation:request`); cannot self-approve. Dual-audited grants live in `/support-access`.
- **Nurse (`ROLE-016`)**: Health & clinic scoped (`students:health:*`, `operations:clinic:manage`); isolated from finance/exams/HR.
- **Accountant (`ROLE-010`)**: Finance/ledger scoped; blocked from health/safeguarding.
- **Mobile Release Hardening**: `SchoolOneReleaseAuthGate` disables preview/demo role switchers outside `kDebugMode`. `SecureTokenVault` (`flutter_secure_storage`) + `campusos_offline` encrypted KV protect tokens and offline queues on device, wiped on `logout()`.

## 3. Sandbox & Public-Route Safeguards

- **Sandbox Payment Kill-Switch**: All `*/capture-sandbox` endpoints are disabled in production unless `ALLOW_SANDBOX_PAYMENTS === 'true'` and rate-limited under the sensitive `30/min` bucket.
- **DLR Webhook HMAC**: Verified using `DLR_WEBHOOK_SECRET` + `timingSafeEqual`.
- **Storage Path Traversal Fix**: `S3CompatibleStorageAdapter` strips backslashes, `..`, duplicate slashes, and leading slashes before prefixing `org/<organizationId>/`.
- **Public Lookups via `SECURITY DEFINER` Functions**: Only tightly parameterized SQL functions (`resolve_public_school_for_admissions`, `resolve_public_application_scope`, `verify_public_certificate`, `verify_exam_credential`, `resolve_dlr_message_scope`, `resolve_payment_intent_scope`, `resolve_biometric_device_scope`) cross tenant scope prior to JWT issuance.

## 4. Remaining Security Gaps (Honest Assessment)

1. **`6` tables without RLS**: `plans`, `roles`, `incidents`, `schema_migrations_history` (expected global), plus **`auth_otp_challenges` & `password_reset_tokens`** (sensitive token hashes — keep strictly internal to `identity`/`extensions`, never query generically).
2. **Fine-grained row checks inside Teacher/Driver services**: Role permissions + org/school RLS are enforced, but full automated negative tests verifying a Teacher cannot mark an unassigned section (or a Driver cannot board a student on another route) must be expanded.
3. **Production infrastructure requirements**: Mandatory Redis/Valkey for distributed rate limiting & SSE Pub/Sub, AWS SigV4 S3 signing, TLS termination + secrets manager (no `.env` secrets committed; `0` tracked secrets verified in `c8b9d0e`), and dependency/SAST CI scanning.
4. **Synthetic `ROLE-001` test user in `campusos_dev`**: `super-c102fa3c@campusos.test` originates from automated tests; provision real environments via `bootstrap-super-admin.ts` with mandatory MFA.
5. **Custom role privilege bounds**: `createCustomRole` strips `platform:*` unless caller is platform admin; consider also preventing an Org Owner/delegate from granting permissions they do not personally hold.
