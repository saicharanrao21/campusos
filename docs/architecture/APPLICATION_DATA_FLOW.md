# CampusOS — Application Data Flow

Maps how authoritative data moves between Web ERP, the four primary Flutter apps, the Edge Agent, PostgreSQL, Redis, S3, and SSE — explicitly calling out where static/fallback state still exists.

## 1. Authoritative Source-of-Truth Matrix

| Domain Entity | Single Authoritative Owner | Writers | Readers | Offline / Cache Layer |
|---|---|---|---|---|
| Tenant hierarchy & school groups | `tenancy` + `extensions` | Web `/setup`, `/extensions`, `/super-admin` | All modules (via RLS scope) | None (server authoritative) |
| Users, sessions, roles, delegations | `identity` + `extensions` | Web `/login`, `/security`, `/extensions`, Mobile Auth | Global `AuthSessionGuard` + `PermissionsGuard` | Mobile `SecureTokenVault` (`flutter_secure_storage`) |
| Admissions funnel & offers | `admissions` | Web `/admissions`, public `/portal`, `/site` | Web `/admissions`, `/analytics` | None |
| Students, guardians, health, certs | `students` | Web `/students`, `/portal` (consents) | `parent_app`, `student_app`, `teacher_app`, Web | In-memory preview fallback in debug only |
| Attendance & timetable | `academics` | Web `/academics`, `teacher_app` sync | Web `/academics`, `/analytics`, `teacher_app` | Encrypted `campusos_offline` queue (Teacher) |
| Exams, CBT, marks, report cards | `exams` | Web `/exams` | Web `/exams`, `student_app` | None yet on mobile |
| Courses, homework, LMS | `lms` | Web `/lms`, `student_app` (submit) | Web `/lms`, `student_app` | None yet on mobile |
| Fees, invoices, double-entry ledger | `finance` | Web `/finance`, PG webhook/sandbox | Web `/finance`, `/analytics`, `/portal` | None |
| Staff, leave, payroll, recruitment | `hr` + `extensions` | Web `/hr`, `/extensions` | Web `/hr`, `/analytics` | None |
| Transport fleet, trips, boarding, SOS | `transport` | Web `/transport`, `driver_app` | Web `/transport`, `driver_app` (`parent_app` wrapper unused) | Partial driver queue (GPS upload missing) |
| Library, hostel, canteen, clinic, visitors | `operations` | Web `/operations` | Web `/operations` | None |
| Procurement (PR/PO/GRN), PTM, surveys, KB | `extensions` | Web `/extensions` | Web `/extensions`, `/help`, `parent_app`/`student_app` (KB) | Static `kbArticles` fallback in mobile models |
| Audit events & outbox events | `AuditAndOutboxService` (`common`) | All services inside DB tx | Web `/audit`, `/compliance`, `OutboxRelayService` | Immutable Postgres triggers |

## 2. Primary Sync & Real-Time Channels

```mermaid
flowchart LR
  subgraph Mobile["Flutter Clients"]
    TQueue["Teacher Offline Queue (encrypted KV)"]
    Vault["SecureTokenVault (JWT + Refresh)"]
  end

  subgraph API["NestJS API"]
    Rest["REST /api/v1/*"]
    SSE["SSE /extensions/events/stream"]
    Relay["OutboxRelayService (15s poll, SKIP LOCKED)"]
  end

  subgraph Store["Persistence"]
    PG["PostgreSQL 18.6 (outbox_events + domain tables)"]
    Mem["In-Process EventEmitter (single-node)"]
  end

  TQueue -->|"POST /academics/attendance/sync"| Rest
  Vault -->|"Bearer + auto-refresh on 401"| Rest
  Rest -->|"Single DB TX"| PG
  PG -->|"Poll published=false"| Relay
  Relay --> Mem -->|"org:<orgId>"| SSE -->|"Web /super-admin live feed"| Web["Web ERP"]
```

## 3. Identified Data-Flow Discrepancies

1. **Parent / Student / Teacher / Driver deep drawer screens** still hold local in-memory state or static fallback lists (`routeStops`, `kbArticles`, `*QuickTiles`, `_drawerEntries`). Core live tabs call `6–7` repository methods per app, while `15` methods in `campusos_core.dart` (such as `fetchParentTransport`, `fetchFinanceOverview`, `fetchPtmAppointments`, `fetchSurveys`, `registerPushDevice`) have no app screen caller yet.
2. **Web `/workspaces` (`626` LOC)** displays 21 role workspaces fed solely by `/analytics/overview` plus static tile configurations — not distinct per-role pending-approval queues.
3. **No mobile SSE or Push delivery loop**: Only Web `/super-admin` subscribes to `/extensions/events/stream`; mobile apps rely on pull-to-refresh / screen-mount fetches because FCM/APNs credentials are absent.
4. **No bidirectional Redis cache invalidation**: `RedisService` is wired primarily for rate limiting and readiness checks rather than entity read-through caching.
5. **Edge Agent -> API ingestion**: `POST /integrations/biometric/punches` exists server-side, while `apps/edge-agent` C# code has never been compiled or integration-tested against the running API due to missing `.NET 10` SDK locally.
