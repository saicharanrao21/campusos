import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  type CommitImportSchema,
  type CommitMergeSchema,
  type CreateTenantExportSchema,
  type DryRunImportSchema,
  normalizeIndianPhone,
  normalizePersonName,
  type ParseImportJobSchema,
  type PreviewMergeSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import {
  academicYears,
  auditEvents,
  campuses,
  consentRecords,
  duplicateCandidates,
  enrolments,
  grades,
  guardians,
  importJobs,
  importRows,
  lifecycleEvents,
  numberingRules,
  organizations,
  schools,
  sections,
  studentCertificates,
  studentDocuments,
  studentGuardians,
  studentIdentifiers,
  studentMergeLogs,
  students,
  tenantExportJobs,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';
import { SaasService } from '../saas/saas.service.js';
import {
  buildCsvString,
  buildXlsxBase64,
  parseCsvRecords,
  parseXlsxBase64,
} from './tabular.util.js';

const SUGGESTION_ALIASES: Record<string, string[]> = {
  firstName: ['first_name', 'firstname', 'first name', 'child_first_name', 'student_first'],
  lastName: ['last_name', 'lastname', 'last name', 'child_last_name', 'surname'],
  dob: ['dob', 'date_of_birth', 'birth_date', 'child_dob'],
  gender: ['gender', 'sex'],
  admissionNumber: ['admission_number', 'admission_no', 'adm_no', 'reg_no'],
  gradeCode: ['grade_code', 'grade', 'class', 'class_code'],
  sectionName: ['section', 'section_name', 'sec'],
  academicYearName: ['academic_year', 'ay', 'year'],
  guardianName: ['guardian_name', 'parent_name', 'father_name', 'mother_name'],
  guardianPhone: ['guardian_phone', 'phone', 'mobile', 'parent_phone'],
  guardianEmail: ['guardian_email', 'email', 'parent_email'],
  guardianRelation: ['relation', 'guardian_relation'],
};

@Injectable()
export class MigrationService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
    private readonly saasService: SaasService,
  ) {}

  private assertScope(actor: AuthenticatedActor, schoolId?: string | null, campusId?: string | null) {
    if (schoolId && actor.scope.schoolId && actor.scope.schoolId !== schoolId) {
      throw new ForbiddenException('School-scoped user cannot mutate another school');
    }
    if (campusId && actor.scope.campusId && actor.scope.campusId !== campusId) {
      throw new ForbiddenException('Campus-scoped user cannot mutate another campus');
    }
  }

  private autoSuggestMapping(headers: string[]): Record<string, string> {
    const mapping: Record<string, string> = {};
    const lowerMap = new Map(headers.map((h) => [h.trim().toLowerCase(), h]));
    for (const [targetField, aliases] of Object.entries(SUGGESTION_ALIASES)) {
      for (const alias of aliases) {
        const match = lowerMap.get(alias);
        if (match) {
          mapping[targetField] = match;
          break;
        }
      }
    }
    return mapping;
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
        const [schoolList, campusList, yearList, jobList, mergeList, exportList, studentList] =
          await Promise.all([
            tx.select().from(schools).orderBy(asc(schools.code)),
            tx.select().from(campuses).orderBy(asc(campuses.code)),
            tx.select().from(academicYears).orderBy(desc(academicYears.startDate)),
            tx.select().from(importJobs).orderBy(desc(importJobs.createdAt)).limit(30),
            tx.select().from(studentMergeLogs).orderBy(desc(studentMergeLogs.createdAt)).limit(30),
            tx.select().from(tenantExportJobs).orderBy(desc(tenantExportJobs.createdAt)).limit(20),
            tx.select().from(students).orderBy(desc(students.createdAt)).limit(100),
          ]);

        return {
          schools: schoolList,
          campuses: campusList,
          academicYears: yearList,
          importJobs: jobList,
          mergeLogs: mergeList,
          exportJobs: exportList,
          students: studentList,
        };
      },
    );
  }

  async parseImportFile(
    actor: AuthenticatedActor,
    input: z.infer<typeof ParseImportJobSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);

    const parsed =
      input.fileFormat === 'csv'
        ? (() => {
            if (!input.csvContent?.trim()) {
              throw new BadRequestException('csvContent is required when fileFormat is csv');
            }
            return parseCsvRecords(input.csvContent);
          })()
        : (() => {
            if (!input.xlsxBase64?.trim()) {
              throw new BadRequestException('xlsxBase64 is required when fileFormat is xlsx');
            }
            return parseXlsxBase64(input.xlsxBase64);
          })();

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        await this.saasService.assertEntitlementForWrite(tx, actor.scope.organizationId, 'student');

        const [campusRow] = await tx
          .select()
          .from(campuses)
          .where(and(eq(campuses.id, input.campusId), eq(campuses.schoolId, input.schoolId)))
          .limit(1);
        if (!campusRow) {
          throw new BadRequestException('Campus does not belong to school');
        }

        const suggestedMapping = this.autoSuggestMapping(parsed.headers);

        const [job] = await tx
          .insert(importJobs)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            entityType: input.entityType,
            fileName: input.fileName,
            fileFormat: input.fileFormat,
            rawHeaders: parsed.headers,
            columnMapping: suggestedMapping,
            totalRows: parsed.rows.length,
            status: 'uploaded',
            createdByUserId: actor.userId,
          })
          .returning();

        for (let idx = 0; idx < parsed.rows.length; idx += 1) {
          await tx.insert(importRows).values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            jobId: job!.id,
            rowNumber: idx + 1,
            rawData: parsed.rows[idx]!,
            status: 'pending',
          });
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'migration.job.uploaded',
          entityType: 'import_job',
          entityId: job!.id,
          correlationId,
          diff: { fileName: input.fileName, fileFormat: input.fileFormat, totalRows: parsed.rows.length },
        });

        return { job: job!, suggestedMapping, previewRows: parsed.rows.slice(0, 5) };
      },
    );
  }

  async runDryRunValidation(
    actor: AuthenticatedActor,
    jobId: string,
    input: z.infer<typeof DryRunImportSchema>,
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
        const [job] = await tx.select().from(importJobs).where(eq(importJobs.id, jobId)).limit(1);
        if (!job) throw new NotFoundException('Import job not found');
        this.assertScope(actor, job.schoolId, job.campusId);

        if (job.status === 'committed') {
          throw new ConflictException('Import job is already committed');
        }

        const [rows, ayList, gradeList, sectionList, existingStudents] = await Promise.all([
          tx
            .select()
            .from(importRows)
            .where(eq(importRows.jobId, job.id))
            .orderBy(asc(importRows.rowNumber)),
          tx.select().from(academicYears).where(eq(academicYears.schoolId, job.schoolId)),
          tx.select().from(grades).where(eq(grades.schoolId, job.schoolId)),
          tx.select().from(sections).where(eq(sections.campusId, job.campusId)),
          tx.select().from(students).where(eq(students.schoolId, job.schoolId)),
        ]);

        const ayByName = new Map(ayList.map((a) => [a.name.trim().toLowerCase(), a]));
        const defaultAy = input.defaultAcademicYearId
          ? ayList.find((a) => a.id === input.defaultAcademicYearId)
          : ayList.find((a) => a.isActive) ?? ayList[0];

        const gradeByCodeOrName = new Map<string, (typeof gradeList)[number]>();
        for (const g of gradeList) {
          gradeByCodeOrName.set(g.code.trim().toLowerCase(), g);
          gradeByCodeOrName.set(g.name.trim().toLowerCase(), g);
        }

        const existingAdmNos = new Set(existingStudents.map((s) => s.admissionNumber.toLowerCase()));
        const existingIdentitySet = new Set(
          existingStudents.map((s) => `${normalizePersonName(`${s.firstName} ${s.lastName}`)}|${s.dob}`),
        );
        const fileIdentitySeen = new Map<string, number>();

        let validRows = 0;
        let errorRows = 0;
        let duplicateRows = 0;
        const rowErrorsSummary: { rowNumber: number; field: string; message: string }[] = [];

        const mapVal = (raw: Record<string, string>, canonicalKey: string) => {
          const sourceCol = input.columnMapping[canonicalKey] ?? canonicalKey;
          return (raw[sourceCol] ?? '').trim();
        };

        for (const r of rows) {
          const errs: { field: string; message: string }[] = [];
          const firstName = mapVal(r.rawData, 'firstName');
          const lastName = mapVal(r.rawData, 'lastName');
          const dob = mapVal(r.rawData, 'dob');
          const gender = (mapVal(r.rawData, 'gender') || 'prefer_not_to_say').toLowerCase();
          const admissionNumber = mapVal(r.rawData, 'admissionNumber');
          const gradeKey = mapVal(r.rawData, 'gradeCode').toLowerCase();
          const sectionName = mapVal(r.rawData, 'sectionName').toLowerCase();
          const ayName = mapVal(r.rawData, 'academicYearName').toLowerCase();
          const guardianName = mapVal(r.rawData, 'guardianName');
          const guardianPhoneRaw = mapVal(r.rawData, 'guardianPhone');
          const guardianEmail = mapVal(r.rawData, 'guardianEmail').toLowerCase();
          const guardianRelation = (mapVal(r.rawData, 'guardianRelation') || 'guardian').toLowerCase();

          if (!firstName) errs.push({ field: 'firstName', message: 'First name is required' });
          if (!lastName) errs.push({ field: 'lastName', message: 'Last name is required' });
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
            errs.push({ field: 'dob', message: 'DOB must match YYYY-MM-DD' });
          }
          if (!guardianName) errs.push({ field: 'guardianName', message: 'Guardian name is required' });

          const phoneDigits = guardianPhoneRaw.replace(/\D/g, '');
          if (phoneDigits.length < 10) {
            errs.push({ field: 'guardianPhone', message: 'Valid >=10-digit guardian phone required' });
          }
          if (guardianEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail)) {
            errs.push({ field: 'guardianEmail', message: 'Invalid guardian email syntax' });
          }

          const targetAy = ayName ? ayByName.get(ayName) : defaultAy;
          if (!targetAy) {
            errs.push({ field: 'academicYearName', message: 'Academic year not found in school' });
          }

          const targetGrade = gradeByCodeOrName.get(gradeKey);
          if (!targetGrade) {
            errs.push({ field: 'gradeCode', message: `Unknown grade "${gradeKey}"` });
          }

          const targetSection =
            targetAy && targetGrade
              ? sectionList.find(
                  (s) =>
                    s.academicYearId === targetAy.id &&
                    s.gradeId === targetGrade.id &&
                    s.name.trim().toLowerCase() === sectionName,
                )
              : undefined;
          if (!targetSection) {
            errs.push({
              field: 'sectionName',
              message: `Section "${sectionName}" not configured for target grade & academic year`,
            });
          }

          let dupMatch: Record<string, unknown> | null = null;
          if (admissionNumber && existingAdmNos.has(admissionNumber.toLowerCase())) {
            errs.push({
              field: 'admissionNumber',
              message: `Admission number ${admissionNumber} already exists in school`,
            });
            dupMatch = { reason: 'admission_number_exists', admissionNumber };
          }

          const identityKey = `${normalizePersonName(`${firstName} ${lastName}`)}|${dob}`;
          if (firstName && lastName && /^\d{4}-\d{2}-\d{2}$/.test(dob)) {
            if (existingIdentitySet.has(identityKey)) {
              dupMatch = { reason: 'matching_existing_student_name_dob', identityKey };
            } else if (fileIdentitySeen.has(identityKey)) {
              const prevRow = fileIdentitySeen.get(identityKey);
              errs.push({
                field: 'firstName',
                message: `Duplicate student row within import file (matches row ${prevRow})`,
              });
              dupMatch = { reason: 'in_file_duplicate', matchesRow: prevRow };
            } else {
              fileIdentitySeen.set(identityKey, r.rowNumber);
            }
          }

          if (dupMatch) duplicateRows += 1;

          if (errs.length > 0) {
            errorRows += 1;
            rowErrorsSummary.push(...errs.map((e) => ({ rowNumber: r.rowNumber, ...e })));
          } else {
            validRows += 1;
          }

          const normalizedData =
            errs.length === 0 && targetAy && targetGrade && targetSection
              ? {
                  firstName,
                  lastName,
                  dob,
                  gender: ['female', 'male', 'non_binary', 'prefer_not_to_say'].includes(gender)
                    ? gender
                    : 'prefer_not_to_say',
                  admissionNumber: admissionNumber || null,
                  academicYearId: targetAy.id,
                  gradeId: targetGrade.id,
                  sectionId: targetSection.id,
                  guardianName,
                  guardianPhone: normalizeIndianPhone(guardianPhoneRaw),
                  guardianEmail: guardianEmail || null,
                  guardianRelation: ['mother', 'father', 'guardian'].includes(guardianRelation)
                    ? guardianRelation
                    : 'guardian',
                }
              : {};

          await tx
            .update(importRows)
            .set({
              normalizedData,
              validationErrors: errs,
              duplicateMatch: dupMatch,
              status: errs.length > 0 ? 'error' : 'valid',
            })
            .where(eq(importRows.id, r.id));
        }

        const nextStatus = errorRows === 0 ? 'dry_run_passed' : 'dry_run_failed';
        const [updatedJob] = await tx
          .update(importJobs)
          .set({
            columnMapping: input.columnMapping,
            validRows,
            errorRows,
            duplicateRows,
            status: nextStatus,
          })
          .where(eq(importJobs.id, job.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: job.organizationId, schoolId: job.schoolId, campusId: job.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: `migration.job.${nextStatus}`,
          entityType: 'import_job',
          entityId: job.id,
          correlationId,
          diff: { validRows, errorRows, duplicateRows },
        });

        return { job: updatedJob!, errors: rowErrorsSummary };
      },
    );
  }

  async getJobDetails(actor: AuthenticatedActor, jobId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [job] = await tx.select().from(importJobs).where(eq(importJobs.id, jobId)).limit(1);
        if (!job) throw new NotFoundException('Import job not found');
        const rows = await tx
          .select()
          .from(importRows)
          .where(eq(importRows.jobId, job.id))
          .orderBy(asc(importRows.rowNumber));
        return { job, rows };
      },
    );
  }

  async commitImportJob(
    actor: AuthenticatedActor,
    jobId: string,
    input: z.infer<typeof CommitImportSchema>,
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
        const [job] = await tx.select().from(importJobs).where(eq(importJobs.id, jobId)).limit(1);
        if (!job) throw new NotFoundException('Import job not found');
        this.assertScope(actor, job.schoolId, job.campusId);

        if (job.status !== 'dry_run_passed' || job.errorRows > 0) {
          throw new ConflictException(
            `Cannot commit import job in status "${job.status}" (${job.errorRows} validation error(s)). Fix row errors and pass dry-run first.`,
          );
        }

        await this.saasService.assertEntitlementForWrite(tx, job.organizationId, 'student');

        const rows = await tx
          .select()
          .from(importRows)
          .where(eq(importRows.jobId, job.id))
          .orderBy(asc(importRows.rowNumber));

        let importedStudents = 0;
        const today = new Date().toISOString().slice(0, 10);

        for (const r of rows) {
          const d = r.normalizedData as {
            firstName: string;
            lastName: string;
            dob: string;
            gender: string;
            admissionNumber: string | null;
            academicYearId: string;
            gradeId: string;
            sectionId: string;
            guardianName: string;
            guardianPhone: string;
            guardianEmail: string | null;
            guardianRelation: string;
          };

          let admNo = d.admissionNumber;
          if (!admNo) {
            const lockedRules = await tx.execute<{
              id: string;
              prefix: string;
              pad_digits: number;
              next_sequence: number;
            }>(
              sql`SELECT id, prefix, pad_digits, next_sequence FROM numbering_rules
                  WHERE school_id = ${job.schoolId} AND entity_key = 'admission_no'
                  FOR UPDATE`,
            );
            if (lockedRules[0]) {
              const rule = lockedRules[0];
              admNo = `${rule.prefix}${String(rule.next_sequence).padStart(rule.pad_digits, '0')}`;
              await tx
                .update(numberingRules)
                .set({ nextSequence: rule.next_sequence + 1, updatedAt: new Date() })
                .where(eq(numberingRules.id, rule.id));
            } else {
              const prefix = `ADM-${new Date().getUTCFullYear()}-`;
              admNo = `${prefix}0001`;
              await tx.insert(numberingRules).values({
                organizationId: job.organizationId,
                schoolId: job.schoolId,
                entityKey: 'admission_no',
                prefix,
                padDigits: 4,
                nextSequence: 2,
              });
            }
          }

          const upsertedGuardians = await tx
            .insert(guardians)
            .values({
              organizationId: job.organizationId,
              schoolId: job.schoolId,
              fullName: d.guardianName,
              phoneE164: d.guardianPhone,
              email: d.guardianEmail,
              relationHint: d.guardianRelation,
            })
            .onConflictDoUpdate({
              target: [guardians.schoolId, guardians.phoneE164],
              set: { fullName: d.guardianName, updatedAt: new Date() },
            })
            .returning();
          const canonicalGuardian = upsertedGuardians[0]!;

          const [createdStudent] = await tx
            .insert(students)
            .values({
              organizationId: job.organizationId,
              schoolId: job.schoolId,
              campusId: job.campusId,
              admissionNumber: admNo,
              firstName: d.firstName,
              lastName: d.lastName,
              dob: d.dob,
              gender: d.gender,
              status: 'active',
              academicYearId: d.academicYearId,
              currentGradeId: d.gradeId,
              currentSectionId: d.sectionId,
              primaryGuardianId: canonicalGuardian.id,
            })
            .returning();

          await tx.insert(studentGuardians).values({
            organizationId: job.organizationId,
            schoolId: job.schoolId,
            campusId: job.campusId,
            studentId: createdStudent!.id,
            guardianId: canonicalGuardian.id,
            relationship: d.guardianRelation,
            isPrimary: true,
            canPickup: true,
            receivesAlerts: true,
          });

          const maxRollRows = await tx
            .select({ maxRoll: sql<number>`coalesce(max(roll_number), 0)::int` })
            .from(enrolments)
            .where(
              and(
                eq(enrolments.sectionId, d.sectionId),
                eq(enrolments.academicYearId, d.academicYearId),
              ),
            );

          await tx.insert(enrolments).values({
            organizationId: job.organizationId,
            schoolId: job.schoolId,
            campusId: job.campusId,
            studentId: createdStudent!.id,
            academicYearId: d.academicYearId,
            gradeId: d.gradeId,
            sectionId: d.sectionId,
            rollNumber: (maxRollRows[0]?.maxRoll ?? 0) + 1,
            status: 'active',
            enrolledOn: today,
          });

          await tx.insert(lifecycleEvents).values({
            organizationId: job.organizationId,
            schoolId: job.schoolId,
            campusId: job.campusId,
            studentId: createdStudent!.id,
            eventType: 'migrated_in',
            summary: `Imported via Migration Studio job ${job.fileName} (Row ${r.rowNumber})`,
            effectiveDate: today,
            actorUserId: actor.userId,
          });

          await tx
            .update(importRows)
            .set({ createdEntityId: createdStudent!.id, status: 'committed' })
            .where(eq(importRows.id, r.id));

          importedStudents += 1;
        }

        const reconciliationSummary = {
          importedStudents,
          totalSourceRows: job.totalRows,
          matchedCount: importedStudents === job.validRows,
        };

        const [committedJob] = await tx
          .update(importJobs)
          .set({
            status: 'committed',
            approvedByUserId: actor.userId,
            committedAt: new Date(),
            reconciliationSummary,
          })
          .where(eq(importJobs.id, job.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: job.organizationId, schoolId: job.schoolId, campusId: job.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'migration.job.committed',
          entityType: 'import_job',
          entityId: job.id,
          reason: input.approvalNote,
          correlationId,
          diff: reconciliationSummary,
        });

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'migration.job.committed.v1',
          scope: { organizationId: job.organizationId, schoolId: job.schoolId, campusId: job.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: { jobId: job.id, ...reconciliationSummary },
        });

        return committedJob!;
      },
    );
  }

  async rollbackImportJob(
    actor: AuthenticatedActor,
    jobId: string,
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
        const [job] = await tx.select().from(importJobs).where(eq(importJobs.id, jobId)).limit(1);
        if (!job) throw new NotFoundException('Import job not found');
        this.assertScope(actor, job.schoolId, job.campusId);

        if (job.status !== 'committed') {
          throw new ConflictException(`Cannot rollback job in status ${job.status}`);
        }

        const rows = await tx.select().from(importRows).where(eq(importRows.jobId, job.id));
        const studentIds = rows.map((r) => r.createdEntityId).filter((id): id is string => Boolean(id));

        if (studentIds.length > 0) {
          await tx.delete(students).where(inArray(students.id, studentIds));
        }

        await tx
          .update(importRows)
          .set({ status: 'rolled_back', createdEntityId: null })
          .where(eq(importRows.jobId, job.id));

        const [rolledBack] = await tx
          .update(importJobs)
          .set({ status: 'rolled_back', rolledBackAt: new Date() })
          .where(eq(importJobs.id, job.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: job.organizationId, schoolId: job.schoolId, campusId: job.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'migration.job.rolled_back',
          entityType: 'import_job',
          entityId: job.id,
          correlationId,
          diff: { removedStudentsCount: studentIds.length },
        });
        return rolledBack!;
      },
    );
  }

  async previewMerge(
    actor: AuthenticatedActor,
    input: z.infer<typeof PreviewMergeSchema>,
  ) {
    if (input.primaryStudentId === input.secondaryStudentId) {
      throw new BadRequestException('Primary and secondary students must differ');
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
        const [primary] = await tx
          .select()
          .from(students)
          .where(eq(students.id, input.primaryStudentId))
          .limit(1);
        const [secondary] = await tx
          .select()
          .from(students)
          .where(eq(students.id, input.secondaryStudentId))
          .limit(1);
        if (!primary || !secondary) throw new NotFoundException('Student not found');
        if (primary.schoolId !== secondary.schoolId) {
          throw new BadRequestException('Cannot merge students across different schools');
        }

        const [secGuardians, secDocs, secConsents] = await Promise.all([
          tx.select().from(studentGuardians).where(eq(studentGuardians.studentId, secondary.id)),
          tx.select().from(studentDocuments).where(eq(studentDocuments.studentId, secondary.id)),
          tx.select().from(consentRecords).where(eq(consentRecords.studentId, secondary.id)),
        ]);

        return {
          primary,
          secondary,
          diff: {
            guardiansToReassign: secGuardians.length,
            documentsToMove: secDocs.length,
            consentsToMove: secConsents.length,
          },
        };
      },
    );
  }

  async commitMerge(
    actor: AuthenticatedActor,
    input: z.infer<typeof CommitMergeSchema>,
    correlationId: string,
  ) {
    if (input.primaryStudentId === input.secondaryStudentId) {
      throw new BadRequestException('Primary and secondary students must differ');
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
        const [primary] = await tx
          .select()
          .from(students)
          .where(eq(students.id, input.primaryStudentId))
          .limit(1);
        const [secondary] = await tx
          .select()
          .from(students)
          .where(eq(students.id, input.secondaryStudentId))
          .limit(1);
        if (!primary || !secondary) throw new NotFoundException('Student not found');
        this.assertScope(actor, primary.schoolId, primary.campusId);

        if (secondary.status === 'merged') {
          throw new ConflictException('Secondary student is already merged');
        }

        const [secGuardians, secDocs, secConsents, primGuardians] = await Promise.all([
          tx.select().from(studentGuardians).where(eq(studentGuardians.studentId, secondary.id)),
          tx.select().from(studentDocuments).where(eq(studentDocuments.studentId, secondary.id)),
          tx.select().from(consentRecords).where(eq(consentRecords.studentId, secondary.id)),
          tx.select().from(studentGuardians).where(eq(studentGuardians.studentId, primary.id)),
        ]);

        const snapshot = {
          secondaryStatus: secondary.status,
          movedDocumentIds: secDocs.map((d) => d.id),
          movedConsentIds: secConsents.map((c) => c.id),
          movedGuardianIds: [] as string[],
        };

        const existingPrimGuardianIds = new Set(primGuardians.map((g) => g.guardianId));
        for (const sg of secGuardians) {
          if (!existingPrimGuardianIds.has(sg.guardianId)) {
            await tx
              .update(studentGuardians)
              .set({ studentId: primary.id, isPrimary: false })
              .where(eq(studentGuardians.id, sg.id));
            snapshot.movedGuardianIds.push(sg.id);
          }
        }

        if (secDocs.length > 0) {
          await tx
            .update(studentDocuments)
            .set({ studentId: primary.id })
            .where(inArray(studentDocuments.id, snapshot.movedDocumentIds));
        }
        if (secConsents.length > 0) {
          await tx
            .update(consentRecords)
            .set({ studentId: primary.id })
            .where(inArray(consentRecords.id, snapshot.movedConsentIds));
        }

        await tx
          .update(students)
          .set({ status: 'merged', updatedAt: new Date() })
          .where(eq(students.id, secondary.id));

        const [mergeLog] = await tx
          .insert(studentMergeLogs)
          .values({
            organizationId: primary.organizationId,
            schoolId: primary.schoolId,
            campusId: primary.campusId,
            primaryStudentId: primary.id,
            secondaryStudentId: secondary.id,
            reason: input.reason,
            mergeDiff: {
              movedGuardians: snapshot.movedGuardianIds.length,
              movedDocuments: snapshot.movedDocumentIds.length,
              movedConsents: snapshot.movedConsentIds.length,
            },
            preMergeSnapshot: snapshot,
            status: 'committed',
            mergedByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: primary.organizationId, schoolId: primary.schoolId, campusId: primary.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.merge.committed',
          entityType: 'student_merge_log',
          entityId: mergeLog!.id,
          reason: input.reason,
          correlationId,
          diff: mergeLog!.mergeDiff,
        });
        return mergeLog!;
      },
    );
  }

  async rollbackMerge(
    actor: AuthenticatedActor,
    mergeId: string,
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
        const [logRow] = await tx
          .select()
          .from(studentMergeLogs)
          .where(eq(studentMergeLogs.id, mergeId))
          .limit(1);
        if (!logRow) throw new NotFoundException('Merge log not found');
        this.assertScope(actor, logRow.schoolId, logRow.campusId);

        if (logRow.status !== 'committed') {
          throw new ConflictException(`Merge is already ${logRow.status}`);
        }

        const snap = logRow.preMergeSnapshot as {
          secondaryStatus?: string;
          movedDocumentIds?: string[];
          movedConsentIds?: string[];
          movedGuardianIds?: string[];
        };

        await tx
          .update(students)
          .set({ status: snap.secondaryStatus ?? 'active', updatedAt: new Date() })
          .where(eq(students.id, logRow.secondaryStudentId));

        if (snap.movedGuardianIds && snap.movedGuardianIds.length > 0) {
          await tx
            .update(studentGuardians)
            .set({ studentId: logRow.secondaryStudentId })
            .where(inArray(studentGuardians.id, snap.movedGuardianIds));
        }
        if (snap.movedDocumentIds && snap.movedDocumentIds.length > 0) {
          await tx
            .update(studentDocuments)
            .set({ studentId: logRow.secondaryStudentId })
            .where(inArray(studentDocuments.id, snap.movedDocumentIds));
        }
        if (snap.movedConsentIds && snap.movedConsentIds.length > 0) {
          await tx
            .update(consentRecords)
            .set({ studentId: logRow.secondaryStudentId })
            .where(inArray(consentRecords.id, snap.movedConsentIds));
        }

        const [rolled] = await tx
          .update(studentMergeLogs)
          .set({
            status: 'rolled_back',
            rolledBackByUserId: actor.userId,
            rolledBackAt: new Date(),
          })
          .where(eq(studentMergeLogs.id, logRow.id))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: logRow.organizationId, schoolId: logRow.schoolId, campusId: logRow.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'students.merge.rolled_back',
          entityType: 'student_merge_log',
          entityId: logRow.id,
          correlationId,
          diff: { secondaryStudentId: logRow.secondaryStudentId },
        });
        return rolled!;
      },
    );
  }

  async runDataQualityScan(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [studentList, identList, openDups, failedJobs] = await Promise.all([
          tx.select().from(students).where(eq(students.status, 'active')),
          tx.select().from(studentIdentifiers),
          tx.select().from(duplicateCandidates).where(eq(duplicateCandidates.status, 'open')),
          tx.select().from(importJobs).where(eq(importJobs.status, 'dry_run_failed')),
        ]);

        const stuWithApaar = new Set(
          identList.filter((i) => i.identifierType === 'apaar_id').map((i) => i.studentId),
        );
        const missingApaarCount = studentList.filter((s) => !stuWithApaar.has(s.id)).length;
        const missingGuardianCount = studentList.filter((s) => !s.primaryGuardianId).length;

        return {
          totalActiveStudents: studentList.length,
          issues: {
            missingApaarIdentifier: missingApaarCount,
            missingPrimaryGuardian: missingGuardianCount,
            openDuplicateCandidates: openDups.length,
            failedMigrationDryRuns: failedJobs.length,
          },
        };
      },
    );
  }

  async createTenantExport(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateTenantExportSchema>,
    correlationId: string,
  ) {
    if (input.schoolId) this.assertScope(actor, input.schoolId);

    // Note: Intentionally allowed even if subscription is suspended (WFL-019 data exit right!)
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [orgRows, schoolRows, campusRows, stuRows, guardRows, consentRows, certRows, audRows] =
          await Promise.all([
            tx.select().from(organizations),
            tx.select().from(schools),
            tx.select().from(campuses),
            tx.select().from(students),
            tx.select().from(guardians),
            tx.select().from(consentRecords),
            tx.select().from(studentCertificates),
            tx.select().from(auditEvents).orderBy(desc(auditEvents.occurredAt)).limit(500),
          ]);

        const headers = ['admissionNumber', 'firstName', 'lastName', 'dob', 'status'];
        const stuRecords = stuRows.map((s) => ({
          admissionNumber: s.admissionNumber,
          firstName: s.firstName,
          lastName: s.lastName,
          dob: s.dob,
          status: s.status,
        }));

        const payloadJson: Record<string, unknown> =
          input.format === 'csv'
            ? { csv: buildCsvString(headers, stuRecords) }
            : input.format === 'xlsx'
              ? { xlsxBase64: buildXlsxBase64(headers, stuRecords) }
              : {
                  organization: orgRows[0] ?? null,
                  schools: schoolRows,
                  campuses: campusRows,
                  students: stuRows,
                  guardians: guardRows,
                  consentRecords: consentRows,
                  certificates: certRows,
                  auditTrailCount: audRows.length,
                };

        const checksumSha256 = createHash('sha256')
          .update(JSON.stringify(payloadJson))
          .digest('hex');

        const recordCounts = {
          schools: schoolRows.length,
          campuses: campusRows.length,
          students: stuRows.length,
          guardians: guardRows.length,
          consents: consentRows.length,
          certificates: certRows.length,
          auditEvents: audRows.length,
        };

        const [created] = await tx
          .insert(tenantExportJobs)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId ?? actor.scope.schoolId ?? null,
            requestedByUserId: actor.userId,
            exportScope: input.exportScope,
            format: input.format,
            status: 'completed',
            checksumSha256,
            recordCounts,
            payloadJson,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId ?? actor.scope.schoolId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'tenant.export.completed',
          entityType: 'tenant_export_job',
          entityId: created!.id,
          correlationId,
          diff: { exportScope: input.exportScope, format: input.format, checksumSha256 },
        });

        return created!;
      },
    );
  }
}
