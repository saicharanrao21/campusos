# CampusOS — API Architecture

**Framework:** NestJS `12` on Fastify adapter (`apps/api/src/main.ts`)  
**Global Prefix:** `/api/v1` (OpenAPI/Swagger at `/api/docs` when `NODE_ENV !== 'production'` or `ENABLE_SWAGGER === 'true'`)  
**Complete Route Catalog:** [API_APPLICATION_MAPPING.csv](./API_APPLICATION_MAPPING.csv) (`338` endpoints)

## 1. Request Pipeline

```mermaid
sequenceDiagram
  participant Client as Web / Flutter / Edge
  participant Fastify as Fastify + Helmet + CORS
  participant RL as RedisService Rate Limiter
  participant Auth as AuthSessionGuard
  participant Perm as PermissionsGuard
  participant Ctrl as Domain Controller
  participant Svc as Domain Service
  participant DB as PostgreSQL (RLS)

  Client->>Fastify: HTTP Request (Authorization + x-correlation-id)
  Fastify->>RL: Check rl:std or rl:sensitive (60s window)
  alt Limit exceeded
    RL-->>Client: 429 TOO_MANY_REQUESTS
  else Allowed
    RL->>Auth: Attach correlationId + ALS context
    Auth->>Perm: Populate req.actor (or skip if PUBLIC)
    alt Missing policy or perms
      Perm-->>Client: 403 Forbidden (fail-closed)
    else Authorized
      Perm->>Ctrl: Dispatch handler
      Ctrl->>Svc: Validate via Zod contracts
      Svc->>DB: withTenantContext(set_config is_local=true)
      DB-->>Svc: Scoped result + audit_events + outbox_events
      Svc-->>Client: JSON Response (or SSE stream)
    end
  end
```

## 2. Security & Policy Breakdown (`338` Routes)

| Policy Decorator | Route Count | Meaning |
|---|---|---|
| `@RequirePermissions(...)` (`ALL_PERM`) | **`182`** | Actor must hold **every** listed permission |
| `@RequireAnyPermissions(...)` (`ANY_PERM`) | **`113`** | Actor must hold **at least one** listed permission |
| `@AllowPublic()` (`PUBLIC`) | **`28`** | Unauthenticated endpoints (login, register-org, public portal/site, health, DLR/payment webhooks, cert verify, OTP reset) |
| `@AuthenticatedSelf()` (`AUTH_SELF`) | **`15`** | Any valid authenticated session acting on self (profile, logout, MFA, sessions, KB) |
| **Unannotated** | **`0`** | Guaranteed fail-closed by `PermissionsGuard` |

### Security Middleware (`apps/api/src/main.ts`)
- **Helmet**: `referrerPolicy: strict-origin-when-cross-origin`, `frameguard: deny`.
- **CORS**: allowlist from `CORS_ORIGINS`, `credentials: true`.
- **Body limit**: `2 MB`.
- **Trust proxy**: configurable via `TRUST_PROXY` (`boolean | string | string[]`).
- **Rate limiting**: `API_RATE_LIMIT_PER_MIN` (`2000`/min std) and `API_SENSITIVE_RATE_LIMIT_PER_MIN` (`30`/min on `/auth/login`, `/auth/register-org`, `/extensions/auth/*`, `/admissions/portal/track`, `*/capture-sandbox`). Backed by Redis when available, falling back to in-memory map locally.
- **Exception Filter**: `GlobalExceptionFilter` emits structured `ApiErrorResponse` with `statusCode`, `code`, `message`, `correlationId`, `timestamp`.

## 3. Consumer Wiring Summary (`API_APPLICATION_MAPPING.csv`)

| Wiring Status | Count | Interpretation |
|---|---|---|
| `CONSUMED` | **`244`** | Referenced by at least one Web ERP page, Flutter app, Edge route, webhook, or health probe |
| `API_ONLY_NO_UI_CONSUMER` | **`93`** | Exposed REST endpoint with no static call match in `apps/web` or Flutter apps (includes sub-resource mutations, admin/DR utilities, and endpoints for future mobile screens) |
| `CORE_WRAPPER_UNUSED_BY_APPS` | **`1`** | Wrapped in `campusos_core.dart` without an active call in any of the 4 Flutter apps or Web match |

## 4. Notable Endpoint Patterns

- **Overview Endpoints**: Nearly every module provides `GET /<module>/overview` (used heavily by both Web pages and `campusos_core`).
- **SSE Live Stream**: `GET /api/v1/extensions/events/stream` subscribes the caller's `organizationId` to `OutboxRelayService`'s in-process `EventEmitter`.
- **Object Storage Signed URLs**: `POST /api/v1/extensions/storage/signed-url` normalizes backslashes and `..` segments before prefixing `org/<orgId>/`.
- **Sandbox Kill-Switches**: All `capture-sandbox` endpoints are gated by `ALLOW_SANDBOX_PAYMENTS` / `NODE_ENV !== 'production'`.
- **DLR Webhook HMAC**: Provider delivery reports verify HMAC signatures using `DLR_WEBHOOK_SECRET` and resolve tenant scope via `resolve_dlr_message_scope()`.
- **Public Verification SQL Functions**: Certificate verification (`/students/certificates/verify`) and portal tracking (`/admissions/portal/track`) use `SECURITY DEFINER` SQL functions to avoid exposing cross-tenant tables directly.

## 5. API Architecture Gaps

1. **No explicit `/v2` versioning strategy yet** (all routes live under `/api/v1`).
2. **In-memory rate-limit fallback** is per-process when Redis is absent — multi-replica deployments **must** run Redis/Valkey.
3. **In-process SSE EventEmitter** does not fan out across multiple API replicas (requires Redis Pub/Sub before horizontal scaling).
4. **Pagination standardization**: some `overview` endpoints return capped snapshots rather than uniform cursor pagination across every list route.
5. **93 `API_ONLY_NO_UI_CONSUMER` routes** warrant review during Phase 13 to wire missing mobile/web UIs or mark explicitly as machine/API-only utilities.
