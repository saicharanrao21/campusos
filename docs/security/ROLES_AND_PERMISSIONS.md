# Roles, Scopes & Permission Matrix Specification

CampusOS uses **RBAC + ABAC** enforced exclusively on the server and mirrored in PostgreSQL Row-Level Security (RLS).

## Hierarchy & Scope Model
`Organization (Trust/Society) -> School -> Campus -> Academic Year -> Grade/Class -> Section`
And for families: `User -> Guardian -> StudentGuardian (custody / authorized pickup / fee payer / academic portal flags) -> Student`.

## Sensitive Permission Domains (Explicit Allowlist Only)
1. `platform:impersonation:approve` — Time-limited, ticket-bound, customer-consented support access only (never silent login).
2. `privacy:dsr:execute` / `privacy:erasure:execute` / `privacy:legal_hold:manage` — DPDP lifecycle & legal hold override protection.
3. `students:health:read` / `students:health:write` — Restricted medical/allergy/clinic records (Nurse, Principal, explicit guardian/emergency scope only; blocked for regular teachers by default).
4. `students:safeguarding:read` / `students:safeguarding:write` — Confidential pastoral/discipline records.
5. `finance:ledger:post` / `finance:refund:approve` / `finance:override:fee_lock` — Audited financial mutations with maker-checker approval where configured.
6. `hr:payroll:run` / `hr:salary:read` — Restricted HR compensation data.
7. `academics:attendance:correct_approve` / `exams:result:publish` — Locked academic approvals.

## Authoritative Role Definitions (`ROLE-001` .. `ROLE-020`)
See [ROLES_PERMISSION_MATRIX.csv](file:///d:/Flutter/SCHOOL%20APP/docs/traceability/ROLES_PERMISSION_MATRIX.csv) for exact machine-readable permissions and scope boundaries per role.
