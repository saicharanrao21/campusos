# CampusOS — Complete System Architecture

## 1. Platform Topology & Stack

- **Monorepo**: TypeScript workspaces (`packages/contracts`, `packages/ui`, `apps/api`, `apps/web`) + Melos Flutter monorepo (`mobile/packages/*`, `mobile/apps/*`) + `.NET 10` Windows Biometric Edge Agent (`apps/edge-agent`).
- **Backend (`apps/api`)**: NestJS 12 modular monolith running on Fastify 5 with **22 controllers**, **303 HTTP endpoints**, strict fail-closed `AuthSessionGuard` + `PermissionsGuard`, `2MB` body limit, `@fastify/helmet`, and sliding-window rate limiting.
- **Database**: PostgreSQL 18.6 (+ PostGIS support) via Drizzle ORM (`drizzle-orm@0.45.4`) with **193 tables** across **18 reversible migrations** (`0001`–`0018` forward + `.down.sql`), enforcing `ENABLE/FORCE ROW LEVEL SECURITY` and transaction-local tenant parameters (`set_config(..., true)`) under non-superuser `campusos_app` (`NOBYPASSRLS`).
- **Frontend Web (`apps/web`)**: Next.js 16 (App Router) serving **25 domain & portal routes** using shared WCAG 2.2 AA components from `@campusos/ui`, English/Telugu/Hindi localization, and Atkinson Hyperlegible + Noto Sans Indic typography.
- **Mobile Suite (`mobile/`)**: **4 standalone Flutter apps** (`parent_app`, `student_app`, `teacher_app`, `driver_app`) sharing **4 packages** (`campusos_core`, `campusos_design`, `campusos_l10n`, `campusos_offline`) with durable local queue sync and TalkBack/VoiceOver Semantics.

```mermaid
flowchart TD
  Web["Next.js 16 Web App (25 Routes, WCAG 2.2 AA)"] --> Api["NestJS 12 + Fastify 5 API (22 Controllers, 303 Endpoints)"]
  Mob["4 Flutter Mobile Apps (Parent / Student / Teacher / Driver)"] --> Api
  Edge[".NET 10 Biometric Edge Agent (HMAC + Clock-Drift Guard)"] --> Api
  Api --> Guard["AuthSessionGuard + PermissionsGuard (20 Roles, Fail-Closed)"]
  Guard --> Context["withTenantContext Transaction-Local RLS (is_local=true)"]
  Context --> Pg[("PostgreSQL 18.6 + PostGIS (193 Tables, FORCE RLS, Append-Only Ledger/Audit)")]
  Api --> KMS["Versioned AES-256-GCM Encryption + kms:// Credential Refs"]
  Api --> Outbox["Transactional outbox_events -> Webhooks DLQ / Messaging Adapters (INT-001..010)"]
```

## 2. Database Schema Across Bounded Contexts (193 Tables / 18 Migrations)

| Schema File | Table Count | Tables |
| --- | ---: | --- |
| `academics.ts` | 9 | `subject_allocations`, `timetable_periods`, `timetable_entries`, `staff_substitutions`, `attendance_sessions`, `attendance_records`, `sync_conflicts`, `attendance_corrections`, `student_leaves` |
| `admissions.ts` | 15 | `enquiry_sources`, `enquiries`, `enquiry_followups`, `guardians`, `students`, `applications`, `applicant_documents`, `admission_assessments`, `waitlists`, `offers`, `admission_payments`, `duplicate_candidates`, `student_guardians`, `enrolments`, `lifecycle_events` |
| `analytics.ts` | 4 | `saved_reports`, `ai_query_logs`, `ai_drafts`, `anomaly_alerts` |
| `communication.ts` | 12 | `communication_providers`, `message_templates`, `communication_policies`, `notification_preferences`, `communication_wallets`, `communication_usage_ledger`, `communication_campaigns`, `messages`, `delivery_attempts`, `communication_threads`, `communication_thread_messages`, `push_registrations` |
| `compliance.ts` | 5 | `retention_policies`, `legal_holds`, `erasure_jobs`, `kms_key_rotations`, `backup_restore_drills` |
| `core.ts` | 5 | `organizations`, `schools`, `campuses`, `audit_events`, `outbox_events` |
| `exams.ts` | 17 | `curriculum_outcomes`, `lesson_plans`, `homework_assignments`, `homework_submissions`, `syllabus_progress`, `academic_interventions`, `exam_terms`, `exams`, `exam_schedules`, `question_banks`, `questions`, `cbt_attempts`, `exam_rubrics`, `marks_entries`, `admit_cards`, `report_cards`, `marks_reevaluation_requests` |
| `finance.ts` | 17 | `fee_heads`, `fee_structures`, `fee_installments`, `fee_invoices`, `fee_invoice_lines`, `fee_concessions`, `ledger_accounts`, `journal_entries`, `journal_lines`, `cash_sessions`, `payment_intents`, `payment_transactions`, `fee_refunds`, `payment_webhook_events`, `bank_statement_lines`, `vendors`, `expenses` |
| `hr.ts` | 12 | `hr_departments`, `employees`, `staff_onboarding_checklists`, `staff_attendance_logs`, `hr_leave_types`, `staff_leave_requests`, `salary_structures`, `payroll_runs`, `payslips`, `staff_expense_claims`, `staff_cpd_records`, `staff_exits` |
| `identity.ts` | 8 | `users`, `identities`, `roles`, `memberships`, `devices`, `sessions`, `invitations`, `support_access_grants` |
| `integrations.ts` | 8 | `credential_refs`, `api_clients`, `webhook_endpoints`, `webhook_deliveries`, `biometric_devices`, `biometric_punches`, `external_id_mappings`, `integration_jobs` |
| `lms.ts` | 10 | `lms_courses`, `lms_units`, `lms_resources`, `lms_assignments`, `lms_submissions`, `lms_live_sessions`, `lms_quizzes`, `lms_quiz_submissions`, `lms_portfolios`, `lms_discussions` |
| `migration.ts` | 4 | `import_jobs`, `import_rows`, `student_merge_logs`, `tenant_export_jobs` |
| `operations.ts` | 15 | `library_books`, `library_copies`, `library_loans`, `hostel_rooms`, `hostel_allocations`, `inventory_items`, `stock_movements`, `fixed_assets`, `front_office_logs`, `visitor_passes`, `clinic_visits`, `canteen_items`, `canteen_orders`, `facility_bookings`, `alumni_events` |
| `saas.ts` | 12 | `plans`, `subscriptions`, `subscription_events`, `saas_invoices`, `saas_credit_notes`, `usage_ledger`, `tenant_domains`, `branding_configs`, `support_tickets`, `ticket_comments`, `feature_flags`, `incidents` |
| `school-setup.ts` | 15 | `school_profiles`, `buildings`, `rooms`, `academic_years`, `terms`, `holidays`, `grades`, `sections`, `houses`, `curriculum_frameworks`, `subjects`, `custom_forms`, `numbering_rules`, `role_delegations`, `campus_policies` |
| `students.ts` | 16 | `student_identifiers`, `student_addresses`, `authorized_pickups`, `student_documents`, `health_records`, `privacy_notices`, `consent_records`, `data_subject_requests`, `discipline_records`, `student_interventions`, `gate_passes`, `student_transfers`, `promotion_batches`, `promotion_items`, `student_certificates`, `alumni_profiles` |
| `transport.ts` | 9 | `vehicles`, `transport_routes`, `route_stops`, `student_route_assignments`, `transport_trips`, `trip_gps_events`, `trip_boarding_events`, `transport_incidents`, `vehicle_maintenance_logs` |

### Reversible Migration Sequence
1. `0001_phase0_foundation.sql` (paired with `0001_phase0_foundation.down.sql`)
2. `0002_phase1_identity_rbac_rls.sql` (paired with `0002_phase1_identity_rbac_rls.down.sql`)
3. `0003_phase2_saas_control_plane.sql` (paired with `0003_phase2_saas_control_plane.down.sql`)
4. `0004_phase3_school_setup.sql` (paired with `0004_phase3_school_setup.down.sql`)
5. `0005_phase4_admissions.sql` (paired with `0005_phase4_admissions.down.sql`)
6. `0006_phase5_students_lifecycle.sql` (paired with `0006_phase5_students_lifecycle.down.sql`)
7. `0007_phase6_migration_export.sql` (paired with `0007_phase6_migration_export.down.sql`)
8. `0008_phase7_academics_attendance.sql` (paired with `0008_phase7_academics_attendance.down.sql`)
9. `0009_phase8_finance_ledger.sql` (paired with `0009_phase8_finance_ledger.down.sql`)
10. `0010_phase9_exams_academics.sql` (paired with `0010_phase9_exams_academics.down.sql`)
11. `0011_phase10_communication_hub.sql` (paired with `0011_phase10_communication_hub.down.sql`)
12. `0012_phase11_hr_payroll.sql` (paired with `0012_phase11_hr_payroll.down.sql`)
13. `0013_phase12_transport.sql` (paired with `0013_phase12_transport.down.sql`)
14. `0014_phase13_operations.sql` (paired with `0014_phase13_operations.down.sql`)
15. `0015_phase14_lms_portals.sql` (paired with `0015_phase14_lms_portals.down.sql`)
16. `0016_phase16_integrations_edge.sql` (paired with `0016_phase16_integrations_edge.down.sql`)
17. `0017_phase17_analytics_ai.sql` (paired with `0017_phase17_analytics_ai.down.sql`)
18. `0018_phase18_hardening_dr.sql` (paired with `0018_phase18_hardening_dr.down.sql`)

## 3. Role-Based & Scope Access Control Matrix (20 Roles)

| Role ID | Role | Org Scope | School Scope | Campus Scope | Class Scope | Sensitive Permissions | Default Denied Domains |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ROLE-001` | Platform Admin | All tenants (metadata/control plane) | Metadata/entitlements only unless consented ticket | Metadata only | None | platform:tenants:manage;platform:plans:manage;platform:flags:manage;platform:incidents:manage;platform:audit:read | Tenant student PII/health/finance details without ticket-bound consent |
| `ROLE-002` | Organization Owner | Full assigned org | All schools in org | All campuses in org | Read aggregated | org:manage;schools:create;schools:manage;school:setup:manage;campus:setup:manage;users:manage;roles:assign;roles:delegate;audit:read;finance:ledger:read;privacy:dsr:approve;platform:impersonation:approve | Other organizations; platform billing config |
| `ROLE-003` | Group Admin | Assigned org (scoped) | Assigned schools | All campuses in assigned schools | Read aggregated | schools:manage;reports:multi_campus:read;admissions:overview:read | Platform admin; unauthorized orgs; raw health notes |
| `ROLE-004` | School Admin | Read own org | Full assigned school | All campuses in school | All classes in school | school:setup:manage;users:manage;roles:assign;admissions:manage;students:manage;migrations:execute;exports:audit | HR payroll details if restricted; other schools; platform admin |
| `ROLE-005` | Campus Admin | Read own org | Read assigned school | Full assigned campus | All classes in campus | campus:setup:manage;campus:admissions:manage;campus:students:manage;campus:attendance:approve;campus:operations:manage | Other campuses; org billing; platform admin |
| `ROLE-006` | Principal | Read own org | Assigned school | Assigned campus(es) | All classes in scope | academics:approve;attendance:correct_approve;exams:publish;students:safeguarding:read;students:health:emergency_read;finance:fee_lock_override_approve;certificates:approve | HR payroll mutation; cross-school writes; platform admin |
| `ROLE-007` | Academic Coordinator | None | Read assigned school | Assigned campus(es) | Assigned grades/classes | academics:curriculum:manage;academics:timetable:manage;academics:substitution:manage;exams:schedule;exams:moderate | Finance ledger; HR payroll; student health/safeguarding |
| `ROLE-008` | Admissions Officer | None | Read assigned school | Assigned campus(es) | Admissions pipeline only | admissions:enquiry:manage;admissions:application:review;admissions:offer:issue;admissions:convert_student | Enrolled student grades/health; HR; general finance ledger |
| `ROLE-009` | Front Office | None | None | Assigned campus | Read directory summary | operations:visitors:manage;operations:gate_pass:issue;admissions:enquiry:create;students:pickup_verify | Health/safeguarding notes; HR payroll; fee refunds; exam marks |
| `ROLE-010` | Accountant | None | Assigned school | Assigned campus(es) | Fee view only | finance:structures:manage;finance:demand:create;finance:collection:record;finance:refund:request;finance:reconcile:run;finance:expenses:manage;finance:tally:export | Health/safeguarding; exam marks; student academic editing |
| `ROLE-011` | HR Manager | None | Assigned school | Assigned campus(es) | None | hr:staff:manage;hr:attendance:manage;hr:leave:approve;hr:payroll:run;hr:claims:approve;hr:exit:process | Student academic/health; admissions; parent fee payment internals |
| `ROLE-012` | Teacher | None | None | Assigned campus | Assigned sections/subjects only | academics:attendance:mark;academics:homework:manage;academics:marks:enter;academics:lesson_plan:manage;communication:parent_assigned:send | Unassigned classes; students:health:read; finance ledger; HR payroll; admissions |
| `ROLE-013` | Librarian | None | None | Assigned campus | Read borrower card only | operations:library:catalogue;operations:library:issue_return;operations:library:fine_assess | Academic marks; health records; finance ledger; HR payroll |
| `ROLE-014` | Transport Manager | None | Assigned school | Assigned campus(es) | Route students only | transport:vehicles:manage;transport:routes:manage;transport:trips:monitor;transport:incidents:manage;transport:gps:read | Academic marks; finance ledger; HR payroll; student health notes |
| `ROLE-015` | Driver | None | None | Assigned campus | Assigned trip students (pickup/drop list only) | transport:trip:run;transport:boarding:mark;transport:sos:trigger;transport:pickup_verify | Student academic/finance/health details; unassigned routes |
| `ROLE-016` | Nurse | None | None | Assigned campus | Campus student emergency lookup | students:health:read;students:health:write;operations:clinic:visit_record;students:allergy:manage | Finance ledger; HR payroll; exam marks; admissions |
| `ROLE-017` | Parent/Guardian | None | None | None | None | family:children:read;family:attendance:read;family:fees:pay;family:receipts:read;family:leave:request;family:consent:manage;family:communication:read_ack | Other families/students; internal staff notes; school admin; safeguarding internal logs |
| `ROLE-018` | Student | None | None | None | Enrolled section only | student:timetable:read;student:assignments:submit;student:cbt:attempt;student:results:read;student:portfolio:manage | Parent financial payment mutations; other students; staff modules; restricted notes |
| `ROLE-019` | Auditor | Assigned org (read-only) | Assigned school(s) (read-only) | Assigned campus(es) (read-only) | None | audit:read;finance:ledger:read;compliance:exports:read;compliance:dsr:audit_read | All write/create/update/delete mutations; raw unmasked secrets |
| `ROLE-020` | Support Agent | None unless consented ticket | Ticket-bound read/debug only | Ticket-bound scope only | None | support:tickets:manage;platform:impersonation:request;support:diagnostics:read | Unapproved tenant access; finance mutations; direct DB erasure; unrestricted PII export |

---

# CampusOS Architecture Decision Records (ADRs)

## ADR-001: Modular Monolith First
- **Status**: Accepted (Phase 0)
- **Decision**: Build `apps/api` as a NestJS 12 (`@nestjs/platform-fastify`) modular monolith with strict bounded contexts (`identity`, `tenancy`, `saas`, `school_setup`, `admissions`, `students`, `academics`, `exams`, `finance`, `hr`, `transport`, `operations`, `communication`, `lms`, `analytics`, `compliance`, `integrations`), asynchronous background workers, and a PostgreSQL transactional outbox (`outbox_events`).
- **Rationale**: Prevents distributed-transaction and deployment overhead across 155 features while preserving clean module interfaces for future service extraction only when scale or security boundaries demand it.

## ADR-002: Next.js Web ERP vs Flutter Mobile
- **Status**: Accepted (Phase 0)
- **Decision**: Build School ERP, Super Admin, Applicant Portal, and Admin/Principal consoles in Next.js 16 (App Router + TypeScript + TanStack Query + React Hook Form + Zod). Build native mobile apps in Flutter. Do not use Flutter Web for table-heavy ERP workflows.

## ADR-003: Single Flutter Monorepo with Four App Targets
- **Status**: Accepted (Phase 0)
- **Decision**: Maintain one Melos-managed Flutter monorepo (`mobile/`) containing four independently buildable app targets (`parent_app`, `student_app`, `teacher_app`, `driver_app`) backed by shared packages (`campusos_design`, `campusos_core`, `campusos_offline`, `campusos_l10n`). Parent accounts link multiple children while Parent and Student remain separate role apps.

## ADR-004: Multi-Tenant Hierarchy & Scoped Isolation
- **Status**: Accepted (Phase 0)
- **Decision**: Model `Organization -> School -> Campus -> Academic Year -> Grade/Class -> Section`. Tenant context is derived exclusively from authenticated user memberships and server-side scope checks—never from unverified client headers. School and campus finance ledgers remain logically isolated; group/trust reporting uses controlled read projections.

## ADR-005: PostgreSQL, PostGIS, Drizzle ORM & Append-Only Finance Ledger
- **Status**: Accepted (Phase 0)
- **Decision**: Use PostgreSQL 18 + PostGIS as system of record with Drizzle ORM (`drizzle-orm@0.45.4` + `postgres` driver) for SQL-first transaction control. Finance journals are strictly append-only (corrections use reversal entries; monetary amounts use integer minor units/paise + explicit currency code). Object storage is private by default with signed URLs.

## ADR-006: Selective Offline-First Sync Engine
- **Status**: Accepted (Phase 0)
- **Decision**: Apply offline-first durability only to explicit field workflows (teacher attendance, offline marks draft, driver boarding/trip events) using client-generated UUID idempotency keys, encrypted local SQLite/Drift queues, exponential retry/backoff, and deterministic server conflict resolution that never silently overwrites prior corrections.

## ADR-007: Payment Gateway Adapter & Split-Settlement Guardrail
- **Status**: Accepted (Phase 0)
- **Decision**: Abstract payments behind `PaymentGatewayAdapter` (candidate providers: Razorpay, Cashfree, PayU, PhonePe PG, BillDesk). Every callback requires cryptographic signature verification, timestamp tolerance, replay protection (`webhook_events`), and ledger idempotency. Frontend redirects are never proof of payment. Razorpay Route / marketplace split settlement remains gated behind merchant KYC, legal/tax review, and contract approval.

## ADR-008: Wallet & Stored Value Restriction
- **Status**: Accepted (Phase 0)
- **Decision**: Any wallet view in CampusOS represents a read/display ledger of credits, dues, payments, and refunds only. Holding stored customer value or issuing a prepaid instrument is prohibited unless specialist RBI/payment legal review and licensed provider approval are documented.

## ADR-009: Exclusion of Face Recognition in Default MVP
- **Status**: Accepted (Phase 0)
- **Decision**: Face recognition attendance is excluded from the default MVP. Attendance defaults to fast manual marking, QR/RFID, or protocol-validated external terminal events only after necessity, DPIA, consent/notice, and retention controls.

## ADR-010: Permission-Filtered AI Semantic Layer
- **Status**: Accepted (Phase 0)
- **Decision**: Any AI analytics or drafting assistant operates strictly through a permission-filtered semantic query layer with zero arbitrary SQL generation, zero secret access, and mandatory human approval before any action affecting students, money, discipline, or access.

## ADR-011: Typography, Font Licensing & Indic Script Coverage
- **Status**: Accepted (Phase 0 — Validated 17 Dec 2026)
- **Context**: Blueprint requires evaluating `Atkinson Hyperlegible` for licensing and English/Telugu/Hindi script coverage.
- **Findings**: `Atkinson Hyperlegible` and `Atkinson Hyperlegible Next` (Braille Institute) are licensed under SIL Open Font License v1.1 (OFL-1.1), allowing free commercial and mobile/web redistribution. However, neither includes glyphs or OpenType shaping for Telugu or Devanagari (Hindi).
- **Decision**: Use `Atkinson Hyperlegible` / `Atkinson Hyperlegible Next` for Latin text and tabular numerals, paired with **Noto Sans Devanagari** (OFL-1.1) for Hindi and **Noto Sans Telugu** (OFL-1.1) for Telugu, with `system-ui, sans-serif` fallback. All UI strings are externalized in localization bundles (`en`, `te`, `hi`) with zero text baked into images.

## ADR-012: Transaction-Scoped PostgreSQL Row-Level Security (RLS)
- **Status**: Accepted (Phase 0)
- **Decision**: Enforce PostgreSQL `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` on all tenant-scoped tables. Application runtime connects strictly as non-superuser `campusos_app` (`NOBYPASSRLS`). Every database request executes inside `withTenantContext(...)` which sets transaction-local settings via `set_config('app.org_id', ..., true)`, `set_config('app.school_id', ..., true)`, `set_config('app.campus_id', ..., true)`, `set_config('app.user_id', ..., true)`, and `set_config('app.is_platform_admin', ..., true)`. Setting parameters with `is_local = true` prevents connection-pool leakage across requests.

## ADR-013: Toolchain & Flutter SDK Compatibility Strategy
- **Status**: Accepted (Phase 0)
- **Decision**: Pin CI baselines to Flutter `3.50.3` / Dart `3.14.3`, Node.js `24.24.0` LTS, TypeScript `5.9.3`, and .NET `10` LTS (`10.0.16` for Phase 16). Because Flutter 3.50 deprecates built-in Material/Cupertino libraries in favor of future standalone `material_ui`/`cupertino_ui` packages while `package:flutter/material.dart` remains functional across both local `3.47.0` and CI `3.50.3`, mobile packages use `sdk: '>=3.13.0 <4.0.0'` and clean Material 3 abstractions inside `campusos_design` so an eventual migration to `material_ui` is isolated to one package.

