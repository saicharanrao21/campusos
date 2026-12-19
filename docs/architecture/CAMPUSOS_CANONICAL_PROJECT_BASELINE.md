# CampusOS — Canonical Project Baseline & Discrepancy Register

**Captured At:** `2026-12-19` (pre-Stage-1 remediation baseline)  
**Repository Path:** `d:\Flutter\SCHOOL APP`  
**Git Branch:** `main`  
**HEAD Commit:** `8678ef5` (`docs(architecture): complete source-level architecture reconstruction (20 docs)`)  
**Previous Code Commit:** `c8b9d0e` (cleanup) / `dbb48dd` (Batch 3 features)  
**Working Tree:** Clean at baseline capture (`git status --short` empty)  
**Database Verified Live:** PostgreSQL `18.6` (`campusos_dev` on `127.0.0.1:5433`, `infra/.local-pg`)

> [!IMPORTANT]
> This document is the **single canonical baseline** reconciling live source code, live PostgreSQL introspection, and older markdown/CSV reports. Where older documents disagree with source or database state, **source code and live database win**.

## 1. Verified Quantitative Baseline

| Asset / Metric | Live Verified Value | Source / Query Evidence |
|---|---|---|
| Base tables (`public`) | **`207`** (`206` domain + `schema_migrations_history`) | `information_schema.tables` |
| Total columns (`public`) | **`2,396`** | `information_schema.columns` |
| Applied migrations | **`20`** (`0001_phase0_foundation.sql` – `0020_phase20_groups_roles_erp_extensions.sql`) | `schema_migrations_history(id, applied_at)` |
| RLS coverage | **`201/207`** `ENABLE` + `FORCE ROW LEVEL SECURITY` (`0` missing `FORCE`; `6` excluded global/auth tables) | `pg_class` |
| Foreign keys | **`388`** (`10` FK-orphan tables; `4` are domain tables) | `information_schema` |
| DB triggers | **`9`** (immutable `audit_events`, `journal_entries`, `journal_lines`, `protect_system_roles`) | `information_schema.triggers` |
| Custom CampusOS SQL functions | **`11`** (`+1` pgcrypto `fips_mode()`) | `pg_proc` |
| `users` rows (`campusos_dev`) | **`95`** | `SELECT count(*) FROM users` |
| `memberships` distinct `role_id`s | **`18`** (incl. `1` `ROLE-001`, `1` `ROLE-020`, `2` `CUST-*` assigned) | `SELECT role_id, count(*) FROM memberships GROUP BY role_id` |
| `roles` table rows | **`38`** (`34` system `ROLE-001..034` + `4` `CUST-*` custom test remnants) | `SELECT * FROM roles` |
| `outbox_events` rows | **`149`** (`0` pending, `149` published) | `SELECT count(*) FROM outbox_events` |
| NestJS domain modules | **`21`** (`23` controllers, `21` services, `21,679` service LOC, **`338`** REST routes) | `apps/api/src/modules/*` |
| Route auth policies | `182` `ALL_PERM`, `113` `ANY_PERM`, `28` `PUBLIC`, `15` `AUTH_SELF`, **`0`** unannotated | `PermissionsGuard` decorators |
| Next.js Web ERP routes | **`28`** `page.tsx` routes (`30` static prerendered outputs) | `apps/web/src/app/**/page.tsx` |
| Flutter workspace members | **`8`** (`4` primary apps + `4` shared packages; `admin_app`/`company_app` removed in `c8b9d0e`) | `mobile/pubspec.yaml` |
| `campusos_core` Dart wrappers | **`33`** HTTP methods (`18` invoked across apps; `15` unused by apps) | `mobile/packages/campusos_core/lib/campusos_core.dart` |
| Edge Agent (`.NET 10`) | `10` files (`apps/edge-agent/` + `apps/edge-agent.Tests/`) | **Uncompiled locally** (no `dotnet` in `PATH`) |
| Local Redis (`redis-server.exe`) | **Installed (`Redis 8.10.1` via WinGet)**, **not running** on port `6379` | `Get-Command redis-server` |
| Local PostGIS | **Not installed** (`pgcrypto`, `plpgsql` only) | `pg_extension` |
| External vendor creds verified | **`0/12`** live provider credentials configured | `IntegrationRegistryService` |
| Test suites baseline | API `20+1` files, Playwright `19` specs, Flutter `8` test files (`11/11` post-cleanup) | `apps/api/test`, `apps/web/e2e`, `mobile/` |

## 2. Canonical Discrepancy Register (Docs vs Reality)

| ID | Artifact / Doc Claim | Actual Source / Live DB Reality | Resolution |
|---|---|---|---|
| **DISC-01** | `ROLE_ARCHITECTURE.md` / `DATABASE_ARCHITECTURE.md` (at `8678ef5`) claimed "`0` `ROLE-001` users exist in `campusos_dev`" | **`1` `ROLE-001` active user EXISTS** (`super-c102fa3c@campusos.test`, from automated test run) and `1` `ROLE-020` (`agent-1d939de5@campusos.test`). | Update docs immediately; note it is a synthetic test account, not a human production operator. |
| **DISC-02** | `CAMPUSOS_TEST_REPORT.md` states "`10` Flutter members, `13/13` tests" | Repo `c8b9d0e` removed `admin_app` and `company_app`, leaving **`8` Flutter members & `11/11` tests**. | Re-run & update `CAMPUSOS_TEST_REPORT.md` at Stage 6–7. |
| **DISC-03** | `IMPLEMENTATION_PROGRESS.md` & `PHASE_19_GA_READINESS_REPORT.md` say `CampusOS_Ultimate_Merged_Blueprint/` is preserved unmodified, `20` roles (`ROLE-001..020`), `18` migrations, `121` verified features | Blueprint folder deleted in `c8b9d0e`; codebase now has **`34` system roles**, **`20` migrations**, **`207` tables**, **`338` routes**. | Mark `docs/reports/PHASE_0..19` as historical snapshots; keep `docs/architecture/` canonical. |
| **DISC-04** | `.env.example` lists `S3_*`, `WHATSAPP_CLOUD_*`, `MAPS_API_KEY`, `FCM_PROJECT_ID` | Runtime reads `STORAGE_S3_*`, `META_WA_*`, `GOOGLE_MAPS_API_KEY`, `FCM_SERVICE_ACCOUNT_JSON`, plus `29` keys missing from `.env.example` and `21` unused keys in `.env.example`. | Reconcile in **Stage 1** (`env.ts` + `.env.example`). |
| **DISC-05** | Prior summaries claimed "Redis not available locally" | `Redis-8.10.1` **IS installed** via WinGet, just not started as a daemon on `6379`. | Start/verify live Redis rate-limit + Pub/Sub SSE in **Stage 2/6** (and stop cleanly or document). |
| **DISC-06** | `packages/contracts/src/roles.ts` `ROLE-002` permission list | Lists `'migration:manage'` and `'tenant:export:run'` **twice** (lines `208-209` & `217-218`). | Deduplicate in **Stage 1**. |
| **DISC-07** | `CampusOsAppRole` enum in `campusos_core.dart` | Still includes `admin, company` despite both apps being removed in `c8b9d0e`. | Clean enum in **Stage 1/4** after reference grep. |
| **DISC-08** | Prior reports implied "21 role workspaces complete" | `/workspaces` (`626` LOC) renders 21 role cards fed solely by static configs + `/analytics/overview`. | Connect to live role-filtered `GET /extensions/workspace-summary` in **Stage 3**. |
| **DISC-09** | `S3CompatibleStorageAdapter.createSignedUrl()` described as S3 signed URL | Actually creates custom `?X-CampusOS-Signature=` HMAC, **not** standard AWS SigV4 presigned URLs. | Upgrade to real AWS4-HMAC-SHA256 SigV4 in **Stage 2**. |
| **DISC-10** | Event-driven architecture described as active outbox relay | `OutboxRelayService` emits generic org SSE pings only; **0 domain-to-domain consumers** registered. | Add idempotent `OutboxDomainConsumersService` + `event_consumer_receipts` table in **Stage 2**. |
| **DISC-11** | Four primary Flutter apps described as "fully live integrated" | Apps invoke `6–7` repo methods each; `15` `campusos_core` methods are unused; drawer sub-screens keep fallback lists; release APKs stale from `1ef52ba`. | Deep-wire unused wrappers + rebuild 4 fresh APKs in **Stage 4**. |
| **DISC-12** | Root CSVs (`CAMPUSOS_*.csv`) vs `docs/traceability/*.csv` vs `docs/architecture/*.csv` | Three competing CSV layers with mismatched counts (`20` vs `34` vs `43` roles). | Keep `docs/architecture/` canonical and sync/cross-link root trackers in Stage 7. |

## 3. Authoritative Source Precedence

1. **Runtime Source Code & Live PostgreSQL `18.6`** (ground truth of what exists and works).
2. **`docs/architecture/`** (canonical architecture baseline, 24 files including this baseline & 3 new matrices).
3. **Executed Test Results** (`CAMPUSOS_TEST_REPORT.md` & `CAMPUSOS_FINAL_MASTER_IMPLEMENTATION_REPORT.md`).
4. **Legacy Historical Ledgers** (`docs/reports/PHASE_0..19`, `docs/traceability/`, `UI_IMPLEMENTATION_*.md`, `SCHOOLONE_MOBILE_REDESIGN_PLAN.md`) — kept for history, **never** treated as current completion proof.
