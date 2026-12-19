# CampusOS — Master Source Audit

- **Audit Date:** `2026-12-19`
- **Repository:** `d:\Flutter\SCHOOL APP` (branch `main`, HEAD `b01e6dc`)
- **Working Tree:** Clean except untracked reference folder `SchoolOne-All-Apps/`
- **Mode:** Strictly read-only inspection against the supplied **CampusOS Complete Master Product Blueprint** (plus `CampusOS_UI_Implementation_Pack/`, `CampusOS_Ultimate_Merged_Blueprint/`, `SchoolOne-All-Apps/`, and existing repo docs). **No source code was modified.**
- **UI Constraint Confirmed:** Keep the **current UI design system** (`#5B4BF5 → #4F46E5 → #3B6CF6` gradient hero/sidebar, `#F2F6F3` canvas, pastel tiles, white rounded cards, `Atkinson Hyperlegible` + `Noto Sans Devanagari` + `Noto Sans Telugu`) per user instruction: *"Use the same UI as we have now."*

> **Status Summary:** CampusOS already has a substantial, tested full-stack monorepo (`193` SQL/Drizzle tables, `303` REST endpoints, `26` web `page.tsx` routes, `6` standalone Android Flutter apps, and a `51`-line `.NET 10` Edge Agent stub). Do **not** rewrite or recreate the repository. However, several **security issues** (fail-open guard on 20 routes, unauthenticated DLR webhook, unguarded sandbox payment capture in production, plaintext offline queue), **infrastructure gaps** (unused Redis/Valkey, MinIO/S3, Mailpit, no outbox worker, no Phone OTP, no iOS targets, no PostGIS), **live integration gaps** (`0/10` production provider SDKs/credentials), and **blueprint scope conflicts** (`company_app`, `admin_app`, `school_groups`, custom roles) must be reviewed and approved before further implementation.

---

## 1. Existing Project Structure

```text
d:\Flutter\SCHOOL APP\
├── apps\
│   ├── api\                    # NestJS 12 + Fastify 5 + Drizzle ORM + PostgreSQL 18.6 API
│   ├── web\                    # Next.js 16.5.3 App Router + React 19.3.1 ERP & Super Admin
│   └── edge-agent\             # .NET 10 C# Worker stub (CampusOsEdgeAgent.csproj, Program.cs)
├── packages\
│   ├── contracts\              # Shared Zod schemas, role matrix, money (paise), events, stale tokens
│   └── ui\                     # Shared React design system (SchoolOne × CampusOS tokens & widgets)
├── mobile\                     # Flutter/Dart Melos workspace (Android targets only; ios=False)
│   ├── packages\
│   │   ├── campusos_core\      # REST API client + FlutterSecureStorage token vault
│   │   ├── campusos_design\    # SchoolOne Material 3 theme, shell, widgets, bus map
│   │   ├── campusos_l10n\      # English / Telugu / Hindi strings
│   │   └── campusos_offline\   # Durable JSON queue & zero-silent-overwrite sync engine
│   └── apps\
│       ├── parent_app\         # Standalone Android app (com.campusos.campusos_parent_app)
│       ├── student_app\        # Standalone Android app (com.campusos.campusos_student_app)
│       ├── teacher_app\        # Standalone Android app (com.campusos.campusos_teacher_app)
│       ├── driver_app\         # Standalone Android app (com.campusos.campusos_driver_app)
│       ├── admin_app\          # Standalone Android app (ADDED in SO-6; conflict vs Blueprint)
│       └── company_app\        # Standalone Android app (ADDED in SO-7; conflict vs Blueprint 2.F)
├── infra\                      # docker-compose.yml (PostGIS 18, Valkey 8, MinIO, Mailpit), dev-pg.ps1, SECRETS_POLICY.md, .local-pg\
├── .github\workflows\ci.yml    # GitHub Actions (ts-checks + flutter-checks; no APK/iOS/.NET builds)
├── docs\                       # ADRs (001-013), phase reports (0-19), runbooks, security, traceability CSVs
├── output\ & output.zip        # Generated architecture/screenshot evidence bundle
├── CampusOS_Ultimate_Merged_Blueprint\  # Original authoritative blueprint & prototype (unmodified)
├── CampusOS_UI_Implementation_Pack\     # UI implementation pack & prototype
├── SchoolOne-All-Apps\         # Untracked reference folder (7 external APKs)
└── *.md                        # IMPLEMENTATION_PROGRESS.md, UI_IMPLEMENTATION_PLAN.md, UI_IMPLEMENTATION_PROGRESS.md, SCHOOLONE_MOBILE_REDESIGN_PLAN.md
```

**Local Toolchain (verified):** Node `v24.19.0`, npm `11.17.0`, PostgreSQL `18.6` (local cluster on `:5433`), Flutter `3.47.0` / Dart `3.13.0` (CI pins Flutter `3.50.3` / Node `24.24.0`), `.NET 10` SDK not installed locally.

---

## 2. Existing Applications

| Application | Path | Stack / Target | Actual State | Blueprint Alignment |
| --- | --- | --- | --- | --- |
| **CampusOS Web ERP + Super Admin** | `apps/web` | Next.js `16.5.3` / React `19.3.1` / TypeScript | `26` `page.tsx` routes (`28` Next.js build outputs), `24/26` call `apiFetch`, styled with SchoolOne UI | Matches **2.A** & **2.F** (Super Admin lives in Web at `/super-admin`) |
| **Parent App** | `mobile/apps/parent_app` | Flutter (Android **only**, `ios=False`) | Redesigned SchoolOne M3 UI; `4` API refs in `parent_models.dart`, optional live login + offline preview | Matches **2.B** (missing iOS target & full live CRUD wiring) |
| **Student App** | `mobile/apps/student_app` | Flutter (Android **only**, `ios=False`) | Redesigned SchoolOne M3 UI; `4` API refs in `student_models.dart`, optional live login + offline preview | Matches **2.C** (missing iOS target & full live CRUD wiring) |
| **Teacher & Staff App** | `mobile/apps/teacher_app` | Flutter (Android **only**, `ios=False`) | Redesigned SchoolOne M3 UI; `3` API refs in `teacher_models.dart`, offline `<30s` 40-student sync + conflict review | Matches **2.D** (missing iOS target, full lesson/exam/LMS live API wiring) |
| **Driver App** | `mobile/apps/driver_app` | Flutter (Android **only**, `ios=False`) | Redesigned SchoolOne M3 UI; `3` API refs in `driver_models.dart`, safety lock, live map, minimal PII, SOS | Matches **2.E** (missing iOS target, background GPS & real map SDK) |
| **Admin App** *(extra)* | `mobile/apps/admin_app` | Flutter (Android **only**, `ios=False`) | Added in `f158e43` (`SO-6`); 9-role office switcher, `23` API refs in `admin_models.dart` | **CONFLICT:** Blueprint §14 lists only 4 mobile apps |
| **Company App** *(extra)* | `mobile/apps/company_app` | Flutter (Android **only**, `ios=False`) | Added in `f158e43` (`SO-7`); 5-role SaaS switcher, `15` API refs in `company_models.dart` | **CONFLICT:** Blueprint §2.F explicitly says *"Do not create a separate Company mobile app by default."* |
| **Windows Edge Agent** | `apps/edge-agent` | `.NET 10` (`net10.0` Worker SDK) | `51`-line `Program.cs` class library + `Console.WriteLine` stub; HMAC batch signer only | **PARTIAL/STUB:** Missing Windows Service host, SQLite queue, retry worker, ZKTeco/eSSL/Tally connectors; not compiled locally |

---

## 3. Existing Modules (`apps/api/src/modules`)

`22` controllers across `17` domain modules plus `health`, `identity`, `tenancy`, and `platform`:

| Module | Controller(s) | Route Count | Domain Scope |
| --- | --- | ---: | --- |
| `academics` | `academics.controller.ts` | 13 | Allocations, timetable, substitutions, attendance sessions/records/sync/corrections, student leaves |
| `admissions` | `admissions.controller.ts` | 27 | Sources, enquiries, follow-ups, applications, docs, assessments, waitlists, offers, sandbox payments, dedupe, convert, public applicant portal |
| `analytics` | `analytics.controller.ts` | 8 | Overview, saved reports, multi-campus BI, Safe AI semantic query/drafting, anomalies |
| `communication` | `communication.controller.ts` | 16 | Providers, templates, policies, preferences, comm wallet, campaigns, dispatch/retry, DLR webhook, push devices, inbox, threads |
| `compliance` | `audit.controller.ts`, `compliance.controller.ts` | 8 | Immutable audit log read, retention policies, legal holds, erasure jobs, KMS rotation, DR drill records |
| `exams` | `exams.controller.ts` | 30 | Curriculum outcomes, lesson plans, homework, syllabus, interventions, terms/exams/schedules, question banks, CBT, rubrics, marks/moderation, admit/report cards, QR verify |
| `finance` | `finance.controller.ts` | 18 | Fee heads/structures/installments/invoices/concessions, chart of accounts/journals, cash sessions, payment intents, sandbox Razorpay webhook, refunds, bank recon, vendors/expenses, Tally XML export |
| `health` | `health.controller.ts` | 3 | `/health`, `/ready`, `/metrics` (Prometheus-style) |
| `hr` | `hr.controller.ts` | 17 | Departments, employees, onboarding, staff attendance, leave types/requests, salary structures, payroll runs/payslips, expense claims, CPD, exits |
| `identity` | `auth.controller.ts` | 10 | Register org, login (password + TOTP MFA), refresh, MFA setup/verify, switch-scope, sessions list/revoke, logout, `/auth/me` |
| `integrations` | `integrations.controller.ts` | 10 | Credential refs, API clients, outbound webhooks/test/replay, biometric device pairing, edge-agent punch ingest, Tally bridge sync, regulatory exports |
| `lms` | `lms.controller.ts` | 22 | Courses, units, resources, assignments/submissions, live sessions, quizzes/submissions, portfolios, discussions, principal dashboard, public microsite, locale pref |
| `migration` | `migration.controller.ts` | 11 | CSV/XLSX import jobs, dry-run/errors, duplicate merge, rollback, tenant export jobs |
| `operations` | `operations.controller.ts` | 18 | Library books/loans/returns, hostel rooms/allocations, inventory/stock/assets, front office/visitors, clinic visits, canteen items/orders, facility bookings, alumni events |
| `platform` | `support-access.controller.ts` | 5 | Consented support access requests/list/approve/impersonation/revoke |
| `saas` | `saas.controller.ts`, `support-tickets.controller.ts` | 25 | Public status/plans, super-admin overview/plans/subscriptions/invoices/credit notes/flags/incidents, tenant billing/usage/domains/branding, support tickets |
| `school-setup` | `school-setup.controller.ts` | 16 | School profiles, buildings, rooms, AY, terms, holidays, grades, sections, houses, frameworks, subjects, custom forms, numbering rules, role delegations, campus policies |
| `students` | `students.controller.ts` | 30 | Student 360, identifiers, addresses, guardians, authorized pickups, docs, health, privacy notices, DPDP consents, DSR, discipline, interventions, gate passes, transfers, promotions, certificates/QR verify, alumni |
| `tenancy` | `tenancy.controller.ts` | 5 | Hierarchy, create school/campus, invitations/accept |
| `transport` | `transport.controller.ts` | 11 | Vehicles, routes/stops, student assignments, trips start/GPS/boarding/complete, incidents, maintenance |

**Total:** `22` controllers, **`303` REST endpoints** under `/api/v1`.

---

## 4. Existing Screens and Routes

### 4.1 Web ERP Routes (`apps/web/src/app`, `26` `page.tsx` files)

| Route | `apiFetch` Calls | Primary Role / Function |
| --- | ---: | --- |
| `/` | 0 | CampusOS Surface Launcher Hub (links to modules, 6-APK showcase, events, beyond-market summary) |
| `/design-system` | 0 | Live SchoolOne × CampusOS component & token gallery |
| `/login` | 3 | Organization provisioning (`register-org`) + email/password + TOTP MFA sign-in |
| `/security` | 13 | Active sessions, scope switching, TOTP MFA setup, tenancy hierarchy, invitations, consented support grants |
| `/super-admin` | 4 | Platform Console (`ROLE-001`): orgs, plans, support grants, SLA tickets, Integrations Matrix, Apps Center (6 APKs) |
| `/erp` | 8 | Admin / Principal cockpit (SchoolOne layout, quick tiles, attendance preview, radar, audit feed) |
| `/setup` | 9 | AY, terms, holidays, buildings, rooms, grades, sections, houses, subjects, numbering rules |
| `/admissions` | 20 | Admissions CRM (`ROLE-002/004/005/008/009`): enquiries, follow-ups, applications, docs, assessments, waitlists, offers, sandbox deposits, convert |
| `/portal` | 12 | Family / Applicant Portal (multi-child, bus map SVG, receipts, DPDP consents, public application tracker) |
| `/site` | 3 | Public School Microsite & direct enquiry CRM capture |
| `/students` | 15 | Students 360, guardians, pickups, health (RBAC-gated), consents, discipline, gate passes, transfers, rollover, QR certs |
| `/attendance` | 12 | Timetable, substitutions, rapid roll-call, offline sync conflicts, corrections, student leaves |
| `/finance` | 12 | Fee heads/structures/invoices/concessions, paise collections, capped refunds, recon, vendors/expenses, Tally XML |
| `/exams` | 18 | Curriculum, lesson plans, homework, exams, question bank, CBT, moderation, admit/report cards, NEP HPC |
| `/lms` | 16 | Courses, units, resources, window-locked assignments & quizzes, live sessions, portfolios, discussions |
| `/hr` | 11 | Departments, staff, onboarding, staff attendance, leaves, salary structures, payroll, claims, CPD, exits |
| `/transport` | 10 | Fleet, routes, stops, assignments, live trips, GPS telemetry, boarding/drop, incidents, maintenance |
| `/operations` | 17 | Library, hostel, inventory/assets, front office/visitors, nurse clinic, canteen, facilities, alumni |
| `/communications` | 12 | Providers, templates, policies, wallet, campaigns, dispatch/retry, inbox, threads |
| `/analytics` | 9 | Saved reports, multi-campus BI, Safe AI semantic query/drafting, anomalies |
| `/integrations` | 9 | Credential refs, API clients, outbound webhooks, biometric devices, Tally bridge, regulatory exports |
| `/migration` | 11 | CSV/XLSX import studio, dry-run, row errors, duplicate merge, rollback, tenant export |
| `/compliance` | 7 | Audit log, retention policies, legal holds, erasure jobs, KMS rotations, backup/DR drills |
| `/billing` | 11 | Org SaaS subscription, GST profile, invoices, usage, custom domains, white-label branding, support tickets |
| `/status` | 2 | Public platform status & incidents |
| `/help` | 4 | Knowledge base (static `KB_ARTICLES`), Safe AI panel, SLA support tickets (`POST/GET /support/tickets`) |

### 4.2 Flutter Mobile Screens (`mobile/apps/*/lib`)

- `parent_app`: `main.dart` + `parent_models.dart`, `parent_screens.dart`, `parent_extra_screens.dart` (Home, Children, Messages, More + drawer: fees QR, bus map, attendance/leave, results/HPC, canteen, library, health, behaviour, gate pass, certs, surveys, DPDP consents, AI, KB, tickets)
- `student_app`: `main.dart` + `student_models.dart`, `student_screens.dart`, `student_extra_screens.dart` (Home, Calendar, Messages, More + drawer: timetable, window-locked assignments, CBT, LMS, live classes, syllabus, results/HPC, bus map, library, canteen, health, behaviour, AI, KB)
- `teacher_app`: `main.dart` + `teacher_models.dart`, `teacher_screens.dart`, `teacher_extra_screens.dart` (Today, Classes, Tasks, Messages, More + `<30s` 40-student offline roll-call + Diya Sharma conflict resolution, marks moderation, lessons, LMS, CBT, parent chat, leaves, AI, KB)
- `driver_app`: `main.dart` + `driver_models.dart`, `driver_screens.dart` (Trip, Route, Students, More + pre-trip safety lock, live route map, stop-grouped minimal-PII boarding/drop, SOS, delay incident, AI, KB)
- `admin_app` *(extra)*: `main.dart` + `admin_models.dart`, `admin_screens.dart`, `admin_module_screens.dart` (9-role switcher + 29 drawer entries)
- `company_app` *(extra)*: `main.dart` + `company_models.dart`, `company_screens.dart`, `company_module_screens.dart` (5-role SaaS switcher + 12 drawer entries)

> **Note:** On Web, `apps/web/src/app/help/page.tsx` ships static `KB_ARTICLES`; on Mobile, all 6 apps boot into local/demo preview data with optional `Sign in via API` (`baseUrl` via `campusos_core`), rather than requiring live auth first.

---

## 5. Existing APIs (`303` Routes, Auth Decorator Audit)

- **Global Prefix:** `/api/v1` (Swagger mounted at `/api/docs`)
- **Total Controllers:** `22`
- **Total Routes:** **`303`**
  - `@AllowPublic()`: **`23`** routes (health/ready/metrics, register-org/login/refresh, invitation accept, public status/plans, public microsite & enquiry, admissions portal catalog/apply/docs/track/offers/payment-intents/capture-sandbox, certificate/exam QR verify, DLR webhook, sandbox Razorpay webhook, edge-agent biometric punches)
  - `@RequirePermissions(...)`: **`179`** routes
  - `@RequireAnyPermissions(...)`: **`81`** routes
  - **No permission decorator (authenticated-only):** **`20`** routes — **see Security Finding `SEC-01` below**

### Unannotated Authenticated Routes (`20`)
- Self-service (acceptable if scoped to `actor.userId`/`actor.sessionId`): `POST /auth/mfa/setup`, `POST /auth/mfa/verify`, `POST /auth/switch-scope`, `GET /auth/sessions`, `DELETE /auth/sessions/:sessionId`, `POST /auth/logout`, `GET /auth/me`, `PATCH /lms/locale-preference`.
- **Missing explicit permission decorators (risky because `PermissionsGuard` fails open):**
  - `GET /support-access`
  - `GET /saas/subscription`, `GET /saas/invoices`, `GET /saas/usage`, `GET /saas/domains`, `GET /saas/branding`, `GET /saas/feature-flags`
  - `POST /support/tickets`, `GET /support/tickets`, `PATCH /support/tickets/:id`
  - `GET /setup/overview`
  - `GET /tenancy/hierarchy`

---

## 6. Existing Database Schema (Verified Against Disk & Live PostgreSQL 18.6)

- **Migrations:** `18` forward `.sql` + `18` `.down.sql` (`0001_phase0_foundation.sql` through `0018_phase18_hardening_dr.sql` — note **`0015` → `0016` skips Phase 15**, which was mobile-only).
- **Table Counts (exact):**
  - SQL `CREATE TABLE` count: **`193`** (confirms blueprint claim of 193 tables!)
  - Drizzle `pgTable()` count: **`193`** (100% parity with SQL files)
  - Live `campusos_dev` `public` tables: **`194`** (`193` domain tables + `schema_migrations_history`)
- **Row-Level Security (RLS) in live `campusos_dev`:**
  - `ENABLE ROW LEVEL SECURITY`: **`190` tables**
  - `FORCE ROW LEVEL SECURITY`: **`190` tables** (`tablesWithoutForceRls: []`)
  - Live `pg_policies` count: **`190` policies**
  - `4` tables without RLS (global/system tables): `incidents`, `plans`, `roles`, `schema_migrations_history`
  - *(Note: Static regex across SQL files sees `29` explicit `ENABLE/FORCE RLS` statements and `51` `CREATE POLICY` statements because migrations apply RLS in PL/pgSQL `DO` loops.)*
- **PostgreSQL Extensions:** `pgcrypto 1.4`, `plpgsql 1.0`. **PostGIS is NOT installed in local `campusos_dev`** (though `docker-compose.yml` & CI use `postgis/postgis:18-3.5`).
- **Drizzle Schema Domain Breakdown (`193` tables):**
  - `core.ts` (5): `organizations`, `schools`, `campuses`, `audit_events`, `outbox_events` *(no `school_groups` table)*
  - `identity.ts` (8): `users`, `identities`, `roles`, `memberships`, `devices`, `sessions`, `invitations`, `support_access_grants`
  - `saas.ts` (12): `plans`, `subscriptions`, `subscription_events`, `saas_invoices`, `saas_credit_notes`, `usage_ledger`, `tenant_domains`, `branding_configs`, `support_tickets`, `ticket_comments`, `feature_flags`, `incidents`
  - `school-setup.ts` (15): `school_profiles`, `buildings`, `rooms`, `academic_years`, `terms`, `holidays`, `grades`, `sections`, `houses`, `curriculum_frameworks`, `subjects`, `custom_forms`, `numbering_rules`, `role_delegations`, `campus_policies`
  - `admissions.ts` (15): `enquiry_sources`, `enquiries`, `enquiry_followups`, `guardians`, `students`, `applications`, `applicant_documents`, `admission_assessments`, `waitlists`, `offers`, `admission_payments`, `duplicate_candidates`, `student_guardians`, `enrolments`, `lifecycle_events`
  - `students.ts` (16): `student_identifiers`, `student_addresses`, `authorized_pickups`, `student_documents`, `health_records`, `privacy_notices`, `consent_records`, `data_subject_requests`, `discipline_records`, `student_interventions`, `gate_passes`, `student_transfers`, `promotion_batches`, `promotion_items`, `student_certificates`, `alumni_profiles`
  - `migration.ts` (4): `import_jobs`, `import_rows`, `student_merge_logs`, `tenant_export_jobs`
  - `academics.ts` (9): `subject_allocations`, `timetable_periods`, `timetable_entries`, `staff_substitutions`, `attendance_sessions`, `attendance_records`, `sync_conflicts`, `attendance_corrections`, `student_leaves`
  - `finance.ts` (17): `fee_heads`, `fee_structures`, `fee_installments`, `fee_invoices`, `fee_invoice_lines`, `fee_concessions`, `ledger_accounts`, `journal_entries`, `journal_lines`, `cash_sessions`, `payment_intents`, `payment_transactions`, `fee_refunds`, `payment_webhook_events`, `bank_statement_lines`, `vendors`, `expenses`
  - `exams.ts` (17): `curriculum_outcomes`, `lesson_plans`, `homework_assignments`, `homework_submissions`, `syllabus_progress`, `academic_interventions`, `exam_terms`, `exams`, `exam_schedules`, `question_banks`, `questions`, `cbt_attempts`, `exam_rubrics`, `marks_entries`, `admit_cards`, `report_cards`, `marks_reevaluation_requests`
  - `communication.ts` (12): `communication_providers`, `message_templates`, `communication_policies`, `notification_preferences`, `communication_wallets`, `communication_usage_ledger`, `communication_campaigns`, `messages`, `delivery_attempts`, `communication_threads`, `communication_thread_messages`, `push_registrations`
  - `hr.ts` (12): `hr_departments`, `employees`, `staff_onboarding_checklists`, `staff_attendance_logs`, `hr_leave_types`, `staff_leave_requests`, `salary_structures`, `payroll_runs`, `payslips`, `staff_expense_claims`, `staff_cpd_records`, `staff_exits`
  - `transport.ts` (9): `vehicles`, `transport_routes`, `route_stops`, `student_route_assignments`, `transport_trips`, `trip_gps_events`, `trip_boarding_events`, `transport_incidents`, `vehicle_maintenance_logs`
  - `operations.ts` (15): `library_books`, `library_copies`, `library_loans`, `hostel_rooms`, `hostel_allocations`, `inventory_items`, `stock_movements`, `fixed_assets`, `front_office_logs`, `visitor_passes`, `clinic_visits`, `canteen_items`, `canteen_orders`, `facility_bookings`, `alumni_events`
  - `lms.ts` (10): `lms_courses`, `lms_units`, `lms_resources`, `lms_assignments`, `lms_submissions`, `lms_live_sessions`, `lms_quizzes`, `lms_quiz_submissions`, `lms_portfolios`, `lms_discussions`
  - `integrations.ts` (8): `credential_refs`, `api_clients`, `webhook_endpoints`, `webhook_deliveries`, `biometric_devices`, `biometric_punches`, `external_id_mappings`, `integration_jobs`
  - `analytics.ts` (4): `saved_reports`, `ai_query_logs`, `ai_drafts`, `anomaly_alerts`
  - `compliance.ts` (5): `retention_policies`, `legal_holds`, `erasure_jobs`, `kms_key_rotations`, `backup_restore_drills`

- **Local `campusos_dev` seed state:** `17` organizations (`ROLE-002`: `17`, `ROLE-011`: `1`), **`0` `ROLE-001` Platform Admin users**.

---

## 7. Existing Roles and Permissions

Exactly **`20` system roles** (`ROLE-001`..`ROLE-020`) are seeded in PostgreSQL `roles` and mirrored in `packages/contracts/src/roles.ts`:

| ID | Role | Perms | Key Scope Notes |
| --- | --- | ---: | --- |
| `ROLE-001` | Platform Admin | 11 | SaaS/KMS/DR/erasure/export; **no** `admissions:manage` or `students:read` (tenant isolation) |
| `ROLE-002` | Organization Owner | 70 | Broadest org-level access incl. `schools:create`, `roles:delegate`, `privacy:dsr:approve` |
| `ROLE-003` | Group Admin | 10 | Multi-school oversight (`schools:manage`, `analytics:*`, `audit:read`, `students:read`, `finance:ledger:read`) |
| `ROLE-004` | School Admin | 63 | School operations, setup, finance, HR, academics, transport, integrations |
| `ROLE-005` | Campus Admin | 34 | Campus-scoped ops, setup, admissions, attendance, comms |
| `ROLE-006` | Principal | 46 | Academics, approvals, `exams:publish`, `finance:refund:approve`, `students:health:read`, safeguarding |
| `ROLE-007` | Academic Coordinator | 12 | Curriculum, timetable, exams, LMS, facilities, rollover |
| `ROLE-008` | Admissions Officer | 8 | Admissions pipeline, comms, migration |
| `ROLE-009` | Front Office | 4 | `admissions:manage`, `operations:manage`, `students:gatepass:manage`, `students:read` |
| `ROLE-010` | Accountant | 17 | Finance ledger/collection/structures, payroll run/read, Tally |
| `ROLE-011` | HR Manager | 8 | HR staff/attendance/leave/payroll/salary, integrations, users |
| `ROLE-012` | Teacher | 13 | Attendance mark, leave approve, lesson, LMS, marks entry, comms, AI draft |
| `ROLE-013` | Librarian | 2 | `operations:library:manage`, `students:read` |
| `ROLE-014` | Transport Manager | 2 | `transport:fleet:manage`, `transport:trips:monitor` |
| `ROLE-015` | Driver | 2 | `transport:trip:run`, `students:gatepass:manage` (minimal PII) |
| `ROLE-016` | Nurse | 4 | `operations:clinic:manage`, `students:health:read/write`, `students:read` |
| `ROLE-017` | Parent/Guardian | 10 | Family children/academics/fees/leave/transport, LMS learn, consent, gatepass, inbox/threads |
| `ROLE-018` | Student | 6 | Self read, academics read, homework submit, CBT attempt, inbox, LMS learn |
| `ROLE-019` | Auditor | 8 | Audit, finance ledger read, analytics/anomalies, export, legal hold, KMS rotate, DR *(note: surprisingly includes mutating `kms:keys:rotate`, `ops:dr:run`, `privacy:legal_hold:manage` — see `SEC-08`!)* |
| `ROLE-020` | Support Agent | 2 | `support:tickets:manage`, `platform:impersonation:request` |

**Missing vs Blueprint §4:**
- **No custom/extensible role creation CRUD API** (zero `insert(roles)` calls exist in API services; only fixed `ROLE-001`..`ROLE-020`).
- **Missing 14 configurable operational role profiles:** Warden, Canteen Operator, Lab Assistant, Classroom/Room Manager, School Accountant Assistant, Exam Controller, Attendance Clerk, Store Manager, Inventory Manager, Campus Security, Transport Attendant, Visitor Management Operator, Website/CMS Editor, Content Manager.

---

## 8. Existing Integrations (`docs/traceability/INTEGRATION_MATRIX.csv`)

**Production credentials verified: `0/10`.** No live third-party SDKs (`razorpay`, `cashfree`, `msg91`, `gupshup`, `firebase-admin`, `@aws-sdk/client-s3`, `nodemailer`, etc.) are wired in `apps/api/src`.

| ID | Category | Implemented Locally | Real External Status |
| --- | --- | --- | --- |
| `INT-001` | Payments | Sandbox Razorpay order/webhook HMAC route + Tally-ready double-entry ledger | **NOT CONFIGURED** (no adapter interface wired to Cashfree/PayU/PhonePe/BillDesk/live Razorpay; Route split settlement gated per ADR-007) |
| `INT-002` | SMS DLT | DB provider config, template/policy checks, quiet hours, failover logic | **NOT CONFIGURED** (no MSG91/Gupshup/Route Mobile/ValueFirst HTTP client) |
| `INT-003` | WhatsApp Business | Template/consent checks + campaign/message records | **NOT CONFIGURED** (no Meta Cloud API/BSP client) |
| `INT-004` | Email | DB/policy model only (Mailpit in `docker-compose.yml` unused by API) | **NOT CONFIGURED** (no SES/SendGrid/Postmark/SMTP client) |
| `INT-005` | Push (FCM/APNs) | `push_registrations` table + `/communication/push-devices` route | **NOT CONFIGURED** (no FCM/APNs SDK) |
| `INT-006` | Maps & GPS | `trip_gps_events` telemetry endpoint + vector SVG/Canvas bus maps | **NOT CONFIGURED** (no Google Maps/Mapbox/HERE/AIS-140 OEM feed) |
| `INT-007` | Biometrics | `/integrations/edge-agent/punches` HMAC endpoint + `apps/edge-agent/` 51-line stub | **NOT CONFIGURED / STUB** (no ZKTeco/eSSL connector, no Windows Service, uncompiled `.NET 10`) |
| `INT-008` | Accounting | TallyPrime XML export string builder + bridge sync job record | **ADAPTER READY (export only)** — no live Tally LAN connector |
| `INT-009` | Learning & Video | `lms_live_sessions` link storage | **NOT CONFIGURED** (no Google/Microsoft/Zoom OAuth) |
| `INT-010` | Gov / Boards | Regulatory CSV/export generator (`UDISE+`/CBSE drafts) | **GATED** (requires current official board/UDISE+ schema verification) |

*(Note: Blueprint §13.13 Cloud Storage / S3-MinIO and §14 Redis/Valkey queues are also **not connected** in `apps/api/src`.)*

---

## 9. Existing Tests

| Layer | Files | Latest Known Result (from repo/session) | Coverage Gaps |
| --- | --- | --- | --- |
| `@campusos/contracts` | `packages/contracts/test/contracts.test.ts` (1) | `3/3` passed | Unit tests for schemas/money only |
| `@campusos/api` | `apps/api/test/phase0.spec.ts` .. `phase18.spec.ts` (18; no `phase15`) | `18/18` files (`29/29` tests) passed on local PG `18.6` | No load/soak tests, no live provider contract tests, no tests catching unannotated routes failing open (`SEC-01`) or DLR spoofing (`SEC-03`) |
| `@campusos/web` E2E | `apps/web/e2e/phase0.spec.ts` .. `phase18.spec.ts` + `responsive.spec.ts` (19) | `43/43` passed (Playwright + axe-core WCAG 2.2 AA) | Does not test mobile browser touch gestures or authenticated session refresh expiry |
| Flutter workspace | `4` package tests + `6` app `widget_test.dart` (10) | `flutter analyze` 0 issues; `12/12` tests passed | Widget tests mostly exercise demo/local state; zero on-device Patrol/integration tests against live API; no iOS build/tests |
| `.NET` Edge Agent | **0 tests** | Not compiled locally (`.NET 10` SDK missing) | No unit/integration/offline queue tests |
| CI (`.github/workflows/ci.yml`) | `ts-checks` + `flutter-checks` | Defined for `main`/PR | Does **not** build Android APKs/AABs, iOS IPAs, or `apps/edge-agent`, and does **not** run security/SAST/dependency audit |

---

## 10. Missing Features (vs. Complete Master Product Blueprint)

| Blueprint Area | Missing / Incomplete Items |
| --- | --- |
| **Ecosystem & Platforms (§2, §14)** | iOS builds/runners (`ios=False` on all 6 Flutter apps); production `.NET` Windows Edge Agent (service host, SQLite queue, retry, ZKTeco/eSSL/Tally connectors, installer, diagnostics UI) |
| **Organization Hierarchy (§3)** | Explicit `school_groups` entity (currently only `organizations → schools → campuses`); multi-school parent switching backed by verified cross-tenant guardian identity |
| **Roles (§4)** | Custom extensible role creation/editing UI & API; 14 configurable operational profiles (Warden, Canteen Operator, Lab Assistant, Room Manager, Accountant Assistant, Exam Controller, Attendance Clerk, Store/Inventory Manager, Campus Security, Transport Attendant, Visitor Operator, Website/CMS Editor, Content Manager) |
| **Auth (§17)** | Phone OTP login/verification, self-service password reset, email verification, brute-force account lockout, rate limiting backed by Redis |
| **Admissions & PTM & Surveys (§5.3, §6, §7)** | Real WhatsApp/email outreach clients; live payment gateway checkout; backend-persisted **PTM appointment booking** & **Surveys/Feedback** modules (only UI/demo surfaces exist in Flutter apps, no dedicated schema tables found) |
| **Finance & Payments (§12)** | Real `PaymentGatewayAdapter` implementations for Razorpay, Cashfree, PayU, PhonePe PG, BillDesk; SaaS subscription live payment collection/retry/grace automation; separate SaaS revenue ledger verification |
| **HR & Recruitment (§5.9)** | Full recruitment pipeline (job postings, applicants, interviews, offer letters) — schema covers `employees` + onboarding onwards |
| **Hostel / Canteen / Inventory (§5.12, §5.13, §5.16)** | Hostel buildings/mess/outpass/warden incident sub-tables; canteen vendor/pre-order/wallet compliance review (Blueprint §12 cautions against unregulated stored-value wallets!); purchase requisitions/POs/GRN/depreciation |
| **Digital Learning & Comms (§5.17, §5.18)** | WebSocket/SSE real-time chat & live bus GPS; official Google Meet/Zoom/Teams OAuth; S3-compatible document/attachment upload with signed URLs |
| **Offline-First Mobile (§19)** | Encrypted local queue storage (`FileDurableQueueStore` currently writes plaintext JSON), cache expiry/TTL, logout/device-revocation wipe, offline learning resource downloads, background GPS updates on Driver app |
| **Role-Based Web Workspaces (§10)** | Dedicated focused navigation/home workspaces for Accountant, HR, Librarian, Transport Manager, Nurse, Warden, Canteen, Auditor, Support (currently shared `/erp` shell + module routes) |
| **Super Admin (§11)** | Live platform analytics charts (MRR, renewal, storage, API/integration errors), tenant onboarding wizard, feature-flag/subscription admin forms inside `/super-admin` UI (API endpoints exist; `/super-admin` UI is mostly read-only tables + static matrices), seeded dev/bootstrap CLI for `ROLE-001` |
| **Notifications & Background Jobs (§14, §16, §22)** | Real `outbox_events` worker/relay + Redis/Valkey/BullMQ job queues for SMS, WhatsApp, email, push, reports, reconciliation, scheduled reminders, and retries |
| **Localization (§20)** | Deep coverage audit of `apps/web/src/lib/i18n.ts` (`5.4 KB`) and `campusos_l10n.dart` (`7.7 KB`) — most deep ERP module screens & labels remain English-only |
| **Deliverables (§27)** | Some standalone docs (deployment guide, SaaS pricing/entitlement spec, updated screen inventories post-`b01e6dc`) are scattered or pre-SchoolOne |

---

## 11. Duplicate or Conflicting Implementations

1. **Extra Mobile App `mobile/apps/company_app` vs. Blueprint §2.F:** Blueprint explicitly states *"Do not create a separate Company mobile app by default."* `company_app` was added in `f158e43` (`SO-7`) duplicating `/super-admin` on Android.
2. **Extra Mobile App `mobile/apps/admin_app` vs. Blueprint §14:** Blueprint specifies 4 mobile targets (`parent_app`, `student_app`, `teacher_app`, `driver_app`). `admin_app` was added in `f158e43` (`SO-6`) as a 5th/6th APK duplicating much of the Web ERP on Android.
3. **Design Token Drift:**
   - `packages/contracts/src/design-tokens.ts` still holds the **old `#14213D` / `#1F6F5C` (`boardGreen`)** palette.
   - `packages/ui/src/styles/campusos-tokens.css` and `mobile/packages/campusos_design/lib/src/schoolone_palette.dart` hold the **current SchoolOne `#5B4BF5 → #4F46E5 → #3B6CF6` gradient / `#F2F6F3` canvas** palette.
   - Blueprint §20 describes *"Deep navy/indigo navigation"* — **resolved by your explicit instruction:** *"Use the same UI as we have now."*
4. **Canteen Wallet Naming Conflict:** Both Flutter apps and Web copy refer to *"Canteen Wallet"*, whereas Blueprint §12 explicitly warns: *"Do not implement a stored-value wallet without appropriate regulatory and legal review."*
5. **Stale Progress & Audit Docs:**
   - `docs/reports/PHASE_19_GA_READINESS_REPORT.md` still cites `27` routes, `40/40` Playwright checks, and `4` Flutter apps (HEAD `b01e6dc` has `26` `page.tsx` routes / `28` build outputs, `43/43` Playwright, `6` Flutter apps).
   - `IMPLEMENTATION_PROGRESS.md` marks `121` features `VERIFIED_IMPLEMENTED`, conflicting with Blueprint §24's stricter rule (live auth/refresh, real adapters, encrypted offline storage, mobile live API persistence are not all complete).
6. **Sandbox Payment Endpoints Coexisting in Two Modules:** Both `admissions.controller.ts` (`capture-sandbox`) and `finance.controller.ts` (`webhooks/sandbox-razorpay`) carry hardcoded sandbox payment semantics instead of one shared `PaymentGatewayAdapter` pipeline.
7. **Duplicate Generated Artifacts in Repo:** `output/` directory + `output.zip` + untracked `SchoolOne-All-Apps/` (external APKs) sit in workspace root.
8. **Duplicate `ROLE-001..020` Source of Truth:** Permissions live in both `packages/contracts/src/roles.ts` and SQL migration updates across `0002`, `0005`, `0007`, `0018`, with no runtime sync check verifying DB matches contracts.

---

## 12. Security Concerns (Ranked by Severity)

| ID | Severity | Finding & Exact Location | Impact |
| --- | --- | --- | --- |
| `SEC-01` | **CRITICAL** | **`PermissionsGuard` fails open** (`apps/api/src/security/permissions.guard.ts:64-70`) combined with **`12` non-self-service unannotated routes** (`GET /support-access`, `GET /saas/{subscription,invoices,usage,domains,branding,feature-flags}`, `POST/GET/PATCH /support/tickets`, `GET /setup/overview`, `GET /tenancy/hierarchy`). | Any authenticated user — including `ROLE-018` Student or `ROLE-015` Driver — can call `PATCH /support/tickets/:id` or inspect tenant SaaS invoices, usage, domains, and support-access grants. |
| `SEC-02` | **HIGH** | **Public unauthenticated DLR webhook** (`apps/api/src/modules/communication/communication.controller.ts:132-140`, `communication.service.ts:1035-1070`). | No HMAC/secret/provider signature check. Anyone knowing a `providerMessageId` can spoof delivery state or trigger SMS fallback (`communication_wallets` drain). |
| `SEC-03` | **HIGH** | **Public sandbox payment capture with no `NODE_ENV=production` kill-switch** (`admissions.controller.ts:340-358`, `admissions.service.ts:1681-1750`; also verify `finance.controller.ts:129` `webhooks/sandbox-razorpay`). | If deployed with `NODE_ENV=production`, applicants knowing `trackingCode` + `guardianPhone` could mark fees `sandbox_paid` without paying. |
| `SEC-04` | **HIGH** | **Plaintext offline queue file storage** (`mobile/packages/campusos_offline/lib/campusos_offline.dart:83-105`). | `FileDurableQueueStore` writes student attendance/tenant payloads as unencrypted JSON to disk (violates Blueprint §19 encrypted local storage; no TTL/logout wipe). |
| `SEC-05` | **HIGH** | **No access-token refresh or HttpOnly cookie security model on Web** (`apps/web/src/lib/api-client.ts`). | Stores access & refresh tokens in `sessionStorage` (accessible to any XSS script) with no refresh retry when the 15-min token expires. |
| `SEC-06` | **MEDIUM** | **In-memory unbounded rate limiter & unconditional `trustProxy: true`** (`apps/api/src/main.ts:20,44-66`). | `ipBuckets` `Map` never evicts expired entries (memory DoS), doesn't coordinate across API replicas via Redis, global limit is `2000 req/min/IP` (too high for `/auth/login` and `/admissions/portal/track`), and `trustProxy: true` allows spoofed `X-Forwarded-For` unless proxy IPs are pinned. |
| `SEC-07` | **MEDIUM** | **Swagger `/api/docs` exposed unconditionally** (`apps/api/src/main.ts:91-99`). | Exposes full API surface schema in production unless gated by `NODE_ENV !== 'production'` or auth. |
| `SEC-08` | **MEDIUM** | **`ROLE-019` Auditor holds mutating security/ops permissions** (live DB + `packages/contracts/src/roles.ts:472`). | Auditor is documented as *"Read-only access"* (Blueprint §4) yet holds `kms:keys:rotate`, `ops:dr:run`, and `privacy:legal_hold:manage`. |
| `SEC-09` | **MEDIUM** | **Hardcoded local fallback webhook secret** (`apps/api/src/modules/finance/finance.service.ts:87-94`). | Properly throws in `NODE_ENV === 'production'`, but silently returns `'sandbox_razorpay_webhook_secret_local_only'` in dev/test; should fail fast unless explicitly opted in. |
| `SEC-10` | **MEDIUM** | **Public applicant portal uses `trackingCode + guardianPhone` without OTP or strict per-route throttling** (`admissions.controller.ts:276-358`). | Enables brute-force enumeration of tracking codes if weak entropy is used; requires strict rate limiting + OTP verification for document/offer/payment actions. |
| `SEC-11` | **LOW** | **Mobile demo role pickers + `10.0.2.2` default API URL + no certificate pinning** (`mobile/apps/*/lib/main.dart`, `campusos_core.dart`). | Acceptable strictly in dev/preview builds, **must** be compile-time stripped (`kDebugMode` / flavor flag) from release builds. |

---

## 13. Architecture Inconsistencies

1. **Provisioned but Unused Infrastructure:** `infra/docker-compose.yml` and CI provision `valkey/valkey:8-alpine` (Redis), `minio` (S3), and `mailpit` (SMTP), and `apps/api/package.json` depends on `ioredis` — yet `apps/api/src` has **zero** imports/clients for Redis, BullMQ, S3/MinIO, or SMTP/Mailpit.
2. **Write-Only Outbox Table:** `audit.service.ts` inserts into `outbox_events`, but **no background relay/worker** exists to consume, retry, or dispatch those events to notifications/webhooks/integrations.
3. **Database Engine Mismatch (Local vs. Docker/CI):** Local `campusos_dev` runs vanilla PostgreSQL `18.6` (`pgcrypto`, `plpgsql`; **no PostGIS**), whereas Docker & CI run `postgis/postgis:18-3.5`.
4. **No Real-Time Transport:** Zero WebSocket/SSE gateways in `apps/api/src` for live bus GPS, parent-teacher chat, or instant dashboard alerts.
5. **Dual UI Token Definitions:** `packages/contracts/src/design-tokens.ts` disagrees with `packages/ui/src/styles/campusos-tokens.css` and `schoolone_palette.dart`.
6. **Flutter API Wiring vs. Offline Preview:** All 6 apps ship optional `apiClient` calls (`3`–`23` refs each) but default to offline/local demo state instead of live authenticated repository streams backed by encrypted SQLite/Drift caches.
7. **Super Admin / `ROLE-001` Bootstrap Gap:** `campusos_dev` has `17` organizations and `0` `ROLE-001` users; there is no safe CLI bootstrap script to provision the initial Platform Super Admin with forced MFA.
8. **Missing `.NET 10` Build & Hardware Abstraction:** `apps/edge-agent/` is uncompiled, has no persistent offline store or vendor connectors, and is omitted from CI.
9. **Node/Flutter Version Skew:** Local Node `v24.19.0` / Flutter `3.47.0` vs. CI `24.24.0` / `3.50.3`.

---

## 14. Recommended Implementation Sequence (Preserving Existing Repo & Current UI)

Keep the existing **Next.js + NestJS + Drizzle + PostgreSQL 18.6 + Flutter** stack and the **current SchoolOne-styled UI** — zero rewrites.

1. **Stage A — Critical Security Remediation (Immediate, Pre-Feature)**
   - Flip `PermissionsGuard` to **fail closed** (require `@AllowPublic()`, `@AuthenticatedSelf()`, `@RequirePermissions()`, or `@RequireAnyPermissions()` on every route); annotate the 12 unannotated routes.
   - Strip mutating permissions (`kms:keys:rotate`, `ops:dr:run`, `privacy:legal_hold:manage`) from `ROLE-019` Auditor (align DB migration + `contracts/src/roles.ts` + add parity test).
   - Add HMAC/signature verification to `POST /communication/webhooks/dlr`.
   - Gate `capture-sandbox` and `webhooks/sandbox-razorpay` strictly off when `NODE_ENV === 'production'`.
   - Replace in-memory `ipBuckets` with Redis-backed rate limiter (tight limits on `/auth/*` and `/admissions/portal/*`), tighten `trustProxy`, gate Swagger `/api/docs` outside production.
   - Add Web refresh-token flow / HttpOnly cookies (or documented XSS-safe token storage) in `apps/web/src/lib/api-client.ts`.
   - Encrypt `FileDurableQueueStore` in `campusos_offline` (AES-256-GCM key via `flutter_secure_storage`) + TTL + logout wipe.
   - Add safe CLI bootstrap script for initial `ROLE-001` Platform Admin (MFA required, explicit env vars).
   - Add automated negative API tests asserting `403` for Student/Driver on `/support/tickets`, `/support-access`, `/saas/*`, `/setup/overview`, `/tenancy/hierarchy`.

2. **Stage B — Core Infrastructure & Design-Token Single Source**
   - Reconcile `packages/contracts/src/design-tokens.ts` to match the **current SchoolOne UI** (`campusos-tokens.css` & `schoolone_palette.dart`).
   - Wire **Redis/Valkey** + **outbox relay worker** (`outbox_events` → notifications/webhooks/retries/DLQ).
   - Wire **S3/MinIO** storage adapter with signed URLs for student/staff/homework/certificate files.
   - Wire **Mailpit/SMTP** adapter for local dev emails + **Phone OTP** + password reset endpoints.
   - Add `school_groups` entity (optional additive migration) and custom role CRUD (`roles` extension without breaking `ROLE-001..020`).

3. **Stage C — Module Completeness & Backend-Driven Workspaces**
   - Replace static `/help` KB, add dedicated **PTM Appointments**, **Surveys/Feedback**, **HR Recruitment**, and **Purchase Order/GRN** APIs + DB tables (reusing existing domains, no duplicates).
   - Rename/review *"Canteen Wallet"* UX to compliant **Prepaid Meal Ledger / Order History** pending legal sign-off (Blueprint §12).
   - Complete `/super-admin` interactive write workflows (plan/subscription assignment, feature flags, incident management, onboarding progress, live analytics).
   - Add role-specific Web ERP workspace home/navigation views (§10).
   - Expand `en`/`te`/`hi` localization coverage across deep ERP screens.

4. **Stage D — External Provider Adapters (Credential-Gated)**
   - Implement clean adapter interfaces (`PaymentGatewayAdapter`, `SmsDltAdapter`, `WhatsAppAdapter`, `EmailAdapter`, `PushAdapter`, `GeoTrackingAdapter`, `LmsExternalAdapter`) with honest status badges — activate live providers only when credentials & legal approvals are provided.

5. **Stage E — Flutter Live Wiring, Release Safety & iOS**
   - Strip demo role pickers behind build flavor / `kDebugMode` for production builds.
   - Wire all 4 core mobile apps (`parent_app`, `student_app`, `teacher_app`, `driver_app`) to live API repositories with encrypted offline caching & conflict resolution.
   - Generate iOS runners (`ios/`) and verify macOS/Xcode CI builds (once macOS runner is available).
   - Expand CI to build Android APKs/AABs and run security/dependency scans.

6. **Stage F — Windows Edge Agent (`.NET 10`) & Pre-GA Hardening**
   - Flesh out `apps/edge-agent` into a real Windows Service (`BackgroundService`, local SQLite queue, retry, ZKTeco/eSSL connector interface, TallyPrime LAN bridge, diagnostics CLI) + `.NET 10` CI workflow.
   - Re-verify all `40` end-to-end workflows, update traceability CSVs strictly per Blueprint §24 definitions, run k6 load/soak tests, pentest, DPDP legal review, CA finance/payroll audit, and refresh stale `PHASE_19_GA_READINESS_REPORT.md` & `IMPLEMENTATION_PROGRESS.md`.

---

## Decisions Required Before Proceeding (STOPPED FOR APPROVAL)

Please confirm the following before any code edits start:

1. **Extra Mobile Apps (`company_app` & `admin_app`):**
   - Blueprint §2.F says *"Do not create a separate Company mobile app by default."* and §14 lists 4 apps (`parent_app`, `student_app`, `teacher_app`, `driver_app`).
   - Should we **keep** `admin_app` and `company_app`, **archive/remove** `company_app` (keeping Super Admin web-only), or **archive both** back to the 4-app target?
2. **UI Direction:** Confirmed keeping the **current SchoolOne-styled UI** (`#5B4BF5 → #4F46E5 → #3B6CF6` gradient hero + pastel tiles + `#F2F6F3` canvas). Should we sync `packages/contracts/src/design-tokens.ts` to match it?
3. **Security Stage A Priority:** Approve starting with **Stage A** (`SEC-01` through `SEC-11`, including fail-closed `PermissionsGuard`, `ROLE-019` fix, DLR HMAC, prod sandbox kill-switch, encrypted offline queue, and `ROLE-001` CLI bootstrap script)?
4. **Canteen Wallet Terminology:** Confirm renaming *"Canteen Wallet"* to *"Canteen Orders / Meal Ledger"* until legal/RBI review is complete.
5. **Untracked `SchoolOne-All-Apps/` & `output.zip`:** Confirm whether these stay untracked/ignored or should be moved outside git.
6. **External Provider Keys & Local `.NET 10` / macOS Targets:** Confirm which (if any) sandbox/live provider keys are ready (`Razorpay/Cashfree`, `MSG91`, `Meta WhatsApp`, `SES/SendGrid`, `FCM`, `Maps`) and whether `.NET 10` / iOS work should be queued for CI/external runners.

---

*Audit completed strictly read-only against `main` @ `b01e6dc`. Stopping here for review and approval before making any code changes.*
