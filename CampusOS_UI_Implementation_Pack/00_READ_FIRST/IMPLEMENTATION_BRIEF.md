# Implementation brief — CampusOS UI completion

## Objective
Bring the existing CampusOS implementation to a unified, polished, accessible, responsive experience across the web ERP and all four Flutter applications. Treat the supplied CampusOS dashboard concept as the visual north star, not as a request to clone its exact sample numbers or school data.

## Non-negotiable architecture constraints
1. Keep the existing Next.js 16 App Router and current route files under `apps/web/src/app/`.
2. Reuse and extend `@campusos/ui` in `packages/ui`; do not create a competing component library.
3. Keep NestJS 12/Fastify API contracts as the source of truth. UI must call existing API clients/contracts.
4. Keep PostgreSQL/Drizzle schema and existing 193-table domain model. No schema changes solely to support decorative UI.
5. Keep four separate Flutter apps: `parent_app`, `student_app`, `teacher_app`, `driver_app`, sharing existing packages.
6. Preserve server-side authorization and 20-role permission model. Hiding a button is not authorization.
7. Preserve tenant/campus/class scope, locale support (English/Telugu/Hindi), offline queue semantics, audit trails and accessibility.
8. Do not rename or delete existing routes, API endpoints, tables, migrations, roles, workflows or ADRs without a documented migration decision and approval.

## Visual direction
- Product feel: premium, calm, trustworthy school operations SaaS.
- Web: deep navy side rail, clean white canvas, light cool-grey page background, white cards, subtle borders, restrained shadows, generous but efficient spacing.
- Primary accent: confident indigo/blue. Secondary accents: green for healthy/success, amber for attention, red only for critical/error, violet for secondary analytics.
- Typography: retain Atkinson Hyperlegible + Noto Sans Indic already specified by architecture; use clear hierarchy and tabular numerals for money/counts.
- Avoid excessive gradients, glassmorphism, tiny labels, oversized empty cards and decorative charts with no operational meaning.
- Desktop-first for admin data work; responsive tablet and mobile web. Native apps must feel purpose-built, not web pages squeezed into phones.

## Required outcomes
- Every current web route gets a consistent page shell, page title, breadcrumbs/context, meaningful primary action, filters, table/list/cards as appropriate, empty/loading/error/permission states.
- All existing sidebar tabs and sub-tabs are reachable and keyboard navigable.
- Each of the four Flutter apps has a role-specific navigation model and complete core flows.
- Every interactive control must either work through the real API or be clearly disabled with an explanation of the missing prerequisite.
- No fabricated metrics, fake payment success, fake delivery status or placeholder student records in production.
- Design tokens and reusable components must be implemented once and consumed across routes.
- Provide screenshot evidence at desktop 1440px, tablet 768px and mobile 390px for web; native app screenshots for each Flutter target at common Android and iOS sizes.
