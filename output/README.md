# CampusOS — Complete Architecture, Route Map, Features & Screenshots Output Bundle

Open **[index.html](index.html)** in any browser for an interactive searchable portal covering the architecture, route map, all 155 features, and all **104 captured screenshots**.

## Contents of `output/`

- **[index.html](index.html)** — Unified visual web portal with searchable Route Map, 155-Feature Matrix, Architecture diagrams, and full Screenshot Gallery.
- **[ARCHITECTURE.md](ARCHITECTURE.md)** — Bounded contexts, PostgreSQL 18.6 `FORCE RLS` schema (193 tables across 18 reversible migrations), 20 RBAC roles, cryptography/DR controls, and `ADR-001`–`ADR-013`.
- **[ROUTE_MAP.md](ROUTE_MAP.md)** — Complete map of **25 Web Routes**, **303 REST API Endpoints** (22 controllers), **4 Flutter Mobile Apps**, and the `.NET 10` Edge Agent (`routes_inventory.json` also included).
- **[FEATURES.md](FEATURES.md)** — Full catalog of **155 Features**, **20 Workflows**, **10 Integrations**, and **24 Verification Tests** (121 `VERIFIED_IMPLEMENTED`, 32 `PARTIAL`, 2 `GATED_EVALUATION`, 24/24 tests `PASSED`).
- **[docs/](docs/)** — Self-contained copies of [ADR-001_TO_013.md](docs/ADR-001_TO_013.md), [OPERATIONAL_RUNBOOKS.md](docs/OPERATIONAL_RUNBOOKS.md), [IMPLEMENTATION_PROGRESS.md](docs/IMPLEMENTATION_PROGRESS.md), [PHASE_19_GA_READINESS_REPORT.md](docs/reports/PHASE_19_GA_READINESS_REPORT.md), and all 5 traceability CSV matrices under `docs/traceability/`.
- **[screenshots/](screenshots/)** — **104** full-page Chromium screenshots:
  - `01_public_surfaces/` (**8** screenshots): Home (`en` + Telugu `te`), Sign-In, Org Onboarding, Public School Microsite (`/site`), Public Portal (`/portal`), Status, Design System, and ERP Overview.
  - `02_live_modules/` (**85** screenshots): Every authenticated workspace route + every `AppShell` sidebar tab populated against PostgreSQL 18.6 (`/security`, `/billing`, `/super-admin`, `/setup`, `/admissions`, `/portal`, `/students`, `/migration`, `/attendance`, `/finance`, `/exams`, `/communications`, `/hr`, `/transport`, `/operations`, `/lms`, `/integrations`, `/analytics`, `/compliance`, `/erp`).
  - `03_mobile_viewports/` (**5** screenshots): Responsive `390x844` mobile web viewports (`/`, `/site`, `/portal`, `/attendance`, `/lms`).
  - `04_blueprint_prototype/` (**6** screenshots): All 6 screens of the authoritative Blueprint HTML prototype (`11_PROTOTYPE/index.html`).
