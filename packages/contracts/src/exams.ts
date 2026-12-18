import { z } from 'zod';

export const CreateCurriculumOutcomeSchema = z.object({
  schoolId: z.string().uuid(),
  curriculumFrameworkId: z.string().uuid().optional(),
  gradeId: z.string().uuid(),
  subjectId: z.string().uuid(),
  code: z.string().min(2).max(40),
  title: z.string().min(2).max(240),
  competencyDomain: z.string().min(2).max(80).default('Cognitive'),
  bloomLevel: z
    .enum(['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'])
    .default('understand'),
});

export const CreateLessonPlanSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  sectionId: z.string().uuid(),
  subjectId: z.string().uuid(),
  unitTitle: z.string().min(2).max(160),
  objectives: z.string().min(5).max(2000),
  outcomeIds: z.array(z.string().uuid()).default([]),
  plannedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  submitForApproval: z.boolean().default(true),
});

export const ReviewLessonPlanSchema = z.object({
  decision: z.enum(['approved', 'revision_requested']),
  reviewNotes: z.string().max(1000).optional(),
});

export const CreateHomeworkSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  sectionId: z.string().uuid(),
  subjectId: z.string().uuid(),
  title: z.string().min(2).max(160),
  instructions: z.string().min(5).max(3000),
  dueAt: z.string().datetime(),
  maxMarks: z.number().int().min(1).max(1000).default(20),
  rubric: z
    .array(
      z.object({
        criterion: z.string().min(1).max(120),
        maxPoints: z.number().int().min(1).max(100),
      }),
    )
    .default([]),
});

export const SubmitHomeworkSchema = z.object({
  studentId: z.string().uuid(),
  submissionText: z.string().min(1).max(5000),
  attachmentUrl: z.string().max(500).optional(),
});

export const GradeHomeworkSchema = z.object({
  score: z.number().int().min(0).max(1000),
  feedback: z.string().max(1000).optional(),
});

export const LogSyllabusProgressSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  sectionId: z.string().uuid(),
  subjectId: z.string().uuid(),
  unitName: z.string().min(2).max(160),
  completionPct: z.number().int().min(0).max(100),
  diarySummary: z.string().max(1000).default(''),
});

export const CreateAcademicInterventionSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  studentId: z.string().uuid(),
  subjectId: z.string().uuid(),
  outcomeId: z.string().uuid().optional(),
  interventionType: z.enum(['remedial', 'enrichment']),
  actionPlan: z.string().min(5).max(1500),
});

export const UpdateAcademicInterventionSchema = z.object({
  status: z.enum(['in_progress', 'closed']),
  outcomeNotes: z.string().max(1000).optional(),
});

export const CreateExamTermSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(32),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const CreateExamSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  examTermId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  name: z.string().min(2).max(140),
  examType: z.enum(['unit_test', 'mid_term', 'final', 'practical', 'cbt']).default('mid_term'),
  gradingScale: z
    .array(
      z.object({
        grade: z.string().min(1).max(8),
        minPercent: z.number().int().min(0).max(100),
        maxPercent: z.number().int().min(0).max(100),
      }),
    )
    .default([
      { grade: 'A1', minPercent: 91, maxPercent: 100 },
      { grade: 'A2', minPercent: 81, maxPercent: 90 },
      { grade: 'B1', minPercent: 71, maxPercent: 80 },
      { grade: 'B2', minPercent: 61, maxPercent: 70 },
      { grade: 'C1', minPercent: 51, maxPercent: 60 },
      { grade: 'C2', minPercent: 41, maxPercent: 50 },
      { grade: 'D', minPercent: 33, maxPercent: 40 },
      { grade: 'E', minPercent: 0, maxPercent: 32 },
    ]),
});

export const CreateExamScheduleSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  examId: z.string().uuid(),
  gradeId: z.string().uuid(),
  subjectId: z.string().uuid(),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  roomId: z.string().uuid().optional(),
  invigilatorUserId: z.string().uuid().optional(),
  maxMarks: z.number().int().min(1).max(500).default(100),
  passMarks: z.number().int().min(0).max(500).default(33),
});

export const CreateQuestionBankSchema = z.object({
  schoolId: z.string().uuid(),
  gradeId: z.string().uuid(),
  subjectId: z.string().uuid(),
  name: z.string().min(2).max(140),
  blueprint: z.object({
    easyCount: z.number().int().min(0).max(200).default(2),
    mediumCount: z.number().int().min(0).max(200).default(2),
    hardCount: z.number().int().min(0).max(200).default(1),
    totalMarks: z.number().int().min(1).max(500).default(20),
    outcomeIds: z.array(z.string().uuid()).default([]),
  }),
});

export const AddQuestionSchema = z.object({
  outcomeId: z.string().uuid().optional(),
  questionType: z.enum(['mcq', 'short_answer', 'subjective']).default('mcq'),
  prompt: z.string().min(4).max(2000),
  options: z.array(z.string().min(1).max(400)).max(6).default([]),
  correctOptionIndex: z.number().int().min(0).max(5).optional(),
  marks: z.number().int().min(1).max(100).default(1),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
});

export const StartCbtAttemptSchema = z.object({
  examScheduleId: z.string().uuid(),
  questionBankId: z.string().uuid(),
  studentId: z.string().uuid(),
  durationMinutes: z.number().int().min(5).max(240).default(45),
});

export const AutosaveCbtAttemptSchema = z.object({
  answers: z.record(z.string(), z.union([z.number().int(), z.string()])),
});

export const CreateExamRubricSchema = z.object({
  schoolId: z.string().uuid(),
  subjectId: z.string().uuid(),
  outcomeId: z.string().uuid().optional(),
  title: z.string().min(2).max(160),
  criteria: z
    .array(
      z.object({
        criterion: z.string().min(2).max(160),
        levels: z
          .array(
            z.object({
              label: z.string().min(1).max(60),
              score: z.number().int().min(0).max(100),
              descriptor: z.string().max(400).default(''),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});

export const UpsertMarksBatchSchema = z.object({
  examId: z.string().uuid(),
  examScheduleId: z.string().uuid(),
  sectionId: z.string().uuid(),
  entries: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        rawMarks: z.number().int().min(0).max(500).default(0),
        isAbsent: z.boolean().default(false),
        rubricScores: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
        remarks: z.string().max(400).optional(),
      }),
    )
    .min(1)
    .max(200),
});

export const ApplyModerationSchema = z.object({
  strategy: z.enum(['grace_marks', 'percentage_boost', 'pass_lift']),
  deltaValue: z.number().int().min(0).max(50),
  rationale: z.string().min(5).max(500),
});

export const ApproveModerationSchema = z.object({
  approvalNotes: z.string().min(3).max(500),
});

export const PublishExamResultsSchema = z.object({
  templateName: z.string().min(2).max(100).default('CBSE Holistic Academic Term Card'),
  includeHpc: z.boolean().default(true),
  hpcReflectionsByStudent: z
    .record(
      z.string().uuid(),
      z.object({
        foundationalOrMiddleStage: z.string().max(80).default('Preparatory/Middle'),
        teacherObservation: z.string().max(800).default('Consistent classroom curiosity and peer collaboration.'),
        studentReflection: z.string().max(800).default('Enjoyed STEM labs and reading clubs.'),
        parentReflection: z.string().max(800).default('Encouraging structured reading at home.'),
        domains: z.record(z.string(), z.string()).default({
          cognitive: 'Proficient',
          socioEmotional: 'Exemplary',
          physical: 'Proficient',
          creative: 'Developing',
        }),
      }),
    )
    .default({}),
});

export const IssueAdmitCardsSchema = z.object({
  examId: z.string().uuid(),
  sectionId: z.string().uuid(),
  roomId: z.string().uuid().optional(),
  rollPrefix: z.string().min(1).max(16).default('EXM'),
});

export const RequestReevaluationSchema = z.object({
  marksEntryId: z.string().uuid(),
  reason: z.string().min(5).max(1000),
});

export const DecideReevaluationSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  revisedMarks: z.number().int().min(0).max(500).optional(),
  decisionNotes: z.string().min(3).max(800),
});
