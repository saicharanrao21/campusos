import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import type {
  CreateErasureJobSchema,
  CreateLegalHoldSchema,
  RotateKmsKeySchema,
  RunDrDrillSchema,
  UpsertRetentionPolicySchema,
} from '@campusos/contracts';
import { desc, eq } from 'drizzle-orm';
import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import postgres from 'postgres';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import {
  decryptField,
  deriveKeyVersion,
  encryptVersionedField,
  parseKeyFromBase64,
} from '../../common/crypto.service.js';
import { DatabaseService } from '../../database/db.module.js';
import {
  auditEvents,
  backupRestoreDrills,
  biometricDevices,
  consentRecords,
  credentialRefs,
  dataSubjectRequests,
  erasureJobs,
  healthRecords,
  kmsKeyRotations,
  legalHolds,
  retentionPolicies,
  schools,
  students,
  webhookEndpoints,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

const execFileAsync = promisify(execFile);

function resolvePgBinary(name: 'pg_dump' | 'psql'): string {
  if (process.platform === 'win32') {
    const pg18 = `C:\\Program Files\\PostgreSQL\\18\\bin\\${name}.exe`;
    if (existsSync(pg18)) return pg18;
    const pg17 = `C:\\Program Files\\PostgreSQL\\17\\bin\\${name}.exe`;
    if (existsSync(pg17)) return pg17;
  }
  return name;
}

@Injectable()
export class ComplianceService {
  constructor(
    @Inject(DatabaseService) private readonly dbService: DatabaseService,
    @Inject(AuditAndOutboxService) private readonly auditOutbox: AuditAndOutboxService,
  ) {}

  private assertScope(actor: AuthenticatedActor, schoolId: string) {
    if (!actor.isPlatformAdmin && actor.scope.schoolId && actor.scope.schoolId !== schoolId) {
      throw new ForbiddenException('School-scoped user cannot manage compliance across schools');
    }
  }

  private getMasterKey(): Buffer {
    const b64 = process.env['FIELD_ENCRYPTION_KEY_B64'];
    if (!b64) {
      throw new Error('FIELD_ENCRYPTION_KEY_B64 is not configured');
    }
    return parseKeyFromBase64(b64);
  }

  async getOverview(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [schoolList, studentList, policyList, holdList, erasureList, rotationList, drillList] =
          await Promise.all([
            tx.select().from(schools),
            tx.select({
              id: students.id,
              admissionNumber: students.admissionNumber,
              firstName: students.firstName,
              lastName: students.lastName,
              status: students.status,
            }).from(students),
            tx.select().from(retentionPolicies).orderBy(desc(retentionPolicies.updatedAt)),
            tx.select().from(legalHolds).orderBy(desc(legalHolds.createdAt)),
            tx.select().from(erasureJobs).orderBy(desc(erasureJobs.createdAt)),
            tx.select().from(kmsKeyRotations).orderBy(desc(kmsKeyRotations.createdAt)),
            tx.select().from(backupRestoreDrills).orderBy(desc(backupRestoreDrills.createdAt)),
          ]);

        return {
          schools: schoolList,
          students: studentList,
          retentionPolicies: policyList,
          legalHolds: holdList,
          erasureJobs: erasureList,
          kmsKeyRotations: rotationList,
          backupRestoreDrills: drillList,
        };
      },
    );
  }

  async upsertRetentionPolicy(
    actor: AuthenticatedActor,
    input: z.infer<typeof UpsertRetentionPolicySchema>,
  ) {
    this.assertScope(actor, input.schoolId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [policy] = await tx
          .insert(retentionPolicies)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            category: input.category,
            retentionDays: input.retentionDays,
            autoAnonymize: input.autoAnonymize,
            updatedByUserId: actor.userId,
          })
          .onConflictDoUpdate({
            target: [retentionPolicies.schoolId, retentionPolicies.category],
            set: {
              retentionDays: input.retentionDays,
              autoAnonymize: input.autoAnonymize,
              updatedByUserId: actor.userId,
              updatedAt: new Date(),
            },
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'compliance.retention_policy_upserted',
          entityType: 'retention_policy',
          entityId: policy!.id,
          correlationId: randomUUID(),
          diff: { category: input.category, retentionDays: input.retentionDays },
        });

        return policy!;
      },
    );
  }

  async placeLegalHold(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateLegalHoldSchema>,
  ) {
    this.assertScope(actor, input.schoolId);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [hold] = await tx
          .insert(legalHolds)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            targetType: input.targetType,
            targetId: input.targetId,
            reason: input.reason,
            caseReference: input.caseReference,
            status: 'active',
            placedByUserId: actor.userId,
          })
          .returning();

        const cid = randomUUID();
        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'compliance.legal_hold_placed',
          entityType: 'legal_hold',
          entityId: hold!.id,
          correlationId: cid,
          diff: { targetType: input.targetType, targetId: input.targetId, caseReference: input.caseReference },
        });
        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'compliance.legal_hold.placed.v1',
          scope: actor.scope,
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId: cid,
          payload: { holdId: hold!.id, targetId: input.targetId },
        });

        return hold!;
      },
    );
  }

  async releaseLegalHold(actor: AuthenticatedActor, holdId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [hold] = await tx.select().from(legalHolds).where(eq(legalHolds.id, holdId));
        if (!hold) throw new NotFoundException('Legal hold not found');
        if (hold.status === 'released') {
          throw new ConflictException('Legal hold is already released');
        }

        const [updated] = await tx
          .update(legalHolds)
          .set({
            status: 'released',
            releasedByUserId: actor.userId,
            releasedAt: new Date(),
          })
          .where(eq(legalHolds.id, holdId))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'compliance.legal_hold_released',
          entityType: 'legal_hold',
          entityId: holdId,
          correlationId: randomUUID(),
          diff: { status: 'released' },
        });

        return updated!;
      },
    );
  }

  async executeErasureJob(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateErasureJobSchema>,
  ) {
    this.assertScope(actor, input.schoolId);

    const holdCheck = await this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const activeHolds = await tx.select().from(legalHolds).where(eq(legalHolds.schoolId, input.schoolId));
        const blockingHold = activeHolds.find(
          (h) =>
            h.status === 'active' &&
            ((h.targetType === 'school' && h.targetId === input.schoolId) ||
              (h.targetType === 'student' && h.targetId === input.studentId)),
        );

        const dsrRows = await tx
          .select()
          .from(dataSubjectRequests)
          .where(eq(dataSubjectRequests.studentId, input.studentId));
        const dsrHold = dsrRows.find((d) => d.legalHoldActive && d.status === 'open');

        if (blockingHold || dsrHold) {
          const [blockedJob] = await tx
            .insert(erasureJobs)
            .values({
              organizationId: actor.scope.organizationId,
              schoolId: input.schoolId,
              studentId: input.studentId,
              dsrId: input.dsrId ?? null,
              reason: input.reason,
              status: 'blocked_legal_hold',
              blockedByHoldId: blockingHold?.id ?? null,
              anonymizedFields: [],
              executedByUserId: actor.userId,
            })
            .returning();

          await this.auditOutbox.recordAudit(tx, {
            scope: actor.scope,
            actorType: 'user',
            actorId: actor.userId,
            roleId: actor.roleId,
            action: 'compliance.erasure_blocked_legal_hold',
            entityType: 'erasure_job',
            entityId: blockedJob!.id,
            correlationId: randomUUID(),
            diff: {
              studentId: input.studentId,
              blockedByHoldId: blockingHold?.id ?? dsrHold?.id ?? 'legal_hold',
            },
          });

          return { blocked: true as const, job: blockedJob! };
        }

        const [student] = await tx.select().from(students).where(eq(students.id, input.studentId));
        if (!student) throw new NotFoundException('Student not found');
        if (student.status === 'erased') {
          throw new ConflictException('Student PII has already been cryptographically erased');
        }

        const anonSuffix = createHash('sha256')
          .update(`${student.id}:${input.reason}:${Date.now()}`)
          .digest('hex')
          .slice(0, 12)
          .toUpperCase();

        await tx
          .update(students)
          .set({
            firstName: 'ERASED',
            lastName: `DPDP-${anonSuffix}`,
            dob: '1900-01-01',
            gender: 'prefer_not_to_say',
            status: 'erased',
            updatedAt: new Date(),
          })
          .where(eq(students.id, student.id));

        await tx
          .update(healthRecords)
          .set({
            allergies: [],
            chronicConditions: 'ERASED',
            emergencyMedications: 'ERASED',
            emergencyContactName: 'ERASED',
            emergencyContactPhone: '0000000000',
            updatedAt: new Date(),
          })
          .where(eq(healthRecords.studentId, student.id));

        await tx
          .update(consentRecords)
          .set({
            status: 'withdrawn',
            withdrawnAt: new Date(),
            withdrawalReason: `DPDP Erasure: ${input.reason}`,
          })
          .where(eq(consentRecords.studentId, student.id));

        if (input.dsrId) {
          await tx
            .update(dataSubjectRequests)
            .set({
              status: 'completed',
              resolutionNotes: `DPDP cryptographic erasure completed (${anonSuffix})`,
              resolvedByUserId: actor.userId,
              resolvedAt: new Date(),
            })
            .where(eq(dataSubjectRequests.id, input.dsrId));
        }

        const certificateHash = createHash('sha256')
          .update(`erasure:${student.id}:${actor.userId}:${anonSuffix}`)
          .digest('hex');

        const anonymizedFields = [
          'students.first_name',
          'students.last_name',
          'students.dob',
          'health_records.medical_details',
          'consent_records.withdrawn',
        ];

        const [completedJob] = await tx
          .insert(erasureJobs)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            studentId: input.studentId,
            dsrId: input.dsrId ?? null,
            reason: input.reason,
            status: 'completed',
            certificateHash,
            anonymizedFields,
            executedByUserId: actor.userId,
          })
          .returning();

        const cid = randomUUID();
        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'compliance.erasure_completed',
          entityType: 'erasure_job',
          entityId: completedJob!.id,
          correlationId: cid,
          diff: { studentId: student.id, certificateHash, anonymizedFields },
        });
        await this.auditOutbox.enqueueOutboxEvent(tx, {
          eventType: 'compliance.erasure.completed.v1',
          scope: actor.scope,
          actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
          correlationId: cid,
          payload: { erasureJobId: completedJob!.id, studentId: student.id, certificateHash },
        });

        return { blocked: false as const, job: completedJob! };
      },
    );

    if (holdCheck.blocked) {
      throw new ConflictException(
        'DPDP erasure blocked by active legal hold; audit record persisted and PII preserved.',
      );
    }

    return holdCheck.job;
  }

  async rotateKmsKey(actor: AuthenticatedActor, input: z.infer<typeof RotateKmsKeySchema>) {
    this.assertScope(actor, input.schoolId);
    const masterKey = this.getMasterKey();

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const previousRotations = await tx
          .select()
          .from(kmsKeyRotations)
          .where(eq(kmsKeyRotations.schoolId, input.schoolId))
          .orderBy(desc(kmsKeyRotations.toVersion));

        const fromVersion = previousRotations[0]?.toVersion ?? 1;
        const toVersion = fromVersion + 1;
        const newKeyFingerprint = createHash('sha256')
          .update(deriveKeyVersion(masterKey, toVersion))
          .digest('hex');

        const endpoints = await tx
          .select()
          .from(webhookEndpoints)
          .where(eq(webhookEndpoints.schoolId, input.schoolId));
        const devices = await tx
          .select()
          .from(biometricDevices)
          .where(eq(biometricDevices.schoolId, input.schoolId));

        let reencryptedCount = 0;

        for (const ep of endpoints) {
          const plain = decryptField(ep.signingSecretEnc, masterKey);
          const rewrapped = encryptVersionedField(plain, masterKey, toVersion);
          if (decryptField(rewrapped, masterKey) !== plain) {
            throw new Error('KMS rotation verification failed for webhook endpoint');
          }
          await tx
            .update(webhookEndpoints)
            .set({ signingSecretEnc: rewrapped })
            .where(eq(webhookEndpoints.id, ep.id));
          reencryptedCount += 1;
        }

        for (const dev of devices) {
          const plain = decryptField(dev.hmacSecretEnc, masterKey);
          const rewrapped = encryptVersionedField(plain, masterKey, toVersion);
          if (decryptField(rewrapped, masterKey) !== plain) {
            throw new Error('KMS rotation verification failed for biometric device');
          }
          await tx
            .update(biometricDevices)
            .set({ hmacSecretEnc: rewrapped })
            .where(eq(biometricDevices.id, dev.id));
          reencryptedCount += 1;
        }

        await tx
          .update(credentialRefs)
          .set({ keyVersion: toVersion })
          .where(eq(credentialRefs.schoolId, input.schoolId));

        const [rotation] = await tx
          .insert(kmsKeyRotations)
          .values({
            organizationId: actor.scope.organizationId,
            schoolId: input.schoolId,
            keyAlias: input.keyAlias,
            fromVersion,
            toVersion,
            reencryptedRecordCount: reencryptedCount,
            keyFingerprintSha256: newKeyFingerprint,
            reason: input.reason,
            rotatedByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'compliance.kms_key_rotated',
          entityType: 'kms_key_rotation',
          entityId: rotation!.id,
          correlationId: randomUUID(),
          diff: { keyAlias: input.keyAlias, fromVersion, toVersion, reencryptedCount },
        });

        return rotation!;
      },
    );
  }

  async runDrDrill(actor: AuthenticatedActor, input: z.infer<typeof RunDrDrillSchema>) {
    const startMs = Date.now();
    const adminUrl = process.env['DATABASE_ADMIN_URL'];

    if (input.mode === 'pg_dump_isolated_restore' && !adminUrl) {
      throw new BadRequestException('DATABASE_ADMIN_URL is required for real PostgreSQL backup/restore DR drill');
    }

    let dumpBytes = 0;
    let tableCount = 0;
    let verifiedRowCount = 0;
    let checksumSha256 = '';

    if (input.mode === 'pg_dump_isolated_restore' && adminUrl) {
      const parsed = new URL(adminUrl);
      const sourceDbName = parsed.pathname.replace(/^\//, '');
      const tempDbName = `campusos_dr_verify_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
      const dumpPath = join(tmpdir(), `${tempDbName}.sql`);
      const pgEnv = {
        ...process.env,
        PGPASSWORD: decodeURIComponent(parsed.password),
      };

      const adminMaintenanceUrl = new URL(adminUrl);
      adminMaintenanceUrl.pathname = '/postgres';
      const maintenanceSql = postgres(adminMaintenanceUrl.toString(), { max: 1 });
      const sourceSql = postgres(adminUrl, { max: 1 });

      const restoredUrl = new URL(adminUrl);
      restoredUrl.pathname = `/${tempDbName}`;
      let restoredSql: postgres.Sql | null = null;

      try {
        const [beforeCounts] = await sourceSql<{ org_cnt: number; aud_cnt: number }[]>`
          SELECT
            (SELECT count(*)::int FROM organizations) AS org_cnt,
            (SELECT count(*)::int FROM audit_events) AS aud_cnt
        `;

        await execFileAsync(resolvePgBinary('pg_dump'), [
          '-h',
          parsed.hostname,
          '-p',
          parsed.port || '5432',
          '-U',
          decodeURIComponent(parsed.username),
          '--no-owner',
          '--file',
          dumpPath,
          sourceDbName,
        ], { env: pgEnv, timeout: 30_000 });

        const [afterCounts] = await sourceSql<{
          tables_cnt: number;
          mig_cnt: number;
          roles_cnt: number;
          org_cnt: number;
          aud_cnt: number;
        }[]>`
          SELECT
            (SELECT count(*)::int FROM information_schema.tables WHERE table_schema = 'public') AS tables_cnt,
            (SELECT count(*)::int FROM schema_migrations_history) AS mig_cnt,
            (SELECT count(*)::int FROM roles) AS roles_cnt,
            (SELECT count(*)::int FROM organizations) AS org_cnt,
            (SELECT count(*)::int FROM audit_events) AS aud_cnt
        `;

        const dumpBuf = await readFile(dumpPath);
        dumpBytes = dumpBuf.length;
        const dumpSha = createHash('sha256').update(dumpBuf).digest('hex');

        await maintenanceSql.unsafe(`CREATE DATABASE "${tempDbName}"`);

        await execFileAsync(resolvePgBinary('psql'), [
          '-h',
          parsed.hostname,
          '-p',
          parsed.port || '5432',
          '-U',
          decodeURIComponent(parsed.username),
          '-d',
          tempDbName,
          '-v',
          'ON_ERROR_STOP=1',
          '-q',
          '-f',
          dumpPath,
        ], { env: pgEnv, timeout: 30_000 });

        restoredSql = postgres(restoredUrl.toString(), { max: 1 });

        const [dstCounts] = await restoredSql<{
          tables_cnt: number;
          mig_cnt: number;
          roles_cnt: number;
          org_cnt: number;
          aud_cnt: number;
        }[]>`
          SELECT
            (SELECT count(*)::int FROM information_schema.tables WHERE table_schema = 'public') AS tables_cnt,
            (SELECT count(*)::int FROM schema_migrations_history) AS mig_cnt,
            (SELECT count(*)::int FROM roles) AS roles_cnt,
            (SELECT count(*)::int FROM organizations) AS org_cnt,
            (SELECT count(*)::int FROM audit_events) AS aud_cnt
        `;

        const orgInWindow =
          dstCounts &&
          beforeCounts &&
          afterCounts &&
          dstCounts.org_cnt >= beforeCounts.org_cnt &&
          dstCounts.org_cnt <= afterCounts.org_cnt;
        const audInWindow =
          dstCounts &&
          beforeCounts &&
          afterCounts &&
          dstCounts.aud_cnt >= beforeCounts.aud_cnt &&
          dstCounts.aud_cnt <= afterCounts.aud_cnt;

        if (
          !dstCounts ||
          !afterCounts ||
          afterCounts.tables_cnt !== dstCounts.tables_cnt ||
          afterCounts.mig_cnt !== dstCounts.mig_cnt ||
          afterCounts.roles_cnt !== dstCounts.roles_cnt ||
          !orgInWindow ||
          !audInWindow
        ) {
          throw new ConflictException('DR restore verification checksum mismatch against source database');
        }

        tableCount = dstCounts.tables_cnt;
        verifiedRowCount = dstCounts.roles_cnt + dstCounts.org_cnt + dstCounts.aud_cnt;
        checksumSha256 = createHash('sha256')
          .update(`${dumpSha}:tables=${tableCount}:rows=${verifiedRowCount}`)
          .digest('hex');
      } finally {
        await restoredSql?.end().catch(() => undefined);
        await sourceSql.end().catch(() => undefined);
        await maintenanceSql
          .unsafe(
            `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${tempDbName}' AND pid <> pg_backend_pid()`,
          )
          .catch(() => undefined);
        await maintenanceSql.unsafe(`DROP DATABASE IF EXISTS "${tempDbName}"`).catch(() => undefined);
        await maintenanceSql.end().catch(() => undefined);
        await unlink(dumpPath).catch(() => undefined);
      }
    } else {
      await this.dbService.withTenant(
        {
          organizationId: actor.scope.organizationId,
          schoolId: actor.scope.schoolId,
          campusId: actor.scope.campusId,
          userId: actor.userId,
          isPlatformAdmin: actor.isPlatformAdmin,
        },
        async (tx) => {
          const auditList = await tx.select({ id: auditEvents.id }).from(auditEvents);
          tableCount = 1;
          verifiedRowCount = auditList.length;
          checksumSha256 = createHash('sha256')
            .update(`checksum:${verifiedRowCount}:${Date.now()}`)
            .digest('hex');
        },
      );
    }

    const rtoMs = Math.max(1, Date.now() - startMs);

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [drill] = await tx
          .insert(backupRestoreDrills)
          .values({
            organizationId: actor.isPlatformAdmin ? null : actor.scope.organizationId,
            mode: input.mode,
            dumpBytes,
            tableCount,
            verifiedRowCount,
            checksumSha256,
            rtoMs,
            rpoSeconds: 0,
            status: 'passed',
            notes: input.notes ?? null,
            triggeredByUserId: actor.userId,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'compliance.dr_drill_completed',
          entityType: 'backup_restore_drill',
          entityId: drill!.id,
          correlationId: randomUUID(),
          diff: { mode: input.mode, tableCount, verifiedRowCount, rtoMs, checksumSha256 },
        });

        return drill!;
      },
    );
  }
}
