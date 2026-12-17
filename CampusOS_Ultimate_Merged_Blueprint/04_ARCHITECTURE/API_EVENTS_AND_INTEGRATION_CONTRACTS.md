# API, Events and Integration Contracts

Domains: identity, tenancy, admissions, students, academics, exams, finance, HR, transport, communication, reports, integrations, platform/compliance.

Event naming: `domain.entity.action.v1`, e.g. `finance.payment.succeeded.v1`. Envelope: event_id, occurred_at, tenant scope, actor/service identity, correlation_id, schema_version and minimal payload.

Events include student.admitted/transferred/promoted; attendance.marked/corrected; fee.demand.created; payment.initiated/succeeded/failed/refunded; result.published; trip.started; student.boarded/dropped; communication.sent/delivered; consent.granted/withdrawn; data_subject_request.opened; erasure.executed.

Webhook rules: signature, timestamp tolerance, replay protection, idempotency, retry, dead-letter, manual inspection and safe replay. Frontend redirect is not payment proof. Provider secrets are stored in a secret manager and referenced by ID, never sent to clients.
