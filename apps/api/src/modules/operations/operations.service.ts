import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  type AllocateHostelBedSchema,
  type CheckinVisitorSchema,
  type CreateAlumniEventSchema,
  type CreateCanteenItemSchema,
  type CreateFacilityBookingSchema,
  type CreateHostelRoomSchema,
  type CreateInventoryItemSchema,
  type CreateLibraryBookSchema,
  type IssueLibraryLoanSchema,
  type LogFrontOfficeSchema,
  type PlaceCanteenOrderSchema,
  type RecordClinicVisitSchema,
  type RecordStockMovementSchema,
  type RegisterFixedAssetSchema,
  type ReturnLibraryLoanSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import {
  alumniEvents,
  campuses,
  canteenItems,
  canteenOrders,
  clinicVisits,
  facilityBookings,
  fixedAssets,
  frontOfficeLogs,
  hostelAllocations,
  hostelRooms,
  inventoryItems,
  libraryBooks,
  libraryCopies,
  libraryLoans,
  schools,
  stockMovements,
  students,
  visitorPasses,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

@Injectable()
export class OperationsService {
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

  private assertClinicAccess(actor: AuthenticatedActor) {
    const allowed =
      actor.roleId === 'ROLE-016' ||
      actor.roleId === 'ROLE-006' ||
      actor.permissions.includes('operations:clinic:manage') ||
      actor.permissions.includes('students:health:read');
    if (!allowed) {
      throw new ForbiddenException(
        'Confidential nurse clinic records are hidden from teachers and non-medical staff',
      );
    }
  }

  async getOverview(actor: AuthenticatedActor) {
    const canSeeClinic =
      actor.roleId === 'ROLE-016' ||
      actor.roleId === 'ROLE-006' ||
      actor.permissions.includes('operations:clinic:manage') ||
      actor.permissions.includes('students:health:read');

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
          bookList,
          copyList,
          loanList,
          hostelRoomList,
          hostelAllocList,
          itemList,
          assetList,
          frontOfficeList,
          visitorList,
          canteenItemList,
          canteenOrderList,
          bookingList,
          alumniEventList,
          studentList,
          clinicList,
        ] = await Promise.all([
          tx.select().from(schools).orderBy(asc(schools.name)),
          tx.select().from(campuses).orderBy(asc(campuses.name)),
          tx.select().from(libraryBooks).orderBy(asc(libraryBooks.title)),
          tx.select().from(libraryCopies).orderBy(asc(libraryCopies.barcode)),
          tx.select().from(libraryLoans).orderBy(desc(libraryLoans.issuedAt)),
          tx.select().from(hostelRooms).orderBy(asc(hostelRooms.blockName)),
          tx.select().from(hostelAllocations),
          tx.select().from(inventoryItems).orderBy(asc(inventoryItems.sku)),
          tx.select().from(fixedAssets).orderBy(asc(fixedAssets.assetTag)),
          tx.select().from(frontOfficeLogs).orderBy(desc(frontOfficeLogs.createdAt)),
          tx.select().from(visitorPasses).orderBy(desc(visitorPasses.checkedInAt)),
          tx.select().from(canteenItems).orderBy(asc(canteenItems.name)),
          tx.select().from(canteenOrders).orderBy(desc(canteenOrders.createdAt)),
          tx.select().from(facilityBookings).orderBy(desc(facilityBookings.bookingDate)),
          tx.select().from(alumniEvents).orderBy(desc(alumniEvents.eventDate)),
          tx.select().from(students).orderBy(asc(students.firstName)),
          canSeeClinic ? tx.select().from(clinicVisits).orderBy(desc(clinicVisits.visitedAt)) : Promise.resolve([]),
        ]);

        return {
          schools: schoolList,
          campuses: campusList,
          books: bookList,
          copies: copyList,
          loans: loanList,
          hostelRooms: hostelRoomList,
          hostelAllocations: hostelAllocList,
          inventoryItems: itemList,
          fixedAssets: assetList,
          frontOfficeLogs: frontOfficeList,
          visitors: visitorList,
          clinicAccessRestricted: !canSeeClinic,
          clinicVisits: clinicList,
          canteenItems: canteenItemList,
          canteenOrders: canteenOrderList,
          facilityBookings: bookingList,
          alumniEvents: alumniEventList,
          students: studentList.map((s) => ({
            id: s.id,
            admissionNumber: s.admissionNumber,
            fullName: `${s.firstName} ${s.lastName}`.trim(),
          })),
        };
      },
    );
  }

  async createBook(actor: AuthenticatedActor, input: z.infer<typeof CreateLibraryBookSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [book] = await tx
          .insert(libraryBooks)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            isbn: input.isbn,
            title: input.title,
            author: input.author,
            category: input.category,
          })
          .returning();

        const copies = [];
        for (const barcode of input.barcodes) {
          const [copy] = await tx
            .insert(libraryCopies)
            .values({
              organizationId: actor.scope.organizationId!,
              schoolId: input.schoolId,
              campusId: input.campusId,
              bookId: book!.id,
              barcode,
              status: 'available',
            })
            .returning();
          copies.push(copy!);
        }
        return { book: book!, copies };
      },
    );
  }

  async issueBookLoan(
    actor: AuthenticatedActor,
    input: z.infer<typeof IssueLibraryLoanSchema>,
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
        // TST-019: Pessimistic row-level copy lock prevents double-issuing same copy barcode
        const [copy] = await tx
          .select()
          .from(libraryCopies)
          .where(eq(libraryCopies.id, input.copyId))
          .for('update')
          .limit(1);
        if (!copy) throw new NotFoundException('Library book copy not found');
        this.assertScope(actor, copy.schoolId, copy.campusId);
        if (copy.status !== 'available') {
          throw new ConflictException(
            `Library copy ${copy.barcode} is currently ${copy.status} and locked from re-issue`,
          );
        }

        await tx
          .update(libraryCopies)
          .set({ status: 'issued' })
          .where(eq(libraryCopies.id, copy.id));

        const [loan] = await tx
          .insert(libraryLoans)
          .values({
            organizationId: copy.organizationId,
            schoolId: copy.schoolId,
            campusId: copy.campusId,
            copyId: copy.id,
            borrowerUserId: input.borrowerUserId ?? null,
            studentId: input.studentId ?? null,
            dueDate: input.dueDate,
            status: 'issued',
            issuedByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'operations.library.loan_issued.v1',
          scope: { organizationId: copy.organizationId, schoolId: copy.schoolId, campusId: copy.campusId },
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId,
          payload: {
            loanId: loan!.id,
            copyId: copy.id,
            barcode: copy.barcode,
            dueDate: input.dueDate,
          },
        });
        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: copy.organizationId, schoolId: copy.schoolId, campusId: copy.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'operations.library.issued',
          entityType: 'library_loan',
          entityId: loan!.id,
          correlationId,
          diff: { copyId: copy.id, barcode: copy.barcode },
        });
        return loan!;
      },
    );
  }

  async returnBookLoan(
    actor: AuthenticatedActor,
    loanId: string,
    input: z.infer<typeof ReturnLibraryLoanSchema>,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [loan] = await tx.select().from(libraryLoans).where(eq(libraryLoans.id, loanId)).limit(1);
        if (!loan) throw new NotFoundException('Library loan not found');
        this.assertScope(actor, loan.schoolId, loan.campusId);

        const [updated] = await tx
          .update(libraryLoans)
          .set({ status: 'returned', finePaise: input.finePaise, returnedAt: new Date() })
          .where(eq(libraryLoans.id, loanId))
          .returning();
        await tx
          .update(libraryCopies)
          .set({ status: 'available' })
          .where(eq(libraryCopies.id, loan.copyId));
        return updated!;
      },
    );
  }

  async createHostelRoom(actor: AuthenticatedActor, input: z.infer<typeof CreateHostelRoomSchema>) {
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
          .insert(hostelRooms)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            blockName: input.blockName,
            roomNumber: input.roomNumber,
            bedCapacity: input.bedCapacity,
          })
          .returning();
        return created!;
      },
    );
  }

  async allocateHostelBed(actor: AuthenticatedActor, input: z.infer<typeof AllocateHostelBedSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [room] = await tx
          .select()
          .from(hostelRooms)
          .where(eq(hostelRooms.id, input.hostelRoomId))
          .for('update')
          .limit(1);
        if (!room) throw new NotFoundException('Hostel room not found');
        this.assertScope(actor, room.schoolId, room.campusId);

        const occupied = await tx
          .select()
          .from(hostelAllocations)
          .where(and(eq(hostelAllocations.hostelRoomId, room.id), eq(hostelAllocations.status, 'active')));
        if (occupied.length >= room.bedCapacity) {
          throw new ConflictException(`Hostel room ${room.roomNumber} capacity reached`);
        }
        const [created] = await tx
          .insert(hostelAllocations)
          .values({
            organizationId: room.organizationId,
            schoolId: room.schoolId,
            campusId: room.campusId,
            hostelRoomId: room.id,
            studentId: input.studentId,
            bedNumber: input.bedNumber,
          })
          .returning();
        return created!;
      },
    );
  }

  async createInventoryItem(actor: AuthenticatedActor, input: z.infer<typeof CreateInventoryItemSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [item] = await tx
          .insert(inventoryItems)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            sku: input.sku,
            name: input.name,
            unit: input.unit,
            qtyOnHand: input.initialQty,
            unitCostPaise: input.unitCostPaise,
          })
          .returning();
        return item!;
      },
    );
  }

  async recordStockMovement(actor: AuthenticatedActor, input: z.infer<typeof RecordStockMovementSchema>) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [item] = await tx
          .select()
          .from(inventoryItems)
          .where(eq(inventoryItems.id, input.itemId))
          .for('update')
          .limit(1);
        if (!item) throw new NotFoundException('Inventory item not found');
        this.assertScope(actor, item.schoolId, item.campusId);

        const nextQty =
          input.movementType === 'issue_out' ? item.qtyOnHand - input.quantity : item.qtyOnHand + input.quantity;
        if (nextQty < 0) {
          throw new ConflictException(`Insufficient stock for SKU ${item.sku} (${item.qtyOnHand} available)`);
        }

        await tx.update(inventoryItems).set({ qtyOnHand: nextQty }).where(eq(inventoryItems.id, item.id));
        const [mov] = await tx
          .insert(stockMovements)
          .values({
            organizationId: item.organizationId,
            schoolId: item.schoolId,
            campusId: item.campusId,
            itemId: item.id,
            movementType: input.movementType,
            quantity: input.quantity,
            referenceNote: input.referenceNote,
            recordedByUserId: actor.userId,
          })
          .returning();
        return { movement: mov!, qtyOnHand: nextQty };
      },
    );
  }

  async registerFixedAsset(actor: AuthenticatedActor, input: z.infer<typeof RegisterFixedAssetSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [asset] = await tx
          .insert(fixedAssets)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            assetTag: input.assetTag,
            name: input.name,
            category: input.category,
            purchaseCostPaise: input.purchaseCostPaise,
            locationName: input.locationName,
          })
          .returning();
        return asset!;
      },
    );
  }

  async logFrontOffice(actor: AuthenticatedActor, input: z.infer<typeof LogFrontOfficeSchema>) {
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
          .insert(frontOfficeLogs)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            logType: input.logType,
            contactName: input.contactName,
            purpose: input.purpose,
            loggedByUserId: actor.userId,
          })
          .returning();
        return created!;
      },
    );
  }

  async checkinVisitor(actor: AuthenticatedActor, input: z.infer<typeof CheckinVisitorSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const badgeCode = `VIS-${randomBytes(3).toString('hex').toUpperCase()}`;
        const [created] = await tx
          .insert(visitorPasses)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            visitorName: input.visitorName,
            phone: input.phone,
            hostName: input.hostName,
            purpose: input.purpose,
            badgeCode,
          })
          .returning();
        return created!;
      },
    );
  }

  async checkoutVisitor(actor: AuthenticatedActor, visitorId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [updated] = await tx
          .update(visitorPasses)
          .set({ status: 'checked_out', checkedOutAt: new Date() })
          .where(eq(visitorPasses.id, visitorId))
          .returning();
        if (!updated) throw new NotFoundException('Visitor pass not found');
        return updated;
      },
    );
  }

  async recordClinicVisit(
    actor: AuthenticatedActor,
    input: z.infer<typeof RecordClinicVisitSchema>,
    correlationId: string,
  ) {
    this.assertClinicAccess(actor);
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
          .insert(clinicVisits)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            studentId: input.studentId,
            symptoms: input.symptoms,
            medicationOrFirstAid: input.medicationOrFirstAid,
            parentNotified: input.parentNotified,
            recordedByNurseUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId!, schoolId: input.schoolId, campusId: input.campusId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'operations.clinic.visit_recorded',
          entityType: 'clinic_visit',
          entityId: created!.id,
          correlationId,
          diff: { studentId: input.studentId },
        });
        return created!;
      },
    );
  }

  async listClinicVisits(actor: AuthenticatedActor, studentId?: string) {
    this.assertClinicAccess(actor);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) =>
        studentId
          ? tx
              .select()
              .from(clinicVisits)
              .where(eq(clinicVisits.studentId, studentId))
              .orderBy(desc(clinicVisits.visitedAt))
          : tx.select().from(clinicVisits).orderBy(desc(clinicVisits.visitedAt)),
    );
  }

  async createCanteenItem(actor: AuthenticatedActor, input: z.infer<typeof CreateCanteenItemSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [item] = await tx
          .insert(canteenItems)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            name: input.name,
            pricePaise: input.pricePaise,
          })
          .returning();
        return item!;
      },
    );
  }

  async placeCanteenOrder(actor: AuthenticatedActor, input: z.infer<typeof PlaceCanteenOrderSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [item] = await tx.select().from(canteenItems).where(eq(canteenItems.id, input.itemId)).limit(1);
        if (!item) throw new NotFoundException('Canteen item not found');
        const totalPaise = item.pricePaise * input.quantity;
        const [order] = await tx
          .insert(canteenOrders)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            studentId: input.studentId ?? null,
            itemId: item.id,
            quantity: input.quantity,
            totalPaise,
            settlementMode: input.settlementMode,
            orderedByUserId: actor.userId,
          })
          .returning();
        return order!;
      },
    );
  }

  async bookFacility(actor: AuthenticatedActor, input: z.infer<typeof CreateFacilityBookingSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    if (
      (input.facilityType === 'science_lab' || input.facilityType === 'computer_lab') &&
      !input.safetyChecklistPassed
    ) {
      throw new BadRequestException('Lab bookings require safetyChecklistPassed=true');
    }
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(facilityBookings)
          .where(
            and(
              eq(facilityBookings.campusId, input.campusId),
              eq(facilityBookings.facilityName, input.facilityName),
              eq(facilityBookings.bookingDate, input.bookingDate),
              eq(facilityBookings.timeSlot, input.timeSlot),
            ),
          )
          .limit(1);
        if (existing) {
          throw new ConflictException(
            `${input.facilityName} is already booked on ${input.bookingDate} (${input.timeSlot})`,
          );
        }
        const [created] = await tx
          .insert(facilityBookings)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            facilityName: input.facilityName,
            facilityType: input.facilityType,
            bookingDate: input.bookingDate,
            timeSlot: input.timeSlot,
            safetyChecklistPassed: input.safetyChecklistPassed,
            bookedByUserId: actor.userId,
          })
          .returning();
        return created!;
      },
    );
  }

  async createAlumniEvent(actor: AuthenticatedActor, input: z.infer<typeof CreateAlumniEventSchema>) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [created] = await tx
          .insert(alumniEvents)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            title: input.title,
            eventDate: input.eventDate,
            cohortLabel: input.cohortLabel,
            createdByUserId: actor.userId,
          })
          .returning();
        return created!;
      },
    );
  }
}
