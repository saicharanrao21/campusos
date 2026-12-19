import { randomUUID } from 'node:crypto';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORRELATION_ID_HEADER, ROLE_PERMISSION_MAP } from '@campusos/contracts';
import { AppModule } from '../src/app.module.js';
import { resolveCorrelationId } from '../src/common/correlation.js';
import { runMigrations } from '../src/database/migrate.js';
import { EmailAdapterRegistry } from '../src/infrastructure/email.adapter.js';
import { hashPassword } from '../src/modules/identity/security-crypto.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe('Phase 22 Unit: SES v2 SigV4 Email Adapter & ROLE-035..039 Parity', () => {
  it('signs AWS SES v2 outbound email requests with AWS4-HMAC-SHA256 (simulated fetch)', async () => {
    const prev = {
      r: process.env['AWS_SES_REGION'],
      ak: process.env['AWS_ACCESS_KEY_ID'],
      sk: process.env['AWS_SECRET_ACCESS_KEY'],
    };
    process.env['AWS_SES_REGION'] = 'ap-south-1';
    process.env['AWS_ACCESS_KEY_ID'] = 'AKIASESTEST12345';
    process.env['AWS_SECRET_ACCESS_KEY'] = 'ses-secret-test-key-value';
    try {
      let capturedAuth = '';
      let capturedUrl = '';
      const fakeFetch = async (url: string | URL, init?: RequestInit) => {
        capturedUrl = String(url);
        capturedAuth = (init?.headers as Record<string, string>)['authorization'] ?? '';
        return new Response(JSON.stringify({ MessageId: 'ses-msg-99' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      };
      const reg = new EmailAdapterRegistry();
      const res = await reg.send(
        { to: 'parent@school.test', subject: 'Welcome', textBody: 'Hello from CampusOS' },
        fakeFetch as unknown as typeof fetch,
        new Date('2026-12-19T12:00:00.000Z'),
      );
      expect(res.provider).toBe('ses');
      expect(res.mode).toBe('live_dispatched');
      expect(res.accepted).toBe(true);
      expect(res.messageId).toBe('ses-msg-99');
      expect(capturedUrl).toBe('https://email.ap-south-1.amazonaws.com/v2/email/outbound-emails');
      expect(capturedAuth).toContain('AWS4-HMAC-SHA256 Credential=AKIASESTEST12345/20261219/ap-south-1/ses/aws4_request');
    } finally {
      if (prev.r === undefined) delete process.env['AWS_SES_REGION'];
      else process.env['AWS_SES_REGION'] = prev.r;
      if (prev.ak === undefined) delete process.env['AWS_ACCESS_KEY_ID'];
      else process.env['AWS_ACCESS_KEY_ID'] = prev.ak;
      if (prev.sk === undefined) delete process.env['AWS_SECRET_ACCESS_KEY'];
      else process.env['AWS_SECRET_ACCESS_KEY'] = prev.sk;
    }
  });
});

describe.skipIf(!RUN_PG_TESTS)('Phase 22 Integration: ROLE-035..039, schools.school_group FK & Live Workspace Queues', () => {
  let app: NestFastifyApplication;
  let adminSql: postgres.Sql;

  beforeAll(async () => {
    process.env['JWT_ACCESS_SECRET'] ??= 'p22-test-access-secret-minimum-32-chars';
    process.env['JWT_REFRESH_SECRET'] ??= 'p22-test-refresh-secret-minimum-32-chars';
    process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
    process.env['COOKIE_SECRET'] ??= 'p22-test-cookie-secret-minimum-32-chars';

    await runMigrations('up', ADMIN_URL);
    adminSql = postgres(ADMIN_URL!, { max: 2 });

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    app.setGlobalPrefix('api/v1');
    const fastify = app.getHttpAdapter().getInstance();
    fastify.addHook('onRequest', (req, reply, done) => {
      const correlationId = resolveCorrelationId(req.headers[CORRELATION_ID_HEADER]);
      (req as unknown as { correlationId: string }).correlationId = correlationId;
      reply.header(CORRELATION_ID_HEADER, correlationId);
      done();
    });
    await app.init();
    await fastify.ready();
  });

  afterAll(async () => {
    await app?.close();
    await adminSql?.end();
  });

  it('verifies ROLE-035..039 parity, fk_schools_school_group, and permission-scoped workspace-queues', async () => {
    const expectedIds = ['ROLE-035', 'ROLE-036', 'ROLE-037', 'ROLE-038', 'ROLE-039'] as const;
    const rows = await adminSql<{ id: string; permissions: string[]; is_system: boolean }[]>`
      SELECT id, permissions, is_system FROM roles WHERE id IN ('ROLE-035','ROLE-036','ROLE-037','ROLE-038','ROLE-039') ORDER BY id
    `;
    expect(rows.length).toBe(5);
    for (const id of expectedIds) {
      const row = rows.find((r) => r.id === id);
      expect(row?.is_system).toBe(true);
      expect(row!.permissions.slice().sort()).toEqual(ROLE_PERMISSION_MAP[id].slice().sort());
    }

    const fkRows = await adminSql<{ conname: string }[]>`
      SELECT conname FROM pg_constraint WHERE conname = 'fk_schools_school_group' AND convalidated = true
    `;
    expect(fkRows.length).toBe(1);

    const uid = randomUUID().slice(0, 8);
    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `P22 Org ${uid}`,
        organizationSlug: `p22-${uid}`,
        schoolCode: 'P22',
        schoolName: 'P22 Academy',
        campusCode: 'MAIN',
        campusName: 'Main',
        ownerName: 'Owner P22',
        ownerEmail: `owner-${uid}@p22.test`,
        password: 'StrongPassword#2026',
      },
    });
    expect(reg.statusCode).toBe(201);
    const j = reg.json();
    const orgId = j.organization.id as string;
    const schoolId = j.school.id as string;
    const campusId = j.campus.id as string;
    const auth = { authorization: `Bearer ${j.accessToken as string}` };

    // Create a purchase requisition so workspace-queues returns it for ROLE-035 and Owner, NOT for ROLE-039
    const pr = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/procurement/requisitions',
      headers: auth,
      payload: {
        schoolId,
        campusId,
        department: 'Science',
        items: [{ name: 'Microscope', qty: 2, unitPaise: 500000 }],
      },
    });
    expect(pr.statusCode).toBe(201);

    // Owner sees requisitions queue
    const ownerQ = await app.inject({ method: 'GET', url: '/api/v1/extensions/workspace-queues', headers: auth });
    expect(ownerQ.statusCode).toBe(200);
    expect((ownerQ.json().queues as { key: string }[]).some((q) => q.key === 'requisitions')).toBe(true);

    // Sports Coordinator (ROLE-039) must NOT see finance/admissions/procurement requisitions queues
    const spEmail = `sports-${uid}@p22.test`;
    const pwd = 'StrongPassword#2026';
    const hash = await hashPassword(pwd);
    const [u] = await adminSql<{ id: string }[]>`
      INSERT INTO users (email, display_name, status) VALUES (${spEmail}, 'Coach', 'active') RETURNING id
    `;
    await adminSql`INSERT INTO identities (user_id, provider, identifier, password_hash) VALUES (${u!.id}, 'password', ${spEmail}, ${hash})`;
    await adminSql`
      INSERT INTO memberships (organization_id, user_id, role_id, school_id, campus_id, status)
      VALUES (${orgId}, ${u!.id}, 'ROLE-039', ${schoolId}, ${campusId}, 'active')
    `;
    const login = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: spEmail, password: pwd } });
    expect([200, 201]).toContain(login.statusCode);
    const spQ = await app.inject({
      method: 'GET',
      url: '/api/v1/extensions/workspace-queues',
      headers: { authorization: `Bearer ${login.json().accessToken as string}` },
    });
    expect(spQ.statusCode).toBe(200);
    const spKeys = (spQ.json().queues as { key: string }[]).map((q) => q.key);
    expect(spKeys).not.toContain('invoices');
    expect(spKeys).not.toContain('enquiries');
    expect(spKeys).not.toContain('requisitions');
  });
});
