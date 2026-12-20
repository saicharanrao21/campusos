# CampusOS — Master System Architecture

**Audit Baseline:** Post-Phase-22 (`0022`, `39` system roles, `343` routes, live `Redis 8.10.1`, `208` tables, `402` FKs — see [CAMPUSOS_CANONICAL_PROJECT_BASELINE.md](./CAMPUSOS_CANONICAL_PROJECT_BASELINE.md) & [CAMPUSOS_FINAL_MASTER_IMPLEMENTATION_REPORT.md](../reports/CAMPUSOS_FINAL_MASTER_IMPLEMENTATION_REPORT.md))  
**Database Verified Live:** PostgreSQL `18.6` (`campusos_dev`, `127.0.0.1:5433`)  
**Authoritative Location:** `docs/architecture/` (single source of truth for system architecture)

> [!IMPORTANT]
> This document reflects verified source code, live PostgreSQL introspection, and executed automated tests — not theoretical README claims or legacy phase summaries.

## 1. Architectural Style

CampusOS is a **multi-tenant modular monolith** serving K–12 schools, educational trusts, and school groups. It uses a single NestJS/Fastify API process (`apps/api`), a single Next.js 16 App Router Web ERP (`apps/web`), four primary Flutter mobile apps (`mobile/apps/*`), a `.NET 10` Windows Edge Agent (`apps/edge-agent`), and shared TypeScript/Dart contracts.

```mermaid
flowchart TB
  subgraph Clients["Product Surfaces"]
    Web["Web ERP + Super Admin (Next.js 16, 28 routes)"]
    Parent["Parent App (Flutter, ROLE-017)"]
    Student["Student App (Flutter, ROLE-018)"]
    Teacher["Teacher & Staff App (Flutter, ROLE-012)"]
    Driver["Driver App (Flutter, ROLE-015)"]
    Edge["Windows Edge Agent (.NET 10, uncompiled locally)"]
  end

  subgraph Shared["Shared Packages"]
    Contracts["@campusos/contracts (23 files, Zod + RBAC)"]
    UI["@campusos/ui (React tokens/components)"]
    DartPkgs["campusos_core + design + l10n + offline"]
  end

  subgraph Backend["API Modular Monolith (apps/api)"]
    Guards["AuthSessionGuard -> PermissionsGuard (fail-closed)"]
    RateLimit["RedisService Rate Limiter (in-memory fallback)"]
    Modules["21 NestJS Domain Modules (23 controllers, 343 routes)"]
    Infra["OutboxRelayService (EventEmitter SSE) + Adapters"]
  end

  subgraph Data["Persistence & External"]
    PG["PostgreSQL 18.6 (207 tables, 201 FORCE RLS, 388 FKs)"]
    Redis["Redis / Valkey (optional locally)"]
    S3["S3 / MinIO (config_required)"]
    Vendors["Payments / SMS / WA / Email / Push / Maps (config_required)"]
  end

  Web --> UI
  Web --> Contracts
  Parent & Student & Teacher & Driver --> DartPkgs
  Web & Parent & Student & Teacher & Driver -->|"HTTPS REST /api/v1 + SSE"| RateLimit
  Edge -.->|"HMAC JSON sync (gated)"| RateLimit
  RateLimit --> Guards --> Modules
  Modules --> Contracts
  Modules -->|"withTenantContext (is_local=true)"| PG
  Modules --> Infra
  Infra --> Redis
  Infra --> S3
  Infra --> Vendors
  Infra -.->|"SSE /extensions/events/stream"| Web
```

## 2. Ecosystem Snapshot (Verified at `c8b9d0e`)

| Dimension | Verified Count / State | Primary Evidence |
|---|---|---|
| NestJS domain modules | 21 folders (`23` controllers, `338` REST routes) | `apps/api/src/modules/*` |
| Route auth classification | `182` `ALL_PERM`, `113` `ANY_PERM`, `28` `PUBLIC`, `15` `AUTH_SELF`, **`0` unannotated** | `PermissionsGuard` + `API_APPLICATION_MAPPING.csv` |
| PostgreSQL base tables | `207` (`206` domain + `schema_migrations_history`) | Live `campusos_dev` catalog |
| RLS coverage | `201/207` `ENABLE` + `FORCE ROW LEVEL SECURITY` (`6` global/auth tables excluded) | `DATABASE_ARCHITECTURE.md` |
| Foreign keys / triggers / SQL functions | `388` FKs, `9` triggers, `11` custom CampusOS SQL functions (`+1` pgcrypto `fips_mode`) | Live `campusos_dev` catalog |
| Schema & migrations | `20` Drizzle schema files, `20` up + `20` down SQL migrations (`0001`–`0020`) | `apps/api/src/database/` |
| System roles | `34` seeded (`ROLE-001`–`ROLE-034`) + `4` `CUST-*` test remnants in dev DB | `packages/contracts/src/roles.ts` + live `roles` table |
| Web ERP routes | `28` Next.js `page.tsx` routes (`30` static outputs incl. built-ins) | `apps/web/src/app/**/page.tsx` |
| Primary Flutter apps | `4` (`parent_app`, `student_app`, `teacher_app`, `driver_app`) + `4` shared Dart packages | `mobile/pubspec.yaml` |
| Removed mobile apps | `admin_app` and `company_app` deleted in `c8b9d0e` (consolidated into Web ERP & `/super-admin`) | Git commit `c8b9d0e` |
| Outbox event producers | `25` unique `enqueueOutboxEvent` calls (`5` separate `lifecycle_events` writes) | `EVENT_ARCHITECTURE.md` |
| API-to-UI wiring | `244` `CONSUMED`, `93` `API_ONLY_NO_UI_CONSUMER`, `1` `CORE_WRAPPER_UNUSED_BY_APPS` | `API_APPLICATION_MAPPING.csv` |
| Feature matrix status (`78` items) | `54` `VERIFIED IMPLEMENTED`, `15` `PARTIAL`, `9` `GATED / PROVIDER DEPENDENT` | `FEATURE_IMPLEMENTATION_MATRIX.csv` |
| External vendor credentials | `0/12` live vendor integrations verified locally | `INTEGRATION_ARCHITECTURE.md` |
| Toolchain gaps | No `.NET 10` SDK locally; Windows host (no iOS/Xcode); no PostGIS extension locally | `ENVIRONMENT` & `DEPENDENCY_MAP.md` |

## 3. Core Architectural Invariants

1. **Fail-closed authorization**: `AppModule` registers `AuthSessionGuard` and `PermissionsGuard` globally (`APP_GUARD`). Any non-public route lacking `@AuthenticatedSelf()`, `@RequirePermissions()`, or `@RequireAnyPermissions()` throws `403 Forbidden`.
2. **Transaction-local multi-tenancy**: `DatabaseService.withTenant()` delegates to `withTenantContext()` (`apps/api/src/database/rls.ts`), executing `set_config(..., true)` for `app.org_id`, `app.school_id`, `app.campus_id`, `app.user_id`, `app.is_platform_admin`, and `app.auth_lookup` inside a PostgreSQL transaction to prevent connection-pool bleed.
3. **Immutable financial & audit records**: Database triggers enforce append-only integrity on `audit_events`, `journal_entries`, and `journal_lines`, while `protect_system_roles` blocks tampering with `is_system = true` rows in `roles`.
4. **Domain separation for money**: School fee collections (`school_fee_collection`) and CampusOS SaaS billing (`campusos_saas_billing`) remain strictly separated in `PaymentGatewayRegistry`; stored-value wallets and split settlements are gated pending regulatory/KYC approval (canteen renamed to **Meal Ledger**).
5. **Single backend owner per domain**: NestJS modules show **zero circular module imports**; shared cross-module dependencies flow strictly into `saas` and `identity`.

## 4. Major Structural Gaps (Summary)

Full details live in [ARCHITECTURE_GAPS_AND_CONFLICTS.md](./ARCHITECTURE_GAPS_AND_CONFLICTS.md):

1. **Env-var naming drift**: `29` runtime env vars are absent from `.env.example`, and `21` keys in `.env.example` are unused by code (notably `STORAGE_S3_*` vs `S3_*`, `META_WA_*` vs `WHATSAPP_CLOUD_*`, `GOOGLE_MAPS_API_KEY` vs `MAPS_API_KEY`).
2. **No domain-to-domain outbox consumers**: `OutboxRelayService` emits generic SSE notifications per organization, but zero NestJS domain modules subscribe to each other's outbox events.
3. **Partial mobile live wiring & stale APKs**: Each primary Flutter app calls `6–7` repository methods live, while deep drawer sub-screens still carry local/static fallback state. Local release APKs on disk were built at `1ef52ba`, before `dbb48dd` Dart changes.
4. **Role & permission drift**: `5` operational profiles requested in the blueprint (`Purchase/Procurement Manager`, `Reception Supervisor`, `Hostel Manager`, `Activity Coordinator`, `Sports Coordinator`) are not seeded system roles, and `packages/contracts/src/roles.ts` contains duplicate entries in `ROLE-002` (`migration:manage`, `tenant:export:run`).
5. **Single unified `/workspaces` page**: The 21 role workspaces share `apps/web/src/app/workspaces/page.tsx` (`626` LOC) backed only by `/analytics/overview` plus static tile configs.
6. **Hardware/cloud/OS gates**: `.NET 10` Edge Agent is uncompiled locally, iOS builds require macOS/Xcode, PostGIS is absent locally, and live vendor credentials are unconfigured.

## 5. Companion Documents Index

- **Applications & Roles:** [APPLICATION_ARCHITECTURE.md](./APPLICATION_ARCHITECTURE.md), [ROLE_ARCHITECTURE.md](./ROLE_ARCHITECTURE.md), [ROLE_PERMISSION_MATRIX.csv](./ROLE_PERMISSION_MATRIX.csv)
- **Modules & Data:** [MODULE_ARCHITECTURE.md](./MODULE_ARCHITECTURE.md), [DATABASE_ARCHITECTURE.md](./DATABASE_ARCHITECTURE.md), [DATABASE_ERD.md](./DATABASE_ERD.md)
- **APIs & Flows:** [API_ARCHITECTURE.md](./API_ARCHITECTURE.md), [API_APPLICATION_MAPPING.csv](./API_APPLICATION_MAPPING.csv), [WORKFLOW_ARCHITECTURE.md](./WORKFLOW_ARCHITECTURE.md), [APPLICATION_DATA_FLOW.md](./APPLICATION_DATA_FLOW.md), [SCREEN_TO_API_TRACEABILITY.csv](./SCREEN_TO_API_TRACEABILITY.csv)
- **Events, Integrations & Security:** [EVENT_ARCHITECTURE.md](./EVENT_ARCHITECTURE.md), [INTEGRATION_ARCHITECTURE.md](./INTEGRATION_ARCHITECTURE.md), [NOTIFICATION_ARCHITECTURE.md](./NOTIFICATION_ARCHITECTURE.md), [TENANT_SECURITY_ARCHITECTURE.md](./TENANT_SECURITY_ARCHITECTURE.md)
- **Repository & Remediation:** [PROJECT_DIRECTORY_ARCHITECTURE.md](./PROJECT_DIRECTORY_ARCHITECTURE.md), [DEPENDENCY_MAP.md](./DEPENDENCY_MAP.md), [FEATURE_IMPLEMENTATION_MATRIX.csv](./FEATURE_IMPLEMENTATION_MATRIX.csv), [ARCHITECTURE_GAPS_AND_CONFLICTS.md](./ARCHITECTURE_GAPS_AND_CONFLICTS.md)
