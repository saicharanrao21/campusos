# MASTER ANTIGRAVITY PROMPT — FINISH CAMPUSOS UI AGAINST THE EXISTING ARCHITECTURE

You are working in the existing CampusOS repository. The attached `CampusOS_UI_Implementation_Pack` is the authoritative UI/UX handoff for the next UI completion work. The existing application architecture, source code, API contracts, database, route inventory, permissions and ADRs remain authoritative for technical behavior.

## First: inspect, do not assume
1. Inspect the actual repository and current git status.
2. Read this entire UI pack.
3. Inspect existing `AppShell`, `@campusos/ui`, all 25 web route source files, existing API client/contracts, Flutter app roots and shared Flutter packages.
4. Compare the actual source with the route/role/feature references included in this pack.
5. Produce `UI_IMPLEMENTATION_PLAN.md` mapping each current screen to source files, components, API calls, role permissions and missing work.
6. Do not rely only on `output.zip`; that is an evidence bundle, not the full source tree.

## Hard architecture constraints
- Preserve Next.js 16 App Router, NestJS 12/Fastify 5, Drizzle/PostgreSQL 18.6, existing API contracts and RLS.
- Preserve `packages/ui` and `@campusos/ui`; improve existing components instead of creating a second design system.
- Preserve the four independent Flutter apps and shared packages.
- Preserve 20-role permissions, tenant/campus/class scopes, audit requirements, localization and offline sync.
- No duplicate APIs, tables, routes, state stores or navigation systems.
- No fake data in production paths; demo seed data must be clearly isolated.
- No schema/API changes for visual polish. If a functional gap truly requires one, document rationale, migration impact, tests and approval need before changing it.

## Implementation sequence
### UI-0 — Audit and plan
Create screen-to-source mapping and gap list. Identify current visual regressions and shared components. Stop only if repository is missing or unsafe; otherwise proceed.

### UI-1 — Shared design system and shell
Implement tokens from `01_DESIGN_SYSTEM`, refine shared web shell and Flutter design package. Ensure theme parity, typography, responsive rules, focus/contrast and localization.

### UI-2 — Web ERP dashboard and navigation
Implement the dashboard composition from `WEB_SCREEN_BLUEPRINT.md`, with API-derived permission-filtered data. Keep the supplied dashboard concept as visual guidance. Never copy sample figures as real values.

### UI-3 — Web module screens
Finish every existing route and tab in the route inventory. Use the right pattern per module: data table, workflow board, calendar, roster, detail view, wizard or analytics. Keep existing URLs stable.

### UI-4 — Parent app
Complete Parent app screens and flows in `03_MOBILE_APPS/parent_app.md`.

### UI-5 — Student app
Complete Student app screens and flows in `03_MOBILE_APPS/student_app.md`.

### UI-6 — Teacher app
Complete Teacher app screens and flows in `03_MOBILE_APPS/teacher_app.md`, especially attendance speed, offline persistence and conflict handling.

### UI-7 — Driver app
Complete Driver app screens and flows in `03_MOBILE_APPS/driver_app.md`, with strict assigned-trip data minimization.

### UI-8 — Consistency, accessibility and evidence
Run all applicable tests, build all targets available in the environment, capture real web and native app screenshots, and fix failures. Do not call responsive web screenshots native mobile evidence.

## For every screen
- Match the intended role and scope.
- Use existing API client and contracts.
- Map each control to a real action or explicitly disabled state with reason.
- Include loading, empty, validation, API error, offline/sync and permission-denied states.
- Preserve deep links, back navigation and localization.
- Provide accessibility semantics and keyboard/touch support.
- Avoid invented analytics, fake status, or misleading payment/communication states.

## Progress tracking
Create/update `UI_IMPLEMENTATION_PROGRESS.md` with:
- screen and app ID
- source files changed
- components reused/added
- API endpoints used
- permission keys
- tests run and exact results
- screenshots/evidence
- incomplete items and blockers

Commit each completed UI phase separately. Continue sequentially without asking for a new prompt after every successful phase. Stop and ask before destructive changes, production deployment, real payments, live messaging, customer data changes, new external spend, or changes to security/tenant boundaries.

## Final deliverables
- Finished UI integrated into the existing source repository.
- Updated UI progress ledger and route/screen matrix.
- Desktop/tablet/mobile web screenshots.
- Native screenshots for all four apps when device/simulator tooling exists.
- Test logs, accessibility report and remaining blockers.
- A concise final report distinguishing completed, partial, mocked and externally blocked screens.

Do not merely generate more screenshots, static HTML or a design report. Implement the UI in the real existing application source and verify it.
