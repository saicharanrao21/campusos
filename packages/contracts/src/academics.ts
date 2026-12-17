import { z } from 'zod';

export const AttendanceStatusSchema = z.enum(['present', 'absent', 'late', 'half_day', 'excused']);

export const CreateSubjectAllocationSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  sectionId: z.string().uuid(),
  subjectId: z.string().uuid(),
  teacherUserId: z.string().uuid(),
  isClassTeacher: z.boolean().default(false),
  weeklyPeriods: z.number().int().min(1).max(30).default(5),
});

export const UpsertTimetablePeriodSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  periodOrder: z.number().int().min(1).max(16),
  name: z.string().min(2).max(64),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  isBreak: z.boolean().default(false),
});

export const CreateTimetableEntrySchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  sectionId: z.string().uuid(),
  dayOfWeek: z.number().int().min(1).max(6),
  periodId: z.string().uuid(),
  subjectId: z.string().uuid(),
  teacherUserId: z.string().uuid(),
  roomId: z.string().uuid().optional().nullable(),
});

export const AutoGenerateTimetableSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  sectionId: z.string().uuid(),
  publishImmediately: z.boolean().default(false),
});

export const CreateSubstitutionSchema = z.object({
  timetableEntryId: z.string().uuid(),
  substitutionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  substituteTeacherUserId: z.string().uuid(),
  reason: z.string().min(3).max(300),
});

export const SubmitAttendanceSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  sectionId: z.string().uuid(),
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mode: z.enum(['daily', 'period']).default('daily'),
  periodId: z.string().uuid().optional().nullable(),
  records: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: AttendanceStatusSchema,
        remarks: z.string().max(240).optional().nullable(),
      }),
    )
    .min(1),
});

export const OfflineAttendanceSyncBatchSchema = z.object({
  items: z
    .array(
      z.object({
        clientOperationId: z.string().min(4).max(120),
        schoolId: z.string().uuid(),
        campusId: z.string().uuid(),
        academicYearId: z.string().uuid(),
        sectionId: z.string().uuid(),
        attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        periodId: z.string().uuid().optional().nullable(),
        studentId: z.string().uuid(),
        status: AttendanceStatusSchema,
        remarks: z.string().max(240).optional().nullable(),
        clientBaseVersion: z.number().int().min(0).default(0),
        createdAtUtc: z.string().datetime(),
      }),
    )
    .min(1)
    .max(200),
});

export const ResolveSyncConflictSchema = z.object({
  resolution: z.enum(['keep_server', 'apply_client']),
  note: z.string().max(300).optional(),
});

export const RequestAttendanceCorrectionSchema = z.object({
  requestedStatus: AttendanceStatusSchema,
  reason: z.string().min(4).max(300),
});

export const ReviewAttendanceCorrectionSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reviewNote: z.string().min(3).max(300),
});

export const CreateStudentLeaveSchema = z.object({
  studentId: z.string().uuid(),
  leaveType: z.enum(['medical', 'family', 'late_arrival', 'early_exit']),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().min(4).max(400),
});

export const ReviewStudentLeaveSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reviewNote: z.string().min(3).max(300),
});
