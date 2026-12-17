# CAMPUSOS — ULTIMATE GREENFIELD PRODUCT & BUILD BLUEPRINT

**This is the merged and expanded master pack** based on:
1. The earlier CampusOS Greenfield Blueprint Pack.
2. The user-supplied `campusos-v2-starter.zip` from Claude.
3. Additional architecture, product, security, workflow, integration, business and execution decisions documented here.

This ZIP is a build specification, not a completed ERP. It includes an interactive HTML design prototype, a feature catalogue, requirements, architecture, integration strategy, competitor research plan, test strategy, launch plan and autonomous Antigravity execution instructions.

## Product decision
Build a new, India-first, multi-tenant K–12 School Operating System. Benchmark Indian and international leaders. Do not clone any one product or copy proprietary UI, text, code or branding.

## Extract and start
1. Extract this ZIP into a completely new folder, e.g. `D:\Projects\CampusOS`.
2. Open the extracted root folder in Antigravity.
3. Read `09_EXECUTION/00_MASTER_ORCHESTRATOR.md`.
4. Antigravity must begin with Phase 0, inspect every document and the HTML prototype, establish traceability, then execute phases sequentially.
5. It should continue automatically when phase gates pass; stop only for critical security failures, destructive actions, legal/business decisions, production actions or blocked external credentials.
6. Maintain `IMPLEMENTATION_PROGRESS.md` and never reimplement completed work after an interruption.

## Merged design direction
- Clean, friendly, high-contrast interface.
- Atkinson Hyperlegible font as a design candidate; validate font availability/licensing and script coverage.
- Palette: ink `#14213D`, board green `#1F6F5C`, chalk `#F7FAF9`, marigold `#F2A900`, alert `#B3261E`.
- 48px minimum primary touch target; visible focus; 4.5:1 contrast target; screen-reader labels; text scaling; reduced motion.
- Motion is purposeful and brief (~200ms), never distracting.
- Attendance target: mark a class of 40 in under 30 seconds in usability/performance testing.
- Parent fee payment target: complete in three deliberate steps where provider UX allows.
- Excel migration must show row-level errors and dry-run before commit.
- Offline attendance queue must survive app restart and reconcile conflicts.
- Parent account supports multiple children.
- SMS fallback for critical messages when permitted and configured.

## Technology baseline (17 Dec 2026)
- Flutter stable `3.50.3`, bundled Dart `3.14.3`, released 10 Dec 2026. Re-check official stable release before bootstrap and pin exact SDK in CI. Do not use beta/main in production.
- Web ERP and Super Admin: Next.js + TypeScript.
- Mobile: Flutter monorepo with four separately buildable app targets: Parent, Student, Teacher/Staff, Driver. Shared packages. Do not create four duplicated codebases.
- Backend: NestJS modular monolith, PostgreSQL + RLS, transactional outbox, queues, object storage.
- Windows edge agent: .NET LTS service/tray, only after device model validation.

Official Flutter references:
- https://docs.flutter.dev/install/archive
- https://docs.flutter.dev/release/release-notes
- https://flutter.dev/blog/whats-new-in-flutter-3-50

## Evidence status
VERIFIED MATCH / VERIFIED IMPLEMENTED requires UI + API + DB + permissions + E2E evidence.
Other statuses: PARTIAL, UI_ONLY, API_ONLY, MOCK, NOT_STARTED, BLOCKED_EXTERNAL, NOT_VERIFIED, NOT_APPLICABLE.

A route, menu, schema, screenshot, successful build or unit test alone is not proof of a working feature.
