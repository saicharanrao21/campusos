# CampusOS — Module Architecture & Ownership

**Backend Root:** `apps/api/src/modules/` (`21` module folders, `23` controllers, `338` REST routes)  
**Module Import Topology:** Zero circular dependencies detected. Cross-module imports target only `saas` and `identity`.

## 1. Backend Module Registry

| Module Folder | Ctrl / Svc | Routes | Service LOC | Direct Module Deps | Primary Business Ownership |
|---|---|---|---|---|---|
| `academics` | 1 / 1 | 13 | 1,263 | none | Classes/sections timetable, substitutions, daily/period attendance, corrections, leave approvals, curriculum, lesson plans |
| `admissions` | 1 / 1 | 27 | 2,464 | `saas` | Enquiries, follow-ups, campaigns, applications, documents, assessments, waitlist, offers, sandbox fee intent, enrollment conversion |
| `analytics` | 1 / 1 | 8 | 863 | none | Executive KPIs, saved reports, anomalies, AI query/draft approvals (also feeds `/workspaces`) |
| `communication` | 1 / 1 | 16 | 1,354 | none | Broadcast campaigns, templates, policies/quiet hours, inbox ack, threads, push devices, DLR webhook HMAC |
| `compliance` | 2 / 1 | 8 | 762 | none | Audit events query, DSR requests, legal holds, erasure execution, KMS rotation records, DR drills |
| `exams` | 1 / 1 | 30 | 1,706 | none | Terms, exams, schedules, admit cards, question banks, rubrics, CBT attempts, marks entry, moderation, publish, report cards |
| `extensions` | 1 / 1 | 35 | 942 | `identity` | School groups, custom roles CRUD, membership role reassignment, PTM, surveys, recruitment, procurement (PR/PO/GRN), KB, SSE stream, S3 signed URLs, adapter test, outbox relay control, OTP/password reset |
| `finance` | 1 / 1 | 18 | 1,691 | none | Fee heads, structures, installments, concessions, invoices, collections, refunds, expenses, cash sessions, bank recon, double-entry ledger |
| `health` | 1 / 0 | 3 | 0 | none | Liveness, readiness, and status health probes |
| `hr` | 1 / 1 | 17 | 1,024 | none | Departments, employees, contracts, staff attendance, leave types/requests, salary structures, payroll runs |
| `identity` | 1 / 1 | 10 | 877 | `saas` | Login, register-org, refresh, logout, MFA setup/verify, sessions, support-access impersonation grants |
| `integrations` | 1 / 1 | 10 | 529 | none | Biometric devices/punches, edge sync, TallyPrime export, regulatory CSV exports, external ID mappings, integration jobs |
| `lms` | 1 / 1 | 22 | 944 | none | Courses, units, resources, homework assignments/submissions, quizzes, live sessions, discussions, portfolios, public CMS site + enquiry |
| `migration` | 1 / 1 | 11 | 1,127 | `saas` | CSV/Excel parse, dry-run, commit, rollback, duplicate merges, data quality reports, tenant exports |
| `operations` | 1 / 1 | 18 | 737 | none | Library (books/loans), hostel (rooms/allocations), canteen Meal Ledger (items/orders), clinic visits, visitors, front-office logs, facilities, inventory, assets, alumni |
| `platform` | 1 / 1 | 5 | 290 | `identity` | Internal platform health/metrics and platform-level ops endpoints |
| `saas` | 2 / 2 | 25 | 1,041 | none | Plans, tenant subscriptions, transitions, SaaS GST invoices, feature flags, incidents, support tickets, Super Admin overview |
| `school-setup` | 1 / 1 | 16 | 778 | none | School profile, academic years, buildings, houses, grades, sections, subjects, numbering rules |
| `students` | 1 / 1 | 30 | 2,230 | none | Student 360, identifiers, guardians, family children view, consents, pickups, gate passes, certificates (+ QR verify), health, discipline, transfers, rollover |
| `tenancy` | 1 / 1 | 5 | 368 | `identity`, `saas` | Organization/school/campus hierarchy CRUD and branding configs |
| `transport` | 1 / 1 | 11 | 689 | none | Vehicles, maintenance, routes, stops, student assignments, trip start/end, boarding/drop, GPS pings, parent tracking, SOS incidents |

**Total:** `23` controllers, `21` services, `21,679` service LOC, `338` REST routes.

## 2. Blueprint Domain Consolidation Check

Several requested blueprint domains share an authoritative module rather than spawning duplicate microservices/tables:
- **Recruitment, Procurement, PTM, Surveys, School Groups, Custom Roles, KB** -> consolidated cleanly inside `extensions` (migration `0020`, additive tables).
- **Library, Hostel, Canteen, Clinic, Visitors, Front Office, Inventory, Assets, Alumni** -> consolidated inside `operations` (`18` routes; keep watch for growth past `1,500` LOC before splitting).
- **Website & CMS** -> hosted inside `lms` (`lms/public-site`, `lms/public-site/enquiry`), which creates a mild semantic mismatch (`cms` inside `lms` instead of its own controller or `school-setup`).
- **Audit Logs & Support Tickets** -> exposed under `/audit/*` (`compliance`) and `/support/*` (`saas`), `/support-access/*` (`identity`).

## 3. Module Dependency Graph

```mermaid
flowchart LR
  tenancy --> identity
  tenancy --> saas
  platform --> identity
  extensions --> identity
  identity --> saas
  admissions --> saas
  migration --> saas

  subgraph Infra["Global InfrastructureModule & DatabaseModule"]
    DB["DatabaseService (RLS)"]
    Audit["AuditAndOutboxService"]
    Redis["RedisService"]
    Relay["OutboxRelayService"]
    Storage["S3CompatibleStorageAdapter"]
    Reg["IntegrationRegistryService"]
  end
```

## 4. Boundary Observations & Debt

1. **`extensions` is becoming a catch-all module** (`35` routes — largest route count in the API — spanning tenancy groups, RBAC roles, auth OTP/reset, HR recruitment, procurement, PTM, surveys, KB, SSE, S3 signed URLs, and adapter diagnostics). Consider keeping schema tables intact while organizing sub-controllers cleanly (`extensions-rbac`, `extensions-procurement`, `extensions-recruitment`, `extensions-engagement`).
2. **Inline cross-domain side effects**: `academics.service.ts` emits `communication.absent_alert.requested.v1` into `outbox_events` directly rather than publishing an `academics.attendance.absent.v1` event for `communication` to consume.
3. **Public site under `lms`**: CMS endpoints live under `/lms/public-site`; document clearly or add route aliases later without breaking `/site`.
