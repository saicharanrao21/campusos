# CampusOS — Project Directory Architecture

**Audit Baseline:** Commit `c8b9d0e` (cleaned repo — `302` obsolete/reference files removed including `output/`, `output.zip`, `SchoolOne-All-Apps/`, `CampusOS_UI_Implementation_Pack/`, `CampusOS_Ultimate_Merged_Blueprint/`, `mobile/apps/admin_app/`, `mobile/apps/company_app/`).

## 1. Verified Current Directory Tree (with Source File Counts)

```text
d:\Flutter\SCHOOL APP\
├── .github/                              # CI workflow(s) (1 file)
├── apps/
│   ├── api/                              # NestJS 12 + Fastify + Drizzle + PG18 (172 src files)
│   │   ├── src/common/                   # AuditAndOutboxService, correlation, logger, metrics
│   │   ├── src/config/                   # env.ts (Zod env loader)
│   │   ├── src/database/                 # db.module.ts, rls.ts, schema/ (20), migrations/ (40 up+down)
│   │   ├── src/infrastructure/           # redis, outbox-relay, storage, email, payment-gateway, external-adapters
│   │   ├── src/modules/                  # 21 domain modules (23 controllers, 343 routes)
│   │   ├── src/security/                 # permissions.guard.ts
│   │   └── test/                         # 21 API integration test files
│   ├── web/                              # Next.js 16 App Router Web ERP + Super Admin (57 src files)
│   │   ├── e2e/                          # 19 Playwright spec files
│   │   └── src/app/                      # 28 page.tsx routes
│   ├── edge-agent/                       # .NET 10 Windows Service (8 files; uncompiled locally)
│   └── edge-agent.Tests/                 # .NET 10 xUnit project (2 files; uncompiled locally)
├── packages/
│   ├── contracts/                        # @campusos/contracts (23 TS files: Zod schemas, roles, tokens, money, events)
│   └── ui/                               # @campusos/ui (9 files: components/, styles/, index.ts)
├── mobile/                               # Flutter multi-package workspace (8 members)
│   ├── apps/
│   │   ├── parent_app/                   # ROLE-017 Flutter app (56 files)
│   │   ├── student_app/                  # ROLE-018 Flutter app (56 files)
│   │   ├── teacher_app/                  # ROLE-012 Flutter app (56 files)
│   │   └── driver_app/                   # ROLE-015 Flutter app (55 files)
│   └── packages/
│       ├── campusos_core/                # Dio client, SecureTokenVault, 33-method repository (3 files)
│       ├── campusos_design/              # SchoolOne tokens, theme, shared auth gate & screens (8 files)
│       ├── campusos_l10n/                # en / te / hi localizations (3 files)
│       └── campusos_offline/             # Encrypted KV offline sync queue (3 files)
├── infra/                                # docker-compose.yml, postgres-init.sql, dev-pg.ps1, SECRETS_POLICY.md (+ .local-pg gitignored)
├── docs/
│   ├── architecture/                     # NEW authoritative 20-document reconstruction (this folder)
│   ├── adr/                              # ADR-001_TO_013.md
│   ├── reports/                          # PHASE_0..19 reports (legacy historical snapshots!)
│   ├── runbooks/                         # OPERATIONAL_RUNBOOKS.md
│   ├── security/                         # ROLES_AND_PERMISSIONS.md (legacy; superseded by ROLE_ARCHITECTURE.md)
│   ├── toolchains/                       # TOOLCHAIN_AND_DEPENDENCY_PLAN.md
│   └── traceability/                     # 5 legacy CSVs (duplicate/older vs root CSVs & docs/architecture/)
└── [12 root MD/CSV governance files]     # See consolidation audit below
```

## 2. Target Directory Structure Assessment

The actual repository structure **already matches** the recommended clean monorepo layout (`apps/web`, `apps/api`, `apps/edge-agent`, `apps/edge-agent.Tests`, `mobile/apps/{parent,student,teacher,driver}_app`, `mobile/packages/campusos_{core,design,l10n,offline}`, `packages/{contracts,ui}`, `infra`, `docs/architecture`). **No destructive folder moves are recommended.**

## 3. Duplicate & Stale Documentation Flagged (Do NOT Delete Without Approval)

Three competing documentation layers currently exist:

| Location | Files | Status & Conflict Risk |
|---|---|---|
| **`docs/architecture/`** (NEW) | `20` files | **Authoritative** source-verified reconstruction at `c8b9d0e` |
| **Repo Root** | `12` files (`CAMPUSOS_DEPLOYMENT_READINESS.md`, `CAMPUSOS_FEATURE_MATRIX.csv`, `CAMPUSOS_INTEGRATION_MATRIX.csv`, `CAMPUSOS_MASTER_SOURCE_AUDIT.md`, `CAMPUSOS_ROLE_PERMISSION_MATRIX.csv`, `CAMPUSOS_SCREEN_INVENTORY.csv`, `CAMPUSOS_SECURITY_REMEDIATION_REPORT.md`, `CAMPUSOS_TEST_REPORT.md`, `IMPLEMENTATION_PROGRESS.md`, `SCHOOLONE_MOBILE_REDESIGN_PLAN.md`, `UI_IMPLEMENTATION_PLAN.md`, `UI_IMPLEMENTATION_PROGRESS.md`) | Mixed historical plans + active trackers — duplicate role/feature/integration CSVs |
| **`docs/traceability/` & `docs/reports/` & `docs/security/`** | `29` files (`PHASE_0..19_REPORT.md`, `PHASE_19_GA_READINESS_REPORT.md`, `ROLES_AND_PERMISSIONS.md`, `5` CSVs) | **Stale pre-Batch-2/3 snapshots** (e.g. `PHASE_19_GA_READINESS_REPORT.md` predates migration `0020`, `ROLE-021..034`, and `admin_app`/`company_app` removal!) |

**Recommended consolidation (after user sign-off):** Keep `docs/architecture/` as the single architecture authority; archive `docs/reports/` and old plans under `docs/archive/`, keep only live execution ledgers (`IMPLEMENTATION_PROGRESS.md`, `CAMPUSOS_TEST_REPORT.md`) updated and cross-linked.
