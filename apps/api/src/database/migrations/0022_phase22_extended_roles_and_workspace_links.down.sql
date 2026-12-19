-- Rollback Phase 22: remove schools.school_group_id FK and ROLE-035..ROLE-039 profiles/roles

ALTER TABLE schools DROP CONSTRAINT IF EXISTS fk_schools_school_group;
DELETE FROM role_profiles WHERE role_id IN ('ROLE-035','ROLE-036','ROLE-037','ROLE-038','ROLE-039') AND is_custom = false;
DELETE FROM roles WHERE id IN ('ROLE-035','ROLE-036','ROLE-037','ROLE-038','ROLE-039') AND is_system = true;
