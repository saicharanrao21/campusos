# CampusOS — Event & Outbox Architecture

**Core Infrastructure:** `apps/api/src/infrastructure/outbox-relay.service.ts` + `AuditAndOutboxService` (`apps/api/src/common/audit.service.ts`)  
**Persistence:** `outbox_events` table (transactional outbox written inside the same PostgreSQL transaction as domain mutations)

## 1. Relay Worker Mechanics

- **Polling**: `setInterval` every `OUTBOX_RELAY_INTERVAL_MS` (default `15,000 ms`, min `5,000 ms`). Disabled during `NODE_ENV=test` unless `OUTBOX_RELAY_ENABLED=true`.
- **Concurrency safety**: Queries `WHERE published = false AND attempts < 5 ORDER BY created_at ASC LIMIT 25 FOR UPDATE SKIP LOCKED` inside a platform-admin transaction (`isPlatformAdmin: true`) so multiple API replicas never double-dispatch the same row.
- **Retry & Dead-Letter**: Increments `attempts` on handler error. After `MAX_OUTBOX_ATTEMPTS = 5`, rows remain `published = false` and are counted as `deadLettered` in `getQueueStats()` and `/extensions/infra-status`.
- **Fan-out**: Registers one built-in wildcard handler (`'*'`) that emits `org:${evt.organizationId}` onto an in-process Node `EventEmitter` (`maxListeners = 200`). `ExtensionsController` streams those events via SSE at `GET /api/v1/extensions/events/stream`.

## 2. Verified `enqueueOutboxEvent` Producers (`25` Unique Calls)

| Domain / Producer Service | Event Name |
|---|---|
| `academics/academics.service.ts` | `academics.leave.${input.decision}.v1` |
| `academics/academics.service.ts` | `academics.substitution.assigned.v1` |
| `academics/academics.service.ts` | `communication.absent_alert.requested.v1` *(cross-domain name!)* |
| `admissions/admissions.service.ts` | `admissions.application.submitted.v1` |
| `admissions/admissions.service.ts` | `admissions.enquiry.created.v1` |
| `admissions/admissions.service.ts` | `admissions.offer.issued.v1` |
| `admissions/admissions.service.ts` | `admissions.payment.captured.v1` |
| `admissions/admissions.service.ts` | `admissions.student.converted.v1` |
| `analytics/analytics.service.ts` | `analytics.ai_draft.approved.v1` |
| `analytics/analytics.service.ts` | `analytics.saved_report.created.v1` |
| `communication/communication.service.ts` | `communication.dlr.fallback_sms.v1` |
| `communication/communication.service.ts` | `communication.message.dispatched.v1` |
| `communication/communication.service.ts` | `communication.message.fallback_sms.v1` |
| `compliance/compliance.service.ts` | `compliance.erasure.completed.v1` |
| `compliance/compliance.service.ts` | `compliance.legal_hold.placed.v1` |
| `exams/exams.service.ts` | `exams.results.published.v1` |
| `finance/finance.service.ts` | `finance.payment.captured.v1` |
| `finance/finance.service.ts` | `finance.refund.executed.v1` |
| `identity/auth.service.ts` | `tenancy.organization.provisioned.v1` |
| `migration/migration.service.ts` | `migration.job.committed.v1` |
| `students/students.service.ts` | `privacy.consent.granted.v1` |
| `students/students.service.ts` | `privacy.consent.withdrawn.v1` |
| `transport/transport.service.ts` | `transport.sos_alert.triggered.v1` |
| `transport/transport.service.ts` | `transport.student.${input.eventType}.v1` |
| `transport/transport.service.ts` | `transport.trip.started.v1` |

## 3. Separate `lifecycle_events` Table Writes (`5` Distinct Types)

Do **not** confuse student lifecycle history rows (`lifecycle_events` table) with outbox integration events:
- `admitted` (`admissions.service.ts`)
- `graduated` (`students.service.ts`)
- `inter_campus_transfer` (`students.service.ts`)
- `migrated_in` (`migration.service.ts`)
- `tc_issued` (`students.service.ts`)

## 4. Event Architecture Gaps

1. **Zero domain-to-domain consumers:** Only the built-in `'*'` SSE broadcaster calls `outboxRelay.registerHandler(...)`. None of `communication`, `analytics`, `finance`, `identity`, or `transport` register handlers for events like `admissions.student.converted.v1`, `exams.results.published.v1`, `finance.payment.captured.v1`, or `transport.sos_alert.triggered.v1`.
2. **Single-node `EventEmitter`:** Multi-replica API horizontal scaling requires replacing the in-process `EventEmitter` with Redis/Valkey Pub/Sub (or Streams).
3. **Producer-side cross-domain event naming:** `academics.service.ts` emits `communication.absent_alert.requested.v1` instead of owning an `academics.*` fact event (`academics.attendance.absent.v1`).
4. **No dynamic schema validation on outbox payload:** Although `packages/contracts/src/events.ts` exists, producers write untyped object payloads without runtime Zod validation before insert.
5. **No dead-letter replay endpoint:** Failed events after `5` attempts sit in `outbox_events` with `published = false` and `attempts >= 5` without a UI button or API route to inspect/reset/replay them.
6. **Missing blueprint events:** `staff.leave_approved`, `fee.invoice_created`, `attendance.marked`, `attendance.corrected`, `guardian.linked`, and `transport.location_updated` are not emitted.
