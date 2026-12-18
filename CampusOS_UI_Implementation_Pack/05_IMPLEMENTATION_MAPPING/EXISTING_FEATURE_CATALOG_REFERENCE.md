# CampusOS — Complete Features, Workflows, Integrations & Tests

## Summary Snapshot

- **Catalog Features (`CAT-001`..`CAT-155`, 155 total)**: **121** `VERIFIED_IMPLEMENTED`, **32** `PARTIAL`, **2** `GATED_EVALUATION`, **0** `NOT_STARTED`
- **End-to-End Workflows (`WFL-001`..`WFL-020`, 20 total)**: **15** `VERIFIED_IMPLEMENTED`, **5** `PARTIAL`, **0** `NOT_STARTED`
- **Test Verification Scenarios (`TST-001`..`TST-024`, 24 total)**: **24** `PASSED`
- **External Integrations (`INT-001`..`INT-010`, 10 total)**: Adapter interfaces & KMS refs implemented; **0/10** production vendor credentials verified locally.

## 1. All 155 Product Features (`TRACEABILITY_MATRIX.csv`)

| ID | Domain | Feature | Priority | Phase | Status | Evidence & Verification | Gap / External Dependency |
| --- | --- | --- | --- | ---: | --- | --- | --- |
| `CAT-001` | Platform | Super-admin overview | P1 | 2 | **VERIFIED_IMPLEMENTED** | GET /api/v1/super-admin/overview + /super-admin UI + platform-admin 403 negative test | NONE |
| `CAT-002` | Platform | Organization/trust setup | P1 | 2 | **VERIFIED_IMPLEMENTED** | register-org + PATCH /api/v1/saas/organization (GSTIN/billing profile) + /billing UI + E2E verified | NONE |
| `CAT-003` | Platform | School and campus hierarchy | P0 | 1 | **VERIFIED_IMPLEMENTED** | apps/api tenancy & auth + PostgreSQL 0001/0002 + /login & /security + Vitest/Playwright E2E | Campus-admin cross-campus academic setup in Phase 3 |
| `CAT-004` | Platform | Tenant provisioning/domains | P1 | 2 | **VERIFIED_IMPLEMENTED** | tenant_domains CRUD + DNS verification token + RLS + /billing E2E verified | Automated external DNS TXT query deferred to deployment env |
| `CAT-005` | Platform | Plans/entitlements | P0 | 2 | **VERIFIED_IMPLEMENTED** | plans seeded + SaasService.assertEntitlementForWrite + quota enforcement tested in TST-007 | NONE |
| `CAT-006` | Platform | Trial/renewal/grace/suspension | P1 | 2 | **VERIFIED_IMPLEMENTED** | Trial onboarding + activate/grace/suspend/reactivate state machine + write-lock w/ read intact verified in TST-007 | Payment gateway checkout hook connects Phase 8 |
| `CAT-007` | Platform | GST invoices/refunds | P1 | 2 | **VERIFIED_IMPLEMENTED** | saas_invoices & saas_credit_notes integer paise CGST/SGST/IGST + over-credit guard tested in TST-007 | CA tax sign-off & PDF export in Phase 8/18 |
| `CAT-008` | Platform | Usage metering | P1 | 2 | **VERIFIED_IMPLEMENTED** | usage_ledger PostgreSQL RLS table + GET/POST /api/v1/saas/usage | Automatic student/SMS emitters wire in Phases 5 & 10 |
| `CAT-009` | Platform | White-label | P1 | 2 | **VERIFIED_IMPLEMENTED** | branding_configs RLS table + GET/PUT /api/v1/saas/branding + /billing UI | Mobile theme override wiring in Phase 15 |
| `CAT-010` | Platform | Support/SLA | P1 | 2 | **VERIFIED_IMPLEMENTED** | support_tickets & ticket_comments RLS + SLA clock + /billing E2E verified | Email ticket alerts connect Phase 10 |
| `CAT-011` | Platform | Feature flags/status page | P1 | 2 | **VERIFIED_IMPLEMENTED** | feature_flags & incidents APIs + public /api/v1/status & /status UI + TST-007 incident test | NONE |
| `CAT-012` | Platform | Support access/audit | P1 | 1 | **VERIFIED_IMPLEMENTED** | support-access API + PostgreSQL RLS + /security UI + TST-006 negative/positive tests | Ticket module UI linkage in Phase 2 |
| `CAT-013` | School Setup | School profile/affiliations | P1 | 3 | **VERIFIED_IMPLEMENTED** | school_profiles RLS + PUT /api/v1/setup/school-profile + /setup UI | NONE |
| `CAT-014` | School Setup | Buildings/rooms/facilities | P1 | 3 | **VERIFIED_IMPLEMENTED** | buildings & rooms campus-scoped RLS + POST /setup/buildings & /rooms + TST-008 verified | NONE |
| `CAT-015` | School Setup | Academic years/terms | P1 | 3 | **VERIFIED_IMPLEMENTED** | academic_years/terms/holidays RLS + date checks + /setup E2E verified | Rollover action connects Phase 5 |
| `CAT-016` | School Setup | Grades/classes/sections | P1 | 3 | **VERIFIED_IMPLEMENTED** | grades/sections/houses + Campus A/B RLS isolation + /setup E2E verified | NONE |
| `CAT-017` | School Setup | Subjects/curriculum | P1 | 3 | **VERIFIED_IMPLEMENTED** | curriculum_frameworks & subjects RLS + /setup E2E verified | Outcome mastery rubric links Phase 9 |
| `CAT-018` | School Setup | Custom forms/workflows | P1 | 3 | **VERIFIED_IMPLEMENTED** | custom_forms & numbering_rules with sequence preview verified in TST-008 | Admissions form wiring Phase 4 |
| `CAT-019` | School Setup | Role scopes/delegations | P1 | 3 | **VERIFIED_IMPLEMENTED** | role_delegations RLS + zero privilege-escalation enforcement tested in TST-008 | NONE |
| `CAT-020` | School Setup | Multi-campus policies | P1 | 3 | **VERIFIED_IMPLEMENTED** | campus_policies campus-scoped RLS + cross-campus write block verified in TST-008 | NONE |
| `CAT-021` | Admissions | Enquiry capture | P0 | 4 | **VERIFIED_IMPLEMENTED** | enquiries & enquiry_sources RLS + Indian phone normalization + outbox event + TST-009/E2E verified | Live SMS/WhatsApp provider dispatch connects Phase 10 |
| `CAT-022` | Admissions | Lead assignment/follow-up | P1 | 4 | **VERIFIED_IMPLEMENTED** | assignEnquiry + logFollowup w/ SLA status (on_time/overdue) verified in TST-009 | Email/Push reminder dispatch connects Phase 10 |
| `CAT-023` | Admissions | Campaign attribution | P1 | 4 | **VERIFIED_IMPLEMENTED** | enquiry_sources + GET /api/v1/admissions/attribution-report conversion & cost-per-enrolment verified in TST-009 | NONE |
| `CAT-024` | Admissions | Online application | P0 | 4 | **VERIFIED_IMPLEMENTED** | applications draft/submit + custom forms + /admissions & /portal E2E verified | Live Razorpay INT-001 webhook wiring connects Phase 8 (sandbox receipt verified) |
| `CAT-025` | Admissions | Documents/checklist | P1 | 4 | **VERIFIED_IMPLEMENTED** | applicant_documents upload + SHA-256 checksum metadata + verify/reject w/ reason verified in TST-009 | NONE |
| `CAT-026` | Admissions | Assessment/interview | P1 | 4 | **VERIFIED_IMPLEMENTED** | admission_assessments schedule & 100-pt rubric scoring verified in TST-009 | SMS/email interview invites connect Phase 10 |
| `CAT-027` | Admissions | Capacity/waitlist | P1 | 4 | **VERIFIED_IMPLEMENTED** | Section seat locking + 409 full-capacity rejection + ordered waitlists & promotion verified in TST-009 | NONE |
| `CAT-028` | Admissions | Offer/acceptance | P1 | 4 | **VERIFIED_IMPLEMENTED** | offers issue/accept/decline + seat release + sandbox deposit receipt + /admissions E2E verified | Live gateway checkout & messaging dispatch connect Phases 8 & 10 |
| `CAT-029` | Admissions | Duplicate detection | P1 | 4 | **VERIFIED_IMPLEMENTED** | duplicate_candidates scoring (phone/email/child+DOB) + resolve link/ignore verified in TST-009 | NONE |
| `CAT-030` | Admissions | Applicant portal | P1 | 4 | **VERIFIED_IMPLEMENTED** | SECURITY DEFINER scoped public portal apply/track/pay/accept + /portal E2E & axe verified | Live INT-001/INT-004 credentials pending |
| `CAT-031` | Admissions | Admission conversion | P0 | 4 | **VERIFIED_IMPLEMENTED** | Atomic conversion + sequential admission_no + sibling guardian deduplication + 409 double-convert block verified in TST-009 | NONE |
| `CAT-032` | Students | Student 360 | P0 | 5 | **VERIFIED_IMPLEMENTED** | Student 360 profile + identifiers + addresses + cross-family tamper 403 verified in TST-010 & /students E2E | NONE |
| `CAT-033` | Students | Multiple guardians/custody/siblings | P0 | 5 | **VERIFIED_IMPLEMENTED** | Multi-guardian links + sibling discovery + authorized_pickups + guardian isolation verified in TST-010 | Live SMS/Email alerts connect Phase 10 |
| `CAT-034` | Students | Documents/verification | P1 | 5 | **VERIFIED_IMPLEMENTED** | student_documents SHA-256 checksum + expiry + verify/reject w/ reason & audit trail | NONE |
| `CAT-035` | Students | Health alerts | P1 | 5 | **VERIFIED_IMPLEMENTED** | health_records restricted to Nurse/Principal/linked Guardian; Teacher blocked 403 & omitted from 360 in TST-010 | Clinic visits workflow connects Phase 13 |
| `CAT-036` | Students | Purpose-based consent | P1 | 5 | **VERIFIED_IMPLEMENTED** | privacy_notices + consent_records SHA-256 evidence + withdrawal immediate 403 access revocation verified in TST-010 | NONE |
| `CAT-037` | Students | Discipline/support plans | P1 | 5 | **VERIFIED_IMPLEMENTED** | discipline_records & student_interventions w/ confidential safeguarding excluded from teachers verified in TST-010 | NONE |
| `CAT-038` | Students | QR ID/gate pass | P1 | 5 | **VERIFIED_IMPLEMENTED** | gate_passes QR token issue + exit verification + 409 anti-replay verified in TST-010 & E2E | Driver app mobile scan connects Phase 12/15 |
| `CAT-039` | Students | Transfers | P1 | 5 | **VERIFIED_IMPLEMENTED** | student_transfers bilateral campus-RLS approval + atomic campus migration verified in TST-010 | NONE |
| `CAT-040` | Students | Promotion/rollover | P1 | 5 | **VERIFIED_IMPLEMENTED** | promotion_batches dry-run -> commit -> timed undo restoring source AY/grade/section verified in TST-010 | NONE |
| `CAT-041` | Students | Exit/TC/alumni | P1 | 5 | **VERIFIED_IMPLEMENTED** | student_certificates dues check + sequential TC + alumni + public QR verify & revocation verified in TST-010 & E2E | NONE |
| `CAT-042` | Students | Merge/duplicate resolution | P1 | 6 | **VERIFIED_IMPLEMENTED** | student_merge_logs preview/commit/rollback w/ pre_merge_snapshot verified in TST-011 | NONE |
| `CAT-043` | Academics | Curriculum frameworks | P1 | 9 | **VERIFIED_IMPLEMENTED** | curriculum_outcomes mapped to curriculum_frameworks/grades/subjects & /exams UI verified in TST-015 & E2E | NONE |
| `CAT-044` | Academics | Lesson plans | P1 | 9 | **VERIFIED_IMPLEMENTED** | lesson_plans Teacher ABAC submission & Principal/Coordinator review approval verified in TST-015 | NONE |
| `CAT-045` | Academics | Subject allocation | P1 | 7 | **VERIFIED_IMPLEMENTED** | subject_allocations campus-scoped RLS + PUT /academics/allocations + Teacher section ABAC verified in TST-012 | NONE |
| `CAT-046` | Academics | Timetable/auto-generation | P1 | 7 | **VERIFIED_IMPLEMENTED** | timetable_periods & entries + clash-free auto-generation + 409 double-booking block verified in TST-012 | Push update dispatch connects Phase 10/15 |
| `CAT-047` | Academics | Substitution | P1 | 7 | **VERIFIED_IMPLEMENTED** | staff_substitutions w/ free-slot verification + outbox event verified in TST-012 | Push alert dispatch connects Phase 10 |
| `CAT-048` | Academics | Daily/period attendance | P0 | 7 | **VERIFIED_IMPLEMENTED** | attendance_sessions/records RLS + Teacher section ABAC 403 + absent alert outbox + /attendance UI verified in TST-012 & E2E | Live SMS/Push dispatch Phase 10; Flutter wired Phase 15 |
| `CAT-049` | Academics | Offline sync/conflict | P0 | 7 | **VERIFIED_IMPLEMENTED** | POST /academics/attendance/sync idempotent dedupe + zero server-correction overwrite + sync_conflicts resolution verified in TST-012 + Flutter test | NONE |
| `CAT-050` | Academics | Corrections/approval | P1 | 7 | **VERIFIED_IMPLEMENTED** | attendance_corrections workflow + Principal approval sets has_server_correction lock verified in TST-012 | NONE |
| `CAT-051` | Academics | Leave/late/early exit | P1 | 7 | **VERIFIED_IMPLEMENTED** | student_leaves Guardian/Staff request + Teacher/Principal review + outbox verified in TST-012 | Push alerts connect Phase 10 |
| `CAT-052` | Academics | Homework/assignments | P1 | 9 | **VERIFIED_IMPLEMENTED** | homework_assignments & homework_submissions publish/submit/grade workflow verified in TST-015 | Push notification connects Phase 10; LMS coursework Phase 14 |
| `CAT-053` | Academics | Syllabus coverage | P1 | 9 | **VERIFIED_IMPLEMENTED** | syllabus_progress logging with Teacher section/subject ABAC verified in TST-015 | NONE |
| `CAT-054` | Academics | Remedial/enrichment | P1 | 9 | **VERIFIED_IMPLEMENTED** | academic_interventions remedial/enrichment plans linked to curriculum outcomes verified in TST-015 | NONE |
| `CAT-055` | Exams | Exam scheduling | P1 |  and dated exam_schedules w/ room & max/pass marks verified in TST-015 & E2E | **VERIFIED_IMPLEMENTED** | exam_terms |  exams |
| `CAT-056` | Exams | Question bank/blueprints | P1 | 9 | **VERIFIED_IMPLEMENTED** | question_banks & taxonomy questions + deterministic blueprint paper generation verified in TST-015 | NONE |
| `CAT-057` | Exams | CBT | P1 | 9 | **VERIFIED_IMPLEMENTED** | cbt_attempts start/autosave/submit + auto-grading MCQ + post-submit/expiry 409 lock (TST-015) and LMS window-locked quizzes + Student ROLE-018 peer 403 block + /lms E2E verified (TST-020) | NONE |
| `CAT-058` | Exams | Offline marks entry | P1 | 9 | **VERIFIED_IMPLEMENTED** | marks_entries batch entry + strict ROLE-012 section/subject ABAC read/write 403 isolation verified in TST-015 & E2E | NONE |
| `CAT-059` | Exams | Rubrics/competencies | P1 | 9 | **VERIFIED_IMPLEMENTED** | exam_rubrics criteria/levels + marks_entries.rubric_scores verified in TST-015 | NONE |
| `CAT-060` | Exams | Moderation | P1 | 9 | **VERIFIED_IMPLEMENTED** | Grace/boost/pass-lift moderation + mandatory Principal approval gate blocking unapproved publish 409 verified in TST-015 | NONE |
| `CAT-061` | Exams | Report cards/transcripts | P1 |  and QR verify_exam_credential verified in TST-015 & E2E | **VERIFIED_IMPLEMENTED** | Approved report_cards publishing |  Parent portal published-only filter |
| `CAT-062` | Exams | HPC | P1 | 9 | **VERIFIED_IMPLEMENTED** | NEP 2020 Holistic Progress Card (hpc_nep2020) domains & 360 teacher/student/parent reflections verified in TST-015 & E2E | NONE |
| `CAT-063` | Exams | Admit cards/seating | P1 | 9 | **VERIFIED_IMPLEMENTED** | admit_cards section roll/seat generation & public QR verification verified in TST-015 & E2E | NONE |
| `CAT-064` | Exams | Re-evaluation | P1 | 9 | **VERIFIED_IMPLEMENTED** | marks_reevaluation_requests Parent appeal -> Coordinator/Principal decision updating marks & report card % verified in TST-015 & E2E | NONE |
| `CAT-065` | Finance | Fee structures/installments | P0 | 8 | **VERIFIED_IMPLEMENTED** | fee_heads/fee_structures/fee_installments/fee_invoices/fee_invoice_lines + /finance UI verified in TST-013 & E2E | NONE |
| `CAT-066` | Finance | Concessions/scholarships | P1 | 8 | **VERIFIED_IMPLEMENTED** | fee_concessions + POST /finance/invoices/:id/concessions + journal posting verified | NONE |
| `CAT-067` | Finance | UPI/payment gateway | P0 | 8 | **PARTIAL** | POST /finance/payment-intents checkout order + idempotent webhook capture verified in TST-013 | Live INT-001 UPI/gateway credentials connect Phase 16 |
| `CAT-068` | Finance | Razorpay Route split settlement evaluation | P1 | 8 | **GATED_EVALUATION** | evaluateComplianceGates().splitSettlement (enabled: false) explicitly blocks unverified split transfers per ADR-007 | Requires school KYC; legal review & Razorpay Route activation per ADR-007 |
| `CAT-069` | Finance | Cash/cheque/bank transfer | P1 | 8 | **VERIFIED_IMPLEMENTED** | cash_sessions open/close + cash/cheque/NEFT/RTGS collection w/ FOR UPDATE lock verified in TST-013 & E2E | NONE |
| `CAT-070` | Finance | Receipts/cancellations | P1 | 8 | **VERIFIED_IMPLEMENTED** | Sequential school receipt numbering + POST /finance/receipts/:id/cancel reversal journal verified | NONE |
| `CAT-071` | Finance | Refunds/credit notes | P1 | 8 | **VERIFIED_IMPLEMENTED** | fee_refunds approval + refund<=captured cap + append-only reversal journal verified in TST-014 & E2E | NONE |
| `CAT-072` | Finance | Signed webhook/idempotency | P1 | 8 | **VERIFIED_IMPLEMENTED** | HMAC-SHA256 signature + replay-window check + payment_webhook_events dedupe verified in TST-013 | NONE |
| `CAT-073` | Finance | Settlement reconciliation | P1 | 8 | **PARTIAL** | Gateway escrow/clearing accounting & UTR matching verified; settlement batch webhooks deferred to Phase 16 | Live INT-001 gateway settlement batch polling connects Phase 16 |
| `CAT-074` | Finance | Defaulter aging | P1 | 8 | **VERIFIED_IMPLEMENTED** | Aging buckets computed live in GET /finance/overview & /finance UI; reminder dispatch hooks Phase 10 | Live SMS/WhatsApp reminder delivery connects Phase 10 |
| `CAT-075` | Finance | Ledger/journals | P1 | 8 | **VERIFIED_IMPLEMENTED** | Append-only journal_entries/journal_lines w/ DB immutability trigger & GRANT SELECT/INSERT verified in TST-013/014 | NONE |
| `CAT-076` | Finance | Bank reconciliation | P1 | 8 | **VERIFIED_IMPLEMENTED** | bank_statement_lines import + UTR auto-matching verified in E2E | NONE |
| `CAT-077` | Finance | Expenses/vendors/PO | P1 | 8 | **VERIFIED_IMPLEMENTED** | vendors GSTIN + expenses GST/TDS + balanced AP/expense journal posting verified | NONE |
| `CAT-078` | Finance | TallyPrime | P1 | 8 | **PARTIAL** | GET /finance/tally-export balanced Tally XML ENVELOPE verified in E2E | Live Tally LAN/HTTP connector INT-008 connects Phase 16 |
| `CAT-079` | Finance | Autopay/mandates | P1 | 8 | **GATED_EVALUATION** | evaluateComplianceGates().autopayMandates (enabled: false) explicitly blocks mock NACH mandates per ADR-007 | Requires RBI/NPCI e-mandate registration & live gateway credentials per ADR-007 |
| `CAT-080` | HR | Staff directory/contracts | P1 | 11 | **VERIFIED_IMPLEMENTED** | hr_departments & employees contracts directory + /hr UI verified in TST-017 & E2E | NONE |
| `CAT-081` | HR | Recruitment/onboarding | P1 | 11 | **VERIFIED_IMPLEMENTED** | staff_onboarding_checklists w/ police verification & POCSO declaration activating staff verified in TST-017 & E2E | NONE |
| `CAT-082` | HR | Biometric attendance | P1 | 11 | **PARTIAL** | staff_attendance_logs + payroll-month 409 lock verified in TST-017 & E2E | Live ZKTeco/eSSL biometric edge agent INT-007 connects Phase 16 |
| `CAT-083` | HR | Leave/approvals | P1 | 11 | **PARTIAL** | hr_leave_types & staff_leave_requests w/ paid/LOP calculation & post-payroll 409 lock verified in TST-017 | Live push alerts INT-005 connect Phase 16 |
| `CAT-084` | HR | Payroll/payslips | P1 | 11 | **VERIFIED_IMPLEMENTED** | ROLE-011/010-exclusive salary visibility + idempotent PF/ESI/PT/TDS payroll runs + balanced journal posting verified in TST-017 & E2E | NONE |
| `CAT-085` | HR | Claims/advances | P1 | 11 | **VERIFIED_IMPLEMENTED** | staff_expense_claims approval & automated settlement inside payslips verified in TST-017 | NONE |
| `CAT-086` | HR | CPD/performance | P1 | 11 | **VERIFIED_IMPLEMENTED** | staff_cpd_records NEP 50h CPD training & appraisal tracking verified in TST-017 | NONE |
| `CAT-087` | HR | Exit/final settlement | P1 | 11 | **VERIFIED_IMPLEMENTED** | staff_exits full & final settlement + atomic membership & session revocation (revoke_employee_sessions) verified in TST-017 & E2E | NONE |
| `CAT-088` | Transport | Vehicles/permits | P1 | 12 | **VERIFIED_IMPLEMENTED** | vehicles permit & fitness expiry 409 guard at trip start + /transport UI verified in TST-018 & E2E | NONE |
| `CAT-089` | Transport | Routes/stops | P1 | Live Maps tiles INT-006 connect Phase 16 | **VERIFIED_IMPLEMENTED** | transport_routes |  ordered stops w/ integer microdegrees & capacity-enforced student_route_assignments verified in TST-018 & E2E |
| `CAT-090` | Transport | GPS tracking/ETA | P1 | 12 | **PARTIAL** | trip_gps_events Haversine ETA telemetry & Parent portal live feed verified in TST-018 & E2E | Live vendor GPS hardware polling INT-006 connects Phase 16 |
| `CAT-091` | Transport | Boarding/alighting | P1 | 12 | **VERIFIED_IMPLEMENTED** | Idempotent trip_boarding_events + authorized_pickups/student_guardians 403 block on unverified/wrong-student dropoff verified in TST-018 | NONE |
| `CAT-092` | Transport | Driver app | P1 |  and trip close API verified in TST-018 & E2E | **PARTIAL** | Pre-trip checklist |  Driver route ABAC 403 lock |
| `CAT-093` | Transport | Parent alerts | P1 | 12 | **PARTIAL** | transport.trip.started.v1 & transport.student.boarded/dropped.v1 outbox hooks + Parent portal timeline verified in TST-018 | Live SMS/Push dispatch INT-002/005 connects Phase 16 |
| `CAT-094` | Transport | SOS/incidents | P1 | 12 | **PARTIAL** | transport_incidents Driver ABAC & transport.sos_alert.triggered.v1 outbox verified in TST-018 & E2E | Live emergency SMS/Push broadcast connects Phase 16 |
| `CAT-095` | Transport | Maintenance/fuel | P1 | 12 | **VERIFIED_IMPLEMENTED** | vehicle_maintenance_logs fuel/service odometer & integer-paise cost tracking verified in TST-018 & E2E | NONE |
| `CAT-096` | Operations | Library | P1 | 13 | **VERIFIED_IMPLEMENTED** | library_books/library_copies/library_loans pessimistic FOR UPDATE barcode lock + concurrent 409 conflict & return unlock verified in TST-019 & /operations E2E | NONE |
| `CAT-097` | Operations | Hostel | P1 | 13 | **VERIFIED_IMPLEMENTED** | hostel_rooms & hostel_allocations bed capacity locking (409 on over-capacity) verified in TST-019 & E2E | NONE |
| `CAT-098` | Operations | Inventory/procurement | P1 | 13 | **VERIFIED_IMPLEMENTED** | inventory_items & stock_movements (grn_in/issue_out/adjustment with 409 insufficient stock guard) verified in TST-019 & E2E | NONE |
| `CAT-099` | Operations | Fixed assets | P1 |  purchaseCostPaise | **VERIFIED_IMPLEMENTED** | fixed_assets registry (tag |  category |
| `CAT-100` | Operations | Front office | P1 | 13 | **VERIFIED_IMPLEMENTED** | front_office_logs call/appointment/parcel intake verified via OperationsService | NONE |
| `CAT-101` | Operations | Visitors/gate pass | P1 | 13 | **VERIFIED_IMPLEMENTED** | visitor_passes check-in/badgeCode VIS-* issuance & checkout workflow verified in TST-019 & E2E | NONE |
| `CAT-102` | Operations | Clinic/health | P1 | 13 | **PARTIAL** | clinic_visits RBAC strictly restricted to Nurse (ROLE-016) & Principal (ROLE-006) hiding 403/redacted from Teacher (ROLE-012) in TST-019 | Live guardian SMS/push notify INT-002/005 connects Phase 16 |
| `CAT-103` | Operations | Canteen | P1 | 13 | **VERIFIED_IMPLEMENTED** | ADR-008 compliant direct cash/upi_direct/billed_monthly canteen_items & canteen_orders (zero prepaid wallet) verified in TST-019 & E2E | NONE |
| `CAT-104` | Operations | Labs | P1 | 13 | **VERIFIED_IMPLEMENTED** | facility_bookings science/computer lab safetyChecklistPassed 400 gate & slot collision 409 lock verified in TST-019 & E2E | NONE |
| `CAT-105` | Operations | Facilities | P1 | 13 | **VERIFIED_IMPLEMENTED** | Campus auditorium/sports_court slot booking & collision prevention verified in TST-019 & /operations UI | NONE |
| `CAT-106` | Operations | Alumni | P1 | 13 | **PARTIAL** | alumni_events cohort event scheduling verified in TST-019 & /operations UI | Live email broadcast INT-004 connects Phase 16 |
| `CAT-107` | Communication | SMS DLT | P1 | 10 | **PARTIAL** | DLT template ID validation (400 if missing) + sender header registry + sandbox SMS dispatch verified in TST-016 & E2E | Live MSG91/Kaleyra DLT credentials INT-002 connect Phase 16 |
| `CAT-108` | Communication | SMS delivery receipts/fallback | P1 | 10 | **PARTIAL** | POST /communication/webhooks/dlr + automatic SMS fallback on provider outage or failed DLR verified in TST-016 & E2E | Live provider DLR callbacks INT-002/005 connect Phase 16 |
| `CAT-109` | Communication | WhatsApp Business | P1 | 10 | **PARTIAL** | WhatsApp opt-in enforcement (notification_preferences) + unhealthy provider failover to SMS verified in TST-016 | Live Meta/Gupshup WhatsApp Cloud API INT-003 connects Phase 16 |
| `CAT-110` | Communication | Email | P1 | 10 | **PARTIAL** | Email suppression enforcement (email_suppressed -> suppressed status without wallet debit) verified in TST-016 | Live SES/SMTP credentials INT-004 connect Phase 16 |
| `CAT-111` | Communication | FCM/APNs push | P1 | 10 | **PARTIAL** | push_registrations device token storage + deepLinkPath dispatch + DLR SMS failover verified in TST-016 | Live FCM/APNs credentials INT-005 connect Phase 16; Flutter binding Phase 15 |
| `CAT-112` | Communication | In-app inbox/read receipt | P1 | 10 | **VERIFIED_IMPLEMENTED** | GET /communication/inbox + POST /inbox/:id/read & /ack verified in TST-016 | NONE |
| `CAT-113` | Communication | Parent-teacher messaging | P1 | 10 | **PARTIAL** | communication_threads + communication_thread_messages + escalation status verified in TST-016 | Live push alerts for thread replies INT-005 connect Phase 16 |
| `CAT-114` | Communication | Templates/segments | P1 | 10 | **PARTIAL** | Multilingual message_templates + communication_campaigns recipient batch dispatch verified in API | Live multi-vendor campaign gateway keys Phase 16 |
| `CAT-115` | Communication | Delivery analytics/retry | P1 | 10 | **VERIFIED_IMPLEMENTED** | Idempotency-key dedupe + 3x retry suppression on already-dispatched messages + delivery_attempts trace verified in TST-016 & E2E | NONE |
| `CAT-116` | Communication | Communication usage ledger | P1 | 10 | **VERIFIED_IMPLEMENTED** | communication_wallets & communication_usage_ledger integer-paise topup/debit verified in TST-016 & E2E | NONE |
| `CAT-117` | Communication | Quiet hours/frequency | P1 | NONE | **VERIFIED_IMPLEMENTED** | communication_policies quiet window deferral (21:00-07:00 IST) |  daily cap & emergency bypass verified in TST-016 & E2E |
| `CAT-118` | LMS & Apps | Courses/resources | P1 | 14 | **PARTIAL** | lms_courses/lms_units/lms_resources + moderated lms_discussions verified in TST-020 & /lms E2E | External Google Drive/Classroom sync INT-009 connects Phase 16 |
| `CAT-119` | LMS & Apps | Assignments/submissions | P1 | 14 | **VERIFIED_IMPLEMENTED** | lms_assignments/lms_submissions enforcing Student ROLE-018 peer 403 isolation & window/dueAt 409 lock verified in TST-020 & /lms E2E | NONE |
| `CAT-120` | LMS & Apps | Live/recorded classes | P1 | 14 | **PARTIAL** | lms_live_sessions scheduling & join/recording metadata verified in TST-020 & /lms UI | Live Meet/Zoom/Teams OAuth API INT-009 connects Phase 16 |
| `CAT-121` | LMS & Apps | Quizzes/portfolio | P1 | 14 | **VERIFIED_IMPLEMENTED** | lms_quizzes/lms_quiz_submissions window lock 409 + peer 403 isolation + lms_portfolios artifacts verified in TST-020 & /lms E2E | NONE |
| `CAT-122` | LMS & Apps | Parent app/multiple children | P1 |  Bus ETA | **PARTIAL** | Flutter parent_app multi-child switching |  INR dues |
| `CAT-123` | LMS & Apps | Student app | P1 |  window-locked disable & NEP HPC results verified in TST-021 | **PARTIAL** | Flutter student_app timetable |  assignment submit |
| `CAT-124` | LMS & Apps | Teacher/staff app | P1 | Live push notifications INT-005 connect Phase 16 | **PARTIAL** | Flutter teacher_app 40-student attendance <30s UX benchmark |  offline queue reconciliation w/ serverConflict & TalkBack Semantics verified in TST-021 |
| `CAT-125` | LMS & Apps | Driver app | P1 |  boarding verification & SOS verified in TST-021 | **PARTIAL** | Flutter driver_app safety pre-check trip lock |  GPS ping queue |
| `CAT-126` | LMS & Apps | Principal dashboard | P1 | 14 | **VERIFIED_IMPLEMENTED** | GET /api/v1/lms/principal-dashboard executive multi-domain Postgres aggregation & RBAC verified in TST-020 & /lms E2E | NONE |
| `CAT-127` | LMS & Apps | Applicant portal | P1 | 4 | **VERIFIED_IMPLEMENTED** | Public & applicant /portal submission + offer accept + sandbox deposit E2E verified | Live INT-001 credentials connect Phase 8 |
| `CAT-128` | LMS & Apps | Public website | P1 | 14 | **VERIFIED_IMPLEMENTED** | Public /site school microsite (GET /lms/public-site) & unauthenticated live enquiry creation (POST /lms/public-site/enquiry) verified in TST-020 & E2E | NONE |
| `CAT-129` | LMS & Apps | Telugu/Hindi/English localization | P1 | 15 | **VERIFIED_IMPLEMENTED** | Full en/te/hi Web localization + persisted users.preferred_locale (TST-020/E2E) + Flutter CampusOsStrings across all 4 mobile apps verified in TST-021 | NONE |
| `CAT-130` | Analytics & AI | Report builder | P1 | 17 | **VERIFIED_IMPLEMENTED** | Saved custom report builder across attendance/admissions/fees/academics/multi-campus verified in phase17.spec.ts & /analytics E2E | NONE |
| `CAT-131` | Analytics & AI | Attendance analytics | P1 | 17 | **VERIFIED_IMPLEMENTED** | Chronic absenteeism & daily attendance rollups verified in phase17.spec.ts & /analytics UI | NONE |
| `CAT-132` | Analytics & AI | Admissions funnel | P1 | 17 | **VERIFIED_IMPLEMENTED** | Enquiry -> application -> offer -> enrolment conversion funnel ChartWithTable verified in Phase 17 | NONE |
| `CAT-133` | Analytics & AI | Fee analytics | P1 | 17 | **VERIFIED_IMPLEMENTED** | Fee billed/collected/balanceDue/overdue analytics role-gated for finance & leadership in Phase 17 | NONE |
| `CAT-134` | Analytics & AI | Academic analytics | P1 | 17 | **VERIFIED_IMPLEMENTED** | Subject marks & pass-rate aggregations verified in analytics overview & semantic academic_performance queries | NONE |
| `CAT-135` | Analytics & AI | Multi-campus dashboard | P1 | 17 | **VERIFIED_IMPLEMENTED** | Cross-campus student/fee/attendance rollups with campus-scope ABAC block on AI comparison in Phase 17 | NONE |
| `CAT-136` | Analytics & AI | Permission-aware AI analytics | P1 |  and automatic PII column stripping in TST-023 | **VERIFIED_IMPLEMENTED** | Zero arbitrary SQL (ADR-010 400 reject + audit log) |  role-gated domains (403 on Teacher fee_collection) |
| `CAT-137` | Analytics & AI | Drafting assistant | P1 | 17 | **VERIFIED_IMPLEMENTED** | Multilingual (en/te/hi) lesson/circular/intervention drafts locked behind mandatory human approval gate (409 on double approve) in TST-023 | Live LLM generation adapter awaits API key |
| `CAT-138` | Analytics & AI | Anomaly detection | P1 | 17 | **VERIFIED_IMPLEMENTED** | Idempotent anomaly scan (fee_default_spike/attendance_drop/data_quality_gap) & audit-logged triage verified in phase17.spec.ts | NONE |
| `CAT-139` | Analytics & AI | Data quality | P1 | 17 | **VERIFIED_IMPLEMENTED** | Migration Studio fail-closed dry-run (TST-011) + Phase 17 BI APAAR/health/guardian completeness scorecard & anomaly alerts (TST-023) | NONE |
| `CAT-140` | Security & Integrations | Tenant RLS/ABAC | P0 | 1 | **VERIFIED_IMPLEMENTED** | PostgreSQL FORCE RLS + AuthSessionGuard + PermissionsGuard + TST-001/TST-005 negative header & cross-org tests | Class-level ABAC additions in Phase 3/7 |
| `CAT-141` | Security & Integrations | MFA/session/device | P0 | 1 | **VERIFIED_IMPLEMENTED** | scrypt auth + HS256 JWT + rotating SHA-256 refresh tokens + AES-GCM TOTP MFA + device/session revocation + /login & /security UI | Mobile biometric lock in Phase 15 |
| `CAT-142` | Security & Integrations | Encryption/KMS | P1 |  POST /compliance/kms/rotate live secret re-encryption & round-trip verification in TST-024 & E2E | **VERIFIED_IMPLEMENTED** | AES-256-GCM versioned envelope derivation |  kms:// validation |
| `CAT-143` | Security & Integrations | Immutable audit | P1 | 1 | **VERIFIED_IMPLEMENTED** | Append-only audit_events DB trigger + redacted diffs + GET /api/v1/audit/events + /security audit UI + E2E verified | CSV export in Phase 6 |
| `CAT-144` | Security & Integrations | DPDP privacy lifecycle | P1 |  DSR legal holds & DPDP cryptographic anonymization job w/ withdrawal & certificate verified in TST-010 & TST-024 | **VERIFIED_IMPLEMENTED** | privacy_notices |  consent_records |
| `CAT-145` | Security & Integrations | Retention/legal hold/erasure | P1 | NONE | **VERIFIED_IMPLEMENTED** | retention_policies |  legal_holds 409 block preserving PII -> release -> erasure_jobs certificate & suspended exit export verified in TST-011 & TST-024 |
| `CAT-146` | Security & Integrations | Backups/DR | P0 | 18 | **PARTIAL** | Timed PostgreSQL 18 pg_dump + isolated psql restore table/row/checksum DR drill (TST-024) + 14 operational runbooks & /compliance E2E verified | Cloud multi-region PITR/DNS failover & production tabletop drill await cloud provisioning |
| `CAT-147` | Security & Integrations | API/webhooks | P1 |  AES-GCM encrypted webhook_endpoints | **VERIFIED_IMPLEMENTED** | credential_refs (kms:// enforced) |  SHA-256 api_clients |
| `CAT-148` | Security & Integrations | Payment adapters | P1 | 8 | **PARTIAL** | Sandbox HMAC payment intent adapter + signed webhook capture/refund verified in TST-013/014 | Live INT-001 Razorpay/PayU/Cashfree merchant credentials connect Phase 16 |
| `CAT-149` | Security & Integrations | SMS/WhatsApp/email/push | P1 | 10 | **PARTIAL** | communication_providers failover router + unhealthy WhatsApp/Push to SMS fallback verified in TST-016 & E2E | Live INT-002..INT-005 credentials connect Phase 16 |
| `CAT-150` | Security & Integrations | Maps/GPS | P1 | 12 | **PARTIAL** | GPS microdegree ingestion + Haversine ETA telemetry API verified in TST-018 & E2E | Live Maps/AIS-140 GPS hardware bridge INT-006 connects Phase 16 |
| `CAT-151` | Security & Integrations | Biometric edge agent | P1 |  offline dedupe & apps/edge-agent C# worker source verified in TST-022 | **PARTIAL** | biometric_devices/biometric_punches HMAC pairing |  clock-drift 409 check |
| `CAT-152` | Security & Integrations | Tally bridge | P1 | 16 | **PARTIAL** | external_id_mappings + TallyPrime Voucher XML checksum bridge job verified in TST-022 & /integrations E2E | Live customer TallyPrime LAN HTTP bridge runtime check pending Tally host |
| `CAT-153` | Security & Integrations | UDISE/board exports | P1 | 16 | **PARTIAL** | UDISE+ XML & CBSE CSV schema validation/export w/ SHA-256 checksum & warning checks verified in TST-022 & E2E | Official board schema portal upload INT-010 requires school UDISE/affiliation credentials |
| `CAT-154` | Security & Integrations | Accessibility/WCAG | P1 | 18 | **VERIFIED_IMPLEMENTED** | Zero WCAG 2.2 AA axe-core violations across all 40 Playwright tests on every route + 48px touch targets + TalkBack/VoiceOver Semantics in Flutter apps (TST-021) | Manual screen-reader physical device validation recommended before store submission |
| `CAT-155` | Security & Integrations | Offline sync engine | P1 | 15 | **PARTIAL** | Flutter FileDurableQueueStore/MemoryDurableQueueStore (TST-021) + PostgreSQL attendance & biometric idempotent sync replay (TST-012/022) + IndexedDB web queue verified | Offline boarding/GPS mobile queue batch endpoint uses generic transport POST API |

## 2. All 20 Cross-Module Workflows (`WORKFLOW_MATRIX.csv`)

| ID | Workflow Name | Phases | Status | Primary Personas | Steps Summary | Verification IDs |
| --- | --- | --- | --- | --- | --- | --- |
| `WFL-001` | Tenant Onboarding & Provisioning | 1;2 | **VERIFIED_IMPLEMENTED** | ROLE-001;ROLE-002 | Signup -> org verification -> plan -> checkout -> tenant provision -> school setup | TST-001;TST-005;TST-007 |
| `WFL-002` | School Structure Setup | 3 | **PARTIAL** | ROLE-004;ROLE-005;ROLE-006;ROLE-007 | School setup -> campus -> academic year -> grades/sections -> subjects -> staff -> student import | TST-008 |
| `WFL-003` | Admissions to Enrolment | 4 | **VERIFIED_IMPLEMENTED** | ROLE-008;ROLE-009;ROLE-017 | Enquiry -> assignment -> follow-up -> application -> docs -> assessment -> offer -> acceptance -> payment -> enrolment | TST-009 |
| `WFL-004` | Migration Studio Import & Rollback | 6 | **VERIFIED_IMPLEMENTED** | ROLE-004;ROLE-008;ROLE-010 | Excel/CSV import -> map -> dry run -> row errors -> duplicate resolution -> approval -> commit -> reconciliation -> rollback | TST-011 |
| `WFL-005` | Guardian Consent & Privacy Lifecycle | 5 | **VERIFIED_IMPLEMENTED** | ROLE-004;ROLE-017 | Guardian invitation -> verified contact -> purpose-specific consent -> evidence -> withdrawal -> access revocation | TST-010 |
| `WFL-006` | Offline-Capable Attendance & Alerting | 7;15 | **VERIFIED_IMPLEMENTED** | ROLE-006;ROLE-012;ROLE-017 | Attendance -> offline queue -> restart -> sync -> dedupe -> conflict resolution -> parent alert/SMS fallback | TST-012 & TST-021 (API sync + Web /attendance + Flutter Teacher 40-student <30s offline benchmark verified; live INT-002/005 keys Phase 16) |
| `WFL-007` | Timetable & Substitution | 7 | **VERIFIED_IMPLEMENTED** | ROLE-006;ROLE-007;ROLE-012;ROLE-018 | Timetable change -> conflict detection -> approval -> teacher/student sync -> notification | TST-008;TST-012 |
| `WFL-008` | Assessment, Moderation & Result Publication | 9;14 | **VERIFIED_IMPLEMENTED** | ROLE-006;ROLE-007;ROLE-012;ROLE-017;ROLE-018 | Assessment -> question/rubric -> attempt/marks -> moderation -> approval -> publish -> correction | TST-015 & TST-020 (Exams/Moderation/HPC + LMS Courses/Assignments/Quizzes/Portfolios verified; external INT-009 Meet/Zoom Phase 16) |
| `WFL-009` | Fee Demand to Settlement Reconciliation | 8 | **VERIFIED_IMPLEMENTED** | ROLE-010;ROLE-017;ROLE-019 | Fee demand -> invoice -> payment intent -> signed callback -> idempotent ledger -> receipt -> settlement reconciliation | TST-013 (live INT-001/INT-010 keys Phase 16; CAT-068/CAT-079 gated ADR-007) |
| `WFL-010` | Fee Refund & Ledger Reversal | 8 | **VERIFIED_IMPLEMENTED** | ROLE-006;ROLE-010;ROLE-017 | Refund -> approval -> gateway refund -> ledger reversal -> receipt/notification | TST-014 |
| `WFL-011` | Staff Onboarding to Payroll & Exit | 11 | **PARTIAL** | ROLE-004;ROLE-011;ROLE-012 | Staff onboarding -> role -> attendance -> leave -> payroll -> payslip -> exit | TST-017 (End-to-end HR onboarding |
| `WFL-012` | Transport Trip & Safety | 12;15 | **VERIFIED_IMPLEMENTED** | ROLE-014;ROLE-015;ROLE-017 | Bus trip -> pre-check -> start -> GPS/boarding -> delay/SOS -> drop verification -> close | TST-018 & TST-021 (Vehicles/routes |
| `WFL-013` | Certificate Issuance & QR Verification | 5 | **VERIFIED_IMPLEMENTED** | ROLE-004;ROLE-006;ROLE-010;ROLE-017 | Certificate request -> policy/dues checks -> approval -> issue -> QR verify -> revoke/reissue | TST-010 |
| `WFL-014` | Inter-Campus Student Transfer | 5 | **VERIFIED_IMPLEMENTED** | ROLE-003;ROLE-004;ROLE-005;ROLE-017 | Transfer -> eligibility -> receiving campus approval -> consent/data scope -> transfer -> lineage | TST-008;TST-010 |
| `WFL-015` | Academic Rollover & Undo Window | 5 | **VERIFIED_IMPLEMENTED** | ROLE-004;ROLE-006;ROLE-007 | Academic rollover -> dry run -> conflict resolution -> commit -> undo window -> audit | TST-010 |
| `WFL-016` | Parent-Teacher Communication & Ack | 10 | **PARTIAL** | ROLE-012;ROLE-017 | Parent-teacher communication -> policy -> provider -> delivery/read/ack -> escalation | TST-016 (In-app inbox read/ack & escalated threads VERIFIED_IMPLEMENTED; live INT-003/005 push keys Phase 16) |
| `WFL-017` | Omnichannel Messaging & SMS Fallback | 10 | **PARTIAL** | ROLE-004;ROLE-010 | SMS/WhatsApp -> template validation -> provider route -> usage debit -> callback -> retry/fallback | TST-016 (DLT check |
| `WFL-018` | Support Ticket & Consented Access | 1;2 | **VERIFIED_IMPLEMENTED** | ROLE-001;ROLE-004;ROLE-020 | Support ticket -> triage -> scoped consented access -> resolution -> customer confirmation | TST-006;TST-007 |
| `WFL-019` | Tenant Offboarding, Retention & Erasure | 6;18 | **VERIFIED_IMPLEMENTED** | ROLE-001;ROLE-002;ROLE-019 | Tenant offboarding -> export -> retention/legal hold -> billing close -> deletion certificate | TST-011;TST-024 |
| `WFL-020` | Incident Response & Recovery | 18 | **PARTIAL** | ROLE-001;ROLE-019 | Incident -> detect -> severity -> contain -> communicate -> recover -> postmortem | TST-005;TST-024 (automated KMS rotation |

## 3. All 10 External Integrations (`INTEGRATION_MATRIX.csv`)

| ID | Category | Candidate Providers | Adapter Interface | Sandbox | Production Verified | Fallback Strategy | Blocked / Gated Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `INT-001` | Payments | Razorpay;Cashfree;PayU;PhonePe PG;BillDesk | `PaymentGatewayAdapter` | No (Adapter contract in Phase 0; sandbox in Phase 8) | No | Secondary payment gateway adapter | Razorpay Route split settlement requires legal/KYC/provider approval |
| `INT-002` | SMS DLT | MSG91;Gupshup;Route Mobile;ValueFirst | `SmsDltAdapter` | No (Sandbox in Phase 10) | No | Secondary SMS DLT aggregator | Requires TRAI DLT Entity/Header/Template IDs |
| `INT-003` | WhatsApp Business | Meta Cloud API;Gupshup;AiSensy;Interakt | `WhatsAppAdapter` | No (Sandbox in Phase 10) | No | SMS DLT fallback for critical messages | Opt-in + approved templates required; no unofficial Web automation |
| `INT-004` | Email | Amazon SES;SendGrid;Postmark (Mailpit dev) | `EmailAdapter` | No (Dev Mailpit Phase 0/10; provider sandbox Phase 10) | No | Secondary email provider | SPF/DKIM/DMARC & bounce suppression required |
| `INT-005` | Push Notifications | FCM;APNs | `PushAdapter` | No (Sandbox in Phase 10/15) | No | In-app inbox + critical SMS fallback | Device token lifecycle & notification preferences |
| `INT-006` | Maps & GPS | Google Maps;Mapbox;HERE;GPS OEM | `GeoTrackingAdapter` | No (Phase 12) | No | Alternate map provider / manual checkpoint mode | Retention & telemetry validation required |
| `INT-007` | Biometrics | ZKTeco;eSSL (validated models only) | `BiometricEdgeAdapter` | No (Phase 16) | No | QR/RFID/manual attendance fallback | Exact device model protocol validation required; no face recognition MVP |
| `INT-008` | Accounting | TallyPrime | `AccountingBridgeAdapter` | No (Phase 8/16) | No | CSV/XLSX chart-of-accounts export | Documented Tally interface only |
| `INT-009` | Learning & Video | Google Workspace;Microsoft 365;Meet;Teams;Zoom | `LmsExternalAdapter` | No (Phase 14) | No | Calendar ICS links & uploaded resources | Subject to customer licenses and OAuth scopes |
| `INT-010` | Government & Boards | UDISE+;CBSE/CISCE/State formats | `RegulatoryExportAdapter` | No (Phase 16) | No | Verified manual CSV/Excel export | Official current government/board schema required before activation |

## 4. All 24 Test Matrix Scenarios (`TEST_MATRIX.csv`)

| Test ID | Suite | Scenario | Type | Phase | Status | Execution Evidence |
| --- | --- | --- | --- | ---: | --- | --- |
| `TST-001` |  | Cross-organization query isolation via non-superuser app role and SET LOCAL context |  | 0 | **PASSED** |  |
| `TST-002` |  | Migration up and rollback SQL verification on clean PostgreSQL schema |  | 0 | **PASSED** |  |
| `TST-003` |  | WCAG 2.2 AA contrast touch targets keyboard nav and zero axe-core violations on Web shell |  | 0 | **PASSED** |  |
| `TST-004` |  | Flutter design tokens localization (en/te/hi) and 4 app targets compile & widget test |  | 0 | **PASSED** |  |
| `TST-005` |  | Revoked session or unverified client tenant header rejected across API guards |  | 1 | **PASSED** |  |
| `TST-006` |  | Support agent access blocked without ticket-bound approved consent window |  | 1 | **PASSED** |  |
| `TST-007` |  | Suspended tenant cannot mutate restricted write APIs while export remains audited |  | 2 | **PASSED** |  |
| `TST-008` |  | Academic year/campus isolation prevents Campus Admin A mutating Campus B sections |  | 3 | **PASSED** |  |
| `TST-009` |  | Enquiry to enrolment conversion creates canonical student + guardian lineage without duplicates |  | 4 | **PASSED** |  |
| `TST-010` |  | Parent cannot tamper student ID to view another family record; guardian consent withdrawal revokes access |  | 5 | **PASSED** |  |
| `TST-011` |  | Failed CSV/XLSX dry-run validation blocks partial commit and surfaces row-level errors |  | 6 | **PASSED** |  |
| `TST-012` |  | Offline queue survives app restart reconciles deterministically and never overwrites server corrections |  | 7 | **PASSED** |  |
| `TST-013` |  | Duplicate or unsigned payment webhook cannot double-post receipt; concurrent fee posting cannot duplicate receipt |  | 8 | **PASSED** |  |
| `TST-014` |  | Refund cannot exceed captured payment amount and generates reversal journal entry |  | 8 | **PASSED** |  |
| `TST-015` |  | Teacher cannot read unassigned class marks or publish unapproved moderated results |  | 9 | **PASSED** |  |
| `TST-016` |  | Retry loop cannot duplicate high-impact notification and respects quiet hours & SMS fallback |  | 10 | **PASSED** |  |
| `TST-017` |  | Payroll run locks attendance corrections and restricts salary visibility to HR Manager/Accountant |  | 11 | **PASSED** |  |
| `TST-018` |  | Driver cannot start trip or verify pickup outside assigned route and authorized guardian list |  | 12 | **PASSED** |  |
| `TST-019` |  | Nurse clinic record hidden from unassigned Teacher; library issue enforces copy availability lock |  | 13 | **PASSED** |  |
| `TST-020` |  | Student cannot submit assessment after window lock or view other student submissions |  | 14 | **PASSED** |  |
| `TST-021` |  | Parent multi-child switch and Teacher 40-student attendance <30s UX benchmark & TalkBack/VoiceOver semantics |  | 15 | **PASSED** |  |
| `TST-022` |  | Biometric punch deduplication clock-drift check and durable offline queue replay |  | 16 | **PASSED** |  |
| `TST-023` |  | AI semantic query rejects arbitrary SQL and strips unauthorized PII columns/rows |  | 17 | **PASSED** |  |
| `TST-024` |  | Erasure job blocked by active legal hold; timed backup restore matches RPO/RTO checksums |  | 18 | **PASSED** |  |
