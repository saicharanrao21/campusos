import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { campuses, schools } from './core.js';
import { students } from './admissions.js';
import { academicYears, grades, sections, subjects } from './school-setup.js';

export const lmsCourses = pgTable('lms_courses', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  campusId: uuid('campus_id')
    .notNull()
    .references(() => campuses.id, { onDelete: 'cascade' }),
  academicYearId: uuid('academic_year_id')
    .notNull()
    .references(() => academicYears.id, { onDelete: 'cascade' }),
  gradeId: uuid('grade_id')
    .notNull()
    .references(() => grades.id, { onDelete: 'cascade' }),
  subjectId: uuid('subject_id')
    .notNull()
    .references(() => subjects.id, { onDelete: 'cascade' }),
  sectionId: uuid('section_id').references(() => sections.id, { onDelete: 'set null' }),
  teacherUserId: uuid('teacher_user_id').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const lmsUnits = pgTable('lms_units', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  courseId: uuid('course_id')
    .notNull()
    .references(() => lmsCourses.id, { onDelete: 'cascade' }),
  unitOrder: integer('unit_order').notNull().default(1),
  title: text('title').notNull(),
  summary: text('summary').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const lmsResources = pgTable('lms_resources', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  courseId: uuid('course_id')
    .notNull()
    .references(() => lmsCourses.id, { onDelete: 'cascade' }),
  unitId: uuid('unit_id').references(() => lmsUnits.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  resourceType: text('resource_type').notNull(),
  url: text('url').notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(15),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const lmsAssignments = pgTable('lms_assignments', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  courseId: uuid('course_id')
    .notNull()
    .references(() => lmsCourses.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  instructions: text('instructions').notNull(),
  maxMarks: integer('max_marks').notNull().default(20),
  opensAt: timestamp('opens_at', { withTimezone: true }),
  dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
  allowLateSubmission: boolean('allow_late_submission').notNull().default(false),
  isWindowLocked: boolean('is_window_locked').notNull().default(false),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const lmsSubmissions = pgTable(
  'lms_submissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    assignmentId: uuid('assignment_id')
      .notNull()
      .references(() => lmsAssignments.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    contentText: text('content_text').notNull(),
    attachmentUrl: text('attachment_url'),
    status: text('status').notNull().default('submitted'),
    marksAwarded: integer('marks_awarded'),
    feedbackText: text('feedback_text'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
    gradedAt: timestamp('graded_at', { withTimezone: true }),
  },
  (t) => [uniqueIndex('lms_submissions_assign_student_uq').on(t.assignmentId, t.studentId)],
);

export const lmsLiveSessions = pgTable('lms_live_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  courseId: uuid('course_id')
    .notNull()
    .references(() => lmsCourses.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  provider: text('provider').notNull().default('internal_room'),
  scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(45),
  joinUrl: text('join_url').notNull(),
  recordingUrl: text('recording_url'),
  status: text('status').notNull().default('scheduled'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export interface LmsQuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  marks: number;
}

export const lmsQuizzes = pgTable('lms_quizzes', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  courseId: uuid('course_id')
    .notNull()
    .references(() => lmsCourses.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  opensAt: timestamp('opens_at', { withTimezone: true }).notNull(),
  closesAt: timestamp('closes_at', { withTimezone: true }).notNull(),
  isWindowLocked: boolean('is_window_locked').notNull().default(false),
  durationMinutes: integer('duration_minutes').notNull().default(30),
  maxMarks: integer('max_marks').notNull().default(10),
  questions: jsonb('questions').$type<LmsQuizQuestion[]>().notNull().default([]),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const lmsQuizSubmissions = pgTable(
  'lms_quiz_submissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    quizId: uuid('quiz_id')
      .notNull()
      .references(() => lmsQuizzes.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    answers: jsonb('answers').$type<Record<string, number>>().notNull().default({}),
    autoScore: integer('auto_score').notNull().default(0),
    status: text('status').notNull().default('submitted'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('lms_quiz_subs_quiz_student_uq').on(t.quizId, t.studentId)],
);

export const lmsPortfolios = pgTable('lms_portfolios', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  courseId: uuid('course_id').references(() => lmsCourses.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  artifactType: text('artifact_type').notNull().default('project'),
  artifactUrl: text('artifact_url'),
  reflectionText: text('reflection_text').notNull().default(''),
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const lmsDiscussions = pgTable('lms_discussions', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  courseId: uuid('course_id')
    .notNull()
    .references(() => lmsCourses.id, { onDelete: 'cascade' }),
  authorUserId: uuid('author_user_id').notNull(),
  authorRoleId: text('author_role_id').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  isPinned: boolean('is_pinned').notNull().default(false),
  isLocked: boolean('is_locked').notNull().default(false),
  isHidden: boolean('is_hidden').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
