# Technical Architecture

## Web
Next.js App Router + TypeScript for Super Admin, School ERP, applicant portal and responsive portals. Shared design system; TanStack Query; React Hook Form + Zod; server-side auth; no client-only security.

## Backend
Node.js 24 LTS (verify current LTS at bootstrap); NestJS + Fastify; REST/OpenAPI 3.1; selected WebSockets; consistent schemas; transactional outbox; idempotent consumers; background workers.

## Flutter
Flutter stable 3.50.3 / Dart 3.14.3 baseline (17 Dec 2026). Pin SDK and Android/iOS build tools in CI. Suggested Riverpod, go_router, Dio, freezed/json_serializable, drift/SQLite, flutter_secure_storage, FCM/APNs. Validate package maintenance and compatibility before selection. Shared packages for design, auth, API, localization, offline, notifications, analytics, secure storage.

## Windows edge agent
.NET current LTS verified at implementation; Windows service + tray UI; SQLite durable queue; validated biometric adapters; authenticated outbound communication; Tally bridge only through documented supported interfaces; signed updates and diagnostics.

## Data/infra
PostgreSQL; PostGIS; RLS; Drizzle/SQL-first; Valkey/Redis-compatible queue/cache with tested licensing and compatibility; S3-compatible private storage; PDF rendering; containerized dev/staging/prod; Mumbai primary and tested DR; WAF/TLS/secrets manager/metrics/logs/traces/error tracking; infrastructure as code.

## API
`/api/v1`; stable pagination/filter/sort/error contract; correlation IDs; idempotency for payment/import; optimistic concurrency; signed webhooks/replay protection; versioned APIs and deprecation policy.

## Multi-tenancy
Every sensitive query, file, job, cache, webhook and export is tenant-scoped. Never accept arbitrary client tenant IDs without membership validation. Negative tests across organizations, schools and campuses are mandatory.
