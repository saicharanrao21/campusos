import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { z } from 'zod';
import type {
  CreateAcademicYearSchema,
  CreateBuildingSchema,
  CreateCurriculumSchema,
  CreateCustomFormSchema,
  CreateDelegationSchema,
  CreateGradeSchema,
  CreateHolidaySchema,
  CreateHouseSchema,
  CreateRoomSchema,
  CreateSectionSchema,
  CreateSubjectSchema,
  CreateTermSchema,
  UpsertCampusPolicySchema,
  UpsertNumberingRuleSchema,
  UpsertSchoolProfileSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq } from 'drizzle-orm';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import {
  academicYears,
  buildings,
  campusPolicies,
  campuses,
  curriculumFrameworks,
  customForms,
  grades,
  holidays,
  houses,
  memberships,
  numberingRules,
  roleDelegations,
  rooms,
  schoolProfiles,
  schools,
  sections,
  subjects,
  terms,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

@Injectable()
export class SchoolSetupService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
  ) {}

  private assertCampusScope(actor: AuthenticatedActor, requestedCampusId: string) {
    if (actor.scope.campusId && actor.scope.campusId !== requestedCampusId) {
      throw new ForbiddenException('Campus-scoped user cannot mutate another campus');
    }
  }

  private assertSchoolScope(actor: AuthenticatedActor, requestedSchoolId: string) {
    if (actor.scope.schoolId && actor.scope.schoolId !== requestedSchoolId) {
      throw new ForbiddenException('School-scoped user cannot mutate another school');
    }
  }

  async getSetupOverview(actor: AuthenticatedActor) {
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
          profiles,
          buildingList,
          roomList,
          yearList,
          termList,
          holidayList,
          gradeList,
          sectionList,
          houseList,
          curricula,
          subjectList,
          forms,
          rules,
          delegations,
          policies,
        ] = await Promise.all([
          tx.select().from(schools).orderBy(asc(schools.code)),
          tx.select().from(campuses).orderBy(asc(campuses.code)),
          tx.select().from(schoolProfiles),
          tx.select().from(buildings).orderBy(asc(buildings.code)),
          tx.select().from(rooms).orderBy(asc(rooms.code)),
          tx.select().from(academicYears).orderBy(desc(academicYears.startDate)),
          tx.select().from(terms).orderBy(asc(terms.startDate)),
          tx.select().from(holidays).orderBy(asc(holidays.holidayDate)),
          tx.select().from(grades).orderBy(asc(grades.sortOrder)),
          tx.select().from(sections).orderBy(asc(sections.name)),
          tx.select().from(houses).orderBy(asc(houses.name)),
          tx.select().from(curriculumFrameworks),
          tx.select().from(subjects).orderBy(asc(subjects.code)),
          tx.select().from(customForms),
          tx.select().from(numberingRules),
          tx.select().from(roleDelegations).orderBy(desc(roleDelegations.createdAt)),
          tx.select().from(campusPolicies),
        ]);

        return {
          schools: schoolList,
          campuses: campusList,
          schoolProfiles: profiles,
          buildings: buildingList,
          rooms: roomList,
          academicYears: yearList,
          terms: termList,
          holidays: holidayList,
          grades: gradeList,
          sections: sectionList,
          houses: houseList,
          curriculumFrameworks: curricula,
          subjects: subjectList,
          customForms: forms,
          numberingRules: rules,
          roleDelegations: delegations,
          campusPolicies: policies,
        };
      },
    );
  }

  async upsertSchoolProfile(
    actor: AuthenticatedActor,
    input: z.infer<typeof UpsertSchoolProfileSchema>,
    correlationId: string,
  ) {
    this.assertSchoolScope(actor, input.schoolId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(schoolProfiles)
          .where(eq(schoolProfiles.schoolId, input.schoolId))
          .limit(1);

        const [saved] = existing
          ? await tx
              .update(schoolProfiles)
              .set({
                udiseCode: input.udiseCode ?? null,
                affiliationNumber: input.affiliationNumber ?? null,
                mediumOfInstruction: input.mediumOfInstruction,
                websiteUrl: input.websiteUrl ?? null,
                addressLine: input.addressLine ?? null,
                updatedAt: new Date(),
              })
              .where(eq(schoolProfiles.id, existing.id))
              .returning()
          : await tx
              .insert(schoolProfiles)
              .values({
                organizationId: actor.scope.organizationId,
                ...input,
              })
              .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'school_setup.profile.upserted',
          entityType: 'school_profile',
          entityId: saved!.id,
          correlationId,
        });
        return saved!;
      },
    );
  }

  async createBuilding(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateBuildingSchema>,
    correlationId: string,
  ) {
    this.assertSchoolScope(actor, input.schoolId);
    this.assertCampusScope(actor, input.campusId);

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
          throw new ForbiddenException('Target campus not found inside authorized scope');
        }

        const code = input.code.trim().toUpperCase();
        const dup = await tx
          .select({ id: buildings.id })
          .from(buildings)
          .where(and(eq(buildings.campusId, input.campusId), eq(buildings.code, code)))
          .limit(1);
        if (dup.length > 0) throw new ConflictException(`Building code ${code} already exists`);

        const [created] = await tx
          .insert(buildings)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            code,
            name: input.name.trim(),
            floors: input.floors,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'school_setup.building.created',
          entityType: 'building',
          entityId: created!.id,
          correlationId,
        });
        return created!;
      },
    );
  }

  async createRoom(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateRoomSchema>,
    correlationId: string,
  ) {
    this.assertSchoolScope(actor, input.schoolId);
    this.assertCampusScope(actor, input.campusId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [building] = await tx
          .select()
          .from(buildings)
          .where(and(eq(buildings.id, input.buildingId), eq(buildings.campusId, input.campusId)))
          .limit(1);
        if (!building) {
          throw new ForbiddenException('Building not found in authorized campus scope');
        }

        const [created] = await tx
          .insert(rooms)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            buildingId: input.buildingId,
            code: input.code.trim().toUpperCase(),
            name: input.name.trim(),
            roomType: input.roomType,
            capacity: input.capacity,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'school_setup.room.created',
          entityType: 'room',
          entityId: created!.id,
          correlationId,
        });
        return created!;
      },
    );
  }

  async createAcademicYear(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateAcademicYearSchema>,
    correlationId: string,
  ) {
    this.assertSchoolScope(actor, input.schoolId);
    if (input.startDate >= input.endDate) {
      throw new BadRequestException('Academic year startDate must precede endDate');
    }

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        if (input.isActive) {
          await tx
            .update(academicYears)
            .set({ isActive: false })
            .where(eq(academicYears.schoolId, input.schoolId));
        }

        const [created] = await tx
          .insert(academicYears)
          .values({
            organizationId: actor.scope.organizationId,
            ...input,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId, schoolId: input.schoolId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'school_setup.academic_year.created',
          entityType: 'academic_year',
          entityId: created!.id,
          correlationId,
        });
        return created!;
      },
    );
  }

  async createTerm(actor: AuthenticatedActor, input: z.infer<typeof CreateTermSchema>) {
    this.assertSchoolScope(actor, input.schoolId);
    if (input.startDate >= input.endDate) {
      throw new BadRequestException('Term startDate must precede endDate');
    }
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [created] = await tx
          .insert(terms)
          .values({ organizationId: actor.scope.organizationId, ...input })
          .returning();
        return created!;
      },
    );
  }

  async createHoliday(actor: AuthenticatedActor, input: z.infer<typeof CreateHolidaySchema>) {
    this.assertSchoolScope(actor, input.schoolId);
    if (input.campusId) this.assertCampusScope(actor, input.campusId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [created] = await tx
          .insert(holidays)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            academicYearId: input.academicYearId,
            campusId: input.campusId ?? actor.scope.campusId ?? null,
            holidayDate: input.holidayDate,
            name: input.name,
            category: input.category,
          })
          .returning();
        return created!;
      },
    );
  }

  async createGrade(actor: AuthenticatedActor, input: z.infer<typeof CreateGradeSchema>) {
    this.assertSchoolScope(actor, input.schoolId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [created] = await tx
          .insert(grades)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            code: input.code.trim().toUpperCase(),
            name: input.name.trim(),
            sortOrder: input.sortOrder,
          })
          .returning();
        return created!;
      },
    );
  }

  async createSection(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateSectionSchema>,
    correlationId: string,
  ) {
    this.assertSchoolScope(actor, input.schoolId);
    this.assertCampusScope(actor, input.campusId);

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
          throw new ForbiddenException('Campus not accessible in current scope');
        }

        const [created] = await tx
          .insert(sections)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
            academicYearId: input.academicYearId,
            gradeId: input.gradeId,
            name: input.name.trim().toUpperCase(),
            capacity: input.capacity,
            roomId: input.roomId ?? null,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'school_setup.section.created',
          entityType: 'section',
          entityId: created!.id,
          correlationId,
        });
        return created!;
      },
    );
  }

  async createHouse(actor: AuthenticatedActor, input: z.infer<typeof CreateHouseSchema>) {
    this.assertSchoolScope(actor, input.schoolId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [created] = await tx
          .insert(houses)
          .values({ organizationId: actor.scope.organizationId, ...input })
          .returning();
        return created!;
      },
    );
  }

  async createCurriculum(actor: AuthenticatedActor, input: z.infer<typeof CreateCurriculumSchema>) {
    this.assertSchoolScope(actor, input.schoolId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [created] = await tx
          .insert(curriculumFrameworks)
          .values({ organizationId: actor.scope.organizationId, ...input })
          .returning();
        return created!;
      },
    );
  }

  async createSubject(actor: AuthenticatedActor, input: z.infer<typeof CreateSubjectSchema>) {
    this.assertSchoolScope(actor, input.schoolId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [created] = await tx
          .insert(subjects)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            curriculumFrameworkId: input.curriculumFrameworkId ?? null,
            code: input.code.trim().toUpperCase(),
            name: input.name.trim(),
            subjectType: input.subjectType,
          })
          .returning();
        return created!;
      },
    );
  }

  async createCustomForm(actor: AuthenticatedActor, input: z.infer<typeof CreateCustomFormSchema>) {
    this.assertSchoolScope(actor, input.schoolId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [created] = await tx
          .insert(customForms)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            moduleKey: input.moduleKey,
            name: input.name,
            fields: input.fields,
          })
          .returning();
        return created!;
      },
    );
  }

  async upsertNumberingRule(
    actor: AuthenticatedActor,
    input: z.infer<typeof UpsertNumberingRuleSchema>,
  ) {
    this.assertSchoolScope(actor, input.schoolId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(numberingRules)
          .where(
            and(
              eq(numberingRules.schoolId, input.schoolId),
              eq(numberingRules.entityKey, input.entityKey),
            ),
          )
          .limit(1);

        const [saved] = existing
          ? await tx
              .update(numberingRules)
              .set({
                prefix: input.prefix,
                padDigits: input.padDigits,
                nextSequence: input.nextSequence,
                updatedAt: new Date(),
              })
              .where(eq(numberingRules.id, existing.id))
              .returning()
          : await tx
              .insert(numberingRules)
              .values({ organizationId: actor.scope.organizationId, ...input })
              .returning();

        const preview = `${saved!.prefix}${String(saved!.nextSequence).padStart(saved!.padDigits, '0')}`;
        return { rule: saved!, preview };
      },
    );
  }

  async createDelegation(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateDelegationSchema>,
    correlationId: string,
  ) {
    // Zero privilege escalation: delegator can only delegate permissions they themselves hold
    for (const perm of input.permissions) {
      if (!actor.permissions.includes(perm as never)) {
        throw new ForbiddenException(`Cannot delegate unheld permission: ${perm}`);
      }
    }

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [targetMembership] = await tx
          .select()
          .from(memberships)
          .where(
            and(
              eq(memberships.userId, input.delegateUserId),
              eq(memberships.organizationId, actor.scope.organizationId),
              eq(memberships.status, 'active'),
            ),
          )
          .limit(1);
        if (!targetMembership) {
          throw new ForbiddenException('Delegate user is not an active member of this organization');
        }

        const [created] = await tx
          .insert(roleDelegations)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId ?? actor.scope.schoolId ?? null,
            campusId: input.campusId ?? actor.scope.campusId ?? null,
            delegatorUserId: actor.userId,
            delegateUserId: input.delegateUserId,
            permissions: input.permissions,
            reason: input.reason,
            expiresAt: new Date(input.expiresAt),
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'school_setup.delegation.granted',
          entityType: 'role_delegation',
          entityId: created!.id,
          reason: input.reason,
          correlationId,
          diff: { delegateUserId: input.delegateUserId, permissions: input.permissions },
        });
        return created!;
      },
    );
  }

  async upsertCampusPolicy(
    actor: AuthenticatedActor,
    input: z.infer<typeof UpsertCampusPolicySchema>,
    correlationId: string,
  ) {
    this.assertSchoolScope(actor, input.schoolId);
    this.assertCampusScope(actor, input.campusId);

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
          throw new ForbiddenException('Target campus not found inside authorized scope');
        }

        const [existing] = await tx
          .select()
          .from(campusPolicies)
          .where(
            and(
              eq(campusPolicies.campusId, input.campusId),
              eq(campusPolicies.policyKey, input.policyKey),
            ),
          )
          .limit(1);

        const [saved] = existing
          ? await tx
              .update(campusPolicies)
              .set({ policyValue: input.policyValue, updatedAt: new Date() })
              .where(eq(campusPolicies.id, existing.id))
              .returning()
          : await tx
              .insert(campusPolicies)
              .values({
                organizationId: actor.scope.organizationId,
                schoolId: input.schoolId,
                campusId: input.campusId,
                policyKey: input.policyKey,
                policyValue: input.policyValue,
              })
              .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: {
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            campusId: input.campusId,
          },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'school_setup.campus_policy.upserted',
          entityType: 'campus_policy',
          entityId: saved!.id,
          correlationId,
          diff: { policyKey: input.policyKey },
        });
        return saved!;
      },
    );
  }
}
