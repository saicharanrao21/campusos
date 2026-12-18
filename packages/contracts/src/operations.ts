import { z } from 'zod';

export const CreateLibraryBookSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  isbn: z.string().min(4).max(32),
  title: z.string().min(2).max(200),
  author: z.string().min(2).max(160),
  category: z.string().min(2).max(80).default('General'),
  barcodes: z.array(z.string().min(2).max(60)).min(1).max(50),
});

export const IssueLibraryLoanSchema = z.object({
  copyId: z.string().uuid(),
  borrowerUserId: z.string().uuid().optional(),
  studentId: z.string().uuid().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const ReturnLibraryLoanSchema = z.object({
  finePaise: z.number().int().min(0).default(0),
});

export const CreateHostelRoomSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  blockName: z.string().min(1).max(60),
  roomNumber: z.string().min(1).max(32),
  bedCapacity: z.number().int().min(1).max(20).default(4),
});

export const AllocateHostelBedSchema = z.object({
  hostelRoomId: z.string().uuid(),
  studentId: z.string().uuid(),
  bedNumber: z.string().min(1).max(16),
});

export const CreateInventoryItemSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  sku: z.string().min(2).max(40),
  name: z.string().min(2).max(160),
  unit: z.string().min(1).max(24).default('pcs'),
  initialQty: z.number().int().min(0).default(0),
  unitCostPaise: z.number().int().min(0).default(0),
});

export const RecordStockMovementSchema = z.object({
  itemId: z.string().uuid(),
  movementType: z.enum(['grn_in', 'issue_out', 'adjustment']),
  quantity: z.number().int().positive().max(100_000),
  referenceNote: z.string().min(2).max(240),
});

export const RegisterFixedAssetSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  assetTag: z.string().min(2).max(48),
  name: z.string().min(2).max(160),
  category: z.string().min(2).max(80),
  purchaseCostPaise: z.number().int().min(0),
  locationName: z.string().min(2).max(120),
});

export const LogFrontOfficeSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  logType: z.enum(['phone_call', 'appointment', 'parcel']),
  contactName: z.string().min(2).max(120),
  purpose: z.string().min(2).max(240),
});

export const CheckinVisitorSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  visitorName: z.string().min(2).max(120),
  phone: z.string().min(6).max(20),
  hostName: z.string().min(2).max(120),
  purpose: z.string().min(2).max(240),
});

export const RecordClinicVisitSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  studentId: z.string().uuid(),
  symptoms: z.string().min(2).max(600),
  medicationOrFirstAid: z.string().min(2).max(600),
  parentNotified: z.boolean().default(true),
});

export const CreateCanteenItemSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  name: z.string().min(2).max(120),
  pricePaise: z.number().int().positive().max(100_000),
});

export const PlaceCanteenOrderSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  studentId: z.string().uuid().optional(),
  itemId: z.string().uuid(),
  quantity: z.number().int().min(1).max(20).default(1),
  settlementMode: z.enum(['cash', 'upi_direct', 'billed_monthly']).default('upi_direct'),
});

export const CreateFacilityBookingSchema = z.object({
  schoolId: z.string().uuid(),
  campusId: z.string().uuid(),
  facilityName: z.string().min(2).max(120),
  facilityType: z.enum(['science_lab', 'computer_lab', 'auditorium', 'sports_court']),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeSlot: z.string().min(3).max(40),
  safetyChecklistPassed: z.boolean().default(true),
});

export const CreateAlumniEventSchema = z.object({
  schoolId: z.string().uuid(),
  title: z.string().min(2).max(160),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  cohortLabel: z.string().max(80).default('All Cohorts'),
});
