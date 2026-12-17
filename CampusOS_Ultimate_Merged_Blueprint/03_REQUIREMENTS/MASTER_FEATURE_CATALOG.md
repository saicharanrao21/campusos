# Master Feature Catalogue

Every feature must be split into stable IDs for screens, fields, actions, roles, APIs, DB, workflows, reports, notifications, integrations and tests. This is a scope catalogue, not a claim that the product is already implemented.

## 1. SaaS platform
Super-admin dashboard; organization/trust/society registration; organization→school→campus; tenant provisioning/domains; plans/entitlements/usage; trials/upgrades/downgrades/renewals/grace/suspension/reactivation; subscription invoices/GST/credit notes/refunds; metering; white-label; support/SLA/escalation; feature flags; incidents/status; platform audit; approved support access; export/offboarding/retention.

## 2. School setup and governance
School profile/affiliations; campuses/buildings/rooms/facilities; academic years/terms/calendars/holidays; classes/grades/sections/houses/streams; subjects/electives/curriculum; grading; custom fields/forms/workflows; numbering; roles/delegations/scope; configuration history; campus-specific policies and consolidated reports.

## 3. Admissions CRM
Enquiry capture (web/walk-in/phone/WhatsApp/referral/campaign); lead assignment/stages/tasks/reminders/SLA; attribution; configurable application forms; document checklists; entrance tests/interviews/rubrics; seat capacity/waitlist; offers/rejections/acceptance; deposits/refunds; duplicate detection; applicant portal; automated journeys; admission-to-student conversion with lineage.

## 4. Student and family
Student 360; identifiers/history/addresses; multiple guardians/custody/authorized pickup; siblings; previous school; documents/verification/expiry; restricted health/allergy/emergency records; purpose-specific consent/proof/withdrawal; discipline/pastoral records; support plans; houses/clubs; student QR ID/gate check-in; transfers; promotion/rollover; exit/TC/alumni; duplicate merge with preview/audit/rollback.

## 5. Academics and timetable
Configurable CBSE/CISCE/state/IB/Cambridge curricula; academic plans/units/outcomes; subject/teacher allocation; timetable builder/constraints/auto-generation/room allocation; substitutions; daily/period attendance; correction approval; leave/late/early/gate pass; homework/projects/submissions; digital resources; lesson plans; syllabus coverage; class diary; remedial/enrichment; calendar.

## 6. Assessment and exams
Exam schedules/rooms/invigilators; question bank/blueprints/difficulty/outcome mapping; CBT with autosave/attempt integrity; offline marks import; rubrics/competencies/formative assessment; grade scales/weightage/moderation; practical/oral/project; result calculation/approval/publish/correction history; report cards/transcripts; Holistic Progress Card; learning gaps; admit cards/seating; re-evaluation/supplementary.

## 7. Fees and finance
Fee heads/structures/student assignments; installments/demand and due dates/late fees; concessions/scholarships/sibling discounts/waivers; UPI/cards/netbanking through approved provider; cash/cheque/bank transfer; receipts/cancellations/refunds/credit notes; signed webhooks/idempotency/reconciliation; defaulter aging/payment plans; transport/hostel/activity fees; cashier shifts/cash close; ledger/journals/chart of accounts/cost centres; bank statement reconciliation; vendor bills/PO/expenses; budgets/variance; GST-ready exports subject to CA review; TallyPrime; campus-specific ledgers; transparent fee-lock rules and audited overrides; optional autopay/recurring mandates subject to provider support and consent.

## 8. HR and payroll
Staff directory/contracts/documents; recruitment/onboarding; departments/designations; shifts/biometric attendance/corrections; leave policies/balances/approvals; salary structures/payroll/payslips; statutory exports subject to expert review; loans/advances/claims; substitution/duty allocation; performance/CPD; exit/final settlement/access revocation; staff self-service.

## 9. Transport and safety
Vehicles/permits/insurance/fitness/maintenance; routes/stops/schedules/capacity/pricing; student allocation/authorized pickup; GPS devices/geofences/ETA/trip replay; driver/conductor/license/training; QR/RFID/biometric boarding; parent pickup/drop/delay alerts; trip checklists/SOS/incidents; route profitability/fuel/challans.

## 10. Operations
Library catalogue/copies/circulation/renewals/reservations/fines/barcode/RFID; hostel rooms/beds/allocation/attendance/visitors/incidents; inventory/stock/procurement/vendors/PO/GRN; fixed assets/maintenance/disposal; front office/calls/visitors/appointments; gate pass/pickup authorization; clinic/medication/emergency with strict access; canteen menu/wallet ledger/orders; labs/consumables/booking/safety; facilities/maintenance; alumni/events/donations.

## 11. Communication
SMS DLT; WhatsApp Business; email; FCM/APNs; in-app inbox/read/acknowledgement; role/segment targeting; scheduled/emergency broadcast; parent-teacher messaging; translation; delivery analytics/cost/retry/fallback; communication credit/usage ledger; quiet hours/frequency caps.

## 12. LMS and portals
Courses/class spaces; resources/video/files; assignments/rubrics/submissions/feedback; live classes; recorded lessons; moderated discussion; learning paths/quizzes; student portfolio; offline learning; parent/student/teacher/driver apps; principal/management dashboards; applicant portal; public school website; responsive web portal.

## 13. Mobile apps
Parent app: multiple children, attendance, fees, receipts, homework, results, calendar, transport, documents, notices, acknowledgement, communication.
Student app: timetable, assignments, resources, assessments, results, portfolio, announcements.
Teacher/staff app: timetable, attendance, offline queue, homework, marks, leave, class diary, substitutions, parent communication.
Driver app: trip checklist, route, boarding/alighting, authorized pickup, SOS, incidents and offline mode.
One Flutter monorepo, four app targets, shared packages and role-specific navigation.

## 14. Reports, analytics and AI
Report builder/saved filters/scheduled exports; attendance/admission/fee/academic/HR/transport/inventory/compliance; multi-campus dashboards; permission-filtered natural-language analytics; draft notices/lesson plans/rubrics; admission assistant with human handoff; support copilot grounded in approved KB; anomaly/data quality detection. No arbitrary SQL or autonomous high-impact mutations.

## 15. Security and integrations
RLS/ABAC; MFA/session/device revocation; encryption/KMS/key rotation; immutable audit; privacy notices/guardian authority/consent; retention/legal hold/export/erasure; backups/DR; rate limits; secure uploads; APIs/OAuth/webhooks; payments; bank imports; SMS/WhatsApp/email/push; maps/GPS; biometric agent; Tally; SSO; calendar/video; storage/PDF; UDISE+/board exports only against verified current specs.

## Deferred / gated capabilities
Face recognition, biometrics storing sensitive identifiers, AI risk scoring, autopay, stored-value wallet, marketplace split settlements, identity integrations and government APIs require legal/provider/necessity review and must not be treated as MVP defaults.
