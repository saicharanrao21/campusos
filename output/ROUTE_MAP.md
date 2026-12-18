# CampusOS — Complete Route Map

- **Next.js Web Routes**: **25** page routes (`apps/web/src/app/`)
- **REST API Endpoints**: **303** routes across **22** NestJS controllers (`/api/v1/*`)
- **Flutter Mobile Apps**: **4** apps (`GoRouter` routes & tabs)

## 1. Web Application Routes (25 Routes)

| # | Route | Source File | Title | Interactive Tabs (`AppShell` Navigation) |
| ---: | --- | --- | --- | --- |
| 1 | `/admissions` | `apps/web/src/app/admissions/page.tsx` | Admissions CRM & Enrolment | Enquiries & Attribution (`enquiries`) · Applications & Docs (`applications`) · Assessments & Waitlist (`capacity`) · Offers, Payments & Convert (`offers`) · Duplicate Queue (`duplicates`) |
| 2 | `/analytics` | `apps/web/src/app/analytics/page.tsx` | School Analytics, Custom Reports & Safe AI Assistant | BI & Data Quality (`dashboards`) · Report Builder (`reports`) · Safe AI Query (`ai_query`) · Drafts & Anomalies (`anomalies`) |
| 3 | `/attendance` | `apps/web/src/app/attendance/page.tsx` | Attendance, Timetable & Offline Sync | Attendance & Offline Queue (`attendance`) · Allocations & Timetable (`timetable`) · Corrections & Conflicts (`corrections`) · Student Leaves (`leaves`) · Students in Scope (`att-stu`) · Timetable Slots (`att-tt`) · Offline Queue Depth (`att-q`) · Sync Conflicts (`att-conf`) |
| 4 | `/billing` | `apps/web/src/app/billing/page.tsx` | Organization Billing & Support | Plan & Org Profile (`subscription`) · GST Invoices (`invoices`) · Domains & White-Label (`domains`) · Support Tickets (`support`) |
| 5 | `/communications` | `apps/web/src/app/communications/page.tsx` | Communication Hub, DLT & Failover Delivery | Templates, Providers & Credits (`templates`) · Dispatch & Campaigns (`dispatch`) · Quiet Hours & Opt-In (`policies`) · Delivery Logs & Failover (`logs`) |
| 6 | `/compliance` | `apps/web/src/app/compliance/page.tsx` | Security Hardening, DPDP Lifecycle, KMS & Disaster Recovery | Retention & Legal Holds (`privacy`) · KMS Key Rotation (`kms`) · Backup & DR Drills (`dr`) |
| 7 | `/design-system` | `apps/web/src/app/design-system/page.tsx` | CampusOS Design System & Accessibility Verification | Single-view / Form page |
| 8 | `/erp` | `apps/web/src/app/erp/page.tsx` | /erp | Karimnagar Main (`krm`) · Hyderabad East (`hyd`) · 2026–27 (Active) (`2026-27`) · 2025–26 (Archived) (`2025-26`) · English (`en`) · తెలుగు (`te`) · हिन्दी (`hi`) · Students (Sample) (`stu`) · Attendance today (`att`) · Fee collection (`fee`) · Admissions pipeline (`adm`) · Has overdue fees (`dues`) |
| 9 | `/exams` | `apps/web/src/app/exams/page.tsx` | Curriculum, Exams, CBT & NEP 2020 HPC | Curriculum & Homework (`curriculum`) · Exams, Banks & CBT (`exams`) · Marks & Moderation Gate (`moderation`) · Report Cards & HPC (`results`) |
| 10 | `/finance` | `apps/web/src/app/finance/page.tsx` | Fees, Receipts & Double-Entry Ledger | Fee Heads & Demands (`structures`) · Collections & Cash (`collections`) · Refunds & Approvals (`refunds`) · Journals, Bank & Tally (`ledger`) · Net Collected (`fin-col`) · Receivables Balance (`fin-due`) · Posted Journals (`fin-jrn`) · Split Settlement Gate (`fin-split`) |
| 11 | `/hr` | `apps/web/src/app/hr/page.tsx` | HR, Staff Attendance & Statutory Payroll | Staff & Onboarding (`directory`) · Attendance & Leaves (`attendance`) · Salaries & Payroll Run (`payroll`) · CPD & Exit Settlement (`cpd`) |
| 12 | `/integrations` | `apps/web/src/app/integrations/page.tsx` | Integrations Hub, Edge Agent & Regulatory Exports | Biometric Edge (`biometrics`) · API Keys & Webhooks (`webhooks`) · KMS Credential Refs (`kms`) · Tally & UDISE+ Export (`regulatory`) |
| 13 | `/lms` | `apps/web/src/app/lms/page.tsx` | LMS, Quizzes, Live Classes &amp; Principal Dashboard | Courses & Resources (`courses`) · Assignments (`assignments`) · Quizzes & Live Classes (`quizzes`) · Portfolios & Forum (`discussions`) · English (Atkinson) (`en`) · తెలుగు (Noto Telugu) (`te`) · हिन्दी (Noto Devanagari) (`hi`) |
| 14 | `/login` | `apps/web/src/app/login/page.tsx` | CampusOS Authentication & Onboarding | Single-view / Form page |
| 15 | `/migration` | `apps/web/src/app/migration/page.tsx` | Migration Studio & Tenant Exit Export | CSV / XLSX Import (`import`) · Duplicate Merge & Data Quality (`merge`) · Tenant Exit Export (`export`) · Import Jobs (`mig-jobs`) · Missing APAAR IDs (`mig-dq-apaar`) · Student Merges (`mig-merges`) · Exit Exports (`mig-exp`) |
| 16 | `/operations` | `apps/web/src/app/operations/page.tsx` | Campus Operations, Library, Clinic & Facilities | Library (`library`) · Hostel & Assets (`hostel`) · Inventory & Visitors (`inventory`) · Medical & Clinic (`clinic`) · Canteen (Direct) (`canteen`) · Labs & Alumni (`facilities`) |
| 17 | `/` | `apps/web/src/app/page.tsx` | {t.appName} | English (Atkinson) (`en`) · తెలుగు (Noto Telugu) (`te`) · हिन्दी (Noto Devanagari) (`hi`) |
| 18 | `/portal` | `apps/web/src/app/portal/page.tsx` | /portal | Apply Online (`apply`) · Track Application (`track`) · My Children (`family`) · Fee Ledger (`fees`) · DPDP Consents (`consents`) · Aarav Rao (Class 6B) (`aarav`) · Anvi Rao (Class 3A) (`anvi`) |
| 19 | `/security` | `apps/web/src/app/security/page.tsx` | Tenant Security & Hierarchy | Hierarchy & Campuses (`hierarchy`) · MFA & Sessions (`mfa`) · Support Access Grants (`support`) · Immutable Audit Trail (`audit`) |
| 20 | `/setup` | `apps/web/src/app/setup/page.tsx` | School Setup & Academic Structure | Academic Years & Profile (`calendar`) · Grades & Sections (`classes`) · Buildings & Rooms (`facilities`) · Subjects & Curriculum (`subjects`) · Numbering & Policies (`policies`) |
| 21 | `/site` | `apps/web/src/app/site/page.tsx` | {t.publicSiteTitle} | English (Atkinson) (`en`) · తెలుగు (Noto Telugu) (`te`) · हिन्दी (Noto Devanagari) (`hi`) |
| 22 | `/status` | `apps/web/src/app/status/page.tsx` | CampusOS Service Status | Single-view / Form page |
| 23 | `/students` | `apps/web/src/app/students/page.tsx` | Student 360 & Lifecycle Management | 360 Profile & Guardians (`profile`) · Health & Pastoral (`health`) · DPDP Consents & Gate Pass (`privacy`) · Transfers, Rollover & TC (`lifecycle`) · Enrolled Students (`stu-total`) · Active Consents (`stu-consents`) · Campus Transfers (`stu-trf`) · Certificates Issued (`stu-certs`) |
| 24 | `/super-admin` | `apps/web/src/app/super-admin/page.tsx` | CampusOS Platform Console | Organizations & Tenants (`tenants`) · Plans & Entitlements (`plans`) · Consented Support Access (`security`) · Organizations (`orgs`) · Active Plans (`act`) · Suspended (`sus`) · Open Incidents (`inc`) |
| 25 | `/transport` | `apps/web/src/app/transport/page.tsx` | Transport, Fleet Safety & Boarding Control | Fleet & Routes (`fleet`) · Trips, GPS & Boarding (`trips`) · SOS & Incidents (`incidents`) · Fuel & Maintenance (`maintenance`) |

## 2. Flutter Mobile Apps & Edge Agent

### Mobile Targets (`mobile/apps/`)
- **`parent_app`** (`mobile/apps/parent_app/lib/main.dart`): `GoRouter` routes `/` and `/child/:childId`; tabs `Overview`, `Transport ETA`, `Consents & Notices`; multi-child switcher & TalkBack Semantics.
- **`student_app`** (`mobile/apps/student_app/lib/main.dart`): `GoRouter` route `/`; tabs `Timetable`, `Homework & Assignments` (window-lock enforced), `Results & NEP 2020 HPC`.
- **`teacher_app`** (`mobile/apps/teacher_app/lib/main.dart`): `GoRouter` route `/`; tabs `Attendance (40 students <30s benchmark + offline queue)`, `Timetable`, `Marks Entry`.
- **`driver_app`** (`mobile/apps/driver_app/lib/main.dart`): `GoRouter` route `/`; tabs `Safety Pre-Check & Trip`, `Board Students & Guardian Handoff + SOS`.
- **Shared Mobile Deep Links** (`mobile/packages/campusos_core` `resolveCampusOsDeepLinkPath`): maps `attendance`, `fees`, `transport`, `lms` notifications directly to target routes.

### Edge Agent (`apps/edge-agent/`)
- `.NET 10` Windows Worker Service (`CampusOsEdgeAgent.csproj`, `Program.cs`) syncing ZKTeco/eSSL punches via signed `POST /api/v1/integrations/edge-agent/punches` (`x-device-token`, `x-device-signature`).

## 3. Complete Backend REST API Endpoints (303 Endpoints)

### `academics/academics.controller.ts` (13 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/academics/overview` | `overview` | `academics:attendance:mark,academics:timetable:manage,academics:attendance:correct_approve,` |
| `PUT` | `/api/v1/academics/allocations` | `upsertAllocation` | `academics:timetable:manage` |
| `PUT` | `/api/v1/academics/timetable/periods` | `upsertPeriod` | `academics:timetable:manage` |
| `POST` | `/api/v1/academics/timetable/entries` | `createEntry` | `academics:timetable:manage` |
| `POST` | `/api/v1/academics/timetable/auto-generate` | `autoGenerate` | `academics:timetable:manage` |
| `POST` | `/api/v1/academics/substitutions` | `createSubstitution` | `academics:timetable:manage` |
| `POST` | `/api/v1/academics/attendance/submit` | `submitAttendance` | `academics:attendance:mark` |
| `POST` | `/api/v1/academics/attendance/sync` | `syncOffline` | `academics:attendance:mark` |
| `POST` | `/api/v1/academics/sync-conflicts/:id/resolve` | `resolveConflict` | `academics:attendance:correct_approve` |
| `POST` | `/api/v1/academics/attendance/records/:recordId/corrections` | `requestCorrection` | `academics:attendance:mark,academics:attendance:correct_approve` |
| `POST` | `/api/v1/academics/attendance/corrections/:id/review` | `reviewCorrection` | `academics:attendance:correct_approve` |
| `POST` | `/api/v1/academics/leaves` | `createLeave` | `family:leave:request,academics:attendance:mark,academics:leave:approve` |
| `POST` | `/api/v1/academics/leaves/:id/review` | `reviewLeave` | `academics:leave:approve` |

### `admissions/admissions.controller.ts` (27 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admissions/overview` | `overview` | `admissions:manage,admissions:assess,admissions:offer,admissions:report:read` |
| `GET` | `/api/v1/admissions/attribution-report` | `attributionReport` | `admissions:manage,admissions:report:read` |
| `POST` | `/api/v1/admissions/sources` | `createSource` | `admissions:manage` |
| `POST` | `/api/v1/admissions/enquiries` | `createEnquiry` | `admissions:manage` |
| `POST` | `/api/v1/admissions/enquiries/:id/assign` | `assignEnquiry` | `admissions:manage` |
| `POST` | `/api/v1/admissions/enquiries/:id/followups` | `logFollowup` | `admissions:manage` |
| `POST` | `/api/v1/admissions/applications` | `createApplication` | `admissions:manage` |
| `POST` | `/api/v1/admissions/applications/:id/submit` | `submitApplication` | `admissions:manage` |
| `POST` | `/api/v1/admissions/applications/:id/documents` | `uploadDocument` | `admissions:manage` |
| `POST` | `/api/v1/admissions/documents/:id/verify` | `verifyDocument` | `admissions:manage` |
| `POST` | `/api/v1/admissions/applications/:id/assessments` | `scheduleAssessment` | `admissions:assess` |
| `POST` | `/api/v1/admissions/assessments/:id/score` | `scoreAssessment` | `admissions:assess` |
| `POST` | `/api/v1/admissions/waitlists` | `addToWaitlist` | `admissions:waitlist` |
| `POST` | `/api/v1/admissions/waitlists/:id/promote` | `promoteFromWaitlist` | `admissions:waitlist` |
| `POST` | `/api/v1/admissions/applications/:id/offers` | `issueOffer` | `admissions:offer` |
| `POST` | `/api/v1/admissions/offers/:id/respond` | `respondOffer` | `admissions:offer` |
| `POST` | `/api/v1/admissions/applications/:id/payment-intents` | `createPaymentIntent` | `admissions:manage,admissions:offer,family:fees:pay` |
| `POST` | `/api/v1/admissions/payments/:id/capture-sandbox` | `captureSandboxPayment` | `admissions:manage,admissions:offer,family:fees:pay` |
| `POST` | `/api/v1/admissions/duplicates/:id/resolve` | `resolveDuplicate` | `admissions:manage,admissions:convert` |
| `POST` | `/api/v1/admissions/applications/:id/convert` | `convertApplication` | `admissions:convert` |
| `GET` | `/api/v1/admissions/portal/catalog` | `publicCatalog` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/admissions/portal/apply` | `publicApply` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/admissions/portal/applications/:id/documents` | `publicUploadDocument` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/admissions/portal/track` | `publicTrack` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/admissions/portal/offers/:id/respond` | `publicRespondOffer` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/admissions/portal/applications/:id/payment-intents` | `publicCreatePaymentIntent` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/admissions/portal/payments/:id/capture-sandbox` | `publicCaptureSandboxPayment` | Public (`@AllowPublic`) |

### `analytics/analytics.controller.ts` (8 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/analytics/overview` | `overview` | `analytics:read,analytics:ai:query,analytics:ai:draft` |
| `POST` | `/api/v1/analytics/saved-reports` | `createSavedReport` | `analytics:reports:build` |
| `POST` | `/api/v1/analytics/saved-reports/:id/run` | `runSavedReport` | `analytics:reports:build` |
| `POST` | `/api/v1/analytics/ai-semantic-query` | `aiSemanticQuery` | `analytics:ai:query` |
| `POST` | `/api/v1/analytics/ai-drafts` | `createAiDraft` | `analytics:ai:draft` |
| `POST` | `/api/v1/analytics/ai-drafts/:id/approve` | `approveAiDraft` | `analytics:ai:draft` |
| `POST` | `/api/v1/analytics/anomalies/scan` | `scanAnomalies` | `analytics:anomalies:manage` |
| `POST` | `/api/v1/analytics/anomalies/:id/triage` | `triageAnomaly` | `analytics:anomalies:manage` |

### `communication/communication.controller.ts` (16 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/communication/overview` | `overview` | `communication:send,communication:policy:manage,communication:ledger:read,communication:thread:send,` |
| `PUT` | `/api/v1/communication/providers` | `upsertProvider` | `communication:policy:manage` |
| `POST` | `/api/v1/communication/templates` | `createTemplate` | `communication:policy:manage,communication:send` |
| `PUT` | `/api/v1/communication/policies` | `upsertPolicy` | `communication:policy:manage` |
| `PUT` | `/api/v1/communication/preferences` | `updatePref` | `communication:policy:manage,communication:send,communication:inbox:read` |
| `POST` | `/api/v1/communication/wallet/topup` | `topupWallet` | `communication:policy:manage,finance:ledger:post` |
| `POST` | `/api/v1/communication/dispatch` | `dispatch` | `communication:send` |
| `POST` | `/api/v1/communication/campaigns` | `campaign` | `communication:policy:manage,communication:send` |
| `POST` | `/api/v1/communication/messages/:id/retry` | `retry` | `communication:policy:manage,communication:send` |
| `POST` | `/api/v1/communication/webhooks/dlr` | `dlrWebhook` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/communication/push-devices` | `registerDevice` | `communication:inbox:read,family:children:read,student:self:read` |
| `GET` | `/api/v1/communication/inbox` | `inbox` | `communication:inbox:read,family:children:read,student:self:read` |
| `POST` | `/api/v1/communication/inbox/:id/read` | `markRead` | `communication:inbox:read,family:children:read,student:self:read` |
| `POST` | `/api/v1/communication/inbox/:id/ack` | `acknowledge` | `communication:inbox:read,family:children:read,student:self:read` |
| `POST` | `/api/v1/communication/threads` | `createThread` | `communication:thread:send,communication:send` |
| `POST` | `/api/v1/communication/threads/:id/messages` | `postThreadMessage` | `communication:thread:send,communication:send` |

### `compliance/audit.controller.ts` (1 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/audit/events` | `listAuditEvents` | `audit:read` |

### `compliance/compliance.controller.ts` (7 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/compliance/overview` | `overview` | `privacy:legal_hold:manage,privacy:erasure:execute,kms:keys:rotate,ops:dr:run,audit:read,` |
| `PUT` | `/api/v1/compliance/retention-policies` | `upsertRetentionPolicy` | `privacy:legal_hold:manage` |
| `POST` | `/api/v1/compliance/legal-holds` | `placeLegalHold` | `privacy:legal_hold:manage` |
| `POST` | `/api/v1/compliance/legal-holds/:id/release` | `releaseLegalHold` | `privacy:legal_hold:manage` |
| `POST` | `/api/v1/compliance/erasure-jobs` | `executeErasure` | `privacy:erasure:execute` |
| `POST` | `/api/v1/compliance/kms/rotate` | `rotateKmsKey` | `kms:keys:rotate` |
| `POST` | `/api/v1/compliance/dr-drills` | `runDrDrill` | `ops:dr:run` |

### `exams/exams.controller.ts` (30 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/exams/overview` | `overview` | `academics:curriculum:manage,academics:lesson:manage,exams:schedule:manage,exams:marks:entry,exams:publish,` |
| `GET` | `/api/v1/exams/portal` | `portalView` | `family:academics:read,student:academics:read,family:children:read` |
| `GET` | `/api/v1/exams/verify/:token` | `verifyCredential` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/exams/curriculum/outcomes` | `createOutcome` | `academics:curriculum:manage` |
| `POST` | `/api/v1/exams/lesson-plans` | `createLessonPlan` | `academics:lesson:manage` |
| `POST` | `/api/v1/exams/lesson-plans/:id/review` | `reviewLessonPlan` | `academics:curriculum:manage` |
| `POST` | `/api/v1/exams/homework` | `createHomework` | `academics:lesson:manage` |
| `POST` | `/api/v1/exams/homework/:id/submit` | `submitHomework` | `student:homework:submit,family:academics:read,academics:lesson:manage` |
| `POST` | `/api/v1/exams/homework/submissions/:id/grade` | `gradeHomework` | `academics:lesson:manage` |
| `POST` | `/api/v1/exams/syllabus-progress` | `logSyllabus` | `academics:lesson:manage` |
| `POST` | `/api/v1/exams/interventions` | `createIntervention` | `academics:lesson:manage` |
| `POST` | `/api/v1/exams/interventions/:id` | `updateIntervention` | `academics:lesson:manage` |
| `POST` | `/api/v1/exams/terms` | `createTerm` | `exams:schedule:manage` |
| `POST` | `/api/v1/exams` | `createExam` | `exams:schedule:manage` |
| `POST` | `/api/v1/exams/schedules` | `createSchedule` | `exams:schedule:manage` |
| `POST` | `/api/v1/exams/question-banks` | `createBank` | `exams:schedule:manage,academics:lesson:manage` |
| `POST` | `/api/v1/exams/question-banks/:id/questions` | `addQuestion` | `exams:schedule:manage,academics:lesson:manage` |
| `POST` | `/api/v1/exams/question-banks/:id/generate-blueprint` | `generateBlueprint` | `exams:schedule:manage,academics:lesson:manage` |
| `POST` | `/api/v1/exams/rubrics` | `createRubric` | `exams:schedule:manage,academics:lesson:manage` |
| `POST` | `/api/v1/exams/cbt/start` | `startCbt` | `exams:cbt:attempt,exams:schedule:manage` |
| `POST` | `/api/v1/exams/cbt/:attemptId/autosave` | `autosaveCbt` | `exams:cbt:attempt,exams:schedule:manage` |
| `POST` | `/api/v1/exams/cbt/:attemptId/submit` | `submitCbt` | `exams:cbt:attempt,exams:schedule:manage` |
| `GET` | `/api/v1/exams/marks` | `getMarks` | `exams:marks:entry,exams:publish,exams:schedule:manage` |
| `POST` | `/api/v1/exams/marks` | `upsertMarks` | `exams:marks:entry` |
| `POST` | `/api/v1/exams/:id/moderation` | `applyModeration` | `exams:schedule:manage,exams:publish` |
| `POST` | `/api/v1/exams/:id/moderation/approve` | `approveModeration` | `exams:publish` |
| `POST` | `/api/v1/exams/:id/publish` | `publishExam` | `exams:publish` |
| `POST` | `/api/v1/exams/admit-cards/issue` | `issueAdmitCards` | `exams:schedule:manage` |
| `POST` | `/api/v1/exams/reevaluations` | `requestReevaluation` | `family:academics:read,student:academics:read,exams:schedule:manage` |
| `POST` | `/api/v1/exams/reevaluations/:id/decide` | `decideReevaluation` | `exams:publish` |

### `finance/finance.controller.ts` (18 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/finance/overview` | `overview` | `finance:ledger:read,finance:collection:record,finance:structures:manage,family:fees:pay,` |
| `POST` | `/api/v1/finance/fee-heads` | `createFeeHead` | `finance:structures:manage` |
| `POST` | `/api/v1/finance/fee-structures` | `createFeeStructure` | `finance:structures:manage` |
| `POST` | `/api/v1/finance/demands` | `generateDemands` | `finance:structures:manage` |
| `POST` | `/api/v1/finance/invoices/:id/concessions` | `applyConcession` | `finance:structures:manage` |
| `POST` | `/api/v1/finance/collections` | `recordCollection` | `finance:collection:record` |
| `POST` | `/api/v1/finance/payment-intents` | `initiatePaymentIntent` | `family:fees:pay,finance:collection:record` |
| `POST` | `/api/v1/finance/webhooks/sandbox-razorpay` | `signedWebhook` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/finance/receipts/:id/cancel` | `cancelReceipt` | `finance:collection:record` |
| `POST` | `/api/v1/finance/refunds` | `requestRefund` | `finance:collection:record` |
| `POST` | `/api/v1/finance/refunds/:id/review` | `reviewRefund` | `finance:refund:approve` |
| `POST` | `/api/v1/finance/cash-sessions/open` | `openCashSession` | `finance:collection:record` |
| `POST` | `/api/v1/finance/cash-sessions/:id/close` | `closeCashSession` | `finance:collection:record` |
| `POST` | `/api/v1/finance/bank-reconciliation` | `importBankStatement` | `finance:ledger:post` |
| `POST` | `/api/v1/finance/vendors` | `createVendor` | `finance:ledger:post` |
| `POST` | `/api/v1/finance/expenses` | `createExpense` | `finance:ledger:post` |
| `POST` | `/api/v1/finance/journals` | `postJournal` | `finance:ledger:post` |
| `GET` | `/api/v1/finance/tally-export` | `exportTally` | `finance:ledger:read` |

### `health/health.controller.ts` (3 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | `health` | Public (`@AllowPublic`) |
| `GET` | `/api/v1/ready` | `ready` | Public (`@AllowPublic`) |
| `GET` | `/api/v1/metrics` | `metrics` | Public (`@AllowPublic`) |

### `hr/hr.controller.ts` (17 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/hr/overview` | `overview` | `hr:staff:manage,hr:attendance:manage,hr:salary:read,hr:payroll:run,hr:self:read,` |
| `POST` | `/api/v1/hr/departments` | `createDepartment` | `hr:staff:manage` |
| `POST` | `/api/v1/hr/employees` | `createEmployee` | `hr:staff:manage` |
| `POST` | `/api/v1/hr/employees/:id/onboarding` | `completeOnboarding` | `hr:staff:manage` |
| `POST` | `/api/v1/hr/attendance` | `recordAttendance` | `hr:attendance:manage` |
| `POST` | `/api/v1/hr/leave-types` | `createLeaveType` | `hr:staff:manage` |
| `POST` | `/api/v1/hr/leaves` | `requestLeave` | `hr:self:read,hr:leave:approve,hr:staff:manage` |
| `POST` | `/api/v1/hr/leaves/:id/review` | `reviewLeave` | `hr:leave:approve` |
| `GET` | `/api/v1/hr/salaries` | `listSalaries` | `hr:salary:read,hr:payroll:run` |
| `POST` | `/api/v1/hr/salaries` | `upsertSalary` | `hr:salary:read,hr:payroll:run` |
| `GET` | `/api/v1/hr/payroll/runs` | `listPayrollRuns` | `hr:salary:read,hr:payroll:run` |
| `POST` | `/api/v1/hr/payroll/run` | `runPayroll` | `hr:payroll:run` |
| `GET` | `/api/v1/hr/my-payslips` | `myPayslips` | `hr:self:read` |
| `POST` | `/api/v1/hr/claims` | `createClaim` | `hr:self:read,hr:staff:manage` |
| `POST` | `/api/v1/hr/claims/:id/review` | `reviewClaim` | `hr:salary:read,hr:payroll:run,hr:staff:manage` |
| `POST` | `/api/v1/hr/cpd` | `recordCpd` | `hr:staff:manage` |
| `POST` | `/api/v1/hr/exits` | `processExit` | `hr:staff:manage` |

### `identity/auth.controller.ts` (10 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register-org` | `registerOrg` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/auth/login` | `login` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/auth/refresh` | `refresh` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/auth/mfa/setup` | `setupMfa` | `AUTHENTICATED` |
| `POST` | `/api/v1/auth/mfa/verify` | `verifyMfa` | `AUTHENTICATED` |
| `POST` | `/api/v1/auth/switch-scope` | `switchScope` | `AUTHENTICATED` |
| `GET` | `/api/v1/auth/sessions` | `listSessions` | `AUTHENTICATED` |
| `DELETE` | `/api/v1/auth/sessions/:sessionId` | `revokeSession` | `AUTHENTICATED` |
| `POST` | `/api/v1/auth/logout` | `logout` | `AUTHENTICATED` |
| `GET` | `/api/v1/auth/me` | `me` | `AUTHENTICATED` |

### `integrations/integrations.controller.ts` (10 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/integrations/overview` | `overview` | `integrations:manage,integrations:tally:manage,integrations:regulatory:export` |
| `POST` | `/api/v1/integrations/credential-refs` | `registerCredential` | `integrations:manage` |
| `POST` | `/api/v1/integrations/api-clients` | `createApiClient` | `integrations:manage` |
| `POST` | `/api/v1/integrations/webhooks` | `createWebhook` | `integrations:manage` |
| `POST` | `/api/v1/integrations/webhooks/:id/test-dispatch` | `testWebhook` | `integrations:manage` |
| `POST` | `/api/v1/integrations/webhooks/deliveries/:id/replay` | `replayDelivery` | `integrations:manage` |
| `POST` | `/api/v1/integrations/biometric/devices` | `pairDevice` | `integrations:manage` |
| `POST` | `/api/v1/integrations/edge-agent/punches` | `ingestBiometricPunches` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/integrations/tally/bridge-sync` | `syncTally` | `integrations:tally:manage` |
| `POST` | `/api/v1/integrations/regulatory/export` | `exportRegulatory` | `integrations:regulatory:export` |

### `lms/lms.controller.ts` (22 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/lms/overview` | `overview` | `lms:courses:manage,lms:learn,principal:dashboard:read` |
| `GET` | `/api/v1/lms/principal-dashboard` | `principalDashboard` | `principal:dashboard:read` |
| `POST` | `/api/v1/lms/courses` | `createCourse` | `lms:courses:manage` |
| `POST` | `/api/v1/lms/units` | `addUnit` | `lms:courses:manage` |
| `POST` | `/api/v1/lms/resources` | `addResource` | `lms:courses:manage` |
| `POST` | `/api/v1/lms/assignments` | `createAssignment` | `lms:courses:manage` |
| `POST` | `/api/v1/lms/assignments/:id/window-lock` | `lockAssignment` | `lms:courses:manage` |
| `POST` | `/api/v1/lms/assignments/:id/submissions` | `submitAssignment` | `lms:learn,lms:courses:manage,student:homework:submit` |
| `GET` | `/api/v1/lms/assignments/:id/submissions` | `listAssignmentSubmissions` | `lms:courses:manage,lms:learn` |
| `GET` | `/api/v1/lms/submissions/:id` | `getSubmissionById` | `lms:courses:manage,lms:learn` |
| `POST` | `/api/v1/lms/submissions/:id/grade` | `gradeSubmission` | `lms:courses:manage` |
| `POST` | `/api/v1/lms/live-sessions` | `createLiveSession` | `lms:courses:manage` |
| `POST` | `/api/v1/lms/quizzes` | `createQuiz` | `lms:courses:manage` |
| `POST` | `/api/v1/lms/quizzes/:id/window-lock` | `lockQuiz` | `lms:courses:manage` |
| `POST` | `/api/v1/lms/quizzes/:id/submissions` | `submitQuiz` | `lms:learn,lms:courses:manage,exams:cbt:attempt` |
| `GET` | `/api/v1/lms/quiz-submissions/:id` | `getQuizSubmission` | `lms:courses:manage,lms:learn` |
| `POST` | `/api/v1/lms/portfolios` | `addPortfolio` | `lms:learn,lms:courses:manage` |
| `POST` | `/api/v1/lms/discussions` | `createDiscussion` | `lms:learn,lms:courses:manage` |
| `POST` | `/api/v1/lms/discussions/:id/moderate` | `moderateDiscussion` | `lms:courses:manage` |
| `PATCH` | `/api/v1/lms/locale-preference` | `updateLocale` | `AUTHENTICATED` |
| `GET` | `/api/v1/lms/public-site` | `getPublicSite` | Public (`@AllowPublic`) |
| `POST` | `/api/v1/lms/public-site/enquiry` | `submitPublicEnquiry` | Public (`@AllowPublic`) |

### `migration/migration.controller.ts` (11 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/migration/overview` | `overview` | `migration:manage,tenant:export:run` |
| `GET` | `/api/v1/migration/data-quality` | `dataQuality` | `migration:manage,students:read` |
| `POST` | `/api/v1/migration/jobs/parse` | `parseJob` | `migration:manage` |
| `GET` | `/api/v1/migration/jobs/:id` | `jobDetails` | `migration:manage` |
| `POST` | `/api/v1/migration/jobs/:id/dry-run` | `dryRun` | `migration:manage` |
| `POST` | `/api/v1/migration/jobs/:id/commit` | `commit` | `migration:manage` |
| `POST` | `/api/v1/migration/jobs/:id/rollback` | `rollback` | `migration:manage` |
| `POST` | `/api/v1/migration/merges/preview` | `previewMerge` | `migration:manage` |
| `POST` | `/api/v1/migration/merges/commit` | `commitMerge` | `migration:manage` |
| `POST` | `/api/v1/migration/merges/:id/rollback` | `rollbackMerge` | `migration:manage` |
| `POST` | `/api/v1/migration/exports` | `createExport` | `tenant:export:run` |

### `operations/operations.controller.ts` (18 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/operations/overview` | `overview` | `operations:library:manage,operations:manage,operations:clinic:manage,operations:facilities:book,` |
| `POST` | `/api/v1/operations/library/books` | `createBook` | `operations:library:manage` |
| `POST` | `/api/v1/operations/library/loans` | `issueLoan` | `operations:library:manage` |
| `POST` | `/api/v1/operations/library/loans/:id/return` | `returnLoan` | `operations:library:manage` |
| `POST` | `/api/v1/operations/hostel/rooms` | `createHostelRoom` | `operations:manage` |
| `POST` | `/api/v1/operations/hostel/allocations` | `allocateBed` | `operations:manage` |
| `POST` | `/api/v1/operations/inventory/items` | `createItem` | `operations:manage` |
| `POST` | `/api/v1/operations/inventory/movements` | `moveStock` | `operations:manage` |
| `POST` | `/api/v1/operations/assets` | `registerAsset` | `operations:manage` |
| `POST` | `/api/v1/operations/front-office` | `logFrontOffice` | `operations:manage` |
| `POST` | `/api/v1/operations/visitors/checkin` | `checkinVisitor` | `operations:manage` |
| `POST` | `/api/v1/operations/visitors/:id/checkout` | `checkoutVisitor` | `operations:manage` |
| `POST` | `/api/v1/operations/clinic/visits` | `recordClinic` | `operations:clinic:manage,students:health:write` |
| `GET` | `/api/v1/operations/clinic/visits` | `listClinic` | `operations:clinic:manage,students:health:read` |
| `POST` | `/api/v1/operations/canteen/items` | `createCanteenItem` | `operations:manage` |
| `POST` | `/api/v1/operations/canteen/orders` | `placeOrder` | `operations:manage,students:read,family:children:read` |
| `POST` | `/api/v1/operations/facilities/bookings` | `bookFacility` | `operations:facilities:book,operations:manage` |
| `POST` | `/api/v1/operations/alumni/events` | `createAlumniEvent` | `operations:manage` |

### `platform/support-access.controller.ts` (5 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `POST` | `/api/v1/support-access/requests` | `requestAccess` | `platform:impersonation:request` |
| `GET` | `/api/v1/support-access` | `listGrants` | `AUTHENTICATED` |
| `POST` | `/api/v1/support-access/:id/approve` | `approveGrant` | `platform:impersonation:approve` |
| `POST` | `/api/v1/support-access/:id/revoke` | `revokeGrant` | `platform:impersonation:approve` |
| `POST` | `/api/v1/support-access/:id/assume` | `assumeGrant` | `platform:impersonation:request` |

### `saas/saas.controller.ts` (22 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/status` | `publicStatus` | Public (`@AllowPublic`) |
| `GET` | `/api/v1/saas/plans` | `listPlans` | Public (`@AllowPublic`) |
| `GET` | `/api/v1/super-admin/overview` | `overview` | `platform:tenants:manage` |
| `POST` | `/api/v1/super-admin/plans` | `createPlan` | `platform:plans:manage` |
| `POST` | `/api/v1/super-admin/subscriptions/assign` | `assignSubscription` | `platform:plans:manage` |
| `POST` | `/api/v1/super-admin/subscriptions/:organizationId/transition` | `transitionSubscription` | `platform:tenants:manage` |
| `POST` | `/api/v1/super-admin/invoices` | `issueInvoice` | `platform:plans:manage` |
| `POST` | `/api/v1/super-admin/credit-notes` | `issueCreditNote` | `platform:plans:manage` |
| `POST` | `/api/v1/super-admin/feature-flags` | `upsertFlag` | `platform:flags:manage` |
| `POST` | `/api/v1/super-admin/incidents` | `createIncident` | `platform:incidents:manage` |
| `PATCH` | `/api/v1/super-admin/incidents/:id` | `updateIncident` | `platform:incidents:manage` |
| `GET` | `/api/v1/saas/subscription` | `mySubscription` | `AUTHENTICATED` |
| `GET` | `/api/v1/saas/invoices` | `myInvoices` | `AUTHENTICATED` |
| `GET` | `/api/v1/saas/usage` | `myUsage` | `AUTHENTICATED` |
| `POST` | `/api/v1/saas/usage` | `recordUsage` | `org:manage` |
| `PATCH` | `/api/v1/saas/organization` | `updateOrgProfile` | `org:manage` |
| `GET` | `/api/v1/saas/domains` | `listDomains` | `AUTHENTICATED` |
| `POST` | `/api/v1/saas/domains` | `registerDomain` | `org:manage` |
| `POST` | `/api/v1/saas/domains/:id/verify` | `verifyDomain` | `org:manage` |
| `GET` | `/api/v1/saas/branding` | `getBranding` | `AUTHENTICATED` |
| `PUT` | `/api/v1/saas/branding` | `updateBranding` | `org:manage` |
| `GET` | `/api/v1/saas/feature-flags` | `listFlags` | `AUTHENTICATED` |

### `saas/support-tickets.controller.ts` (3 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `POST` | `/api/v1/support/tickets` | `createTicket` | `AUTHENTICATED` |
| `GET` | `/api/v1/support/tickets` | `listTickets` | `AUTHENTICATED` |
| `PATCH` | `/api/v1/support/tickets/:id` | `updateTicket` | `AUTHENTICATED` |

### `school-setup/school-setup.controller.ts` (16 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/setup/overview` | `overview` | `AUTHENTICATED` |
| `PUT` | `/api/v1/setup/school-profile` | `upsertProfile` | `school:setup:manage` |
| `POST` | `/api/v1/setup/buildings` | `createBuilding` | `campus:setup:manage` |
| `POST` | `/api/v1/setup/rooms` | `createRoom` | `campus:setup:manage` |
| `POST` | `/api/v1/setup/academic-years` | `createAcademicYear` | `school:setup:manage` |
| `POST` | `/api/v1/setup/terms` | `createTerm` | `school:setup:manage` |
| `POST` | `/api/v1/setup/holidays` | `createHoliday` | `campus:setup:manage` |
| `POST` | `/api/v1/setup/grades` | `createGrade` | `school:setup:manage` |
| `POST` | `/api/v1/setup/sections` | `createSection` | `campus:setup:manage` |
| `POST` | `/api/v1/setup/houses` | `createHouse` | `school:setup:manage` |
| `POST` | `/api/v1/setup/curriculum-frameworks` | `createCurriculum` | `school:setup:manage` |
| `POST` | `/api/v1/setup/subjects` | `createSubject` | `school:setup:manage` |
| `POST` | `/api/v1/setup/custom-forms` | `createCustomForm` | `school:setup:manage` |
| `PUT` | `/api/v1/setup/numbering-rules` | `upsertNumbering` | `school:setup:manage` |
| `POST` | `/api/v1/setup/delegations` | `createDelegation` | `roles:delegate` |
| `PUT` | `/api/v1/setup/campus-policies` | `upsertCampusPolicy` | `campus:setup:manage` |

### `students/students.controller.ts` (30 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/students/certificates/verify` | `verifyCertificatePublic` | Public (`@AllowPublic`) |
| `GET` | `/api/v1/students/overview` | `overview` | `students:read,family:children:read,student:self:read` |
| `GET` | `/api/v1/students/:id/360` | `getStudent360` | `students:read,family:children:read,student:self:read` |
| `PATCH` | `/api/v1/students/:id/profile` | `updateProfile` | `students:write` |
| `PUT` | `/api/v1/students/:id/identifiers` | `upsertIdentifier` | `students:write` |
| `POST` | `/api/v1/students/:id/addresses` | `addAddress` | `students:write,family:children:read` |
| `POST` | `/api/v1/students/:id/guardians` | `linkGuardian` | `students:write` |
| `POST` | `/api/v1/students/:id/authorized-pickups` | `addAuthorizedPickup` | `students:write,family:children:read` |
| `POST` | `/api/v1/students/:id/documents` | `uploadDoc` | `students:write,admissions:manage,family:children:read` |
| `POST` | `/api/v1/students/documents/:docId/verify` | `verifyDoc` | `students:write,admissions:manage` |
| `GET` | `/api/v1/students/:id/health` | `getHealth` | `students:health:read,family:children:read` |
| `PUT` | `/api/v1/students/:id/health` | `upsertHealth` | `students:health:write,family:children:read` |
| `POST` | `/api/v1/students/privacy/notices` | `publishNotice` | `school:setup:manage` |
| `POST` | `/api/v1/students/:id/consents/grant` | `grantConsent` | `students:consent:manage,family:children:read` |
| `POST` | `/api/v1/students/:id/consents/withdraw` | `withdrawConsent` | `students:consent:manage,family:children:read` |
| `GET` | `/api/v1/students/:id/consent-gated-profile` | `checkConsentGated` | `students:read,family:children:read` |
| `POST` | `/api/v1/students/privacy/dsr` | `createDsr` | `students:consent:manage,family:children:read,students:read` |
| `POST` | `/api/v1/students/privacy/dsr/:dsrId/resolve` | `resolveDsr` | `privacy:dsr:approve` |
| `POST` | `/api/v1/students/:id/discipline` | `logDiscipline` | `students:write,academics:attendance:mark,students:safeguarding:write` |
| `POST` | `/api/v1/students/:id/interventions` | `logIntervention` | `students:write,academics:attendance:mark,students:safeguarding:write` |
| `POST` | `/api/v1/students/:id/gate-passes` | `issueGatePass` | `students:gatepass:manage` |
| `POST` | `/api/v1/students/gate-passes/verify` | `verifyGatePass` | `students:gatepass:manage` |
| `POST` | `/api/v1/students/:id/transfers` | `requestTransfer` | `students:transfer:manage` |
| `POST` | `/api/v1/students/transfers/:transferId/approve-receiving` | `approveTransferReceiving` | `students:transfer:manage` |
| `POST` | `/api/v1/students/transfers/:transferId/complete` | `completeTransfer` | `students:transfer:manage` |
| `POST` | `/api/v1/students/rollover/dry-run` | `dryRunRollover` | `students:rollover:manage` |
| `POST` | `/api/v1/students/rollover/:batchId/commit` | `commitRollover` | `students:rollover:manage` |
| `POST` | `/api/v1/students/rollover/:batchId/undo` | `undoRollover` | `students:rollover:manage` |
| `POST` | `/api/v1/students/:id/certificates` | `issueCertificate` | `students:certificates:issue` |
| `POST` | `/api/v1/students/certificates/:certId/revoke` | `revokeCertificate` | `students:certificates:issue` |

### `tenancy/tenancy.controller.ts` (5 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/tenancy/hierarchy` | `hierarchy` | `AUTHENTICATED` |
| `POST` | `/api/v1/tenancy/schools` | `createSchool` | `schools:create` |
| `POST` | `/api/v1/tenancy/campuses` | `createCampus` | `campus:setup:manage` |
| `POST` | `/api/v1/tenancy/invitations` | `createInvitation` | `users:manage` |
| `POST` | `/api/v1/tenancy/invitations/accept` | `acceptInvitation` | Public (`@AllowPublic`) |

### `transport/transport.controller.ts` (11 routes)

| Method | Full Endpoint Path | Handler | Access / Required Permission |
| --- | --- | --- | --- |
| `GET` | `/api/v1/transport/overview` | `overview` | `transport:fleet:manage,transport:trips:monitor,transport:trip:run` |
| `GET` | `/api/v1/transport/portal` | `portalView` | `family:transport:read,family:children:read` |
| `POST` | `/api/v1/transport/vehicles` | `createVehicle` | `transport:fleet:manage` |
| `POST` | `/api/v1/transport/routes` | `createRoute` | `transport:fleet:manage` |
| `POST` | `/api/v1/transport/assignments` | `assignStudent` | `transport:fleet:manage` |
| `POST` | `/api/v1/transport/trips/start` | `startTrip` | `transport:trip:run,transport:trips:monitor` |
| `POST` | `/api/v1/transport/trips/:id/gps` | `recordGps` | `transport:trip:run,transport:trips:monitor` |
| `POST` | `/api/v1/transport/trips/:id/boarding` | `recordBoarding` | `transport:trip:run,transport:trips:monitor` |
| `POST` | `/api/v1/transport/trips/:id/complete` | `completeTrip` | `transport:trip:run,transport:trips:monitor` |
| `POST` | `/api/v1/transport/incidents` | `triggerIncident` | `transport:trip:run,transport:trips:monitor` |
| `POST` | `/api/v1/transport/maintenance` | `logMaintenance` | `transport:fleet:manage` |
