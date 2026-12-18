# Existing architecture integration map

| UI layer | Existing project location | Rule |
|---|---|---|
| Web route pages | `apps/web/src/app/**` | Preserve current routes and route ownership |
| Web shared components | `packages/ui` / `@campusos/ui` | Extend existing component package |
| Web API client | Existing `api-client.ts` and typed contracts | Reuse; do not create ad-hoc fetch calls everywhere |
| API | `apps/api` NestJS 12 + Fastify 5 | UI consumes existing endpoints; no controller duplication |
| Database | Drizzle + PostgreSQL 18.6 | UI-only changes should not require schema changes |
| Tenant security | RLS + tenant context + guards | Never infer security from UI visibility |
| Mobile apps | `mobile/apps/{parent_app,student_app,teacher_app,driver_app}` | Preserve independent app targets |
| Shared Flutter UI | `mobile/packages/campusos_design` | Implement common visual tokens/widgets here |
| Shared offline | `mobile/packages/campusos_offline` | Keep durable queue/retry/conflict behavior |
| Localization | web and `campusos_l10n` | English/Telugu/Hindi; no hardcoded strings |
| Edge agent | `apps/edge-agent` | Not a UI redesign target except setup/status surfaces |
| Role/permission matrix | existing 20-role matrix | Map each UI action to permission/scope |
| Feature traceability | CAT-001..CAT-155 | Preserve IDs; attach UI evidence to each relevant feature |

## Existing route inventory
The exact JSON route inventory is included as `EXISTING_ROUTES_REFERENCE.json`. Do not add routes merely to match this handoff. If a required screen is a tab or nested state, implement it within the existing route structure unless a documented navigation decision says otherwise.
