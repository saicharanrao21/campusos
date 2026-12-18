import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  type AddLmsPortfolioArtifactSchema,
  type AddLmsResourceSchema,
  type AddLmsUnitSchema,
  type CreateLmsAssignmentSchema,
  type CreateLmsCourseSchema,
  type CreateLmsDiscussionSchema,
  type CreateLmsLiveSessionSchema,
  type CreateLmsQuizSchema,
  type GradeLmsAssignmentSchema,
  type ModerateLmsDiscussionSchema,
  type PublicEnquirySubmitSchema,
  type SubmitLmsAssignmentSchema,
  type SubmitLmsQuizSchema,
  type UpdateLocalePreferenceSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import type { CampusOsTransaction } from '../../database/rls.js';
import {
  academicYears,
  applications,
  attendanceRecords,
  brandingConfigs,
  campuses,
  enquiries,
  grades,
  guardians,
  lmsAssignments,
  lmsCourses,
  lmsDiscussions,
  lmsLiveSessions,
  lmsPortfolios,
  lmsQuizSubmissions,
  lmsQuizzes,
  lmsResources,
  lmsSubmissions,
  lmsUnits,
  paymentTransactions,
  schools,
  sections,
  studentGuardians,
  studentLeaves,
  students,
  subjects,
  transportIncidents,
  users,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

@Injectable()
export class LmsService {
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

  private async resolveOwnedStudentIds(tx: CampusOsTransaction, actor: AuthenticatedActor): Promise<string[] | null> {
    if (actor.roleId === 'ROLE-018') {
      const rows = await tx.select({ id: students.id }).from(students).where(eq(students.userId, actor.userId));
      return rows.map((r) => r.id);
    }
    if (actor.roleId === 'ROLE-017') {
      const gRows = await tx.select({ id: guardians.id }).from(guardians).where(eq(guardians.userId, actor.userId));
      const gIds = gRows.map((g) => g.id);
      if (!gIds.length) return [];
      const links = await tx
        .select({ studentId: studentGuardians.studentId })
        .from(studentGuardians)
        .where(inArray(studentGuardians.guardianId, gIds));
      return links.map((l) => l.studentId);
    }
    return null;
  }

  private async assertStudentAccess(tx: CampusOsTransaction, actor: AuthenticatedActor, studentId: string) {
    const ownedIds = await this.resolveOwnedStudentIds(tx, actor);
    if (ownedIds === null) return;
    if (!ownedIds.includes(studentId)) {
      throw new ForbiddenException('Access denied: you cannot view or submit work belonging to another student');
    }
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
        const ownedStudentIds = await this.resolveOwnedStudentIds(tx, actor);

        const [
          schoolList,
          campusList,
          ayList,
          gradeList,
          subjectList,
          sectionList,
          courseList,
          unitList,
          resourceList,
          assignmentList,
          liveList,
          quizList,
          discussionList,
          studentList,
          userRow,
        ] = await Promise.all([
          tx.select().from(schools).orderBy(asc(schools.name)),
          tx.select().from(campuses).orderBy(asc(campuses.name)),
          tx.select().from(academicYears).orderBy(desc(academicYears.startDate)),
          tx.select().from(grades).orderBy(asc(grades.sortOrder)),
          tx.select().from(subjects).orderBy(asc(subjects.name)),
          tx.select().from(sections).orderBy(asc(sections.name)),
          tx.select().from(lmsCourses).orderBy(desc(lmsCourses.createdAt)),
          tx.select().from(lmsUnits).orderBy(asc(lmsUnits.unitOrder)),
          tx.select().from(lmsResources).orderBy(desc(lmsResources.createdAt)),
          tx.select().from(lmsAssignments).orderBy(desc(lmsAssignments.createdAt)),
          tx.select().from(lmsLiveSessions).orderBy(desc(lmsLiveSessions.scheduledAt)),
          tx.select().from(lmsQuizzes).orderBy(desc(lmsQuizzes.createdAt)),
          tx.select().from(lmsDiscussions).where(eq(lmsDiscussions.isHidden, false)).orderBy(desc(lmsDiscussions.createdAt)),
          ownedStudentIds === null
            ? tx.select().from(students).orderBy(asc(students.firstName))
            : ownedStudentIds.length > 0
              ? tx.select().from(students).where(inArray(students.id, ownedStudentIds))
              : Promise.resolve([]),
          tx.select({ preferredLocale: users.preferredLocale }).from(users).where(eq(users.id, actor.userId)).limit(1),
        ]);

        const submissions =
          ownedStudentIds === null
            ? await tx.select().from(lmsSubmissions).orderBy(desc(lmsSubmissions.submittedAt))
            : ownedStudentIds.length > 0
              ? await tx.select().from(lmsSubmissions).where(inArray(lmsSubmissions.studentId, ownedStudentIds))
              : [];

        const quizSubmissions =
          ownedStudentIds === null
            ? await tx.select().from(lmsQuizSubmissions).orderBy(desc(lmsQuizSubmissions.submittedAt))
            : ownedStudentIds.length > 0
              ? await tx.select().from(lmsQuizSubmissions).where(inArray(lmsQuizSubmissions.studentId, ownedStudentIds))
              : [];

        const portfolios =
          ownedStudentIds === null
            ? await tx.select().from(lmsPortfolios).orderBy(desc(lmsPortfolios.createdAt))
            : ownedStudentIds.length > 0
              ? await tx.select().from(lmsPortfolios).where(inArray(lmsPortfolios.studentId, ownedStudentIds))
              : [];

        return {
          currentUserId: actor.userId,
          preferredLocale: userRow[0]?.preferredLocale ?? 'en',
          schools: schoolList,
          campuses: campusList,
          academicYears: ayList,
          grades: gradeList,
          subjects: subjectList,
          sections: sectionList,
          courses: courseList,
          units: unitList,
          resources: resourceList,
          assignments: assignmentList,
          submissions,
          liveSessions: liveList,
          quizzes: quizList.map((q) => ({
            ...q,
            questions:
              actor.roleId === 'ROLE-018' || actor.roleId === 'ROLE-017'
                ? q.questions.map(({ id, prompt, options, marks }) => ({ id, prompt, options, marks }))
                : q.questions,
          })),
          quizSubmissions,
          portfolios,
          discussions: discussionList,
          students: studentList.map((s) => ({
            id: s.id,
            admissionNumber: s.admissionNumber,
            fullName: `${s.firstName} ${s.lastName}`.trim(),
          })),
        };
      },
    );
  }

  async createCourse(actor: AuthenticatedActor, input: z.infer<typeof CreateLmsCourseSchema>) {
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
          .insert(lmsCourses)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            academicYearId: input.academicYearId,
            gradeId: input.gradeId,
            subjectId: input.subjectId,
            sectionId: input.sectionId ?? null,
            teacherUserId: input.teacherUserId ?? actor.userId,
            title: input.title,
            description: input.description,
          })
          .returning();
        return created!;
      },
    );
  }

  async addUnit(actor: AuthenticatedActor, input: z.infer<typeof AddLmsUnitSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [course] = await tx.select().from(lmsCourses).where(eq(lmsCourses.id, input.courseId)).limit(1);
        if (!course) throw new NotFoundException('LMS course not found');
        this.assertScope(actor, course.schoolId, course.campusId);
        const [unit] = await tx
          .insert(lmsUnits)
          .values({
            organizationId: course.organizationId,
            schoolId: course.schoolId,
            campusId: course.campusId,
            courseId: course.id,
            unitOrder: input.unitOrder,
            title: input.title,
            summary: input.summary,
          })
          .returning();
        return unit!;
      },
    );
  }

  async addResource(actor: AuthenticatedActor, input: z.infer<typeof AddLmsResourceSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [course] = await tx.select().from(lmsCourses).where(eq(lmsCourses.id, input.courseId)).limit(1);
        if (!course) throw new NotFoundException('LMS course not found');
        this.assertScope(actor, course.schoolId, course.campusId);
        const [res] = await tx
          .insert(lmsResources)
          .values({
            organizationId: course.organizationId,
            schoolId: course.schoolId,
            campusId: course.campusId,
            courseId: course.id,
            unitId: input.unitId ?? null,
            title: input.title,
            resourceType: input.resourceType,
            url: input.url,
            durationMinutes: input.durationMinutes,
            createdByUserId: actor.userId,
          })
          .returning();
        return res!;
      },
    );
  }

  async createAssignment(actor: AuthenticatedActor, input: z.infer<typeof CreateLmsAssignmentSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [course] = await tx.select().from(lmsCourses).where(eq(lmsCourses.id, input.courseId)).limit(1);
        if (!course) throw new NotFoundException('LMS course not found');
        this.assertScope(actor, course.schoolId, course.campusId);
        const [created] = await tx
          .insert(lmsAssignments)
          .values({
            organizationId: course.organizationId,
            schoolId: course.schoolId,
            campusId: course.campusId,
            courseId: course.id,
            title: input.title,
            instructions: input.instructions,
            maxMarks: input.maxMarks,
            opensAt: input.opensAt ? new Date(input.opensAt) : null,
            dueAt: new Date(input.dueAt),
            allowLateSubmission: input.allowLateSubmission,
            isWindowLocked: input.isWindowLocked,
            createdByUserId: actor.userId,
          })
          .returning();
        return created!;
      },
    );
  }

  async setAssignmentWindowLock(actor: AuthenticatedActor, assignmentId: string, isWindowLocked: boolean) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [updated] = await tx
          .update(lmsAssignments)
          .set({ isWindowLocked })
          .where(eq(lmsAssignments.id, assignmentId))
          .returning();
        if (!updated) throw new NotFoundException('LMS assignment not found');
        return updated;
      },
    );
  }

  async submitAssignment(
    actor: AuthenticatedActor,
    assignmentId: string,
    input: z.infer<typeof SubmitLmsAssignmentSchema>,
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
        await this.assertStudentAccess(tx, actor, input.studentId);
        const [assignment] = await tx
          .select()
          .from(lmsAssignments)
          .where(eq(lmsAssignments.id, assignmentId))
          .limit(1);
        if (!assignment) throw new NotFoundException('LMS assignment not found');

        const now = new Date();
        if (assignment.isWindowLocked) {
          throw new ConflictException('Assignment submission window is locked');
        }
        if (assignment.opensAt && now < assignment.opensAt) {
          throw new ConflictException('Assignment submission window has not opened yet');
        }
        if (!assignment.allowLateSubmission && now > assignment.dueAt) {
          throw new ConflictException('Assignment submission deadline has passed and window is closed');
        }

        const [saved] = await tx
          .insert(lmsSubmissions)
          .values({
            organizationId: assignment.organizationId,
            schoolId: assignment.schoolId,
            campusId: assignment.campusId,
            assignmentId: assignment.id,
            studentId: input.studentId,
            contentText: input.contentText,
            attachmentUrl: input.attachmentUrl ?? null,
            status: 'submitted',
          })
          .onConflictDoUpdate({
            target: [lmsSubmissions.assignmentId, lmsSubmissions.studentId],
            set: {
              contentText: input.contentText,
              attachmentUrl: input.attachmentUrl ?? null,
              submittedAt: new Date(),
            },
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: assignment.organizationId, schoolId: assignment.schoolId, campusId: assignment.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'lms.assignment.submitted',
          entityType: 'lms_submission',
          entityId: saved!.id,
          correlationId,
          diff: { assignmentId, studentId: input.studentId },
        });
        return saved!;
      },
    );
  }

  async listAssignmentSubmissions(actor: AuthenticatedActor, assignmentId: string, requestedStudentId?: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        if (requestedStudentId) {
          await this.assertStudentAccess(tx, actor, requestedStudentId);
          return tx
            .select()
            .from(lmsSubmissions)
            .where(and(eq(lmsSubmissions.assignmentId, assignmentId), eq(lmsSubmissions.studentId, requestedStudentId)));
        }
        const ownedIds = await this.resolveOwnedStudentIds(tx, actor);
        if (ownedIds !== null) {
          if (ownedIds.length === 0) return [];
          return tx
            .select()
            .from(lmsSubmissions)
            .where(and(eq(lmsSubmissions.assignmentId, assignmentId), inArray(lmsSubmissions.studentId, ownedIds)));
        }
        return tx.select().from(lmsSubmissions).where(eq(lmsSubmissions.assignmentId, assignmentId));
      },
    );
  }

  async getSubmissionById(actor: AuthenticatedActor, submissionId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [sub] = await tx.select().from(lmsSubmissions).where(eq(lmsSubmissions.id, submissionId)).limit(1);
        if (!sub) throw new NotFoundException('LMS submission not found');
        await this.assertStudentAccess(tx, actor, sub.studentId);
        return sub;
      },
    );
  }

  async gradeSubmission(actor: AuthenticatedActor, submissionId: string, input: z.infer<typeof GradeLmsAssignmentSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [sub] = await tx.select().from(lmsSubmissions).where(eq(lmsSubmissions.id, submissionId)).limit(1);
        if (!sub) throw new NotFoundException('LMS submission not found');
        this.assertScope(actor, sub.schoolId, sub.campusId);
        const [updated] = await tx
          .update(lmsSubmissions)
          .set({
            marksAwarded: input.marksAwarded,
            feedbackText: input.feedbackText,
            status: 'graded',
            gradedAt: new Date(),
          })
          .where(eq(lmsSubmissions.id, submissionId))
          .returning();
        return updated!;
      },
    );
  }

  async createLiveSession(actor: AuthenticatedActor, input: z.infer<typeof CreateLmsLiveSessionSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [course] = await tx.select().from(lmsCourses).where(eq(lmsCourses.id, input.courseId)).limit(1);
        if (!course) throw new NotFoundException('LMS course not found');
        this.assertScope(actor, course.schoolId, course.campusId);
        const [session] = await tx
          .insert(lmsLiveSessions)
          .values({
            organizationId: course.organizationId,
            schoolId: course.schoolId,
            campusId: course.campusId,
            courseId: course.id,
            title: input.title,
            provider: input.provider,
            scheduledAt: new Date(input.scheduledAt),
            durationMinutes: input.durationMinutes,
            joinUrl: input.joinUrl,
            recordingUrl: input.recordingUrl ?? null,
          })
          .returning();
        return session!;
      },
    );
  }

  async createQuiz(actor: AuthenticatedActor, input: z.infer<typeof CreateLmsQuizSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [course] = await tx.select().from(lmsCourses).where(eq(lmsCourses.id, input.courseId)).limit(1);
        if (!course) throw new NotFoundException('LMS course not found');
        this.assertScope(actor, course.schoolId, course.campusId);
        const questions = input.questions.map((q) => ({ id: randomUUID(), ...q }));
        const maxMarks = questions.reduce((sum, q) => sum + q.marks, 0);
        const [quiz] = await tx
          .insert(lmsQuizzes)
          .values({
            organizationId: course.organizationId,
            schoolId: course.schoolId,
            campusId: course.campusId,
            courseId: course.id,
            title: input.title,
            opensAt: new Date(input.opensAt),
            closesAt: new Date(input.closesAt),
            isWindowLocked: input.isWindowLocked,
            durationMinutes: input.durationMinutes,
            maxMarks,
            questions,
            createdByUserId: actor.userId,
          })
          .returning();
        return quiz!;
      },
    );
  }

  async setQuizWindowLock(actor: AuthenticatedActor, quizId: string, isWindowLocked: boolean) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [updated] = await tx
          .update(lmsQuizzes)
          .set({ isWindowLocked })
          .where(eq(lmsQuizzes.id, quizId))
          .returning();
        if (!updated) throw new NotFoundException('LMS quiz not found');
        return updated;
      },
    );
  }

  async submitQuiz(
    actor: AuthenticatedActor,
    quizId: string,
    input: z.infer<typeof SubmitLmsQuizSchema>,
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
        await this.assertStudentAccess(tx, actor, input.studentId);
        const [quiz] = await tx.select().from(lmsQuizzes).where(eq(lmsQuizzes.id, quizId)).limit(1);
        if (!quiz) throw new NotFoundException('LMS quiz not found');

        // TST-020: Strict window-lock enforcement
        const now = new Date();
        if (quiz.isWindowLocked || now < quiz.opensAt || now > quiz.closesAt) {
          throw new ConflictException('Quiz assessment window is locked or closed');
        }

        let autoScore = 0;
        for (const q of quiz.questions) {
          if (input.answers[q.id] === q.correctOptionIndex) {
            autoScore += q.marks;
          }
        }

        const [saved] = await tx
          .insert(lmsQuizSubmissions)
          .values({
            organizationId: quiz.organizationId,
            schoolId: quiz.schoolId,
            campusId: quiz.campusId,
            quizId: quiz.id,
            studentId: input.studentId,
            answers: input.answers,
            autoScore,
            status: 'submitted',
          })
          .onConflictDoUpdate({
            target: [lmsQuizSubmissions.quizId, lmsQuizSubmissions.studentId],
            set: { answers: input.answers, autoScore, submittedAt: new Date() },
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: quiz.organizationId, schoolId: quiz.schoolId, campusId: quiz.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'lms.quiz.submitted',
          entityType: 'lms_quiz_submission',
          entityId: saved!.id,
          correlationId,
          diff: { quizId, studentId: input.studentId, autoScore },
        });
        return saved!;
      },
    );
  }

  async getQuizSubmissionById(actor: AuthenticatedActor, submissionId: string) {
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
          .from(lmsQuizSubmissions)
          .where(eq(lmsQuizSubmissions.id, submissionId))
          .limit(1);
        if (!sub) throw new NotFoundException('LMS quiz submission not found');
        await this.assertStudentAccess(tx, actor, sub.studentId);
        return sub;
      },
    );
  }

  async addPortfolioArtifact(actor: AuthenticatedActor, input: z.infer<typeof AddLmsPortfolioArtifactSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        await this.assertStudentAccess(tx, actor, input.studentId);
        const [stu] = await tx.select().from(students).where(eq(students.id, input.studentId)).limit(1);
        if (!stu) throw new NotFoundException('Student not found');
        const [created] = await tx
          .insert(lmsPortfolios)
          .values({
            organizationId: stu.organizationId,
            schoolId: stu.schoolId,
            campusId: stu.campusId,
            studentId: stu.id,
            courseId: input.courseId ?? null,
            title: input.title,
            artifactType: input.artifactType,
            artifactUrl: input.artifactUrl ?? null,
            reflectionText: input.reflectionText,
            isPublished: input.isPublished,
          })
          .returning();
        return created!;
      },
    );
  }

  async createDiscussion(actor: AuthenticatedActor, input: z.infer<typeof CreateLmsDiscussionSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [course] = await tx.select().from(lmsCourses).where(eq(lmsCourses.id, input.courseId)).limit(1);
        if (!course) throw new NotFoundException('LMS course not found');
        this.assertScope(actor, course.schoolId, course.campusId);
        const [created] = await tx
          .insert(lmsDiscussions)
          .values({
            organizationId: course.organizationId,
            schoolId: course.schoolId,
            campusId: course.campusId,
            courseId: course.id,
            authorUserId: actor.userId,
            authorRoleId: actor.roleId,
            title: input.title,
            body: input.body,
          })
          .returning();
        return created!;
      },
    );
  }

  async moderateDiscussion(
    actor: AuthenticatedActor,
    discussionId: string,
    input: z.infer<typeof ModerateLmsDiscussionSchema>,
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
          .from(lmsDiscussions)
          .where(eq(lmsDiscussions.id, discussionId))
          .limit(1);
        if (!existing) throw new NotFoundException('Discussion post not found');
        this.assertScope(actor, existing.schoolId, existing.campusId);
        const [updated] = await tx
          .update(lmsDiscussions)
          .set({
            isLocked: input.isLocked ?? existing.isLocked,
            isHidden: input.isHidden ?? existing.isHidden,
            isPinned: input.isPinned ?? existing.isPinned,
          })
          .where(eq(lmsDiscussions.id, discussionId))
          .returning();
        return updated!;
      },
    );
  }

  async getPrincipalDashboard(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [
          studentRows,
          attRows,
          appRows,
          feeRows,
          courseRows,
          subRows,
          leaveRows,
          incidentRows,
        ] = await Promise.all([
          tx.select({ count: sql<number>`count(*)::int` }).from(students),
          tx.select({ status: attendanceRecords.status }).from(attendanceRecords),
          tx.select({ stage: applications.stage }).from(applications),
          tx
            .select({ amountPaise: paymentTransactions.amountPaise, status: paymentTransactions.status })
            .from(paymentTransactions),
          tx.select({ count: sql<number>`count(*)::int` }).from(lmsCourses),
          tx.select({ count: sql<number>`count(*)::int` }).from(lmsSubmissions),
          tx.select({ status: studentLeaves.status }).from(studentLeaves),
          tx.select({ status: transportIncidents.status }).from(transportIncidents),
        ]);

        const totalAttendance = attRows.length;
        const presentAttendance = attRows.filter((a) => a.status === 'present').length;
        const attendanceRatePercent =
          totalAttendance > 0 ? Math.round((presentAttendance / totalAttendance) * 100) : 100;
        const capturedFeesPaise = feeRows
          .filter((f) => f.status === 'captured')
          .reduce((sum, f) => sum + f.amountPaise, 0);

        return {
          totalStudents: studentRows[0]?.count ?? 0,
          attendanceRatePercent,
          totalAttendanceMarks: totalAttendance,
          openApplications: appRows.filter((a) => a.stage !== 'enrolled' && a.stage !== 'rejected').length,
          capturedFeesPaise,
          activeLmsCourses: courseRows[0]?.count ?? 0,
          lmsSubmissionsCount: subRows[0]?.count ?? 0,
          pendingStudentLeaves: leaveRows.filter((l) => l.status === 'pending').length,
          openTransportIncidents: incidentRows.filter((i) => i.status === 'open').length,
        };
      },
    );
  }

  async getPublicMicrosite(organizationSlug: string, schoolCode: string) {
    const resolved = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const rows = await tx.execute<{ organization_id: string; school_id: string; school_name: string }>(
        sql`SELECT organization_id, school_id, school_name
            FROM resolve_public_school_for_admissions(${organizationSlug}, ${schoolCode})`,
      );
      return rows[0] ?? null;
    });
    if (!resolved) {
      throw new NotFoundException('Public school microsite not found for this organizationSlug & schoolCode');
    }

    return this.dbService.withTenant(
      { organizationId: resolved.organization_id, schoolId: resolved.school_id },
      async (tx) => {
        const [campusList, gradeList, ayList, brandRows, courseRows] = await Promise.all([
          tx.select().from(campuses).where(eq(campuses.schoolId, resolved.school_id)),
          tx.select().from(grades).where(eq(grades.schoolId, resolved.school_id)).orderBy(asc(grades.sortOrder)),
          tx.select().from(academicYears).where(eq(academicYears.schoolId, resolved.school_id)),
          tx.select().from(brandingConfigs).where(eq(brandingConfigs.organizationId, resolved.organization_id)).limit(1),
          tx.select({ title: lmsCourses.title }).from(lmsCourses).where(eq(lmsCourses.schoolId, resolved.school_id)),
        ]);

        return {
          organizationId: resolved.organization_id,
          schoolId: resolved.school_id,
          schoolName: resolved.school_name,
          brandTitle: brandRows[0]?.portalTitle ?? resolved.school_name,
          primaryColor: brandRows[0]?.primaryHex ?? '#1F6F5C',
          campuses: campusList.map((c) => ({ id: c.id, code: c.code, name: c.name, city: c.city })),
          grades: gradeList.map((g) => ({ id: g.id, code: g.code, name: g.name })),
          academicYears: ayList.map((y) => ({ id: y.id, name: y.name, isActive: y.isActive })),
          featuredCourses: courseRows.map((c) => c.title).slice(0, 6),
        };
      },
    );
  }

  async submitPublicEnquiry(input: z.infer<typeof PublicEnquirySubmitSchema>, correlationId: string) {
    const resolved = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const rows = await tx.execute<{ organization_id: string; school_id: string }>(
        sql`SELECT organization_id, school_id
            FROM resolve_public_school_for_admissions(${input.organizationSlug}, ${input.schoolCode})`,
      );
      return rows[0] ?? null;
    });
    if (!resolved) {
      throw new NotFoundException('Public school microsite not found');
    }

    return this.dbService.withTenant(
      { organizationId: resolved.organization_id, schoolId: resolved.school_id, campusId: input.campusId },
      async (tx) => {
        let academicYearId = input.academicYearId;
        if (!academicYearId) {
          const [ay] = await tx
            .select({ id: academicYears.id })
            .from(academicYears)
            .where(eq(academicYears.schoolId, resolved.school_id))
            .limit(1);
          if (!ay) throw new BadRequestException('School has not configured an academic year yet');
          academicYearId = ay.id;
        }
        let gradeId = input.gradeId;
        if (!gradeId) {
          const [g] = await tx
            .select({ id: grades.id })
            .from(grades)
            .where(eq(grades.schoolId, resolved.school_id))
            .orderBy(asc(grades.sortOrder))
            .limit(1);
          if (!g) throw new BadRequestException('School has not configured any grades yet');
          gradeId = g.id;
        }

        const [created] = await tx
          .insert(enquiries)
          .values({
            organizationId: resolved.organization_id,
            schoolId: resolved.school_id,
            campusId: input.campusId,
            academicYearId,
            gradeId,
            childName: input.childName,
            guardianName: input.parentName,
            guardianPhone: input.parentPhone,
            guardianEmail: input.parentEmail ?? null,
            utmSource: 'public_microsite',
            notes: input.notes ?? 'Submitted via CampusOS Public Microsite',
            slaDueAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: resolved.organization_id, schoolId: resolved.school_id, campusId: input.campusId },
          actorType: 'user',
          actorId: 'public-microsite',
          action: 'admissions.enquiry.public_microsite_submitted',
          entityType: 'enquiry',
          entityId: created!.id,
          correlationId,
          diff: { childName: input.childName },
        });
        return created!;
      },
    );
  }

  async updateLocalePreference(actor: AuthenticatedActor, input: z.infer<typeof UpdateLocalePreferenceSchema>) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, userId: actor.userId },
      async (tx) => {
        const [updated] = await tx
          .update(users)
          .set({ preferredLocale: input.preferredLocale, updatedAt: new Date() })
          .where(eq(users.id, actor.userId))
          .returning({ id: users.id, preferredLocale: users.preferredLocale });
        if (!updated) throw new NotFoundException('User record not found');
        return updated;
      },
    );
  }
}
