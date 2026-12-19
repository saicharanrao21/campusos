# CampusOS — Database Architecture

**Engine:** PostgreSQL `18.6` (`campusos_dev` on `127.0.0.1:5433`)  
**ORM & Migrations:** Drizzle ORM (`20` schema files under `apps/api/src/database/schema/`) + `20` paired `.sql`/`.down.sql` migrations (`0001`–`0020`).  
**Extensions Installed Locally:** `pgcrypto`, `plpgsql` (**PostGIS is NOT installed locally**).

## 1. Verified Schema Inventory

| Metric | Verified Value |
|---|---|
| Public base tables | **`207`** (`206` domain tables + `schema_migrations_history`) |
| Tables with `ENABLE` + `FORCE ROW LEVEL SECURITY` | **`201`** (`97.1%`) |
| Tables with RLS **disabled** | **`6`** (`auth_otp_challenges`, `incidents`, `password_reset_tokens`, `plans`, `roles`, `schema_migrations_history`) |
| Tables with `ENABLE` RLS but missing `FORCE` | **`0`** |
| Tables without `organization_id` | **`10`** (`auth_otp_challenges`, `devices`, `identities`, `incidents`, `organizations`, `password_reset_tokens`, `plans`, `roles`, `schema_migrations_history`, `users`) |
| Foreign key constraints | **`388`** |
| Database triggers | **`9`** |
| Custom CampusOS SQL functions | **`11`** (`+1` pgcrypto `fips_mode`) |
| FK-orphan tables (0 incoming & 0 outgoing FKs) | **`10`** |

## 2. Schema Files (`20` Modules)

`core.ts`, `identity.ts`, `saas.ts`, `school-setup.ts`, `admissions.ts`, `students.ts`, `migration.ts`, `academics.ts`, `finance.ts`, `exams.ts`, `communication.ts`, `hr.ts`, `transport.ts`, `operations.ts`, `lms.ts`, `integrations.ts`, `analytics.ts`, `compliance.ts`, `extensions.ts`, `index.ts`.

## 3. Migration Timeline (`0001`–`0020`)

| Migration | Purpose |
|---|---|
| `0001_phase0_foundation.sql` | Core tenancy, `organizations`, `schools`, `campuses`, `audit_events`, `outbox_events` |
| `0002_phase1_identity_rbac_rls.sql` | Users, identities, devices, sessions, `roles`, `memberships`, MFA, support access, RLS helpers |
| `0003_phase2_saas_control_plane.sql` | `plans`, `subscriptions`, SaaS invoices, `feature_flags`, `incidents`, `support_tickets` |
| `0004_phase3_school_setup.sql` | `academic_years`, `buildings`, `houses`, `grades`, `sections`, `subjects`, `numbering_rules` |
| `0005_phase4_admissions.sql` | Enquiries, sources, follow-ups, applications, documents, assessments, offers, payments |
| `0006_phase5_students_lifecycle.sql` | Students, guardians, enrolments, consents, pickups, gate passes, certificates, health, discipline |
| `0007_phase6_migration_export.sql` | Import jobs/rows, duplicate candidates, merges, export jobs |
| `0008_phase7_academics_attendance.sql` | Curriculum, outcomes, timetable, attendance sessions/records/corrections, leave, substitutions |
| `0009_phase8_finance_ledger.sql` | Fee heads/structures/installments/concessions/invoices/lines/refunds, ledger accounts, immutable journals |
| `0010_phase9_exams_academics.sql` | Terms, exams, schedules, admit cards, rubrics, CBT, marks, report cards |
| `0011_phase10_communication_hub.sql` | Providers, templates, campaigns, messages, delivery attempts, threads, wallets/usage ledger |
| `0012_phase11_hr_payroll.sql` | Departments, employees, leave types/requests, salary structures, payroll runs |
| `0013_phase12_transport.sql` | Vehicles, routes, stops, assignments, trips, boarding, GPS pings, incidents |
| `0014_phase13_operations.sql` | Library, hostel, canteen, clinic, visitors, front office, facilities, inventory, assets, alumni |
| `0015_phase14_lms_portals.sql` | Courses, units, resources, homework, quizzes, live sessions, discussions, portfolios |
| `0016_phase16_integrations_edge.sql` | Biometric devices/punches, external ID mappings, integration jobs |
| `0017_phase17_analytics_ai.sql` | Saved reports, anomaly alerts, AI queries/drafts |
| `0018_phase18_hardening_dr.sql` | KMS key rotations, backup/restore drills |
| `0019_phase19_security_hardening.sql` | `ROLE-019` Auditor read-only correction + security hardening |
| `0020_phase20_groups_roles_erp_extensions.sql` | `school_groups` (+ `schools.school_group_id`), `role_profiles`, `ROLE-021..034`, `protect_system_roles` trigger, PTM, surveys, recruitment, PR/PO/GRN, KB, OTP/password reset (`13` additive tables) |

*Note: Migration `0001`–`0020` verified reversible via `up -> down -> down -> up` in disposable database during Stage 1–4 verification.*

## 4. Database Triggers (`9`) & Custom Functions (`11`)

### Triggers (Immutability & Integrity)
- `trg_audit_events_immutable` (`BEFORE UPDATE` & `BEFORE DELETE` on `audit_events`) -> `prevent_audit_events_mutation()`
- `trg_journal_entries_immutable` (`BEFORE UPDATE` & `BEFORE DELETE` on `journal_entries`) -> `prevent_posted_journal_mutation()`
- `trg_journal_lines_immutable` (`BEFORE UPDATE` & `BEFORE DELETE` on `journal_lines`) -> `prevent_posted_journal_mutation()`
- `trg_protect_system_roles` (`BEFORE INSERT`, `UPDATE`, `DELETE` on `roles`) -> `protect_system_roles()`

### Custom SQL Functions (`SECURITY DEFINER` Lookups & Guards)
1. `prevent_audit_events_mutation()`
2. `prevent_posted_journal_mutation()`
3. `protect_system_roles()`
4. `resolve_biometric_device_scope(p_device_code text)`
5. `resolve_dlr_message_scope(p_provider_msg_id text)`
6. `resolve_payment_intent_scope(p_provider_order_id text)`
7. `resolve_public_application_scope(p_tracking_code text, p_guardian_phone text)`
8. `resolve_public_school_for_admissions(p_org_slug text, p_school_code text)`
9. `revoke_employee_sessions(p_org_id uuid, p_user_id uuid)`
10. `verify_exam_credential(p_token text)`
11. `verify_public_certificate(p_certificate_number text, p_qr_token text)`

## 5. Data Hygiene & Relationship Findings

1. **`10` FK-orphan tables** (no incoming or outgoing foreign keys — rely solely on UUID columns/app logic):
   - Expected global/ops: `schema_migrations_history`, `auth_otp_challenges`, `incidents`, `backup_restore_drills`, `external_id_mappings`, `integration_jobs`.
   - Domain tables missing FK links to `schools`/`campuses`/`students`/`employees`: `facility_bookings`, `fixed_assets`, `front_office_logs`, `visitor_passes`. Consider additive `NOT VALID` -> `VALIDATE` FKs in Phase 13.
2. **Tables without RLS (`6`)**: Intentional for global catalog/auth lookup (`plans`, `roles`, `incidents`, `schema_migrations_history`, `auth_otp_challenges`, `password_reset_tokens`), **but** `auth_otp_challenges` and `password_reset_tokens` contain sensitive token hashes and must remain accessible only via `identity`/`extensions` services — never exposed through generic query endpoints.
3. **No PostGIS locally**: `gps_pings` stores lat/lng numerically without spatial indexes; production geofencing/ETA requires PostGIS or external Maps routing API.
4. **Live dev DB remnants**: `4` `CUST-*` test roles (`2` assigned) and `1` synthetic `ROLE-001` test user (`super-c102fa3c@campusos.test`) exist from automated API tests.
