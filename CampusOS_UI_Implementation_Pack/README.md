# CampusOS UI Implementation Pack

This package is a UI/UX implementation handoff for the **existing CampusOS repository architecture**. It is not a replacement architecture and it is not the application source code.

## What this pack is for
Use it with the existing repository to bring the web ERP and four Flutter apps to one coherent, production-grade visual and interaction standard. The reference dashboard image establishes the visual direction: premium school SaaS, navy navigation, clear white work surfaces, restrained green/blue/violet accents, high information density without clutter.

## Existing architecture preserved
- Next.js 16 App Router web ERP (`apps/web`)
- Shared TypeScript UI package (`packages/ui`, `@campusos/ui`)
- NestJS 12 + Fastify 5 modular monolith (`apps/api`)
- PostgreSQL 18.6 + Drizzle ORM, 193 tables, tenant RLS
- Four independent Flutter targets: Parent, Student, Teacher, Driver
- Shared Flutter packages: `campusos_core`, `campusos_design`, `campusos_l10n`, `campusos_offline`
- .NET 10 Windows biometric edge agent (`apps/edge-agent`)
- Existing 25 web routes, 303 declared REST endpoints, 20 RBAC roles

## Start here
1. Read `00_READ_FIRST/IMPLEMENTATION_BRIEF.md`.
2. Read `01_DESIGN_SYSTEM/DESIGN_TOKENS_AND_RULES.md`.
3. Read `02_WEB_ERP/WEB_SCREEN_BLUEPRINT.md`.
4. Read all four mobile app specs in `03_MOBILE_APPS/`.
5. Open `prototype/index.html` in a browser.
6. Give Antigravity `07_ANTIGRAVITY/MASTER_UI_IMPLEMENTATION_PROMPT.md`.
7. Require it to map every visual control to existing API contracts and permission scopes; no fake controls or mock data in production paths.

## Important boundary
The uploaded `output.zip` is an evidence/documentation bundle, not the full source repository. This pack maps to its documented architecture and route inventory. Antigravity must inspect the actual source tree before changing components, APIs, schemas or navigation. Do not create duplicate routes, duplicate models, a second design system, or a new backend.
