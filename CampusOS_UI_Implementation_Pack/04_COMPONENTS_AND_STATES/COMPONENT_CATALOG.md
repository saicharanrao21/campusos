# Shared component and interaction catalogue

Implement in the existing `packages/ui` and existing Flutter `campusos_design` package. Reuse rather than fork.

## Shell and navigation
- `AppShell`, `SidebarNav`, `Topbar`, `SchoolContextSwitcher`, `AcademicYearSwitcher`, `GlobalSearch`, `NotificationCenter`, `UserMenu`, `Breadcrumbs`, `PageHeader`, `ModuleTabs`, `MobileBottomNav`.
- Navigation is role-filtered and scope-aware; active state supports deep links and browser history.

## Data display
- `DataTable`, `ResponsiveRecordList`, `FilterBar`, `FilterDrawer`, `SearchInput`, `SortHeader`, `Pagination`, `ColumnVisibilityMenu`, `StatusBadge`, `MetricCard`, `TrendIndicator`, `EmptyState`, `Skeleton`, `ErrorPanel`, `SyncStatus`.
- All tables support keyboard access, loading/empty/error states, server pagination and permission-gated export.

## Forms and actions
- `FormField`, `Select`, `DatePicker`, `MoneyInput`, `PhoneInput`, `FileDropzone`, `SearchableCombobox`, `Stepper`, `ConfirmDialog`, `DestructiveConfirm`, `BulkActionBar`, `Toast`, `InlineValidation`, `SaveDraftIndicator`.
- Avoid modal-on-modal. Long forms use sections or stepper and preserve draft where safe.

## Charts
- `AccessibleChart` with textual summary/table fallback, units, date range and source freshness. No chart may be the only representation of critical information.

## Mobile patterns
- `MobileScaffold`, `BottomNav`, `AppBar`, `OfflineBanner`, `SyncQueueSheet`, `RosterRow`, `LargeAttendanceToggle`, `ChildSwitcher`, `TripStopCard`, `PaymentReceiptCard`.
- Minimum 48dp target for key actions, safe areas, platform back behavior and screen-reader semantics.

## Required interaction states
Every component must define default, hover/focus, pressed, disabled, loading, error, success and permission-denied behavior where applicable. Forms must support validation and server errors. Network-backed actions need idempotent submission behavior where appropriate.
