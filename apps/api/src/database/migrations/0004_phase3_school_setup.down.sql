-- Migration: 0004_phase3_school_setup (DOWN / ROLLBACK)
DROP TABLE IF EXISTS campus_policies;
DROP TABLE IF EXISTS role_delegations;
DROP TABLE IF EXISTS numbering_rules;
DROP TABLE IF EXISTS custom_forms;
DROP TABLE IF EXISTS subjects;
DROP TABLE IF EXISTS curriculum_frameworks;
DROP TABLE IF EXISTS houses;
DROP TABLE IF EXISTS sections;
DROP TABLE IF EXISTS grades;
DROP TABLE IF EXISTS holidays;
DROP TABLE IF EXISTS terms;
DROP TABLE IF EXISTS academic_years;
DROP TABLE IF EXISTS rooms;
DROP TABLE IF EXISTS buildings;
DROP TABLE IF EXISTS school_profiles;
