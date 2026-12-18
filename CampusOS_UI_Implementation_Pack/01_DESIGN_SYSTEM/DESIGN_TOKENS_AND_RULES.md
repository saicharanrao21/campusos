# CampusOS design system — tokens and rules

## 1. Foundations
Use CSS variables and Flutter ThemeExtensions backed by the same semantic token names. Keep color values centralized; never scatter hex values across pages.

| Token | Suggested value | Usage |
|---|---|---|
| `color.brand.950` | `#101B35` | Sidebar, deep brand |
| `color.brand.900` | `#17264A` | Navigation/header |
| `color.brand.700` | `#2949A6` | Primary actions |
| `color.brand.600` | `#365FE5` | Active/interactive blue |
| `color.brand.100` | `#EAF0FF` | Selected backgrounds |
| `color.canvas` | `#F5F7FB` | App background |
| `color.surface` | `#FFFFFF` | Cards and panels |
| `color.border` | `#E3E8F1` | Dividers and outlines |
| `color.text.primary` | `#172033` | Main text |
| `color.text.secondary` | `#667085` | Supporting text |
| `color.success` | `#159B62` | Positive/success |
| `color.warning` | `#D99118` | Attention |
| `color.danger` | `#D64545` | Critical/error |
| `color.info` | `#2584C7` | Informational |
| `color.violet` | `#8055D9` | Secondary data category |

## 2. Typography
- Primary: Atkinson Hyperlegible; fallback Noto Sans; Noto Sans Telugu/Devanagari for Indic scripts.
- Web: page title 24–28px/600; section 16–18px/600; body 14px/400; metadata 12px/500.
- Mobile: title 22–24sp; body 14–16sp; labels never below 12sp.
- Use tabular numerals for fee amounts, attendance, counts and dates.
- Keep line length comfortable; do not truncate student names or financial references without accessible expansion.

## 3. Layout
- Web sidebar: 232–248px expanded, 72px collapsed; sticky full-height.
- Top bar: 64–72px; school/campus switcher, global search, create action, notifications, help, profile.
- Content max width: fluid; 24px desktop gutters, 16px tablet, 12–16px mobile.
- Card radius: 12–16px; border 1px; shadow subtle and used sparingly.
- Grid: 12-column desktop; 8-column tablet; single-column mobile.
- Touch targets: minimum 44x44 CSS px; target 48px for primary mobile actions.
- Motion: 150–220ms, purposeful only; honor reduced-motion.

## 4. App shell
Desktop:
- Left: logo + product name; role-aware grouped navigation; active item; help/support panel.
- Top: org/school/campus selector, academic year, universal search, create shortcut, notifications, help, avatar.
- Main: breadcrumb, page title, description, actions, tabs, filters, page content.
- Optional right rail only for contextual detail/assistant, never required for core tasks.

## 5. Dashboard
Dashboard must answer: What needs attention now? What is changing? What can I do next?
- Greeting/context banner with school name and academic year.
- KPI cards: students, staff, active classes, today's attendance, fee collection/dues; metrics must be API-derived and permission-filtered.
- Today overview: attendance completion, classes running, pending approvals, fee reminders, transport status, exams/events.
- Charts: fee collection trend, attendance trend, admission funnel; accessible table/data summary fallback.
- Recent activity: audit-safe events, actor and timestamp, no sensitive payload leakage.
- Quick actions: Add student, new admission, collect fee, mark attendance, create exam, send message, generate report, import.
- Dashboard cards adapt to role; teacher/parent/student/driver should never see admin-only financial/PII metrics.

## 6. Data-heavy patterns
- Tables: sticky header, sortable columns, server pagination, filter chips, column chooser, export permission gate, row actions.
- Filters: search, academic year, campus, class/section, status, date range; persist only non-sensitive preferences.
- Forms: labels above fields, inline validation, save draft where appropriate, explicit destructive confirmation.
- Detail pages: summary header, status, key actions, tabs for profile/records/documents/activity.
- Bulk actions: selected count, permission check, preview, confirm, result report; never silently mutate many records.
- Status: text + icon, not color alone.

## 7. States (required for every screen)
- Initial loading/skeleton.
- Empty state with helpful next action.
- Validation errors inline and summarized.
- API failure with retry and trace/reference ID.
- Offline/read-only state with sync indicator where relevant.
- Permission denied state without leaking protected data.
- Partial data state with clear unavailable fields.
- Success confirmation and audit-relevant receipt/reference.
- Destructive action confirmation and reversible path where possible.

## 8. Accessibility and localization
- WCAG 2.2 AA target; keyboard navigation, visible focus, semantic headings, accessible names.
- Contrast 4.5:1 for normal text; 3:1 for large text and UI boundaries.
- Screen-reader labels for charts, icon-only buttons and status chips.
- Respect text scaling; no clipped Telugu/Hindi text.
- Date, currency (INR), number and phone formatting via locale-aware formatters.
- All visible strings from localization resources; no hardcoded strings in feature widgets.
