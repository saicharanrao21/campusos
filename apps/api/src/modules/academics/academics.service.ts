import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  type AutoGenerateTimetableSchema,
  type CreateStudentLeaveSchema,
  type CreateSubjectAllocationSchema,
  type CreateSubstitutionSchema,
  type CreateTimetableEntrySchema,
  type OfflineAttendanceSyncBatchSchema,
  type RequestAttendanceCorrectionSchema,
  type ResolveSyncConflictSchema,
  type ReviewAttendanceCorrectionSchema,
  type ReviewStudentLeaveSchema,
  type SubmitAttendanceSchema,
  type UpsertTimetablePeriodSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import type { CampusOsTransaction } from '../../database/rls.js';
import {
  academicYears,
  attendanceCorrections,
  attendanceRecords,
  attendanceSessions,
  campuses,
  guardians,
  memberships,
  rooms,
  schools,
  sections,
  staffSubstitutions,
  studentGuardians,
  studentLeaves,
  students,
  subjectAllocations,
  subjects,
  syncConflicts,
  timetableEntries,
  timetablePeriods,
  users,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

@Injectable()
export class AcademicsService {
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

  private async assertTeacherSectionScope(
    tx: CampusOsTransaction,
    actor: AuthenticatedActor,
    sectionId: string,
    targetDate?: string,
  ) {
    if (actor.roleId !== 'ROLE-012') return;

    const [allocRows, memRows, subsRows] = await Promise.all([
      tx
        .select()
        .from(subjectAllocations)
        .where(
          and(
            eq(subjectAllocations.teacherUserId, actor.userId),
            eq(subjectAllocations.sectionId, sectionId),
          ),
        )
        .limit(1),
      tx
        .select({ scopeClassIds: memberships.scopeClassIds })
        .from(memberships)
        .where(and(eq(memberships.userId, actor.userId), eq(memberships.status, 'active')))
        .limit(1),
      targetDate
        ? tx
            .select({ id: staffSubstitutions.id })
            .from(staffSubstitutions)
            .innerJoin(timetableEntries, eq(staffSubstitutions.timetableEntryId, timetableEntries.id))
            .where(
              and(
                eq(staffSubstitutions.substituteTeacherUserId, actor.userId),
                eq(staffSubstitutions.substitutionDate, targetDate),
                eq(timetableEntries.sectionId, sectionId),
              ),
            )
            .limit(1)
        : Promise.resolve([]),
    ]);

    const scopeClasses = (memRows[0]?.scopeClassIds ?? []) as string[];
    const allowedViaScope = scopeClasses.includes(sectionId);
    if (allocRows.length === 0 && !allowedViaScope && subsRows.length === 0) {
      throw new ForbiddenException('Teacher is not allocated to mark or view this section');
    }
  }

  async getOverview(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [
          schoolList,
          campusList,
          ayList,
          sectionList,
          subjectList,
          roomList,
          allocList,
          periodList,
          ttList,
          subsList,
          sessionList,
          recordList,
          conflictList,
          corrList,
          leaveList,
          studentList,
          staffList,
        ] = await Promise.all([
          tx.select().from(schools).orderBy(asc(schools.code)),
          tx.select().from(campuses).orderBy(asc(campuses.code)),
          tx.select().from(academicYears).orderBy(desc(academicYears.startDate)),
          tx.select().from(sections).orderBy(asc(sections.name)),
          tx.select().from(subjects).orderBy(asc(subjects.code)),
          tx.select().from(rooms).orderBy(asc(rooms.code)),
          tx.select().from(subjectAllocations),
          tx.select().from(timetablePeriods).orderBy(asc(timetablePeriods.periodOrder)),
          tx.select().from(timetableEntries).orderBy(asc(timetableEntries.dayOfWeek)),
          tx.select().from(staffSubstitutions).orderBy(desc(staffSubstitutions.createdAt)),
          tx.select().from(attendanceSessions).orderBy(desc(attendanceSessions.attendanceDate)).limit(50),
          tx.select().from(attendanceRecords).orderBy(desc(attendanceRecords.updatedAt)).limit(200),
          tx.select().from(syncConflicts).orderBy(desc(syncConflicts.createdAt)).limit(50),
          tx.select().from(attendanceCorrections).orderBy(desc(attendanceCorrections.createdAt)).limit(50),
          tx.select().from(studentLeaves).orderBy(desc(studentLeaves.createdAt)).limit(50),
          tx.select().from(students).where(eq(students.status, 'active')).orderBy(asc(students.firstName)),
          tx
            .select({ userId: users.id, displayName: users.displayName, roleId: memberships.roleId })
            .from(memberships)
            .innerJoin(users, eq(memberships.userId, users.id))
            .where(eq(memberships.status, 'active')),
        ]);

        // Scope records & students for Teacher ROLE-012 strictly to allocated sections
        let visibleAllocations = allocList;
        let visibleStudents = studentList;
        let visibleRecords = recordList;
        if (actor.roleId === 'ROLE-012') {
          visibleAllocations = allocList.filter((a) => a.teacherUserId === actor.userId);
          const allowedSectionIds = new Set(visibleAllocations.map((a) => a.sectionId));
          visibleStudents = studentList.filter((s) => allowedSectionIds.has(s.currentSectionId));
          const allowedSessionIds = new Set(
            sessionList.filter((sess) => allowedSectionIds.has(sess.sectionId)).map((s) => s.id),
          );
          visibleRecords = recordList.filter((r) => allowedSessionIds.has(r.sessionId));
        }

        return {
          schools: schoolList,
          campuses: campusList,
          academicYears: ayList,
          sections: sectionList,
          subjects: subjectList,
          rooms: roomList,
          allocations: visibleAllocations,
          periods: periodList,
          timetableEntries: ttList,
          substitutions: subsList,
          attendanceSessions: sessionList,
          attendanceRecords: visibleRecords,
          syncConflicts: conflictList,
          attendanceCorrections: corrList,
          studentLeaves: leaveList,
          students: visibleStudents,
          staffDirectory: staffList,
        };
      },
    );
  }

  async createAllocation(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateSubjectAllocationSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [sec] = await tx
          .select()
          .from(sections)
          .where(and(eq(sections.id, input.sectionId), eq(sections.campusId, input.campusId)))
          .limit(1);
        if (!sec) throw new BadRequestException('Section does not belong to target campus');

        const [saved] = await tx
          .insert(subjectAllocations)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            academicYearId: input.academicYearId,
            sectionId: input.sectionId,
            subjectId: input.subjectId,
            teacherUserId: input.teacherUserId,
            isClassTeacher: input.isClassTeacher,
            weeklyPeriods: input.weeklyPeriods,
          })
          .onConflictDoUpdate({
            target: [
              subjectAllocations.academicYearId,
              subjectAllocations.sectionId,
              subjectAllocations.subjectId,
            ],
            set: {
              teacherUserId: input.teacherUserId,
              isClassTeacher: input.isClassTeacher,
              weeklyPeriods: input.weeklyPeriods,
            },
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'academics.allocation.saved',
          entityType: 'subject_allocation',
          entityId: saved!.id,
          correlationId,
          diff: { sectionId: input.sectionId, subjectId: input.subjectId, teacherUserId: input.teacherUserId },
        });
        return saved!;
      },
    );
  }

  async upsertPeriod(
    actor: AuthenticatedActor,
    input: z.infer<typeof UpsertTimetablePeriodSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [saved] = await tx
          .insert(timetablePeriods)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            periodOrder: input.periodOrder,
            name: input.name,
            startTime: input.startTime,
            endTime: input.endTime,
            isBreak: input.isBreak,
          })
          .onConflictDoUpdate({
            target: [timetablePeriods.campusId, timetablePeriods.periodOrder],
            set: {
              name: input.name,
              startTime: input.startTime,
              endTime: input.endTime,
              isBreak: input.isBreak,
            },
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'academics.period.upserted',
          entityType: 'timetable_period',
          entityId: saved!.id,
          correlationId,
          diff: { periodOrder: input.periodOrder, name: input.name },
        });
        return saved!;
      },
    );
  }

  async createTimetableEntry(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateTimetableEntrySchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        // Explicit teacher, section, and room clash validation
        const existingSlotRows = await tx
          .select()
          .from(timetableEntries)
          .where(
            and(
              eq(timetableEntries.academicYearId, input.academicYearId),
              eq(timetableEntries.dayOfWeek, input.dayOfWeek),
              eq(timetableEntries.periodId, input.periodId),
            ),
          );

        if (existingSlotRows.some((e) => e.sectionId === input.sectionId)) {
          throw new ConflictException('Section already has a scheduled class in this period slot');
        }
        if (existingSlotRows.some((e) => e.teacherUserId === input.teacherUserId)) {
          throw new ConflictException('Teacher double-booking conflict: teacher assigned in same day & period');
        }
        if (input.roomId && existingSlotRows.some((e) => e.roomId === input.roomId)) {
          throw new ConflictException('Room double-booking conflict in this period slot');
        }

        const [created] = await tx
          .insert(timetableEntries)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            academicYearId: input.academicYearId,
            sectionId: input.sectionId,
            dayOfWeek: input.dayOfWeek,
            periodId: input.periodId,
            subjectId: input.subjectId,
            teacherUserId: input.teacherUserId,
            roomId: input.roomId ?? null,
            status: 'draft',
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'academics.timetable.entry_created',
          entityType: 'timetable_entry',
          entityId: created!.id,
          correlationId,
          diff: { dayOfWeek: input.dayOfWeek, sectionId: input.sectionId },
        });
        return created!;
      },
    );
  }

  async autoGenerateTimetable(
    actor: AuthenticatedActor,
    input: z.infer<typeof AutoGenerateTimetableSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [periods, allocs, allExistingEntries] = await Promise.all([
          tx
            .select()
            .from(timetablePeriods)
            .where(and(eq(timetablePeriods.campusId, input.campusId), eq(timetablePeriods.isBreak, false)))
            .orderBy(asc(timetablePeriods.periodOrder)),
          tx
            .select()
            .from(subjectAllocations)
            .where(
              and(
                eq(subjectAllocations.sectionId, input.sectionId),
                eq(subjectAllocations.academicYearId, input.academicYearId),
              ),
            ),
          tx
            .select()
            .from(timetableEntries)
            .where(eq(timetableEntries.academicYearId, input.academicYearId)),
        ]);

        if (periods.length === 0) {
          throw new BadRequestException('Configure at least one non-break timetable period first');
        }
        if (allocs.length === 0) {
          throw new BadRequestException('Allocate at least one subject & teacher to this section first');
        }

        const occupiedTeacherSlots = new Set(
          allExistingEntries.map((e) => `${e.dayOfWeek}|${e.periodId}|${e.teacherUserId}`),
        );
        const occupiedSectionSlots = new Set(
          allExistingEntries
            .filter((e) => e.sectionId === input.sectionId)
            .map((e) => `${e.dayOfWeek}|${e.periodId}`),
        );

        const createdEntries = [];
        for (const alloc of allocs) {
          let remaining = alloc.weeklyPeriods;
          for (let day = 1; day <= 5 && remaining > 0; day += 1) {
            for (const p of periods) {
              if (remaining <= 0) break;
              const secKey = `${day}|${p.id}`;
              const tchKey = `${day}|${p.id}|${alloc.teacherUserId}`;
              if (!occupiedSectionSlots.has(secKey) && !occupiedTeacherSlots.has(tchKey)) {
                const [entry] = await tx
                  .insert(timetableEntries)
                  .values({
                    organizationId: actor.scope.organizationId,
                    schoolId: input.schoolId,
                    campusId: input.campusId,
                    academicYearId: input.academicYearId,
                    sectionId: input.sectionId,
                    dayOfWeek: day,
                    periodId: p.id,
                    subjectId: alloc.subjectId,
                    teacherUserId: alloc.teacherUserId,
                    status: input.publishImmediately ? 'published' : 'draft',
                    publishedAt: input.publishImmediately ? new Date() : null,
                  })
                  .returning();
                if (entry) createdEntries.push(entry);
                occupiedSectionSlots.add(secKey);
                occupiedTeacherSlots.add(tchKey);
                remaining -= 1;
              }
            }
          }
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'academics.timetable.auto_generated',
          entityType: 'section',
          entityId: input.sectionId,
          correlationId,
          diff: { createdCount: createdEntries.length, published: input.publishImmediately },
        });
        return { createdCount: createdEntries.length, entries: createdEntries };
      },
    );
  }

  async createSubstitution(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateSubstitutionSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [entry] = await tx
          .select()
          .from(timetableEntries)
          .where(eq(timetableEntries.id, input.timetableEntryId))
          .limit(1);
        if (!entry) throw new NotFoundException('Timetable entry not found');
        this.assertScope(actor, entry.schoolId, entry.campusId);

        const conflictingTeach = await tx
          .select()
          .from(timetableEntries)
          .where(
            and(
              eq(timetableEntries.academicYearId, entry.academicYearId),
              eq(timetableEntries.dayOfWeek, entry.dayOfWeek),
              eq(timetableEntries.periodId, entry.periodId),
              eq(timetableEntries.teacherUserId, input.substituteTeacherUserId),
            ),
          )
          .limit(1);
        if (conflictingTeach[0]) {
          throw new ConflictException('Substitute teacher already has a scheduled class in this slot');
        }

        const [created] = await tx
          .insert(staffSubstitutions)
          .values({
            organizationId: entry.organizationId,
            schoolId: entry.schoolId,
            campusId: entry.campusId,
            timetableEntryId: entry.id,
            substitutionDate: input.substitutionDate,
            absentTeacherUserId: entry.teacherUserId,
            substituteTeacherUserId: input.substituteTeacherUserId,
            reason: input.reason,
            status: 'assigned',
            createdByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'academics.substitution.assigned.v1',
          scope: { organizationId: entry.organizationId, schoolId: entry.schoolId, campusId: entry.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: {
            substitutionId: created!.id,
            substituteTeacherUserId: input.substituteTeacherUserId,
            substitutionDate: input.substitutionDate,
          },
        });
        return created!;
      },
    );
  }

  private async getOrCreateAttendanceSession(
    tx: CampusOsTransaction,
    input: {
      organizationId: string;
      schoolId: string;
      campusId: string;
      academicYearId: string;
      sectionId: string;
      attendanceDate: string;
      mode: 'daily' | 'period';
      periodId?: string | null;
      markedByUserId: string;
    },
  ) {
    const existingRows = await tx
      .select()
      .from(attendanceSessions)
      .where(
        and(
          eq(attendanceSessions.sectionId, input.sectionId),
          eq(attendanceSessions.attendanceDate, input.attendanceDate),
          input.periodId
            ? eq(attendanceSessions.periodId, input.periodId)
            : isNull(attendanceSessions.periodId),
        ),
      )
      .limit(1);

    if (existingRows[0]) return existingRows[0];

    const [created] = await tx
      .insert(attendanceSessions)
      .values({
        organizationId: input.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        academicYearId: input.academicYearId,
        sectionId: input.sectionId,
        attendanceDate: input.attendanceDate,
        mode: input.mode,
        periodId: input.periodId ?? null,
        markedByUserId: input.markedByUserId,
      })
      .returning();
    return created!;
  }

  async submitAttendance(
    actor: AuthenticatedActor,
    input: z.infer<typeof SubmitAttendanceSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        await this.assertTeacherSectionScope(tx, actor, input.sectionId, input.attendanceDate);

        const session = await this.getOrCreateAttendanceSession(tx, {
          organizationId: actor.scope.organizationId,
          schoolId: input.schoolId,
          campusId: input.campusId,
          academicYearId: input.academicYearId,
          sectionId: input.sectionId,
          attendanceDate: input.attendanceDate,
          mode: input.mode,
          periodId: input.periodId,
          markedByUserId: actor.userId,
        });

        const savedRecords = [];
        for (const rec of input.records) {
          const [existing] = await tx
            .select()
            .from(attendanceRecords)
            .where(
              and(
                eq(attendanceRecords.sessionId, session.id),
                eq(attendanceRecords.studentId, rec.studentId),
              ),
            )
            .limit(1);

          if (existing?.hasServerCorrection) {
            throw new ConflictException(
              `Attendance for student ${rec.studentId} has an approved server correction; submit a new correction request instead.`,
            );
          }

          const [saved] = existing
            ? await tx
                .update(attendanceRecords)
                .set({
                  status: rec.status,
                  remarks: rec.remarks ?? null,
                  version: existing.version + 1,
                  lastModifiedByUserId: actor.userId,
                  updatedAt: new Date(),
                })
                .where(eq(attendanceRecords.id, existing.id))
                .returning()
            : await tx
                .insert(attendanceRecords)
                .values({
                  organizationId: actor.scope.organizationId,
                  schoolId: input.schoolId,
                  campusId: input.campusId,
                  sessionId: session.id,
                  studentId: rec.studentId,
                  status: rec.status,
                  remarks: rec.remarks ?? null,
                  lastModifiedByUserId: actor.userId,
                })
                .returning();

          if (saved) savedRecords.push(saved);

          if (rec.status === 'absent' || rec.status === 'late') {
            await this.auditOutbox.enqueueOutboxEvent(tx, {
              eventType: 'communication.absent_alert.requested.v1',
              scope: {
                organizationId: actor.scope.organizationId,
                schoolId: input.schoolId,
                campusId: input.campusId,
              },
              actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
              correlationId,
              payload: {
                studentId: rec.studentId,
                attendanceDate: input.attendanceDate,
                status: rec.status,
                channels: ['push', 'sms_fallback'],
              },
            });
          }
        }

        if (savedRecords.length > 0) {
          await this.auditOutbox.enqueueOutboxEvent(tx, {
            eventType: 'academics.attendance.recorded.v1',
            scope: {
              organizationId: actor.scope.organizationId,
              schoolId: input.schoolId,
              campusId: input.campusId,
            },
            actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
            correlationId,
            payload: {
              sessionId: session.id,
              sectionId: input.sectionId,
              attendanceDate: input.attendanceDate,
              recordCount: savedRecords.length,
            },
          });
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'academics.attendance.submitted',
          entityType: 'attendance_session',
          entityId: session.id,
          correlationId,
          diff: { sectionId: input.sectionId, attendanceDate: input.attendanceDate, count: savedRecords.length },
        });

        return { session, records: savedRecords };
      },
    );
  }

  async syncOfflineAttendanceBatch(
    actor: AuthenticatedActor,
    input: z.infer<typeof OfflineAttendanceSyncBatchSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const results: {
          clientOperationId: string;
          outcome: 'applied' | 'duplicateIgnored' | 'serverConflict';
          serverStatus: string;
          conflictId?: string;
          conflictReason?: string;
        }[] = [];

        for (const item of input.items) {
          this.assertScope(actor, item.schoolId, item.campusId);
          await this.assertTeacherSectionScope(tx, actor, item.sectionId, item.attendanceDate);

          // 1. Check idempotency via client_operation_id
          const [existingOp] = await tx
            .select()
            .from(attendanceRecords)
            .where(
              and(
                eq(attendanceRecords.organizationId, actor.scope.organizationId),
                eq(attendanceRecords.clientOperationId, item.clientOperationId),
              ),
            )
            .limit(1);

          if (existingOp) {
            results.push({
              clientOperationId: item.clientOperationId,
              outcome: 'duplicateIgnored',
              serverStatus: existingOp.status,
            });
            continue;
          }

          const session = await this.getOrCreateAttendanceSession(tx, {
            organizationId: actor.scope.organizationId,
            schoolId: item.schoolId,
            campusId: item.campusId,
            academicYearId: item.academicYearId,
            sectionId: item.sectionId,
            attendanceDate: item.attendanceDate,
            mode: item.periodId ? 'period' : 'daily',
            periodId: item.periodId,
            markedByUserId: actor.userId,
          });

          const lockedRows = await tx.execute<typeof attendanceRecords.$inferSelect>(
            sql`SELECT * FROM attendance_records WHERE session_id = ${session.id} AND student_id = ${item.studentId} FOR UPDATE`,
          );

          const [existing] = lockedRows[0]
            ? await tx
                .select()
                .from(attendanceRecords)
                .where(eq(attendanceRecords.id, lockedRows[0].id))
                .limit(1)
            : [];

          // 2. Conflict check: NEVER overwrite approved server correction OR stale version!
          if (
            existing &&
            (existing.hasServerCorrection ||
              (item.clientBaseVersion > 0 && existing.version > item.clientBaseVersion))
          ) {
            const conflictReason = existing.hasServerCorrection
              ? 'Server has an approved attendance correction that cannot be overwritten by offline queue'
              : `Offline client base version ${item.clientBaseVersion} is behind server version ${existing.version}`;

            const [conflict] = await tx
              .insert(syncConflicts)
              .values({
                organizationId: actor.scope.organizationId,
                schoolId: item.schoolId,
                campusId: item.campusId,
                entityType: 'attendance_record',
                clientOperationId: item.clientOperationId,
                sectionId: item.sectionId,
                studentId: item.studentId,
                attendanceDate: item.attendanceDate,
                clientPayload: {
                  status: item.status,
                  remarks: item.remarks ?? null,
                  createdAtUtc: item.createdAtUtc,
                },
                serverState: {
                  status: existing.status,
                  version: existing.version,
                  hasServerCorrection: existing.hasServerCorrection,
                },
                conflictReason,
                status: 'open',
                createdByUserId: actor.userId,
              })
              .returning();

            await this.auditOutbox.recordAudit(tx, {
              scope: { organizationId: actor.scope.organizationId, schoolId: item.schoolId, campusId: item.campusId },
              actorType: 'user',
              actorId: actor.userId,
              roleId: actor.roleId,
              action: 'academics.offline_sync.conflict_detected',
              entityType: 'sync_conflict',
              entityId: conflict!.id,
              correlationId,
              diff: { clientOperationId: item.clientOperationId, serverStatus: existing.status },
            });

            results.push({
              clientOperationId: item.clientOperationId,
              outcome: 'serverConflict',
              serverStatus: existing.status,
              conflictId: conflict!.id,
              conflictReason,
            });
            continue;
          }

          // 3. Apply idempotently
          const [saved] = existing
            ? await tx
                .update(attendanceRecords)
                .set({
                  status: item.status,
                  remarks: item.remarks ?? existing.remarks,
                  clientOperationId: item.clientOperationId,
                  version: existing.version + 1,
                  lastModifiedByUserId: actor.userId,
                  updatedAt: new Date(),
                })
                .where(eq(attendanceRecords.id, existing.id))
                .returning()
            : await tx
                .insert(attendanceRecords)
                .values({
                  organizationId: actor.scope.organizationId,
                  schoolId: item.schoolId,
                  campusId: item.campusId,
                  sessionId: session.id,
                  studentId: item.studentId,
                  status: item.status,
                  remarks: item.remarks ?? null,
                  clientOperationId: item.clientOperationId,
                  version: 1,
                  hasServerCorrection: false,
                  lastModifiedByUserId: actor.userId,
                })
                .returning();

          if (item.status === 'absent' || item.status === 'late') {
            await this.auditOutbox.enqueueOutboxEvent(tx, {
              eventType: 'communication.absent_alert.requested.v1',
              scope: {
                organizationId: actor.scope.organizationId,
                schoolId: item.schoolId,
                campusId: item.campusId,
              },
              actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
              correlationId,
              payload: {
                studentId: item.studentId,
                attendanceDate: item.attendanceDate,
                status: item.status,
                source: 'offline_sync',
                clientOperationId: item.clientOperationId,
              },
            });
          }

          results.push({
            clientOperationId: item.clientOperationId,
            outcome: 'applied',
            serverStatus: saved!.status,
          });
        }

        return { results };
      },
    );
  }

  async resolveSyncConflict(
    actor: AuthenticatedActor,
    conflictId: string,
    input: z.infer<typeof ResolveSyncConflictSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [conflict] = await tx
          .select()
          .from(syncConflicts)
          .where(eq(syncConflicts.id, conflictId))
          .limit(1);
        if (!conflict) throw new NotFoundException('Sync conflict not found');
        this.assertScope(actor, conflict.schoolId, conflict.campusId);

        if (conflict.status !== 'open') {
          throw new ConflictException(`Conflict is already ${conflict.status}`);
        }

        if (input.resolution === 'apply_client') {
          const clientStatus = String(conflict.clientPayload['status'] ?? 'present');
          const [session] = await tx
            .select()
            .from(attendanceSessions)
            .where(
              and(
                eq(attendanceSessions.sectionId, conflict.sectionId),
                eq(attendanceSessions.attendanceDate, conflict.attendanceDate),
              ),
            )
            .limit(1);
          if (session) {
            await tx
              .update(attendanceRecords)
              .set({
                status: clientStatus,
                hasServerCorrection: true,
                lastModifiedByUserId: actor.userId,
                updatedAt: new Date(),
              })
              .where(
                and(
                  eq(attendanceRecords.sessionId, session.id),
                  eq(attendanceRecords.studentId, conflict.studentId),
                ),
              );
          }
        }

        const [resolved] = await tx
          .update(syncConflicts)
          .set({
            status: input.resolution === 'keep_server' ? 'resolved_keep_server' : 'resolved_apply_client',
            resolvedByUserId: actor.userId,
            resolvedAt: new Date(),
          })
          .where(eq(syncConflicts.id, conflict.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: conflict.organizationId, schoolId: conflict.schoolId, campusId: conflict.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'academics.sync_conflict.resolved',
          entityType: 'sync_conflict',
          entityId: conflict.id,
          reason: input.note,
          correlationId,
          diff: { resolution: input.resolution },
        });
        return resolved!;
      },
    );
  }

  async requestCorrection(
    actor: AuthenticatedActor,
    recordId: string,
    input: z.infer<typeof RequestAttendanceCorrectionSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [rec] = await tx
          .select()
          .from(attendanceRecords)
          .where(eq(attendanceRecords.id, recordId))
          .limit(1);
        if (!rec) throw new NotFoundException('Attendance record not found');
        this.assertScope(actor, rec.schoolId, rec.campusId);

        const [sess] = await tx
          .select()
          .from(attendanceSessions)
          .where(eq(attendanceSessions.id, rec.sessionId))
          .limit(1);
        if (sess) {
          await this.assertTeacherSectionScope(tx, actor, sess.sectionId, sess.attendanceDate);
        }

        const [created] = await tx
          .insert(attendanceCorrections)
          .values({
            organizationId: rec.organizationId,
            schoolId: rec.schoolId,
            campusId: rec.campusId,
            attendanceRecordId: rec.id,
            studentId: rec.studentId,
            oldStatus: rec.status,
            requestedStatus: input.requestedStatus,
            reason: input.reason,
            status: 'pending',
            requestedByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: rec.organizationId, schoolId: rec.schoolId, campusId: rec.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'academics.attendance_correction.requested',
          entityType: 'attendance_correction',
          entityId: created!.id,
          reason: input.reason,
          correlationId,
          diff: { oldStatus: rec.status, requestedStatus: input.requestedStatus },
        });
        return created!;
      },
    );
  }

  async reviewCorrection(
    actor: AuthenticatedActor,
    correctionId: string,
    input: z.infer<typeof ReviewAttendanceCorrectionSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [corr] = await tx
          .select()
          .from(attendanceCorrections)
          .where(eq(attendanceCorrections.id, correctionId))
          .limit(1);
        if (!corr) throw new NotFoundException('Attendance correction not found');
        this.assertScope(actor, corr.schoolId, corr.campusId);

        if (corr.status !== 'pending') {
          throw new ConflictException(`Correction is already ${corr.status}`);
        }

        if (input.decision === 'approved') {
          const [rec] = await tx
            .select()
            .from(attendanceRecords)
            .where(eq(attendanceRecords.id, corr.attendanceRecordId))
            .limit(1);
          if (rec) {
            await tx
              .update(attendanceRecords)
              .set({
                status: corr.requestedStatus,
                hasServerCorrection: true,
                version: rec.version + 1,
                lastModifiedByUserId: actor.userId,
                updatedAt: new Date(),
              })
              .where(eq(attendanceRecords.id, rec.id));
          }
        }

        const [reviewed] = await tx
          .update(attendanceCorrections)
          .set({
            status: input.decision,
            reviewedByUserId: actor.userId,
            reviewNote: input.reviewNote,
            reviewedAt: new Date(),
          })
          .where(eq(attendanceCorrections.id, corr.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: corr.organizationId, schoolId: corr.schoolId, campusId: corr.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: `academics.attendance_correction.${input.decision}`,
          entityType: 'attendance_correction',
          entityId: corr.id,
          reason: input.reviewNote,
          correlationId,
          diff: { requestedStatus: corr.requestedStatus },
        });
        return reviewed!;
      },
    );
  }

  async createStudentLeave(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateStudentLeaveSchema>,
    correlationId: string,
  ) {
    if (input.fromDate > input.toDate) {
      throw new BadRequestException('fromDate must precede or equal toDate');
    }

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [stu] = await tx.select().from(students).where(eq(students.id, input.studentId)).limit(1);
        if (!stu) throw new NotFoundException('Student not found');
        this.assertScope(actor, stu.schoolId, stu.campusId);

        if (actor.roleId === 'ROLE-017') {
          const link = await tx
            .select()
            .from(studentGuardians)
            .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
            .where(and(eq(studentGuardians.studentId, stu.id), eq(guardians.userId, actor.userId)))
            .limit(1);
          if (link.length === 0) {
            throw new ForbiddenException('Guardian cannot submit leave for an unlinked child');
          }
        }

        const [created] = await tx
          .insert(studentLeaves)
          .values({
            organizationId: stu.organizationId,
            schoolId: stu.schoolId,
            campusId: stu.campusId,
            studentId: stu.id,
            leaveType: input.leaveType,
            fromDate: input.fromDate,
            toDate: input.toDate,
            reason: input.reason,
            status: 'pending',
            requestedByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: stu.organizationId, schoolId: stu.schoolId, campusId: stu.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'academics.leave.requested',
          entityType: 'student_leave',
          entityId: created!.id,
          correlationId,
          diff: { leaveType: input.leaveType, fromDate: input.fromDate, toDate: input.toDate },
        });
        return created!;
      },
    );
  }

  async reviewStudentLeave(
    actor: AuthenticatedActor,
    leaveId: string,
    input: z.infer<typeof ReviewStudentLeaveSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [lv] = await tx
          .select()
          .from(studentLeaves)
          .where(eq(studentLeaves.id, leaveId))
          .limit(1);
        if (!lv) throw new NotFoundException('Student leave request not found');
        this.assertScope(actor, lv.schoolId, lv.campusId);

        const [stu] = await tx.select().from(students).where(eq(students.id, lv.studentId)).limit(1);
        if (stu) {
          await this.assertTeacherSectionScope(tx, actor, stu.currentSectionId, lv.fromDate);
        }

        const [reviewed] = await tx
          .update(studentLeaves)
          .set({
            status: input.decision,
            reviewedByUserId: actor.userId,
            reviewNote: input.reviewNote,
            reviewedAt: new Date(),
          })
          .where(eq(studentLeaves.id, lv.id))
          .returning();

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: `academics.leave.${input.decision}.v1`,
          scope: { organizationId: lv.organizationId, schoolId: lv.schoolId, campusId: lv.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: { leaveId: lv.id, studentId: lv.studentId, decision: input.decision },
        });
        return reviewed!;
      },
    );
  }
}
