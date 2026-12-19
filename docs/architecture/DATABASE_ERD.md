# CampusOS — Database Entity-Relationship Diagram

Derived from live PostgreSQL `18.6` (`campusos_dev`: `207` base tables, `388` foreign keys). Because rendering all 207 tables in one canvas is unreadable, the diagram is organized into cohesive domain ERDs matching the authoritative schema hierarchy.

## 1. Organization Hierarchy, Identity & SaaS

```mermaid
erDiagram
  organizations ||--o{ school_groups : "groups"
  organizations ||--o{ schools : "owns"
  school_groups ||--o{ schools : "contains"
  schools ||--o{ campuses : "has"
  schools ||--o{ academic_years : "runs"
  academic_years ||--o{ grades : "defines"
  grades ||--o{ sections : "splits into"
  organizations ||--o{ subscriptions : "subscribes"
  plans ||--o{ subscriptions : "governs"
  organizations ||--o{ saas_invoices : "billed"
  organizations ||--o{ feature_flags : "configures"

  users ||--o{ identities : "authenticates via"
  users ||--o{ memberships : "holds"
  organizations ||--o{ memberships : "scopes"
  roles ||--o{ memberships : "grants"
  roles ||--o| role_profiles : "describes"
  users ||--o{ sessions : "opens"
  devices ||--o{ sessions : "binds"
```

## 2. Admissions, Students & Lifecycle

```mermaid
erDiagram
  enquiry_sources ||--o{ enquiries : "captures"
  enquiries ||--o{ enquiry_followups : "tracks"
  enquiries ||--o| applications : "converts to"
  applications ||--o{ applicant_documents : "uploads"
  applications ||--o{ admission_assessments : "evaluates"
  applications ||--o{ admission_payments : "pays"
  applications ||--o| students : "enrolls as"

  students ||--o{ enrolments : "enrolled in"
  sections ||--o{ enrolments : "rosters"
  students ||--o{ student_guardians : "linked via"
  guardians ||--o{ student_guardians : "guards"
  students ||--o{ consent_records : "governs"
  students ||--o{ authorized_pickups : "permits"
  students ||--o{ gate_passes : "exits via"
  students ||--o{ health_records : "tracks"
  students ||--o{ discipline_records : "records"
  students ||--o{ lifecycle_events : "audits"
```

## 3. Academics, Attendance, Exams & LMS

```mermaid
erDiagram
  sections ||--o{ attendance_sessions : "records"
  attendance_sessions ||--o{ attendance_records : "contains"
  students ||--o{ attendance_records : "marked"
  attendance_records ||--o{ attendance_corrections : "adjusted by"
  curriculum_frameworks ||--o{ curriculum_outcomes : "specifies"
  curriculum_outcomes ||--o{ academic_interventions : "triggers"

  exam_terms ||--o{ exams : "groups"
  exams ||--o{ exam_schedules : "schedules"
  exams ||--o{ admit_cards : "issues"
  exams ||--o{ exam_rubrics : "evaluates"
  exams ||--o{ cbt_attempts : "tests"

  homework_assignments ||--o{ homework_submissions : "collects"
  students ||--o{ homework_submissions : "submits"
```

## 4. Finance & Double-Entry Ledger (Immutable)

```mermaid
erDiagram
  fee_heads ||--o{ fee_structures : "structures"
  fee_structures ||--o{ fee_installments : "splits"
  students ||--o{ fee_invoices : "billed"
  fee_invoices ||--o{ fee_invoice_lines : "itemizes"
  fee_invoices ||--o{ fee_concessions : "discounts"
  fee_invoices ||--o{ fee_refunds : "refunds"
  cash_sessions ||--o{ fee_invoices : "collects"

  ledger_accounts ||--o{ journal_lines : "posts to"
  journal_entries ||--o{ journal_lines : "contains"
  ledger_accounts ||--o{ expenses : "categorizes"
  bank_statement_lines ||--o{ journal_entries : "reconciles"
```

## 5. HR, Transport, Operations, Procurement & Extensions

```mermaid
erDiagram
  hr_departments ||--o{ employees : "employs"
  hr_leave_types ||--o{ hr_leave_requests : "types"
  employees ||--o{ hr_leave_requests : "requests"
  job_postings ||--o{ job_applicants : "receives"

  routes ||--o{ route_stops : "sequences"
  vehicles ||--o{ trips : "executes"
  routes ||--o{ trips : "follows"
  trips ||--o{ trip_boarding_events : "logs"
  trips ||--o{ gps_pings : "emits"

  hostel_rooms ||--o{ hostel_allocations : "houses"
  canteen_items ||--o{ canteen_orders : "orders"
  inventory_items ||--o{ inventory_movements : "moves"
  purchase_requisitions ||--o{ purchase_orders : "approves"
  purchase_orders ||--o{ goods_received_notes : "receives"
  surveys ||--o{ survey_responses : "collects"
  alumni_profiles ||--o{ alumni_events : "attends"
```

## 6. Communication, Compliance & Audit (FK-Orphan Callout)

```mermaid
erDiagram
  communication_providers ||--o{ delivery_attempts : "routes"
  communication_threads ||--o{ communication_thread_messages : "contains"
  communication_wallets ||--o{ communication_usage_ledger : "meters"
  data_subject_requests ||--o{ erasure_jobs : "triggers"
  legal_holds ||--o{ erasure_jobs : "blocks"
  biometric_devices ||--o{ biometric_punches : "ingests"
  import_jobs ||--o{ import_rows : "parses"
```

*FK-orphan tables intentionally omitted from relationships above (no DB FK in `campusos_dev`): `auth_otp_challenges`, `backup_restore_drills`, `external_id_mappings`, `facility_bookings`, `fixed_assets`, `front_office_logs`, `incidents`, `integration_jobs`, `schema_migrations_history`, `visitor_passes`.*
