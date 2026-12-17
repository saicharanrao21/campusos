# Database Domain Model

Tenancy/identity: organizations, schools, campuses, memberships, users, identities, roles, permissions, sessions, devices, invitations, service_accounts.
Academic structure: academic_years, terms, calendars, holidays, grades, sections, houses, subjects, curriculum_frameworks, outcomes, rooms, periods, timetables, allocations.
Students/families: students, identifiers, guardians, student_guardians, addresses, documents, consents, health_records, lifecycle_events, enrolments, transfers, promotions, alumni, authorized_pickups.
Admissions: enquiries, sources, assignments, followups, applications, forms, answers, applicant_documents, assessments, offers, waitlists, admission_payments.
Academics: attendance_sessions/records/corrections, leaves, assignments, submissions, resources, lesson_plans, syllabus_progress, class_diaries, interventions.
Exams: exam_terms, exams, schedules, question_banks, questions, blueprints, attempts, marks, rubrics, grading_scales, publications, report_card_templates, report_cards.
Finance: fee_heads/structures/assignments/demands, invoices/lines, payment_intents/transactions, ledger_accounts, journal_entries/lines, refunds, concessions, scholarships, cash_sessions, bank_statements, reconciliation_matches, vendors, expenses, purchase_orders, tax_profiles.
HR: employees, employment_records, departments, designations, staff_attendance, shifts, leave_types/balances/requests, salary_components, payroll_runs, payslips, reimbursements, training_records.
Transport: vehicles/documents, drivers, routes/stops, student_route_assignments, gps_devices/events, trips/events, boarding_records, incidents, maintenance_records.
Operations: library_books/copies/loans, hostel_rooms/allocations, inventory_items/stock_movements, assets/events, visitors, gate_passes, clinic_visits, canteen_orders, facility_bookings, alumni_events.
Integrations: message_templates, campaigns, messages, delivery_attempts, provider_accounts, credential_refs, webhook_events, integration_jobs, api_clients/keys, external_id_mappings, usage_ledger, communication_wallets.
Platform/privacy: subscriptions, plans, entitlements, subscription_events, support_tickets, audit_events, privacy_notices, consent_records, data_subject_requests, retention_policies, legal_holds, erasure_jobs, export_jobs, feature_flags, incidents, backups, restore_drills.

Rules: UUID/ULID public IDs; UTC timestamps; money integer paise/minor units plus currency; immutable journals with reversals; explicit lifecycle/deletion; private file storage with tenant/classification/checksum metadata; KMS secrets; tenant-scoped unique constraints; audit actor/reason/correlation and redacted diffs; JSON only for validated extension data.
