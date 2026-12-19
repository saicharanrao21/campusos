import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  type ApplicantPortalApplySchema,
  type AssignEnquirySchema,
  type CaptureSandboxPaymentSchema,
  type ConvertApplicationSchema,
  type CreateAdmissionPaymentIntentSchema,
  type CreateApplicationSchema,
  type CreateEnquirySchema,
  type CreateEnquirySourceSchema,
  type IssueOfferSchema,
  type LogFollowupSchema,
  normalizeIndianPhone,
  normalizePersonName,
  type ResolveDuplicateSchema,
  type RespondOfferSchema,
  type ScheduleAssessmentSchema,
  type ScoreAssessmentSchema,
  type UploadApplicantDocumentSchema,
  type VerifyApplicantDocumentSchema,
  type WaitlistAddSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import type { CampusOsTransaction } from '../../database/rls.js';
import {
  academicYears,
  admissionAssessments,
  admissionPayments,
  applicantDocuments,
  applications,
  campuses,
  customForms,
  duplicateCandidates,
  enquiries,
  enquiryFollowups,
  enquirySources,
  enrolments,
  grades,
  guardians,
  lifecycleEvents,
  memberships,
  numberingRules,
  offers,
  schools,
  sections,
  studentGuardians,
  students,
  users,
  waitlists,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';
import { SaasService } from '../saas/saas.service.js';

@Injectable()
export class AdmissionsService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
    private readonly saasService: SaasService,
  ) {}

  private assertScope(actor: AuthenticatedActor, schoolId: string, campusId?: string | null) {
    if (actor.scope.schoolId && actor.scope.schoolId !== schoolId) {
      throw new ForbiddenException('School-scoped user cannot mutate another school');
    }
    if (campusId && actor.scope.campusId && actor.scope.campusId !== campusId) {
      throw new ForbiddenException('Campus-scoped user cannot mutate another campus');
    }
  }

  private async getSectionSeatStatus(tx: CampusOsTransaction, sectionId: string) {
    const [sectionRow] = await tx
      .select()
      .from(sections)
      .where(eq(sections.id, sectionId))
      .limit(1);
    if (!sectionRow) {
      throw new NotFoundException('Target section not found in authorized scope');
    }

    const activeEnrolRows = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(enrolments)
      .where(and(eq(enrolments.sectionId, sectionId), eq(enrolments.status, 'active')));

    const activeOfferRows = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(offers)
      .innerJoin(applications, eq(offers.applicationId, applications.id))
      .where(
        and(
          eq(offers.sectionId, sectionId),
          inArray(offers.status, ['issued', 'accepted']),
          sql`${applications.convertedStudentId} IS NULL`,
        ),
      );

    const enrolledCount = activeEnrolRows[0]?.count ?? 0;
    const heldOfferCount = activeOfferRows[0]?.count ?? 0;
    const availableSeats = Math.max(0, sectionRow.capacity - enrolledCount - heldOfferCount);

    return {
      section: sectionRow,
      capacity: sectionRow.capacity,
      enrolledCount,
      heldOfferCount,
      availableSeats,
    };
  }

  private async detectDuplicatesInTx(
    tx: CampusOsTransaction,
    input: {
      organizationId: string;
      schoolId: string;
      campusId: string;
      sourceEntityType: 'enquiry' | 'application';
      sourceEntityId: string;
      childName: string;
      childDob?: string | null;
      guardianPhone: string;
      guardianEmail?: string | null;
    },
  ) {
    const normChild = normalizePersonName(input.childName);
    const normPhone = normalizeIndianPhone(input.guardianPhone);
    const normEmail = input.guardianEmail?.trim().toLowerCase() ?? null;

    const candidates: {
      matchedEntityType: 'enquiry' | 'application' | 'student';
      matchedEntityId: string;
      matchScore: number;
      matchReasons: string[];
    }[] = [];

    const existingApplications = await tx
      .select()
      .from(applications)
      .where(eq(applications.schoolId, input.schoolId));

    for (const app of existingApplications) {
      if (input.sourceEntityType === 'application' && app.id === input.sourceEntityId) continue;
      let score = 0;
      const reasons: string[] = [];
      if (app.guardianPhone === normPhone) {
        score += 50;
        reasons.push('matching_guardian_phone');
      }
      if (normEmail && app.guardianEmail?.toLowerCase() === normEmail) {
        score += 30;
        reasons.push('matching_guardian_email');
      }
      const existingName = normalizePersonName(`${app.childFirstName} ${app.childLastName}`);
      if (existingName === normChild) {
        score += input.childDob && app.childDob === input.childDob ? 45 : 25;
        reasons.push(
          input.childDob && app.childDob === input.childDob ? 'exact_child_name_and_dob' : 'matching_child_name',
        );
      }
      if (score >= 50) {
        candidates.push({
          matchedEntityType: 'application',
          matchedEntityId: app.id,
          matchScore: Math.min(100, score),
          matchReasons: reasons,
        });
      }
    }

    const existingEnquiries = await tx
      .select()
      .from(enquiries)
      .where(eq(enquiries.schoolId, input.schoolId));

    for (const enq of existingEnquiries) {
      if (input.sourceEntityType === 'enquiry' && enq.id === input.sourceEntityId) continue;
      let score = 0;
      const reasons: string[] = [];
      if (enq.guardianPhone === normPhone) {
        score += 50;
        reasons.push('matching_guardian_phone');
      }
      if (normEmail && enq.guardianEmail?.toLowerCase() === normEmail) {
        score += 30;
        reasons.push('matching_guardian_email');
      }
      if (normalizePersonName(enq.childName) === normChild) {
        score += input.childDob && enq.childDob === input.childDob ? 45 : 25;
        reasons.push('matching_child_name');
      }
      if (score >= 50) {
        candidates.push({
          matchedEntityType: 'enquiry',
          matchedEntityId: enq.id,
          matchScore: Math.min(100, score),
          matchReasons: reasons,
        });
      }
    }

    const existingStudents = await tx
      .select({
        id: students.id,
        firstName: students.firstName,
        lastName: students.lastName,
        dob: students.dob,
        guardianPhone: guardians.phoneE164,
        guardianEmail: guardians.email,
      })
      .from(students)
      .leftJoin(guardians, eq(students.primaryGuardianId, guardians.id))
      .where(eq(students.schoolId, input.schoolId));

    for (const stu of existingStudents) {
      let score = 0;
      const reasons: string[] = [];
      if (stu.guardianPhone === normPhone) {
        score += 50;
        reasons.push('existing_enrolled_family_phone');
      }
      if (normEmail && stu.guardianEmail?.toLowerCase() === normEmail) {
        score += 30;
        reasons.push('existing_enrolled_family_email');
      }
      const stuName = normalizePersonName(`${stu.firstName} ${stu.lastName}`);
      if (stuName === normChild && (!input.childDob || stu.dob === input.childDob)) {
        score += 45;
        reasons.push('existing_student_same_child');
      }
      if (score >= 50) {
        candidates.push({
          matchedEntityType: 'student',
          matchedEntityId: stu.id,
          matchScore: Math.min(100, score),
          matchReasons: reasons,
        });
      }
    }

    if (candidates.length === 0) return [];

    const inserted = [];
    for (const c of candidates.slice(0, 5)) {
      const [row] = await tx
        .insert(duplicateCandidates)
        .values({
          organizationId: input.organizationId,
          schoolId: input.schoolId,
          campusId: input.campusId,
          sourceEntityType: input.sourceEntityType,
          sourceEntityId: input.sourceEntityId,
          matchedEntityType: c.matchedEntityType,
          matchedEntityId: c.matchedEntityId,
          matchScore: c.matchScore,
          matchReasons: c.matchReasons,
          status: 'open',
        })
        .returning();
      if (row) inserted.push(row);
    }
    return inserted;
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
          yearList,
          gradeList,
          sectionList,
          sourceList,
          enquiryList,
          followupList,
          applicationList,
          docList,
          assessmentList,
          waitlistRows,
          offerList,
          paymentList,
          duplicateRows,
          studentRows,
          guardianRows,
          staffMemberships,
        ] = await Promise.all([
          tx.select().from(schools).orderBy(asc(schools.code)),
          tx.select().from(campuses).orderBy(asc(campuses.code)),
          tx.select().from(academicYears).orderBy(desc(academicYears.startDate)),
          tx.select().from(grades).orderBy(asc(grades.sortOrder)),
          tx.select().from(sections).orderBy(asc(sections.name)),
          tx.select().from(enquirySources).orderBy(desc(enquirySources.createdAt)),
          tx.select().from(enquiries).orderBy(desc(enquiries.createdAt)),
          tx.select().from(enquiryFollowups).orderBy(desc(enquiryFollowups.createdAt)),
          tx.select().from(applications).orderBy(desc(applications.createdAt)),
          tx.select().from(applicantDocuments).orderBy(desc(applicantDocuments.createdAt)),
          tx.select().from(admissionAssessments).orderBy(desc(admissionAssessments.createdAt)),
          tx.select().from(waitlists).orderBy(asc(waitlists.position)),
          tx.select().from(offers).orderBy(desc(offers.createdAt)),
          tx.select().from(admissionPayments).orderBy(desc(admissionPayments.createdAt)),
          tx.select().from(duplicateCandidates).orderBy(desc(duplicateCandidates.createdAt)),
          tx.select().from(students).orderBy(desc(students.createdAt)).limit(50),
          tx.select().from(guardians).orderBy(desc(guardians.createdAt)).limit(50),
          tx
            .select({
              userId: users.id,
              displayName: users.displayName,
              email: users.email,
              roleId: memberships.roleId,
            })
            .from(memberships)
            .innerJoin(users, eq(memberships.userId, users.id))
            .where(eq(memberships.status, 'active')),
        ]);

        const sectionsWithSeats = await Promise.all(
          sectionList.map(async (sec) => {
            const seatStatus = await this.getSectionSeatStatus(tx, sec.id);
            return {
              ...sec,
              enrolledCount: seatStatus.enrolledCount,
              heldOfferCount: seatStatus.heldOfferCount,
              availableSeats: seatStatus.availableSeats,
            };
          }),
        );

        return {
          schools: schoolList,
          campuses: campusList,
          academicYears: yearList,
          grades: gradeList,
          sections: sectionsWithSeats,
          sources: sourceList,
          enquiries: enquiryList,
          followups: followupList,
          applications: applicationList,
          documents: docList,
          assessments: assessmentList,
          waitlists: waitlistRows,
          offers: offerList,
          payments: paymentList,
          duplicates: duplicateRows,
          recentStudents: studentRows,
          guardians: guardianRows,
          staffDirectory: staffMemberships,
        };
      },
    );
  }

  async createSource(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateEnquirySourceSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [schoolRow] = await tx
          .select()
          .from(schools)
          .where(eq(schools.id, input.schoolId))
          .limit(1);
        if (!schoolRow) {
          throw new NotFoundException('School not found inside authorized scope');
        }

        const [created] = await tx
          .insert(enquirySources)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            channel: input.channel,
            name: input.name,
            utmSource: input.utmSource ?? null,
            utmMedium: input.utmMedium ?? null,
            utmCampaign: input.utmCampaign ?? null,
            budgetPaise: input.budgetPaise,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'admissions.source.created',
          entityType: 'enquiry_source',
          entityId: created!.id,
          correlationId,
          diff: { channel: input.channel, name: input.name },
        });
        return created!;
      },
    );
  }

  async createEnquiry(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateEnquirySchema>,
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
        const [campusRow] = await tx
          .select()
          .from(campuses)
          .where(and(eq(campuses.id, input.campusId), eq(campuses.schoolId, input.schoolId)))
          .limit(1);
        if (!campusRow) {
          throw new NotFoundException('Campus not found in authorized school');
        }

        const [ayRow] = await tx
          .select()
          .from(academicYears)
          .where(and(eq(academicYears.id, input.academicYearId), eq(academicYears.schoolId, input.schoolId)))
          .limit(1);
        if (!ayRow) {
          throw new BadRequestException('Academic year does not belong to school');
        }

        const [gradeRow] = await tx
          .select()
          .from(grades)
          .where(and(eq(grades.id, input.gradeId), eq(grades.schoolId, input.schoolId)))
          .limit(1);
        if (!gradeRow) {
          throw new BadRequestException('Grade does not belong to school');
        }

        const normalizedPhone = normalizeIndianPhone(input.guardianPhone);
        const slaDueAt = new Date(Date.now() + input.slaHours * 3_600_000);

        const [created] = await tx
          .insert(enquiries)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            academicYearId: input.academicYearId,
            gradeId: input.gradeId,
            sourceId: input.sourceId ?? null,
            childName: input.childName.trim(),
            childDob: input.childDob ?? null,
            gender: input.gender,
            guardianName: input.guardianName.trim(),
            guardianPhone: normalizedPhone,
            guardianEmail: input.guardianEmail?.trim().toLowerCase() ?? null,
            utmSource: input.utmSource ?? null,
            utmMedium: input.utmMedium ?? null,
            utmCampaign: input.utmCampaign ?? null,
            stage: 'new',
            slaDueAt,
            notes: input.notes ?? null,
          })
          .returning();

        const duplicatesDetected = await this.detectDuplicatesInTx(tx, {
          organizationId: actor.scope.organizationId,
          schoolId: input.schoolId,
          campusId: input.campusId,
          sourceEntityType: 'enquiry',
          sourceEntityId: created!.id,
          childName: created!.childName,
          childDob: created!.childDob,
          guardianPhone: normalizedPhone,
          guardianEmail: created!.guardianEmail,
        });

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'admissions.enquiry.created',
          entityType: 'enquiry',
          entityId: created!.id,
          correlationId,
          diff: { stage: 'new', gradeId: input.gradeId, duplicateMatches: duplicatesDetected.length },
        });

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'admissions.enquiry.created.v1',
          scope: {
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
          },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: { enquiryId: created!.id, gradeId: input.gradeId, stage: 'new' },
        });

        return { enquiry: created!, duplicatesDetected };
      },
    );
  }

  async assignEnquiry(
    actor: AuthenticatedActor,
    enquiryId: string,
    input: z.infer<typeof AssignEnquirySchema>,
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
        const [enq] = await tx.select().from(enquiries).where(eq(enquiries.id, enquiryId)).limit(1);
        if (!enq) throw new NotFoundException('Enquiry not found');
        this.assertScope(actor, enq.schoolId, enq.campusId);

        const [assignee] = await tx
          .select()
          .from(memberships)
          .where(
            and(
              eq(memberships.userId, input.assignedToUserId),
              eq(memberships.organizationId, actor.scope.organizationId),
              eq(memberships.status, 'active'),
            ),
          )
          .limit(1);
        if (!assignee) {
          throw new BadRequestException('Assignee must be an active member of this organization');
        }

        const [updated] = await tx
          .update(enquiries)
          .set({
            assignedToUserId: input.assignedToUserId,
            slaDueAt: input.slaDueAt ? new Date(input.slaDueAt) : enq.slaDueAt,
            stage: input.stage ?? (enq.stage === 'new' ? 'contacted' : enq.stage),
            updatedAt: new Date(),
          })
          .where(eq(enquiries.id, enq.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: enq.organizationId, schoolId: enq.schoolId, campusId: enq.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'admissions.enquiry.assigned',
          entityType: 'enquiry',
          entityId: enq.id,
          correlationId,
          diff: { assignedToUserId: input.assignedToUserId },
        });
        return updated!;
      },
    );
  }

  async logFollowup(
    actor: AuthenticatedActor,
    enquiryId: string,
    input: z.infer<typeof LogFollowupSchema>,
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
        const [enq] = await tx.select().from(enquiries).where(eq(enquiries.id, enquiryId)).limit(1);
        if (!enq) throw new NotFoundException('Enquiry not found');
        this.assertScope(actor, enq.schoolId, enq.campusId);

        const now = new Date();
        const dueAt = input.dueAt ? new Date(input.dueAt) : enq.slaDueAt;
        const slaStatus = input.markCompleted
          ? now <= dueAt
            ? 'on_time'
            : 'overdue'
          : now > dueAt
            ? 'overdue'
            : 'pending';

        const [created] = await tx
          .insert(enquiryFollowups)
          .values({
            organizationId: enq.organizationId,
            schoolId: enq.schoolId,
            campusId: enq.campusId,
            enquiryId: enq.id,
            channel: input.channel,
            summary: input.summary,
            outcome: input.outcome,
            dueAt,
            completedAt: input.markCompleted ? now : null,
            slaStatus,
            createdByUserId: actor.userId,
          })
          .returning();

        const nextStage =
          input.outcome === 'visit_booked' || input.channel === 'campus_visit'
            ? 'visit_scheduled'
            : enq.stage === 'new'
              ? 'contacted'
              : enq.stage;

        await tx
          .update(enquiries)
          .set({ stage: nextStage, updatedAt: now })
          .where(eq(enquiries.id, enq.id));

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: enq.organizationId, schoolId: enq.schoolId, campusId: enq.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'admissions.followup.logged',
          entityType: 'enquiry_followup',
          entityId: created!.id,
          correlationId,
          diff: { outcome: input.outcome, slaStatus },
        });
        return created!;
      },
    );
  }

  async getAttributionReport(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [sourceRows, enquiryRows, appRows] = await Promise.all([
          tx.select().from(enquirySources),
          tx.select().from(enquiries),
          tx.select().from(applications),
        ]);

        const appByEnquiryId = new Map(
          appRows.filter((a) => a.enquiryId).map((a) => [a.enquiryId!, a]),
        );

        const bySource = sourceRows.map((src) => {
          const matchedEnquiries = enquiryRows.filter((e) => e.sourceId === src.id);
          const appliedCount = matchedEnquiries.filter(
            (e) => e.stage === 'applied' || e.stage === 'converted' || appByEnquiryId.has(e.id),
          ).length;
          const convertedCount = matchedEnquiries.filter(
            (e) => e.stage === 'converted' || appByEnquiryId.get(e.id)?.stage === 'converted',
          ).length;
          return {
            sourceId: src.id,
            name: src.name,
            channel: src.channel,
            utmCampaign: src.utmCampaign,
            budgetPaise: src.budgetPaise,
            enquiriesCount: matchedEnquiries.length,
            applicationsCount: appliedCount,
            convertedCount,
            conversionRatePct:
              matchedEnquiries.length > 0
                ? Math.round((convertedCount / matchedEnquiries.length) * 1000) / 10
                : 0,
            costPerEnrolmentPaise:
              convertedCount > 0 ? Math.round(src.budgetPaise / convertedCount) : null,
          };
        });

        const directPortalApps = appRows.filter((a) => !a.enquiryId);
        return {
          totals: {
            enquiries: enquiryRows.length,
            applications: appRows.length,
            converted: appRows.filter((a) => a.stage === 'converted').length,
            directPortalApplications: directPortalApps.length,
          },
          bySource,
        };
      },
    );
  }

  private async insertApplicationInTx(
    tx: CampusOsTransaction,
    input: {
      organizationId: string;
      schoolId: string;
      campusId: string;
      academicYearId: string;
      gradeId: string;
      enquiryId?: string | null;
      applicantUserId?: string | null;
      childFirstName: string;
      childLastName: string;
      childDob: string;
      gender: string;
      guardianName: string;
      guardianPhone: string;
      guardianEmail?: string | null;
      guardianRelation: string;
      customFormId?: string | null;
      customAnswers: Record<string, unknown>;
      submitImmediately: boolean;
      applicationFeePaise: number;
    },
    actor: { actorType: 'user'; actorId: string; roleId?: string },
    correlationId: string,
  ) {
    const [campusRow] = await tx
      .select()
      .from(campuses)
      .where(and(eq(campuses.id, input.campusId), eq(campuses.schoolId, input.schoolId)))
      .limit(1);
    if (!campusRow) {
      throw new BadRequestException('Campus does not belong to school');
    }

    const [ayRow] = await tx
      .select()
      .from(academicYears)
      .where(and(eq(academicYears.id, input.academicYearId), eq(academicYears.schoolId, input.schoolId)))
      .limit(1);
    if (!ayRow) {
      throw new BadRequestException('Academic year does not belong to school');
    }

    const [gradeRow] = await tx
      .select()
      .from(grades)
      .where(and(eq(grades.id, input.gradeId), eq(grades.schoolId, input.schoolId)))
      .limit(1);
    if (!gradeRow) {
      throw new BadRequestException('Grade does not belong to school');
    }

    if (input.enquiryId) {
      const [enqRow] = await tx
        .select()
        .from(enquiries)
        .where(and(eq(enquiries.id, input.enquiryId), eq(enquiries.campusId, input.campusId)))
        .limit(1);
      if (!enqRow) {
        throw new BadRequestException('Linked enquiry not found inside target campus');
      }
    }

    if (input.customFormId) {
      const [formRow] = await tx
        .select()
        .from(customForms)
        .where(and(eq(customForms.id, input.customFormId), eq(customForms.schoolId, input.schoolId)))
        .limit(1);
      if (!formRow) {
        throw new BadRequestException('Custom form not found in school');
      }
    }

    const normPhone = normalizeIndianPhone(input.guardianPhone);
    const trackingCode = `APP-${new Date().getUTCFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const stage = input.submitImmediately ? 'submitted' : 'draft';

    const [created] = await tx
      .insert(applications)
      .values({
        organizationId: input.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        academicYearId: input.academicYearId,
        gradeId: input.gradeId,
        enquiryId: input.enquiryId ?? null,
        applicantUserId: input.applicantUserId ?? null,
        trackingCode,
        childFirstName: input.childFirstName.trim(),
        childLastName: input.childLastName.trim(),
        childDob: input.childDob,
        gender: input.gender,
        guardianName: input.guardianName.trim(),
        guardianPhone: normPhone,
        guardianEmail: input.guardianEmail?.trim().toLowerCase() ?? null,
        guardianRelation: input.guardianRelation,
        customFormId: input.customFormId ?? null,
        customAnswers: input.customAnswers,
        stage,
        applicationFeePaise: input.applicationFeePaise,
        applicationFeeStatus: input.applicationFeePaise === 0 ? 'waived' : 'unpaid',
        submittedAt: input.submitImmediately ? new Date() : null,
      })
      .returning();

    if (input.enquiryId) {
      await tx
        .update(enquiries)
        .set({ stage: 'applied', updatedAt: new Date() })
        .where(eq(enquiries.id, input.enquiryId));
    }

    const duplicatesDetected = await this.detectDuplicatesInTx(tx, {
      organizationId: input.organizationId,
      schoolId: input.schoolId,
      campusId: input.campusId,
      sourceEntityType: 'application',
      sourceEntityId: created!.id,
      childName: `${created!.childFirstName} ${created!.childLastName}`,
      childDob: created!.childDob,
      guardianPhone: normPhone,
      guardianEmail: created!.guardianEmail,
    });

    await this.auditOutbox.recordAudit(tx, {
      scope: {
        organizationId: input.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
      },
      actorType: actor.actorType,
      actorId: actor.actorId,
      roleId: actor.roleId,
      action: input.submitImmediately ? 'admissions.application.submitted' : 'admissions.application.drafted',
      entityType: 'application',
      entityId: created!.id,
      correlationId,
      diff: { trackingCode, stage, duplicateMatches: duplicatesDetected.length },
    });

    if (input.submitImmediately) {
      await this.auditOutbox.enqueueOutboxEvent(tx, {
        eventType: 'admissions.application.submitted.v1',
        scope: {
          organizationId: input.organizationId,
          schoolId: input.schoolId,
          campusId: input.campusId,
        },
        actor: {
          actor_type: actor.actorType,
          actor_id: actor.actorId,
          role_id: actor.roleId,
        },
        correlationId,
        payload: { applicationId: created!.id, trackingCode, gradeId: input.gradeId },
      });
    }

    return { application: created!, duplicatesDetected };
  }

  async createApplication(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateApplicationSchema>,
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
      async (tx) =>
        this.insertApplicationInTx(
          tx,
          {
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            academicYearId: input.academicYearId,
            gradeId: input.gradeId,
            enquiryId: input.enquiryId,
            applicantUserId: actor.roleId === 'ROLE-017' ? actor.userId : null,
            childFirstName: input.childFirstName,
            childLastName: input.childLastName,
            childDob: input.childDob,
            gender: input.gender,
            guardianName: input.guardianName,
            guardianPhone: input.guardianPhone,
            guardianEmail: input.guardianEmail,
            guardianRelation: input.guardianRelation,
            customFormId: input.customFormId,
            customAnswers: input.customAnswers,
            submitImmediately: input.submitImmediately,
            applicationFeePaise: input.applicationFeePaise,
          },
          { actorType: 'user', actorId: actor.userId, roleId: actor.roleId },
          correlationId,
        ),
    );
  }

  async submitDraftApplication(
    actor: AuthenticatedActor,
    applicationId: string,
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
        const [app] = await tx
          .select()
          .from(applications)
          .where(eq(applications.id, applicationId))
          .limit(1);
        if (!app) throw new NotFoundException('Application not found');
        this.assertScope(actor, app.schoolId, app.campusId);

        if (app.stage !== 'draft') {
          throw new ConflictException(`Application is already in stage ${app.stage}`);
        }

        const [updated] = await tx
          .update(applications)
          .set({ stage: 'submitted', submittedAt: new Date(), updatedAt: new Date() })
          .where(eq(applications.id, app.id))
          .returning();

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'admissions.application.submitted.v1',
          scope: { organizationId: app.organizationId, schoolId: app.schoolId, campusId: app.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: { applicationId: app.id, trackingCode: app.trackingCode },
        });
        return updated!;
      },
    );
  }

  async uploadDocument(
    actor: AuthenticatedActor | null,
    applicationId: string,
    input: z.infer<typeof UploadApplicantDocumentSchema>,
    correlationId: string,
    publicProof?: { trackingCode: string; guardianPhone: string },
  ) {
    const scope = await this.resolveAppScopeForActorOrPublic(actor, applicationId, publicProof);

    return this.dbService.withTenant(scope, async (tx) => {
      const [app] = await tx
        .select()
        .from(applications)
        .where(eq(applications.id, applicationId))
        .limit(1);
      if (!app) throw new NotFoundException('Application not found');

      const checksum =
        input.checksumSha256 ??
        createHash('sha256')
          .update(`${app.id}:${input.docType}:${input.fileName}:${input.sizeBytes}`)
          .digest('hex');

      const storageKey =
        input.storageKey ??
        `admissions/${app.schoolId}/${app.id}/${input.docType}-${Date.now()}-${input.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

      const [doc] = await tx
        .insert(applicantDocuments)
        .values({
          organizationId: app.organizationId,
          schoolId: app.schoolId,
          campusId: app.campusId,
          applicationId: app.id,
          docType: input.docType,
          fileName: input.fileName,
          mimeType: input.mimeType,
          sizeBytes: input.sizeBytes,
          checksumSha256: checksum,
          storageKey,
          verifyState: 'uploaded',
        })
        .returning();

      await this.auditOutbox.recordAudit(tx, {
        scope: { organizationId: app.organizationId, schoolId: app.schoolId, campusId: app.campusId },
        actorType: 'user',
        actorId: actor?.userId ?? 'applicant-portal',
        roleId: actor?.roleId,
        action: 'admissions.document.uploaded',
        entityType: 'applicant_document',
        entityId: doc!.id,
        correlationId,
        diff: { docType: input.docType, applicationId: app.id },
      });
      return doc!;
    });
  }

  async verifyDocument(
    actor: AuthenticatedActor,
    documentId: string,
    input: z.infer<typeof VerifyApplicantDocumentSchema>,
    correlationId: string,
  ) {
    if (input.verifyState === 'rejected' && !input.rejectionReason) {
      throw new BadRequestException('Rejection reason is required when rejecting an applicant document');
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
        const [doc] = await tx
          .select()
          .from(applicantDocuments)
          .where(eq(applicantDocuments.id, documentId))
          .limit(1);
        if (!doc) throw new NotFoundException('Applicant document not found');
        this.assertScope(actor, doc.schoolId, doc.campusId);

        const [updated] = await tx
          .update(applicantDocuments)
          .set({
            verifyState: input.verifyState,
            rejectionReason: input.verifyState === 'rejected' ? (input.rejectionReason ?? null) : null,
            verifiedByUserId: actor.userId,
            verifiedAt: new Date(),
          })
          .where(eq(applicantDocuments.id, doc.id))
          .returning();

        if (input.verifyState === 'verified') {
          const allDocs = await tx
            .select()
            .from(applicantDocuments)
            .where(eq(applicantDocuments.applicationId, doc.applicationId));
          const allVerified =
            allDocs.length > 0 && allDocs.every((d) => d.verifyState === 'verified');
          if (allVerified) {
            await tx
              .update(applications)
              .set({ stage: 'docs_verified', updatedAt: new Date() })
              .where(
                and(eq(applications.id, doc.applicationId), eq(applications.stage, 'submitted')),
              );
          }
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: doc.organizationId, schoolId: doc.schoolId, campusId: doc.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: `admissions.document.${input.verifyState}`,
          entityType: 'applicant_document',
          entityId: doc.id,
          reason: input.rejectionReason,
          correlationId,
          diff: { verifyState: input.verifyState },
        });
        return updated!;
      },
    );
  }

  async scheduleAssessment(
    actor: AuthenticatedActor,
    applicationId: string,
    input: z.infer<typeof ScheduleAssessmentSchema>,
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
        const [app] = await tx
          .select()
          .from(applications)
          .where(eq(applications.id, applicationId))
          .limit(1);
        if (!app) throw new NotFoundException('Application not found');
        this.assertScope(actor, app.schoolId, app.campusId);

        if (app.stage === 'draft' || app.stage === 'converted' || app.stage === 'withdrawn') {
          throw new BadRequestException(`Cannot schedule assessment for application in stage ${app.stage}`);
        }

        if (input.assessorUserId) {
          const [member] = await tx
            .select()
            .from(memberships)
            .where(
              and(
                eq(memberships.userId, input.assessorUserId),
                eq(memberships.organizationId, app.organizationId),
                eq(memberships.status, 'active'),
              ),
            )
            .limit(1);
          if (!member) {
            throw new BadRequestException('Assessor must be an active member of the organization');
          }
        }

        const [created] = await tx
          .insert(admissionAssessments)
          .values({
            organizationId: app.organizationId,
            schoolId: app.schoolId,
            campusId: app.campusId,
            applicationId: app.id,
            scheduledAt: new Date(input.scheduledAt),
            mode: input.mode,
            assessorUserId: input.assessorUserId ?? actor.userId,
            notes: input.notes ?? null,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: app.organizationId, schoolId: app.schoolId, campusId: app.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'admissions.assessment.scheduled',
          entityType: 'admission_assessment',
          entityId: created!.id,
          correlationId,
          diff: { mode: input.mode, scheduledAt: input.scheduledAt },
        });
        return created!;
      },
    );
  }

  async scoreAssessment(
    actor: AuthenticatedActor,
    assessmentId: string,
    input: z.infer<typeof ScoreAssessmentSchema>,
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
        const [assessment] = await tx
          .select()
          .from(admissionAssessments)
          .where(eq(admissionAssessments.id, assessmentId))
          .limit(1);
        if (!assessment) throw new NotFoundException('Assessment not found');
        this.assertScope(actor, assessment.schoolId, assessment.campusId);

        const totalScore =
          input.rubricScores.readiness +
          input.rubricScores.literacy +
          input.rubricScores.numeracy +
          input.rubricScores.interaction;

        const [updated] = await tx
          .update(admissionAssessments)
          .set({
            rubricScores: input.rubricScores,
            totalScore,
            maxScore: 100,
            recommendation: input.recommendation,
            notes: input.notes ?? assessment.notes,
            assessorUserId: actor.userId,
            completedAt: new Date(),
          })
          .where(eq(admissionAssessments.id, assessment.id))
          .returning();

        const [app] = await tx
          .select()
          .from(applications)
          .where(eq(applications.id, assessment.applicationId))
          .limit(1);
        if (app && ['submitted', 'docs_verified'].includes(app.stage)) {
          await tx
            .update(applications)
            .set({ stage: 'assessed', updatedAt: new Date() })
            .where(eq(applications.id, app.id));
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: assessment.organizationId,
            schoolId: assessment.schoolId,
            campusId: assessment.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'admissions.assessment.scored',
          entityType: 'admission_assessment',
          entityId: assessment.id,
          correlationId,
          diff: { totalScore, recommendation: input.recommendation },
        });
        return updated!;
      },
    );
  }

  async addToWaitlist(
    actor: AuthenticatedActor,
    input: z.infer<typeof WaitlistAddSchema>,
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
        const [app] = await tx
          .select()
          .from(applications)
          .where(eq(applications.id, input.applicationId))
          .limit(1);
        if (!app) throw new NotFoundException('Application not found');
        this.assertScope(actor, app.schoolId, app.campusId);

        if (app.stage === 'converted') {
          throw new ConflictException('Converted student cannot be waitlisted');
        }

        const existingMax = await tx
          .select({ maxPos: sql<number>`coalesce(max(position), 0)::int` })
          .from(waitlists)
          .where(
            and(
              eq(waitlists.campusId, app.campusId),
              eq(waitlists.academicYearId, app.academicYearId),
              eq(waitlists.gradeId, app.gradeId),
            ),
          );
        const nextPos = (existingMax[0]?.maxPos ?? 0) + 1;

        const [existingRow] = await tx
          .select()
          .from(waitlists)
          .where(eq(waitlists.applicationId, app.id))
          .limit(1);

        const [saved] = existingRow
          ? await tx
              .update(waitlists)
              .set({
                position: nextPos,
                priorityReason: input.priorityReason,
                status: 'waiting',
                notes: input.notes ?? existingRow.notes,
                promotedAt: null,
              })
              .where(eq(waitlists.id, existingRow.id))
              .returning()
          : await tx
              .insert(waitlists)
              .values({
                organizationId: app.organizationId,
                schoolId: app.schoolId,
                campusId: app.campusId,
                academicYearId: app.academicYearId,
                gradeId: app.gradeId,
                applicationId: app.id,
                position: nextPos,
                priorityReason: input.priorityReason,
                status: 'waiting',
                notes: input.notes ?? null,
              })
              .returning();

        await tx
          .update(applications)
          .set({ stage: 'waitlisted', updatedAt: new Date() })
          .where(eq(applications.id, app.id));

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: app.organizationId, schoolId: app.schoolId, campusId: app.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'admissions.waitlist.added',
          entityType: 'waitlist',
          entityId: saved!.id,
          correlationId,
          diff: { position: nextPos, priorityReason: input.priorityReason },
        });
        return saved!;
      },
    );
  }

  async promoteFromWaitlist(
    actor: AuthenticatedActor,
    waitlistId: string,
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
          .from(waitlists)
          .where(eq(waitlists.id, waitlistId))
          .limit(1);
        if (!entry) throw new NotFoundException('Waitlist entry not found');
        this.assertScope(actor, entry.schoolId, entry.campusId);

        if (entry.status !== 'waiting') {
          throw new ConflictException(`Waitlist entry is already ${entry.status}`);
        }

        const gradeSections = await tx
          .select()
          .from(sections)
          .where(
            and(
              eq(sections.campusId, entry.campusId),
              eq(sections.academicYearId, entry.academicYearId),
              eq(sections.gradeId, entry.gradeId),
            ),
          );

        let openSectionId: string | null = null;
        for (const sec of gradeSections) {
          const seatStatus = await this.getSectionSeatStatus(tx, sec.id);
          if (seatStatus.availableSeats > 0) {
            openSectionId = sec.id;
            break;
          }
        }

        if (!openSectionId) {
          throw new ConflictException(
            'No open seats available in target grade sections. Decline an open offer or increase section capacity first.',
          );
        }

        const [promoted] = await tx
          .update(waitlists)
          .set({ status: 'promoted', promotedAt: new Date() })
          .where(eq(waitlists.id, entry.id))
          .returning();

        await tx
          .update(applications)
          .set({ stage: 'assessed', updatedAt: new Date() })
          .where(eq(applications.id, entry.applicationId));

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: entry.organizationId, schoolId: entry.schoolId, campusId: entry.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'admissions.waitlist.promoted',
          entityType: 'waitlist',
          entityId: entry.id,
          correlationId,
          diff: { openSectionId, applicationId: entry.applicationId },
        });
        return { waitlist: promoted!, availableSectionId: openSectionId };
      },
    );
  }

  async issueOffer(
    actor: AuthenticatedActor,
    applicationId: string,
    input: z.infer<typeof IssueOfferSchema>,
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
        const [app] = await tx
          .select()
          .from(applications)
          .where(eq(applications.id, applicationId))
          .limit(1);
        if (!app) throw new NotFoundException('Application not found');
        this.assertScope(actor, app.schoolId, app.campusId);

        if (['draft', 'declined', 'withdrawn', 'converted'].includes(app.stage)) {
          throw new ConflictException(`Cannot issue offer for application in stage ${app.stage}`);
        }

        await tx.execute(sql`SELECT id FROM sections WHERE id = ${input.sectionId} FOR UPDATE`);
        const seatStatus = await this.getSectionSeatStatus(tx, input.sectionId);
        if (
          seatStatus.section.campusId !== app.campusId ||
          seatStatus.section.gradeId !== app.gradeId ||
          seatStatus.section.academicYearId !== app.academicYearId
        ) {
          throw new BadRequestException(
            'Section does not match application campus, academic year, and grade',
          );
        }

        if (seatStatus.availableSeats <= 0) {
          if (!input.overrideCapacity) {
            throw new ConflictException(
              `Section ${seatStatus.section.name} capacity (${seatStatus.capacity}) is full. Add to waitlist or supply authorized override reason.`,
            );
          }
          if (!input.overrideReason) {
            throw new BadRequestException('overrideReason is required when overriding section capacity');
          }
        }

        const offerCode = `OFR-${new Date().getUTCFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
        const [created] = await tx
          .insert(offers)
          .values({
            organizationId: app.organizationId,
            schoolId: app.schoolId,
            campusId: app.campusId,
            applicationId: app.id,
            sectionId: input.sectionId,
            offerCode,
            depositAmountPaise: input.depositAmountPaise,
            expiresAt: new Date(input.expiresAt),
            status: 'issued',
            issuedByUserId: actor.userId,
          })
          .returning();

        await tx
          .update(applications)
          .set({ stage: 'offered', updatedAt: new Date() })
          .where(eq(applications.id, app.id));

        await tx
          .update(waitlists)
          .set({ status: 'promoted', promotedAt: new Date() })
          .where(and(eq(waitlists.applicationId, app.id), eq(waitlists.status, 'waiting')));

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: app.organizationId, schoolId: app.schoolId, campusId: app.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'admissions.offer.issued',
          entityType: 'offer',
          entityId: created!.id,
          reason: input.overrideReason,
          correlationId,
          diff: {
            offerCode,
            sectionId: input.sectionId,
            overrideCapacity: input.overrideCapacity,
          },
        });

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'admissions.offer.issued.v1',
          scope: { organizationId: app.organizationId, schoolId: app.schoolId, campusId: app.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: { offerId: created!.id, offerCode, applicationId: app.id },
        });
        return created!;
      },
    );
  }

  async respondOffer(
    actor: AuthenticatedActor | null,
    offerId: string,
    input: z.infer<typeof RespondOfferSchema>,
    correlationId: string,
  ) {
    const scope = await this.resolveOfferScopeForActorOrPublic(
      actor,
      offerId,
      input.trackingCode && input.guardianPhone
        ? { trackingCode: input.trackingCode, guardianPhone: input.guardianPhone }
        : undefined,
    );

    return this.dbService.withTenant(scope, async (tx) => {
      const [offer] = await tx.select().from(offers).where(eq(offers.id, offerId)).limit(1);
      if (!offer) throw new NotFoundException('Offer not found');

      if (offer.status !== 'issued') {
        throw new ConflictException(`Offer is already ${offer.status}`);
      }
      if (input.decision === 'accepted' && offer.expiresAt < new Date()) {
        throw new ConflictException('Offer has expired and cannot be accepted');
      }

      const [updated] = await tx
        .update(offers)
        .set({
          status: input.decision,
          respondedAt: new Date(),
          declineReason: input.decision === 'declined' ? (input.declineReason ?? null) : null,
        })
        .where(eq(offers.id, offer.id))
        .returning();

      await tx
        .update(applications)
        .set({
          stage: input.decision === 'accepted' ? 'accepted' : 'declined',
          updatedAt: new Date(),
        })
        .where(eq(applications.id, offer.applicationId));

      await this.auditOutbox.recordAudit(tx, {
        scope: {
          organizationId: offer.organizationId,
          schoolId: offer.schoolId,
          campusId: offer.campusId,
        },
        actorType: 'user',
        actorId: actor?.userId ?? 'applicant-portal',
        roleId: actor?.roleId,
        action: `admissions.offer.${input.decision}`,
        entityType: 'offer',
        entityId: offer.id,
        reason: input.declineReason,
        correlationId,
        diff: { decision: input.decision },
      });

      await this.auditOutbox.enqueueOutboxEvent(tx, {
        eventType:
          input.decision === 'accepted'
            ? 'admissions.offer.accepted.v1'
            : 'admissions.offer.declined.v1',
        scope: {
          organizationId: offer.organizationId,
          schoolId: offer.schoolId,
          campusId: offer.campusId,
        },
        actor: {
          actor_type: 'user',
          actor_id: actor?.userId ?? 'applicant-portal',
          role_id: actor?.roleId,
        },
        correlationId,
        payload: { offerId: offer.id, applicationId: offer.applicationId, sectionId: offer.sectionId },
      });

      return updated!;
    });
  }

  private assertSandboxPaymentsAllowed(): void {
    if (process.env['NODE_ENV'] === 'production' && process.env['ALLOW_SANDBOX_PAYMENTS'] !== 'true') {
      throw new ForbiddenException('Sandbox payment endpoints are disabled in production');
    }
  }

  async createPaymentIntent(
    actor: AuthenticatedActor | null,
    applicationId: string,
    input: z.infer<typeof CreateAdmissionPaymentIntentSchema>,
    correlationId: string,
  ) {
    const scope = await this.resolveAppScopeForActorOrPublic(
      actor,
      applicationId,
      input.trackingCode && input.guardianPhone
        ? { trackingCode: input.trackingCode, guardianPhone: input.guardianPhone }
        : undefined,
    );

    return this.dbService.withTenant(scope, async (tx) => {
      const [app] = await tx
        .select()
        .from(applications)
        .where(eq(applications.id, applicationId))
        .limit(1);
      if (!app) throw new NotFoundException('Application not found');

      const orderId = `order_sbx_${randomBytes(5).toString('hex')}`;
      const [payment] = await tx
        .insert(admissionPayments)
        .values({
          organizationId: app.organizationId,
          schoolId: app.schoolId,
          campusId: app.campusId,
          applicationId: app.id,
          offerId: input.offerId ?? null,
          purpose: input.purpose,
          amountPaise: input.amountPaise,
          provider: 'sandbox_razorpay',
          providerOrderId: orderId,
          status: 'pending',
        })
        .returning();

      await this.auditOutbox.recordAudit(tx, {
        scope: { organizationId: app.organizationId, schoolId: app.schoolId, campusId: app.campusId },
        actorType: 'user',
        actorId: actor?.userId ?? 'applicant-portal',
        roleId: actor?.roleId,
        action: 'admissions.payment.intent_created',
        entityType: 'admission_payment',
        entityId: payment!.id,
        correlationId,
        diff: { purpose: input.purpose, amountPaise: input.amountPaise, provider: 'sandbox_razorpay' },
      });
      return payment!;
    });
  }

  async captureSandboxPayment(
    actor: AuthenticatedActor | null,
    paymentId: string,
    input: z.infer<typeof CaptureSandboxPaymentSchema>,
    correlationId: string,
  ) {
    this.assertSandboxPaymentsAllowed();
    const scope = await this.resolvePaymentScopeForActorOrPublic(
      actor,
      paymentId,
      input.trackingCode && input.guardianPhone
        ? { trackingCode: input.trackingCode, guardianPhone: input.guardianPhone }
        : undefined,
    );

    return this.dbService.withTenant(scope, async (tx) => {
      const [payment] = await tx
        .select()
        .from(admissionPayments)
        .where(eq(admissionPayments.id, paymentId))
        .limit(1);
      if (!payment) throw new NotFoundException('Admission payment record not found');
      if (payment.status === 'captured') return payment;

      const receiptNumber = `SBX-ADM-${new Date().getUTCFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
      const [captured] = await tx
        .update(admissionPayments)
        .set({
          status: 'captured',
          providerPaymentId:
            input.providerPaymentId ?? `pay_sbx_${randomBytes(5).toString('hex')}`,
          receiptNumber,
          paidAt: new Date(),
        })
        .where(eq(admissionPayments.id, payment.id))
        .returning();

      if (payment.purpose === 'application_fee') {
        await tx
          .update(applications)
          .set({ applicationFeeStatus: 'sandbox_paid', updatedAt: new Date() })
          .where(eq(applications.id, payment.applicationId));
      }

      await this.auditOutbox.recordAudit(tx, {
        scope: {
          organizationId: payment.organizationId,
          schoolId: payment.schoolId,
          campusId: payment.campusId,
        },
        actorType: 'webhook',
        actorId: actor?.userId ?? 'sandbox-razorpay',
        roleId: actor?.roleId,
        action: 'admissions.payment.captured',
        entityType: 'admission_payment',
        entityId: payment.id,
        correlationId,
        diff: { receiptNumber, amountPaise: payment.amountPaise, mode: 'SANDBOX_TEST_ONLY' },
      });

      await this.auditOutbox.enqueueOutboxEvent(tx, {
        eventType: 'admissions.payment.captured.v1',
        scope: {
          organizationId: payment.organizationId,
          schoolId: payment.schoolId,
          campusId: payment.campusId,
        },
        actor: { actor_type: 'webhook', actor_id: actor?.userId ?? 'sandbox-razorpay' },
        correlationId,
        payload: {
          paymentId: payment.id,
          applicationId: payment.applicationId,
          purpose: payment.purpose,
          receiptNumber,
          amountPaise: payment.amountPaise,
        },
      });
      return captured!;
    });
  }

  async resolveDuplicate(
    actor: AuthenticatedActor,
    candidateId: string,
    input: z.infer<typeof ResolveDuplicateSchema>,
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
        const [cand] = await tx
          .select()
          .from(duplicateCandidates)
          .where(eq(duplicateCandidates.id, candidateId))
          .limit(1);
        if (!cand) throw new NotFoundException('Duplicate candidate not found');
        this.assertScope(actor, cand.schoolId, cand.campusId);

        const [updated] = await tx
          .update(duplicateCandidates)
          .set({
            status: input.decision,
            notes: input.notes ?? cand.notes,
            resolvedByUserId: actor.userId,
            resolvedAt: new Date(),
          })
          .where(eq(duplicateCandidates.id, cand.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: cand.organizationId, schoolId: cand.schoolId, campusId: cand.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: `admissions.duplicate.${input.decision}`,
          entityType: 'duplicate_candidate',
          entityId: cand.id,
          correlationId,
          diff: { decision: input.decision },
        });
        return updated!;
      },
    );
  }

  async convertApplicationToStudent(
    actor: AuthenticatedActor,
    applicationId: string,
    input: z.infer<typeof ConvertApplicationSchema>,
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
        const lockedAppRows = await tx.execute<typeof applications.$inferSelect>(
          sql`SELECT * FROM applications WHERE id = ${applicationId} FOR UPDATE`,
        );
        const appRow = lockedAppRows[0];
        if (!appRow) throw new NotFoundException('Application not found');

        const [app] = await tx
          .select()
          .from(applications)
          .where(eq(applications.id, applicationId))
          .limit(1);
        if (!app) throw new NotFoundException('Application not found');
        this.assertScope(actor, app.schoolId, app.campusId);

        if (app.convertedStudentId || app.stage === 'converted') {
          throw new ConflictException('Application has already been converted to an enrolled student');
        }
        if (['draft', 'declined', 'withdrawn'].includes(app.stage)) {
          throw new ConflictException(`Cannot convert application in stage ${app.stage}`);
        }

        await this.saasService.assertEntitlementForWrite(tx, app.organizationId, 'student');

        const [latestOffer] = await tx
          .select()
          .from(offers)
          .where(
            and(
              eq(offers.applicationId, app.id),
              inArray(offers.status, ['accepted', 'issued']),
            ),
          )
          .orderBy(desc(offers.createdAt))
          .limit(1);

        const targetSectionId = input.sectionId ?? latestOffer?.sectionId;
        if (!targetSectionId) {
          throw new BadRequestException(
            'A target sectionId (from an offer or explicit selection) is required for enrolment conversion',
          );
        }

        if (latestOffer && latestOffer.depositAmountPaise > 0 && !input.waiveDepositCheck) {
          const capturedDeposit = await tx
            .select()
            .from(admissionPayments)
            .where(
              and(
                eq(admissionPayments.applicationId, app.id),
                eq(admissionPayments.purpose, 'admission_deposit'),
                eq(admissionPayments.status, 'captured'),
              ),
            )
            .limit(1);
          if (!capturedDeposit[0] && latestOffer.status !== 'accepted') {
            throw new ConflictException(
              'Offer must be accepted or admission deposit captured before enrolment conversion (or explicitly waiveDepositCheck)',
            );
          }
        }

        await tx.execute(sql`SELECT id FROM sections WHERE id = ${targetSectionId} FOR UPDATE`);
        const seatStatus = await this.getSectionSeatStatus(tx, targetSectionId);
        if (
          seatStatus.section.campusId !== app.campusId ||
          seatStatus.section.gradeId !== app.gradeId ||
          seatStatus.section.academicYearId !== app.academicYearId
        ) {
          throw new BadRequestException(
            'Target section must belong to the application campus, academic year, and grade',
          );
        }

        const holdsSeatViaOffer = latestOffer && latestOffer.sectionId === targetSectionId;
        if (!holdsSeatViaOffer && seatStatus.availableSeats <= 0) {
          if (!input.overrideCapacity) {
            throw new ConflictException(
              `Section ${seatStatus.section.name} capacity (${seatStatus.capacity}) is full`,
            );
          }
          if (!input.overrideReason) {
            throw new BadRequestException('overrideReason is required when overriding section capacity');
          }
        }

        // Atomic admission_no sequence generation from school_setup numbering_rules
        const lockedRules = await tx.execute<{
          id: string;
          prefix: string;
          pad_digits: number;
          next_sequence: number;
        }>(
          sql`SELECT id, prefix, pad_digits, next_sequence FROM numbering_rules
              WHERE school_id = ${app.schoolId} AND entity_key = 'admission_no'
              FOR UPDATE`,
        );

        let admissionNumber: string;
        if (lockedRules[0]) {
          const rule = lockedRules[0];
          admissionNumber = `${rule.prefix}${String(rule.next_sequence).padStart(rule.pad_digits, '0')}`;
          await tx
            .update(numberingRules)
            .set({ nextSequence: rule.next_sequence + 1, updatedAt: new Date() })
            .where(eq(numberingRules.id, rule.id));
        } else {
          const defaultPrefix = `ADM-${new Date().getUTCFullYear()}-`;
          admissionNumber = `${defaultPrefix}0001`;
          await tx.insert(numberingRules).values({
            organizationId: app.organizationId,
            schoolId: app.schoolId,
            entityKey: 'admission_no',
            prefix: defaultPrefix,
            padDigits: 4,
            nextSequence: 2,
          });
        }

        // Upsert canonical guardian inside school (prevents duplicate guardians for same family phone)
        const upsertedGuardians = await tx
          .insert(guardians)
          .values({
            organizationId: app.organizationId,
            schoolId: app.schoolId,
            userId: app.applicantUserId,
            fullName: app.guardianName,
            phoneE164: app.guardianPhone,
            email: app.guardianEmail,
            relationHint: app.guardianRelation,
          })
          .onConflictDoUpdate({
            target: [guardians.schoolId, guardians.phoneE164],
            set: {
              fullName: app.guardianName,
              email: app.guardianEmail ?? sql`${guardians.email}`,
              updatedAt: new Date(),
            },
          })
          .returning();
        const canonicalGuardian = upsertedGuardians[0]!;

        const enrolledOn = input.enrolledOn ?? new Date().toISOString().slice(0, 10);

        const [createdStudent] = await tx
          .insert(students)
          .values({
            organizationId: app.organizationId,
            schoolId: app.schoolId,
            campusId: app.campusId,
            admissionNumber,
            firstName: app.childFirstName,
            lastName: app.childLastName,
            dob: app.childDob,
            gender: app.gender,
            status: 'active',
            academicYearId: app.academicYearId,
            currentGradeId: app.gradeId,
            currentSectionId: targetSectionId,
            primaryGuardianId: canonicalGuardian.id,
          })
          .returning();

        const [createdLink] = await tx
          .insert(studentGuardians)
          .values({
            organizationId: app.organizationId,
            schoolId: app.schoolId,
            campusId: app.campusId,
            studentId: createdStudent!.id,
            guardianId: canonicalGuardian.id,
            relationship: app.guardianRelation,
            isPrimary: true,
            canPickup: true,
            receivesAlerts: true,
          })
          .returning();

        const maxRollRows = await tx
          .select({ maxRoll: sql<number>`coalesce(max(roll_number), 0)::int` })
          .from(enrolments)
          .where(
            and(
              eq(enrolments.sectionId, targetSectionId),
              eq(enrolments.academicYearId, app.academicYearId),
            ),
          );
        const nextRoll = (maxRollRows[0]?.maxRoll ?? 0) + 1;

        const [createdEnrolment] = await tx
          .insert(enrolments)
          .values({
            organizationId: app.organizationId,
            schoolId: app.schoolId,
            campusId: app.campusId,
            studentId: createdStudent!.id,
            academicYearId: app.academicYearId,
            gradeId: app.gradeId,
            sectionId: targetSectionId,
            rollNumber: nextRoll,
            status: 'active',
            enrolledOn,
          })
          .returning();

        const [lifecycleRow] = await tx
          .insert(lifecycleEvents)
          .values({
            organizationId: app.organizationId,
            schoolId: app.schoolId,
            campusId: app.campusId,
            studentId: createdStudent!.id,
            eventType: 'admitted',
            summary: `Admitted from application ${app.trackingCode} (${admissionNumber})`,
            effectiveDate: enrolledOn,
            actorUserId: actor.userId,
            metadata: {
              applicationId: app.id,
              trackingCode: app.trackingCode,
              sectionId: targetSectionId,
              rollNumber: nextRoll,
            },
          })
          .returning();

        await tx
          .update(applications)
          .set({
            stage: 'converted',
            convertedStudentId: createdStudent!.id,
            updatedAt: new Date(),
          })
          .where(eq(applications.id, app.id));

        if (app.enquiryId) {
          await tx
            .update(enquiries)
            .set({ stage: 'converted', updatedAt: new Date() })
            .where(eq(enquiries.id, app.enquiryId));
        }

        if (latestOffer && latestOffer.status === 'issued') {
          await tx
            .update(offers)
            .set({ status: 'accepted', respondedAt: new Date() })
            .where(eq(offers.id, latestOffer.id));
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: app.organizationId, schoolId: app.schoolId, campusId: app.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'admissions.application.converted',
          entityType: 'student',
          entityId: createdStudent!.id,
          reason: input.overrideReason,
          correlationId,
          diff: {
            applicationId: app.id,
            admissionNumber,
            guardianId: canonicalGuardian.id,
            sectionId: targetSectionId,
            rollNumber: nextRoll,
          },
        });

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'admissions.student.converted.v1',
          scope: { organizationId: app.organizationId, schoolId: app.schoolId, campusId: app.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: {
            applicationId: app.id,
            studentId: createdStudent!.id,
            guardianId: canonicalGuardian.id,
            admissionNumber,
            enrolmentId: createdEnrolment!.id,
          },
        });

        return {
          student: createdStudent!,
          guardian: canonicalGuardian,
          studentGuardian: createdLink!,
          enrolment: createdEnrolment!,
          lifecycleEvent: lifecycleRow!,
        };
      },
    );
  }

  // --- Public & Authenticated Applicant Portal Methods ---

  async getPublicSchoolCatalog(organizationSlug: string, schoolCode: string) {
    const resolved = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const rows = await tx.execute<{
        organization_id: string;
        school_id: string;
        school_name: string;
      }>(
        sql`SELECT organization_id, school_id, school_name
            FROM resolve_public_school_for_admissions(${organizationSlug}, ${schoolCode})`,
      );
      return rows[0] ?? null;
    });

    if (!resolved) {
      throw new NotFoundException('No active admissions portal found for this organization and school code');
    }

    return this.dbService.withTenant(
      { organizationId: resolved.organization_id, schoolId: resolved.school_id },
      async (tx) => {
        const [campusList, yearList, gradeList, formList] = await Promise.all([
          tx.select().from(campuses).where(eq(campuses.schoolId, resolved.school_id)),
          tx.select().from(academicYears).where(eq(academicYears.schoolId, resolved.school_id)),
          tx.select().from(grades).where(eq(grades.schoolId, resolved.school_id)).orderBy(asc(grades.sortOrder)),
          tx
            .select()
            .from(customForms)
            .where(and(eq(customForms.schoolId, resolved.school_id), eq(customForms.moduleKey, 'admissions'))),
        ]);

        return {
          organizationId: resolved.organization_id,
          schoolId: resolved.school_id,
          schoolName: resolved.school_name,
          campuses: campusList.map((c) => ({ id: c.id, code: c.code, name: c.name, city: c.city })),
          academicYears: yearList.map((y) => ({ id: y.id, name: y.name, isActive: y.isActive })),
          grades: gradeList.map((g) => ({ id: g.id, code: g.code, name: g.name })),
          customForms: formList.map((f) => ({ id: f.id, name: f.name, fields: f.fields })),
        };
      },
    );
  }

  async submitPublicPortalApplication(
    input: z.infer<typeof ApplicantPortalApplySchema>,
    correlationId: string,
  ) {
    const resolved = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const rows = await tx.execute<{ organization_id: string; school_id: string }>(
        sql`SELECT organization_id, school_id
            FROM resolve_public_school_for_admissions(${input.organizationSlug}, ${input.schoolCode})`,
      );
      return rows[0] ?? null;
    });

    if (!resolved) {
      throw new NotFoundException('School admissions portal not found');
    }

    return this.dbService.withTenant(
      {
        organizationId: resolved.organization_id,
        schoolId: resolved.school_id,
        campusId: input.campusId,
      },
      async (tx) =>
        this.insertApplicationInTx(
          tx,
          {
            organizationId: resolved.organization_id,
            schoolId: resolved.school_id,
            campusId: input.campusId,
            academicYearId: input.academicYearId,
            gradeId: input.gradeId,
            childFirstName: input.childFirstName,
            childLastName: input.childLastName,
            childDob: input.childDob,
            gender: input.gender,
            guardianName: input.guardianName,
            guardianPhone: input.guardianPhone,
            guardianEmail: input.guardianEmail,
            guardianRelation: input.guardianRelation,
            customFormId: input.customFormId,
            customAnswers: input.customAnswers,
            submitImmediately: input.submitImmediately,
            applicationFeePaise: 50000,
          },
          { actorType: 'user', actorId: 'applicant-portal' },
          correlationId,
        ),
    );
  }

  async trackPublicPortalApplication(trackingCode: string, guardianPhone: string) {
    const normPhone = normalizeIndianPhone(guardianPhone);
    const scope = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const rows = await tx.execute<{
        organization_id: string;
        school_id: string;
        campus_id: string;
        application_id: string;
      }>(
        sql`SELECT organization_id, school_id, campus_id, application_id
            FROM resolve_public_application_scope(${trackingCode}, ${normPhone})`,
      );
      return rows[0] ?? null;
    });

    if (!scope) {
      throw new NotFoundException('Tracking code and guardian phone do not match any application');
    }

    return this.dbService.withTenant(
      {
        organizationId: scope.organization_id,
        schoolId: scope.school_id,
        campusId: scope.campus_id,
      },
      async (tx) => {
        const [app] = await tx
          .select()
          .from(applications)
          .where(eq(applications.id, scope.application_id))
          .limit(1);
        if (!app) throw new NotFoundException('Application not found');

        const [docRows, assessRows, offerRows, paymentRows, studentRows] = await Promise.all([
          tx
            .select()
            .from(applicantDocuments)
            .where(eq(applicantDocuments.applicationId, app.id)),
          tx
            .select({
              id: admissionAssessments.id,
              scheduledAt: admissionAssessments.scheduledAt,
              mode: admissionAssessments.mode,
              completedAt: admissionAssessments.completedAt,
            })
            .from(admissionAssessments)
            .where(eq(admissionAssessments.applicationId, app.id)),
          tx.select().from(offers).where(eq(offers.applicationId, app.id)),
          tx
            .select()
            .from(admissionPayments)
            .where(eq(admissionPayments.applicationId, app.id)),
          app.convertedStudentId
            ? tx
                .select({
                  id: students.id,
                  admissionNumber: students.admissionNumber,
                  status: students.status,
                })
                .from(students)
                .where(eq(students.id, app.convertedStudentId))
                .limit(1)
            : Promise.resolve([]),
        ]);

        return {
          application: {
            id: app.id,
            trackingCode: app.trackingCode,
            childName: `${app.childFirstName} ${app.childLastName}`,
            guardianName: app.guardianName,
            guardianPhone: app.guardianPhone,
            stage: app.stage,
            applicationFeePaise: app.applicationFeePaise,
            applicationFeeStatus: app.applicationFeeStatus,
            submittedAt: app.submittedAt,
            convertedStudentId: app.convertedStudentId,
          },
          documents: docRows,
          assessments: assessRows,
          offers: offerRows,
          payments: paymentRows,
          convertedStudent: studentRows[0] ?? null,
        };
      },
    );
  }

  private async resolveAppScopeForActorOrPublic(
    actor: AuthenticatedActor | null,
    applicationId: string,
    publicProof?: { trackingCode: string; guardianPhone: string },
  ) {
    if (actor) {
      return {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      };
    }

    if (!publicProof) {
      throw new ForbiddenException('Authentication or tracking proof required');
    }

    const normPhone = normalizeIndianPhone(publicProof.guardianPhone);
    const scope = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const rows = await tx.execute<{
        organization_id: string;
        school_id: string;
        campus_id: string;
        application_id: string;
      }>(
        sql`SELECT organization_id, school_id, campus_id, application_id
            FROM resolve_public_application_scope(${publicProof.trackingCode}, ${normPhone})`,
      );
      return rows[0] ?? null;
    });

    if (!scope || scope.application_id !== applicationId) {
      throw new ForbiddenException('Invalid applicant tracking proof');
    }

    return {
      organizationId: scope.organization_id,
      schoolId: scope.school_id,
      campusId: scope.campus_id,
    };
  }

  private async resolveOfferScopeForActorOrPublic(
    actor: AuthenticatedActor | null,
    offerId: string,
    publicProof?: { trackingCode: string; guardianPhone: string },
  ) {
    if (actor) {
      return {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      };
    }

    if (!publicProof) {
      throw new ForbiddenException('Authentication or tracking proof required');
    }

    const normPhone = normalizeIndianPhone(publicProof.guardianPhone);
    const scope = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const rows = await tx.execute<{
        organization_id: string;
        school_id: string;
        campus_id: string;
        application_id: string;
      }>(
        sql`SELECT organization_id, school_id, campus_id, application_id
            FROM resolve_public_application_scope(${publicProof.trackingCode}, ${normPhone})`,
      );
      return rows[0] ?? null;
    });
    if (!scope) throw new ForbiddenException('Invalid applicant tracking proof');

    const belongs = await this.dbService.withTenant(
      { organizationId: scope.organization_id, schoolId: scope.school_id, campusId: scope.campus_id },
      async (tx) => {
        const [offer] = await tx
          .select()
          .from(offers)
          .where(and(eq(offers.id, offerId), eq(offers.applicationId, scope.application_id)))
          .limit(1);
        return Boolean(offer);
      },
    );
    if (!belongs) throw new ForbiddenException('Offer does not match applicant tracking proof');

    return {
      organizationId: scope.organization_id,
      schoolId: scope.school_id,
      campusId: scope.campus_id,
    };
  }

  private async resolvePaymentScopeForActorOrPublic(
    actor: AuthenticatedActor | null,
    paymentId: string,
    publicProof?: { trackingCode: string; guardianPhone: string },
  ) {
    if (actor) {
      return {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      };
    }

    if (!publicProof) {
      throw new ForbiddenException('Authentication or tracking proof required');
    }

    const normPhone = normalizeIndianPhone(publicProof.guardianPhone);
    const scope = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const rows = await tx.execute<{
        organization_id: string;
        school_id: string;
        campus_id: string;
        application_id: string;
      }>(
        sql`SELECT organization_id, school_id, campus_id, application_id
            FROM resolve_public_application_scope(${publicProof.trackingCode}, ${normPhone})`,
      );
      return rows[0] ?? null;
    });
    if (!scope) throw new ForbiddenException('Invalid applicant tracking proof');

    const belongs = await this.dbService.withTenant(
      { organizationId: scope.organization_id, schoolId: scope.school_id, campusId: scope.campus_id },
      async (tx) => {
        const [payment] = await tx
          .select()
          .from(admissionPayments)
          .where(
            and(
              eq(admissionPayments.id, paymentId),
              eq(admissionPayments.applicationId, scope.application_id),
            ),
          )
          .limit(1);
        return Boolean(payment);
      },
    );
    if (!belongs) throw new ForbiddenException('Payment does not match applicant tracking proof');

    return {
      organizationId: scope.organization_id,
      schoolId: scope.school_id,
      campusId: scope.campus_id,
    };
  }
}
