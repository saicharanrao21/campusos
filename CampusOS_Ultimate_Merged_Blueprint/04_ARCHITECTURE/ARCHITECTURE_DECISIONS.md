# Architecture Decisions

## ADR-001: Modular monolith first
NestJS modular monolith with bounded contexts, async workers and transactional outbox. Split services only when scale/team/security isolation proves need.

## ADR-002: Web ERP vs Flutter
Next.js + TypeScript for table-heavy School ERP and Super Admin. Flutter for native mobile apps. Do not use Flutter Web for the main ERP by default; benchmark a focused prototype only if shared UI materially benefits users.

## ADR-003: Flutter monorepo
One Flutter monorepo, four independently buildable app targets: Parent, Student, Teacher/Staff, Driver. Shared packages and app-specific navigation, branding, permissions and release pipelines. Parent family account may link multiple children; parent and student remain separate role experiences.

## ADR-004: Tenant model
Organization → School → Campus → Academic Year → Class → Section. Tenant context derives from authenticated memberships and server-side authorization. PostgreSQL RLS plus composite tenant-scoped constraints. School/campus ledgers remain separate; group reporting is a controlled read model.

## ADR-005: Data
PostgreSQL system of record; PostGIS for geospatial; Drizzle/SQL-first transaction layer for RLS; Valkey-compatible cache/queue only after compatibility tests; object storage private by default; immutable finance journal with reversal entries.

## ADR-006: Offline sync
Only selected workflows are offline-first. Client-generated idempotency IDs, local durable queue, version/conflict model, retry/backoff, sync diagnostics and server authority. Never silently overwrite attendance/finance corrections.

## ADR-007: Payments
Adapter interface. Razorpay/Cashfree/PayU/PhonePe PG/BillDesk are candidates, not commitments. Razorpay Route or similar split settlement only after provider approval, school merchant KYC, contract, settlement/refund/chargeback/GST/legal review. A single shared merchant account with informal school sub-ledgers is not assumed.

## ADR-008: Wallet
Initially a display ledger of credits, dues and transactions, not stored value. No stored customer funds/prepaid instrument absent specialist RBI/payment legal advice and provider approval.

## ADR-009: Face recognition
Not in MVP. Consider only after documented necessity, alternatives assessment, privacy impact, legal review, consent/notice, vendor risk and retention controls. Prefer manual/QR/RFID/validated biometric terminal where appropriate.

## ADR-010: AI
Permission-filtered semantic layer; no arbitrary SQL, secret access, or autonomous high-impact actions. Human approval for decisions affecting students, money, discipline or access.
