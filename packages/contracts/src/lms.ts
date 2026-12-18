import { z } from 'zod';

export const CreateLmsCourseSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  subjectId: z.string().uuid(),
  sectionId: z.string().uuid().optional(),
  teacherUserId: z.string().uuid().optional(),
  title: z.string().min(2).max(200),
  description: z.string().max(1000).default(''),
});

export const AddLmsUnitSchema = z.object({
  courseId: z.string().uuid(),
  unitOrder: z.number().int().min(1).max(100).default(1),
  title: z.string().min(2).max(200),
  summary: z.string().max(1000).default(''),
});

export const AddLmsResourceSchema = z.object({
  courseId: z.string().uuid(),
  unitId: z.string().uuid().optional(),
  title: z.string().min(2).max(200),
  resourceType: z.enum(['pdf', 'video', 'link', 'note']),
  url: z.string().min(4).max(500),
  durationMinutes: z.number().int().min(0).max(600).default(15),
});

export const CreateLmsAssignmentSchema = z.object({
  courseId: z.string().uuid(),
  title: z.string().min(2).max(200),
  instructions: z.string().min(2).max(2000),
  maxMarks: z.number().int().min(1).max(500).default(20),
  opensAt: z.string().datetime().optional(),
  dueAt: z.string().datetime(),
  allowLateSubmission: z.boolean().default(false),
  isWindowLocked: z.boolean().default(false),
});

export const SubmitLmsAssignmentSchema = z.object({
  studentId: z.string().uuid(),
  contentText: z.string().min(2).max(5000),
  attachmentUrl: z.string().max(500).optional(),
});

export const GradeLmsAssignmentSchema = z.object({
  marksAwarded: z.number().int().min(0).max(500),
  feedbackText: z.string().max(1000).default(''),
});

export const CreateLmsLiveSessionSchema = z.object({
  courseId: z.string().uuid(),
  title: z.string().min(2).max(200),
  provider: z.enum(['internal_room', 'google_meet', 'zoom', 'teams']).default('internal_room'),
  scheduledAt: z.string().datetime(),
  durationMinutes: z.number().int().min(10).max(300).default(45),
  joinUrl: z.string().min(4).max(500),
  recordingUrl: z.string().max(500).optional(),
});

export const QuizQuestionInputSchema = z.object({
  prompt: z.string().min(2).max(600),
  options: z.array(z.string().min(1).max(300)).min(2).max(6),
  correctOptionIndex: z.number().int().min(0).max(5),
  marks: z.number().int().min(1).max(50).default(1),
});

export const CreateLmsQuizSchema = z.object({
  courseId: z.string().uuid(),
  title: z.string().min(2).max(200),
  opensAt: z.string().datetime(),
  closesAt: z.string().datetime(),
  isWindowLocked: z.boolean().default(false),
  durationMinutes: z.number().int().min(5).max(240).default(30),
  questions: z.array(QuizQuestionInputSchema).min(1).max(100),
});

export const SubmitLmsQuizSchema = z.object({
  studentId: z.string().uuid(),
  answers: z.record(z.string(), z.number().int().min(0).max(5)),
});

export const SetWindowLockSchema = z.object({
  isWindowLocked: z.boolean(),
});

export const AddLmsPortfolioArtifactSchema = z.object({
  studentId: z.string().uuid(),
  courseId: z.string().uuid().optional(),
  title: z.string().min(2).max(200),
  artifactType: z.enum(['project', 'lab_report', 'essay', 'badge', 'reflection']).default('project'),
  artifactUrl: z.string().max(500).optional(),
  reflectionText: z.string().max(2000).default(''),
  isPublished: z.boolean().default(true),
});

export const CreateLmsDiscussionSchema = z.object({
  courseId: z.string().uuid(),
  title: z.string().min(2).max(200),
  body: z.string().min(2).max(4000),
});

export const ModerateLmsDiscussionSchema = z.object({
  isLocked: z.boolean().optional(),
  isHidden: z.boolean().optional(),
  isPinned: z.boolean().optional(),
});

export const PublicEnquirySubmitSchema = z.object({
  organizationSlug: z.string().min(2).max(80),
  schoolCode: z.string().min(2).max(24),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid().optional(),
  gradeId: z.string().uuid().optional(),
  childName: z.string().min(2).max(160),
  parentName: z.string().min(2).max(160),
  parentPhone: z.string().min(8).max(20),
  parentEmail: z.string().email().optional(),
  notes: z.string().max(1000).optional(),
});

export const UpdateLocalePreferenceSchema = z.object({
  preferredLocale: z.enum(['en', 'te', 'hi']),
});
