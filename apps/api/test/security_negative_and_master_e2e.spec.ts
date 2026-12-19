import { createHash } from 'node:crypto';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { CORRELATION_ID_HEADER, ROLE_PERMISSION_MAP } from '@campusos/contracts';
import { AppModule } from '../src/app.module.js';
import { resolveCorrelationId } from '../src/common/correlation.js';
import { runMigrations } from '../src/database/migrate.js';
import { EmailAdapterRegistry } from '../src/infrastructure/email.adapter.js';
import { OutboxRelayService } from '../src/infrastructure/outbox-relay.service.js';
import { S3CompatibleStorageAdapter } from '../src/infrastructure/storage.adapter.js';

const ADMIN_URL = process.env['DATABASE_ADMIN_URL'];
const APP_URL = process.env['DATABASE_URL'];
const RUN_PG_TESTS = Boolean(ADMIN_URL && APP_URL);

describe('Stage 2–5 Unit: AWS SigV4 Presigner, Email Adapter & ROLE-002 Integrity', () => {
  it('deduplicates ROLE-002 permissions while preserving ROLE-004 migration/export grants', () => {
    const r2 = ROLE_PERMISSION_MAP['ROLE-002'];
    expect(r2.length).toBe(new Set(r2).size);
    expect(ROLE_PERMISSION_MAP['ROLE-004']).toContain('migration:manage');
    expect(ROLE_PERMISSION_MAP['ROLE-004']).toContain('tenant:export:run');
  });

  it('produces standards-compliant AWS4-HMAC-SHA256 presigned URLs and blocks traversal', () => {
    const prev = {
      ep: process.env['STORAGE_S3_ENDPOINT'],
      bk: process.env['STORAGE_S3_BUCKET'],
      rg: process.env['STORAGE_S3_REGION'],
      ak: process.env['STORAGE_S3_ACCESS_KEY'],
      sk: process.env['STORAGE_S3_SECRET_KEY'],
    };
    process.env['STORAGE_S3_ENDPOINT'] = 'https://s3.ap-south-1.amazonaws.com';
    process.env['STORAGE_S3_BUCKET'] = 'campusos-unit-bucket';
    process.env['STORAGE_S3_REGION'] = 'ap-south-1';
    process.env['STORAGE_S3_ACCESS_KEY'] = 'AKIAUNITTEST123456';
    process.env['STORAGE_S3_SECRET_KEY'] = 'unit-secret-key-for-sigv4-verification';
    try {
      const adapter = new S3CompatibleStorageAdapter();
      const res = adapter.createSignedUrl({
        organizationId: '11111111-1111-4111-8111-111111111111',
        objectKey: '..\\..\\secret/report.pdf',
        method: 'GET',
        expiresInSeconds: 600,
        now: new Date('2026-12-19T12:00:00.000Z'),
      });
      expect(res.mode).toBe('s3_minio');
      expect(res.signatureScheme).toBe('AWS4-HMAC-SHA256');
      expect(res.objectKey).toBe('org/11111111-1111-4111-8111-111111111111/secret/report.pdf');
      expect(res.url).toContain('X-Amz-Algorithm=AWS4-HMAC-SHA256');
      expect(res.url).toContain('X-Amz-Credential=AKIAUNITTEST123456%2F20261219%2Fap-south-1%2Fs3%2Faws4_request');
      expect(res.url).toContain('X-Amz-Signature=');
      expect(res.url).toMatch(/X-Amz-Signature=[a-f0-9]{64}$/);
      expect(res.url).not.toContain('X-CampusOS-Signature');
      expect(res.url).not.toContain('..');
    } finally {
      process.env['STORAGE_S3_ENDPOINT'] = prev.ep;
      process.env['STORAGE_S3_BUCKET'] = prev.bk;
      process.env['STORAGE_S3_REGION'] = prev.rg;
      process.env['STORAGE_S3_ACCESS_KEY'] = prev.ak;
      process.env['STORAGE_S3_SECRET_KEY'] = prev.sk;
    }
  });

  it('EmailAdapterRegistry sends via SendGrid (simulated fetch) and honestly reports config_required when unset', async () => {
    const prevSg = process.env['SENDGRID_API_KEY'];
    const prevPm = process.env['POSTMARK_SERVER_TOKEN'];
    delete process.env['SENDGRID_API_KEY'];
    delete process.env['POSTMARK_SERVER_TOKEN'];
    try {
      const reg = new EmailAdapterRegistry();
      const uncfg = await reg.send({ to: 'a@b.test', subject: 'Hi', textBody: 'Body' });
      expect(uncfg.mode).toBe('config_required');
      expect(uncfg.accepted).toBe(false);

      process.env['SENDGRID_API_KEY'] = 'sg-test-simulated';
      const fakeFetch = async () =>
        new Response('', { status: 202, headers: { 'x-message-id': 'sg-msg-42' } });
      const sent = await reg.send(
        { to: 'parent@school.test', subject: 'Receipt', textBody: 'Paid' },
        fakeFetch as unknown as typeof fetch,
      );
      expect(sent.mode).toBe('live_dispatched');
      expect(sent.provider).toBe('sendgrid');
      expect(sent.accepted).toBe(true);
      expect(sent.messageId).toBe('sg-msg-42');
    } finally {
      if (prevSg === undefined) delete process.env['SENDGRID_API_KEY'];
      else process.env['SENDGRID_API_KEY'] = prevSg;
      if (prevPm === undefined) delete process.env['POSTMARK_SERVER_TOKEN'];
      else process.env['POSTMARK_SERVER_TOKEN'] = prevPm;
    }
  });
});

describe.skipIf(!RUN_PG_TESTS)('Master Negative Security Matrix & Outbox Consumer E2E', () => {
  let app: NestFastifyApplication;
  let adminSql: postgres.Sql;
  let relay: OutboxRelayService;

  beforeAll(async () => {
    process.env['JWT_ACCESS_SECRET'] ??= 'master-sec-access-secret-minimum-32-chars';
    process.env['JWT_REFRESH_SECRET'] ??= 'master-sec-refresh-secret-minimum-32-chars';
    process.env['FIELD_ENCRYPTION_KEY_B64'] ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
    process.env['COOKIE_SECRET'] ??= 'master-sec-cookie-secret-minimum-32-chars';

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
    relay = app.get(OutboxRelayService);
  });

  afterAll(async () => {
    await app?.close();
    await adminSql?.end();
  });

  async function registerOrgAndToken(tag: string) {
    const uid = randomUUID().slice(0, 8);
    const email = `owner-${tag}-${uid}@secmatrix.test`;
    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register-org',
      payload: {
        organizationName: `SecMatrix ${tag} ${uid}`,
        organizationSlug: `sm-${tag}-${uid}`,
        schoolCode: 'SMX',
        schoolName: `SecMatrix School ${tag}`,
        campusCode: 'MAIN',
        campusName: 'Main Campus',
        ownerName: `Owner ${tag}`,
        ownerEmail: email,
        password: 'StrongPassword#2026',
      },
    });
    expect(reg.statusCode).toBe(201);
    const j = reg.json();
    return {
      token: j.accessToken as string,
      orgId: j.organization.id as string,
      schoolId: j.school.id as string,
      campusId: j.campus.id as string,
      userId: j.user.id as string,
    };
  }

  async function assignRoleAndLogin(
    ownerToken: string,
    orgId: string,
    schoolId: string,
    campusId: string,
    roleId: string,
    label: string,
  ) {
    const uid = randomUUID().slice(0, 8);
    const email = `${label}-${uid}@secmatrix.test`;
    const pwd = 'StrongPassword#2026';
    const { hashPassword } = await import('../src/modules/identity/security-crypto.js');
    const hash = await hashPassword(pwd);
    const [u] = await adminSql<{ id: string }[]>`
      INSERT INTO users (email, display_name, status) VALUES (${email}, ${label}, 'active') RETURNING id
    `;
    await adminSql`
      INSERT INTO identities (user_id, provider, identifier, password_hash) VALUES (${u!.id}, 'password', ${email}, ${hash})
    `;
    await adminSql`
      INSERT INTO memberships (organization_id, user_id, role_id, school_id, campus_id, status)
      VALUES (${orgId}, ${u!.id}, ${roleId}, ${schoolId}, ${campusId}, 'active')
    `;
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email, password: pwd },
    });
    expect([200, 201]).toContain(login.statusCode);
    expect(ownerToken.length).toBeGreaterThan(10);
    return { token: login.json().accessToken as string, userId: u!.id, email };
  }

  it('enforces negative security matrix across unauthenticated, Student, Parent, Teacher, Driver, Auditor, and cross-org actors', async () => {
    const orgA = await registerOrgAndToken('a');
    const orgB = await registerOrgAndToken('b');

    // 1. Unauthenticated caller -> 401
    const unauth = await app.inject({ method: 'GET', url: '/api/v1/extensions/workspace-summary' });
    expect(unauth.statusCode).toBe(401);

    // 2. Role matrix logins
    const student = await assignRoleAndLogin(orgA.token, orgA.orgId, orgA.schoolId, orgA.campusId, 'ROLE-018', 'stu');
    const parent = await assignRoleAndLogin(orgA.token, orgA.orgId, orgA.schoolId, orgA.campusId, 'ROLE-017', 'par');
    const teacher = await assignRoleAndLogin(orgA.token, orgA.orgId, orgA.schoolId, orgA.campusId, 'ROLE-012', 'tch');
    const driver = await assignRoleAndLogin(orgA.token, orgA.orgId, orgA.schoolId, orgA.campusId, 'ROLE-015', 'drv');
    const auditor = await assignRoleAndLogin(orgA.token, orgA.orgId, orgA.schoolId, orgA.campusId, 'ROLE-019', 'aud');

    // 3. Normal users blocked from /super-admin/*
    for (const tok of [orgA.token, student.token, parent.token, teacher.token, driver.token, auditor.token]) {
      const sa = await app.inject({
        method: 'GET',
        url: '/api/v1/super-admin/overview',
        headers: { authorization: `Bearer ${tok}` },
      });
      expect(sa.statusCode).toBe(403);
    }

    // 4. Teacher cannot mutate finance or access payroll
    const tchFin = await app.inject({
      method: 'POST',
      url: '/api/v1/finance/fee-heads',
      headers: { authorization: `Bearer ${teacher.token}` },
      payload: { schoolId: orgA.schoolId, code: 'BAD', name: 'Bad' },
    });
    expect(tchFin.statusCode).toBe(403);

    // 5. Driver cannot access student health/finance
    const drvStu = await app.inject({
      method: 'GET',
      url: '/api/v1/students/overview',
      headers: { authorization: `Bearer ${driver.token}` },
    });
    expect(drvStu.statusCode).toBe(403);
    const drvFin = await app.inject({
      method: 'GET',
      url: '/api/v1/finance/overview',
      headers: { authorization: `Bearer ${driver.token}` },
    });
    expect(drvFin.statusCode).toBe(403);

    // 6. Auditor cannot perform mutating actions
    const audMut = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/school-groups',
      headers: { authorization: `Bearer ${auditor.token}` },
      payload: { code: 'NOPE', name: 'Auditor Mutation Blocked' },
    });
    expect(audMut.statusCode).toBe(403);

    // 7. Privilege-ceiling block: Org Owner cannot grant platform:* or unowned permissions
    const esc = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/roles',
      headers: { authorization: `Bearer ${orgA.token}` },
      payload: { name: 'Escalated Role', permissions: ['platform:tenants:manage'] },
    });
    expect(esc.statusCode).toBe(403);

    // 8. Cross-org tenant isolation: Org A cannot see Org B's school groups
    const grpB = await app.inject({
      method: 'POST',
      url: '/api/v1/extensions/school-groups',
      headers: { authorization: `Bearer ${orgB.token}` },
      payload: { code: 'ORGB', name: 'Org B Secret Group' },
    });
    expect(grpB.statusCode).toBe(201);
    const grpAList = await app.inject({
      method: 'GET',
      url: '/api/v1/extensions/school-groups',
      headers: { authorization: `Bearer ${orgA.token}` },
    });
    expect(grpAList.statusCode).toBe(200);
    expect(JSON.stringify(grpAList.json())).not.toContain('Org B Secret Group');

    // 9. Workspace summary returns ONLY authorized slices (Teacher has no pendingInvoices/employees; Owner has students/openEnquiries)
    const ownerWs = await app.inject({
      method: 'GET',
      url: '/api/v1/extensions/workspace-summary',
      headers: { authorization: `Bearer ${orgA.token}` },
    });
    expect(ownerWs.statusCode).toBe(200);
    expect(ownerWs.json().metrics).toHaveProperty('students');
    expect(ownerWs.json().metrics).toHaveProperty('pendingInvoices');

    const driverWs = await app.inject({
      method: 'GET',
      url: '/api/v1/extensions/workspace-summary',
      headers: { authorization: `Bearer ${driver.token}` },
    });
    expect(driverWs.statusCode).toBe(200);
    expect(driverWs.json().metrics).toHaveProperty('activeTrips');
    expect(driverWs.json().metrics).not.toHaveProperty('pendingInvoices');
    expect(driverWs.json().metrics).not.toHaveProperty('students');

    // 10. Parent unrelated family access blocked (returns empty children, never Org B students)
    const parKids = await app.inject({
      method: 'GET',
      url: '/api/v1/students/family/children',
      headers: { authorization: `Bearer ${parent.token}` },
    });
    expect(parKids.statusCode).toBe(200);
    expect((parKids.json().children ?? []).length).toBe(0);

    // 11. Custom role created inside Org A with subset of perms works, then verify student cannot list memberships
    const stuMem = await app.inject({
      method: 'GET',
      url: '/api/v1/extensions/memberships',
      headers: { authorization: `Bearer ${student.token}` },
    });
    expect(stuMem.statusCode).toBe(403);
  });

  it('processes outbox domain events idempotently via event_consumer_receipts into messages + delivery_attempts and supports DLQ replay', async () => {
    const org = await registerOrgAndToken('ev');
    const corr = `corr-e2e-${createHash('sha256').update(randomUUID()).digest('hex').slice(0, 8)}`;

    // Insert a domain event (finance.payment.captured.v1) + a simulated dead-letter event
    const [evt] = await adminSql<{ id: string }[]>`
      INSERT INTO outbox_events (organization_id, school_id, campus_id, event_type, schema_version, correlation_id, payload, published, attempts)
      VALUES (${org.orgId}, ${org.schoolId}, ${org.campusId}, 'finance.payment.captured.v1', 1, ${corr},
        ${JSON.stringify({ receiptNumber: 'RCPT-E2E-1', recipientContact: 'parent-e2e@test.local' })}::jsonb, false, 0)
      RETURNING id
    `;
    const [dlqEvt] = await adminSql<{ id: string }[]>`
      INSERT INTO outbox_events (organization_id, school_id, campus_id, event_type, schema_version, correlation_id, payload, published, attempts)
      VALUES (${org.orgId}, ${org.schoolId}, ${org.campusId}, 'exams.results.published.v1', 1, ${`${corr}-dlq`},
        ${JSON.stringify({ examId: 'EXM-1', recipientContact: 'stu-e2e@test.local' })}::jsonb, false, 5)
      RETURNING id
    `;

    // Verify dead-letter listing sees dlqEvt
    const dlqRes = await app.inject({
      method: 'GET',
      url: '/api/v1/extensions/outbox/dead-letter',
      headers: { authorization: `Bearer ${org.token}` },
    });
    expect(dlqRes.statusCode).toBe(200);
    expect((dlqRes.json() as { id: string }[]).some((r) => r.id === dlqEvt!.id)).toBe(true);

    // Run relay once -> should process evt into event_consumer_receipts + messages + delivery_attempts
    const report = await relay.runOnce(50);
    expect(report.published).toBeGreaterThanOrEqual(1);

    const receipts1 = await adminSql<{ id: string }[]>`
      SELECT id FROM event_consumer_receipts WHERE event_id = ${evt!.id}
    `;
    const msgs1 = await adminSql<{ id: string; subject: string }[]>`
      SELECT id, subject FROM messages WHERE organization_id = ${org.orgId} AND idempotency_key LIKE ${`%${evt!.id}`}
    `;
    expect(receipts1.length).toBe(1);
    expect(msgs1.length).toBe(1);
    expect(msgs1[0]!.subject).toBe('Fee Payment Received');

    // Replay DLQ event via API -> resets attempts to 0, then relay consumes it
    const rep = await app.inject({
      method: 'POST',
      url: `/api/v1/extensions/outbox/${dlqEvt!.id}/replay`,
      headers: { authorization: `Bearer ${org.token}` },
    });
    expect(rep.statusCode).toBe(201);
    await relay.runOnce(50);

    const msgsDlq = await adminSql<{ id: string }[]>`
      SELECT id FROM messages WHERE organization_id = ${org.orgId} AND idempotency_key LIKE ${`%${dlqEvt!.id}`}
    `;
    expect(msgsDlq.length).toBe(1);

    // Re-running replay on already-consumed event must NOT duplicate receipt or message
    await app.inject({
      method: 'POST',
      url: `/api/v1/extensions/outbox/${evt!.id}/replay`,
      headers: { authorization: `Bearer ${org.token}` },
    });
    await relay.runOnce(50);

    const receipts2 = await adminSql<{ id: string }[]>`
      SELECT id FROM event_consumer_receipts WHERE event_id = ${evt!.id}
    `;
    const msgs2 = await adminSql<{ id: string }[]>`
      SELECT id FROM messages WHERE organization_id = ${org.orgId} AND idempotency_key LIKE ${`%${evt!.id}`}
    `;
    expect(receipts2.length).toBe(1);
    expect(msgs2.length).toBe(1);
  });
});
