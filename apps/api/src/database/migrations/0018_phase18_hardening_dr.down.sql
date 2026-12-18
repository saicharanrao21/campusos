DROP TABLE IF EXISTS backup_restore_drills CASCADE;
DROP TABLE IF EXISTS kms_key_rotations CASCADE;
DROP TABLE IF EXISTS erasure_jobs CASCADE;
DROP TABLE IF EXISTS legal_holds CASCADE;
DROP TABLE IF EXISTS retention_policies CASCADE;

UPDATE roles
SET permissions = (
  SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb)
  FROM jsonb_array_elements_text(permissions) AS elem
  WHERE elem NOT IN ('privacy:legal_hold:manage','privacy:erasure:execute','kms:keys:rotate','ops:dr:run')
)
WHERE id IN ('ROLE-001','ROLE-002','ROLE-004','ROLE-019');
