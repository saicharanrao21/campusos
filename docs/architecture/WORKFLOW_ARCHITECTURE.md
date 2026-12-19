# CampusOS — Cross-Application Workflow Architecture

Every core business lifecycle traced strictly through actual NestJS services, PostgreSQL tables, outbox events, and consuming apps.

## 1. Student Onboarding (Enquiry -> Enrollment -> Apps)

```mermaid
sequenceDiagram
  participant AO as Admissions Officer (Web /admissions)
  participant Pub as Applicant (/portal or /site)
  participant Adm as admissions.service.ts
  participant DB as PostgreSQL (RLS)
  participant Out as outbox_events
  participant Stu as students.service.ts
  participant Par as Parent App (ROLE-017)

  Pub->>Adm: POST /admissions/portal/apply (or /lms/public-site/enquiry)
  Adm->>DB: Insert enquiries / applications
  Adm->>Out: admissions.enquiry.created.v1 / application.submitted.v1
  AO->>Adm: Assessment -> Offer -> Sandbox Payment
  Adm->>Out: admissions.offer.issued.v1 / payment.captured.v1
  AO->>Adm: Convert to Student
  Adm->>DB: Insert students, guardians, enrolments, lifecycle_events(admitted)
  Adm->>Out: admissions.student.converted.v1
  Par->>Stu: GET /students/family/children
  Stu-->>Par: Verified child summary
```

**Gap:** Converting a student does **not** automatically trigger an invitation email/WhatsApp/OTP provisioning event consumed by `identity`/`communication` (no outbox domain subscriber yet).

## 2. Attendance (Teacher App -> Web -> Parent/Student)

1. Teacher marks attendance inside `teacher_app` (`teacher_screens.dart`) -> queued in encrypted `campusos_offline` storage when offline.
2. App calls `POST /api/v1/academics/attendance/sync` -> `academics.service.ts` persists `attendance_sessions` + `attendance_records` (preserving source provenance).
3. For absences, `academics.service.ts` directly enqueues `communication.absent_alert.requested.v1` into `outbox_events`.
4. **Gap:** No `communication` background consumer subscribes to `communication.absent_alert.requested.v1` to automatically dispatch SMS/WhatsApp/Push; `OutboxRelayService` only pings SSE listeners. Corrections/approvals run via Web `/academics`.

## 3. Fees & Payment Reconciliation

1. Accountant configures `fee_heads`, `fee_structures`, `fee_installments`, and generates `fee_invoices` via Web `/finance`.
2. Payment initiation runs through `PaymentGatewayRegistry` (`razorpay` / `cashfree` live HTTP code paths; `payu` / `phonepe` / `billdesk` sandbox-only until vendor keys exist).
3. Webhook or sandbox capture verifies HMAC (or sandbox kill-switch), updates payment ledger idempotently, posts immutable double-entry `journal_entries` + `journal_lines`, and emits `finance.payment.captured.v1`.
4. Refunds execute via `finance.service.ts`, emitting `finance.refund.executed.v1`.
5. **Gap:** Live PG credentials absent locally (`config_required`). `parent_app` fee payment button is not yet wired to a live PG checkout SDK.

## 4. Examinations & Results Publication

1. Exam Controller creates `exam_terms`, `exams`, `exam_schedules`, `admit_cards`, and `exam_rubrics` via Web `/exams`.
2. Marks entry, moderation, and publication run in `exams.service.ts`.
3. On publish, `exams.service.ts` enqueues `exams.results.published.v1`.
4. `student_app` calls `GET /exams/overview` to display datesheet/results.
5. **Gap:** `teacher_app` marks entry sub-screen and `student_app` CBT runner are not yet wired to live API mutations. No push/SMS consumer listens to `exams.results.published.v1`.

## 5. Transport, Boarding & Emergency SOS

1. Transport Manager configures `vehicles`, `routes`, `route_stops`, and `student_transport_assignments` via Web `/transport`.
2. Driver (`driver_app`) calls `POST /transport/trips/start` (`transport.trip.started.v1`).
3. Boarding/drop confirmation calls `POST /transport/trips/:id/boarding` (`transport.student.${input.eventType}.v1`).
4. SOS button calls `POST /transport/incidents` (`transport.sos_alert.triggered.v1`).
5. **Gap:** Background GPS upload timer calling `POST /transport/trips/:id/gps` is not wired in `driver_app`, `fetchParentTransport` wrapper exists in `campusos_core.dart` without an active screen call in `parent_app`, and PostGIS/Google Maps live tiles are gated.

## 6. HR, Leave & Payroll

1. HR Manager manages `hr_departments`, `employees`, `hr_leave_types`, `hr_leave_requests`, recruitment (`job_postings`, `job_applicants` in `/extensions`), and payroll runs in Web `/hr`.
2. **Gap:** Academic student leave (`academics.leave.${input.decision}.v1`) and HR staff leave live in separate modules; teacher/parent mobile leave forms are not yet wired to live APIs.

## 7. Procurement & Operations

- Procurement flow in `extensions.service.ts`: `purchase_requisitions` -> `purchase_orders` -> `goods_received_notes` (Web `/extensions`).
- Operations flow in `operations.service.ts`: library loans/returns, hostel rooms/allocations, canteen Meal Ledger orders, clinic visits, visitor check-in/out, inventory movements, alumni events (Web `/operations`).

## 8. Support Impersonation & Super Admin Governance

1. Support Agent (`ROLE-020`) creates a support access grant request (`POST /support-access`) — **cannot self-approve**.
2. Platform Admin (`ROLE-001`) or Org Owner (`ROLE-002`) approves (`POST /support-access/:id/approve`) or revokes (`POST /support-access/:id/revoke`).
3. Super Admin manages SaaS plans, subscriptions, transitions, invoices, flags, incidents, tickets, and adapter health checks in Web `/super-admin`, receiving live org-scoped SSE pings from `/extensions/events/stream`.
