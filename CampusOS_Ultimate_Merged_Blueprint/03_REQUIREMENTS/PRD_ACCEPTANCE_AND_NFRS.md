# PRD, Non-functional Requirements and Definition of Done

## Every requirement records
Stable ID; persona; outcome; priority; preconditions/data scope; primary/alternate flows; fields/validation; permission matrix; API/DB; events/notifications; failure/retry/recovery; audit; accessibility/responsive behavior; analytics; acceptance tests.

## P0 workflows
Identity/tenant hierarchy; school setup; admissions-to-enrolment; student/guardian canonical model; academic year/class/section; attendance; fee demand/collection/reconciliation; notification delivery logs; permissions; audit; import/export; backups/restore; support; monitoring; data migration and exit.

## UX and performance targets (validate, not promises)
- Class of 40 attendance marking under 30 seconds in controlled usability test.
- Parent fee payment in three deliberate steps where provider flow permits.
- Common list/detail navigation feels responsive under representative school data.
- API/page SLOs to be defined after pilot workload and load testing.
- Offline attendance writes survive app restart, reconcile deterministically and expose sync status.

## Definition of Done
UI loading/empty/error/success/denied states; server-side validation and authorization; DB constraints and RLS tests; audit/notification verification; unit/integration/contract/E2E tests; keyboard/screen-reader/contrast/zoom/touch; responsive/mobile; redacted logs/correlation IDs; docs/runbooks; feature flags/entitlements.

A page, route, table, build or unit test alone does not prove a feature.
