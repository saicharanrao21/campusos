# CampusOS — Application Architecture

**Audit Baseline:** Commit `c8b9d0e`  
**Visual Design System:** Preserved SchoolOne palette (`#5B4BF5 -> #4F46E5 -> #3B6CF6` gradient hero/sidebar, `#F2F6F3` light canvas, pastel quick-access tiles, Atkinson Hyperlegible + Noto Sans Indic fonts).

## 1. Final Ecosystem Inventory

| Application | Location | Stack | Primary Roles | Status |
|---|---|---|---|---|
| **Web ERP** | `apps/web` | Next.js 16 (App Router), React, TS, `@campusos/ui`, `@campusos/contracts` | Staff & leadership (`ROLE-002..014`, `ROLE-016`, `ROLE-019`, `ROLE-021..034`), plus public `/site` & `/portal` (`ROLE-017/018`) | Live (`28` `page.tsx` routes, `30` static outputs) |
| **Super Admin Portal** | `apps/web/src/app/super-admin/page.tsx` | Embedded inside Web ERP | Platform Admin (`ROLE-001`), Support Agent (`ROLE-020`) | Live (`540` LOC, full write workflows + SSE) |
| **Parent App** | `mobile/apps/parent_app` | Flutter/Dart + `campusos_core/design/l10n/offline` | Parent / Guardian (`ROLE-017`) | Partial live (`2,321` LOC, `7` repo calls) |
| **Student App** | `mobile/apps/student_app` | Flutter/Dart + shared packages | Student (`ROLE-018`) | Partial live (`1,677` LOC, `7` repo calls) |
| **Teacher & Staff App** | `mobile/apps/teacher_app` | Flutter/Dart + shared packages | Teacher (`ROLE-012`) & staff | Partial live (`1,601` LOC, `6` repo calls) |
| **Driver App** | `mobile/apps/driver_app` | Flutter/Dart + shared packages | Driver (`ROLE-015`) & attendant (`ROLE-031`) | Partial live (`1,423` LOC, `6` repo calls) |
| **Windows Edge Agent** | `apps/edge-agent` + `apps/edge-agent.Tests` | `.NET 10` Windows Service, SQLite queue, HMAC sync | Machine client (biometric/QR/TallyPrime) | Gated (source exists; uncompiled locally — no `.NET 10` SDK) |
| ~~Admin App~~ | Removed in `c8b9d0e` | Formerly `mobile/apps/admin_app` | Consolidated into Web ERP + `/workspaces` | **Deleted & consolidated** |
| ~~Company App~~ | Removed in `c8b9d0e` | Formerly `mobile/apps/company_app` | Consolidated into Web `/super-admin` | **Deleted & consolidated** |

> [!NOTE]
> `CampusOsAppRole` in `mobile/packages/campusos_core/lib/campusos_core.dart` still lists `admin, company` enum values even though both apps were removed in `c8b9d0e`. See [ARCHITECTURE_GAPS_AND_CONFLICTS.md](./ARCHITECTURE_GAPS_AND_CONFLICTS.md).

## 2. Web ERP Route Surface (`28` `page.tsx` Files)

| Group | Routes | Notes |
|---|---|---|
| **Public / Unauthenticated** | `/login`, `/status`, `/site`, `/help` | Login + org registration, uptime status, public CMS + enquiry form, localized KB |
| **Family / Applicant Portal** | `/portal` (`682` LOC) | Applicant tracking, sandbox fee payment, offers, parent child 360 + consents |
| **Core ERP Home & Workspaces** | `/` (`373` LOC), `/workspaces` (`626` LOC) | `/` is navigation launcher; `/workspaces` renders 21 role cards backed only by `/analytics/overview` |
| **Tenant & School Setup** | `/setup`, `/security`, `/migration` | School hierarchy, academic years, classes/sections, MFA, sessions, support access, CSV import/export |
| **Student Lifecycle** | `/admissions`, `/students` (`792` LOC) | CRM funnel, offers, conversion, 360 profile, health, discipline, pickups, gate passes, certificates |
| **Academics & Learning** | `/academics`, `/exams`, `/lms` | Attendance, timetable, substitutions, curriculum, schedules, marks, results, courses, assignments |
| **Finance & HR** | `/finance`, `/hr` | Fee structures, invoices, receipts, refunds, immutable ledger, employees, attendance, leave, payroll |
| **Campus Operations** | `/transport`, `/operations` | Fleet, routes, trips, boarding, SOS, library, hostel, canteen Meal Ledger, clinic, visitors, assets |
| **Comms, Analytics & Extensions** | `/communication`, `/analytics`, `/extensions` | Broadcasts, templates, DLR, reports, school groups, custom roles, PTM, surveys, recruitment, procurement |
| **Governance & Platform** | `/compliance`, `/audit`, `/integrations`, `/super-admin` | DSR/erasure/legal hold, immutable audit logs, adapters/edge sync, SaaS plans/subs/invoices/flags/incidents/SSE |

All `29` UI-consuming files in `apps/web` import `@campusos/ui`; `17` import `@campusos/contracts`.

## 3. Primary Flutter Applications

All four primary mobile apps share the exact same foundation:
- **Release Gate**: `SchoolOneReleaseAuthGate` disables demo/preview mode outside `kDebugMode`.
- **Auth Storage**: `SecureTokenVault` (`flutter_secure_storage`) stores access + refresh tokens; `createCampusOsDio` auto-refreshes JWTs on `401` and clears vault on expiry.
- **Offline Queue**: `campusos_offline` provides encrypted queue storage (`FlutterSecureKvBackend`).
- **Deep Links**: `resolveCampusOsDeepLinkPath()` handles `campusos://` URIs.
- **Localization**: `campusos_l10n` provides English (`en`), Telugu (`te`), and Hindi (`hi`).

### App-by-App Verified Wiring

| App | Navigation | Dart Files / LOC | Verified `_repository.*` Calls | Static/Fallback Collections | Release APK Freshness |
|---|---|---|---|---|---|
| **Parent App** | Home / Children / Messages / More | `4` files / `2,321` LOC | `login`, `logout`, `fetchParentChildren`, `fetchCommunicationInbox`, `acknowledgeInboxMessage`, `fetchKnowledgeBase`, `fetchSupportTickets` (`7`) | `_drawerEntries`, `routeStops`, `kbArticles`, `parentQuickTiles` | Built at `1ef52ba` (stale vs `dbb48dd`) |
| **Student App** | Home / Calendar / Messages / More | `4` files / `1,677` LOC | `login`, `logout`, `fetchLmsOverview`, `submitAssignment`, `fetchExamsOverview`, `fetchCommunicationInbox`, `fetchKnowledgeBase` (`7`) | `_drawerEntries`, `routeStops`, `kbArticles`, `studentQuickTiles` | Built at `1ef52ba` (stale vs `dbb48dd`) |
| **Teacher App** | Today / Classes / Tasks / Messages / More | `4` files / `1,601` LOC | `login`, `logout`, `fetchAcademicsOverview`, `syncTeacherAttendance`, `fetchCommunicationInbox`, `fetchSupportTickets` (`6`) | `_drawerEntries`, `kbArticles`, `teacherQuickTiles` | Built at `1ef52ba` (stale vs `dbb48dd`) |
| **Driver App** | Trip / Route / Students / More | `3` files / `1,423` LOC | `login`, `logout`, `fetchTransportOverview`, `startDriverTrip`, `recordDriverBoarding`, `triggerTransportSos` (`6`) | `_drawerEntries`, `kbArticles`, `driverQuickTiles` | Built at `1ef52ba` (stale vs `dbb48dd`) |

> [!WARNING]
> **Unused `campusos_core` Wrappers:** `CampusOsMobileRepository` exposes `33` REST methods, but only `18` distinct calls are currently invoked across the four apps (`fetchParentTransport`, `registerPushDevice`, `fetchFinanceOverview`, `fetchPtmAppointments`, `fetchSurveys`, `submitSurveyResponse`, `createSupportTicket`, and others exist in `campusos_core.dart` without app call sites).

## 4. Windows Edge Agent (`apps/edge-agent`)

Files (`10` total across app & test project):
- `Program.cs`, `appsettings.json`, `CampusOsEdgeAgent.csproj`, `install-service.ps1`, `README.md`
- `DeviceConnectors.cs` (ZKTeco, eSSL, TallyPrime LAN bridge interfaces)
- `EdgeQueueStore.cs` (local SQLite queue)
- `EdgeSyncService.cs` (HMAC-signed upload + retry/backoff loop)
- `apps/edge-agent.Tests/EdgeAgentTests.cs` & `EdgeAgentTests.csproj`

Because `.NET 10` SDK is absent on this workstation, compilation and unit tests remain **unverified locally** (`GATED / PROVIDER DEPENDENT`).
