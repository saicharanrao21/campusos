DROP FUNCTION IF EXISTS resolve_dlr_message_scope(text);
DROP TABLE IF EXISTS push_registrations CASCADE;
DROP TABLE IF EXISTS communication_thread_messages CASCADE;
DROP TABLE IF EXISTS communication_threads CASCADE;
DROP TABLE IF EXISTS delivery_attempts CASCADE;
DROP TABLE IF EXISTS messages CASCADE;
DROP TABLE IF EXISTS communication_campaigns CASCADE;
DROP TABLE IF EXISTS communication_usage_ledger CASCADE;
DROP TABLE IF EXISTS communication_wallets CASCADE;
DROP TABLE IF EXISTS notification_preferences CASCADE;
DROP TABLE IF EXISTS communication_policies CASCADE;
DROP TABLE IF EXISTS message_templates CASCADE;
DROP TABLE IF EXISTS communication_providers CASCADE;

UPDATE roles SET permissions = COALESCE((
  SELECT jsonb_agg(elem) FROM jsonb_array_elements_text(permissions) AS elem
  WHERE elem NOT IN ('communication:policy:manage','communication:ledger:read','communication:inbox:read','communication:thread:send')
), '[]'::jsonb) WHERE id IN ('ROLE-002','ROLE-004','ROLE-005','ROLE-006','ROLE-008','ROLE-010','ROLE-012','ROLE-017','ROLE-018');

UPDATE roles SET permissions = COALESCE((
  SELECT jsonb_agg(elem) FROM jsonb_array_elements_text(permissions) AS elem
  WHERE elem <> 'communication:send'
), '[]'::jsonb) WHERE id IN ('ROLE-002','ROLE-006','ROLE-008');
