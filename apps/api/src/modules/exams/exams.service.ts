import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  type AddQuestionSchema,
  type ApplyModerationSchema,
  type ApproveModerationSchema,
  type AutosaveCbtAttemptSchema,
  type CreateAcademicInterventionSchema,
  type CreateCurriculumOutcomeSchema,
  type CreateExamRubricSchema,
  type CreateExamScheduleSchema,
  type CreateExamSchema,
  type CreateExamTermSchema,
  type CreateHomeworkSchema,
  type CreateLessonPlanSchema,
  type CreateQuestionBankSchema,
  type DecideReevaluationSchema,
  type GradeHomeworkSchema,
  type IssueAdmitCardsSchema,
  type LogSyllabusProgressSchema,
  type PublishExamResultsSchema,
  type RequestReevaluationSchema,
  type ReviewLessonPlanSchema,
  type StartCbtAttemptSchema,
  type SubmitHomeworkSchema,
  type UpdateAcademicInterventionSchema,
  type UpsertMarksBatchSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import type { CampusOsTransaction } from '../../database/rls.js';
import {
  academicInterventions,
  academicYears,
  admitCards,
  campuses,
  cbtAttempts,
  curriculumOutcomes,
  enrolments,
  examRubrics,
  examSchedules,
  exams,
  examTerms,
  grades,
  guardians,
  homeworkAssignments,
  homeworkSubmissions,
  lessonPlans,
  marksEntries,
  marksReevaluationRequests,
  questionBanks,
  questions,
  reportCards,
  rooms,
  schools,
  sections,
  studentGuardians,
  students,
  subjectAllocations,
  subjects,
  syllabusProgress,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

@Injectable()
export class ExamsService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
  ) {}

  private assertScope(actor: AuthenticatedActor, schoolId: string, campusId?: string | null) {
    if (actor.scope.schoolId && actor.scope.schoolId !== schoolId) {
      throw new ForbiddenException('School-scoped user cannot mutate another school');
    }
    if (campusId && actor.scope.campusId && actor.scope.campusId !== campusId) {
      throw new ForbiddenException('Campus-scoped user cannot mutate another campus');
    }
  }

  private async getTeacherAllocationKeys(tx: CampusOsTransaction, teacherUserId: string) {
    const allocs = await tx
      .select({ sectionId: subjectAllocations.sectionId, subjectId: subjectAllocations.subjectId })
      .from(subjectAllocations)
      .where(eq(subjectAllocations.teacherUserId, teacherUserId));
    return new Set(allocs.map((a) => `${a.sectionId}:${a.subjectId}`));
  }

  private async assertTeacherSubjectSectionScope(
    tx: CampusOsTransaction,
    actor: AuthenticatedActor,
    sectionId: string,
    subjectId: string,
  ) {
    if (actor.roleId !== 'ROLE-012') return;
    const allocs = await tx
      .select({ id: subjectAllocations.id })
      .from(subjectAllocations)
      .where(
        and(
          eq(subjectAllocations.teacherUserId, actor.userId),
          eq(subjectAllocations.sectionId, sectionId),
          eq(subjectAllocations.subjectId, subjectId),
        ),
      )
      .limit(1);
    if (!allocs.length) {
      throw new ForbiddenException(
        'Teacher is not allocated to this section and subject and cannot access or modify its academic/exam records',
      );
    }
  }

  private computeGradeLetter(
    marks: number,
    maxMarks: number,
    scale: { grade: string; minPercent: number; maxPercent: number }[],
    isAbsent: boolean,
  ): string {
    if (isAbsent) return 'AB';
    const pct = maxMarks > 0 ? Math.round((marks * 100) / maxMarks) : 0;
    const sorted = [...scale].sort((a, b) => b.minPercent - a.minPercent);
    const match = sorted.find((row) => pct >= row.minPercent && pct <= row.maxPercent);
    return match?.grade ?? (pct >= 33 ? 'P' : 'E');
  }

  async getOverview(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [
          schoolList,
          campusList,
          ayList,
          gradeList,
          sectionList,
          subjectList,
          roomList,
          studentList,
          outcomeList,
          lessonList,
          homeworkList,
          syllabusList,
          interventionList,
          termList,
          examList,
          scheduleList,
          bankList,
          rubricList,
          markList,
          admitList,
          reportList,
          reevalList,
        ] = await Promise.all([
          tx.select().from(schools).orderBy(asc(schools.name)),
          tx.select().from(campuses).orderBy(asc(campuses.name)),
          tx.select().from(academicYears).orderBy(desc(academicYears.createdAt)),
          tx.select().from(grades).orderBy(asc(grades.sortOrder)),
          tx.select().from(sections).orderBy(asc(sections.name)),
          tx.select().from(subjects).orderBy(asc(subjects.code)),
          tx.select().from(rooms).orderBy(asc(rooms.code)),
          tx.select().from(students).orderBy(asc(students.firstName)),
          tx.select().from(curriculumOutcomes).orderBy(asc(curriculumOutcomes.code)),
          tx.select().from(lessonPlans).orderBy(desc(lessonPlans.createdAt)),
          tx.select().from(homeworkAssignments).orderBy(desc(homeworkAssignments.createdAt)),
          tx.select().from(syllabusProgress).orderBy(desc(syllabusProgress.loggedAt)),
          tx.select().from(academicInterventions).orderBy(desc(academicInterventions.createdAt)),
          tx.select().from(examTerms).orderBy(desc(examTerms.createdAt)),
          tx.select().from(exams).orderBy(desc(exams.createdAt)),
          tx.select().from(examSchedules).orderBy(asc(examSchedules.examDate)),
          tx.select().from(questionBanks).orderBy(desc(questionBanks.createdAt)),
          tx.select().from(examRubrics).orderBy(desc(examRubrics.createdAt)),
          tx.select().from(marksEntries).orderBy(desc(marksEntries.updatedAt)),
          tx.select().from(admitCards).orderBy(desc(admitCards.issuedAt)),
          tx.select().from(reportCards).orderBy(desc(reportCards.createdAt)),
          tx.select().from(marksReevaluationRequests).orderBy(desc(marksReevaluationRequests.createdAt)),
        ]);

        const teacherKeys =
          actor.roleId === 'ROLE-012' ? await this.getTeacherAllocationKeys(tx, actor.userId) : null;

        return {
          schools: schoolList,
          campuses: campusList,
          academicYears: ayList,
          grades: gradeList,
          sections: sectionList,
          subjects: subjectList,
          rooms: roomList,
          students: studentList.map((s) => ({
            id: s.id,
            admissionNumber: s.admissionNumber,
            fullName: `${s.firstName} ${s.lastName}`.trim(),
            campusId: s.campusId,
            currentGradeId: s.currentGradeId,
            currentSectionId: s.currentSectionId,
          })),
          outcomes: outcomeList,
          lessonPlans: teacherKeys
            ? lessonList.filter((l) => teacherKeys.has(`${l.sectionId}:${l.subjectId}`))
            : lessonList,
          homeworkAssignments: teacherKeys
            ? homeworkList.filter((h) => teacherKeys.has(`${h.sectionId}:${h.subjectId}`))
            : homeworkList,
          syllabusProgress: teacherKeys
            ? syllabusList.filter((sp) => teacherKeys.has(`${sp.sectionId}:${sp.subjectId}`))
            : syllabusList,
          interventions: interventionList,
          examTerms: termList,
          exams: examList,
          examSchedules: scheduleList,
          questionBanks: bankList,
          rubrics: rubricList,
          marksEntries: teacherKeys
            ? markList.filter((m) => teacherKeys.has(`${m.sectionId}:${m.subjectId}`))
            : markList,
          admitCards: teacherKeys ? [] : admitList,
          reportCards: teacherKeys ? [] : reportList,
          reevaluations: teacherKeys ? [] : reevalList,
        };
      },
    );
  }

  async createOutcome(actor: AuthenticatedActor, input: z.infer<typeof CreateCurriculumOutcomeSchema>) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [created] = await tx
          .insert(curriculumOutcomes)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            curriculumFrameworkId: input.curriculumFrameworkId ?? null,
            gradeId: input.gradeId,
            subjectId: input.subjectId,
            code: input.code,
            title: input.title,
            competencyDomain: input.competencyDomain,
            bloomLevel: input.bloomLevel,
          })
          .returning();
        return created;
      },
    );
  }

  async createLessonPlan(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateLessonPlanSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        await this.assertTeacherSubjectSectionScope(tx, actor, input.sectionId, input.subjectId);
        const [created] = await tx
          .insert(lessonPlans)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            academicYearId: input.academicYearId,
            sectionId: input.sectionId,
            subjectId: input.subjectId,
            teacherUserId: actor.userId,
            unitTitle: input.unitTitle,
            objectives: input.objectives,
            outcomeIds: input.outcomeIds,
            plannedDate: input.plannedDate,
            status: input.submitForApproval ? 'submitted' : 'draft',
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId!, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'exams.lesson_plan.created',
          entityType: 'lesson_plan',
          entityId: created!.id,
          correlationId,
          diff: { unitTitle: input.unitTitle, sectionId: input.sectionId },
        });
        return created;
      },
    );
  }

  async reviewLessonPlan(
    actor: AuthenticatedActor,
    planId: string,
    input: z.infer<typeof ReviewLessonPlanSchema>,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [existing] = await tx.select().from(lessonPlans).where(eq(lessonPlans.id, planId)).limit(1);
        if (!existing) throw new NotFoundException('Lesson plan not found');
        this.assertScope(actor, existing.schoolId, existing.campusId);

        const [updated] = await tx
          .update(lessonPlans)
          .set({
            status: input.decision,
            reviewNotes: input.reviewNotes ?? null,
            reviewedByUserId: actor.userId,
            reviewedAt: new Date(),
          })
          .where(eq(lessonPlans.id, planId))
          .returning();
        return updated;
      },
    );
  }

  async createHomework(actor: AuthenticatedActor, input: z.infer<typeof CreateHomeworkSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        await this.assertTeacherSubjectSectionScope(tx, actor, input.sectionId, input.subjectId);
        const [created] = await tx
          .insert(homeworkAssignments)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            academicYearId: input.academicYearId,
            sectionId: input.sectionId,
            subjectId: input.subjectId,
            teacherUserId: actor.userId,
            title: input.title,
            instructions: input.instructions,
            dueAt: new Date(input.dueAt),
            maxMarks: input.maxMarks,
            rubric: input.rubric,
          })
          .returning();
        return created;
      },
    );
  }

  async submitHomework(
    actor: AuthenticatedActor,
    assignmentId: string,
    input: z.infer<typeof SubmitHomeworkSchema>,
  ) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, userId: actor.userId },
      async (tx) => {
        const [assignment] = await tx
          .select()
          .from(homeworkAssignments)
          .where(eq(homeworkAssignments.id, assignmentId))
          .limit(1);
        if (!assignment) throw new NotFoundException('Homework assignment not found');
        await this.assertPortalStudentAccess(tx, actor, input.studentId);

        const [sub] = await tx
          .insert(homeworkSubmissions)
          .values({
            organizationId: assignment.organizationId,
            schoolId: assignment.schoolId,
            campusId: assignment.campusId,
            assignmentId,
            studentId: input.studentId,
            submissionText: input.submissionText,
            attachmentUrl: input.attachmentUrl ?? null,
            status: 'submitted',
          })
          .onConflictDoUpdate({
            target: [homeworkSubmissions.assignmentId, homeworkSubmissions.studentId],
            set: {
              submissionText: input.submissionText,
              attachmentUrl: input.attachmentUrl ?? null,
              submittedAt: new Date(),
              status: 'submitted',
            },
          })
          .returning();
        return sub;
      },
    );
  }

  async gradeHomework(
    actor: AuthenticatedActor,
    submissionId: string,
    input: z.infer<typeof GradeHomeworkSchema>,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [sub] = await tx
          .select()
          .from(homeworkSubmissions)
          .where(eq(homeworkSubmissions.id, submissionId))
          .limit(1);
        if (!sub) throw new NotFoundException('Homework submission not found');
        const [assignment] = await tx
          .select()
          .from(homeworkAssignments)
          .where(eq(homeworkAssignments.id, sub.assignmentId))
          .limit(1);
        if (!assignment) throw new NotFoundException('Homework assignment not found');
        await this.assertTeacherSubjectSectionScope(tx, actor, assignment.sectionId, assignment.subjectId);
        if (input.score > assignment.maxMarks) {
          throw new BadRequestException(`Score cannot exceed maxMarks (${assignment.maxMarks})`);
        }
        const [updated] = await tx
          .update(homeworkSubmissions)
          .set({
            score: input.score,
            feedback: input.feedback ?? null,
            gradedByUserId: actor.userId,
            gradedAt: new Date(),
            status: 'graded',
          })
          .where(eq(homeworkSubmissions.id, submissionId))
          .returning();
        return updated;
      },
    );
  }

  async logSyllabusProgress(actor: AuthenticatedActor, input: z.infer<typeof LogSyllabusProgressSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        await this.assertTeacherSubjectSectionScope(tx, actor, input.sectionId, input.subjectId);
        const [created] = await tx
          .insert(syllabusProgress)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            academicYearId: input.academicYearId,
            sectionId: input.sectionId,
            subjectId: input.subjectId,
            unitName: input.unitName,
            completionPct: input.completionPct,
            diarySummary: input.diarySummary,
            loggedByUserId: actor.userId,
          })
          .returning();
        return created;
      },
    );
  }

  async createIntervention(actor: AuthenticatedActor, input: z.infer<typeof CreateAcademicInterventionSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [created] = await tx
          .insert(academicInterventions)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            studentId: input.studentId,
            subjectId: input.subjectId,
            outcomeId: input.outcomeId ?? null,
            interventionType: input.interventionType,
            actionPlan: input.actionPlan,
            createdByUserId: actor.userId,
          })
          .returning();
        return created;
      },
    );
  }

  async updateIntervention(
    actor: AuthenticatedActor,
    interventionId: string,
    input: z.infer<typeof UpdateAcademicInterventionSchema>,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(academicInterventions)
          .where(eq(academicInterventions.id, interventionId))
          .limit(1);
        if (!existing) throw new NotFoundException('Intervention not found');
        this.assertScope(actor, existing.schoolId, existing.campusId);

        const [updated] = await tx
          .update(academicInterventions)
          .set({
            status: input.status,
            outcomeNotes: input.outcomeNotes ?? existing.outcomeNotes,
            closedAt: input.status === 'closed' ? new Date() : null,
          })
          .where(eq(academicInterventions.id, interventionId))
          .returning();
        return updated;
      },
    );
  }

  async createExamTerm(actor: AuthenticatedActor, input: z.infer<typeof CreateExamTermSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [created] = await tx
          .insert(examTerms)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            academicYearId: input.academicYearId,
            name: input.name,
            code: input.code,
            startDate: input.startDate,
            endDate: input.endDate,
          })
          .returning();
        return created;
      },
    );
  }

  async createExam(actor: AuthenticatedActor, input: z.infer<typeof CreateExamSchema>, correlationId: string) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [created] = await tx
          .insert(exams)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            examTermId: input.examTermId,
            academicYearId: input.academicYearId,
            name: input.name,
            examType: input.examType,
            gradingScale: input.gradingScale,
            moderationStatus: 'pending',
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId!, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'exams.exam.created',
          entityType: 'exam',
          entityId: created!.id,
          correlationId,
          diff: { name: input.name, examType: input.examType },
        });
        return created;
      },
    );
  }

  async createExamSchedule(actor: AuthenticatedActor, input: z.infer<typeof CreateExamScheduleSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [created] = await tx
          .insert(examSchedules)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            examId: input.examId,
            gradeId: input.gradeId,
            subjectId: input.subjectId,
            examDate: input.examDate,
            startTime: input.startTime,
            endTime: input.endTime,
            roomId: input.roomId ?? null,
            invigilatorUserId: input.invigilatorUserId ?? null,
            maxMarks: input.maxMarks,
            passMarks: input.passMarks,
          })
          .returning();
        return created;
      },
    );
  }

  async createQuestionBank(actor: AuthenticatedActor, input: z.infer<typeof CreateQuestionBankSchema>) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [created] = await tx
          .insert(questionBanks)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            gradeId: input.gradeId,
            subjectId: input.subjectId,
            name: input.name,
            blueprint: input.blueprint,
            createdByUserId: actor.userId,
          })
          .returning();
        return created;
      },
    );
  }

  async addQuestion(actor: AuthenticatedActor, bankId: string, input: z.infer<typeof AddQuestionSchema>) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: actor.scope.schoolId, userId: actor.userId },
      async (tx) => {
        const [bank] = await tx.select().from(questionBanks).where(eq(questionBanks.id, bankId)).limit(1);
        if (!bank) throw new NotFoundException('Question bank not found');
        this.assertScope(actor, bank.schoolId);
        if (input.questionType === 'mcq' && (input.options.length < 2 || input.correctOptionIndex === undefined)) {
          throw new BadRequestException('MCQ questions require at least 2 options and a correctOptionIndex');
        }
        const [created] = await tx
          .insert(questions)
          .values({
            organizationId: bank.organizationId,
            schoolId: bank.schoolId,
            questionBankId: bankId,
            outcomeId: input.outcomeId ?? null,
            questionType: input.questionType,
            prompt: input.prompt,
            options: input.options,
            correctOptionIndex: input.correctOptionIndex ?? null,
            marks: input.marks,
            difficulty: input.difficulty,
          })
          .returning();
        return created;
      },
    );
  }

  async generateBlueprintPaper(actor: AuthenticatedActor, bankId: string) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: actor.scope.schoolId, userId: actor.userId },
      async (tx) => {
        const [bank] = await tx.select().from(questionBanks).where(eq(questionBanks.id, bankId)).limit(1);
        if (!bank) throw new NotFoundException('Question bank not found');
        this.assertScope(actor, bank.schoolId);
        const bankQuestions = await tx
          .select()
          .from(questions)
          .where(eq(questions.questionBankId, bankId));
        const bp = bank.blueprint as {
          easyCount?: number;
          mediumCount?: number;
          hardCount?: number;
        };
        const selected = [
          ...bankQuestions.filter((q) => q.difficulty === 'easy').slice(0, bp.easyCount ?? 1),
          ...bankQuestions.filter((q) => q.difficulty === 'medium').slice(0, bp.mediumCount ?? 1),
          ...bankQuestions.filter((q) => q.difficulty === 'hard').slice(0, bp.hardCount ?? 0),
        ];
        return {
          bankId: bank.id,
          bankName: bank.name,
          blueprint: bank.blueprint,
          availableCount: bankQuestions.length,
          selectedCount: selected.length,
          totalSelectedMarks: selected.reduce((sum, q) => sum + q.marks, 0),
          questions: selected.map((q) => ({
            id: q.id,
            prompt: q.prompt,
            difficulty: q.difficulty,
            marks: q.marks,
            questionType: q.questionType,
            options: q.options,
          })),
        };
      },
    );
  }

  async createRubric(actor: AuthenticatedActor, input: z.infer<typeof CreateExamRubricSchema>) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [created] = await tx
          .insert(examRubrics)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            subjectId: input.subjectId,
            outcomeId: input.outcomeId ?? null,
            title: input.title,
            criteria: input.criteria,
            createdByUserId: actor.userId,
          })
          .returning();
        return created;
      },
    );
  }

  private async assertPortalStudentAccess(
    tx: CampusOsTransaction,
    actor: AuthenticatedActor,
    studentId: string,
  ) {
    if (actor.roleId === 'ROLE-017') {
      const guardianRows = await tx
        .select({ id: guardians.id })
        .from(guardians)
        .where(eq(guardians.userId, actor.userId));
      const gIds = guardianRows.map((g) => g.id);
      if (!gIds.length) throw new ForbiddenException('Guardian profile not linked');
      const links = await tx
        .select()
        .from(studentGuardians)
        .where(
          and(
            eq(studentGuardians.studentId, studentId),
            inArray(studentGuardians.guardianId, gIds),
          ),
        )
        .limit(1);
      if (!links.length) throw new ForbiddenException('Guardian cannot access unlinked student');
    } else if (actor.roleId === 'ROLE-018') {
      const [stu] = await tx
        .select({ id: students.id })
        .from(students)
        .where(and(eq(students.id, studentId), eq(students.userId, actor.userId)))
        .limit(1);
      if (!stu) throw new ForbiddenException('Student can only access own academic record');
    }
  }

  async startCbtAttempt(actor: AuthenticatedActor, input: z.infer<typeof StartCbtAttemptSchema>) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, userId: actor.userId },
      async (tx) => {
        await this.assertPortalStudentAccess(tx, actor, input.studentId);
        const [sched] = await tx
          .select()
          .from(examSchedules)
          .where(eq(examSchedules.id, input.examScheduleId))
          .limit(1);
        if (!sched) throw new NotFoundException('Exam schedule not found');

        const [existing] = await tx
          .select()
          .from(cbtAttempts)
          .where(
            and(
              eq(cbtAttempts.examScheduleId, input.examScheduleId),
              eq(cbtAttempts.studentId, input.studentId),
            ),
          )
          .limit(1);
        if (existing) return existing;

        const qRows = await tx
          .select()
          .from(questions)
          .where(eq(questions.questionBankId, input.questionBankId));
        if (!qRows.length) throw new BadRequestException('Question bank has no questions');

        const expiresAt = new Date(Date.now() + input.durationMinutes * 60_000);
        const [created] = await tx
          .insert(cbtAttempts)
          .values({
            organizationId: sched.organizationId,
            schoolId: sched.schoolId,
            campusId: sched.campusId,
            examScheduleId: sched.id,
            questionBankId: input.questionBankId,
            studentId: input.studentId,
            questionIds: qRows.map((q) => q.id),
            expiresAt,
            status: 'in_progress',
          })
          .returning();

        return {
          ...created,
          questions: qRows.map((q) => ({
            id: q.id,
            prompt: q.prompt,
            questionType: q.questionType,
            options: q.options,
            marks: q.marks,
          })),
        };
      },
    );
  }

  async autosaveCbtAttempt(
    actor: AuthenticatedActor,
    attemptId: string,
    input: z.infer<typeof AutosaveCbtAttemptSchema>,
  ) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, userId: actor.userId },
      async (tx) => {
        const [attempt] = await tx.select().from(cbtAttempts).where(eq(cbtAttempts.id, attemptId)).limit(1);
        if (!attempt) throw new NotFoundException('CBT attempt not found');
        await this.assertPortalStudentAccess(tx, actor, attempt.studentId);
        if (attempt.status !== 'in_progress') {
          throw new ConflictException('CBT attempt is already submitted and locked');
        }
        if (new Date() > attempt.expiresAt) {
          throw new ConflictException('CBT assessment window has expired');
        }
        const [updated] = await tx
          .update(cbtAttempts)
          .set({
            answers: { ...(attempt.answers ?? {}), ...input.answers },
            autosavedAt: new Date(),
          })
          .where(eq(cbtAttempts.id, attemptId))
          .returning();
        return updated;
      },
    );
  }

  async submitCbtAttempt(
    actor: AuthenticatedActor,
    attemptId: string,
    input: z.infer<typeof AutosaveCbtAttemptSchema> | undefined,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, userId: actor.userId },
      async (tx) => {
        const [attempt] = await tx.select().from(cbtAttempts).where(eq(cbtAttempts.id, attemptId)).limit(1);
        if (!attempt) throw new NotFoundException('CBT attempt not found');
        await this.assertPortalStudentAccess(tx, actor, attempt.studentId);
        if (attempt.status !== 'in_progress') {
          return attempt; // idempotent replay
        }

        const mergedAnswers = { ...(attempt.answers ?? {}), ...(input?.answers ?? {}) };
        const bankQuestions = await tx
          .select()
          .from(questions)
          .where(eq(questions.questionBankId, attempt.questionBankId));
        let score = 0;
        for (const q of bankQuestions) {
          if (q.questionType === 'mcq' && q.correctOptionIndex !== null) {
            const ans = mergedAnswers[q.id];
            if (ans === q.correctOptionIndex) score += q.marks;
          }
        }

        const [submitted] = await tx
          .update(cbtAttempts)
          .set({
            answers: mergedAnswers,
            autoScore: score,
            submittedAt: new Date(),
            status: 'submitted',
          })
          .where(eq(cbtAttempts.id, attemptId))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: attempt.organizationId, schoolId: attempt.schoolId, campusId: attempt.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'exams.cbt.submitted',
          entityType: 'cbt_attempt',
          entityId: attempt.id,
          correlationId,
          diff: { autoScore: score },
        });

        return submitted;
      },
    );
  }

  async getSectionSubjectMarks(
    actor: AuthenticatedActor,
    examScheduleId: string,
    sectionId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [sched] = await tx
          .select()
          .from(examSchedules)
          .where(eq(examSchedules.id, examScheduleId))
          .limit(1);
        if (!sched) throw new NotFoundException('Exam schedule not found');
        this.assertScope(actor, sched.schoolId, sched.campusId);
        await this.assertTeacherSubjectSectionScope(tx, actor, sectionId, sched.subjectId);

        const rows = await tx
          .select()
          .from(marksEntries)
          .where(
            and(
              eq(marksEntries.examScheduleId, examScheduleId),
              eq(marksEntries.sectionId, sectionId),
            ),
          )
          .orderBy(asc(marksEntries.studentId));
        return { examScheduleId, sectionId, subjectId: sched.subjectId, entries: rows };
      },
    );
  }

  async upsertMarksBatch(
    actor: AuthenticatedActor,
    input: z.infer<typeof UpsertMarksBatchSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [exam] = await tx.select().from(exams).where(eq(exams.id, input.examId)).limit(1);
        const [sched] = await tx
          .select()
          .from(examSchedules)
          .where(eq(examSchedules.id, input.examScheduleId))
          .limit(1);
        if (!exam || !sched || sched.examId !== exam.id) {
          throw new NotFoundException('Exam or exam schedule not found');
        }
        this.assertScope(actor, exam.schoolId, exam.campusId);
        await this.assertTeacherSubjectSectionScope(tx, actor, input.sectionId, sched.subjectId);
        if (exam.moderationStatus === 'published') {
          throw new ConflictException('Marks cannot be overwritten after publication; use re-evaluation workflow');
        }

        const results = [];
        for (const item of input.entries) {
          if (item.rawMarks > sched.maxMarks) {
            throw new BadRequestException(`Marks ${item.rawMarks} exceed schedule maxMarks ${sched.maxMarks}`);
          }
          const effectiveMarks = item.isAbsent ? 0 : item.rawMarks;
          const gradeLetter = this.computeGradeLetter(
            effectiveMarks,
            sched.maxMarks,
            exam.gradingScale,
            item.isAbsent,
          );
          const [saved] = await tx
            .insert(marksEntries)
            .values({
              organizationId: exam.organizationId,
              schoolId: exam.schoolId,
              campusId: exam.campusId,
              examId: exam.id,
              examScheduleId: sched.id,
              sectionId: input.sectionId,
              subjectId: sched.subjectId,
              studentId: item.studentId,
              rawMarks: effectiveMarks,
              moderatedMarks: effectiveMarks,
              isAbsent: item.isAbsent,
              rubricScores: item.rubricScores,
              gradeLetter,
              remarks: item.remarks ?? null,
              enteredByUserId: actor.userId,
            })
            .onConflictDoUpdate({
              target: [marksEntries.examScheduleId, marksEntries.studentId],
              set: {
                rawMarks: effectiveMarks,
                moderatedMarks: effectiveMarks,
                isAbsent: item.isAbsent,
                rubricScores: item.rubricScores,
                gradeLetter,
                remarks: item.remarks ?? null,
                enteredByUserId: actor.userId,
                updatedAt: new Date(),
              },
            })
            .returning();
          results.push(saved);
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: exam.organizationId, schoolId: exam.schoolId, campusId: exam.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'exams.marks.saved',
          entityType: 'marks_entries',
          entityId: sched.id,
          correlationId,
          diff: { count: results.length, sectionId: input.sectionId },
        });

        return results;
      },
    );
  }

  async applyModeration(
    actor: AuthenticatedActor,
    examId: string,
    input: z.infer<typeof ApplyModerationSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [exam] = await tx.select().from(exams).where(eq(exams.id, examId)).limit(1);
        if (!exam) throw new NotFoundException('Exam not found');
        this.assertScope(actor, exam.schoolId, exam.campusId);
        if (exam.moderationStatus === 'published') {
          throw new ConflictException('Cannot moderate an already published exam');
        }

        const scheds = await tx.select().from(examSchedules).where(eq(examSchedules.examId, examId));
        const schedById = new Map(scheds.map((s) => [s.id, s]));
        const marks = await tx.select().from(marksEntries).where(eq(marksEntries.examId, examId));

        let modifiedCount = 0;
        for (const m of marks) {
          if (m.isAbsent) continue;
          const sched = schedById.get(m.examScheduleId);
          if (!sched) continue;
          let moderated = m.rawMarks;
          if (input.strategy === 'grace_marks') {
            moderated = Math.min(sched.maxMarks, m.rawMarks + input.deltaValue);
          } else if (input.strategy === 'percentage_boost') {
            moderated = Math.min(
              sched.maxMarks,
              Math.round((m.rawMarks * (100 + input.deltaValue)) / 100),
            );
          } else if (input.strategy === 'pass_lift') {
            if (m.rawMarks < sched.passMarks && m.rawMarks + input.deltaValue >= sched.passMarks) {
              moderated = sched.passMarks;
            }
          }
          const gradeLetter = this.computeGradeLetter(moderated, sched.maxMarks, exam.gradingScale, false);
          await tx
            .update(marksEntries)
            .set({
              moderatedMarks: moderated,
              gradeLetter,
              moderationApplied: true,
              updatedAt: new Date(),
            })
            .where(eq(marksEntries.id, m.id));
          modifiedCount += 1;
        }

        const [updatedExam] = await tx
          .update(exams)
          .set({
            moderationStatus: 'moderation_applied',
            moderationRule: input,
            moderatedByUserId: actor.userId,
          })
          .where(eq(exams.id, examId))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: exam.organizationId, schoolId: exam.schoolId, campusId: exam.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'exams.moderation.applied',
          entityType: 'exam',
          entityId: examId,
          correlationId,
          diff: { modifiedCount, rule: input },
        });

        return { exam: updatedExam, modifiedCount };
      },
    );
  }

  async approveModeration(
    actor: AuthenticatedActor,
    examId: string,
    input: z.infer<typeof ApproveModerationSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [exam] = await tx.select().from(exams).where(eq(exams.id, examId)).limit(1);
        if (!exam) throw new NotFoundException('Exam not found');
        this.assertScope(actor, exam.schoolId, exam.campusId);

        const [approved] = await tx
          .update(exams)
          .set({
            moderationStatus: 'moderation_approved',
            approvedByUserId: actor.userId,
            approvalNotes: input.approvalNotes,
            approvedAt: new Date(),
          })
          .where(eq(exams.id, examId))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: exam.organizationId, schoolId: exam.schoolId, campusId: exam.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'exams.moderation.approved',
          entityType: 'exam',
          entityId: examId,
          correlationId,
          diff: { approvalNotes: input.approvalNotes },
        });
        return approved;
      },
    );
  }

  async publishExamResults(
    actor: AuthenticatedActor,
    examId: string,
    input: z.infer<typeof PublishExamResultsSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [exam] = await tx.select().from(exams).where(eq(exams.id, examId)).limit(1);
        if (!exam) throw new NotFoundException('Exam not found');
        this.assertScope(actor, exam.schoolId, exam.campusId);

        // TST-015 hard gate: unapproved moderated or unapproved pending exams CANNOT be published
        if (exam.moderationStatus !== 'moderation_approved' && exam.moderationStatus !== 'published') {
          throw new ConflictException(
            'Cannot publish exam results before moderation review is explicitly approved',
          );
        }

        const scheds = await tx.select().from(examSchedules).where(eq(examSchedules.examId, examId));
        const schedById = new Map(scheds.map((s) => [s.id, s]));
        const subjectList = await tx.select().from(subjects).where(eq(subjects.schoolId, exam.schoolId));
        const subjById = new Map(subjectList.map((s) => [s.id, s]));

        const marks = await tx.select().from(marksEntries).where(eq(marksEntries.examId, examId));
        if (!marks.length) {
          throw new BadRequestException('No marks entries recorded for this exam');
        }

        await tx
          .update(marksEntries)
          .set({ lockedAt: new Date() })
          .where(eq(marksEntries.examId, examId));

        const byStudent = new Map<string, (typeof marks)[number][]>();
        for (const m of marks) {
          const list = byStudent.get(m.studentId) ?? [];
          list.push(m);
          byStudent.set(m.studentId, list);
        }

        const issuedCards = [];
        const now = new Date();
        for (const [studentId, studentMarks] of byStudent.entries()) {
          let totalObtained = 0;
          let totalMax = 0;
          const subjectRows = studentMarks.map((m) => {
            const sched = schedById.get(m.examScheduleId);
            const maxMarks = sched?.maxMarks ?? 100;
            totalObtained += m.isAbsent ? 0 : m.moderatedMarks;
            totalMax += maxMarks;
            return {
              subjectId: m.subjectId,
              subjectName: subjById.get(m.subjectId)?.name ?? m.subjectId,
              rawMarks: m.rawMarks,
              moderatedMarks: m.moderatedMarks,
              maxMarks,
              gradeLetter: m.gradeLetter,
              isAbsent: m.isAbsent,
              rubricScores: m.rubricScores,
            };
          });
          const pctBp = totalMax > 0 ? Math.round((totalObtained * 10000) / totalMax) : 0;

          const [acadCard] = await tx
            .insert(reportCards)
            .values({
              organizationId: exam.organizationId,
              schoolId: exam.schoolId,
              campusId: exam.campusId,
              examId: exam.id,
              studentId,
              cardType: 'academic_report',
              templateName: input.templateName,
              summaryJson: { totalObtained, totalMax, subjects: subjectRows },
              overallPercentageBp: pctBp,
              status: 'published',
              publishedByUserId: actor.userId,
              publishedAt: now,
              verificationToken: `RC-${randomBytes(8).toString('hex')}`,
            })
            .onConflictDoUpdate({
              target: [reportCards.examId, reportCards.studentId, reportCards.cardType],
              set: {
                summaryJson: { totalObtained, totalMax, subjects: subjectRows },
                overallPercentageBp: pctBp,
                status: 'published',
                publishedByUserId: actor.userId,
                publishedAt: now,
              },
            })
            .returning();
          issuedCards.push(acadCard);

          if (input.includeHpc) {
            const reflection = input.hpcReflectionsByStudent[studentId] ?? {
              foundationalOrMiddleStage: 'Preparatory/Middle',
              teacherObservation: 'Consistent inquiry-driven participation and peer teamwork.',
              studentReflection: 'Practiced foundational reasoning and lab activities.',
              parentReflection: 'Supportive home study routine.',
              domains: {
                cognitive: pctBp >= 8000 ? 'Exemplary' : 'Proficient',
                socioEmotional: 'Proficient',
                physical: 'Proficient',
                creative: 'Developing',
              },
            };
            const [hpcCard] = await tx
              .insert(reportCards)
              .values({
                organizationId: exam.organizationId,
                schoolId: exam.schoolId,
                campusId: exam.campusId,
                examId: exam.id,
                studentId,
                cardType: 'hpc_nep2020',
                templateName: 'NEP 2020 Holistic Progress Card',
                summaryJson: {
                  totalObtained,
                  totalMax,
                  subjects: subjectRows,
                  nep2020: reflection,
                },
                overallPercentageBp: pctBp,
                status: 'published',
                publishedByUserId: actor.userId,
                publishedAt: now,
                verificationToken: `HPC-${randomBytes(8).toString('hex')}`,
              })
              .onConflictDoUpdate({
                target: [reportCards.examId, reportCards.studentId, reportCards.cardType],
                set: {
                  summaryJson: {
                    totalObtained,
                    totalMax,
                    subjects: subjectRows,
                    nep2020: reflection,
                  },
                  overallPercentageBp: pctBp,
                  status: 'published',
                  publishedByUserId: actor.userId,
                  publishedAt: now,
                },
              })
              .returning();
            issuedCards.push(hpcCard);
          }
        }

        const [publishedExam] = await tx
          .update(exams)
          .set({
            moderationStatus: 'published',
            publishedByUserId: actor.userId,
            publishedAt: now,
          })
          .where(eq(exams.id, examId))
          .returning();

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'exams.results.published.v1',
          scope: { organizationId: exam.organizationId, schoolId: exam.schoolId, campusId: exam.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: { examId, reportCardsCount: issuedCards.length },
        });

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: exam.organizationId, schoolId: exam.schoolId, campusId: exam.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'exams.results.published',
          entityType: 'exam',
          entityId: examId,
          correlationId,
          diff: { reportCardsCount: issuedCards.length },
        });

        return { exam: publishedExam, reportCards: issuedCards };
      },
    );
  }

  async issueAdmitCards(actor: AuthenticatedActor, input: z.infer<typeof IssueAdmitCardsSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [exam] = await tx.select().from(exams).where(eq(exams.id, input.examId)).limit(1);
        if (!exam) throw new NotFoundException('Exam not found');
        this.assertScope(actor, exam.schoolId, exam.campusId);

        const activeEnrols = await tx
          .select()
          .from(enrolments)
          .where(
            and(
              eq(enrolments.sectionId, input.sectionId),
              eq(enrolments.academicYearId, exam.academicYearId),
              eq(enrolments.status, 'active'),
            ),
          )
          .orderBy(asc(enrolments.rollNumber));

        const issued = [];
        for (let idx = 0; idx < activeEnrols.length; idx += 1) {
          const enrol = activeEnrols[idx]!;
          const rollNumber = `${input.rollPrefix}-${String(enrol.rollNumber).padStart(3, '0')}`;
          const seatNumber = `S-${String(idx + 1).padStart(2, '0')}`;
          const [card] = await tx
            .insert(admitCards)
            .values({
              organizationId: exam.organizationId,
              schoolId: exam.schoolId,
              campusId: exam.campusId,
              examId: exam.id,
              studentId: enrol.studentId,
              rollNumber,
              roomId: input.roomId ?? null,
              seatNumber,
              verificationToken: `ADM-${randomBytes(8).toString('hex')}`,
            })
            .onConflictDoUpdate({
              target: [admitCards.examId, admitCards.studentId],
              set: {
                roomId: input.roomId ?? null,
                seatNumber,
                rollNumber,
              },
            })
            .returning();
          issued.push(card);
        }
        return issued;
      },
    );
  }

  async requestReevaluation(
    actor: AuthenticatedActor,
    input: z.infer<typeof RequestReevaluationSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, userId: actor.userId },
      async (tx) => {
        const [entry] = await tx
          .select()
          .from(marksEntries)
          .where(eq(marksEntries.id, input.marksEntryId))
          .limit(1);
        if (!entry) throw new NotFoundException('Marks entry not found');
        await this.assertPortalStudentAccess(tx, actor, entry.studentId);

        const [exam] = await tx.select().from(exams).where(eq(exams.id, entry.examId)).limit(1);
        if (!exam || exam.moderationStatus !== 'published') {
          throw new ConflictException('Re-evaluation can only be requested after results are published');
        }

        const [created] = await tx
          .insert(marksReevaluationRequests)
          .values({
            organizationId: entry.organizationId,
            schoolId: entry.schoolId,
            campusId: entry.campusId,
            marksEntryId: entry.id,
            studentId: entry.studentId,
            requestedByUserId: actor.userId,
            reason: input.reason,
            previousMarks: entry.moderatedMarks,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: entry.organizationId, schoolId: entry.schoolId, campusId: entry.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'exams.reevaluation.requested',
          entityType: 'marks_reevaluation_request',
          entityId: created!.id,
          correlationId,
          diff: { marksEntryId: entry.id, previousMarks: entry.moderatedMarks },
        });
        return created;
      },
    );
  }

  async decideReevaluation(
    actor: AuthenticatedActor,
    requestId: string,
    input: z.infer<typeof DecideReevaluationSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [reqRow] = await tx
          .select()
          .from(marksReevaluationRequests)
          .where(eq(marksReevaluationRequests.id, requestId))
          .limit(1);
        if (!reqRow) throw new NotFoundException('Re-evaluation request not found');
        this.assertScope(actor, reqRow.schoolId, reqRow.campusId);
        if (reqRow.status !== 'pending') {
          throw new ConflictException('Re-evaluation request already decided');
        }

        const [entry] = await tx
          .select()
          .from(marksEntries)
          .where(eq(marksEntries.id, reqRow.marksEntryId))
          .limit(1);
        if (!entry) throw new NotFoundException('Marks entry not found');

        const [exam] = await tx.select().from(exams).where(eq(exams.id, entry.examId)).limit(1);
        const [sched] = await tx
          .select()
          .from(examSchedules)
          .where(eq(examSchedules.id, entry.examScheduleId))
          .limit(1);

        if (input.decision === 'approved') {
          if (input.revisedMarks === undefined) {
            throw new BadRequestException('revisedMarks is required when approving re-evaluation');
          }
          if (sched && input.revisedMarks > sched.maxMarks) {
            throw new BadRequestException(`revisedMarks exceeds maxMarks (${sched.maxMarks})`);
          }
          const newGrade = this.computeGradeLetter(
            input.revisedMarks,
            sched?.maxMarks ?? 100,
            exam?.gradingScale ?? [],
            false,
          );
          await tx
            .update(marksEntries)
            .set({
              moderatedMarks: input.revisedMarks,
              gradeLetter: newGrade,
              updatedAt: new Date(),
            })
            .where(eq(marksEntries.id, entry.id));

          // Refresh published report cards for this student+exam so overall percentage reflects re-evaluation
          const allStudentMarks = await tx
            .select()
            .from(marksEntries)
            .where(and(eq(marksEntries.examId, entry.examId), eq(marksEntries.studentId, entry.studentId)));
          const allScheds = await tx
            .select()
            .from(examSchedules)
            .where(eq(examSchedules.examId, entry.examId));
          const maxBySched = new Map(allScheds.map((s) => [s.id, s.maxMarks]));
          let obt = 0;
          let maxTot = 0;
          for (const sm of allStudentMarks) {
            obt += sm.isAbsent ? 0 : sm.moderatedMarks;
            maxTot += maxBySched.get(sm.examScheduleId) ?? 100;
          }
          const updatedBp = maxTot > 0 ? Math.round((obt * 10000) / maxTot) : 0;
          await tx
            .update(reportCards)
            .set({ overallPercentageBp: updatedBp })
            .where(
              and(eq(reportCards.examId, entry.examId), eq(reportCards.studentId, entry.studentId)),
            );
        }

        const [updated] = await tx
          .update(marksReevaluationRequests)
          .set({
            status: input.decision,
            revisedMarks: input.decision === 'approved' ? (input.revisedMarks ?? null) : null,
            decisionNotes: input.decisionNotes,
            decidedByUserId: actor.userId,
            decidedAt: new Date(),
          })
          .where(eq(marksReevaluationRequests.id, requestId))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: reqRow.organizationId, schoolId: reqRow.schoolId, campusId: reqRow.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'exams.reevaluation.decided',
          entityType: 'marks_reevaluation_request',
          entityId: requestId,
          correlationId,
          diff: { decision: input.decision, revisedMarks: input.revisedMarks },
        });
        return updated;
      },
    );
  }

  async getPortalExamView(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, userId: actor.userId },
      async (tx) => {
        let studentIds: string[] = [];
        if (actor.roleId === 'ROLE-017') {
          const guardianRows = await tx
            .select({ id: guardians.id })
            .from(guardians)
            .where(eq(guardians.userId, actor.userId));
          if (guardianRows.length) {
            const links = await tx
              .select({ studentId: studentGuardians.studentId })
              .from(studentGuardians)
              .where(
                inArray(
                  studentGuardians.guardianId,
                  guardianRows.map((g) => g.id),
                ),
              );
            studentIds = links.map((l) => l.studentId);
          }
        } else if (actor.roleId === 'ROLE-018') {
          const stu = await tx
            .select({ id: students.id })
            .from(students)
            .where(eq(students.userId, actor.userId));
          studentIds = stu.map((s) => s.id);
        }

        if (!studentIds.length) {
          return { reportCards: [], admitCards: [], homeworks: [] };
        }

        const [cards, admits, hws] = await Promise.all([
          tx
            .select()
            .from(reportCards)
            .where(
              and(inArray(reportCards.studentId, studentIds), eq(reportCards.status, 'published')),
            ),
          tx.select().from(admitCards).where(inArray(admitCards.studentId, studentIds)),
          tx.select().from(homeworkAssignments).orderBy(desc(homeworkAssignments.dueAt)),
        ]);

        return {
          reportCards: cards,
          admitCards: admits,
          homeworks: hws,
        };
      },
    );
  }

  async verifyCredential(token: string) {
    return this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const rows = await tx.execute<{
        kind: string;
        document_id: string;
        student_name: string;
        exam_name: string;
        status: string;
        issued_or_published_at: string;
      }>(sql`SELECT * FROM verify_exam_credential(${token})`);
      const first = rows[0];
      if (!first) throw new NotFoundException('Verification token not found');
      return {
        valid: first.status === 'published' || first.status === 'issued',
        kind: first.kind,
        documentId: first.document_id,
        studentName: first.student_name,
        examName: first.exam_name,
        status: first.status,
        issuedOrPublishedAt: first.issued_or_published_at,
      };
    });
  }
}
