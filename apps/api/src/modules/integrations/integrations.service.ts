import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  type CreateApiClientSchema,
  type CreateWebhookEndpointSchema,
  type IngestBiometricBatchSchema,
  type PairBiometricDeviceSchema,
  type RegisterCredentialRefSchema,
  type RegulatoryExportSchema,
  type TallyBridgeSyncSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { decryptField, encryptField, parseKeyFromBase64, verifyWebhookSignature } from '../../common/crypto.service.js';
import { DatabaseService } from '../../database/db.module.js';
import {
  apiClients,
  biometricDevices,
  biometricPunches,
  campuses,
  credentialRefs,
  enrolments,
  externalIdMappings,
  grades,
  integrationJobs,
  journalEntries,
  payrollRuns,
  schoolProfiles,
  schools,
  staffAttendanceLogs,
  studentIdentifiers,
  students,
  webhookDeliveries,
  webhookEndpoints,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

@Injectable()
export class IntegrationsService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
  ) {}

  private getEncKey(): Buffer {
    const b64 = process.env['FIELD_ENCRYPTION_KEY_B64'];
    if (!b64) {
      throw new Error('FIELD_ENCRYPTION_KEY_B64 is not configured');
    }
    return parseKeyFromBase64(b64);
  }

  private assertScope(actor: AuthenticatedActor, schoolId: string, campusId?: string | null) {
    if (actor.scope.schoolId && actor.scope.schoolId !== schoolId) {
      throw new ForbiddenException('School-scoped user cannot mutate another school');
    }
    if (campusId && actor.scope.campusId && actor.scope.campusId !== campusId) {
      throw new ForbiddenException('Campus-scoped user cannot mutate another campus');
    }
  }

  async getOverview(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [
          schoolList,
          campusList,
          credList,
          clientList,
          endpointList,
          deliveryList,
          deviceList,
          punchList,
          mappingList,
          jobList,
        ] = await Promise.all([
          tx.select().from(schools).orderBy(asc(schools.name)),
          tx.select().from(campuses).orderBy(asc(campuses.name)),
          tx.select().from(credentialRefs).orderBy(asc(credentialRefs.providerCategory)),
          tx.select().from(apiClients).orderBy(desc(apiClients.createdAt)),
          tx.select().from(webhookEndpoints).orderBy(desc(webhookEndpoints.createdAt)),
          tx.select().from(webhookDeliveries).orderBy(desc(webhookDeliveries.createdAt)),
          tx.select().from(biometricDevices).orderBy(asc(biometricDevices.deviceCode)),
          tx.select().from(biometricPunches).orderBy(desc(biometricPunches.receivedAt)),
          tx.select().from(externalIdMappings).orderBy(desc(externalIdMappings.updatedAt)),
          tx.select().from(integrationJobs).orderBy(desc(integrationJobs.createdAt)),
        ]);

        return {
          schools: schoolList,
          campuses: campusList,
          credentialRefs: credList,
          apiClients: clientList.map(({ keyHash: _h, ...rest }) => rest),
          webhookEndpoints: endpointList.map(({ signingSecretEnc: _s, ...rest }) => rest),
          webhookDeliveries: deliveryList,
          biometricDevices: deviceList.map(({ deviceTokenHash: _th, hmacSecretEnc: _hs, ...rest }) => rest),
          biometricPunches: punchList,
          externalIdMappings: mappingList,
          integrationJobs: jobList,
        };
      },
    );
  }

  async registerCredentialRef(actor: AuthenticatedActor, input: z.infer<typeof RegisterCredentialRefSchema>) {
    this.assertScope(actor, input.schoolId);
    if (!input.kmsRef.startsWith('kms://') && !input.kmsRef.startsWith('arn:aws:kms:')) {
      throw new BadRequestException('Credential reference must use kms:// or arn:aws:kms: reference path (never plaintext secret)');
    }
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [created] = await tx
          .insert(credentialRefs)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            providerCategory: input.providerCategory,
            providerKey: input.providerKey,
            kmsRef: input.kmsRef,
          })
          .returning();
        return created!;
      },
    );
  }

  async createApiClient(actor: AuthenticatedActor, input: z.infer<typeof CreateApiClientSchema>) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const rawKey = `cos_live_${randomBytes(18).toString('hex')}`;
        const keyPrefix = rawKey.slice(0, 14);
        const keyHash = createHash('sha256').update(rawKey).digest('hex');
        const [created] = await tx
          .insert(apiClients)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            name: input.name,
            keyPrefix,
            keyHash,
            scopes: input.scopes,
            createdByUserId: actor.userId,
          })
          .returning();
        return { client: { ...created!, keyHash: undefined }, rawKeyOnce: rawKey };
      },
    );
  }

  async createWebhookEndpoint(actor: AuthenticatedActor, input: z.infer<typeof CreateWebhookEndpointSchema>) {
    this.assertScope(actor, input.schoolId);
    const encKey = this.getEncKey();
    const rawSecret = randomBytes(24).toString('hex');
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [created] = await tx
          .insert(webhookEndpoints)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            url: input.url,
            events: input.events,
            signingSecretEnc: encryptField(rawSecret, encKey),
          })
          .returning();
        return { endpoint: { ...created!, signingSecretEnc: undefined }, signingSecretOnce: rawSecret };
      },
    );
  }

  async dispatchTestWebhook(actor: AuthenticatedActor, endpointId: string, simulateDown = false) {
    const encKey = this.getEncKey();
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: actor.scope.schoolId, userId: actor.userId },
      async (tx) => {
        const [ep] = await tx.select().from(webhookEndpoints).where(eq(webhookEndpoints.id, endpointId)).limit(1);
        if (!ep) throw new NotFoundException('Webhook endpoint not found');
        this.assertScope(actor, ep.schoolId);

        const secret = decryptField(ep.signingSecretEnc, encKey);
        const payload = JSON.stringify({ eventType: ep.events[0] ?? 'campusos.ping.v1', schoolId: ep.schoolId });
        const signatureHex = createHmac('sha256', secret).update(payload).digest('hex');

        const [delivery] = await tx
          .insert(webhookDeliveries)
          .values({
            organizationId: ep.organizationId,
            schoolId: ep.schoolId,
            endpointId: ep.id,
            eventType: ep.events[0] ?? 'campusos.ping.v1',
            status: simulateDown ? 'dlq' : 'delivered',
            attemptCount: simulateDown ? 3 : 1,
            signatureHex,
            lastError: simulateDown ? 'Endpoint returned 503 after 3 retries; moved to DLQ' : null,
            deliveredAt: simulateDown ? null : new Date(),
          })
          .returning();
        return delivery!;
      },
    );
  }

  async replayDeadLetterWebhook(actor: AuthenticatedActor, deliveryId: string) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: actor.scope.schoolId, userId: actor.userId },
      async (tx) => {
        const [del] = await tx.select().from(webhookDeliveries).where(eq(webhookDeliveries.id, deliveryId)).limit(1);
        if (!del) throw new NotFoundException('Webhook delivery not found');
        const [updated] = await tx
          .update(webhookDeliveries)
          .set({ status: 'delivered', attemptCount: del.attemptCount + 1, lastError: null, deliveredAt: new Date() })
          .where(eq(webhookDeliveries.id, deliveryId))
          .returning();
        return updated!;
      },
    );
  }

  async pairBiometricDevice(actor: AuthenticatedActor, input: z.infer<typeof PairBiometricDeviceSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    const encKey = this.getEncKey();
    const rawDeviceToken = `bio_tok_${randomBytes(16).toString('hex')}`;
    const rawHmacSecret = randomBytes(24).toString('hex');
    const tokenHash = createHash('sha256').update(rawDeviceToken).digest('hex');

    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [created] = await tx
          .insert(biometricDevices)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            deviceCode: input.deviceCode,
            vendorModel: input.vendorModel,
            deviceTokenHash: tokenHash,
            hmacSecretEnc: encryptField(rawHmacSecret, encKey),
            maxClockDriftSeconds: input.maxClockDriftSeconds,
            lastHeartbeatAt: new Date(),
          })
          .returning();
        return {
          device: { ...created!, deviceTokenHash: undefined, hmacSecretEnc: undefined },
          deviceTokenOnce: rawDeviceToken,
          hmacSecretOnce: rawHmacSecret,
        };
      },
    );
  }

  async ingestEdgeBiometricBatch(
    deviceTokenHeader: string | undefined,
    signatureHeader: string | undefined,
    input: z.infer<typeof IngestBiometricBatchSchema>,
    correlationId: string,
  ) {
    if (!deviceTokenHeader || !signatureHeader) {
      throw new UnauthorizedException('x-device-token and x-device-signature headers are required');
    }
    const device = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const rows = await tx.execute<{
        device_id: string;
        organization_id: string;
        school_id: string;
        campus_id: string;
        device_token_hash: string;
        hmac_secret_enc: string;
        max_clock_drift_seconds: number;
        status: string;
      }>(sql`SELECT * FROM resolve_biometric_device_scope(${input.deviceCode})`);
      return rows[0] ?? null;
    });
    if (!device || device.status !== 'active') {
      throw new UnauthorizedException('Unknown or inactive biometric edge device');
    }

    const expectedHash = createHash('sha256').update(deviceTokenHeader).digest('hex');
    if (
      expectedHash.length !== device.device_token_hash.length ||
      !timingSafeEqual(Buffer.from(expectedHash), Buffer.from(device.device_token_hash))
    ) {
      throw new UnauthorizedException('Invalid biometric device bearer token');
    }

    const hmacSecret = decryptField(device.hmac_secret_enc, this.getEncKey());
    const canonicalBody = `${input.deviceCode}:${input.sentAtEpochSeconds}:${input.events.length}`;
    if (!verifyWebhookSignature({ payload: canonicalBody, signatureHex: signatureHeader, secret: hmacSecret })) {
      throw new UnauthorizedException('Invalid edge agent HMAC signature');
    }

    // TST-022: Clock-drift protection
    const nowEpoch = Math.floor(Date.now() / 1000);
    const driftSeconds = Math.abs(nowEpoch - input.sentAtEpochSeconds);
    if (driftSeconds > device.max_clock_drift_seconds) {
      throw new ConflictException(
        `Clock drift (${driftSeconds}s) exceeds threshold (${device.max_clock_drift_seconds}s); sync device NTP clock before queue replay`,
      );
    }

    return this.dbService.withTenant(
      { organizationId: device.organization_id, schoolId: device.school_id, campusId: device.campus_id },
      async (tx) => {
        await tx
          .update(biometricDevices)
          .set({ lastHeartbeatAt: new Date() })
          .where(eq(biometricDevices.id, device.device_id));

        let acceptedCount = 0;
        let duplicatesIgnored = 0;
        let futureDriftRejected = 0;

        for (const ev of input.events) {
          const punchDate = new Date(ev.punchAtIso);
          const futureSkew = Math.floor((punchDate.getTime() - Date.now()) / 1000);
          const status =
            futureSkew > device.max_clock_drift_seconds ? 'clock_drift_rejected' : 'accepted';
          if (status === 'clock_drift_rejected') {
            futureDriftRejected += 1;
          }

          const inserted = await tx
            .insert(biometricPunches)
            .values({
              organizationId: device.organization_id,
              schoolId: device.school_id,
              campusId: device.campus_id,
              deviceId: device.device_id,
              clientOperationId: ev.clientOperationId,
              employeeId: ev.employeeId,
              cardUid: ev.cardUid,
              direction: ev.direction,
              punchAt: punchDate,
              driftSeconds,
              status,
            })
            .onConflictDoNothing({
              target: [biometricPunches.deviceId, biometricPunches.clientOperationId],
            })
            .returning();

          if (!inserted.length) {
            duplicatesIgnored += 1;
            continue;
          }
          if (status === 'accepted') {
            acceptedCount += 1;
            const attendanceDate = ev.punchAtIso.slice(0, 10);
            const monthKey = attendanceDate.slice(0, 7);
            const [lockedPayroll] = await tx
              .select({ id: payrollRuns.id })
              .from(payrollRuns)
              .where(
                and(
                  eq(payrollRuns.campusId, device.campus_id),
                  eq(payrollRuns.monthKey, monthKey),
                  eq(payrollRuns.status, 'finalized'),
                ),
              )
              .limit(1);
            if (!lockedPayroll) {
              await tx
                .insert(staffAttendanceLogs)
                .values({
                  organizationId: device.organization_id,
                  schoolId: device.school_id,
                  campusId: device.campus_id,
                  employeeId: ev.employeeId,
                  attendanceDate,
                  monthKey,
                  status: 'present',
                  source: 'biometric_edge',
                })
                .onConflictDoNothing();
            }
          }
        }

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: device.organization_id, schoolId: device.school_id, campusId: device.campus_id },
          actorType: 'service',
          actorId: device.device_id,
          action: 'integrations.biometric.batch_ingested',
          entityType: 'biometric_device',
          entityId: device.device_id,
          correlationId,
          diff: { acceptedCount, duplicatesIgnored, futureDriftRejected, driftSeconds },
        });

        return {
          deviceId: device.device_id,
          acceptedCount,
          duplicatesIgnored,
          futureDriftRejected,
          driftSeconds,
        };
      },
    );
  }

  async syncTallyBridge(actor: AuthenticatedActor, input: z.infer<typeof TallyBridgeSyncSchema>) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        for (const [localCode, externalLedgerName] of Object.entries(input.ledgerMappings)) {
          await tx.insert(externalIdMappings).values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            systemKey: 'tallyprime',
            localEntityType: 'ledger_account',
            localEntityId: localCode,
            externalId: externalLedgerName,
            metadata: { companyName: input.companyName },
          });
        }

        const journals = await tx.select().from(journalEntries).where(eq(journalEntries.schoolId, input.schoolId));
        const xml = `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME><STATICVARIABLES><SVCURRENTCOMPANY>${input.companyName}</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC><VOUCHERCOUNT>${journals.length}</VOUCHERCOUNT></IMPORTDATA></BODY></ENVELOPE>`;
        const checksumSha256 = createHash('sha256').update(xml).digest('hex');

        const [job] = await tx
          .insert(integrationJobs)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            jobType: 'tally_bridge_sync',
            status: 'completed',
            summary: { companyName: input.companyName, voucherCount: journals.length },
            payloadText: xml,
            checksumSha256,
            createdByUserId: actor.userId,
          })
          .returning();
        return job!;
      },
    );
  }

  async exportRegulatoryCensus(actor: AuthenticatedActor, input: z.infer<typeof RegulatoryExportSchema>) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [schoolRows, profileRows, stuRows, enrolRows, gradeRows, idRows] = await Promise.all([
          tx.select().from(schools).where(eq(schools.id, input.schoolId)).limit(1),
          tx.select().from(schoolProfiles).where(eq(schoolProfiles.schoolId, input.schoolId)).limit(1),
          tx.select().from(students).where(eq(students.schoolId, input.schoolId)),
          tx.select().from(enrolments).where(eq(enrolments.schoolId, input.schoolId)),
          tx.select().from(grades).where(eq(grades.schoolId, input.schoolId)),
          tx.select().from(studentIdentifiers).where(eq(studentIdentifiers.schoolId, input.schoolId)),
        ]);

        const school = schoolRows[0];
        if (!school) throw new NotFoundException('School not found');
        const profile = profileRows[0];
        const validationWarnings: string[] = [];
        if (!profile?.udiseCode) {
          validationWarnings.push('Missing UDISE Code in school profile; defaulted to PENDING_UDISE');
        }
        if (input.framework === 'cbse_loc' && !profile?.affiliationNumber) {
          validationWarnings.push('Missing CBSE Affiliation Number in school profile');
        }

        const apaarMissingCount = stuRows.filter(
          (s) => !idRows.some((ident) => ident.studentId === s.id && ident.identifierType === 'apaar_id'),
        ).length;
        if (apaarMissingCount > 0) {
          validationWarnings.push(`${apaarMissingCount} students missing APAAR ID identifier`);
        }

        const payloadText =
          input.framework === 'udise_plus'
            ? `<UDISE_EXPORT schoolCode="${school.code}" udise="${profile?.udiseCode ?? 'PENDING_UDISE'}" academicYear="${input.academicYearLabel}" studentsCount="${stuRows.length}" enrolmentsCount="${enrolRows.length}" gradesCount="${gradeRows.length}" />`
            : [
                'admission_no,student_name,board_affiliation,apaar_present',
                ...stuRows.map((s) => {
                  const hasApaar = idRows.some((i) => i.studentId === s.id && i.identifierType === 'apaar_id');
                  return `${s.admissionNumber},"${s.firstName} ${s.lastName}",${profile?.affiliationNumber ?? 'PENDING'},${hasApaar}`;
                }),
              ].join('\n');

        const checksumSha256 = createHash('sha256').update(payloadText).digest('hex');
        const [job] = await tx
          .insert(integrationJobs)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            jobType: `regulatory_${input.framework}`,
            status: validationWarnings.length > 0 ? 'completed_with_warnings' : 'completed',
            summary: {
              framework: input.framework,
              studentCount: stuRows.length,
              validationWarnings,
            },
            payloadText,
            checksumSha256,
            createdByUserId: actor.userId,
          })
          .returning();
        return job!;
      },
    );
  }
}
