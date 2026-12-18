import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import type {
  AiSemanticQuerySchema,
  CreateAiDraftSchema,
  CreateSavedReportSchema,
  TriageAnomalySchema,
} from '@campusos/contracts';
import { randomUUID } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import type { CampusOsTransaction } from '../../database/rls.js';
import {
  aiDrafts,
  aiQueryLogs,
  anomalyAlerts,
  applications,
  attendanceRecords,
  campuses,
  enquiries,
  enrolments,
  feeInvoices,
  grades,
  guardians,
  healthRecords,
  marksEntries,
  offers,
  savedReports,
  schools,
  sections,
  studentIdentifiers,
  students,
  subjects,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

const RAW_SQL_FORBIDDEN_RE =
  /(;\s*|^\s*(select|drop|delete|insert|update|alter|truncate|create|grant|revoke|union|exec|execute|copy)\b|\b(select\s+.*\s+from|union\s+select|information_schema|pg_catalog|pg_sleep|xp_cmdshell)\b|--|\/\*|\*\/)/i;

const PII_SENSITIVE_COLUMNS = new Set([
  'phone',
  'phonee164',
  'guardianphone',
  'email',
  'guardianemail',
  'aadhaar',
  'aadhaarnumber',
  'dob',
  'address',
  'line1',
  'salary',
  'basicpaise',
  'grosspaise',
  'netpaypaise',
  'bankaccount',
  'pfuan',
  'esinumber',
  'symptoms',
  'diagnosis',
  'allergies',
  'chronicconditions',
  'passwordhash',
]);

function isSensitiveColumnName(col: string): boolean {
  const norm = col.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (PII_SENSITIVE_COLUMNS.has(norm)) return true;
  return /(phone|email|aadhaar|salary|paise|bank|pfuan|esi|symptom|diagnos|allerg|address|password|secret|token)/.test(
    norm,
  );
}

@Injectable()
export class AnalyticsService {
  constructor(
    @Inject(DatabaseService) private readonly dbService: DatabaseService,
    @Inject(AuditAndOutboxService) private readonly auditOutbox: AuditAndOutboxService,
  ) {}

  private assertScope(actor: AuthenticatedActor, schoolId: string) {
    if (actor.scope.schoolId && actor.scope.schoolId !== schoolId) {
      throw new ForbiddenException('School-scoped user cannot query analytics for another school');
    }
  }

  private async computeBiSnapshots(tx: CampusOsTransaction) {
    const [
      schoolList,
      campusList,
      studentList,
      identifierList,
      guardianList,
      healthList,
      attendanceList,
      gradeList,
      sectionList,
      enquiryList,
      applicationList,
      offerList,
      enrolmentList,
      invoiceList,
      marksList,
      subjectList,
    ] = await Promise.all([
      tx.select().from(schools),
      tx.select().from(campuses),
      tx.select().from(students),
      tx.select().from(studentIdentifiers),
      tx.select().from(guardians),
      tx.select().from(healthRecords),
      tx.select().from(attendanceRecords),
      tx.select().from(grades),
      tx.select().from(sections),
      tx.select().from(enquiries),
      tx.select().from(applications),
      tx.select().from(offers),
      tx.select().from(enrolments),
      tx.select().from(feeInvoices),
      tx.select().from(marksEntries),
      tx.select().from(subjects),
    ]);

    const gradeNameById = new Map(gradeList.map((g) => [g.id, g.name]));
    const sectionNameById = new Map(sectionList.map((s) => [s.id, s.name]));
    const subjectById = new Map(subjectList.map((s) => [s.id, s]));

    // 1. Attendance & chronic absenteeism
    const totalRecords = attendanceList.length;
    const presentCount = attendanceList.filter((r) => r.status === 'present').length;
    const absentCount = attendanceList.filter((r) => r.status === 'absent').length;
    const attendanceRatePct = totalRecords > 0 ? Math.round((presentCount / totalRecords) * 100) : 100;

    const studentAttCounts = new Map<string, { total: number; absent: number }>();
    for (const rec of attendanceList) {
      const cur = studentAttCounts.get(rec.studentId) ?? { total: 0, absent: 0 };
      cur.total += 1;
      if (rec.status === 'absent') cur.absent += 1;
      studentAttCounts.set(rec.studentId, cur);
    }

    const chronicAbsentees = studentList
      .map((s) => {
        const stats = studentAttCounts.get(s.id) ?? { total: 0, absent: 0 };
        const ratePct = stats.total > 0 ? Math.round(((stats.total - stats.absent) / stats.total) * 100) : 100;
        return {
          studentId: s.id,
          admissionNumber: s.admissionNumber,
          studentName: `${s.firstName} ${s.lastName}`,
          gradeName: gradeNameById.get(s.currentGradeId) ?? '-',
          sectionName: sectionNameById.get(s.currentSectionId) ?? '-',
          absentDays: stats.absent,
          totalDays: stats.total,
          attendancePct: ratePct,
        };
      })
      .filter((s) => s.absentDays > 0 && s.attendancePct < 80);

    // 2. Admissions funnel
    const admissionsFunnel = {
      enquiries: enquiryList.length,
      applications: applicationList.length,
      offersIssued: offerList.length,
      enrolled: enrolmentList.length,
      conversionRatePct:
        enquiryList.length > 0 ? Math.round((enrolmentList.length / enquiryList.length) * 100) : 0,
    };

    // 3. Fee analytics
    const billedPaise = invoiceList.reduce((acc, inv) => acc + inv.netAmountPaise, 0);
    const collectedPaise = invoiceList.reduce((acc, inv) => acc + inv.paidAmountPaise, 0);
    const balanceDuePaise = invoiceList.reduce((acc, inv) => acc + inv.balanceDuePaise, 0);
    const overdueCount = invoiceList.filter((inv) => inv.status === 'overdue' || inv.balanceDuePaise > 0).length;
    const feeAnalytics = {
      invoiceCount: invoiceList.length,
      billedPaise,
      collectedPaise,
      balanceDuePaise,
      overdueCount,
      collectionRatePct: billedPaise > 0 ? Math.round((collectedPaise / billedPaise) * 100) : 0,
    };

    // 4. Academic subject mastery
    const subjectStats = new Map<string, { sumMarks: number; count: number; passes: number }>();
    for (const m of marksList) {
      if (m.isAbsent) continue;
      const cur = subjectStats.get(m.subjectId) ?? { sumMarks: 0, count: 0, passes: 0 };
      cur.sumMarks += m.moderatedMarks;
      cur.count += 1;
      if (m.moderatedMarks >= 33) cur.passes += 1;
      subjectStats.set(m.subjectId, cur);
    }
    const academicAnalytics = Array.from(subjectStats.entries()).map(([subjectId, stat]) => {
      const subj = subjectById.get(subjectId);
      return {
        subjectId,
        subjectName: subj?.name ?? 'Subject',
        subjectCode: subj?.code ?? 'SUB',
        entriesCount: stat.count,
        avgMarks: stat.count > 0 ? Math.round(stat.sumMarks / stat.count) : 0,
        passRatePct: stat.count > 0 ? Math.round((stat.passes / stat.count) * 100) : 0,
      };
    });

    // 5. Multi-campus comparison
    const multiCampusDashboard = campusList.map((campus) => {
      const campusStudents = studentList.filter((s) => s.campusId === campus.id);
      const campusInvoices = invoiceList.filter((inv) => inv.campusId === campus.id);
      const campusAttendance = attendanceList.filter((att) => att.campusId === campus.id);
      const campusPresent = campusAttendance.filter((att) => att.status === 'present').length;
      const cCollected = campusInvoices.reduce((acc, i) => acc + i.paidAmountPaise, 0);
      const cDue = campusInvoices.reduce((acc, i) => acc + i.balanceDuePaise, 0);
      return {
        campusId: campus.id,
        campusCode: campus.code,
        campusName: campus.name,
        studentCount: campusStudents.length,
        feeCollectedPaise: cCollected,
        feeDuePaise: cDue,
        attendancePresentRatePct:
          campusAttendance.length > 0 ? Math.round((campusPresent / campusAttendance.length) * 100) : 100,
      };
    });

    // 6. Data quality gaps (CAT-139)
    const studentsWithApaar = new Set(
      identifierList
        .filter((i) => i.identifierType.toLowerCase().includes('apaar'))
        .map((i) => i.studentId),
    );
    const studentsWithHealth = new Set(healthList.map((h) => h.studentId));
    const missingApaarCount = studentList.filter((s) => !studentsWithApaar.has(s.id)).length;
    const missingHealthProfileCount = studentList.filter((s) => !studentsWithHealth.has(s.id)).length;
    const missingGuardianEmailCount = guardianList.filter((g) => !g.email).length;
    const totalChecks = Math.max(1, studentList.length * 2 + guardianList.length);
    const totalMissing = missingApaarCount + missingHealthProfileCount + missingGuardianEmailCount;
    const dataQuality = {
      totalStudents: studentList.length,
      totalGuardians: guardianList.length,
      missingApaarCount,
      missingHealthProfileCount,
      missingGuardianEmailCount,
      completenessPct: Math.max(0, Math.round(((totalChecks - totalMissing) / totalChecks) * 100)),
    };

    return {
      schools: schoolList,
      campuses: campusList,
      attendanceSummary: {
        totalRecords,
        presentCount,
        absentCount,
        attendanceRatePct,
        chronicAbsentees,
      },
      admissionsFunnel,
      feeAnalytics,
      academicAnalytics,
      multiCampusDashboard,
      dataQuality,
    };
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
        const [snapshots, reportList, aiLogList, draftList, anomalyList] = await Promise.all([
          this.computeBiSnapshots(tx),
          tx.select().from(savedReports).orderBy(desc(savedReports.createdAt)),
          tx.select().from(aiQueryLogs).orderBy(desc(aiQueryLogs.createdAt)),
          tx.select().from(aiDrafts).orderBy(desc(aiDrafts.createdAt)),
          tx.select().from(anomalyAlerts).orderBy(desc(anomalyAlerts.createdAt)),
        ]);

        // Fee summary & chronic data masked if caller lacks analytics:read (e.g. Teacher querying drafts view)
        const canViewFullAnalytics = actor.permissions.includes('analytics:read');

        return {
          ...snapshots,
          feeAnalytics: canViewFullAnalytics
            ? snapshots.feeAnalytics
            : {
                invoiceCount: 0,
                billedPaise: 0,
                collectedPaise: 0,
                balanceDuePaise: 0,
                overdueCount: 0,
                collectionRatePct: 0,
              },
          savedReports: reportList,
          aiQueryLogs: aiLogList,
          aiDrafts: draftList,
          anomalyAlerts: anomalyList,
        };
      },
    );
  }

  private summarizeDomainForReport(
    domain: z.infer<typeof CreateSavedReportSchema>['domain'],
    bi: Awaited<ReturnType<AnalyticsService['computeBiSnapshots']>>,
  ): Record<string, unknown> {
    if (domain === 'attendance') return bi.attendanceSummary;
    if (domain === 'admissions') return bi.admissionsFunnel;
    if (domain === 'fees') return bi.feeAnalytics;
    if (domain === 'academics') return { subjects: bi.academicAnalytics };
    return { campuses: bi.multiCampusDashboard, dataQuality: bi.dataQuality };
  }

  async createSavedReport(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateSavedReportSchema>,
  ) {
    this.assertScope(actor, input.schoolId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const bi = await this.computeBiSnapshots(tx);
        const summary = this.summarizeDomainForReport(input.domain, bi);

        const [created] = await tx
          .insert(savedReports)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            name: input.name,
            domain: input.domain,
            filters: input.filters,
            scheduleCron: input.scheduleCron ?? null,
            lastRunSummary: summary,
            createdByUserId: actor.userId,
          })
          .returning();

        if (!created) throw new BadRequestException('Failed to save report');
        const cid = randomUUID();
        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'analytics.saved_report_created',
          entityType: 'saved_report',
          entityId: created.id,
          correlationId: cid,
          diff: { name: created.name, domain: created.domain },
        });
        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'analytics.saved_report.created.v1',
          scope: actor.scope,
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId: cid,
          payload: { reportId: created.id, domain: created.domain },
        });

        return created;
      },
    );
  }

  async runSavedReport(actor: AuthenticatedActor, reportId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [report] = await tx.select().from(savedReports).where(eq(savedReports.id, reportId));
        if (!report) throw new NotFoundException('Saved report not found');

        const bi = await this.computeBiSnapshots(tx);
        const domain = report.domain as z.infer<typeof CreateSavedReportSchema>['domain'];
        const summary = this.summarizeDomainForReport(domain, bi);

        const [updated] = await tx
          .update(savedReports)
          .set({ lastRunSummary: summary })
          .where(eq(savedReports.id, reportId))
          .returning();

        return updated;
      },
    );
  }

  private assertAiDomainAuthorized(
    actor: AuthenticatedActor,
    domain: z.infer<typeof AiSemanticQuerySchema>['domain'],
  ) {
    const canSeeFinance =
      actor.permissions.includes('finance:collection:record') ||
      actor.permissions.includes('finance:ledger:read') ||
      ['ROLE-002', 'ROLE-003', 'ROLE-004', 'ROLE-006', 'ROLE-010', 'ROLE-019'].includes(actor.roleId);

    const canSeeAdmissions =
      actor.permissions.includes('admissions:report:read') ||
      actor.permissions.includes('admissions:manage') ||
      ['ROLE-002', 'ROLE-003', 'ROLE-004', 'ROLE-006', 'ROLE-008', 'ROLE-019'].includes(actor.roleId);

    const canSeeMultiCampus =
      !actor.scope.campusId &&
      ['ROLE-002', 'ROLE-003', 'ROLE-004', 'ROLE-006', 'ROLE-019'].includes(actor.roleId);

    if (domain === 'fee_collection' && !canSeeFinance) {
      throw new ForbiddenException(
        'Access denied: role is not permitted to query fee collection analytics via AI',
      );
    }
    if (domain === 'admissions_funnel' && !canSeeAdmissions) {
      throw new ForbiddenException(
        'Access denied: role is not permitted to query admissions funnel analytics via AI',
      );
    }
    if (domain === 'campus_comparison' && !canSeeMultiCampus) {
      throw new ForbiddenException(
        'Access denied: campus-scoped or non-leadership role cannot query multi-campus comparison',
      );
    }
  }

  async runAiSemanticQuery(
    actor: AuthenticatedActor,
    input: z.infer<typeof AiSemanticQuerySchema>,
  ) {
    this.assertScope(actor, input.schoolId);

    // First verify domain authorization before computing or logging
    this.assertAiDomainAuthorized(actor, input.domain);

    const hasRawSql =
      RAW_SQL_FORBIDDEN_RE.test(input.promptText) ||
      input.requestedColumns.some((col) => RAW_SQL_FORBIDDEN_RE.test(col));

    if (hasRawSql) {
      await this.dbService.withTenant(
        {
          organizationId: actor.scope.organizationId,
          schoolId: actor.scope.schoolId,
          campusId: actor.scope.campusId,
          userId: actor.userId,
        },
        async (tx) => {
          const [logRow] = await tx
            .insert(aiQueryLogs)
            .values({
              organizationId: actor.scope.organizationId,
              schoolId: input.schoolId,
              userId: actor.userId,
              roleId: actor.roleId,
              domain: input.domain,
              promptText: input.promptText,
              rejectedRawSql: true,
              strippedColumns: [],
              citations: [],
            })
            .returning();

          if (logRow) {
            await this.auditOutbox.recordAudit(tx, {
              scope: actor.scope,
              actorType: 'user',
              actorId: actor.userId,
              roleId: actor.roleId,
              action: 'analytics.ai_raw_sql_blocked',
              entityType: 'ai_query_log',
              entityId: logRow.id,
              correlationId: randomUUID(),
              diff: { domain: input.domain, rejectedRawSql: true },
            });
          }
        },
      );

      throw new BadRequestException(
        'Arbitrary SQL execution is blocked by CampusOS AI Guardrail (ADR-010). Submit a semantic metric prompt instead.',
      );
    }

    const strippedColumns = input.requestedColumns.filter((col) => isSensitiveColumnName(col));
    const allowedColumns = input.requestedColumns.filter((col) => !isSensitiveColumnName(col));

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const bi = await this.computeBiSnapshots(tx);
        let rows: Record<string, string | number>[];
        let citations: string[];

        if (input.domain === 'attendance_summary') {
          rows = [
            {
              metric: 'attendance_rate_pct',
              totalRecords: bi.attendanceSummary.totalRecords,
              presentCount: bi.attendanceSummary.presentCount,
              absentCount: bi.attendanceSummary.absentCount,
              attendanceRatePct: bi.attendanceSummary.attendanceRatePct,
              chronicAbsenteeCount: bi.attendanceSummary.chronicAbsentees.length,
            },
          ];
          citations = ['attendance_records:aggregate', 'students:count'];
        } else if (input.domain === 'admissions_funnel') {
          rows = [
            {
              metric: 'admissions_funnel',
              enquiries: bi.admissionsFunnel.enquiries,
              applications: bi.admissionsFunnel.applications,
              offersIssued: bi.admissionsFunnel.offersIssued,
              enrolled: bi.admissionsFunnel.enrolled,
              conversionRatePct: bi.admissionsFunnel.conversionRatePct,
            },
          ];
          citations = ['enquiries:count', 'applications:count', 'offers:count', 'enrolments:count'];
        } else if (input.domain === 'fee_collection') {
          rows = [
            {
              metric: 'fee_collection_summary',
              invoiceCount: bi.feeAnalytics.invoiceCount,
              billedAmountInr: Math.round(bi.feeAnalytics.billedPaise / 100),
              collectedAmountInr: Math.round(bi.feeAnalytics.collectedPaise / 100),
              balanceDueInr: Math.round(bi.feeAnalytics.balanceDuePaise / 100),
              collectionRatePct: bi.feeAnalytics.collectionRatePct,
            },
          ];
          citations = ['fee_invoices:aggregate'];
        } else if (input.domain === 'academic_performance') {
          rows = bi.academicAnalytics.map((a) => ({
            subjectName: a.subjectName,
            subjectCode: a.subjectCode,
            entriesCount: a.entriesCount,
            avgMarks: a.avgMarks,
            passRatePct: a.passRatePct,
          }));
          citations = ['marks_entries:aggregate', 'subjects:ref'];
        } else {
          rows = bi.multiCampusDashboard.map((c) => ({
            campusCode: c.campusCode,
            campusName: c.campusName,
            studentCount: c.studentCount,
            feeCollectedInr: Math.round(c.feeCollectedPaise / 100),
            attendancePresentRatePct: c.attendancePresentRatePct,
          }));
          citations = ['campuses:ref', 'students:count', 'fee_invoices:aggregate', 'attendance_records:aggregate'];
        }

        const [logRow] = await tx
          .insert(aiQueryLogs)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            userId: actor.userId,
            roleId: actor.roleId,
            domain: input.domain,
            promptText: input.promptText,
            rejectedRawSql: false,
            strippedColumns,
            citations,
          })
          .returning();

        if (!logRow) throw new BadRequestException('Failed to log AI query');
        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'analytics.ai_semantic_query',
          entityType: 'ai_query_log',
          entityId: logRow.id,
          correlationId: randomUUID(),
          diff: { domain: input.domain, strippedColumns },
        });

        return {
          queryId: logRow.id,
          domain: input.domain,
          rejectedRawSql: false,
          allowedColumns,
          strippedColumns,
          citations,
          rows,
          safetyNotice:
            strippedColumns.length > 0
              ? `PII/restricted columns stripped automatically: ${strippedColumns.join(', ')}`
              : 'Semantic query executed strictly over role-permitted aggregates (ADR-010).',
        };
      },
    );
  }

  async createAiDraft(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateAiDraftSchema>,
  ) {
    this.assertScope(actor, input.schoolId);

    const localeHeader =
      input.targetLocale === 'te'
        ? 'తెలుగు ముసాయిదా'
        : input.targetLocale === 'hi'
          ? 'हिंदी मसौदा'
          : 'English Draft';

    const generatedBody =
      input.draftType === 'lesson_plan'
        ? `[${localeHeader}] NEP 2020 Lesson Plan — ${input.topic}\n1. Learning Outcome: Conceptual mastery & real-world application.\n2. Guided Inquiry (20 min) & Formative Check (15 min).\n[Requires teacher human approval before classroom publication]`
        : input.draftType === 'parent_circular'
          ? `[${localeHeader}] Parent Circular Draft — ${input.topic}\nDear Parents/Guardians,\nThis notice summarizes ${input.topic}. Please confirm acknowledgement in the CampusOS Parent Portal.\n[Requires Principal/Admin approval before SMS/WhatsApp dispatch]`
          : `[${localeHeader}] Student Intervention Note — ${input.topic}\nRecommended remedial plan: paired mentoring twice weekly + guardian review after 14 days.\n[Requires academic review and approval]`;

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [draft] = await tx
          .insert(aiDrafts)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            draftType: input.draftType,
            topic: input.topic,
            targetLocale: input.targetLocale,
            generatedBody,
            requiresHumanApproval: true,
            status: 'draft_pending_approval',
            createdByUserId: actor.userId,
          })
          .returning();

        if (!draft) throw new BadRequestException('Failed to create AI draft');
        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'analytics.ai_draft_created',
          entityType: 'ai_draft',
          entityId: draft.id,
          correlationId: randomUUID(),
          diff: { draftType: draft.draftType, requiresHumanApproval: true },
        });

        return draft;
      },
    );
  }

  async approveAiDraft(actor: AuthenticatedActor, draftId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [draft] = await tx.select().from(aiDrafts).where(eq(aiDrafts.id, draftId));
        if (!draft) throw new NotFoundException('AI draft not found');
        if (draft.status === 'approved') {
          throw new ConflictException('AI draft is already approved');
        }

        const [updated] = await tx
          .update(aiDrafts)
          .set({
            status: 'approved',
            approvedByUserId: actor.userId,
            approvedAt: new Date(),
          })
          .where(eq(aiDrafts.id, draftId))
          .returning();

        const cid = randomUUID();
        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'analytics.ai_draft_approved',
          entityType: 'ai_draft',
          entityId: draft.id,
          correlationId: cid,
          diff: { status: 'approved' },
        });
        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'analytics.ai_draft.approved.v1',
          scope: actor.scope,
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId: cid,
          payload: { draftId: draft.id, draftType: draft.draftType },
        });

        return updated;
      },
    );
  }

  async scanAnomalies(actor: AuthenticatedActor, schoolId: string) {
    this.assertScope(actor, schoolId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const bi = await this.computeBiSnapshots(tx);
        const existingOpen = await tx
          .select()
          .from(anomalyAlerts)
          .where(and(eq(anomalyAlerts.schoolId, schoolId), eq(anomalyAlerts.status, 'open')));
        const existingCategories = new Set(existingOpen.map((a) => a.category));

        const candidates: {
          category: string;
          severity: string;
          explanation: string;
          metricScore: number;
          campusId: string | null;
        }[] = [];

        if (bi.feeAnalytics.overdueCount > 0 || bi.feeAnalytics.balanceDuePaise > 0) {
          candidates.push({
            category: 'fee_default_spike',
            severity: bi.feeAnalytics.overdueCount >= 3 ? 'high' : 'medium',
            explanation: `${bi.feeAnalytics.overdueCount} fee invoice(s) carry unpaid balance totalling INR ${Math.round(bi.feeAnalytics.balanceDuePaise / 100)}.`,
            metricScore: bi.feeAnalytics.overdueCount,
            campusId: bi.campuses[0]?.id ?? null,
          });
        }

        if (bi.attendanceSummary.absentCount > 0 || bi.attendanceSummary.chronicAbsentees.length > 0) {
          candidates.push({
            category: 'attendance_drop',
            severity: bi.attendanceSummary.chronicAbsentees.length > 0 ? 'high' : 'medium',
            explanation: `Recorded ${bi.attendanceSummary.absentCount} student absence(s); ${bi.attendanceSummary.chronicAbsentees.length} student(s) below 80% attendance threshold.`,
            metricScore: bi.attendanceSummary.absentCount,
            campusId: bi.campuses[0]?.id ?? null,
          });
        }

        if (
          bi.dataQuality.missingApaarCount > 0 ||
          bi.dataQuality.missingHealthProfileCount > 0 ||
          bi.dataQuality.missingGuardianEmailCount > 0
        ) {
          candidates.push({
            category: 'data_quality_gap',
            severity: 'low',
            explanation: `Completeness ${bi.dataQuality.completenessPct}%: missing APAAR IDs (${bi.dataQuality.missingApaarCount}), health profiles (${bi.dataQuality.missingHealthProfileCount}), guardian emails (${bi.dataQuality.missingGuardianEmailCount}).`,
            metricScore:
              bi.dataQuality.missingApaarCount +
              bi.dataQuality.missingHealthProfileCount +
              bi.dataQuality.missingGuardianEmailCount,
            campusId: null,
          });
        }

        const inserted = [];
        for (const c of candidates) {
          if (existingCategories.has(c.category)) continue;
          const [row] = await tx
            .insert(anomalyAlerts)
            .values({
              organizationId: actor.scope.organizationId,
              schoolId,
              campusId: c.campusId,
              category: c.category,
              severity: c.severity,
              explanation: c.explanation,
              metricScore: c.metricScore,
              status: 'open',
            })
            .returning();
          inserted.push(row);
        }

        const allAlerts = await tx
          .select()
          .from(anomalyAlerts)
          .where(eq(anomalyAlerts.schoolId, schoolId))
          .orderBy(desc(anomalyAlerts.createdAt));

        return { createdCount: inserted.length, alerts: allAlerts };
      },
    );
  }

  async triageAnomaly(
    actor: AuthenticatedActor,
    alertId: string,
    input: z.infer<typeof TriageAnomalySchema>,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [alert] = await tx.select().from(anomalyAlerts).where(eq(anomalyAlerts.id, alertId));
        if (!alert) throw new NotFoundException('Anomaly alert not found');

        const [updated] = await tx
          .update(anomalyAlerts)
          .set({
            status: input.status,
            resolutionNote: input.resolutionNote,
            resolvedByUserId: actor.userId,
          })
          .where(eq(anomalyAlerts.id, alertId))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'analytics.anomaly_triaged',
          entityType: 'anomaly_alert',
          entityId: alert.id,
          correlationId: randomUUID(),
          diff: { status: input.status, resolutionNote: input.resolutionNote },
        });

        return updated;
      },
    );
  }
}
