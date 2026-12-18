# Web ERP screen blueprint — mapped to existing routes

## Shared shell
Use one shared `AppShell` and shared `@campusos/ui` components. Do not build a separate shell per module. Route-level pages own content; the shell owns navigation, global search, org/campus/year context, notifications, user menu and support.

## Existing route inventory
| Route | Screen | Existing source file | Tabs / subviews |
|---|---|---|---|
| `/admissions` | Admissions CRM & Enrolment | `apps/web/src/app/admissions/page.tsx` | Enquiries & Attribution, Applications & Docs, Assessments & Waitlist, Offers, Payments & Convert, Duplicate Queue |
| `/analytics` | School Analytics, Custom Reports & Safe AI Assistant | `apps/web/src/app/analytics/page.tsx` | BI & Data Quality, Report Builder, Safe AI Query, Drafts & Anomalies |
| `/attendance` | Attendance, Timetable & Offline Sync | `apps/web/src/app/attendance/page.tsx` | Attendance & Offline Queue, Allocations & Timetable, Corrections & Conflicts, Student Leaves, Students in Scope, Timetable Slots, Offline Queue Depth, Sync Conflicts |
| `/billing` | Organization Billing & Support | `apps/web/src/app/billing/page.tsx` | Plan & Org Profile, GST Invoices, Domains & White-Label, Support Tickets |
| `/communications` | Communication Hub, DLT & Failover Delivery | `apps/web/src/app/communications/page.tsx` | Templates, Providers & Credits, Dispatch & Campaigns, Quiet Hours & Opt-In, Delivery Logs & Failover |
| `/compliance` | Security Hardening, DPDP Lifecycle, KMS & Disaster Recovery | `apps/web/src/app/compliance/page.tsx` | Retention & Legal Holds, KMS Key Rotation, Backup & DR Drills |
| `/design-system` | CampusOS Design System & Accessibility Verification | `apps/web/src/app/design-system/page.tsx` | No tab inventory supplied |
| `/erp` | /erp | `apps/web/src/app/erp/page.tsx` | Karimnagar Main, Hyderabad East, 2026–27 (Active), 2025–26 (Archived), English, తెలుగు, हिन्दी, Students (Sample), Attendance today, Fee collection, Admissions pipeline, Has overdue fees |
| `/exams` | Curriculum, Exams, CBT & NEP 2020 HPC | `apps/web/src/app/exams/page.tsx` | Curriculum & Homework, Exams, Banks & CBT, Marks & Moderation Gate, Report Cards & HPC |
| `/finance` | Fees, Receipts & Double-Entry Ledger | `apps/web/src/app/finance/page.tsx` | Fee Heads & Demands, Collections & Cash, Refunds & Approvals, Journals, Bank & Tally, Net Collected, Receivables Balance, Posted Journals, Split Settlement Gate |
| `/hr` | HR, Staff Attendance & Statutory Payroll | `apps/web/src/app/hr/page.tsx` | Staff & Onboarding, Attendance & Leaves, Salaries & Payroll Run, CPD & Exit Settlement |
| `/integrations` | Integrations Hub, Edge Agent & Regulatory Exports | `apps/web/src/app/integrations/page.tsx` | Biometric Edge, API Keys & Webhooks, KMS Credential Refs, Tally & UDISE+ Export |
| `/lms` | LMS, Quizzes, Live Classes &amp; Principal Dashboard | `apps/web/src/app/lms/page.tsx` | Courses & Resources, Assignments, Quizzes & Live Classes, Portfolios & Forum, English (Atkinson), తెలుగు (Noto Telugu), हिन्दी (Noto Devanagari) |
| `/login` | CampusOS Authentication & Onboarding | `apps/web/src/app/login/page.tsx` | No tab inventory supplied |
| `/migration` | Migration Studio & Tenant Exit Export | `apps/web/src/app/migration/page.tsx` | CSV / XLSX Import, Duplicate Merge & Data Quality, Tenant Exit Export, Import Jobs, Missing APAAR IDs, Student Merges, Exit Exports |
| `/operations` | Campus Operations, Library, Clinic & Facilities | `apps/web/src/app/operations/page.tsx` | Library, Hostel & Assets, Inventory & Visitors, Medical & Clinic, Canteen (Direct), Labs & Alumni |
| `/` | {t.appName} | `apps/web/src/app/page.tsx` | English (Atkinson), తెలుగు (Noto Telugu), हिन्दी (Noto Devanagari) |
| `/portal` | /portal | `apps/web/src/app/portal/page.tsx` | Apply Online, Track Application, My Children, Fee Ledger, DPDP Consents, Aarav Rao (Class 6B), Anvi Rao (Class 3A) |
| `/security` | Tenant Security & Hierarchy | `apps/web/src/app/security/page.tsx` | Hierarchy & Campuses, MFA & Sessions, Support Access Grants, Immutable Audit Trail |
| `/setup` | School Setup & Academic Structure | `apps/web/src/app/setup/page.tsx` | Academic Years & Profile, Grades & Sections, Buildings & Rooms, Subjects & Curriculum, Numbering & Policies |
| `/site` | {t.publicSiteTitle} | `apps/web/src/app/site/page.tsx` | English (Atkinson), తెలుగు (Noto Telugu), हिन्दी (Noto Devanagari) |
| `/status` | CampusOS Service Status | `apps/web/src/app/status/page.tsx` | No tab inventory supplied |
| `/students` | Student 360 & Lifecycle Management | `apps/web/src/app/students/page.tsx` | 360 Profile & Guardians, Health & Pastoral, DPDP Consents & Gate Pass, Transfers, Rollover & TC, Enrolled Students, Active Consents, Campus Transfers, Certificates Issued |
| `/super-admin` | CampusOS Platform Console | `apps/web/src/app/super-admin/page.tsx` | Organizations & Tenants, Plans & Entitlements, Consented Support Access, Organizations, Active Plans, Suspended, Open Incidents |
| `/transport` | Transport, Fleet Safety & Boarding Control | `apps/web/src/app/transport/page.tsx` | Fleet & Routes, Trips, GPS & Boarding, SOS & Incidents, Fuel & Maintenance |

## Screen composition rules
Every route should follow this hierarchy:
1. Breadcrumb + page title + one-sentence purpose.
2. Context selectors and primary action.
3. Route tabs if present in existing inventory.
4. Filter/search toolbar.
5. Primary work surface: table, board, schedule, cards, calendar or detail panel as appropriate.
6. Secondary insight/summary panel only when it helps the task.
7. Pagination and data freshness/sync metadata.

## Route-specific UI intent
- `/`: public marketing home, product value, modules, trust/security, pricing/CTA; not the authenticated dashboard.
- `/login`: sign-in, MFA, organization discovery/provisioning; clear account recovery and error states.
- `/site`: public school microsite, brandable per tenant, admissions CTA and verified public content only.
- `/portal`: authenticated portal entry and family/student context; keep public and authenticated states distinct.
- `/status`: service status and incident history with accessible status labels.
- `/design-system`: internal component catalogue and token preview; not a substitute for implemented components.
- `/erp`: role-aware operational dashboard inspired by the supplied visual concept.
- `/setup`: guided school/campus/academic-year configuration with progress and validation.
- `/admissions`: CRM pipeline, application review, assessment/waitlist, offers/conversion, duplicate queue.
- `/students`: searchable student directory and Student 360 with guardians, documents, lifecycle, consents and scoped sensitive panels.
- `/migration`: spreadsheet mapping wizard, sample preview, dry run, row-level errors, import confirmation, rollback/export.
- `/attendance`: class/session selection, fast roster marking, offline queue/sync/conflict resolution, timetable and leave.
- `/finance`: fee heads/structures/demands/collections/refunds/reconciliation/ledger; strong financial confirmation and audit references.
- `/exams`: curriculum, homework, question bank/CBT, marks, moderation, report cards and publication gates.
- `/communications`: template/provider setup, consent/DND/quiet hours, campaigns, dispatch and delivery logs.
- `/hr`: staff directory/onboarding, attendance/leaves, payroll run, claims, CPD and exit settlement.
- `/transport`: fleet/permits, routes/stops, trip monitoring, GPS/boarding, incident and SOS handling.
- `/operations`: library, hostel, inventory/assets, front office, visitors, clinic, canteen, facilities and alumni.
- `/lms`: courses, resources, assignments, quizzes, discussions, live sessions and portfolios.
- `/analytics`: BI dashboards, data quality, report builder, permission-aware safe AI queries, anomaly review.
- `/integrations`: provider connections, credentials references, API keys/webhooks, biometric edge, Tally and regulatory exports.
- `/compliance`: retention, legal holds, data-subject requests, KMS rotation, backup/DR evidence.
- `/billing`: plans, subscriptions, usage, GST invoices, domains/branding and support tickets.
- `/security`: users, sessions, MFA, roles/delegations, support access and audit events.
- `/super-admin`: platform-level tenant/plan/feature flag/incident operations; no default access to tenant student PII.
- `/portal` and `/site` must respect public-vs-authenticated boundaries and tenant branding.

## Dashboard composition (reference image)
Use a school header/context bar, greeting banner, five KPI cards, today's overview, student overview, quick actions, fees trend, attendance trend, recent activity and module shortcuts. Make each widget role-aware and API-backed. Do not hardcode sample numbers from the concept image.

## Responsive behavior
- >=1280: full side rail + 12-column layout.
- 768–1279: collapsible rail, 8-column layout, tables can horizontally scroll or switch to compact rows.
- <=767: mobile web uses compact top bar, bottom/overlay navigation, stacked cards, filter drawer and priority-first content. Native apps remain the preferred mobile experience.

## Data and permission wiring
- Use existing API client and typed contracts.
- Bind each action to the correct permission and scope.
- For a forbidden action, hide or disable it based on policy, but API must still enforce authorization.
- Never call an endpoint from the browser if the existing architecture requires a server-side operation.
- Use existing query/cache conventions found in source. Do not invent a second data layer.
