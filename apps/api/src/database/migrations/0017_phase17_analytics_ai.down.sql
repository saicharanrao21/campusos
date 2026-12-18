DROP TABLE IF EXISTS anomaly_alerts CASCADE;
DROP TABLE IF EXISTS ai_drafts CASCADE;
DROP TABLE IF EXISTS ai_query_logs CASCADE;
DROP TABLE IF EXISTS saved_reports CASCADE;

UPDATE roles
SET permissions = (
  SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb)
  FROM jsonb_array_elements_text(permissions) AS elem
  WHERE elem NOT IN (
    'analytics:read', 'analytics:reports:build', 'analytics:ai:query',
    'analytics:ai:draft', 'analytics:anomalies:manage'
  )
);
