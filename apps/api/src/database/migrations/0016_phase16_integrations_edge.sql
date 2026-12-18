-- Phase 16: Integrations Hub, Biometric Edge Agent, TallyPrime Bridge, Outbound Webhooks & Regulatory Exports

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["integrations:manage","integrations:tally:manage","integrations:regulatory:export"]'::jsonb
  ) AS elem
) WHERE id IN ('ROLE-002','ROLE-004');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(permissions || '["integrations:manage"]'::jsonb) AS elem
) WHERE id IN ('ROLE-005','ROLE-011');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(permissions || '["integrations:regulatory:export"]'::jsonb) AS elem
) WHERE id = 'ROLE-006';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(permissions || '["integrations:tally:manage"]'::jsonb) AS elem
) WHERE id = 'ROLE-010';

CREATE TABLE IF NOT EXISTS credential_refs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  provider_category text NOT NULL,
  provider_key text NOT NULL,
  kms_ref text NOT NULL,
  key_version integer NOT NULL DEFAULT 1,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS api_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  key_prefix text NOT NULL,
  key_hash text NOT NULL,
  scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS webhook_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  url text NOT NULL,
  events jsonb NOT NULL DEFAULT '[]'::jsonb,
  signing_secret_enc text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  failure_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  endpoint_id uuid NOT NULL REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
  outbox_event_id uuid,
  event_type text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  attempt_count integer NOT NULL DEFAULT 1,
  signature_hex text NOT NULL,
  last_error text,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS biometric_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  device_code text NOT NULL,
  vendor_model text NOT NULL,
  device_token_hash text NOT NULL,
  hmac_secret_enc text NOT NULL,
  max_clock_drift_seconds integer NOT NULL DEFAULT 120,
  last_heartbeat_at timestamptz,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS biometric_devices_code_uq ON biometric_devices(device_code);

CREATE TABLE IF NOT EXISTS biometric_punches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  device_id uuid NOT NULL REFERENCES biometric_devices(id) ON DELETE CASCADE,
  client_operation_id text NOT NULL,
  employee_id uuid NOT NULL,
  card_uid text NOT NULL,
  direction text NOT NULL DEFAULT 'in',
  punch_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  drift_seconds integer NOT NULL DEFAULT 0,
  status text NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS biometric_punches_dev_op_uq ON biometric_punches(device_id, client_operation_id);

CREATE TABLE IF NOT EXISTS external_id_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  system_key text NOT NULL,
  local_entity_type text NOT NULL,
  local_entity_id text NOT NULL,
  external_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS integration_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  job_type text NOT NULL,
  status text NOT NULL DEFAULT 'completed',
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  payload_text text NOT NULL DEFAULT '',
  checksum_sha256 text NOT NULL,
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION resolve_biometric_device_scope(p_device_code text)
RETURNS TABLE(
  device_id uuid,
  organization_id uuid,
  school_id uuid,
  campus_id uuid,
  device_token_hash text,
  hmac_secret_enc text,
  max_clock_drift_seconds integer,
  status text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, organization_id, school_id, campus_id, device_token_hash, hmac_secret_enc, max_clock_drift_seconds, status
  FROM biometric_devices
  WHERE device_code = p_device_code
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION resolve_biometric_device_scope(text) FROM PUBLIC;

DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'credential_refs', 'api_clients', 'webhook_endpoints', 'webhook_deliveries',
    'external_id_mappings', 'integration_jobs'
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

  FOREACH tbl IN ARRAY ARRAY['biometric_devices', 'biometric_punches']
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
      credential_refs, api_clients, webhook_endpoints, webhook_deliveries,
      biometric_devices, biometric_punches, external_id_mappings, integration_jobs
    TO campusos_app;
    GRANT EXECUTE ON FUNCTION resolve_biometric_device_scope(text) TO campusos_app;
  END IF;
END
$$;
