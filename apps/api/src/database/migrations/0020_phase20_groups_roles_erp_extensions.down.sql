-- Rollback Phase 20 additive extensions
DROP TRIGGER IF EXISTS trg_protect_system_roles ON roles;
DROP FUNCTION IF EXISTS protect_system_roles();
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
    REVOKE INSERT, UPDATE ON roles FROM campusos_app;
  END IF;
END
$$;
DROP TABLE IF EXISTS goods_received_notes;
DROP TABLE IF EXISTS purchase_orders;
DROP TABLE IF EXISTS purchase_requisitions;
DROP TABLE IF EXISTS job_applicants;
DROP TABLE IF EXISTS job_postings;
DROP TABLE IF EXISTS survey_responses;
DROP TABLE IF EXISTS surveys;
DROP TABLE IF EXISTS ptm_appointments;
DROP TABLE IF EXISTS knowledge_base_articles;
DROP TABLE IF EXISTS password_reset_tokens;
DROP TABLE IF EXISTS auth_otp_challenges;
DROP TABLE IF EXISTS role_profiles;
DELETE FROM roles WHERE id IN (
  'ROLE-021','ROLE-022','ROLE-023','ROLE-024','ROLE-025','ROLE-026','ROLE-027',
  'ROLE-028','ROLE-029','ROLE-030','ROLE-031','ROLE-032','ROLE-033','ROLE-034'
);
ALTER TABLE schools DROP COLUMN IF EXISTS school_group_id;
DROP TABLE IF EXISTS school_groups;
