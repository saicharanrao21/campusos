import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { students } from './admissions.js';
import { campuses, schools } from './core.js';
import { users } from './identity.js';
import {
  academicYears,
  curriculumFrameworks,
  grades,
  rooms,
  sections,
  subjects,
} from './school-setup.js';

export const curriculumOutcomes = pgTable(
  'curriculum_outcomes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id')
      .notNull()
      .references(() => schools.id, { onDelete: 'cascade' }),
    curriculumFrameworkId: uuid('curriculum_framework_id').references(() => curriculumFrameworks.id, {
      onDelete: 'set null',
    }),
    gradeId: uuid('grade_id')
      .notNull()
      .references(() => grades.id, { onDelete: 'cascade' }),
    subjectId: uuid('subject_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    title: text('title').notNull(),
    competencyDomain: text('competency_domain').notNull().default('Cognitive'),
    bloomLevel: text('bloom_level').notNull().default('understand'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('curriculum_outcomes_school_code_uq').on(t.schoolId, t.code)],
);

export const lessonPlans = pgTable('lesson_plans', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id')
    .notNull()
    .references(() => campuses.id, { onDelete: 'cascade' }),
  academicYearId: uuid('academic_year_id')
    .notNull()
    .references(() => academicYears.id, { onDelete: 'cascade' }),
  sectionId: uuid('section_id')
    .notNull()
    .references(() => sections.id, { onDelete: 'cascade' }),
  subjectId: uuid('subject_id')
    .notNull()
    .references(() => subjects.id, { onDelete: 'cascade' }),
  teacherUserId: uuid('teacher_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  unitTitle: text('unit_title').notNull(),
  objectives: text('objectives').notNull(),
  outcomeIds: jsonb('outcome_ids').$type<string[]>().notNull().default([]),
  plannedDate: text('planned_date').notNull(),
  status: text('status').notNull().default('draft'),
  reviewedByUserId: uuid('reviewed_by_user_id'),
  reviewNotes: text('review_notes'),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const homeworkAssignments = pgTable('homework_assignments', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id')
    .notNull()
    .references(() => campuses.id, { onDelete: 'cascade' }),
  academicYearId: uuid('academic_year_id')
    .notNull()
    .references(() => academicYears.id, { onDelete: 'cascade' }),
  sectionId: uuid('section_id')
    .notNull()
    .references(() => sections.id, { onDelete: 'cascade' }),
  subjectId: uuid('subject_id')
    .notNull()
    .references(() => subjects.id, { onDelete: 'cascade' }),
  teacherUserId: uuid('teacher_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  title: text('title').notNull(),
  instructions: text('instructions').notNull(),
  dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
  maxMarks: integer('max_marks').notNull().default(20),
  rubric: jsonb('rubric').$type<{ criterion: string; maxPoints: number }[]>().notNull().default([]),
  status: text('status').notNull().default('published'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const homeworkSubmissions = pgTable(
  'homework_submissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    assignmentId: uuid('assignment_id')
      .notNull()
      .references(() => homeworkAssignments.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    submissionText: text('submission_text').notNull(),
    attachmentUrl: text('attachment_url'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
    score: integer('score'),
    feedback: text('feedback'),
    gradedByUserId: uuid('graded_by_user_id'),
    gradedAt: timestamp('graded_at', { withTimezone: true }),
    status: text('status').notNull().default('submitted'),
  },
  (t) => [uniqueIndex('hw_submission_assignment_student_uq').on(t.assignmentId, t.studentId)],
);

export const syllabusProgress = pgTable('syllabus_progress', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  academicYearId: uuid('academic_year_id').notNull(),
  sectionId: uuid('section_id')
    .notNull()
    .references(() => sections.id, { onDelete: 'cascade' }),
  subjectId: uuid('subject_id')
    .notNull()
    .references(() => subjects.id, { onDelete: 'cascade' }),
  unitName: text('unit_name').notNull(),
  completionPct: integer('completion_pct').notNull().default(0),
  diarySummary: text('diary_summary').notNull().default(''),
  loggedByUserId: uuid('logged_by_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  reviewedByUserId: uuid('reviewed_by_user_id'),
  status: text('status').notNull().default('logged'),
  loggedAt: timestamp('logged_at', { withTimezone: true }).defaultNow().notNull(),
});

export const academicInterventions = pgTable('academic_interventions', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  subjectId: uuid('subject_id')
    .notNull()
    .references(() => subjects.id, { onDelete: 'cascade' }),
  outcomeId: uuid('outcome_id').references(() => curriculumOutcomes.id, { onDelete: 'set null' }),
  interventionType: text('intervention_type').notNull(),
  actionPlan: text('action_plan').notNull(),
  createdByUserId: uuid('created_by_user_id').notNull(),
  status: text('status').notNull().default('open'),
  outcomeNotes: text('outcome_notes'),
  closedAt: timestamp('closed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const examTerms = pgTable(
  'exam_terms',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id')
      .notNull()
      .references(() => campuses.id, { onDelete: 'cascade' }),
    academicYearId: uuid('academic_year_id')
      .notNull()
      .references(() => academicYears.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    code: text('code').notNull(),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('exam_terms_campus_ay_code_uq').on(t.campusId, t.academicYearId, t.code)],
);

export const exams = pgTable('exams', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id')
    .notNull()
    .references(() => campuses.id, { onDelete: 'cascade' }),
  examTermId: uuid('exam_term_id')
    .notNull()
    .references(() => examTerms.id, { onDelete: 'cascade' }),
  academicYearId: uuid('academic_year_id')
    .notNull()
    .references(() => academicYears.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  examType: text('exam_type').notNull().default('mid_term'),
  gradingScale: jsonb('grading_scale')
    .$type<{ grade: string; minPercent: number; maxPercent: number }[]>()
    .notNull()
    .default([]),
  moderationStatus: text('moderation_status').notNull().default('pending'),
  moderationRule: jsonb('moderation_rule').$type<Record<string, unknown>>(),
  moderatedByUserId: uuid('moderated_by_user_id'),
  approvedByUserId: uuid('approved_by_user_id'),
  approvalNotes: text('approval_notes'),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  publishedByUserId: uuid('published_by_user_id'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const examSchedules = pgTable(
  'exam_schedules',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    examId: uuid('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    gradeId: uuid('grade_id')
      .notNull()
      .references(() => grades.id, { onDelete: 'cascade' }),
    subjectId: uuid('subject_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'cascade' }),
    examDate: text('exam_date').notNull(),
    startTime: text('start_time').notNull(),
    endTime: text('end_time').notNull(),
    roomId: uuid('room_id').references(() => rooms.id, { onDelete: 'set null' }),
    invigilatorUserId: uuid('invigilator_user_id'),
    maxMarks: integer('max_marks').notNull().default(100),
    passMarks: integer('pass_marks').notNull().default(33),
    seatingLayout: jsonb('seating_layout').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('exam_schedules_exam_grade_subj_uq').on(t.examId, t.gradeId, t.subjectId)],
);

export const questionBanks = pgTable('question_banks', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  gradeId: uuid('grade_id')
    .notNull()
    .references(() => grades.id, { onDelete: 'cascade' }),
  subjectId: uuid('subject_id')
    .notNull()
    .references(() => subjects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  blueprint: jsonb('blueprint').$type<Record<string, unknown>>().notNull().default({}),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const questions = pgTable('questions', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  questionBankId: uuid('question_bank_id')
    .notNull()
    .references(() => questionBanks.id, { onDelete: 'cascade' }),
  outcomeId: uuid('outcome_id').references(() => curriculumOutcomes.id, { onDelete: 'set null' }),
  questionType: text('question_type').notNull().default('mcq'),
  prompt: text('prompt').notNull(),
  options: jsonb('options').$type<string[]>().notNull().default([]),
  correctOptionIndex: integer('correct_option_index'),
  marks: integer('marks').notNull().default(1),
  difficulty: text('difficulty').notNull().default('medium'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const cbtAttempts = pgTable(
  'cbt_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    examScheduleId: uuid('exam_schedule_id')
      .notNull()
      .references(() => examSchedules.id, { onDelete: 'cascade' }),
    questionBankId: uuid('question_bank_id')
      .notNull()
      .references(() => questionBanks.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    questionIds: jsonb('question_ids').$type<string[]>().notNull().default([]),
    answers: jsonb('answers').$type<Record<string, number | string>>().notNull().default({}),
    autosavedAt: timestamp('autosaved_at', { withTimezone: true }),
    startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    autoScore: integer('auto_score'),
    status: text('status').notNull().default('in_progress'),
  },
  (t) => [uniqueIndex('cbt_attempts_sched_student_uq').on(t.examScheduleId, t.studentId)],
);

export const examRubrics = pgTable('exam_rubrics', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  subjectId: uuid('subject_id')
    .notNull()
    .references(() => subjects.id, { onDelete: 'cascade' }),
  outcomeId: uuid('outcome_id').references(() => curriculumOutcomes.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  criteria: jsonb('criteria').$type<Record<string, unknown>[]>().notNull().default([]),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const marksEntries = pgTable(
  'marks_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    examId: uuid('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    examScheduleId: uuid('exam_schedule_id')
      .notNull()
      .references(() => examSchedules.id, { onDelete: 'cascade' }),
    sectionId: uuid('section_id')
      .notNull()
      .references(() => sections.id, { onDelete: 'cascade' }),
    subjectId: uuid('subject_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    rawMarks: integer('raw_marks').notNull().default(0),
    moderatedMarks: integer('moderated_marks').notNull().default(0),
    isAbsent: boolean('is_absent').notNull().default(false),
    rubricScores: jsonb('rubric_scores').$type<Record<string, string | number>>().notNull().default({}),
    gradeLetter: text('grade_letter').notNull().default('E'),
    remarks: text('remarks'),
    enteredByUserId: uuid('entered_by_user_id').notNull(),
    moderationApplied: boolean('moderation_applied').notNull().default(false),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('marks_entries_sched_student_uq').on(t.examScheduleId, t.studentId),
    index('marks_entries_section_subject_idx').on(t.sectionId, t.subjectId),
  ],
);

export const admitCards = pgTable(
  'admit_cards',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    examId: uuid('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    rollNumber: text('roll_number').notNull(),
    roomId: uuid('room_id').references(() => rooms.id, { onDelete: 'set null' }),
    seatNumber: text('seat_number').notNull(),
    verificationToken: text('verification_token').notNull(),
    status: text('status').notNull().default('issued'),
    issuedAt: timestamp('issued_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('admit_cards_exam_student_uq').on(t.examId, t.studentId),
    uniqueIndex('admit_cards_token_uq').on(t.verificationToken),
  ],
);

export const reportCards = pgTable(
  'report_cards',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    examId: uuid('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    cardType: text('card_type').notNull().default('academic_report'),
    templateName: text('template_name').notNull(),
    summaryJson: jsonb('summary_json').$type<Record<string, unknown>>().notNull().default({}),
    overallPercentageBp: integer('overall_percentage_bp').notNull().default(0),
    status: text('status').notNull().default('published'),
    publishedByUserId: uuid('published_by_user_id'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    verificationToken: text('verification_token').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('report_cards_exam_student_type_uq').on(t.examId, t.studentId, t.cardType),
    uniqueIndex('report_cards_token_uq').on(t.verificationToken),
  ],
);

export const marksReevaluationRequests = pgTable('marks_reevaluation_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  marksEntryId: uuid('marks_entry_id')
    .notNull()
    .references(() => marksEntries.id, { onDelete: 'cascade' }),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  requestedByUserId: uuid('requested_by_user_id').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'),
  previousMarks: integer('previous_marks').notNull(),
  revisedMarks: integer('revised_marks'),
  decisionNotes: text('decision_notes'),
  decidedByUserId: uuid('decided_by_user_id'),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
