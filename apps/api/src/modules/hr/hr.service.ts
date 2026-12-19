import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  type CompleteOnboardingSchema,
  type CreateDepartmentSchema,
  type CreateEmployeeSchema,
  type CreateExpenseClaimSchema,
  type CreateLeaveTypeSchema,
  type ProcessStaffExitSchema,
  type RecordCpdOrAppraisalSchema,
  type RecordStaffAttendanceSchema,
  type RequestStaffLeaveSchema,
  type ReviewExpenseClaimSchema,
  type ReviewStaffLeaveSchema,
  type RunPayrollSchema,
  type UpsertSalaryStructureSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import type { CampusOsTransaction } from '../../database/rls.js';
import {
  campuses,
  employees,
  hrDepartments,
  hrLeaveTypes,
  journalEntries,
  journalLines,
  ledgerAccounts,
  memberships,
  payrollRuns,
  payslips,
  salaryStructures,
  schools,
  staffAttendanceLogs,
  staffCpdRecords,
  staffExits,
  staffExpenseClaims,
  staffLeaveRequests,
  staffOnboardingChecklists,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

@Injectable()
export class HrService {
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

  private assertSalaryRole(actor: AuthenticatedActor) {
    const canSeeSalary =
      actor.roleId === 'ROLE-011' ||
      actor.roleId === 'ROLE-010' ||
      actor.permissions.includes('hr:salary:read') ||
      actor.permissions.includes('hr:payroll:run');
    if (!canSeeSalary) {
      throw new ForbiddenException(
        'Salary and payroll data are strictly restricted to HR Manager and Accountant roles',
      );
    }
  }

  private async assertMonthUnlockedForAttendance(
    tx: CampusOsTransaction,
    campusId: string,
    monthKey: string,
  ) {
    const [lockedRun] = await tx
      .select()
      .from(payrollRuns)
      .where(
        and(
          eq(payrollRuns.campusId, campusId),
          eq(payrollRuns.monthKey, monthKey),
          eq(payrollRuns.status, 'finalized_locked'),
        ),
      )
      .limit(1);
    if (lockedRun) {
      throw new ConflictException(
        `Payroll for ${monthKey} is finalized and locked; staff attendance and leave corrections are blocked`,
      );
    }
  }

  private async ensurePayrollLedgerAccount(
    tx: CampusOsTransaction,
    organizationId: string,
    schoolId: string,
    code: string,
    name: string,
    accountType: string,
  ) {
    const [existing] = await tx
      .select()
      .from(ledgerAccounts)
      .where(and(eq(ledgerAccounts.schoolId, schoolId), eq(ledgerAccounts.code, code)))
      .limit(1);
    if (existing) return existing;
    const [created] = await tx
      .insert(ledgerAccounts)
      .values({ organizationId, schoolId, code, name, accountType })
      .returning();
    return created!;
  }

  async getOverview(actor: AuthenticatedActor) {
    const canViewSalaries =
      actor.permissions.includes('hr:salary:read') || actor.permissions.includes('hr:payroll:run');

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
          deptList,
          empList,
          onboardList,
          attList,
          leaveTypeList,
          leaveReqList,
          claimList,
          cpdList,
          exitList,
          salList,
          runList,
          slipList,
        ] = await Promise.all([
          tx.select().from(schools).orderBy(asc(schools.name)),
          tx.select().from(campuses).orderBy(asc(campuses.name)),
          tx.select().from(hrDepartments).orderBy(asc(hrDepartments.code)),
          tx.select().from(employees).orderBy(asc(employees.employeeCode)),
          tx.select().from(staffOnboardingChecklists),
          tx.select().from(staffAttendanceLogs).orderBy(desc(staffAttendanceLogs.attendanceDate)),
          tx.select().from(hrLeaveTypes).orderBy(asc(hrLeaveTypes.code)),
          tx.select().from(staffLeaveRequests).orderBy(desc(staffLeaveRequests.createdAt)),
          tx.select().from(staffExpenseClaims).orderBy(desc(staffExpenseClaims.createdAt)),
          tx.select().from(staffCpdRecords).orderBy(desc(staffCpdRecords.completedDate)),
          tx.select().from(staffExits).orderBy(desc(staffExits.createdAt)),
          canViewSalaries ? tx.select().from(salaryStructures) : Promise.resolve([]),
          canViewSalaries ? tx.select().from(payrollRuns).orderBy(desc(payrollRuns.monthKey)) : Promise.resolve([]),
          canViewSalaries ? tx.select().from(payslips).orderBy(desc(payslips.createdAt)) : Promise.resolve([]),
        ]);

        return {
          schools: schoolList,
          campuses: campusList,
          departments: deptList,
          employees: empList,
          onboarding: onboardList,
          attendanceLogs: attList,
          leaveTypes: leaveTypeList,
          leaveRequests: leaveReqList,
          expenseClaims: claimList,
          cpdRecords: cpdList,
          exits: exitList,
          salaryAccessRestricted: !canViewSalaries,
          salaryStructures: salList,
          payrollRuns: runList,
          payslips: slipList,
        };
      },
    );
  }

  async createDepartment(actor: AuthenticatedActor, input: z.infer<typeof CreateDepartmentSchema>) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [created] = await tx
          .insert(hrDepartments)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            code: input.code,
            name: input.name,
          })
          .returning();
        return created!;
      },
    );
  }

  async createEmployee(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateEmployeeSchema>,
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
        const [emp] = await tx
          .insert(employees)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            departmentId: input.departmentId ?? null,
            userId: input.userId ?? null,
            employeeCode: input.employeeCode,
            fullName: input.fullName,
            designation: input.designation,
            contractType: input.contractType,
            joiningDate: input.joiningDate,
            pfUan: input.pfUan ?? null,
            esiNumber: input.esiNumber ?? null,
            status: 'onboarding',
          })
          .returning();

        await tx.insert(staffOnboardingChecklists).values({
          organizationId: actor.scope.organizationId!,
          schoolId: input.schoolId,
          employeeId: emp!.id,
        });

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId!, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'hr.employee.created',
          entityType: 'employee',
          entityId: emp!.id,
          correlationId,
          diff: { employeeCode: emp!.employeeCode },
        });
        return emp!;
      },
    );
  }

  async completeOnboarding(
    actor: AuthenticatedActor,
    employeeId: string,
    input: z.infer<typeof CompleteOnboardingSchema>,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [emp] = await tx.select().from(employees).where(eq(employees.id, employeeId)).limit(1);
        if (!emp) throw new NotFoundException('Employee not found');
        this.assertScope(actor, emp.schoolId, emp.campusId);

        const completed =
          input.policeVerificationStatus === 'verified' &&
          input.pocsoDeclarationSigned &&
          input.documentsVerified;

        const [checklist] = await tx
          .insert(staffOnboardingChecklists)
          .values({
            organizationId: emp.organizationId,
            schoolId: emp.schoolId,
            employeeId: emp.id,
            policeVerificationStatus: input.policeVerificationStatus,
            pocsoDeclarationSigned: input.pocsoDeclarationSigned,
            documentsVerified: input.documentsVerified,
            completedByUserId: completed ? actor.userId : null,
            completedAt: completed ? new Date() : null,
          })
          .onConflictDoUpdate({
            target: [staffOnboardingChecklists.employeeId],
            set: {
              policeVerificationStatus: input.policeVerificationStatus,
              pocsoDeclarationSigned: input.pocsoDeclarationSigned,
              documentsVerified: input.documentsVerified,
              completedByUserId: completed ? actor.userId : null,
              completedAt: completed ? new Date() : null,
            },
          })
          .returning();

        if (completed && emp.status === 'onboarding') {
          await tx.update(employees).set({ status: 'active' }).where(eq(employees.id, emp.id));
        }
        return checklist!;
      },
    );
  }

  async recordStaffAttendance(
    actor: AuthenticatedActor,
    input: z.infer<typeof RecordStaffAttendanceSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);
    const monthKey = input.attendanceDate.slice(0, 7);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        await this.assertMonthUnlockedForAttendance(tx, input.campusId, monthKey);
        const [saved] = await tx
          .insert(staffAttendanceLogs)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            employeeId: input.employeeId,
            attendanceDate: input.attendanceDate,
            monthKey,
            status: input.status,
            source: input.source,
            correctedByUserId: actor.userId,
            correctionReason: input.correctionReason ?? null,
          })
          .onConflictDoUpdate({
            target: [staffAttendanceLogs.employeeId, staffAttendanceLogs.attendanceDate],
            set: {
              status: input.status,
              source: input.source,
              correctedByUserId: actor.userId,
              correctionReason: input.correctionReason ?? null,
              updatedAt: new Date(),
            },
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId!, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'hr.attendance.recorded',
          entityType: 'staff_attendance_log',
          entityId: saved!.id,
          correlationId,
          diff: { status: input.status, date: input.attendanceDate },
        });
        return saved!;
      },
    );
  }

  async createLeaveType(actor: AuthenticatedActor, input: z.infer<typeof CreateLeaveTypeSchema>) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [saved] = await tx
          .insert(hrLeaveTypes)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            code: input.code,
            name: input.name,
            annualQuotaDays: input.annualQuotaDays,
            isPaid: input.isPaid,
          })
          .returning();
        return saved!;
      },
    );
  }

  async requestLeave(actor: AuthenticatedActor, input: z.infer<typeof RequestStaffLeaveSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [emp] = await tx.select().from(employees).where(eq(employees.id, input.employeeId)).limit(1);
        if (!emp) throw new NotFoundException('Employee not found');
        if (actor.roleId === 'ROLE-012' && emp.userId !== actor.userId) {
          throw new ForbiddenException('Teacher can only apply leave for own employee record');
        }
        const monthKey = input.fromDate.slice(0, 7);
        await this.assertMonthUnlockedForAttendance(tx, emp.campusId, monthKey);
        const [created] = await tx
          .insert(staffLeaveRequests)
          .values({
            organizationId: emp.organizationId,
            schoolId: emp.schoolId,
            campusId: emp.campusId,
            employeeId: emp.id,
            leaveTypeId: input.leaveTypeId,
            fromDate: input.fromDate,
            toDate: input.toDate,
            daysCount: input.daysCount,
            monthKey,
            reason: input.reason,
          })
          .returning();
        return created!;
      },
    );
  }

  async reviewLeave(
    actor: AuthenticatedActor,
    leaveId: string,
    input: z.infer<typeof ReviewStaffLeaveSchema>,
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
          .from(staffLeaveRequests)
          .where(eq(staffLeaveRequests.id, leaveId))
          .limit(1);
        if (!reqRow) throw new NotFoundException('Leave request not found');
        this.assertScope(actor, reqRow.schoolId, reqRow.campusId);
        await this.assertMonthUnlockedForAttendance(tx, reqRow.campusId, reqRow.monthKey);

        const [updated] = await tx
          .update(staffLeaveRequests)
          .set({
            status: input.decision,
            reviewedByUserId: actor.userId,
            reviewedAt: new Date(),
          })
          .where(eq(staffLeaveRequests.id, leaveId))
          .returning();
        if (input.decision === 'approved' && updated) {
          await this.auditOutbox.enqueueOutboxEvent(tx, {
            eventType: 'hr.leave.approved.v1',
            scope: {
              organizationId: updated.organizationId,
              schoolId: updated.schoolId,
              campusId: updated.campusId,
            },
            actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
            correlationId: 'corr-hr-leave',
            payload: {
              leaveRequestId: updated.id,
              employeeId: updated.employeeId,
              daysCount: updated.daysCount,
            },
          });
        }
        return updated!;
      },
    );
  }

  async upsertSalaryStructure(
    actor: AuthenticatedActor,
    input: z.infer<typeof UpsertSalaryStructureSchema>,
    correlationId: string,
  ) {
    this.assertSalaryRole(actor);
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [saved] = await tx
          .insert(salaryStructures)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            employeeId: input.employeeId,
            basicPaise: input.basicPaise,
            hraPaise: input.hraPaise,
            allowancesPaise: input.allowancesPaise,
            pfEmployeePaise: input.pfEmployeePaise,
            pfEmployerPaise: input.pfEmployerPaise,
            esiPaise: input.esiPaise,
            professionalTaxPaise: input.professionalTaxPaise,
            tdsPaise: input.tdsPaise,
          })
          .onConflictDoUpdate({
            target: [salaryStructures.employeeId],
            set: {
              basicPaise: input.basicPaise,
              hraPaise: input.hraPaise,
              allowancesPaise: input.allowancesPaise,
              pfEmployeePaise: input.pfEmployeePaise,
              pfEmployerPaise: input.pfEmployerPaise,
              esiPaise: input.esiPaise,
              professionalTaxPaise: input.professionalTaxPaise,
              tdsPaise: input.tdsPaise,
              updatedAt: new Date(),
            },
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId!, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'hr.salary_structure.saved',
          entityType: 'salary_structure',
          entityId: saved!.id,
          correlationId,
          diff: { employeeId: input.employeeId },
        });
        return saved!;
      },
    );
  }

  async listSalaries(actor: AuthenticatedActor) {
    this.assertSalaryRole(actor);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => tx.select().from(salaryStructures),
    );
  }

  async listPayrollRuns(actor: AuthenticatedActor) {
    this.assertSalaryRole(actor);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [runs, slips] = await Promise.all([
          tx.select().from(payrollRuns).orderBy(desc(payrollRuns.monthKey)),
          tx.select().from(payslips).orderBy(desc(payslips.createdAt)),
        ]);
        return { runs, payslips: slips };
      },
    );
  }

  async runPayroll(
    actor: AuthenticatedActor,
    input: z.infer<typeof RunPayrollSchema>,
    correlationId: string,
  ) {
    this.assertSalaryRole(actor);
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [existingRun] = await tx
          .select()
          .from(payrollRuns)
          .where(and(eq(payrollRuns.campusId, input.campusId), eq(payrollRuns.monthKey, input.monthKey)))
          .for('update')
          .limit(1);
        if (existingRun && existingRun.status === 'finalized_locked') {
          const slips = await tx
            .select()
            .from(payslips)
            .where(eq(payslips.payrollRunId, existingRun.id));
          return { idempotentReplay: true, run: existingRun, payslips: slips };
        }

        const [campusEmps, campusSalaries, monthAtt, approvedClaims, unpaidLeaves] = await Promise.all([
          tx
            .select()
            .from(employees)
            .where(and(eq(employees.campusId, input.campusId), eq(employees.status, 'active'))),
          tx.select().from(salaryStructures).where(eq(salaryStructures.campusId, input.campusId)),
          tx
            .select()
            .from(staffAttendanceLogs)
            .where(
              and(
                eq(staffAttendanceLogs.campusId, input.campusId),
                eq(staffAttendanceLogs.monthKey, input.monthKey),
              ),
            ),
          tx
            .select()
            .from(staffExpenseClaims)
            .where(
              and(
                eq(staffExpenseClaims.campusId, input.campusId),
                eq(staffExpenseClaims.monthKey, input.monthKey),
                eq(staffExpenseClaims.status, 'approved'),
              ),
            ),
          tx
            .select({
              employeeId: staffLeaveRequests.employeeId,
              daysCount: staffLeaveRequests.daysCount,
              isPaid: hrLeaveTypes.isPaid,
            })
            .from(staffLeaveRequests)
            .innerJoin(hrLeaveTypes, eq(staffLeaveRequests.leaveTypeId, hrLeaveTypes.id))
            .where(
              and(
                eq(staffLeaveRequests.campusId, input.campusId),
                eq(staffLeaveRequests.monthKey, input.monthKey),
                eq(staffLeaveRequests.status, 'approved'),
              ),
            ),
        ]);

        const salaryByEmp = new Map(campusSalaries.map((s) => [s.employeeId, s]));
        if (!salaryByEmp.size) {
          throw new BadRequestException('No salary structures configured for active campus staff');
        }

        const runStatus = input.finalizeLock ? 'finalized_locked' : 'draft';
        const [run] = await tx
          .insert(payrollRuns)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            monthKey: input.monthKey,
            status: runStatus,
            finalizedByUserId: input.finalizeLock ? actor.userId : null,
            finalizedAt: input.finalizeLock ? new Date() : null,
          })
          .returning();

        let totalGross = 0;
        let totalDeductions = 0;
        let totalNet = 0;
        let totalEmployerPf = 0;
        let totalClaims = 0;
        const generatedSlips = [];

        for (const emp of campusEmps) {
          const sal = salaryByEmp.get(emp.id);
          if (!sal) continue;

          const absentDays = monthAtt.filter(
            (a) => a.employeeId === emp.id && a.status === 'absent',
          ).length;
          const unpaidLeaveDays = unpaidLeaves
            .filter((l) => l.employeeId === emp.id && !l.isPaid)
            .reduce((sum, l) => sum + l.daysCount, 0);
          const lopDays = absentDays + unpaidLeaveDays;

          const baseGross = sal.basicPaise + sal.hraPaise + sal.allowancesPaise;
          const lopDeductionPaise = Math.round((baseGross * lopDays) / 30);
          const earnedGross = Math.max(0, baseGross - lopDeductionPaise);
          const empClaims = approvedClaims
            .filter((c) => c.employeeId === emp.id)
            .reduce((sum, c) => sum + c.amountPaise, 0);
          const statutoryDeductions =
            sal.pfEmployeePaise + sal.esiPaise + sal.professionalTaxPaise + sal.tdsPaise;
          const netPayable = Math.max(0, earnedGross + empClaims - statutoryDeductions);

          totalGross += earnedGross;
          totalClaims += empClaims;
          totalDeductions += statutoryDeductions;
          totalEmployerPf += sal.pfEmployerPaise;
          totalNet += netPayable;

          const [slip] = await tx
            .insert(payslips)
            .values({
              organizationId: actor.scope.organizationId!,
              schoolId: input.schoolId,
              campusId: input.campusId,
              payrollRunId: run!.id,
              employeeId: emp.id,
              monthKey: input.monthKey,
              lopDays,
              grossPaise: baseGross,
              claimsReimbursementPaise: empClaims,
              pfDeductionPaise: sal.pfEmployeePaise,
              esiDeductionPaise: sal.esiPaise,
              ptDeductionPaise: sal.professionalTaxPaise,
              tdsDeductionPaise: sal.tdsPaise,
              lopDeductionPaise,
              netPayablePaise: netPayable,
              breakdownJson: {
                basicPaise: sal.basicPaise,
                hraPaise: sal.hraPaise,
                allowancesPaise: sal.allowancesPaise,
                pfEmployerPaise: sal.pfEmployerPaise,
                earnedGrossPaise: earnedGross,
              },
            })
            .returning();
          generatedSlips.push(slip!);
        }

        let journalId: string | null = null;
        if (input.finalizeLock && generatedSlips.length > 0) {
          for (const claim of approvedClaims) {
            await tx
              .update(staffExpenseClaims)
              .set({ status: 'settled_in_payroll', payrollRunId: run!.id })
              .where(eq(staffExpenseClaims.id, claim.id));
          }

          const [expAcct, salPayAcct, statPayAcct] = await Promise.all([
            this.ensurePayrollLedgerAccount(
              tx,
              actor.scope.organizationId!,
              input.schoolId,
              '5200',
              'Staff Payroll & Benefits Expense',
              'expense',
            ),
            this.ensurePayrollLedgerAccount(
              tx,
              actor.scope.organizationId!,
              input.schoolId,
              '2200',
              'Salaries & Claims Payable',
              'liability',
            ),
            this.ensurePayrollLedgerAccount(
              tx,
              actor.scope.organizationId!,
              input.schoolId,
              '2210',
              'Statutory PF/ESI/PT/TDS Payable',
              'liability',
            ),
          ]);

          const totalDebit = totalGross + totalClaims + totalEmployerPf;
          const totalStatPayable = totalDeductions + totalEmployerPf;
          const [je] = await tx
            .insert(journalEntries)
            .values({
              organizationId: actor.scope.organizationId!,
              schoolId: input.schoolId,
              campusId: input.campusId,
              voucherNumber: `PAY-${input.monthKey}-${randomBytes(3).toString('hex').toUpperCase()}`,
              entryDate: new Date().toISOString().slice(0, 10),
              sourceType: 'expense',
              sourceId: run!.id,
              narration: `Monthly payroll settlement for ${input.monthKey}`,
              totalDebitPaise: totalDebit,
              totalCreditPaise: totalNet + totalStatPayable,
              postedByUserId: actor.userId,
            })
            .returning();

          await tx.insert(journalLines).values([
            {
              organizationId: actor.scope.organizationId!,
              schoolId: input.schoolId,
              campusId: input.campusId,
              journalEntryId: je!.id,
              accountId: expAcct.id,
              debitPaise: totalDebit,
              creditPaise: 0,
            },
            {
              organizationId: actor.scope.organizationId!,
              schoolId: input.schoolId,
              campusId: input.campusId,
              journalEntryId: je!.id,
              accountId: salPayAcct.id,
              debitPaise: 0,
              creditPaise: totalNet,
            },
            {
              organizationId: actor.scope.organizationId!,
              schoolId: input.schoolId,
              campusId: input.campusId,
              journalEntryId: je!.id,
              accountId: statPayAcct.id,
              debitPaise: 0,
              creditPaise: totalStatPayable,
            },
          ]);
          journalId = je!.id;
        }

        const [updatedRun] = await tx
          .update(payrollRuns)
          .set({
            totalGrossPaise: totalGross + totalClaims,
            totalDeductionsPaise: totalDeductions,
            totalNetPaise: totalNet,
            journalEntryId: journalId,
          })
          .where(eq(payrollRuns.id, run!.id))
          .returning();

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'hr.payroll.completed.v1',
          scope: { organizationId: actor.scope.organizationId!, schoolId: input.schoolId, campusId: input.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: {
            payrollRunId: run!.id,
            monthKey: input.monthKey,
            count: generatedSlips.length,
            totalNetPaise: totalNet,
          },
        });
        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId!, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'hr.payroll.executed',
          entityType: 'payroll_run',
          entityId: run!.id,
          correlationId,
          diff: { monthKey: input.monthKey, count: generatedSlips.length, totalNet },
        });
        return { idempotentReplay: false, run: updatedRun!, payslips: generatedSlips };
      },
    );
  }

  async getMyPayslips(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, userId: actor.userId },
      async (tx) => {
        const myEmp = await tx
          .select()
          .from(employees)
          .where(eq(employees.userId, actor.userId))
          .limit(1);
        if (!myEmp.length) return [];
        return tx
          .select()
          .from(payslips)
          .where(eq(payslips.employeeId, myEmp[0]!.id))
          .orderBy(desc(payslips.monthKey));
      },
    );
  }

  async createClaim(actor: AuthenticatedActor, input: z.infer<typeof CreateExpenseClaimSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [emp] = await tx.select().from(employees).where(eq(employees.id, input.employeeId)).limit(1);
        if (!emp) throw new NotFoundException('Employee not found');
        if (actor.roleId === 'ROLE-012' && emp.userId !== actor.userId) {
          throw new ForbiddenException('Can only submit reimbursement claim for own profile');
        }
        const [created] = await tx
          .insert(staffExpenseClaims)
          .values({
            organizationId: emp.organizationId,
            schoolId: emp.schoolId,
            campusId: emp.campusId,
            employeeId: emp.id,
            claimType: input.claimType,
            amountPaise: input.amountPaise,
            description: input.description,
            monthKey: input.monthKey,
          })
          .returning();
        return created!;
      },
    );
  }

  async reviewClaim(
    actor: AuthenticatedActor,
    claimId: string,
    input: z.infer<typeof ReviewExpenseClaimSchema>,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [claim] = await tx
          .select()
          .from(staffExpenseClaims)
          .where(eq(staffExpenseClaims.id, claimId))
          .limit(1);
        if (!claim) throw new NotFoundException('Expense claim not found');
        this.assertScope(actor, claim.schoolId, claim.campusId);

        const [updated] = await tx
          .update(staffExpenseClaims)
          .set({ status: input.decision, approvedByUserId: actor.userId })
          .where(eq(staffExpenseClaims.id, claimId))
          .returning();
        return updated!;
      },
    );
  }

  async recordCpdOrAppraisal(
    actor: AuthenticatedActor,
    input: z.infer<typeof RecordCpdOrAppraisalSchema>,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [emp] = await tx.select().from(employees).where(eq(employees.id, input.employeeId)).limit(1);
        if (!emp) throw new NotFoundException('Employee not found');
        this.assertScope(actor, emp.schoolId, emp.campusId);
        const [created] = await tx
          .insert(staffCpdRecords)
          .values({
            organizationId: emp.organizationId,
            schoolId: emp.schoolId,
            campusId: emp.campusId,
            employeeId: emp.id,
            recordType: input.recordType,
            title: input.title,
            hoursLogged: input.hoursLogged,
            ratingOrOutcome: input.ratingOrOutcome,
            completedDate: input.completedDate,
            recordedByUserId: actor.userId,
          })
          .returning();
        return created!;
      },
    );
  }

  async processExit(
    actor: AuthenticatedActor,
    input: z.infer<typeof ProcessStaffExitSchema>,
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
        const [emp] = await tx.select().from(employees).where(eq(employees.id, input.employeeId)).limit(1);
        if (!emp) throw new NotFoundException('Employee not found');
        this.assertScope(actor, emp.schoolId, emp.campusId);

        const [sal] = await tx
          .select()
          .from(salaryStructures)
          .where(eq(salaryStructures.employeeId, emp.id))
          .limit(1);
        const baseMonth = sal ? sal.basicPaise + sal.hraPaise + sal.allowancesPaise : 0;
        const finalSettlement = Math.max(
          0,
          baseMonth + input.gratuityOrBonusPaise - input.noticeRecoveryPaise,
        );

        const now = new Date();
        const [exitRow] = await tx
          .insert(staffExits)
          .values({
            organizationId: emp.organizationId,
            schoolId: emp.schoolId,
            campusId: emp.campusId,
            employeeId: emp.id,
            lastWorkingDay: input.lastWorkingDay,
            exitReason: input.exitReason,
            noticeRecoveryPaise: input.noticeRecoveryPaise,
            gratuityOrBonusPaise: input.gratuityOrBonusPaise,
            finalSettlementPaise: finalSettlement,
            accessRevokedAt: emp.userId ? now : null,
            processedByUserId: actor.userId,
          })
          .returning();

        await tx
          .update(employees)
          .set({ status: 'exited', lastWorkingDay: input.lastWorkingDay })
          .where(eq(employees.id, emp.id));

        if (emp.userId) {
          await tx
            .update(memberships)
            .set({ status: 'revoked' })
            .where(and(eq(memberships.userId, emp.userId), eq(memberships.organizationId, emp.organizationId)));
          await tx.execute(sql`SELECT revoke_employee_sessions(${emp.organizationId}, ${emp.userId})`);
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: emp.organizationId, schoolId: emp.schoolId, campusId: emp.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'hr.staff.exited',
          entityType: 'staff_exit',
          entityId: exitRow!.id,
          correlationId,
          diff: { employeeId: emp.id, finalSettlementPaise: finalSettlement, accessRevoked: Boolean(emp.userId) },
        });
        return exitRow!;
      },
    );
  }
}
