DROP FUNCTION IF EXISTS resolve_biometric_device_scope(text);
DROP TABLE IF EXISTS integration_jobs CASCADE;
DROP TABLE IF EXISTS external_id_mappings CASCADE;
DROP TABLE IF EXISTS biometric_punches CASCADE;
DROP TABLE IF EXISTS biometric_devices CASCADE;
DROP TABLE IF EXISTS webhook_deliveries CASCADE;
DROP TABLE IF EXISTS webhook_endpoints CASCADE;
DROP TABLE IF EXISTS api_clients CASCADE;
DROP TABLE IF EXISTS credential_refs CASCADE;

UPDATE roles
SET permissions = (
  SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb)
  FROM jsonb_array_elements_text(permissions) AS elem
  WHERE elem NOT IN ('integrations:manage', 'integrations:tally:manage', 'integrations:regulatory:export')
);
