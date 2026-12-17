# Phased Implementation Plan — Dependency Ordered

0. Discovery, architecture, CI, design system, prototype, traceability.
1. Tenant hierarchy, identity, MFA, RBAC/ABAC, RLS, audit and provisioning.
2. SaaS commercial control plane: plans, entitlements, subscriptions, checkout abstraction, billing, usage, support.
3. School setup: academic year, calendar, grades, sections, subjects, roles, campuses.
4. Admissions CRM and applicant portal; full enquiry-to-enrolment.
5. Student 360/family, guardians, consent, documents, lifecycle, transfer, certificates.
6. Migration studio: CSV/XLSX mapping, dry run, row errors, duplicates, rollback, export/exit.
7. Attendance and timetable foundations; offline teacher workflow; SMS/push alert hooks.
8. Fees and finance: fee structures, collections, payment gateway sandbox, receipts, ledger, refunds, reconciliation.
9. Exams and academics: homework, lesson plans, question bank, CBT, marks, report cards, HPC.
10. Communication hub: SMS DLT, email, push, WhatsApp sandbox, delivery logs, fallback and usage.
11. HR, staff, leave and payroll.
12. Transport, GPS, driver app, boarding, incidents and SOS.
13. Library, hostel, inventory, procurement, assets, front office, visitors, clinic, canteen, labs, facilities, alumni.
14. LMS, public school website, portals and learning integrations.
15. Flutter Parent/Student/Teacher/Driver apps; offline sync, push, deep links and accessibility.
16. Windows biometric/Tally edge agent and hardware matrix.
17. Reporting, analytics, safe AI and anomaly detection.
18. Hardening: load, pen test, accessibility, backup/DR, legal review, pilot onboarding/support.
19. General availability: production rollout, app stores, SLAs, status page, customer success and sales/support operations.

Each phase has exact feature IDs, dependencies, E2E tests, security/accessibility gates and a report. Phase order can be adjusted only through a documented ADR with dependency and risk analysis.
