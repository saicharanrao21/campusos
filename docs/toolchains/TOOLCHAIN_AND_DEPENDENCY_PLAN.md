# Toolchain & Dependency Plan (Verified 17 Dec 2026)

## Verified Runtime & SDK Pinning
| Component | Authoritative CI Baseline | Verified Local Environment | Notes |
| --- | --- | --- | --- |
| Node.js LTS | `24.24.0` (Node 24 LTS) | `24.19.0` | `.nvmrc` pins `24.24.0`; `package.json` enforces `>=24.0.0 <25.0.0` |
| npm | `11.x` | `11.17.0` | Workspaces (`apps/*`, `packages/*`) |
| TypeScript | `5.9.3` | `5.9.3` (via npm) | Compatible with NestJS 12 decorator metadata & `@typescript-eslint/parser@8.76.0` (`<6.1.0`) |
| Next.js (Web ERP / Super Admin / Portals) | `16.5.3` + React `19.3.1` | `npm` verified | App Router + TypeScript + TanStack Query `5.108.8` + RHF `7.93.0` + Zod `4.x` |
| NestJS (Backend Modular Monolith) | `@nestjs/core@12.7.2` + `@nestjs/platform-fastify@12.7.2` | `npm` verified | Fastify adapter, OpenAPI, Pino structured logging with redaction |
| Drizzle ORM & Kit | `drizzle-orm@0.45.4` + `drizzle-kit@0.31.11` | `npm` verified | SQL-first + `postgres@4.3.0` driver, transaction-scoped `SET LOCAL` RLS |
| Flutter / Dart (Mobile Monorepo) | Flutter `3.50.3` / Dart `3.14.3` | Flutter `3.47.0` / Dart `3.13.0` | `.fvmrc` and CI pin `3.50.3`; `pubspec.yaml` SDK constraints allow `>=3.13.0 <4.0.0` and compatible `package:flutter/material.dart` widgets until CI/local upgrade |
| Melos (Flutter Monorepo) | `6.3.0` | `6.3.0` | Manages 4 app targets + 4 shared packages under `mobile/` |
| PostgreSQL + PostGIS | PostgreSQL `18` + PostGIS `3.5+` | PostgreSQL `18.6` service + Docker Desktop | Containerized via `infra/docker-compose.yml` on port `5433` to avoid local `5432` conflicts |
| Cache / Queue | Valkey `8` (Redis-compatible) | Containerized (`infra/docker-compose.yml`) | Compatibility-tested via `ioredis@6.2.0` |
| Object Storage | MinIO / S3-compatible private bucket | Containerized (`infra/docker-compose.yml`) | Private by default; signed URLs only |
| .NET Edge Agent (Phase 16) | `.NET 10 LTS` (`10.0.16`) | Not yet installed locally | Deferred to Phase 16 after biometric/Tally device model validation |

## Official Verification Sources
- Flutter Release Archive & 3.50.3 / Dart 3.14.3 (10 Dec 2026): `https://docs.flutter.dev/install/archive`
- Flutter 3.50 Release Notes: `https://docs.flutter.dev/release/release-notes/release-notes-3.50.0`
- Node.js 24 LTS (`v24.24.0`): `https://nodejs.org`
- .NET 10 LTS (`10.0.16`): `https://dotnet.microsoft.com`
- npm registry metadata (`npm view`) verified 17 Dec 2026 for `next@16.5.3`, `@nestjs/core@12.7.2`, `@nestjs/platform-fastify@12.7.2`, `drizzle-orm@0.45.4`, `drizzle-kit@0.31.11`, `react@19.3.1`, `@tanstack/react-query@5.108.8`, `react-hook-form@7.93.0`, `@hookform/resolvers@7.0.22`, `playwright@1.66.0`, `vitest@5.1.2`.
