import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { students } from './admissions.js';
import { campuses, schools } from './core.js';

export const libraryBooks = pgTable(
  'library_books',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id')
      .notNull()
      .references(() => campuses.id, { onDelete: 'cascade' }),
    isbn: text('isbn').notNull(),
    title: text('title').notNull(),
    author: text('author').notNull(),
    category: text('category').notNull().default('General'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('library_books_campus_isbn_uq').on(t.campusId, t.isbn)],
);

export const libraryCopies = pgTable(
  'library_copies',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    bookId: uuid('book_id')
      .notNull()
      .references(() => libraryBooks.id, { onDelete: 'cascade' }),
    barcode: text('barcode').notNull(),
    status: text('status').notNull().default('available'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('library_copies_campus_barcode_uq').on(t.campusId, t.barcode)],
);

export const libraryLoans = pgTable('library_loans', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  copyId: uuid('copy_id')
    .notNull()
    .references(() => libraryCopies.id, { onDelete: 'cascade' }),
  borrowerUserId: uuid('borrower_user_id'),
  studentId: uuid('student_id').references(() => students.id, { onDelete: 'set null' }),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('issued'),
  finePaise: integer('fine_paise').notNull().default(0),
  issuedByUserId: uuid('issued_by_user_id').notNull(),
  issuedAt: timestamp('issued_at', { withTimezone: true }).defaultNow().notNull(),
  returnedAt: timestamp('returned_at', { withTimezone: true }),
});

export const hostelRooms = pgTable(
  'hostel_rooms',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id')
      .notNull()
      .references(() => campuses.id, { onDelete: 'cascade' }),
    blockName: text('block_name').notNull(),
    roomNumber: text('room_number').notNull(),
    bedCapacity: integer('bed_capacity').notNull().default(4),
  },
  (t) => [uniqueIndex('hostel_rooms_campus_block_room_uq').on(t.campusId, t.blockName, t.roomNumber)],
);

export const hostelAllocations = pgTable(
  'hostel_allocations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    hostelRoomId: uuid('hostel_room_id')
      .notNull()
      .references(() => hostelRooms.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    bedNumber: text('bed_number').notNull(),
    status: text('status').notNull().default('active'),
    allocatedAt: timestamp('allocated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('hostel_alloc_stu_uq').on(t.studentId)],
);

export const inventoryItems = pgTable(
  'inventory_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id')
      .notNull()
      .references(() => campuses.id, { onDelete: 'cascade' }),
    sku: text('sku').notNull(),
    name: text('name').notNull(),
    unit: text('unit').notNull().default('pcs'),
    qtyOnHand: integer('qty_on_hand').notNull().default(0),
    unitCostPaise: integer('unit_cost_paise').notNull().default(0),
  },
  (t) => [uniqueIndex('inventory_items_campus_sku_uq').on(t.campusId, t.sku)],
);

export const stockMovements = pgTable('stock_movements', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  itemId: uuid('item_id')
    .notNull()
    .references(() => inventoryItems.id, { onDelete: 'cascade' }),
  movementType: text('movement_type').notNull(),
  quantity: integer('quantity').notNull(),
  referenceNote: text('reference_note').notNull(),
  recordedByUserId: uuid('recorded_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const fixedAssets = pgTable(
  'fixed_assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    assetTag: text('asset_tag').notNull(),
    name: text('name').notNull(),
    category: text('category').notNull(),
    purchaseCostPaise: integer('purchase_cost_paise').notNull(),
    locationName: text('location_name').notNull(),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('fixed_assets_campus_tag_uq').on(t.campusId, t.assetTag)],
);

export const frontOfficeLogs = pgTable('front_office_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  logType: text('log_type').notNull(),
  contactName: text('contact_name').notNull(),
  purpose: text('purpose').notNull(),
  loggedByUserId: uuid('logged_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const visitorPasses = pgTable('visitor_passes', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  visitorName: text('visitor_name').notNull(),
  phone: text('phone').notNull(),
  hostName: text('host_name').notNull(),
  purpose: text('purpose').notNull(),
  badgeCode: text('badge_code').notNull(),
  status: text('status').notNull().default('checked_in'),
  checkedInAt: timestamp('checked_in_at', { withTimezone: true }).defaultNow().notNull(),
  checkedOutAt: timestamp('checked_out_at', { withTimezone: true }),
});

export const clinicVisits = pgTable('clinic_visits', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  symptoms: text('symptoms').notNull(),
  medicationOrFirstAid: text('medication_or_first_aid').notNull(),
  parentNotified: boolean('parent_notified').notNull().default(true),
  recordedByNurseUserId: uuid('recorded_by_nurse_user_id').notNull(),
  visitedAt: timestamp('visited_at', { withTimezone: true }).defaultNow().notNull(),
});

export const canteenItems = pgTable('canteen_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  name: text('name').notNull(),
  pricePaise: integer('price_paise').notNull(),
  isAvailable: boolean('is_available').notNull().default(true),
});

export const canteenOrders = pgTable('canteen_orders', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id').notNull(),
  campusId: uuid('campus_id').notNull(),
  studentId: uuid('student_id').references(() => students.id, { onDelete: 'set null' }),
  itemId: uuid('item_id')
    .notNull()
    .references(() => canteenItems.id, { onDelete: 'restrict' }),
  quantity: integer('quantity').notNull(),
  totalPaise: integer('total_paise').notNull(),
  settlementMode: text('settlement_mode').notNull(),
  orderedByUserId: uuid('ordered_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const facilityBookings = pgTable(
  'facility_bookings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    campusId: uuid('campus_id').notNull(),
    facilityName: text('facility_name').notNull(),
    facilityType: text('facility_type').notNull(),
    bookingDate: text('booking_date').notNull(),
    timeSlot: text('time_slot').notNull(),
    safetyChecklistPassed: boolean('safety_checklist_passed').notNull().default(true),
    bookedByUserId: uuid('booked_by_user_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('facility_booking_slot_uq').on(t.campusId, t.facilityName, t.bookingDate, t.timeSlot),
  ],
);

export const alumniEvents = pgTable('alumni_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull(),
  schoolId: uuid('school_id')
    .notNull()
    .references(() => schools.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  eventDate: text('event_date').notNull(),
  cohortLabel: text('cohort_label').notNull().default('All Cohorts'),
  createdByUserId: uuid('created_by_user_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
