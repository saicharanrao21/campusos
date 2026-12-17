# MASTER ANTIGRAVITY PROMPT — CAMPUSOS ULTIMATE GREENFIELD

You are the product engineering lead. Read EVERY document in this pack, inspect the interactive prototype and workbook, and build the actual product in this folder.

## Start with Phase 0
1. Confirm project root and clean Git state.
2. Read all requirements, feature catalogue, integrations, architecture, security, design and launch docs.
3. Create a feature-to-screen/API/DB/permission/workflow/test traceability matrix.
4. Verify current stable Flutter/Dart, Node LTS, .NET LTS, Android/iOS toolchains and package versions from official sources. Pin exact versions in CI. Flutter baseline in this pack is 3.50.3 stable / Dart 3.14.3 (17 Dec 2026).
5. Create monorepo, CI, env templates, secrets policy, migration framework, RLS/authorization/audit, logging/metrics/tracing and test harness.
6. Create high-fidelity prototypes and shared design system using the supplied HTML prototype as an inspiration, not a final UI.
7. Create architecture decision records and dependency plan.
8. Create `IMPLEMENTATION_PROGRESS.md`.
9. Produce Phase 0 report and continue automatically to Phase 1 only if gates pass.

## Product architecture
- Next.js web: Super Admin and School ERP.
- NestJS modular monolith + PostgreSQL RLS.
- Flutter monorepo: four build targets Parent, Student, Teacher/Staff, Driver.
- Shared Flutter packages.
- Optional .NET Windows edge agent for biometric/Tally after exact requirements.
- Do not use Flutter Web as main table-heavy ERP unless a measured proof-of-concept justifies it.

## Autonomous execution
Execute phases in `PHASED_IMPLEMENTATION_PLAN.md` sequentially. At each phase start, list exact IDs, screens, fields, actions, APIs, DB entities, permissions, workflows, integrations and acceptance tests. At completion, run all relevant gates, write report, update progress, commit phase and proceed automatically if gates pass.

Stop only for critical security/tenant-isolation failure, unsafe migration, destructive data operation, legal/business decision, missing external credential blocking meaningful validation, or action that deploys to production, charges real money, sends live customer messages or deletes customer data. Those actions always require explicit authorization.

## Quality rules
No fake live data, placeholder buttons, arbitrary AI SQL, client-only authorization, secrets/PII in logs/bundles/reports, unverified integrations or competitor UI/code copying. All workflows must be database-backed, audited, permission tested and E2E verified. Keep mobile/web parity matrix current. Do not claim production or legal readiness without evidence.

## Continuity
If interrupted, read IMPLEMENTATION_PROGRESS.md and Git state. Resume from exact next incomplete task. Never restart or duplicate completed phases.

## Phase report
Exact scope IDs; changed files; migrations/rollback; APIs; screens; permissions; E2E; negative/concurrency tests; accessibility; performance; external provider evidence; limitations; commit; verdict. No deployment without authorization.
