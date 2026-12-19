# CampusOS — Architecture Gaps, Conflicts & Remediation Roadmap

**Audit Baseline:** Commit `c8b9d0e`  
**Rule:** Zero feature/code modifications performed during this reconstruction. Every gap below is sourced directly from verified code, live PostgreSQL `18.6`, and automated test baselines.

## 1. Critical & High-Priority Gaps (Fix First in Phase 13)

| ID | Severity | Gap / Conflict | Verified Evidence | Remediation Action |
|---|---|---|---|---|
| **GAP-01** | **CRITICAL** | **Env-var naming drift between `.env.example` and runtime code** | `29` code env vars missing from `.env.example`; `21` `.env.example` keys unused (`STORAGE_S3_*` vs `S3_*`, `META_WA_*` vs `WHATSAPP_CLOUD_*`, `GOOGLE_MAPS_API_KEY` vs `MAPS_API_KEY`, `FCM_SERVICE_ACCOUNT_JSON` vs `FCM_PROJECT_ID`) | Align `.env.example`, `env.ts`, and adapters to one canonical key table; validate startup warnings for deprecated names |
| **GAP-02** | **HIGH** | **Zero domain-to-domain outbox consumers** | `OutboxRelayService` registers only `'*'` SSE broadcaster; `25` producer events (e.g. `communication.absent_alert.requested.v1`, `admissions.student.converted.v1`, `exams.results.published.v1`, `transport.sos_alert.triggered.v1`) trigger zero automatic cross-module work | Register idempotent handlers inside `communication`, `identity`, `analytics`, and add a dead-letter replay API/UI |
| **GAP-03** | **HIGH** | **Single-node SSE & in-memory rate limit fallback** | `OutboxRelayService` uses in-process `EventEmitter`; `RedisService` falls back to local Map when Redis is absent | Run Redis/Valkey in staging/prod; bridge SSE fan-out over Redis Pub/Sub before multi-replica scaling |
| **GAP-04** | **HIGH** | **S3 signed URL uses custom HMAC instead of AWS SigV4** | `S3CompatibleStorageAdapter.createSignedUrl()` emits `X-CampusOS-Signature` query param, rejected by standard AWS S3/MinIO | Integrate `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` |
| **GAP-05** | **HIGH** | **Mobile partial live wiring + stale APKs on disk** | 4 primary apps call `6–7` repo methods each (`15` `campusos_core` wrappers unused); drawer sub-screens hold fallback lists; APKs built at `1ef52ba`, predating `dbb48dd` Dart changes | Wire PTM, surveys, transport tracking, finance, leave, marks, homework create, CBT, GPS timer, and `registerPushDevice()`; rebuild all 4 release APKs |
| **GAP-06** | **HIGH** | **Missing `ROLE-035..039` prompt roles & coarse ops permissions** | `Purchase/Procurement Manager`, `Reception Supervisor`, `Hostel Manager`, `Activity Coordinator`, `Sports Coordinator` not seeded; `ROLE-013/014/021/022/028/029/030/032` share coarse `operations:manage`; `ROLE-002` duplicates `migration:manage` & `tenant:export:run` | Deduplicate `roles.ts`, add granular ops permissions + additive migration if desired, add row-level Teacher/Driver assignment negative tests |

## 2. Medium-Priority Structural & Data Conflicts

| ID | Severity | Gap / Conflict | Verified Evidence | Remediation Action |
|---|---|---|---|---|
| **GAP-07** | **MEDIUM** | **Web `/workspaces` is one unified static-tile launcher** | `apps/web/src/app/workspaces/page.tsx` (`626` LOC) only fetches `/analytics/overview` | Bind each workspace card to real role-scoped pending counts/approval queues |
| **GAP-08** | **MEDIUM** | **`extensions` module overload (`35` routes)** | Largest controller in repo, spanning 7 distinct concerns | Split into cohesive sub-controllers (`extensions-rbac`, `extensions-procurement`, `extensions-recruitment`, `extensions-engagement`) without changing URLs |
| **GAP-09** | **MEDIUM** | **4 domain tables lack PostgreSQL FKs** | `facility_bookings`, `fixed_assets`, `front_office_logs`, `visitor_passes` are FK-orphans (10 total orphans incl. 6 global/ops tables) | Add `NOT VALID` -> `VALIDATE` FKs to `schools`/`campuses` via additive migration |
| **GAP-10** | **MEDIUM** | **`auth_otp_challenges` & `password_reset_tokens` have RLS disabled** | Global pre-auth tables excluded from RLS (`6/207`) | Document strict service-only access; add test verifying no list endpoint exposes them |
| **GAP-11** | **MEDIUM** | **Email `send()` & secondary SMS/WA HTTP transports unimplemented** | `EmailAdapterRegistry` only checks env flags; only MSG91 & Meta WA have outbound `fetch()` code | Implement SMTP/SES/SendGrid/Postmark `send()` and remaining BSP/FCM clients |
| **GAP-12** | **MEDIUM** | **`93` `API_ONLY_NO_UI_CONSUMER` routes** | `API_APPLICATION_MAPPING.csv` (`244` consumed, `93` unmatched, `1` unused core wrapper) | Audit which are intentional utility/webhook routes vs missing UI bindings |
| **GAP-13** | **MEDIUM** | **Stale duplicate docs & legacy enum values** | `docs/reports/PHASE_19_GA_READINESS_REPORT.md` & `docs/traceability/*.csv` conflict with root CSVs & `docs/architecture/`; `CampusOsAppRole` retains `admin, company` | Archive superseded reports (with approval); clean `CampusOsAppRole` enum |
| **GAP-14** | **MEDIUM** | **Dev DB hygiene & missing `ROLE-001` admin** | `4` `CUST-*` test roles remain in `campusos_dev.roles`; `0` `ROLE-001` user locally | Seed test DB cleanup hook in Jest teardown; keep bootstrap script for MFA-protected `ROLE-001` |
| **GAP-15** | **MEDIUM** | **Missing blueprint events & Zod outbox validation** | `staff.leave_approved`, `fee.invoice_created`, `attendance.marked`, `guardian.linked`, `transport.location_updated` absent; `academics` emits `communication.*` event | Standardize event ownership + validate payloads against `packages/contracts/src/events.ts` |
| **GAP-16** | **MEDIUM** | **CMS endpoints housed under `/lms/public-site`** | Semantic coupling between CMS website and LMS module | Keep backward-compatible route; clarify ownership or relocate controller |

## 3. External / Environment Gates (Blocked Outside Codebase)

| Gate | Status | Unblocking Requirement |
|---|---|---|
| **Live Payment / Messaging / Maps / Push Credentials** | `0/12` configured | Sandbox/live keys + TRAI DLT entity/templates + Meta WABA + RBI/KYC for split settlements |
| **Windows Edge Agent (`.NET 10`)** | Uncompiled locally | Install `.NET 10` SDK / CI runner + physical ZKTeco/eSSL/TallyPrime lab testing |
| **iOS Mobile Builds & APNs** | Blocked (Windows host) | macOS/Xcode CI runner + Apple Developer Program signing |
| **PostGIS Spatial Queries** | Absent in local PG 18.6 | Enable PostGIS in staging/production RDS or use Maps routing API |
| **Localization (`en` / `te` / `hi`)** | Partial | Audit & replace remaining English literals across Web & Flutter sub-screens |

## 4. Prioritized Execution Roadmap (Phase 13 Batches)

1. **Batch A — Foundations & Hygiene:** Align `.env.example` <-> runtime keys (`GAP-01`), fix `ROLE-002` duplicates (`GAP-06`), replace S3 custom HMAC with AWS SigV4 (`GAP-04`), clean `CampusOsAppRole` (`GAP-13`), add missing domain FKs (`GAP-09`).
2. **Batch B — Event Bus & Multi-Replica Readiness:** Add domain-to-domain outbox consumers + DLQ replay (`GAP-02`, `GAP-15`), wire Redis Pub/Sub SSE (`GAP-03`), implement Email `send()` & push dispatch (`GAP-11`).
3. **Batch C — Deep Live Wiring (Mobile + Workspaces):** Wire remaining `campusos_core` methods & deep drawer screens across all 4 Flutter apps (`GAP-05`), bind `/workspaces` to live pending queues (`GAP-07`), rebuild 4 Android release APKs, complete `en`/`te`/`hi` pass.
4. **Batch D — Security & Scale Proof:** Add Teacher/Driver row-level negative authorization tests (`GAP-06`), test custom role privilege ceilings, run Redis + S3 + Edge Agent CI + sandbox vendor integration tests, verify `docs/` archive cleanup after user sign-off.

## 5. Verified Test Baseline Reference (Unchanged at `c8b9d0e`)

- `@campusos/contracts`: `3/3` passed
- `@campusos/api`: `20/20` suites (`35/35`) + `batch3_integration.spec.ts` (`2/2`; `3/3` files `8/8` on Batch 3 rerun)
- `@campusos/web` Playwright: `19/19` specs (`43/43`) + `9/9` Batch 3 rerun; Next.js build `30/30` + typecheck passed
- Flutter 8-member workspace: `flutter analyze` `0` issues, `11/11` tests passed
- `.NET 10` Edge Agent: **not executed locally** (SDK absent)
- Tracked secrets audit: `0` secrets found (`c8b9d0e`)
