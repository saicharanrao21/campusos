-- Phase 10: Communication Hub, SMS DLT, WhatsApp/Email/Push Adapters, Policies, Quiet Hours, Usage Ledger, Threads & Idempotent Delivery
UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["communication:send","communication:policy:manage","communication:ledger:read","communication:inbox:read","communication:thread:send"]'::jsonb
  ) AS elem
) WHERE id IN ('ROLE-002','ROLE-004','ROLE-006');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["communication:send","communication:policy:manage","communication:inbox:read","communication:thread:send"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-005';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["communication:send"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-008';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["communication:ledger:read","communication:policy:manage"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-010';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["communication:inbox:read","communication:thread:send"]'::jsonb
  ) AS elem
) WHERE id IN ('ROLE-012','ROLE-017');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["communication:inbox:read"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-018';

CREATE TABLE IF NOT EXISTS communication_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  channel text NOT NULL,
  provider_key text NOT NULL,
  dlt_entity_id text,
  sender_header text,
  is_active boolean NOT NULL DEFAULT true,
  is_healthy boolean NOT NULL DEFAULT true,
  priority integer NOT NULL DEFAULT 1,
  cost_per_unit_paise integer NOT NULL DEFAULT 25,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS comm_providers_school_chan_key_uq ON communication_providers(school_id, channel, provider_key);

CREATE TABLE IF NOT EXISTS message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  channel text NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  dlt_template_id text,
  subject text,
  body_template text NOT NULL,
  variables jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'approved',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS msg_tpl_school_code_loc_uq ON message_templates(school_id, code, locale);

CREATE TABLE IF NOT EXISTS communication_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  quiet_start_hour integer NOT NULL DEFAULT 21,
  quiet_end_hour integer NOT NULL DEFAULT 7,
  daily_cap_per_recipient integer NOT NULL DEFAULT 10,
  allow_emergency_bypass boolean NOT NULL DEFAULT true,
  fallback_to_sms boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS comm_policies_campus_uq ON communication_policies(campus_id);

CREATE TABLE IF NOT EXISTS notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  recipient_user_id uuid,
  recipient_contact text NOT NULL,
  sms_opt_in boolean NOT NULL DEFAULT true,
  whatsapp_opt_in boolean NOT NULL DEFAULT false,
  email_suppressed boolean NOT NULL DEFAULT false,
  push_opt_in boolean NOT NULL DEFAULT true,
  quiet_hours_dnd boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS notif_pref_school_contact_uq ON notification_preferences(school_id, recipient_contact);

CREATE TABLE IF NOT EXISTS communication_wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  balance_paise integer NOT NULL DEFAULT 0,
  low_balance_threshold_paise integer NOT NULL DEFAULT 10000,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS comm_wallets_school_uq ON communication_wallets(school_id);

CREATE TABLE IF NOT EXISTS communication_usage_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  wallet_id uuid NOT NULL REFERENCES communication_wallets(id) ON DELETE CASCADE,
  entry_type text NOT NULL,
  channel text NOT NULL,
  amount_paise integer NOT NULL,
  balance_after_paise integer NOT NULL,
  reference_id uuid,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS communication_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  title text NOT NULL,
  template_id uuid REFERENCES message_templates(id) ON DELETE SET NULL,
  is_emergency boolean NOT NULL DEFAULT false,
  total_recipients integer NOT NULL DEFAULT 0,
  sent_count integer NOT NULL DEFAULT 0,
  deferred_quiet_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'dispatched',
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  campaign_id uuid REFERENCES communication_campaigns(id) ON DELETE SET NULL,
  template_id uuid REFERENCES message_templates(id) ON DELETE SET NULL,
  idempotency_key text NOT NULL,
  recipient_user_id uuid,
  recipient_contact text NOT NULL,
  channel text NOT NULL,
  resolved_channel text NOT NULL,
  subject text,
  rendered_body text NOT NULL,
  is_emergency boolean NOT NULL DEFAULT false,
  deep_link_path text,
  status text NOT NULL DEFAULT 'queued',
  provider_message_id text,
  read_at timestamptz,
  acknowledged_at timestamptz,
  retry_count integer NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS messages_school_idempotency_uq ON messages(school_id, idempotency_key);

CREATE TABLE IF NOT EXISTS delivery_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  message_id uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  attempt_number integer NOT NULL,
  channel text NOT NULL,
  provider_key text NOT NULL,
  status text NOT NULL,
  is_fallback boolean NOT NULL DEFAULT false,
  provider_response jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS delivery_attempts_msg_num_uq ON delivery_attempts(message_id, attempt_number);

CREATE TABLE IF NOT EXISTS communication_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  teacher_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  parent_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  subject text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  escalated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS communication_thread_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  thread_id uuid NOT NULL REFERENCES communication_threads(id) ON DELETE CASCADE,
  sender_user_id uuid NOT NULL,
  sender_role text NOT NULL,
  body text NOT NULL,
  read_by_recipient_at timestamptz,
  acknowledged_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS push_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform text NOT NULL,
  device_token text NOT NULL,
  app_variant text NOT NULL DEFAULT 'parent',
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS push_reg_user_token_uq ON push_registrations(user_id, device_token);

CREATE OR REPLACE FUNCTION resolve_dlr_message_scope(p_provider_msg_id text)
RETURNS TABLE(organization_id uuid, school_id uuid, campus_id uuid, message_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
    SELECT m.organization_id, m.school_id, m.campus_id, m.id
    FROM messages m
    WHERE m.provider_message_id = p_provider_msg_id
    LIMIT 1;
END;
$$;

DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'communication_providers', 'message_templates', 'notification_preferences',
    'communication_wallets', 'communication_usage_ledger', 'push_registrations'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_isolation', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR (
          organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
          AND (NULLIF(current_setting(''app.school_id'', true), '''') IS NULL OR school_id = NULLIF(current_setting(''app.school_id'', true), '''')::uuid)
        )
      ) WITH CHECK (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR (
          organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
          AND (NULLIF(current_setting(''app.school_id'', true), '''') IS NULL OR school_id = NULLIF(current_setting(''app.school_id'', true), '''')::uuid)
        )
      )',
      tbl || '_isolation', tbl
    );
  END LOOP;

  FOREACH tbl IN ARRAY ARRAY[
    'communication_policies', 'communication_campaigns', 'messages',
    'delivery_attempts', 'communication_threads', 'communication_thread_messages'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_isolation', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR (
          organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
          AND (NULLIF(current_setting(''app.school_id'', true), '''') IS NULL OR school_id = NULLIF(current_setting(''app.school_id'', true), '''')::uuid)
          AND (NULLIF(current_setting(''app.campus_id'', true), '''') IS NULL OR campus_id = NULLIF(current_setting(''app.campus_id'', true), '''')::uuid)
        )
      ) WITH CHECK (
        current_setting(''app.is_platform_admin'', true) = ''true''
        OR (
          organization_id = NULLIF(current_setting(''app.org_id'', true), '''')::uuid
          AND (NULLIF(current_setting(''app.school_id'', true), '''') IS NULL OR school_id = NULLIF(current_setting(''app.school_id'', true), '''')::uuid)
          AND (NULLIF(current_setting(''app.campus_id'', true), '''') IS NULL OR campus_id = NULLIF(current_setting(''app.campus_id'', true), '''')::uuid)
        )
      )',
      tbl || '_isolation', tbl
    );
  END LOOP;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      communication_providers, message_templates, communication_policies, notification_preferences,
      communication_wallets, communication_usage_ledger, communication_campaigns, messages,
      delivery_attempts, communication_threads, communication_thread_messages, push_registrations
    TO campusos_app;
    GRANT EXECUTE ON FUNCTION resolve_dlr_message_scope(text) TO campusos_app;
  END IF;
END
$$;
