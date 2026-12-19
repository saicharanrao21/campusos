import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  type CompleteTransferSchema,
  type CreateAuthorizedPickupSchema,
  type CreateDataSubjectRequestSchema,
  type CreateDisciplineRecordSchema,
  type CreateInterventionSchema,
  type GrantConsentSchema,
  type IssueCertificateSchema,
  type IssueGatePassSchema,
  type LinkGuardianSchema,
  normalizeIndianPhone,
  type PublishPrivacyNoticeSchema,
  type RequestTransferSchema,
  type ResolveDataSubjectRequestSchema,
  type RevokeCertificateSchema,
  type RolloverDryRunSchema,
  type UpdateStudentProfileSchema,
  type UploadStudentDocumentSchema,
  type UpsertHealthRecordSchema,
  type UpsertStudentAddressSchema,
  type UpsertStudentIdentifierSchema,
  type VerifyGatePassSchema,
  type VerifyStudentDocumentSchema,
  type WithdrawConsentSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import type { CampusOsTransaction } from '../../database/rls.js';
import {
  academicYears,
  alumniProfiles,
  authorizedPickups,
  campuses,
  consentRecords,
  dataSubjectRequests,
  disciplineRecords,
  enrolments,
  gatePasses,
  grades,
  guardians,
  healthRecords,
  lifecycleEvents,
  numberingRules,
  privacyNotices,
  promotionBatches,
  promotionItems,
  schools,
  sections,
  studentAddresses,
  studentCertificates,
  studentDocuments,
  studentGuardians,
  studentIdentifiers,
  studentInterventions,
  students,
  studentTransfers,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

@Injectable()
export class StudentsService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
  ) {}

  private assertScope(actor: AuthenticatedActor, schoolId: string, campusId?: string | null) {
    if (actor.scope.schoolId && actor.scope.schoolId !== schoolId) {
      throw new ForbiddenException('School-scoped user cannot access another school');
    }
    if (campusId && actor.scope.campusId && actor.scope.campusId !== campusId) {
      throw new ForbiddenException('Campus-scoped user cannot access another campus');
    }
  }

  private async assertStudentAccess(
    tx: CampusOsTransaction,
    actor: AuthenticatedActor,
    studentId: string,
  ) {
    const [stu] = await tx
      .select()
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);
    if (!stu) {
      throw new NotFoundException('Student not found in authorized scope');
    }
    this.assertScope(actor, stu.schoolId, stu.campusId);

    if (actor.roleId === 'ROLE-017') {
      const guardianLinks = await tx
        .select({ guardianId: studentGuardians.guardianId })
        .from(studentGuardians)
        .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
        .where(
          and(
            eq(studentGuardians.studentId, stu.id),
            eq(guardians.userId, actor.userId),
          ),
        );
      if (guardianLinks.length === 0) {
        throw new ForbiddenException(
          'Parent/Guardian cannot tamper student ID or access another family record',
        );
      }
      return { student: stu, guardianIds: guardianLinks.map((g) => g.guardianId) };
    }

    if (actor.roleId === 'ROLE-018' && stu.userId !== actor.userId) {
      throw new ForbiddenException('Student account can only access own profile');
    }

    return { student: stu, guardianIds: [] as string[] };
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
        if (actor.roleId === 'ROLE-017') {
          const myStudents = await tx
            .select({ student: students })
            .from(students)
            .innerJoin(studentGuardians, eq(students.id, studentGuardians.studentId))
            .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
            .where(eq(guardians.userId, actor.userId))
            .orderBy(asc(students.firstName));

          return {
            schools: [],
            campuses: [],
            academicYears: [],
            grades: [],
            sections: [],
            students: myStudents.map((r) => r.student),
            transfers: [],
            promotionBatches: [],
            certificates: [],
            alumni: [],
          };
        }

        const [
          schoolList,
          campusList,
          yearList,
          gradeList,
          sectionList,
          studentList,
          transferList,
          batchList,
          certList,
          alumniList,
          dsrList,
          noticeList,
        ] = await Promise.all([
          tx.select().from(schools).orderBy(asc(schools.code)),
          tx.select().from(campuses).orderBy(asc(campuses.code)),
          tx.select().from(academicYears).orderBy(desc(academicYears.startDate)),
          tx.select().from(grades).orderBy(asc(grades.sortOrder)),
          tx.select().from(sections).orderBy(asc(sections.name)),
          tx.select().from(students).orderBy(desc(students.createdAt)).limit(100),
          tx.select().from(studentTransfers).orderBy(desc(studentTransfers.createdAt)),
          tx.select().from(promotionBatches).orderBy(desc(promotionBatches.createdAt)),
          tx.select().from(studentCertificates).orderBy(desc(studentCertificates.issuedAt)),
          tx.select().from(alumniProfiles).orderBy(desc(alumniProfiles.createdAt)),
          tx.select().from(dataSubjectRequests).orderBy(desc(dataSubjectRequests.createdAt)),
          tx.select().from(privacyNotices).orderBy(desc(privacyNotices.publishedAt)),
        ]);

        return {
          schools: schoolList,
          campuses: campusList,
          academicYears: yearList,
          grades: gradeList,
          sections: sectionList,
          students: studentList,
          transfers: transferList,
          promotionBatches: batchList,
          certificates: certList,
          alumni: alumniList,
          dataSubjectRequests: dsrList,
          privacyNotices: noticeList,
        };
      },
    );
  }

  async listFamilyChildren(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        if (actor.roleId === 'ROLE-018') {
          const selfRows = await tx
            .select()
            .from(students)
            .where(eq(students.userId, actor.userId))
            .limit(1);
          return { children: selfRows };
        }
        const linked = await tx
          .select({ student: students })
          .from(students)
          .innerJoin(studentGuardians, eq(students.id, studentGuardians.studentId))
          .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
          .where(eq(guardians.userId, actor.userId))
          .orderBy(asc(students.firstName));
        return { children: linked.map((r) => r.student) };
      },
    );
  }

  async getStudent360(actor: AuthenticatedActor, studentId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const { student } = await this.assertStudentAccess(tx, actor, studentId);

        const canReadHealth =
          actor.permissions.includes('students:health:read') || actor.roleId === 'ROLE-017';
        const canReadSafeguarding = actor.permissions.includes('students:safeguarding:read');

        const [
          guardianLinks,
          identifierRows,
          addressRows,
          pickupRows,
          docRows,
          healthRows,
          consentRows,
          dsrRows,
          disciplineRows,
          interventionRows,
          gatePassRows,
          enrolmentRows,
          lifecycleRows,
          transferRows,
          certRows,
          alumniRows,
        ] = await Promise.all([
          tx
            .select({
              linkId: studentGuardians.id,
              relationship: studentGuardians.relationship,
              isPrimary: studentGuardians.isPrimary,
              canPickup: studentGuardians.canPickup,
              receivesAlerts: studentGuardians.receivesAlerts,
              guardian: guardians,
            })
            .from(studentGuardians)
            .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
            .where(eq(studentGuardians.studentId, student.id)),
          tx.select().from(studentIdentifiers).where(eq(studentIdentifiers.studentId, student.id)),
          tx.select().from(studentAddresses).where(eq(studentAddresses.studentId, student.id)),
          tx.select().from(authorizedPickups).where(eq(authorizedPickups.studentId, student.id)),
          tx
            .select()
            .from(studentDocuments)
            .where(eq(studentDocuments.studentId, student.id))
            .orderBy(desc(studentDocuments.createdAt)),
          canReadHealth
            ? tx.select().from(healthRecords).where(eq(healthRecords.studentId, student.id)).limit(1)
            : Promise.resolve([]),
          tx
            .select()
            .from(consentRecords)
            .where(eq(consentRecords.studentId, student.id))
            .orderBy(desc(consentRecords.grantedAt)),
          tx
            .select()
            .from(dataSubjectRequests)
            .where(eq(dataSubjectRequests.studentId, student.id))
            .orderBy(desc(dataSubjectRequests.createdAt)),
          tx
            .select()
            .from(disciplineRecords)
            .where(eq(disciplineRecords.studentId, student.id))
            .orderBy(desc(disciplineRecords.createdAt)),
          tx
            .select()
            .from(studentInterventions)
            .where(eq(studentInterventions.studentId, student.id))
            .orderBy(desc(studentInterventions.createdAt)),
          tx
            .select()
            .from(gatePasses)
            .where(eq(gatePasses.studentId, student.id))
            .orderBy(desc(gatePasses.createdAt)),
          tx
            .select()
            .from(enrolments)
            .where(eq(enrolments.studentId, student.id))
            .orderBy(desc(enrolments.createdAt)),
          tx
            .select()
            .from(lifecycleEvents)
            .where(eq(lifecycleEvents.studentId, student.id))
            .orderBy(desc(lifecycleEvents.createdAt)),
          tx
            .select()
            .from(studentTransfers)
            .where(eq(studentTransfers.studentId, student.id))
            .orderBy(desc(studentTransfers.createdAt)),
          tx
            .select()
            .from(studentCertificates)
            .where(eq(studentCertificates.studentId, student.id))
            .orderBy(desc(studentCertificates.issuedAt)),
          tx.select().from(alumniProfiles).where(eq(alumniProfiles.studentId, student.id)).limit(1),
        ]);

        // Sibling discovery via shared guardians inside the school
        const guardianIds = guardianLinks.map((g) => g.guardian.id);
        const siblingRows =
          guardianIds.length > 0
            ? await tx
                .select({
                  id: students.id,
                  admissionNumber: students.admissionNumber,
                  firstName: students.firstName,
                  lastName: students.lastName,
                  status: students.status,
                })
                .from(studentGuardians)
                .innerJoin(students, eq(studentGuardians.studentId, students.id))
                .where(inArray(studentGuardians.guardianId, guardianIds))
            : [];

        const visibleDiscipline = disciplineRows.filter(
          (d) => !d.isConfidentialSafeguarding || canReadSafeguarding,
        );

        return {
          student,
          guardians: guardianLinks,
          siblings: siblingRows.filter((s) => s.id !== student.id),
          identifiers: identifierRows,
          addresses: addressRows,
          authorizedPickups: pickupRows,
          documents: docRows,
          healthRecord: healthRows[0] ?? null,
          healthAccessGranted: canReadHealth,
          consents: consentRows,
          dataSubjectRequests: dsrRows,
          disciplineRecords: visibleDiscipline,
          interventions: interventionRows,
          gatePasses: gatePassRows,
          enrolments: enrolmentRows,
          lifecycleEvents: lifecycleRows,
          transfers: transferRows,
          certificates: certRows,
          alumniProfile: alumniRows[0] ?? null,
        };
      },
    );
  }

  async updateStudentProfile(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof UpdateStudentProfileSchema>,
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);
        const [updated] = await tx
          .update(students)
          .set({
            ...(input.firstName !== undefined ? { firstName: input.firstName.trim() } : {}),
            ...(input.lastName !== undefined ? { lastName: input.lastName.trim() } : {}),
            ...(input.dob !== undefined ? { dob: input.dob } : {}),
            ...(input.gender !== undefined ? { gender: input.gender } : {}),
            ...(input.houseId !== undefined ? { houseId: input.houseId } : {}),
            updatedAt: new Date(),
          })
          .where(eq(students.id, student.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.profile.updated',
          entityType: 'student',
          entityId: student.id,
          correlationId,
          diff: input,
        });
        return updated!;
      },
    );
  }

  async upsertIdentifier(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof UpsertStudentIdentifierSchema>,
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);
        const [saved] = await tx
          .insert(studentIdentifiers)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            identifierType: input.identifierType,
            identifierValue: input.identifierValue.trim(),
            verifiedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [studentIdentifiers.studentId, studentIdentifiers.identifierType],
            set: { identifierValue: input.identifierValue.trim(), verifiedAt: new Date() },
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.identifier.upserted',
          entityType: 'student_identifier',
          entityId: saved!.id,
          correlationId,
          diff: { identifierType: input.identifierType },
        });
        return saved!;
      },
    );
  }

  async upsertAddress(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof UpsertStudentAddressSchema>,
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);
        const [saved] = await tx
          .insert(studentAddresses)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            addressType: input.addressType,
            line1: input.line1,
            line2: input.line2 ?? null,
            city: input.city,
            state: input.state,
            postalCode: input.postalCode,
            isPrimary: input.isPrimary,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.address.added',
          entityType: 'student_address',
          entityId: saved!.id,
          correlationId,
          diff: { addressType: input.addressType, city: input.city },
        });
        return saved!;
      },
    );
  }

  async linkGuardian(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof LinkGuardianSchema>,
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);
        const normPhone = normalizeIndianPhone(input.phone);

        const upserted = await tx
          .insert(guardians)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            userId: input.linkUserId ?? null,
            fullName: input.fullName.trim(),
            phoneE164: normPhone,
            email: input.email?.trim().toLowerCase() ?? null,
            relationHint: input.relationship,
          })
          .onConflictDoUpdate({
            target: [guardians.schoolId, guardians.phoneE164],
            set: {
              fullName: input.fullName.trim(),
              email: input.email?.trim().toLowerCase() ?? sql`${guardians.email}`,
              ...(input.linkUserId ? { userId: input.linkUserId } : {}),
              updatedAt: new Date(),
            },
          })
          .returning();
        const guardianRow = upserted[0]!;

        const [link] = await tx
          .insert(studentGuardians)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            guardianId: guardianRow.id,
            relationship: input.relationship,
            isPrimary: input.isPrimary,
            canPickup: input.canPickup,
            receivesAlerts: input.receivesAlerts,
          })
          .onConflictDoUpdate({
            target: [studentGuardians.studentId, studentGuardians.guardianId],
            set: {
              relationship: input.relationship,
              isPrimary: input.isPrimary,
              canPickup: input.canPickup,
              receivesAlerts: input.receivesAlerts,
            },
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.guardian.linked',
          entityType: 'student_guardian',
          entityId: link!.id,
          correlationId,
          diff: { guardianId: guardianRow.id, relationship: input.relationship },
        });
        return { guardian: guardianRow, link: link! };
      },
    );
  }

  async addAuthorizedPickup(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof CreateAuthorizedPickupSchema>,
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);
        const [created] = await tx
          .insert(authorizedPickups)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            fullName: input.fullName.trim(),
            phoneE164: normalizeIndianPhone(input.phone),
            relationship: input.relationship,
            idProofType: input.idProofType,
            idLast4: input.idLast4.toUpperCase(),
            verifiedByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.pickup.added',
          entityType: 'authorized_pickup',
          entityId: created!.id,
          correlationId,
          diff: { relationship: input.relationship },
        });
        return created!;
      },
    );
  }

  async uploadStudentDocument(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof UploadStudentDocumentSchema>,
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);
        const checksum =
          input.checksumSha256 ??
          createHash('sha256')
            .update(`${student.id}:${input.docType}:${input.fileName}:${input.sizeBytes}`)
            .digest('hex');

        const [doc] = await tx
          .insert(studentDocuments)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            docType: input.docType,
            fileName: input.fileName,
            mimeType: input.mimeType,
            sizeBytes: input.sizeBytes,
            checksumSha256: checksum,
            storageKey: `students/${student.schoolId}/${student.id}/${input.docType}-${Date.now()}`,
            expiresAt: input.expiresAt ?? null,
            verifyState: 'uploaded',
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.document.uploaded',
          entityType: 'student_document',
          entityId: doc!.id,
          correlationId,
          diff: { docType: input.docType },
        });
        return doc!;
      },
    );
  }

  async verifyStudentDocument(
    actor: AuthenticatedActor,
    documentId: string,
    input: z.infer<typeof VerifyStudentDocumentSchema>,
    correlationId: string,
  ) {
    if (input.verifyState === 'rejected' && !input.rejectionReason) {
      throw new BadRequestException('rejectionReason required when rejecting a student document');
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
          .from(studentDocuments)
          .where(eq(studentDocuments.id, documentId))
          .limit(1);
        if (!doc) throw new NotFoundException('Student document not found');
        this.assertScope(actor, doc.schoolId, doc.campusId);

        const [updated] = await tx
          .update(studentDocuments)
          .set({
            verifyState: input.verifyState,
            rejectionReason: input.verifyState === 'rejected' ? (input.rejectionReason ?? null) : null,
            verifiedByUserId: actor.userId,
            verifiedAt: new Date(),
          })
          .where(eq(studentDocuments.id, doc.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: doc.organizationId, schoolId: doc.schoolId, campusId: doc.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: `students.document.${input.verifyState}`,
          entityType: 'student_document',
          entityId: doc.id,
          reason: input.rejectionReason,
          correlationId,
          diff: { verifyState: input.verifyState },
        });
        return updated!;
      },
    );
  }

  async getHealthRecord(actor: AuthenticatedActor, studentId: string) {
    if (!actor.permissions.includes('students:health:read') && actor.roleId !== 'ROLE-017') {
      throw new ForbiddenException('Health records restricted to School Nurse, Principal, or linked Guardian');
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);
        const [rec] = await tx
          .select()
          .from(healthRecords)
          .where(eq(healthRecords.studentId, student.id))
          .limit(1);
        return rec ?? null;
      },
    );
  }

  async upsertHealthRecord(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof UpsertHealthRecordSchema>,
    correlationId: string,
  ) {
    if (!actor.permissions.includes('students:health:write') && actor.roleId !== 'ROLE-017') {
      throw new ForbiddenException('Only School Nurse or linked Guardian can update student health alerts');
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);
        const normPhone = normalizeIndianPhone(input.emergencyContactPhone);

        const [saved] = await tx
          .insert(healthRecords)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            bloodGroup: input.bloodGroup,
            allergies: input.allergies,
            chronicConditions: input.chronicConditions ?? null,
            emergencyMedications: input.emergencyMedications ?? null,
            emergencyContactName: input.emergencyContactName.trim(),
            emergencyContactPhone: normPhone,
            criticalAlertFlag: input.criticalAlertFlag,
            updatedByUserId: actor.userId,
          })
          .onConflictDoUpdate({
            target: [healthRecords.studentId],
            set: {
              bloodGroup: input.bloodGroup,
              allergies: input.allergies,
              chronicConditions: input.chronicConditions ?? null,
              emergencyMedications: input.emergencyMedications ?? null,
              emergencyContactName: input.emergencyContactName.trim(),
              emergencyContactPhone: normPhone,
              criticalAlertFlag: input.criticalAlertFlag,
              updatedByUserId: actor.userId,
              updatedAt: new Date(),
            },
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.health_record.upserted',
          entityType: 'health_record',
          entityId: saved!.id,
          correlationId,
          diff: { criticalAlertFlag: input.criticalAlertFlag, bloodGroup: input.bloodGroup },
        });
        return saved!;
      },
    );
  }

  async publishPrivacyNotice(
    actor: AuthenticatedActor,
    input: z.infer<typeof PublishPrivacyNoticeSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [saved] = await tx
          .insert(privacyNotices)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            version: input.version,
            purpose: input.purpose,
            locale: input.locale,
            title: input.title,
            bodyMarkdown: input.bodyMarkdown,
            isActive: true,
          })
          .onConflictDoUpdate({
            target: [privacyNotices.schoolId, privacyNotices.version, privacyNotices.purpose],
            set: { title: input.title, bodyMarkdown: input.bodyMarkdown, isActive: true },
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'privacy.notice.published',
          entityType: 'privacy_notice',
          entityId: saved!.id,
          correlationId,
          diff: { version: input.version, purpose: input.purpose },
        });
        return saved!;
      },
    );
  }

  async grantConsent(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof GrantConsentSchema>,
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
        const { student, guardianIds } = await this.assertStudentAccess(tx, actor, studentId);

        let guardianId = input.guardianId ?? guardianIds[0] ?? student.primaryGuardianId;
        if (actor.roleId === 'ROLE-017') {
          if (!guardianIds[0]) {
            throw new ForbiddenException('Guardian link required to grant DPDP consent');
          }
          guardianId = guardianIds[0];
        }
        if (!guardianId) {
          throw new BadRequestException('A linked guardianId is required to record consent');
        }

        const evidenceHash = createHash('sha256')
          .update(
            `${student.id}:${guardianId}:${input.purpose}:${input.noticeVersion}:${input.evidenceMethod}:${Date.now()}`,
          )
          .digest('hex');

        const [created] = await tx
          .insert(consentRecords)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            guardianId,
            noticeVersion: input.noticeVersion,
            purpose: input.purpose,
            status: 'granted',
            evidenceMethod: input.evidenceMethod,
            evidenceHash,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'privacy.consent.granted',
          entityType: 'consent_record',
          entityId: created!.id,
          correlationId,
          diff: { purpose: input.purpose, noticeVersion: input.noticeVersion },
        });

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'privacy.consent.granted.v1',
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: { consentId: created!.id, studentId: student.id, purpose: input.purpose },
        });
        return created!;
      },
    );
  }

  async withdrawConsent(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof WithdrawConsentSchema>,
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);

        const [latest] = await tx
          .select()
          .from(consentRecords)
          .where(
            and(
              eq(consentRecords.studentId, student.id),
              eq(consentRecords.purpose, input.purpose),
              eq(consentRecords.status, 'granted'),
            ),
          )
          .orderBy(desc(consentRecords.grantedAt))
          .limit(1);

        if (!latest) {
          throw new NotFoundException(`No active granted consent found for purpose ${input.purpose}`);
        }

        const [updated] = await tx
          .update(consentRecords)
          .set({
            status: 'withdrawn',
            withdrawnAt: new Date(),
            withdrawalReason: input.reason,
          })
          .where(eq(consentRecords.id, latest.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'privacy.consent.withdrawn',
          entityType: 'consent_record',
          entityId: latest.id,
          reason: input.reason,
          correlationId,
          diff: { purpose: input.purpose },
        });

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'privacy.consent.withdrawn.v1',
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: { consentId: latest.id, studentId: student.id, purpose: input.purpose },
        });

        return updated!;
      },
    );
  }

  async checkConsentGatedAccess(
    actor: AuthenticatedActor,
    studentId: string,
    purpose: string,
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);
        const [latest] = await tx
          .select()
          .from(consentRecords)
          .where(
            and(
              eq(consentRecords.studentId, student.id),
              eq(consentRecords.purpose, purpose),
            ),
          )
          .orderBy(desc(consentRecords.grantedAt))
          .limit(1);

        if (!latest || latest.status !== 'granted') {
          throw new ForbiddenException(
            `Access revoked: guardian consent for purpose "${purpose}" is not active under DPDP Act`,
          );
        }

        return {
          allowed: true,
          purpose,
          studentId: student.id,
          noticeVersion: latest.noticeVersion,
          grantedAt: latest.grantedAt,
        };
      },
    );
  }

  async createDataSubjectRequest(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateDataSubjectRequestSchema>,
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
        const { student } = await this.assertStudentAccess(tx, actor, input.studentId);
        const [created] = await tx
          .insert(dataSubjectRequests)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            requesterUserId: actor.userId,
            requestType: input.requestType,
            details: input.details,
            status: 'open',
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'privacy.dsr.opened',
          entityType: 'data_subject_request',
          entityId: created!.id,
          correlationId,
          diff: { requestType: input.requestType },
        });
        return created!;
      },
    );
  }

  async resolveDataSubjectRequest(
    actor: AuthenticatedActor,
    dsrId: string,
    input: z.infer<typeof ResolveDataSubjectRequestSchema>,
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
        const [dsr] = await tx
          .select()
          .from(dataSubjectRequests)
          .where(eq(dataSubjectRequests.id, dsrId))
          .limit(1);
        if (!dsr) throw new NotFoundException('DSR not found');
        this.assertScope(actor, dsr.schoolId, dsr.campusId);

        const [updated] = await tx
          .update(dataSubjectRequests)
          .set({
            status: input.legalHoldActive ? 'rejected_legal_hold' : input.decision,
            legalHoldActive: input.legalHoldActive,
            resolutionNotes: input.resolutionNotes,
            resolvedByUserId: actor.userId,
            resolvedAt: new Date(),
          })
          .where(eq(dataSubjectRequests.id, dsr.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: dsr.organizationId, schoolId: dsr.schoolId, campusId: dsr.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'privacy.dsr.resolved',
          entityType: 'data_subject_request',
          entityId: dsr.id,
          reason: input.resolutionNotes,
          correlationId,
          diff: { status: updated!.status, legalHoldActive: input.legalHoldActive },
        });
        return updated!;
      },
    );
  }

  async createDisciplineRecord(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof CreateDisciplineRecordSchema>,
    correlationId: string,
  ) {
    if (
      (input.isConfidentialSafeguarding || input.category === 'safeguarding') &&
      !actor.permissions.includes('students:safeguarding:write') &&
      actor.roleId !== 'ROLE-002' &&
      actor.roleId !== 'ROLE-004'
    ) {
      throw new ForbiddenException('Confidential safeguarding log requires Principal or School Admin privilege');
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);
        const [created] = await tx
          .insert(disciplineRecords)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            category: input.category,
            severity: input.severity,
            isConfidentialSafeguarding:
              input.isConfidentialSafeguarding || input.category === 'safeguarding',
            summary: input.summary,
            actionTaken: input.actionTaken ?? null,
            reportedByUserId: actor.userId,
            occurredOn: input.occurredOn,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.pastoral.logged',
          entityType: 'discipline_record',
          entityId: created!.id,
          correlationId,
          diff: { category: input.category, severity: input.severity },
        });
        return created!;
      },
    );
  }

  async createIntervention(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof CreateInterventionSchema>,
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);
        const [created] = await tx
          .insert(studentInterventions)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            disciplineRecordId: input.disciplineRecordId ?? null,
            goal: input.goal,
            ownerUserId: actor.userId,
            targetDate: input.targetDate,
            status: 'active',
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.intervention.created',
          entityType: 'student_intervention',
          entityId: created!.id,
          correlationId,
          diff: { targetDate: input.targetDate },
        });
        return created!;
      },
    );
  }

  async issueGatePass(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof IssueGatePassSchema>,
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);

        const passCode = `GP-${randomBytes(3).toString('hex').toUpperCase()}`;
        const qrToken = `qr_gp_${randomBytes(12).toString('hex')}`;
        const expiresAt = new Date(Date.now() + input.validMinutes * 60_000);
        const issuedForDate = input.issuedForDate ?? new Date().toISOString().slice(0, 10);

        const [created] = await tx
          .insert(gatePasses)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            authorizedPickupId: input.authorizedPickupId ?? null,
            passCode,
            qrToken,
            reason: input.reason,
            issuedForDate,
            expiresAt,
            status: 'issued',
            issuedByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.gate_pass.issued',
          entityType: 'gate_pass',
          entityId: created!.id,
          correlationId,
          diff: { passCode, issuedForDate },
        });
        return created!;
      },
    );
  }

  async verifyGatePass(
    actor: AuthenticatedActor,
    input: z.infer<typeof VerifyGatePassSchema>,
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
        const [gp] = await tx
          .select()
          .from(gatePasses)
          .where(eq(gatePasses.qrToken, input.qrToken))
          .limit(1);
        if (!gp) throw new NotFoundException('Gate pass QR token not recognized');
        this.assertScope(actor, gp.schoolId, gp.campusId);

        if (gp.status !== 'issued') {
          throw new ConflictException(`Gate pass already in status ${gp.status}`);
        }
        if (gp.expiresAt < new Date()) {
          throw new ConflictException('Gate pass QR token has expired');
        }

        const [verified] = await tx
          .update(gatePasses)
          .set({
            status: 'verified_exit',
            verifiedByUserId: actor.userId,
            verifiedAt: new Date(),
          })
          .where(eq(gatePasses.id, gp.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: gp.organizationId, schoolId: gp.schoolId, campusId: gp.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.gate_pass.verified_exit',
          entityType: 'gate_pass',
          entityId: gp.id,
          correlationId,
          diff: { passCode: gp.passCode },
        });
        return verified!;
      },
    );
  }

  async requestTransfer(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof RequestTransferSchema>,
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);
        if (input.targetCampusId === student.campusId) {
          throw new BadRequestException('Target campus must differ from student current campus');
        }

        const [created] = await tx
          .insert(studentTransfers)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            targetCampusId: input.targetCampusId,
            studentId: student.id,
            targetGradeId: input.targetGradeId ?? student.currentGradeId,
            targetSectionId: input.targetSectionId ?? null,
            reason: input.reason,
            duesCleared: input.duesCleared,
            guardianConsentId: input.guardianConsentId ?? null,
            status: 'requested',
            requestedByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.transfer.requested',
          entityType: 'student_transfer',
          entityId: created!.id,
          reason: input.reason,
          correlationId,
          diff: { sourceCampusId: student.campusId, targetCampusId: input.targetCampusId },
        });
        return created!;
      },
    );
  }

  async approveTransferReceiving(
    actor: AuthenticatedActor,
    transferId: string,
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
        const [trf] = await tx
          .select()
          .from(studentTransfers)
          .where(eq(studentTransfers.id, transferId))
          .limit(1);
        if (!trf) throw new NotFoundException('Transfer request not found');
        this.assertScope(actor, trf.schoolId);

        if (actor.scope.campusId && actor.scope.campusId !== trf.targetCampusId) {
          throw new ForbiddenException('Only receiving campus admin or school admin can approve receiving');
        }
        if (trf.status !== 'requested') {
          throw new ConflictException(`Transfer is already ${trf.status}`);
        }

        const [approved] = await tx
          .update(studentTransfers)
          .set({ status: 'receiving_approved', approvedByUserId: actor.userId })
          .where(eq(studentTransfers.id, trf.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: trf.organizationId, schoolId: trf.schoolId, campusId: trf.targetCampusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.transfer.receiving_approved',
          entityType: 'student_transfer',
          entityId: trf.id,
          correlationId,
          diff: { targetCampusId: trf.targetCampusId },
        });
        return approved!;
      },
    );
  }

  async completeTransfer(
    actor: AuthenticatedActor,
    transferId: string,
    input: z.infer<typeof CompleteTransferSchema>,
    correlationId: string,
  ) {
    if (actor.scope.campusId) {
      throw new ForbiddenException(
        'Completing an inter-campus transfer across campuses requires School Admin / Org Owner scope',
      );
    }

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [trf] = await tx
          .select()
          .from(studentTransfers)
          .where(eq(studentTransfers.id, transferId))
          .limit(1);
        if (!trf) throw new NotFoundException('Transfer not found');
        this.assertScope(actor, trf.schoolId);

        if (trf.status !== 'receiving_approved') {
          throw new ConflictException('Receiving campus approval is required before transfer completion');
        }
        if (!trf.duesCleared) {
          throw new ConflictException('Dues must be cleared before completing campus transfer');
        }

        const [targetSec] = await tx
          .select()
          .from(sections)
          .where(eq(sections.id, input.targetSectionId))
          .limit(1);
        if (!targetSec || targetSec.campusId !== trf.targetCampusId) {
          throw new BadRequestException('targetSectionId must belong to the receiving target campus');
        }

        const [student] = await tx
          .select()
          .from(students)
          .where(eq(students.id, trf.studentId))
          .limit(1);
        if (!student) throw new NotFoundException('Student not found');

        const newCampusId = trf.targetCampusId;
        await Promise.all([
          tx
            .update(students)
            .set({
              campusId: newCampusId,
              currentGradeId: targetSec.gradeId,
              currentSectionId: targetSec.id,
              updatedAt: new Date(),
            })
            .where(eq(students.id, student.id)),
          tx
            .update(enrolments)
            .set({ campusId: newCampusId, gradeId: targetSec.gradeId, sectionId: targetSec.id })
            .where(
              and(
                eq(enrolments.studentId, student.id),
                eq(enrolments.academicYearId, student.academicYearId),
              ),
            ),
          tx.update(studentGuardians).set({ campusId: newCampusId }).where(eq(studentGuardians.studentId, student.id)),
          tx.update(studentIdentifiers).set({ campusId: newCampusId }).where(eq(studentIdentifiers.studentId, student.id)),
          tx.update(studentAddresses).set({ campusId: newCampusId }).where(eq(studentAddresses.studentId, student.id)),
          tx.update(authorizedPickups).set({ campusId: newCampusId }).where(eq(authorizedPickups.studentId, student.id)),
          tx.update(studentDocuments).set({ campusId: newCampusId }).where(eq(studentDocuments.studentId, student.id)),
          tx.update(healthRecords).set({ campusId: newCampusId }).where(eq(healthRecords.studentId, student.id)),
          tx.update(consentRecords).set({ campusId: newCampusId }).where(eq(consentRecords.studentId, student.id)),
          tx.update(lifecycleEvents).set({ campusId: newCampusId }).where(eq(lifecycleEvents.studentId, student.id)),
        ]);

        const [completedTransfer] = await tx
          .update(studentTransfers)
          .set({
            status: 'completed',
            targetSectionId: targetSec.id,
            completedAt: new Date(),
          })
          .where(eq(studentTransfers.id, trf.id))
          .returning();

        await tx.insert(lifecycleEvents).values({
          organizationId: student.organizationId,
          schoolId: student.schoolId,
          campusId: newCampusId,
          studentId: student.id,
          eventType: 'inter_campus_transfer',
          summary: `Transferred from campus ${trf.campusId} to campus ${newCampusId} (section ${targetSec.name})`,
          effectiveDate: new Date().toISOString().slice(0, 10),
          actorUserId: actor.userId,
          metadata: { transferId: trf.id, sourceCampusId: trf.campusId, targetCampusId: newCampusId },
        });

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: student.organizationId, schoolId: student.schoolId, campusId: newCampusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.transfer.completed',
          entityType: 'student_transfer',
          entityId: trf.id,
          correlationId,
          diff: { sourceCampusId: trf.campusId, targetCampusId: newCampusId, sectionId: targetSec.id },
        });

        return completedTransfer!;
      },
    );
  }

  async createRolloverDryRun(
    actor: AuthenticatedActor,
    input: z.infer<typeof RolloverDryRunSchema>,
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
        const activeStudents = await tx
          .select()
          .from(students)
          .where(
            and(
              eq(students.campusId, input.campusId),
              eq(students.academicYearId, input.sourceAcademicYearId),
              eq(students.status, 'active'),
            ),
          );

        const mapByGrade = new Map(input.gradeMapping.map((m) => [m.sourceGradeId, m]));
        const itemsToInsert: {
          studentId: string;
          action: string;
          previousGradeId: string;
          previousSectionId: string;
          targetGradeId: string | null;
          targetSectionId: string | null;
        }[] = [];

        let promoteCount = 0;
        let retainCount = 0;
        let graduateCount = 0;
        let unmappedCount = 0;

        for (const stu of activeStudents) {
          const rule = mapByGrade.get(stu.currentGradeId);
          if (!rule) {
            unmappedCount += 1;
            continue;
          }
          if (rule.action === 'promote') promoteCount += 1;
          if (rule.action === 'retain') retainCount += 1;
          if (rule.action === 'graduate') graduateCount += 1;

          itemsToInsert.push({
            studentId: stu.id,
            action: rule.action,
            previousGradeId: stu.currentGradeId,
            previousSectionId: stu.currentSectionId,
            targetGradeId: rule.targetGradeId,
            targetSectionId: rule.targetSectionId,
          });
        }

        const [batch] = await tx
          .insert(promotionBatches)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            sourceAcademicYearId: input.sourceAcademicYearId,
            targetAcademicYearId: input.targetAcademicYearId,
            mode: 'dry_run',
            summaryStats: {
              totalActive: activeStudents.length,
              promoteCount,
              retainCount,
              graduateCount,
              unmappedCount,
            },
            executedByUserId: actor.userId,
          })
          .returning();

        for (const item of itemsToInsert) {
          await tx.insert(promotionItems).values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            batchId: batch!.id,
            ...item,
            applied: false,
          });
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.rollover.dry_run',
          entityType: 'promotion_batch',
          entityId: batch!.id,
          correlationId,
          diff: batch!.summaryStats,
        });

        return { batch: batch!, itemCount: itemsToInsert.length };
      },
    );
  }

  async commitRollover(
    actor: AuthenticatedActor,
    batchId: string,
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
        const [batch] = await tx
          .select()
          .from(promotionBatches)
          .where(eq(promotionBatches.id, batchId))
          .limit(1);
        if (!batch) throw new NotFoundException('Promotion batch not found');
        this.assertScope(actor, batch.schoolId, batch.campusId);

        if (batch.mode !== 'dry_run') {
          throw new ConflictException(`Batch is already in mode ${batch.mode}`);
        }

        const items = await tx
          .select()
          .from(promotionItems)
          .where(eq(promotionItems.batchId, batch.id));

        const today = new Date().toISOString().slice(0, 10);
        const undoUntil = new Date(Date.now() + 7 * 86_400_000);

        for (const item of items) {
          if (item.action === 'graduate') {
            const [stu] = await tx.select().from(students).where(eq(students.id, item.studentId)).limit(1);
            await tx
              .update(students)
              .set({ status: 'graduated', updatedAt: new Date() })
              .where(eq(students.id, item.studentId));
            await tx
              .insert(alumniProfiles)
              .values({
                organizationId: batch.organizationId,
                schoolId: batch.schoolId,
                campusId: batch.campusId,
                studentId: item.studentId,
                graduationYear: new Date().getUTCFullYear(),
                exitReason: 'graduated',
                cohortLabel: `Class of ${new Date().getUTCFullYear()}`,
              })
              .onConflictDoNothing();
            await tx.insert(lifecycleEvents).values({
              organizationId: batch.organizationId,
              schoolId: batch.schoolId,
              campusId: batch.campusId,
              studentId: item.studentId,
              eventType: 'graduated',
              summary: `Graduated during academic rollover (${stu?.admissionNumber ?? item.studentId})`,
              effectiveDate: today,
              actorUserId: actor.userId,
            });
          } else if (item.targetGradeId && item.targetSectionId) {
            await tx
              .update(students)
              .set({
                academicYearId: batch.targetAcademicYearId,
                currentGradeId: item.targetGradeId,
                currentSectionId: item.targetSectionId,
                updatedAt: new Date(),
              })
              .where(eq(students.id, item.studentId));

            const maxRollRows = await tx
              .select({ maxRoll: sql<number>`coalesce(max(roll_number), 0)::int` })
              .from(enrolments)
              .where(
                and(
                  eq(enrolments.sectionId, item.targetSectionId),
                  eq(enrolments.academicYearId, batch.targetAcademicYearId),
                ),
              );
            await tx
              .insert(enrolments)
              .values({
                organizationId: batch.organizationId,
                schoolId: batch.schoolId,
                campusId: batch.campusId,
                studentId: item.studentId,
                academicYearId: batch.targetAcademicYearId,
                gradeId: item.targetGradeId,
                sectionId: item.targetSectionId,
                rollNumber: (maxRollRows[0]?.maxRoll ?? 0) + 1,
                status: 'active',
                enrolledOn: today,
              })
              .onConflictDoNothing();

            await tx.insert(lifecycleEvents).values({
              organizationId: batch.organizationId,
              schoolId: batch.schoolId,
              campusId: batch.campusId,
              studentId: item.studentId,
              eventType: item.action === 'promote' ? 'promoted' : 'retained',
              summary: `Academic rollover (${item.action}) executed cleanly`,
              effectiveDate: today,
              actorUserId: actor.userId,
              metadata: { batchId: batch.id },
            });
          }
          await tx
            .update(promotionItems)
            .set({ applied: true })
            .where(eq(promotionItems.id, item.id));
        }

        const [committed] = await tx
          .update(promotionBatches)
          .set({ mode: 'committed', undoUntil })
          .where(eq(promotionBatches.id, batch.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: batch.organizationId, schoolId: batch.schoolId, campusId: batch.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.rollover.committed',
          entityType: 'promotion_batch',
          entityId: batch.id,
          correlationId,
          diff: { itemsApplied: items.length, undoUntil: undoUntil.toISOString() },
        });
        return committed!;
      },
    );
  }

  async undoRollover(
    actor: AuthenticatedActor,
    batchId: string,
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
        const [batch] = await tx
          .select()
          .from(promotionBatches)
          .where(eq(promotionBatches.id, batchId))
          .limit(1);
        if (!batch) throw new NotFoundException('Promotion batch not found');
        this.assertScope(actor, batch.schoolId, batch.campusId);

        if (batch.mode !== 'committed') {
          throw new ConflictException(`Cannot undo batch in mode ${batch.mode}`);
        }
        if (batch.undoUntil && batch.undoUntil < new Date()) {
          throw new ConflictException('Rollover undo window has expired');
        }

        const items = await tx
          .select()
          .from(promotionItems)
          .where(eq(promotionItems.batchId, batch.id));

        for (const item of items) {
          await tx
            .update(students)
            .set({
              academicYearId: batch.sourceAcademicYearId,
              currentGradeId: item.previousGradeId,
              currentSectionId: item.previousSectionId,
              status: 'active',
              updatedAt: new Date(),
            })
            .where(eq(students.id, item.studentId));

          if (item.action === 'graduate') {
            await tx.delete(alumniProfiles).where(eq(alumniProfiles.studentId, item.studentId));
          } else {
            await tx
              .delete(enrolments)
              .where(
                and(
                  eq(enrolments.studentId, item.studentId),
                  eq(enrolments.academicYearId, batch.targetAcademicYearId),
                ),
              );
          }

          await tx
            .update(promotionItems)
            .set({ applied: false })
            .where(eq(promotionItems.id, item.id));
        }

        const [undone] = await tx
          .update(promotionBatches)
          .set({ mode: 'undone', undoneAt: new Date() })
          .where(eq(promotionBatches.id, batch.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: batch.organizationId, schoolId: batch.schoolId, campusId: batch.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.rollover.undone',
          entityType: 'promotion_batch',
          entityId: batch.id,
          correlationId,
          diff: { restoredCount: items.length },
        });
        return undone!;
      },
    );
  }

  async issueCertificate(
    actor: AuthenticatedActor,
    studentId: string,
    input: z.infer<typeof IssueCertificateSchema>,
    correlationId: string,
  ) {
    if (!input.duesCleared && !input.duesOverrideApproved) {
      throw new ConflictException(
        'Outstanding fee dues must be cleared (or explicit duesOverrideApproved with reason supplied) before issuing TC/Certificate',
      );
    }
    if (!input.duesCleared && input.duesOverrideApproved && !input.duesOverrideReason) {
      throw new BadRequestException('duesOverrideReason required when overriding pending fee dues');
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
        const { student } = await this.assertStudentAccess(tx, actor, studentId);

        const entityKey = input.certificateType === 'tc' ? 'tc_no' : 'admission_no';
        let certNumber: string;
        if (input.certificateType === 'tc') {
          const lockedRules = await tx.execute<{
            id: string;
            prefix: string;
            pad_digits: number;
            next_sequence: number;
          }>(
            sql`SELECT id, prefix, pad_digits, next_sequence FROM numbering_rules
                WHERE school_id = ${student.schoolId} AND entity_key = ${entityKey}
                FOR UPDATE`,
          );
          if (lockedRules[0]) {
            const rule = lockedRules[0];
            certNumber = `${rule.prefix}${String(rule.next_sequence).padStart(rule.pad_digits, '0')}`;
            await tx
              .update(numberingRules)
              .set({ nextSequence: rule.next_sequence + 1, updatedAt: new Date() })
              .where(eq(numberingRules.id, rule.id));
          } else {
            const schoolTag = student.schoolId.replace(/-/g, '').slice(0, 8).toUpperCase();
            const prefix = `TC-${schoolTag}-${new Date().getUTCFullYear()}-`;
            certNumber = `${prefix}0001`;
            await tx.insert(numberingRules).values({
              organizationId: student.organizationId,
              schoolId: student.schoolId,
              entityKey: 'tc_no',
              prefix,
              padDigits: 4,
              nextSequence: 2,
            });
          }
        } else {
          certNumber = `CERT-${input.certificateType.toUpperCase()}-${new Date().getUTCFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
        }

        const qrSignatureToken = `qr_cert_${randomBytes(14).toString('hex')}`;
        const [cert] = await tx
          .insert(studentCertificates)
          .values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            certificateType: input.certificateType,
            certificateNumber: certNumber,
            qrSignatureToken,
            duesClearanceStatus: input.duesCleared ? 'cleared' : 'override_approved',
            duesOverrideReason: input.duesOverrideReason ?? null,
            status: 'issued',
            issuedByUserId: actor.userId,
          })
          .returning();

        if (input.certificateType === 'tc') {
          await tx
            .update(students)
            .set({ status: 'transferred', updatedAt: new Date() })
            .where(eq(students.id, student.id));

          await tx
            .insert(alumniProfiles)
            .values({
              organizationId: student.organizationId,
              schoolId: student.schoolId,
              campusId: student.campusId,
              studentId: student.id,
              graduationYear: new Date().getUTCFullYear(),
              exitReason: input.exitReason ?? 'transfer_certificate',
              cohortLabel: `Exit ${new Date().getUTCFullYear()}`,
            })
            .onConflictDoNothing();

          await tx.insert(lifecycleEvents).values({
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
            studentId: student.id,
            eventType: 'tc_issued',
            summary: `Transfer Certificate ${certNumber} issued`,
            effectiveDate: new Date().toISOString().slice(0, 10),
            actorUserId: actor.userId,
          });
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: student.organizationId,
            schoolId: student.schoolId,
            campusId: student.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.certificate.issued',
          entityType: 'student_certificate',
          entityId: cert!.id,
          reason: input.duesOverrideReason,
          correlationId,
          diff: { certificateNumber: certNumber, type: input.certificateType },
        });
        return cert!;
      },
    );
  }

  async revokeCertificate(
    actor: AuthenticatedActor,
    certId: string,
    input: z.infer<typeof RevokeCertificateSchema>,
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
        const [cert] = await tx
          .select()
          .from(studentCertificates)
          .where(eq(studentCertificates.id, certId))
          .limit(1);
        if (!cert) throw new NotFoundException('Certificate not found');
        this.assertScope(actor, cert.schoolId, cert.campusId);

        const [revoked] = await tx
          .update(studentCertificates)
          .set({
            status: 'revoked',
            revokedReason: input.reason,
            revokedAt: new Date(),
          })
          .where(eq(studentCertificates.id, cert.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: cert.organizationId, schoolId: cert.schoolId, campusId: cert.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.certificate.revoked',
          entityType: 'student_certificate',
          entityId: cert.id,
          reason: input.reason,
          correlationId,
          diff: { certificateNumber: cert.certificateNumber },
        });
        return revoked!;
      },
    );
  }

  async verifyPublicCertificate(certificateNumber: string, token: string) {
    const rows = await this.dbService.withTenant({ authLookup: true }, async (tx) =>
      tx.execute<{
        certificate_number: string;
        certificate_type: string;
        school_name: string;
        student_first_name: string;
        student_last_name: string;
        admission_number: string;
        status: string;
        issued_at: Date;
        revoked_at: Date | null;
        revoked_reason: string | null;
      }>(
        sql`SELECT * FROM verify_public_certificate(${certificateNumber}, ${token})`,
      ),
    );

    const row = rows[0];
    if (!row) {
      throw new NotFoundException('Certificate number or QR verification token is invalid');
    }

    return {
      certificateNumber: row.certificate_number,
      certificateType: row.certificate_type,
      schoolName: row.school_name,
      studentName: `${row.student_first_name} ${row.student_last_name}`,
      admissionNumber: row.admission_number,
      status: row.status,
      valid: row.status === 'issued',
      issuedAt: row.issued_at,
      revokedAt: row.revoked_at,
      revokedReason: row.revoked_reason,
    };
  }
}
