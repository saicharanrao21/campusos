import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORRELATION_ID_HEADER, createDomainEvent } from '@campusos/contracts';
import { AppModule } from '../src/app.module.js';
import { resolveCorrelationId } from '../src/common/correlation.js';
import { decryptField, encryptField, parseKeyFromBase64, verifyWebhookSignature } from '../src/common/crypto.service.js';
import { redactObject } from '../src/common/logger.js';
import { loadEnv } from '../src/config/env.js';
import { runMigrations } from '../src/database/migrate.js';
import { withTenantContext } from '../src/database/rls.js';
import { auditEvents, campuses, organizations, outboxEvents, schools } from '../src/database/schema/core.js';
import { PermissionsGuard } from '../src/security/permissions.guard.js';

describe('Phase 0 API Foundation (Unit)', () => {
  it('fails fast on weak secrets in environment validation', () => {
    expect(() =>
      loadEnv({
        DATABASE_URL: 'postgresql://u:p@localhost:5433/db',
        JWT_ACCESS_SECRET: 'short',
        JWT_REFRESH_SECRET: 'short',
        FIELD_ENCRYPTION_KEY_B64: 'short',
        COOKIE_SECRET: 'short',
      }),
    ).toThrow(/Invalid CampusOS API environment configuration/);
  });

  it('encrypts and decrypts sensitive fields and detects tampering', () => {
    const key = parseKeyFromBase64(randomBytes(32).toString('base64'));
    const cipher = encryptField('Aadhaar-Masked-9988', key);
    expect(cipher).not.toContain('9988');
    expect(decryptField(cipher, key)).toBe('Aadhaar-Masked-9988');
    const tampered = `${cipher.slice(0, -2)}AA`;
    expect(() => decryptField(tampered, key)).toThrow();
  });

  it('verifies HMAC webhook signatures and rejects stale timestamps', () => {
    const secret = 'whsec_test_secret_1234567890';
    const body = JSON.stringify({ event: 'payment.captured', amount: 1250000 });
    const sig = createHmac('sha256', secret).update(body).digest('hex');

    expect(
      verifyWebhookSignature({
        payload: body,
        signatureHex: sig,
        secret,
        timestampSeconds: 1000,
        nowSeconds: 1100,
      }),
    ).toBe(true);

    expect(
      verifyWebhookSignature({
        payload: body,
        signatureHex: sig,
        secret,
        timestampSeconds: 1000,
        nowSeconds: 2000,
      }),
    ).toBe(false);

    expect(
      verifyWebhookSignature({
        payload: body,
        signatureHex: 'deadbeef',
        secret,
      }),
    ).toBe(false);
  });

  it('redacts sensitive secrets and PII fields recursively', () => {
    const sanitized = redactObject({
      actor: 'admin-1',
      password: 'plain-password',
      nested: {
        token: 'secret-jwt',
        phone: '+919999999999',
        safeField: 'Class 6B',
      },
    });
    expect(sanitized.password).toBe('[REDACTED]');
    expect(sanitized.nested.token).toBe('[REDACTED]');
    expect(sanitized.nested.phone).toBe('[REDACTED]');
    expect(sanitized.nested.safeField).toBe('Class 6B');
  });

  it('enforces fail-closed authorization in PermissionsGuard', () => {
    const reflector = {
      getAllAndOverride: (key: string) => {
        if (key === 'campusos:public_route') return false;
        if (key === 'campusos:required_permissions') return ['finance:refund:approve'];
        return undefined;
      },
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    const makeCtx = (actor?: unknown) =>
      ({
        getHandler: () => () => undefined,
        getClass: () => class {},
        switchToHttp: () => ({
          getRequest: () => ({ actor }),
        }),
      }) as unknown as ExecutionContext;

    expect(() => guard.canActivate(makeCtx(undefined))).toThrow(UnauthorizedException);
    expect(() =>
      guard.canActivate(
        makeCtx({
          userId: 'u1',
          roleId: 'ROLE-012',
          permissions: ['academics:attendance:mark'],
          scope: { organizationId: randomUUID() },
          isPlatformAdmin: false,
          sessionId: 's1',
        }),
      ),
    ).toThrow(ForbiddenException);

    expect(
      guard.canActivate(
        makeCtx({
          userId: 'u2',
          roleId: 'ROLE-006',
          permissions: ['finance:refund:approve'],
          scope: { organizationId: randomUUID() },
          isPlatformAdmin: false,
          sessionId: 's2',
        }),
      ),
    ).toBe(true);
  });
});

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe.skipIf(!RUN_PG_TESTS)('Phase 0 PostgreSQL RLS & Reversible Migrations (TST-001, TST-002)', () => {
  let appSql: postgres.Sql;
  let adminSql: postgres.Sql;

  const orgAId = randomUUID();
  const orgBId = randomUUID();
  const schoolAId = randomUUID();
  const schoolBId = randomUUID();
  const campusA1Id = randomUUID();
  const campusA2Id = randomUUID();
  const campusB1Id = randomUUID();

  beforeAll(async () => {
    // Verify full reversible rollback & clean forward migration across all phases (TST-002)
    await runMigrations('up', ADMIN_URL);
    await runMigrations('down', ADMIN_URL, 100);
    const reapplied = await runMigrations('up', ADMIN_URL);
    expect(reapplied).toContain('0001_phase0_foundation.sql');
    expect(reapplied).toContain('0002_phase1_identity_rbac_rls.sql');
    expect(reapplied).toContain('0003_phase2_saas_control_plane.sql');
    expect(reapplied).toContain('0004_phase3_school_setup.sql');
    expect(reapplied).toContain('0005_phase4_admissions.sql');
    expect(reapplied).toContain('0006_phase5_students_lifecycle.sql');
    expect(reapplied).toContain('0007_phase6_migration_export.sql');
    expect(reapplied).toContain('0008_phase7_academics_attendance.sql');
    expect(reapplied).toContain('0009_phase8_finance_ledger.sql');
    expect(reapplied).toContain('0010_phase9_exams_academics.sql');
    expect(reapplied).toContain('0011_phase10_communication_hub.sql');
    expect(reapplied).toContain('0012_phase11_hr_payroll.sql');
    expect(reapplied).toContain('0013_phase12_transport.sql');
    expect(reapplied).toContain('0014_phase13_operations.sql');
    expect(reapplied).toContain('0015_phase14_lms_portals.sql');
    expect(reapplied).toContain('0016_phase16_integrations_edge.sql');
    expect(reapplied).toContain('0017_phase17_analytics_ai.sql');
    expect(reapplied).toContain('0018_phase18_hardening_dr.sql');

    adminSql = postgres(ADMIN_URL!, { max: 2 });
    appSql = postgres(APP_URL!, { max: 4 });

    await withTenantContext(appSql, { isPlatformAdmin: true }, async (tx) => {
      await tx.insert(organizations).values([
        { id: orgAId, slug: `org-a-${orgAId.slice(0, 8)}`, name: 'Green Valley Trust' },
        { id: orgBId, slug: `org-b-${orgBId.slice(0, 8)}`, name: 'Sunrise Academy Trust' },
      ]);
      await tx.insert(schools).values([
        { id: schoolAId, organizationId: orgAId, code: 'GVS', name: 'Green Valley School' },
        { id: schoolBId, organizationId: orgBId, code: 'SUN', name: 'Sunrise School' },
      ]);
      await tx.insert(campuses).values([
        { id: campusA1Id, organizationId: orgAId, schoolId: schoolAId, code: 'KRM', name: 'Karimnagar Main' },
        { id: campusA2Id, organizationId: orgAId, schoolId: schoolAId, code: 'HYD', name: 'Hyderabad East' },
        { id: campusB1Id, organizationId: orgBId, schoolId: schoolBId, code: 'WGL', name: 'Warangal Campus' },
      ]);
      await tx.insert(auditEvents).values({
        organizationId: orgAId,
        schoolId: schoolAId,
        campusId: campusA1Id,
        actorType: 'system',
        actorId: 'phase0-test',
        action: 'tenant.seeded',
        entityType: 'organization',
        entityId: orgAId,
        correlationId: 'corr-seed-1',
        redactedDiff: { slug: 'org-a' },
      });
      const evt = createDomainEvent({
        eventId: randomUUID(),
        eventType: 'tenancy.organization.created.v1',
        tenantScope: { organizationId: orgAId, schoolId: schoolAId, campusId: campusA1Id },
        actor: { actor_type: 'system', actor_id: 'phase0-test' },
        correlationId: 'corr-seed-1',
        payload: { name: 'Green Valley Trust' },
      });
      await tx.insert(outboxEvents).values({
        id: evt.event_id,
        organizationId: orgAId,
        schoolId: schoolAId,
        campusId: campusA1Id,
        eventType: evt.event_type,
        schemaVersion: evt.schema_version,
        correlationId: evt.correlation_id,
        payload: evt.payload,
      });
    });
  });

  afterAll(async () => {
    await appSql.end();
    await adminSql.end();
  });

  it('verifies campusos_app is non-superuser and does not have BYPASSRLS', async () => {
    const roles = await adminSql<{ rolsuper: boolean; rolbypassrls: boolean }[]>`
      SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = 'campusos_app'
    `;
    expect(roles[0]?.rolsuper).toBe(false);
    expect(roles[0]?.rolbypassrls).toBe(false);
  });

  it('prevents cross-organization reads and writes via PostgreSQL RLS (TST-001)', async () => {
    const orgARows = await withTenantContext(appSql, { organizationId: orgAId }, async (tx) => {
      return tx.select().from(organizations);
    });
    expect(orgARows.map((o) => o.id)).toEqual([orgAId]);

    // Attempting to read Org B schools while scoped to Org A returns 0 rows
    const crossTenantSchools = await withTenantContext(
      appSql,
      { organizationId: orgAId },
      async (tx) => tx.select().from(schools).where(eq(schools.id, schoolBId)),
    );
    expect(crossTenantSchools).toHaveLength(0);

    // Attempting to insert a school into Org B while scoped to Org A fails RLS WITH CHECK
    await expect(
      withTenantContext(appSql, { organizationId: orgAId }, async (tx) => {
        await tx.insert(schools).values({
          organizationId: orgBId,
          code: 'HACK',
          name: 'Injected School',
        });
      }),
    ).rejects.toThrow();
  });

  it('enforces campus-level RLS isolation within the same organization (TST-001)', async () => {
    const campusRows = await withTenantContext(
      appSql,
      { organizationId: orgAId, schoolId: schoolAId, campusId: campusA1Id },
      async (tx) => tx.select().from(campuses),
    );
    expect(campusRows.map((c) => c.id)).toEqual([campusA1Id]);
  });

  it('fails closed (returns zero rows) when queried without tenant context', async () => {
    const leakedOrgs = await appSql`SELECT id FROM organizations`;
    expect(leakedOrgs).toHaveLength(0);
  });

  it('enforces append-only immutability on audit_events (privilege + DB trigger)', async () => {
    await expect(
      withTenantContext(appSql, { organizationId: orgAId }, async (tx) => {
        await tx.update(auditEvents).set({ action: 'tampered' }).where(eq(auditEvents.organizationId, orgAId));
      }),
    ).rejects.toThrow();

    await expect(
      adminSql`UPDATE audit_events SET action = 'tampered' WHERE organization_id = ${orgAId}`,
    ).rejects.toThrow(/append-only/);
  });

  it('serves /api/v1/health, /api/v1/ready, and /api/v1/metrics with correlation IDs', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    app.setGlobalPrefix('api/v1');
    const fastify = app.getHttpAdapter().getInstance();
    fastify.addHook('onRequest', (req, reply, done) => {
      const correlationId = resolveCorrelationId(req.headers[CORRELATION_ID_HEADER]);
      (req as unknown as { correlationId: string }).correlationId = correlationId;
      reply.header(CORRELATION_ID_HEADER, correlationId);
      done();
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    try {
      const healthRes = await app.inject({
        method: 'GET',
        url: '/api/v1/health',
        headers: { 'x-correlation-id': 'corr-phase0-http-1' },
      });
      expect(healthRes.statusCode).toBe(200);
      expect(healthRes.headers['x-correlation-id']).toBe('corr-phase0-http-1');
      expect(healthRes.json().status).toBe('ok');

      const readyRes = await app.inject({ method: 'GET', url: '/api/v1/ready' });
      expect(readyRes.statusCode).toBe(200);
      expect(readyRes.json().checks.postgresql).toBe('up');

      const metricsRes = await app.inject({ method: 'GET', url: '/api/v1/metrics' });
      expect(metricsRes.statusCode).toBe(200);
      expect(metricsRes.body).toContain('campusos_db_transactions_total');
    } finally {
      await app.close();
    }
  });
});
