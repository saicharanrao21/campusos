import { z } from 'zod';

export const UpsertSchoolProfileSchema = z.object({
  schoolId: z.string().uuid(),
  udiseCode: z.string().max(32).optional().nullable(),
  affiliationNumber: z.string().max(64).optional().nullable(),
  mediumOfInstruction: z.enum(['English', 'Telugu', 'Hindi', 'Bilingual']).default('English'),
  websiteUrl: z.string().max(240).optional().nullable(),
  addressLine: z.string().max(300).optional().nullable(),
});

export const CreateBuildingSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  code: z.string().min(1).max(24),
  name: z.string().min(2).max(120),
  floors: z.number().int().min(1).max(50).default(1),
});

export const CreateRoomSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  buildingId: z.string().uuid(),
  code: z.string().min(1).max(24),
  name: z.string().min(1).max(120),
  roomType: z.enum(['classroom', 'lab', 'library', 'auditorium', 'clinic', 'hostel', 'office']),
  capacity: z.number().int().min(1).max(2000).default(40),
});

export const CreateAcademicYearSchema = z.object({
  schoolId: z.string().uuid(),
  name: z.string().min(4).max(32), // e.g. 2026-27
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isActive: z.boolean().default(false),
});

export const CreateTermSchema = z.object({
  schoolId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  name: z.string().min(2).max(64),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const CreateHolidaySchema = z.object({
  schoolId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  campusId: z.string().uuid().nullable().optional(),
  holidayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  name: z.string().min(2).max(120),
  category: z.enum(['national', 'state', 'school', 'exam_break']).default('school'),
});

export const CreateGradeSchema = z.object({
  schoolId: z.string().uuid(),
  code: z.string().min(1).max(16),
  name: z.string().min(1).max(64),
  sortOrder: z.number().int().min(0).max(100).default(1),
});

export const CreateSectionSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  name: z.string().min(1).max(24),
  capacity: z.number().int().min(1).max(200).default(40),
  roomId: z.string().uuid().nullable().optional(),
});

export const CreateHouseSchema = z.object({
  schoolId: z.string().uuid(),
  name: z.string().min(2).max(64),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#1F6F5C'),
});

export const CreateCurriculumSchema = z.object({
  schoolId: z.string().uuid(),
  board: z.enum(['CBSE', 'CISCE', 'STATE', 'IB', 'CAMBRIDGE']),
  name: z.string().min(2).max(120),
  gradingModel: z.enum(['percentage', 'gpa_10', 'letter_grade', 'competency']).default('percentage'),
});

export const CreateSubjectSchema = z.object({
  schoolId: z.string().uuid(),
  curriculumFrameworkId: z.string().uuid().nullable().optional(),
  code: z.string().min(2).max(24),
  name: z.string().min(2).max(120),
  subjectType: z.enum(['core', 'elective', 'language', 'activity']).default('core'),
});

export const CreateCustomFormSchema = z.object({
  schoolId: z.string().uuid(),
  moduleKey: z.enum(['admissions', 'student_profile', 'staff', 'feedback']),
  name: z.string().min(2).max(120),
  fields: z
    .array(
      z.object({
        key: z.string().min(1).max(48),
        label: z.string().min(1).max(100),
        fieldType: z.enum(['text', 'number', 'date', 'select', 'boolean']),
        required: z.boolean().default(false),
      }),
    )
    .min(1),
});

export const UpsertNumberingRuleSchema = z.object({
  schoolId: z.string().uuid(),
  entityKey: z.enum(['admission_no', 'receipt_no', 'tc_no', 'employee_code']),
  prefix: z.string().min(1).max(24),
  padDigits: z.number().int().min(3).max(10).default(4),
  nextSequence: z.number().int().min(1).default(1),
});

export const CreateDelegationSchema = z.object({
  schoolId: z.string().uuid().nullable().optional(),
  campusId: z.string().uuid().nullable().optional(),
  delegateUserId: z.string().uuid(),
  permissions: z.array(z.string().min(3)).min(1),
  reason: z.string().min(5).max(300),
  expiresAt: z.string().datetime(),
});

export const UpsertCampusPolicySchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  policyKey: z.string().min(2).max(80),
  policyValue: z.record(z.string(), z.unknown()),
});
