# CampusOS — SchoolOne Mobile Apps Redesign Plan

- **Design & Feature Reference**: `SchoolOne-All-Apps/*.apk` (7 APK bundles extracted cleanly to scratch for inspection; 6 role-scoped apps, 18 roles, 66 screens)
- **Architecture Rule**: Genuine native Flutter Material 3 apps sharing `campusos_design`, `campusos_l10n`, `campusos_core`, and `campusos_offline` — NOT WebView wrappers. Reuses existing NestJS/PostgreSQL backend endpoints, WCAG 2.2 AA contrast fixes, `>=48dp` touch targets, `en`/`te`/`hi` localization, and existing security/privacy guardrails (Driver data minimization, Teacher zero-silent-overwrite conflict handling, Student window locks, Parent DPDP consents, Admin/HR/Nurse RBAC).

## App Mapping (6 Standalone Role Apps)

| SchoolOne APK | CampusOS Flutter App | Roles Covered | Core Features |
| --- | --- | --- | --- |
| `SchoolOne-Parent.apk` | `mobile/apps/parent_app` | Parent | Gradient Hero + Search, 12 pastel Quick Access tiles, My Children cards, Live Vector Bus Map, Fees/Receipts w/ QR, Attendance/Leave, Exams/Results/HPC, Timetable, Assignments, Notices/PTM, Library, Canteen Wallet, Parent Chat, Health, Behaviour, Gate Pass w/ QR, Certificates, Surveys, DPDP Consents, AI Assistant, KB, Tickets |
| `SchoolOne-Student.apk` | `mobile/apps/student_app` | Student | Gradient Hero + Search, 12 pastel Quick Access tiles, My Snapshot, Today Timetable, Live Bus Map, Assignments (Window-Locked disabled), Online Exams (CBT), Online Courses (LMS), Live Classes, Syllabus Tracker, Results/NEP HPC, Library, Canteen Wallet, Health, Behaviour, AI Assistant, KB |
| `SchoolOne-Teacher.apk` | `mobile/apps/teacher_app` | Teacher | Gradient Hero + Search, 12 pastel Quick Access tiles, My Day Snapshot, To-Do alerts, `<30s` 40-student Attendance + `OfflineSyncEngine` + Diya Sharma conflict resolution, Marks Entry & Moderation Gate, Assignments, Timetable, Students 360, Behaviour remarks, Lesson Planner, LMS, CBT, Live Classes, Labs/Rooms, Parent Chat, My Leaves, AI Assistant, KB |
| `SchoolOne-Driver.apk` | `mobile/apps/driver_app` | Driver | Gradient Hero + Search, 5 pastel Quick Access tiles, Morning Pickup / Afternoon Drop cards, Pre-trip safety lock, Live Vector Bus Map (`Move to next stop`), GPS queue & unavailability banner, Stop-grouped Board/Drop verification (strict data minimization), SOS dispatch, Delay incidents, AI Assistant, KB |
| `SchoolOne-Admin.apk` | `mobile/apps/admin_app` *(new)* | Admin, HR, Accountant, Receptionist, Librarian, Nurse, Transport, Warden, Canteen | Role switcher (9 office roles!), Gradient Hero + Search, role-filtered Quick Access tiles, School at a glance, Needs Attention alerts, Students, Attendance, Fees, Accounts, Exams/Publish, Timetable, Transport Fleet, Library, Hostel, Canteen, Health (Nurse-gated), Front Office, HR/Payroll (HR-gated), Biometric/QR, Admission CRM, Inventory, Gate Pass, ID Cards, Certificates, Alumni, Compliance, CCTV status, Import/Export, 360 Reports, Settings, Undo/Audit, AI, KB, Tickets |
| `SchoolOne-Company.apk` | `mobile/apps/company_app` *(new)* | Super Admin, Branch, Sales, Support, Platform Finance | Role switcher (5 SaaS roles!), Gradient Hero + Search, 12 pastel Quick Access tiles, Platform at a glance, Trial alerts, Schools/Branches, Subscriptions, Integrations (honest config status), Platform Billing, Support Tickets SLA, ERP Navigator, Apps Center (6 APKs), 360 Reports, Cloud Sync, Storage/Backups, AI, KB |

## Phase Ledger

| Phase | Scope | Status |
| --- | --- | --- |
| `SO-1` | Shared SchoolOne design kit (`campusos_design`), `campusos_core` roles/APIs, `campusos_l10n` keys | DONE |
| `SO-2` | Redesign `parent_app` | DONE |
| `SO-3` | Redesign `student_app` | DONE |
| `SO-4` | Redesign `teacher_app` | DONE |
| `SO-5` | Redesign `driver_app` | DONE |
| `SO-6` | Create & build `admin_app` | DONE |
| `SO-7` | Create & build `company_app` | DONE |
| `SO-8` | Full `flutter analyze` + `flutter test` + 6x APK builds + `Pixel_9` native screenshots + commit | DONE |

## Final Verification Evidence (`SO-8`)

- **`flutter analyze --no-pub packages apps`**: `No issues found!` across all 10 workspace members (`4` shared packages + `6` standalone apps).
- **`flutter test --no-pub packages apps`**: **`12/12` passed** (core, design, offline, `parent_app`, `student_app`, `teacher_app` incl. TST-021 `<30s` 40-student offline sync + Diya Sharma conflict, `driver_app`, `admin_app` incl. RBAC Health/HR lock, `company_app`).
- **Android Debug APKs Built Independently (`6/6`)**:
  - `mobile/apps/parent_app/build/app/outputs/flutter-apk/app-debug.apk`
  - `mobile/apps/student_app/build/app/outputs/flutter-apk/app-debug.apk`
  - `mobile/apps/teacher_app/build/app/outputs/flutter-apk/app-debug.apk`
  - `mobile/apps/driver_app/build/app/outputs/flutter-apk/app-debug.apk`
  - `mobile/apps/admin_app/build/app/outputs/flutter-apk/app-debug.apk`
  - `mobile/apps/company_app/build/app/outputs/flutter-apk/app-debug.apk`
- **Native Android Emulator Screenshots (`Pixel_9`, `1080x2424`)** saved in `output/schoolone_evidence/`:
  - `01_parent_home.png`, `02_parent_transport.png` (collision-free `SchoolOneBusMap` pills), `03_student_home.png`, `04_teacher_home.png`, `05_driver_home.png`, `05b_driver_trip_map.png`, `06_admin_home.png`, `07_admin_drawer.png`, `08_company_home.png`, `09_admin_role_picker.png`
- **Known Limitations / Honest Disclosures**:
  - iOS builds/simulator screenshots require macOS/Xcode (workstation is Windows 11).
  - External integrations (UPI/Razorpay, WhatsApp BSP, SMS DLT, RTSP CCTV/NVR bridge, cloud LLM) remain honest sandbox/configuration placeholders until live credentials are provisioned.
  - All 6 apps ship optional live API sign-in (`http://10.0.2.2:4000/api/v1`) with offline/local preview fallback.
