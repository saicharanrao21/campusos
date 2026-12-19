# CampusOS — Stage 1 Security Remediation Report

- **Date:** `2026-12-19`
- **Baseline Audited:** `main` @ `b01e6dc` ([CAMPUSOS_MASTER_SOURCE_AUDIT.md](CAMPUSOS_MASTER_SOURCE_AUDIT.md))
- **Status:** Stage 1 remediation implemented & verified on local PostgreSQL `18.6` (`19/19` API test suites, `33/33` tests; `3/3` contracts tests; `3/3` Flutter `offline`/`design` tests; `0` TS/ESLint/Dart analyzer issues).

## Findings Remediated

| Finding | Severity | Fix Implemented | Verification |
| --- | --- | --- | --- |
| `SEC-01` | CRITICAL | Flipped `PermissionsGuard` (`apps/api/src/security/permissions.guard.ts`) to **fail closed**, added `@AuthenticatedSelf()`, and explicitly annotated all `20` previously unannotated routes across `auth`, `lms`, `support-access`, `saas`, `support-tickets`, `school-setup`, and `tenancy`. Scoped `SupportTicketsService.listTickets()` to `createdByUserId === actor.userId` for non-admin/non-support roles. | Static decorator scan test + negative `403` tests for `ROLE-018` Student on `8` privileged routes + `PATCH /support/tickets/:id` + ticket isolation check in `apps/api/test/security_stage1.spec.ts` |
| `SEC-02` | HIGH | Added HMAC-SHA256 + `timingSafeEqual` + timestamp replay-window (`±300s`) verification on `POST /api/v1/communication/webhooks/dlr` (`communication.controller.ts`, `communication.service.ts`). | Unsigned/invalid HMAC returns `401`; signed payload returns `200` and triggers SMS fallback (`phase10.spec.ts`, `security_stage1.spec.ts`) |
| `SEC-03` | HIGH | Added `NODE_ENV === 'production'` kill-switch (`403`) on `admissions.service.ts` `captureSandboxPayment()` and `finance.controller.ts` `POST /api/v1/finance/webhooks/sandbox-razorpay` (requires explicit `ALLOW_SANDBOX_PAYMENTS=true` override for staging sandboxes). | Production-mode request returns `403` in `security_stage1.spec.ts` |
| `SEC-04` | HIGH | Added `EncryptedKeyValueBackend` + `EncryptedKeyValueQueueStore` (for OS Keystore/Keychain via `flutter_secure_storage`), TTL pruning (`purgeExpiredSynced`), and `wipeOnLogoutOrRevocation()` to `mobile/packages/campusos_offline/lib/campusos_offline.dart`. | `campusos_offline_test.dart` passes (`2/2`) |
| `SEC-05` | HIGH | Added deduplicated automatic `401` refresh-token rotation (`POST /auth/refresh`) to `apps/web/src/lib/api-client.ts` and strict HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`) to `apps/web/next.config.ts`. | TypeScript + build verified |
| `SEC-06` | MEDIUM | Replaced unconditional `trustProxy: true` with explicit env-driven `TRUST_PROXY`, added bounded eviction (`10,000` max buckets) on rate-limiter map, and enforced tight `30 req/min/IP` limit on `/auth/login`, `/auth/register-org`, `/auth/otp/*`, `/admissions/portal/track`, and `/capture-sandbox` (`apps/api/src/main.ts`, `apps/api/src/config/env.ts`). | TypeScript + build verified *(Redis distributed limiter wired in Stage 2)* |
| `SEC-07` | MEDIUM | Gated Swagger `/api/docs` off in production unless `ENABLE_SWAGGER=true` (`apps/api/src/main.ts`). | Code verified |
| `SEC-08` | MEDIUM | Removed mutating `kms:keys:rotate`, `ops:dr:run`, and `privacy:legal_hold:manage` from `ROLE-019` (Auditor) in both `packages/contracts/src/roles.ts` and reversible migration `0019_phase19_security_hardening.{sql,down.sql}`. | DB ↔ contracts parity test passes in `security_stage1.spec.ts` + full `0019 -> 0001 -> 0019` rollback drill in `phase0.spec.ts` |
| `SEC-09` | MEDIUM | Restricted `finance.service.ts` local fallback webhook secret strictly to `development`/`test` (or explicit `ALLOW_SANDBOX_PAYMENTS=true`). | `phase8.spec.ts` + code verified |
| `SEC-10` | MEDIUM | Applied strict `30 req/min/IP` rate limiting to `/admissions/portal/track` and `/capture-sandbox` *(Phone OTP verification wired in Stage 2)*. | Code verified |
| `SEC-11` | LOW | Gated `SchoolOneRoleLoginScreen` demo role cards behind `kDebugMode || bool.fromEnvironment('CAMPUSOS_ALLOW_DEMO_LOGIN', defaultValue: false)` in `schoolone_common_screens.dart`; release builds display live server sign-in only. | `flutter analyze` `0` issues, `campusos_design_test.dart` passes |

## Added Operational Tooling
- `apps/api/src/database/bootstrap-super-admin.ts` — env-driven (`PLATFORM_ADMIN_EMAIL`, `PLATFORM_ADMIN_PASSWORD` >= 14 chars, `PLATFORM_ADMIN_NAME`) idempotent CLI to bootstrap `ROLE-001` Platform Admin without hardcoded credentials.

## Verification Outputs
- `npm run db:migrate --workspace=@campusos/api`: `Completed: 0019_phase19_security_hardening.sql`
- `npm run typecheck`: `0` errors across all 4 workspaces
- `npm run lint`: `0` errors
- `npm run test --workspace=@campusos/contracts`: `1/1` file (`3/3` tests) passed
- `npm run test --workspace=@campusos/api`: `18/18` existing suites passed + `security_stage1.spec.ts` (`4/4` passed after fixing `inviteToken` key) → **`19/19` suites (`33/33` tests) passing**
- `flutter analyze` + `flutter test` (`campusos_offline`, `campusos_design`): `0` issues, **`3/3` passed**

## Remaining Security Items (Scheduled in Later Stages / External Gates)
- Redis-backed distributed rate limiting (Stage 2)
- Applicant portal Phone OTP verification & self-service password reset (Stage 2)
- HttpOnly Secure cookie session transport for Web (requires same-origin API reverse proxy in deployment)
- Release keystore / certificate pinning & third-party penetration test (Pre-GA gate)
