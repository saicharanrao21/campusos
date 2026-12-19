-- Phase 20: School Groups, Extensible Operational Roles (ROLE-021..ROLE-034),
-- Phone OTP & Password Reset, PTM, Surveys, HR Recruitment, Procurement (PR/PO/GRN), and DB-backed KB.

-- 1. School Groups (optional hierarchy layer between Organization and School)
CREATE TABLE IF NOT EXISTS school_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  description text,
  head_user_id uuid,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, code)
);
CREATE INDEX IF NOT EXISTS school_groups_org_idx ON school_groups(organization_id);

ALTER TABLE schools ADD COLUMN IF NOT EXISTS school_group_id uuid REFERENCES school_groups(id) ON DELETE SET NULL;

-- 2. Role metadata & tenant custom roles extension (preserves ROLE-001..ROLE-020)
CREATE TABLE IF NOT EXISTS role_profiles (
  role_id text PRIMARY KEY REFERENCES roles(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  description text NOT NULL DEFAULT '',
  scope_level text NOT NULL DEFAULT 'school',
  is_custom boolean NOT NULL DEFAULT false,
  cloned_from_role_id text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Seed 14 additional configurable operational roles (ROLE-021..ROLE-034)
INSERT INTO roles (id, name, is_system, permissions) VALUES
  ('ROLE-021', 'Warden', true, '["students:read","operations:manage","students:gatepass:manage","communication:send"]'::jsonb),
  ('ROLE-022', 'Canteen Operator', true, '["operations:manage","students:read"]'::jsonb),
  ('ROLE-023', 'Lab Assistant', true, '["operations:facilities:book","operations:manage","students:read"]'::jsonb),
  ('ROLE-024', 'Classroom/Room Manager', true, '["operations:facilities:book","campus:setup:manage"]'::jsonb),
  ('ROLE-025', 'Accountant Assistant', true, '["finance:collection:record","finance:ledger:read"]'::jsonb),
  ('ROLE-026', 'Exam Controller', true, '["exams:schedule:manage","exams:marks:entry","exams:publish","students:read","academics:curriculum:manage"]'::jsonb),
  ('ROLE-027', 'Attendance Clerk', true, '["academics:attendance:mark","students:read","communication:send"]'::jsonb),
  ('ROLE-028', 'Store Manager', true, '["operations:manage","analytics:read"]'::jsonb),
  ('ROLE-029', 'Inventory Manager', true, '["operations:manage","analytics:read"]'::jsonb),
  ('ROLE-030', 'Campus Security', true, '["students:gatepass:manage","operations:manage"]'::jsonb),
  ('ROLE-031', 'Transport Attendant', true, '["transport:trip:run","students:gatepass:manage"]'::jsonb),
  ('ROLE-032', 'Visitor Management Operator', true, '["operations:manage","students:gatepass:manage"]'::jsonb),
  ('ROLE-033', 'Website/CMS Editor', true, '["lms:courses:manage","communication:send"]'::jsonb),
  ('ROLE-034', 'Content Manager', true, '["lms:courses:manage","academics:curriculum:manage"]'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO role_profiles (role_id, organization_id, description, scope_level, is_custom)
SELECT id, NULL,
  CASE id
    WHEN 'ROLE-001' THEN 'CampusOS SaaS platform governance, tenants, plans, KMS, DR and incidents'
    WHEN 'ROLE-002' THEN 'Educational trust / organization owner across all schools and campuses'
    WHEN 'ROLE-003' THEN 'School group administrator across assigned branches'
    WHEN 'ROLE-004' THEN 'Full individual school administration'
    WHEN 'ROLE-005' THEN 'Assigned campus operations and staff management'
    WHEN 'ROLE-006' THEN 'Academic leadership, approvals, safeguarding and results publication'
    WHEN 'ROLE-007' THEN 'Curriculum, syllabus, timetable and exam coordination'
    WHEN 'ROLE-008' THEN 'Admissions CRM pipeline, assessments, offers and conversion'
    WHEN 'ROLE-009' THEN 'Front desk, enquiries, visitors and gate passes'
    WHEN 'ROLE-010' THEN 'Fees, double-entry ledger, payroll and Tally exports'
    WHEN 'ROLE-011' THEN 'HR records, recruitment, attendance, leaves and payroll'
    WHEN 'ROLE-012' THEN 'Class attendance, homework, lessons, marks and parent chat'
    WHEN 'ROLE-013' THEN 'Library catalog, issues, returns, fines and stock'
    WHEN 'ROLE-014' THEN 'Vehicles, routes, drivers, GPS monitoring and incidents'
    WHEN 'ROLE-015' THEN 'Assigned route trip, boarding/drop verification and SOS'
    WHEN 'ROLE-016' THEN 'Restricted clinic visits and authorized medical records'
    WHEN 'ROLE-017' THEN 'Verified child monitoring, fees, transport, consents and PTM'
    WHEN 'ROLE-018' THEN 'Age-appropriate self academics, CBT, LMS and services'
    WHEN 'ROLE-019' THEN 'Strictly read-only audit, finance and compliance review'
    WHEN 'ROLE-020' THEN 'Support tickets, SLA and consented troubleshooting'
    WHEN 'ROLE-021' THEN 'Hostel buildings, rooms, roll call, mess and outpasses'
    WHEN 'ROLE-022' THEN 'Canteen menu, meal orders, stock and daily sales'
    WHEN 'ROLE-023' THEN 'Lab bookings, equipment logs and safety checklists'
    WHEN 'ROLE-024' THEN 'Classroom and shared facility room allocations'
    WHEN 'ROLE-025' THEN 'Fee receipt collection and read-only ledger assistance'
    WHEN 'ROLE-026' THEN 'Examination scheduling, moderation and result publication'
    WHEN 'ROLE-027' THEN 'Daily/period attendance recording and exception notices'
    WHEN 'ROLE-028' THEN 'Campus store stock issues, receipts and low-stock alerts'
    WHEN 'ROLE-029' THEN 'Asset register, procurement requisitions, POs and GRNs'
    WHEN 'ROLE-030' THEN 'Gate security verification, QR passes and visitor logs'
    WHEN 'ROLE-031' THEN 'Bus attendant boarding/drop verification support'
    WHEN 'ROLE-032' THEN 'Reception visitor passes and pickup authorization checks'
    WHEN 'ROLE-033' THEN 'School website microsite, notices and public gallery CMS'
    WHEN 'ROLE-034' THEN 'LMS curriculum resources and digital content curation'
    ELSE 'Operational role profile'
  END,
  CASE
    WHEN id IN ('ROLE-001','ROLE-020') THEN 'platform'
    WHEN id IN ('ROLE-002','ROLE-019') THEN 'organization'
    WHEN id = 'ROLE-003' THEN 'group'
    WHEN id IN ('ROLE-005','ROLE-015','ROLE-021','ROLE-022','ROLE-023','ROLE-024','ROLE-027','ROLE-030','ROLE-031','ROLE-032') THEN 'campus'
    ELSE 'school'
  END,
  false
FROM roles
ON CONFLICT (role_id) DO NOTHING;

-- 3. Phone OTP challenges & Password Reset tokens
CREATE TABLE IF NOT EXISTS auth_otp_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier text NOT NULL,
  channel text NOT NULL DEFAULT 'sms',
  purpose text NOT NULL,
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_otp_identifier_idx ON auth_otp_challenges(identifier, purpose, created_at);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS password_reset_token_hash_uq ON password_reset_tokens(token_hash);

-- 4. PTM Appointments
CREATE TABLE IF NOT EXISTS ptm_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  campus_id uuid,
  student_id uuid NOT NULL,
  guardian_user_id uuid NOT NULL,
  teacher_user_id uuid NOT NULL,
  slot_start timestamptz NOT NULL,
  slot_end timestamptz NOT NULL,
  mode text NOT NULL DEFAULT 'in_person',
  status text NOT NULL DEFAULT 'scheduled',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ptm_school_slot_idx ON ptm_appointments(school_id, slot_start);

-- 5. Surveys & Feedback
CREATE TABLE IF NOT EXISTS surveys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  campus_id uuid,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  target_audience text NOT NULL DEFAULT 'all',
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'active',
  closes_at timestamptz,
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS survey_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  survey_id uuid NOT NULL REFERENCES surveys(id) ON DELETE CASCADE,
  respondent_user_id uuid NOT NULL,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (survey_id, respondent_user_id)
);

-- 6. HR Recruitment Pipeline (Job Postings & Applicants)
CREATE TABLE IF NOT EXISTS job_postings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  campus_id uuid,
  title text NOT NULL,
  department text NOT NULL DEFAULT 'Academics',
  employment_type text NOT NULL DEFAULT 'full_time',
  openings integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'open',
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS job_applicants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  job_posting_id uuid NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  stage text NOT NULL DEFAULT 'applied',
  interview_notes text,
  offer_salary_paise integer,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Procurement: Purchase Requisitions, Purchase Orders & GRNs
CREATE TABLE IF NOT EXISTS purchase_requisitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  campus_id uuid,
  requisition_number text NOT NULL,
  requested_by_user_id uuid NOT NULL,
  department text NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  estimated_total_paise integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  approved_by_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, requisition_number)
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  campus_id uuid,
  requisition_id uuid REFERENCES purchase_requisitions(id) ON DELETE SET NULL,
  po_number text NOT NULL,
  vendor_name text NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_amount_paise integer NOT NULL,
  status text NOT NULL DEFAULT 'issued',
  issued_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, po_number)
);

CREATE TABLE IF NOT EXISTS goods_received_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  campus_id uuid,
  purchase_order_id uuid NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  grn_number text NOT NULL,
  received_by_user_id uuid NOT NULL,
  received_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  inspection_status text NOT NULL DEFAULT 'accepted',
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, grn_number)
);

-- 8. DB-backed Knowledge Base Articles (nullable org = platform-global KB)
CREATE TABLE IF NOT EXISTS knowledge_base_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  slug text NOT NULL,
  category text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  published boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (slug, locale)
);

INSERT INTO knowledge_base_articles (slug, category, title, body, locale) VALUES
  ('multi-tenancy-security', 'Multi-Tenancy & Security', 'How CampusOS enforces tenant, campus & role isolation', 'PostgreSQL 18.6 FORCE RLS scopes every query by organization_id and role permissions. Clinical health records open only for Nurse/Admin, payroll runs only for HR/Admin, and Driver screens expose strictly assigned stop/PIN data.', 'en'),
  ('offline-attendance-sync', 'Offline Attendance (TST-021)', 'Zero-silent-overwrite conflict resolution', 'Teachers can mark all 40 students offline under 30 seconds. When syncing back, server-approved leaves raise an explicit conflict alert instead of silently overwriting approved truth.', 'en'),
  ('fees-paise-ledger', 'Fees & Accounting', 'Integer paise ledger & Tally XML exports', 'All fee invoices, payments, waivers, and capped refunds compute in exact integer paise with idempotent webhook handling and double-entry reversal journals.', 'en'),
  ('dpdp-compliance', 'DPDP Compliance', 'Purpose-specific consents, legal holds & erasure proofs', 'Parents can grant or withdraw transport, WhatsApp, and photo consents directly inside /portal or the Parent App. Legal holds block erasure requests until cleared.', 'en'),
  ('external-integrations', 'External Integrations', 'Sandbox vs production credentials', 'UPI/Razorpay/Cashfree/PayU/PhonePe/BillDesk, TRAI SMS DLT, WhatsApp BSP, FCM/APNs, GPS/Maps, ZKTeco Edge Agent, and S3 storage report honest Config Required status until real keys are provided.', 'en'),
  ('mobile-ecosystem', 'Mobile Apps', 'Using Parent, Student, Teacher & Driver apps', 'Each primary role builds as an independent Flutter app sharing one SchoolOne Material 3 design kit, encrypted offline queue, and REST API.', 'en')
ON CONFLICT (slug, locale) DO NOTHING;

-- RLS policies for all new tenant-owned tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'school_groups',
    'ptm_appointments',
    'surveys',
    'survey_responses',
    'job_postings',
    'job_applicants',
    'purchase_requisitions',
    'purchase_orders',
    'goods_received_notes'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_isolation', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
      ) WITH CHECK (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
      )',
      tbl || '_isolation', tbl
    );
  END LOOP;

  -- Nullable org-scoped tables (system globals visible to all tenants)
  FOREACH tbl IN ARRAY ARRAY['role_profiles', 'knowledge_base_articles']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_isolation', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR organization_id IS NULL
        OR organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
      ) WITH CHECK (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
      )',
      tbl || '_isolation', tbl
    );
  END LOOP;
END
$$;

-- Protect system roles (is_system = true) from runtime mutation by campusos_app
CREATE OR REPLACE FUNCTION protect_system_roles() RETURNS trigger AS $$
BEGIN
  IF current_user = 'campusos_app' THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.is_system = true THEN
        RAISE EXCEPTION 'System roles cannot be created by campusos_app';
      END IF;
    ELSE
      IF OLD.is_system = true THEN
        RAISE EXCEPTION 'System roles cannot be altered or deleted by campusos_app';
      END IF;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_protect_system_roles ON roles;
CREATE TRIGGER trg_protect_system_roles
  BEFORE INSERT OR UPDATE OR DELETE ON roles
  FOR EACH ROW EXECUTE FUNCTION protect_system_roles();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT INSERT, UPDATE ON roles TO campusos_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      school_groups, role_profiles, auth_otp_challenges, password_reset_tokens,
      ptm_appointments, surveys, survey_responses,
      job_postings, job_applicants,
      purchase_requisitions, purchase_orders, goods_received_notes,
      knowledge_base_articles
    TO campusos_app;
  END IF;
END
$$;
