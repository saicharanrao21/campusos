# CampusOS — Dependency Map

## 1. Monorepo Package Dependencies (Verified)

```mermaid
flowchart BT
  subgraph TS["TypeScript / Node Workspaces"]
    Contracts["@campusos/contracts"]
    UI["@campusos/ui"]
    API["@campusos/api"]
    Web["@campusos/web"]
  end

  subgraph Dart["Flutter Workspace (8 members)"]
    Core["campusos_core"]
    Design["campusos_design"]
    L10n["campusos_l10n"]
    Offline["campusos_offline"]
    Parent["parent_app"]
    Student["student_app"]
    Teacher["teacher_app"]
    Driver["driver_app"]
  end

  subgraph Net[".NET 10"]
    Edge["CampusOsEdgeAgent"]
    EdgeTests["EdgeAgentTests"]
  end

  API --> Contracts
  Web --> Contracts
  Web --> UI
  Parent & Student & Teacher & Driver --> Core & Design & L10n & Offline
  EdgeTests --> Edge
```

**Circular Dependency Check:**
- TypeScript workspace packages: **0 cycles** (`contracts` is pure leaf; `ui` does not depend on `api`/`web`).
- NestJS domain modules (`21` folders): **0 cycles** (only `tenancy`, `platform`, `extensions`, `identity`, `admissions`, `migration` import sibling modules, pointing strictly toward `saas` and `identity`).
- Flutter workspace (`8` members): **0 cycles** (`admin_app` and `company_app` cleanly excised from `mobile/pubspec.yaml` in `c8b9d0e`).

## 2. Backend Module Coupling Hotspots

- **`saas`** imported by `4` modules (`tenancy`, `identity`, `admissions`, `migration`) — core subscription/entitlement dependency (healthy).
- **`identity`** imported by `3` modules (`tenancy`, `platform`, `extensions`) — session/crypto helpers (healthy).
- **`extensions`** has `35` routes spanning 7 concerns (`school_groups`, custom RBAC, auth OTP/reset, recruitment, procurement, PTM/surveys/KB, infra/SSE/S3/adapters) — **highest internal cohesion risk**.

## 3. Shared Contract & Token Synchronization

- `packages/contracts/src/design-tokens.ts` <-> `mobile/packages/campusos_design` (SchoolOne `#5B4BF5 -> #4F46E5 -> #3B6CF6` palette).
- `packages/contracts/src/roles.ts` (`34` roles, `PermissionSchema`) — **note:** `ROLE-002` contains duplicate `'migration:manage'` and `'tenant:export:run'` entries.
- `mobile/packages/campusos_core/lib/campusos_core.dart` — **note:** `CampusOsAppRole` enum still contains removed `admin, company` values.

## 4. Runtime & Build Toolchain Dependencies

| Tool / Runtime | Required For | Local Workstation State |
|---|---|---|
| Node.js `v24.19.0` / npm | Web, API, Contracts, Playwright | **Available** |
| PostgreSQL `18.6` (`pgcrypto`, `plpgsql`) | API & migrations (`127.0.0.1:5433`) | **Available** (`infra/.local-pg`) |
| PostGIS extension | Spatial GPS indexing / geofencing | **Missing locally** |
| Redis / Valkey | Distributed rate limit & SSE Pub/Sub | **Not running locally** (in-memory fallback active) |
| Flutter / Dart SDK + Android SDK | 4 Android apps (`analyze`, `test`, APK/AAB) | **Available** (`Pixel_9` emulator running) |
| `.NET 10` SDK | `apps/edge-agent` & `apps/edge-agent.Tests` | **Missing locally** (uncompiled) |
| macOS / Xcode / Apple Dev Team | iOS builds & APNs signing | **Missing** (Windows host) |
| MinIO / S3 | Object storage runtime | **Not running locally** |
| External Vendor Credentials | Razorpay/Cashfree/MSG91/Meta WA/SES/FCM/Maps | **0/12 configured** |
