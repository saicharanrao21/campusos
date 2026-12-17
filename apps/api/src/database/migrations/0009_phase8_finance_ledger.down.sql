-- Migration: 0009_phase8_finance_ledger (DOWN / ROLLBACK)
DROP FUNCTION IF EXISTS resolve_payment_intent_scope(text);
DROP TRIGGER IF EXISTS trg_journal_lines_immutable ON journal_lines;
DROP TRIGGER IF EXISTS trg_journal_entries_immutable ON journal_entries;
DROP FUNCTION IF EXISTS prevent_posted_journal_mutation();

DROP TABLE IF EXISTS expenses;
DROP TABLE IF EXISTS vendors;
DROP TABLE IF EXISTS bank_statement_lines;
DROP TABLE IF EXISTS payment_webhook_events;
DROP TABLE IF EXISTS fee_refunds;
DROP TABLE IF EXISTS payment_transactions;
DROP TABLE IF EXISTS payment_intents;
DROP TABLE IF EXISTS cash_sessions;
DROP TABLE IF EXISTS journal_lines;
DROP TABLE IF EXISTS journal_entries;
DROP TABLE IF EXISTS ledger_accounts;
DROP TABLE IF EXISTS fee_concessions;
DROP TABLE IF EXISTS fee_invoice_lines;
DROP TABLE IF EXISTS fee_invoices;
DROP TABLE IF EXISTS fee_installments;
DROP TABLE IF EXISTS fee_structures;
DROP TABLE IF EXISTS fee_heads;

UPDATE roles SET permissions = '["org:manage","schools:create","schools:manage","school:setup:manage","campus:setup:manage","users:manage","roles:assign","roles:delegate","audit:read","finance:ledger:read","privacy:dsr:approve","platform:impersonation:approve","migration:manage","tenant:export:run","students:read","students:write","students:consent:manage","students:transfer:manage","students:rollover:manage","students:certificates:issue","students:gatepass:manage","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","academics:attendance:mark","academics:attendance:correct_approve","academics:timetable:manage","academics:leave:approve"]'::jsonb WHERE id = 'ROLE-002';
UPDATE roles SET permissions = '["school:setup:manage","campus:setup:manage","users:manage","roles:assign","audit:read","students:read","students:write","students:consent:manage","students:transfer:manage","students:rollover:manage","students:certificates:issue","students:gatepass:manage","migration:manage","tenant:export:run","admissions:manage","admissions:assess","admissions:waitlist","admissions:offer","admissions:convert","admissions:report:read","academics:attendance:mark","academics:attendance:correct_approve","academics:timetable:manage","academics:leave:approve","communication:send","platform:impersonation:approve"]'::jsonb WHERE id = 'ROLE-004';
UPDATE roles SET permissions = '["students:read","students:health:read","students:safeguarding:read","students:safeguarding:write","students:transfer:manage","students:rollover:manage","students:certificates:issue","admissions:assess","admissions:waitlist","admissions:offer","admissions:report:read","academics:attendance:mark","academics:attendance:correct_approve","academics:timetable:manage","academics:leave:approve","exams:publish","finance:refund:approve"]'::jsonb WHERE id = 'ROLE-006';
