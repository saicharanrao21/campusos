import { z } from 'zod';

export const RoleIdSchema = z.enum([
  'ROLE-001', // Platform Admin
  'ROLE-002', // Organization Owner
  'ROLE-003', // Group Admin
  'ROLE-004', // School Admin
  'ROLE-005', // Campus Admin
  'ROLE-006', // Principal
  'ROLE-007', // Academic Coordinator
  'ROLE-008', // Admissions Officer
  'ROLE-009', // Front Office
  'ROLE-010', // Accountant
  'ROLE-011', // HR Manager
  'ROLE-012', // Teacher
  'ROLE-013', // Librarian
  'ROLE-014', // Transport Manager
  'ROLE-015', // Driver
  'ROLE-016', // Nurse
  'ROLE-017', // Parent/Guardian
  'ROLE-018', // Student
  'ROLE-019', // Auditor
  'ROLE-020', // Support Agent
]);

export type RoleId = z.infer<typeof RoleIdSchema>;

export const ROLE_NAMES: Record<RoleId, string> = {
  'ROLE-001': 'Platform Admin',
  'ROLE-002': 'Organization Owner',
  'ROLE-003': 'Group Admin',
  'ROLE-004': 'School Admin',
  'ROLE-005': 'Campus Admin',
  'ROLE-006': 'Principal',
  'ROLE-007': 'Academic Coordinator',
  'ROLE-008': 'Admissions Officer',
  'ROLE-009': 'Front Office',
  'ROLE-010': 'Accountant',
  'ROLE-011': 'HR Manager',
  'ROLE-012': 'Teacher',
  'ROLE-013': 'Librarian',
  'ROLE-014': 'Transport Manager',
  'ROLE-015': 'Driver',
  'ROLE-016': 'Nurse',
  'ROLE-017': 'Parent/Guardian',
  'ROLE-018': 'Student',
  'ROLE-019': 'Auditor',
  'ROLE-020': 'Support Agent',
};

export const PermissionSchema = z.enum([
  'platform:tenants:manage',
  'platform:plans:manage',
  'platform:flags:manage',
  'platform:incidents:manage',
  'platform:audit:read',
  'platform:impersonation:request',
  'platform:impersonation:approve',
  'org:manage',
  'schools:create',
  'schools:manage',
  'campus:setup:manage',
  'school:setup:manage',
  'users:manage',
  'roles:assign',
  'roles:delegate',
  'audit:read',
  'students:read',
  'students:write',
  'students:health:read',
  'students:health:write',
  'students:safeguarding:read',
  'students:safeguarding:write',
  'students:consent:manage',
  'students:transfer:manage',
  'students:rollover:manage',
  'students:certificates:issue',
  'students:gatepass:manage',
  'migration:manage',
  'tenant:export:run',
  'admissions:manage',
  'admissions:assess',
  'admissions:waitlist',
  'admissions:offer',
  'admissions:convert',
  'admissions:report:read',
  'academics:attendance:mark',
  'academics:attendance:correct_approve',
  'academics:timetable:manage',
  'exams:publish',
  'finance:structures:manage',
  'finance:collection:record',
  'finance:refund:approve',
  'finance:ledger:read',
  'finance:ledger:post',
  'hr:payroll:run',
  'transport:trips:monitor',
  'transport:trip:run',
  'communication:send',
  'family:children:read',
  'family:fees:pay',
  'student:self:read',
  'support:tickets:manage',
  'privacy:dsr:approve',
  'privacy:erasure:execute',
]);

export type Permission = z.infer<typeof PermissionSchema>;

export const ROLE_PERMISSION_MAP: Record<RoleId, readonly Permission[]> = {
  'ROLE-001': [
    'platform:tenants:manage',
    'platform:plans:manage',
    'platform:flags:manage',
    'platform:incidents:manage',
    'platform:audit:read',
    'platform:impersonation:approve',
    'tenant:export:run',
  ],
  'ROLE-002': [
    'org:manage',
    'schools:create',
    'schools:manage',
    'school:setup:manage',
    'campus:setup:manage',
    'users:manage',
    'roles:assign',
    'roles:delegate',
    'audit:read',
    'finance:ledger:read',
    'privacy:dsr:approve',
    'platform:impersonation:approve',
    'migration:manage',
    'tenant:export:run',
    'students:read',
    'students:write',
    'students:consent:manage',
    'students:transfer:manage',
    'students:rollover:manage',
    'students:certificates:issue',
    'students:gatepass:manage',
    'migration:manage',
    'tenant:export:run',
    'admissions:manage',
    'admissions:assess',
    'admissions:waitlist',
    'admissions:offer',
    'admissions:convert',
    'admissions:report:read',
  ],
  'ROLE-003': ['schools:manage', 'audit:read', 'students:read', 'students:transfer:manage', 'finance:ledger:read', 'admissions:report:read'],
  'ROLE-004': [
    'school:setup:manage',
    'campus:setup:manage',
    'users:manage',
    'roles:assign',
    'audit:read',
    'students:read',
    'students:write',
    'students:consent:manage',
    'students:transfer:manage',
    'students:rollover:manage',
    'students:certificates:issue',
    'students:gatepass:manage',
    'migration:manage',
    'tenant:export:run',
    'admissions:manage',
    'admissions:assess',
    'admissions:waitlist',
    'admissions:offer',
    'admissions:convert',
    'admissions:report:read',
    'communication:send',
    'platform:impersonation:approve',
  ],
  'ROLE-005': [
    'campus:setup:manage',
    'students:read',
    'students:write',
    'students:transfer:manage',
    'students:gatepass:manage',
    'migration:manage',
    'admissions:manage',
    'admissions:assess',
    'admissions:waitlist',
    'admissions:offer',
    'admissions:convert',
    'admissions:report:read',
    'academics:attendance:correct_approve',
    'communication:send',
  ],
  'ROLE-006': [
    'students:read',
    'students:health:read',
    'students:safeguarding:read',
    'students:safeguarding:write',
    'students:transfer:manage',
    'students:rollover:manage',
    'students:certificates:issue',
    'admissions:assess',
    'admissions:waitlist',
    'admissions:offer',
    'admissions:report:read',
    'academics:attendance:correct_approve',
    'academics:timetable:manage',
    'exams:publish',
    'finance:refund:approve',
  ],
  'ROLE-007': ['students:read', 'students:rollover:manage', 'academics:timetable:manage', 'admissions:assess'],
  'ROLE-008': [
    'admissions:manage',
    'admissions:assess',
    'admissions:waitlist',
    'admissions:offer',
    'admissions:convert',
    'admissions:report:read',
    'migration:manage',
  ],
  'ROLE-009': ['admissions:manage', 'students:read', 'students:gatepass:manage'],
  'ROLE-010': [
    'finance:structures:manage',
    'finance:collection:record',
    'finance:ledger:read',
    'finance:ledger:post',
    'students:certificates:issue',
    'migration:manage',
  ],
  'ROLE-011': ['hr:payroll:run', 'users:manage'],
  'ROLE-012': ['students:read', 'academics:attendance:mark', 'communication:send'],
  'ROLE-013': ['students:read'],
  'ROLE-014': ['transport:trips:monitor'],
  'ROLE-015': ['transport:trip:run', 'students:gatepass:manage'],
  'ROLE-016': ['students:read', 'students:health:read', 'students:health:write'],
  'ROLE-017': ['family:children:read', 'family:fees:pay', 'students:consent:manage', 'students:gatepass:manage'],
  'ROLE-018': ['student:self:read'],
  'ROLE-019': ['audit:read', 'finance:ledger:read', 'tenant:export:run'],
  'ROLE-020': ['support:tickets:manage', 'platform:impersonation:request'],
};

export const TenantScopeSchema = z.object({
  organizationId: z.string().uuid(),
  schoolId: z.string().uuid().nullable().optional(),
  campusId: z.string().uuid().nullable().optional(),
});

export type TenantScope = z.infer<typeof TenantScopeSchema>;
