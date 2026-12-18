-- Phase 17: Analytics, Report Builder, Safe Permission-Aware AI Semantic Layer, Drafting & Anomaly Detection

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["analytics:read","analytics:reports:build","analytics:ai:query","analytics:ai:draft","analytics:anomalies:manage"]'::jsonb
  ) AS elem
) WHERE id IN ('ROLE-002','ROLE-004','ROLE-006');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["analytics:read","analytics:reports:build","analytics:ai:query"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-003';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(permissions || '["analytics:read"]'::jsonb) AS elem
) WHERE id IN ('ROLE-005','ROLE-007');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["analytics:read","analytics:reports:build","analytics:ai:query","analytics:anomalies:manage"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-010';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["analytics:ai:query","analytics:ai:draft"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-012';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT elem) FROM jsonb_array_elements_text(
    permissions || '["analytics:read","analytics:anomalies:manage"]'::jsonb
  ) AS elem
) WHERE id = 'ROLE-019';

CREATE TABLE IF NOT EXISTS saved_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  domain text NOT NULL,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  schedule_cron text,
  last_run_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_query_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role_id text NOT NULL,
  domain text NOT NULL,
  prompt_text text NOT NULL,
  rejected_raw_sql boolean NOT NULL DEFAULT false,
  stripped_columns jsonb NOT NULL DEFAULT '[]'::jsonb,
  citations jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  draft_type text NOT NULL,
  topic text NOT NULL,
  target_locale text NOT NULL DEFAULT 'en',
  generated_body text NOT NULL,
  requires_human_approval boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'draft_pending_approval',
  approved_by_user_id uuid,
  approved_at timestamptz,
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS anomaly_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  campus_id uuid REFERENCES campuses(id) ON DELETE SET NULL,
  category text NOT NULL,
  severity text NOT NULL DEFAULT 'medium',
  explanation text NOT NULL,
  metric_score integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'open',
  resolution_note text,
  resolved_by_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['saved_reports', 'ai_query_logs', 'ai_drafts']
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

  ALTER TABLE anomaly_alerts ENABLE ROW LEVEL SECURITY;
  ALTER TABLE anomaly_alerts FORCE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS anomaly_alerts_isolation ON anomaly_alerts;
  CREATE POLICY anomaly_alerts_isolation ON anomaly_alerts USING (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (NULLIF(current_setting('app.school_id', true), '') IS NULL OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid)
      AND (NULLIF(current_setting('app.campus_id', true), '') IS NULL OR campus_id IS NULL OR campus_id = NULLIF(current_setting('app.campus_id', true), '')::uuid)
    )
  ) WITH CHECK (
    current_setting('app.is_platform_admin', true) = 'true'
    OR (
      organization_id = NULLIF(current_setting('app.org_id', true), '')::uuid
      AND (NULLIF(current_setting('app.school_id', true), '') IS NULL OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid)
    )
  );
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      saved_reports, ai_query_logs, ai_drafts, anomaly_alerts
    TO campusos_app;
  END IF;
END
$$;
