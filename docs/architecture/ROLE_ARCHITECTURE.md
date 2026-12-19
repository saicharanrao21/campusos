# CampusOS — Role & Permission Architecture

**Authoritative Data:** `packages/contracts/src/roles.ts` + live `roles` & `role_profiles` tables in `campusos_dev`  
**Complete Matrix:** [ROLE_PERMISSION_MATRIX.csv](./ROLE_PERMISSION_MATRIX.csv) (`43` rows: `34` system + `5` unseeded prompt profiles + `4` dev DB custom test remnants)

## 1. Permission Model & Naming Standard

CampusOS uses **colon-delimited granular permissions** (`<domain>:<resource>:<action>`), NOT dot notation:
- Actual DB/contracts examples: `students:read`, `academics:attendance:mark`, `academics:attendance:correct_approve`, `finance:collection:record`, `finance:refund:approve`, `exams:marks:entry`, `exams:publish`, `transport:trip:run`, `hr:leave:approve`.
- Blueprint prose examples used dot notation (`student.read`, `attendance.mark`, `fees.collect`). Standardize all docs and future APIs on **colon notation** already enforced in `PermissionSchema`.

Enforcement runs on the **backend** via `PermissionsGuard` (`apps/api/src/security/permissions.guard.ts`), never solely via frontend menu hiding:
- `AuthSessionGuard` populates `req.actor` (`userId`, `roleId`, `permissions`, `scope`, `isPlatformAdmin`, `sessionId`).
- `PermissionsGuard` checks `@RequirePermissions(...)` (`every`) and `@RequireAnyPermissions(...)` (`some`), throwing `403 Forbidden` if metadata is absent (fail-closed).
- `ROLE-001` (`isPlatformAdmin`) is strictly checked by `withTenantContext` before allowing cross-tenant reads; `protect_system_roles()` trigger prevents modifying or deleting `is_system = true` rows in `roles`.

## 2. Role Hierarchy & Scope

```mermaid
flowchart TD
  PA["ROLE-001 Platform Admin (platform)"]
  SA["ROLE-020 Support Agent (platform, request-only)"]
  OO["ROLE-002 Organization Owner (organization)"]
  AU["ROLE-019 Auditor (organization, read-only)"]
  GA["ROLE-003 Group Admin (group)"]
  SCH["ROLE-004 School Admin (school)"]
  CA["ROLE-005 Campus Admin (campus)"]
  PR["ROLE-006 Principal (school)"]
  AC["ROLE-007 Academic Coordinator"]
  EC["ROLE-026 Exam Controller"]
  AD["ROLE-008 Admissions Officer"]
  FO["ROLE-009 Front Office / ROLE-032 Visitor Op"]
  ACC["ROLE-010 Accountant / ROLE-025 Asst"]
  HR["ROLE-011 HR Manager"]
  TR["ROLE-014 Transport Mgr"]
  DR["ROLE-015 Driver / ROLE-031 Attendant"]
  TCH["ROLE-012 Teacher / ROLE-027 Att. Clerk"]
  OPS["ROLE-013 Lib / 016 Nurse / 021 Warden / 022 Canteen / 023 Lab / 024 Room / 028 Store / 029 Inv / 030 Security"]
  CMS["ROLE-033 CMS Editor / ROLE-034 Content Mgr"]
  EXT["ROLE-017 Parent / ROLE-018 Student"]

  PA --> SA
  PA -.->|"tenant governance"| OO
  OO --> AU
  OO --> GA --> SCH --> CA
  SCH --> PR & AD & FO & ACC & HR & TR & CMS
  PR --> AC & EC & TCH & OPS
  TR --> DR
  OO -.->|"verified guardian/student link"| EXT
```

## 3. Seeded System Roles Summary (`34` Rows)

- **Platform (`2`)**: `ROLE-001` Platform Admin (`11` perms), `ROLE-020` Support Agent (`2` perms — ticket manage + impersonation *request* only, cannot self-approve).
- **Org / Group / School / Campus Leadership (`5`)**: `ROLE-002` Org Owner (`70` entries — **contains 2 duplicate permission strings in `roles.ts`**!), `ROLE-003` Group Admin (`10` perms), `ROLE-004` School Admin (`63` perms), `ROLE-005` Campus Admin (`34` perms), `ROLE-006` Principal (`46` perms).
- **Academic & Exam (`4`)**: `ROLE-007` Academic Coordinator (`12`), `ROLE-026` Exam Controller (`5`), `ROLE-012` Teacher (`13`), `ROLE-027` Attendance Clerk (`3`).
- **Admissions & Front Office (`3`)**: `ROLE-008` Admissions Officer (`8`), `ROLE-009` Front Office (`4`), `ROLE-032` Visitor Management Operator (`2`).
- **Finance & HR (`3`)**: `ROLE-010` Accountant (`17`), `ROLE-025` Accountant Assistant (`2`), `ROLE-011` HR Manager (`8`).
- **Transport (`3`)**: `ROLE-014` Transport Manager (`2`), `ROLE-015` Driver (`2`), `ROLE-031` Transport Attendant (`2`).
- **Campus Ops & Content (`11`)**: `ROLE-013` Librarian (`2`), `ROLE-016` Nurse (`4`), `ROLE-021` Warden (`4`), `ROLE-022` Canteen Operator (`2`), `ROLE-023` Lab Assistant (`3`), `ROLE-024` Classroom/Room Manager (`2`), `ROLE-028` Store Manager (`2`), `ROLE-029` Inventory Manager (`2`), `ROLE-030` Campus Security (`2`), `ROLE-033` Website/CMS Editor (`2`), `ROLE-034` Content Manager (`2`).
- **Governance & External (`3`)**: `ROLE-019` Auditor (`5` read-only perms — fixed in migration `0019`), `ROLE-017` Parent/Guardian (`10`), `ROLE-018` Student (`6`).

## 4. Custom Roles & Delegation

`ExtensionsService` (`apps/api/src/modules/extensions/extensions.service.ts`) supports full custom role lifecycle:
- `createCustomRole()`: generates `CUST-<ORG6>-<HEX6>`, strips any `platform:*` permissions unless `actor.isPlatformAdmin`, inserts `roles` (`is_system = false`) + `role_profiles` (`is_custom = true`, `organization_id` scoped), writes `role.custom.created` audit event.
- `duplicateRole()`: clones any visible system or custom role into an org-scoped custom role.
- `updateCustomRole()`: rejects edits unless `profile.isCustom === true` and `profile.organizationId === actor.scope.organizationId`.
- `role_delegations` table (`0002`/`0020`) supports time-bound delegations.

> [!WARNING]
> **Findings in Live `campusos_dev` & Contracts:**
> 1. **All 5 Previously Missing Operational Profiles Seeded (Migration `0022`):** `ROLE-035` Purchase/Procurement Manager, `ROLE-036` Reception Supervisor, `ROLE-037` Hostel Manager, `ROLE-038` Activity Coordinator, and `ROLE-039` Sports Coordinator are now seeded in `roles` (`is_system = true`), `role_profiles` (`39` rows), and `packages/contracts/src/roles.ts` (`39` roles total).
> 2. **4 Custom Role Test Remnants in `campusos_dev`:** `CUST-15E765-6BD829`, `CUST-2BCC12-C188AA`, `CUST-608989-36CC86`, `CUST-EF1CB0-703E99` remain from earlier automated tests (`Senior Girls Warden`, `Lab Safety Officer`).
> 3. **Duplicate Permission Strings in `roles.ts`:** `ROLE-002` lists `'migration:manage'` and `'tenant:export:run'` twice (`packages/contracts/src/roles.ts:208-209` and `217-218`).
> 4. **1 Synthetic `ROLE-001` Test User in `campusos_dev`:** `super-c102fa3c@campusos.test` exists from automated testing (not a human production operator); use `bootstrap-super-admin.ts` with mandatory MFA for real environments.
> 5. **Coarse Ops Permissions:** Several operational roles (`ROLE-013`, `014`, `021`, `022`, `028`, `029`, `030`, `032`) share `operations:manage` or only `2` coarse permissions; split into granular permissions (e.g. `procurement:approve`, `hostel:outpass:approve`, `canteen:order:fulfill`) during Phase 13 hardening.
> 6. **Teacher Row-Level Scoping:** Backend guards enforce role permissions and org/school RLS; verify section/subject assignment checks inside every `academics`, `exams`, and `lms` teacher mutation so a teacher cannot read/mark unassigned classes.
