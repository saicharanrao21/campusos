# Archived Standalone Mobile Product (`company_app`)

Per the **CampusOS Full Implementation Authorization** (Section 2):

- `mobile/apps/company_app` is **archived as a standalone mobile product**.
- All SaaS platform management capabilities (organizations, plans, subscriptions, billing, feature flags, incidents, SLA tickets, support access, integrations readiness, and outbox relay) are consolidated inside **CampusOS Web Super Admin** (`/super-admin`).
- **Source code is preserved untouched** until migration and dependency verification are complete. Do not delete or ship this target to app stores as a primary consumer app.
- The four primary mobile applications remain: `parent_app`, `student_app`, `teacher_app`, and `driver_app`.
