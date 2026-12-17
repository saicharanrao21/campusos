# Interaction and Component Specification

Components: AppShell, role navigation, school/campus switcher, command search, page header, KPI strip, filter bar, data table, bulk action bar, stepper wizard, form section, field error summary, upload/dropzone, timeline, status badge, confirmation dialog, side drawer, toast/live region, skeleton, empty state, error recovery panel, offline/sync indicator, chart with data table, accessible date picker.

Rules:
- No inert buttons; every action works or is visibly disabled with reason.
- Table actions require permission; exports are audited.
- Destructive actions show impact, count and recovery options.
- Optimistic updates only when rollback/reconciliation is safe.
- Payment/attendance states are explicit; never imply success before server confirmation.
- Offline mode visibly distinguishes queued, syncing, synced and conflict states.
- Reduced motion disables non-essential animation.
