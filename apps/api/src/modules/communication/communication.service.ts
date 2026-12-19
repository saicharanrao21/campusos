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
  type CreateCampaignSchema,
  type CreateMessageTemplateSchema,
  type CreateThreadSchema,
  type DispatchNotificationSchema,
  type DlrWebhookSchema,
  type PostThreadMessageSchema,
  type RegisterPushDeviceSchema,
  type TopupCommWalletSchema,
  type UpdateNotificationPrefSchema,
  type UpsertCommPolicySchema,
  type UpsertCommProviderSchema,
} from '@campusos/contracts';
import { and, asc, desc, eq, gte, sql } from 'drizzle-orm';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import type { CampusOsTransaction } from '../../database/rls.js';
import {
  campuses,
  communicationCampaigns,
  communicationPolicies,
  communicationProviders,
  communicationThreadMessages,
  communicationThreads,
  communicationUsageLedger,
  communicationWallets,
  deliveryAttempts,
  messages,
  messageTemplates,
  notificationPreferences,
  pushRegistrations,
  schools,
  students,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

@Injectable()
export class CommunicationService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
  ) {}

  private assertScope(actor: AuthenticatedActor, schoolId: string, campusId?: string | null) {
    if (actor.scope.schoolId && actor.scope.schoolId !== schoolId) {
      throw new ForbiddenException('School-scoped user cannot mutate another school');
    }
    if (campusId && actor.scope.campusId && actor.scope.campusId !== campusId) {
      throw new ForbiddenException('Campus-scoped user cannot mutate another campus');
    }
  }

  private currentIstHour(): number {
    const now = new Date();
    const totalMins = now.getUTCHours() * 60 + now.getUTCMinutes() + 330; // +05:30 IST
    return Math.floor(totalMins / 60) % 24;
  }

  private isInQuietHours(startHour: number, endHour: number, hourIst: number): boolean {
    if (startHour === endHour) return false;
    if (startHour > endHour) {
      return hourIst >= startHour || hourIst < endHour;
    }
    return hourIst >= startHour && hourIst < endHour;
  }

  private renderTemplate(body: string, variables: Record<string, string>): string {
    return body.replace(/\{\{(\w+)\}\}/g, (_, key: string) => variables[key] ?? `{{${key}}}`);
  }

  private async debitWalletIfConfigured(
    tx: CampusOsTransaction,
    organizationId: string,
    schoolId: string,
    channel: string,
    amountPaise: number,
    referenceId: string,
    description: string,
  ) {
    if (amountPaise <= 0 || channel === 'in_app') return;
    const [wallet] = await tx
      .select()
      .from(communicationWallets)
      .where(eq(communicationWallets.schoolId, schoolId))
      .limit(1);
    if (!wallet) return; // Credits wallet optional unless topped up
    if (wallet.balancePaise < amountPaise) {
      throw new ConflictException(
        `Insufficient school communication credits (${wallet.balancePaise}p < ${amountPaise}p)`,
      );
    }
    const nextBalance = wallet.balancePaise - amountPaise;
    await tx
      .update(communicationWallets)
      .set({ balancePaise: nextBalance, updatedAt: new Date() })
      .where(eq(communicationWallets.id, wallet.id));
    await tx.insert(communicationUsageLedger).values({
      organizationId,
      schoolId,
      walletId: wallet.id,
      entryType: 'debit_dispatch',
      channel,
      amountPaise,
      balanceAfterPaise: nextBalance,
      referenceId,
      description,
    });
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
          providerList,
          templateList,
          policyList,
          prefList,
          walletList,
          ledgerList,
          campaignList,
          messageList,
          attemptList,
          threadList,
          studentList,
        ] = await Promise.all([
          tx.select().from(schools).orderBy(asc(schools.name)),
          tx.select().from(campuses).orderBy(asc(campuses.name)),
          tx.select().from(communicationProviders).orderBy(asc(communicationProviders.priority)),
          tx.select().from(messageTemplates).orderBy(desc(messageTemplates.createdAt)),
          tx.select().from(communicationPolicies),
          tx.select().from(notificationPreferences).orderBy(desc(notificationPreferences.updatedAt)),
          tx.select().from(communicationWallets),
          tx.select().from(communicationUsageLedger).orderBy(desc(communicationUsageLedger.createdAt)),
          tx.select().from(communicationCampaigns).orderBy(desc(communicationCampaigns.createdAt)),
          tx.select().from(messages).orderBy(desc(messages.createdAt)),
          tx.select().from(deliveryAttempts).orderBy(desc(deliveryAttempts.createdAt)),
          tx.select().from(communicationThreads).orderBy(desc(communicationThreads.createdAt)),
          tx.select().from(students).orderBy(asc(students.firstName)),
        ]);

        return {
          schools: schoolList,
          campuses: campusList,
          providers: providerList,
          templates: templateList,
          policies: policyList,
          preferences: prefList,
          wallets: walletList,
          usageLedger: ledgerList,
          campaigns: campaignList,
          messages: messageList,
          deliveryAttempts: attemptList,
          threads: threadList,
          students: studentList.map((s) => ({
            id: s.id,
            fullName: `${s.firstName} ${s.lastName}`.trim(),
            admissionNumber: s.admissionNumber,
          })),
        };
      },
    );
  }

  async upsertProvider(actor: AuthenticatedActor, input: z.infer<typeof UpsertCommProviderSchema>) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [saved] = await tx
          .insert(communicationProviders)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            channel: input.channel,
            providerKey: input.providerKey,
            dltEntityId: input.dltEntityId ?? null,
            senderHeader: input.senderHeader ?? null,
            isActive: input.isActive,
            isHealthy: input.isHealthy,
            priority: input.priority,
            costPerUnitPaise: input.costPerUnitPaise,
          })
          .onConflictDoUpdate({
            target: [
              communicationProviders.schoolId,
              communicationProviders.channel,
              communicationProviders.providerKey,
            ],
            set: {
              dltEntityId: input.dltEntityId ?? null,
              senderHeader: input.senderHeader ?? null,
              isActive: input.isActive,
              isHealthy: input.isHealthy,
              priority: input.priority,
              costPerUnitPaise: input.costPerUnitPaise,
              updatedAt: new Date(),
            },
          })
          .returning();
        return saved!;
      },
    );
  }

  async createTemplate(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateMessageTemplateSchema>,
  ) {
    this.assertScope(actor, input.schoolId);
    if (input.channel === 'sms' && !input.dltTemplateId?.trim()) {
      throw new BadRequestException('SMS templates require a registered TRAI DLT Template ID');
    }
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [saved] = await tx
          .insert(messageTemplates)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            code: input.code,
            name: input.name,
            channel: input.channel,
            locale: input.locale,
            dltTemplateId: input.dltTemplateId ?? null,
            subject: input.subject ?? null,
            bodyTemplate: input.bodyTemplate,
            variables: input.variables,
            status: input.approveImmediately ? 'approved' : 'draft',
          })
          .onConflictDoUpdate({
            target: [messageTemplates.schoolId, messageTemplates.code, messageTemplates.locale],
            set: {
              name: input.name,
              dltTemplateId: input.dltTemplateId ?? null,
              subject: input.subject ?? null,
              bodyTemplate: input.bodyTemplate,
              variables: input.variables,
              status: input.approveImmediately ? 'approved' : 'draft',
            },
          })
          .returning();
        return saved!;
      },
    );
  }

  async upsertPolicy(actor: AuthenticatedActor, input: z.infer<typeof UpsertCommPolicySchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [saved] = await tx
          .insert(communicationPolicies)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            quietStartHour: input.quietStartHour,
            quietEndHour: input.quietEndHour,
            dailyCapPerRecipient: input.dailyCapPerRecipient,
            allowEmergencyBypass: input.allowEmergencyBypass,
            fallbackToSms: input.fallbackToSms,
          })
          .onConflictDoUpdate({
            target: [communicationPolicies.campusId],
            set: {
              quietStartHour: input.quietStartHour,
              quietEndHour: input.quietEndHour,
              dailyCapPerRecipient: input.dailyCapPerRecipient,
              allowEmergencyBypass: input.allowEmergencyBypass,
              fallbackToSms: input.fallbackToSms,
              updatedAt: new Date(),
            },
          })
          .returning();
        return saved!;
      },
    );
  }

  async updatePreference(
    actor: AuthenticatedActor,
    input: z.infer<typeof UpdateNotificationPrefSchema>,
  ) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [saved] = await tx
          .insert(notificationPreferences)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            recipientUserId: input.recipientUserId ?? null,
            recipientContact: input.recipientContact,
            smsOptIn: input.smsOptIn,
            whatsappOptIn: input.whatsappOptIn,
            emailSuppressed: input.emailSuppressed,
            pushOptIn: input.pushOptIn,
            quietHoursDnd: input.quietHoursDnd,
          })
          .onConflictDoUpdate({
            target: [notificationPreferences.schoolId, notificationPreferences.recipientContact],
            set: {
              recipientUserId: input.recipientUserId ?? null,
              smsOptIn: input.smsOptIn,
              whatsappOptIn: input.whatsappOptIn,
              emailSuppressed: input.emailSuppressed,
              pushOptIn: input.pushOptIn,
              quietHoursDnd: input.quietHoursDnd,
              updatedAt: new Date(),
            },
          })
          .returning();
        return saved!;
      },
    );
  }

  async topupWallet(
    actor: AuthenticatedActor,
    input: z.infer<typeof TopupCommWalletSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        let [wallet] = await tx
          .select()
          .from(communicationWallets)
          .where(eq(communicationWallets.schoolId, input.schoolId))
          .limit(1);
        if (!wallet) {
          const [created] = await tx
            .insert(communicationWallets)
            .values({
              organizationId: actor.scope.organizationId!,
              schoolId: input.schoolId,
              balancePaise: 0,
            })
            .returning();
          wallet = created!;
        }
        const newBal = wallet.balancePaise + input.amountPaise;
        const [updated] = await tx
          .update(communicationWallets)
          .set({ balancePaise: newBal, updatedAt: new Date() })
          .where(eq(communicationWallets.id, wallet.id))
          .returning();

        await tx.insert(communicationUsageLedger).values({
          organizationId: actor.scope.organizationId!,
          schoolId: input.schoolId,
          walletId: wallet.id,
          entryType: 'credit_topup',
          channel: 'platform',
          amountPaise: input.amountPaise,
          balanceAfterPaise: newBal,
          description: input.description,
        });

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: actor.scope.organizationId!, schoolId: input.schoolId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'communication.wallet.topped_up',
          entityType: 'communication_wallet',
          entityId: wallet.id,
          correlationId,
          diff: { addedPaise: input.amountPaise, balancePaise: newBal },
        });
        return updated!;
      },
    );
  }

  private async executeProviderDeliveryInTx(
    tx: CampusOsTransaction,
    actor: AuthenticatedActor,
    msg: typeof messages.$inferSelect,
    requestedChannel: string,
    policy: { fallbackToSms: boolean },
    smsOptIn: boolean,
    correlationId: string,
  ) {
    const existingAttempts = await tx
      .select()
      .from(deliveryAttempts)
      .where(eq(deliveryAttempts.messageId, msg.id));
    let attemptNum = existingAttempts.length + 1;

    if (requestedChannel === 'in_app') {
      await tx
        .insert(deliveryAttempts)
        .values({
          organizationId: msg.organizationId,
          schoolId: msg.schoolId,
          campusId: msg.campusId,
          messageId: msg.id,
          attemptNumber: attemptNum,
          channel: 'in_app',
          providerKey: 'campusos_inbox',
          status: 'delivered',
          isFallback: false,
          providerResponse: { inbox: true },
        })
        .onConflictDoNothing();
      const [updated] = await tx
        .update(messages)
        .set({ status: 'delivered', resolvedChannel: 'in_app', providerMessageId: `inapp_${msg.id}` })
        .where(eq(messages.id, msg.id))
        .returning();
      return { message: updated!, usedFallback: false };
    }

    const providers = await tx
      .select()
      .from(communicationProviders)
      .where(
        and(
          eq(communicationProviders.schoolId, msg.schoolId),
          eq(communicationProviders.channel, requestedChannel),
          eq(communicationProviders.isActive, true),
        ),
      )
      .orderBy(asc(communicationProviders.priority));

    const primary = providers[0];
    const primaryHealthy = primary ? primary.isHealthy : true; // Sandbox default healthy when no explicit unhealthy provider registered
    const primaryKey = primary?.providerKey ?? `${requestedChannel}_sandbox`;
    const primaryCost = primary?.costPerUnitPaise ?? (requestedChannel === 'sms' ? 25 : 15);

    if (primaryHealthy) {
      await this.debitWalletIfConfigured(
        tx,
        msg.organizationId,
        msg.schoolId,
        requestedChannel,
        primaryCost,
        msg.id,
        `Dispatch ${requestedChannel.toUpperCase()} via ${primaryKey}`,
      );
      const provMsgId = `msg_${randomBytes(8).toString('hex')}`;
      await tx
        .insert(deliveryAttempts)
        .values({
          organizationId: msg.organizationId,
          schoolId: msg.schoolId,
          campusId: msg.campusId,
          messageId: msg.id,
          attemptNumber: attemptNum,
          channel: requestedChannel,
          providerKey: primaryKey,
          status: 'accepted',
          isFallback: false,
          providerResponse: { providerMessageId: provMsgId, sandbox: true },
        })
        .onConflictDoNothing();

      const [updated] = await tx
        .update(messages)
        .set({
          resolvedChannel: requestedChannel,
          status: 'dispatched',
          providerMessageId: provMsgId,
          lastError: null,
        })
        .where(eq(messages.id, msg.id))
        .returning();

      await this.auditOutbox.enqueueOutboxEvent(tx, {
        eventType: 'communication.message.dispatched.v1',
        scope: { organizationId: msg.organizationId, schoolId: msg.schoolId, campusId: msg.campusId },
        actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
        correlationId,
        payload: { messageId: msg.id, channel: requestedChannel, providerMessageId: provMsgId },
      });
      return { message: updated!, usedFallback: false };
    }

    // Primary unhealthy -> record failure & execute SMS fallback if policy permits
    await tx
      .insert(deliveryAttempts)
      .values({
        organizationId: msg.organizationId,
        schoolId: msg.schoolId,
        campusId: msg.campusId,
        messageId: msg.id,
        attemptNumber: attemptNum,
        channel: requestedChannel,
        providerKey: primaryKey,
        status: 'failed',
        isFallback: false,
        errorCode: 'PRIMARY_PROVIDER_UNHEALTHY',
        providerResponse: { failedOver: true },
      })
      .onConflictDoNothing();
    attemptNum += 1;

    if (requestedChannel !== 'sms' && policy.fallbackToSms && smsOptIn) {
      const smsProviders = await tx
        .select()
        .from(communicationProviders)
        .where(
          and(
            eq(communicationProviders.schoolId, msg.schoolId),
            eq(communicationProviders.channel, 'sms'),
            eq(communicationProviders.isActive, true),
          ),
        )
        .orderBy(asc(communicationProviders.priority));
      const smsProv = smsProviders[0];
      const smsCost = smsProv?.costPerUnitPaise ?? 25;
      const smsKey = smsProv?.providerKey ?? 'msg91_sandbox';

      await this.debitWalletIfConfigured(
        tx,
        msg.organizationId,
        msg.schoolId,
        'sms',
        smsCost,
        msg.id,
        `SMS fallback via ${smsKey} after ${requestedChannel} outage`,
      );
      const fbMsgId = `smsfb_${randomBytes(8).toString('hex')}`;
      await tx
        .insert(deliveryAttempts)
        .values({
          organizationId: msg.organizationId,
          schoolId: msg.schoolId,
          campusId: msg.campusId,
          messageId: msg.id,
          attemptNumber: attemptNum,
          channel: 'sms',
          providerKey: smsKey,
          status: 'accepted',
          isFallback: true,
          providerResponse: { providerMessageId: fbMsgId, fallbackFrom: requestedChannel },
        })
        .onConflictDoNothing();

      const [updated] = await tx
        .update(messages)
        .set({
          resolvedChannel: 'sms',
          status: 'dispatched',
          providerMessageId: fbMsgId,
          lastError: `Primary ${requestedChannel} unhealthy; delivered via SMS fallback`,
        })
        .where(eq(messages.id, msg.id))
        .returning();

      await this.auditOutbox.enqueueOutboxEvent(tx, {
        eventType: 'communication.message.fallback_sms.v1',
        scope: { organizationId: msg.organizationId, schoolId: msg.schoolId, campusId: msg.campusId },
        actor: { actor_type: 'user', actor_id: actor.userId, role_id: actor.roleId },
        correlationId,
        payload: { messageId: msg.id, fromChannel: requestedChannel, providerMessageId: fbMsgId },
      });
      return { message: updated!, usedFallback: true };
    }

    const [failedMsg] = await tx
      .update(messages)
      .set({ status: 'failed', lastError: 'Provider unhealthy and fallback unavailable' })
      .where(eq(messages.id, msg.id))
      .returning();
    return { message: failedMsg!, usedFallback: false };
  }

  private async dispatchSingleInTx(
    tx: CampusOsTransaction,
    actor: AuthenticatedActor,
    input: z.infer<typeof DispatchNotificationSchema>,
    campaignId: string | null,
    correlationId: string,
  ) {
    // TST-016: Strict idempotency dedupe on (schoolId, idempotencyKey)
    const [existing] = await tx
      .select()
      .from(messages)
      .where(
        and(eq(messages.schoolId, input.schoolId), eq(messages.idempotencyKey, input.idempotencyKey)),
      )
      .limit(1);
    if (existing) {
      return { duplicatePrevented: true, deferredForQuietHours: false, usedFallback: false, message: existing };
    }

    let renderedBody = input.bodyOverride ?? '';
    let resolvedSubject = input.subject ?? null;
    if (input.templateId) {
      const [tpl] = await tx
        .select()
        .from(messageTemplates)
        .where(eq(messageTemplates.id, input.templateId))
        .limit(1);
      if (!tpl) throw new NotFoundException('Message template not found');
      if (input.channel === 'sms' && !tpl.dltTemplateId) {
        throw new BadRequestException('SMS dispatch requires template with registered DLT Template ID');
      }
      renderedBody = this.renderTemplate(tpl.bodyTemplate, input.variables);
      resolvedSubject = resolvedSubject ?? tpl.subject ?? null;
    } else if (input.channel === 'sms') {
      throw new BadRequestException('SMS notifications require a DLT-registered message template');
    }
    if (!renderedBody.trim()) {
      throw new BadRequestException('Notification body cannot be empty');
    }

    const [policyRow] = await tx
      .select()
      .from(communicationPolicies)
      .where(eq(communicationPolicies.campusId, input.campusId))
      .limit(1);
    const policy = policyRow ?? {
      quietStartHour: 21,
      quietEndHour: 7,
      dailyCapPerRecipient: 10,
      allowEmergencyBypass: true,
      fallbackToSms: true,
    };

    const [prefRow] = await tx
      .select()
      .from(notificationPreferences)
      .where(
        and(
          eq(notificationPreferences.schoolId, input.schoolId),
          eq(notificationPreferences.recipientContact, input.recipientContact),
        ),
      )
      .limit(1);
    const pref = prefRow ?? {
      smsOptIn: true,
      whatsappOptIn: false,
      emailSuppressed: false,
      pushOptIn: true,
      quietHoursDnd: true,
    };

    // Suppression & opt-out enforcement
    if (input.channel === 'email' && pref.emailSuppressed) {
      const insertedSup = await tx
        .insert(messages)
        .values({
          organizationId: actor.scope.organizationId!,
          schoolId: input.schoolId,
          campusId: input.campusId,
          campaignId,
          templateId: input.templateId ?? null,
          idempotencyKey: input.idempotencyKey,
          recipientUserId: input.recipientUserId ?? null,
          recipientContact: input.recipientContact,
          channel: 'email',
          resolvedChannel: 'email',
          subject: resolvedSubject,
          renderedBody,
          isEmergency: input.isEmergency,
          status: 'suppressed',
          lastError: 'Recipient email address is on bounce/unsubscribe suppression list',
        })
        .onConflictDoNothing({ target: [messages.schoolId, messages.idempotencyKey] })
        .returning();
      if (!insertedSup.length) {
        const [winner] = await tx
          .select()
          .from(messages)
          .where(and(eq(messages.schoolId, input.schoolId), eq(messages.idempotencyKey, input.idempotencyKey)))
          .limit(1);
        return { duplicatePrevented: true, deferredForQuietHours: false, usedFallback: false, message: winner! };
      }
      return { duplicatePrevented: false, deferredForQuietHours: false, usedFallback: false, message: insertedSup[0]! };
    }

    let targetChannel = input.channel;
    let optOutFallback = false;
    if (input.channel === 'whatsapp' && !pref.whatsappOptIn) {
      if (policy.fallbackToSms && pref.smsOptIn) {
        targetChannel = 'sms';
        optOutFallback = true;
      } else {
        const insertedOptOut = await tx
          .insert(messages)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            campaignId,
            templateId: input.templateId ?? null,
            idempotencyKey: input.idempotencyKey,
            recipientUserId: input.recipientUserId ?? null,
            recipientContact: input.recipientContact,
            channel: 'whatsapp',
            resolvedChannel: 'whatsapp',
            subject: resolvedSubject,
            renderedBody,
            isEmergency: input.isEmergency,
            status: 'suppressed',
            lastError: 'Recipient has not opted in to WhatsApp messaging',
          })
          .onConflictDoNothing({ target: [messages.schoolId, messages.idempotencyKey] })
          .returning();
        if (!insertedOptOut.length) {
          const [winner] = await tx
            .select()
            .from(messages)
            .where(and(eq(messages.schoolId, input.schoolId), eq(messages.idempotencyKey, input.idempotencyKey)))
            .limit(1);
          return { duplicatePrevented: true, deferredForQuietHours: false, usedFallback: false, message: winner! };
        }
        return { duplicatePrevented: false, deferredForQuietHours: false, usedFallback: false, message: insertedOptOut[0]! };
      }
    }

    // Quiet Hours & Daily Frequency Cap check
    const hourIst = input.simulatedHourIst ?? this.currentIstHour();
    const quietActive = this.isInQuietHours(policy.quietStartHour, policy.quietEndHour, hourIst);
    const shouldDeferQuiet = quietActive && pref.quietHoursDnd && !(input.isEmergency && policy.allowEmergencyBypass);

    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const todayRows = await tx
      .select({ id: messages.id })
      .from(messages)
      .where(
        and(
          eq(messages.schoolId, input.schoolId),
          eq(messages.recipientContact, input.recipientContact),
          eq(messages.status, 'dispatched'),
          gte(messages.createdAt, startOfDay),
        ),
      );
    const overDailyCap = !input.isEmergency && todayRows.length >= policy.dailyCapPerRecipient;

    if (shouldDeferQuiet || overDailyCap) {
      const insertedDef = await tx
        .insert(messages)
        .values({
          organizationId: actor.scope.organizationId!,
          schoolId: input.schoolId,
          campusId: input.campusId,
          campaignId,
          templateId: input.templateId ?? null,
          idempotencyKey: input.idempotencyKey,
          recipientUserId: input.recipientUserId ?? null,
          recipientContact: input.recipientContact,
          channel: input.channel,
          resolvedChannel: targetChannel,
          subject: resolvedSubject,
          renderedBody,
          isEmergency: input.isEmergency,
          deepLinkPath: input.deepLinkPath ?? null,
          status: 'deferred_quiet_hours',
          lastError: overDailyCap
            ? `Daily cap ${policy.dailyCapPerRecipient} reached for recipient`
            : `Deferred during quiet hours (${policy.quietStartHour}:00-${policy.quietEndHour}:00 IST)`,
        })
        .onConflictDoNothing({ target: [messages.schoolId, messages.idempotencyKey] })
        .returning();
      if (!insertedDef.length) {
        const [winner] = await tx
          .select()
          .from(messages)
          .where(and(eq(messages.schoolId, input.schoolId), eq(messages.idempotencyKey, input.idempotencyKey)))
          .limit(1);
        return { duplicatePrevented: true, deferredForQuietHours: false, usedFallback: false, message: winner! };
      }
      return { duplicatePrevented: false, deferredForQuietHours: true, usedFallback: false, message: insertedDef[0]! };
    }

    const inserted = await tx
      .insert(messages)
      .values({
        organizationId: actor.scope.organizationId!,
        schoolId: input.schoolId,
        campusId: input.campusId,
        campaignId,
        templateId: input.templateId ?? null,
        idempotencyKey: input.idempotencyKey,
        recipientUserId: input.recipientUserId ?? null,
        recipientContact: input.recipientContact,
        channel: input.channel,
        resolvedChannel: targetChannel,
        subject: resolvedSubject,
        renderedBody,
        isEmergency: input.isEmergency,
        deepLinkPath: input.deepLinkPath ?? null,
        status: 'queued',
      })
      .onConflictDoNothing({ target: [messages.schoolId, messages.idempotencyKey] })
      .returning();

    if (!inserted.length) {
      const [winner] = await tx
        .select()
        .from(messages)
        .where(and(eq(messages.schoolId, input.schoolId), eq(messages.idempotencyKey, input.idempotencyKey)))
        .limit(1);
      return { duplicatePrevented: true, deferredForQuietHours: false, usedFallback: false, message: winner! };
    }

    const delivery = await this.executeProviderDeliveryInTx(
      tx,
      actor,
      inserted[0]!,
      targetChannel,
      policy,
      pref.smsOptIn,
      correlationId,
    );
    return {
      duplicatePrevented: false,
      deferredForQuietHours: false,
      usedFallback: optOutFallback || delivery.usedFallback,
      message: delivery.message,
    };
  }

  async dispatchNotification(
    actor: AuthenticatedActor,
    input: z.infer<typeof DispatchNotificationSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => this.dispatchSingleInTx(tx, actor, input, null, correlationId),
    );
  }

  async createAndDispatchCampaign(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreateCampaignSchema>,
    correlationId: string,
  ) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [tpl] = await tx
          .select()
          .from(messageTemplates)
          .where(eq(messageTemplates.id, input.templateId))
          .limit(1);
        if (!tpl) throw new NotFoundException('Message template not found');

        const [camp] = await tx
          .insert(communicationCampaigns)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            title: input.title,
            templateId: tpl.id,
            isEmergency: input.isEmergency,
            totalRecipients: input.recipients.length,
            status: 'scheduled',
            createdByUserId: actor.userId,
          })
          .returning();

        let sentCount = 0;
        let deferredCount = 0;
        const dispatchedMessages = [];
        for (let idx = 0; idx < input.recipients.length; idx += 1) {
          const rec = input.recipients[idx]!;
          const res = await this.dispatchSingleInTx(
            tx,
            actor,
            {
              schoolId: input.schoolId,
              campusId: input.campusId,
              idempotencyKey: `cmp_${camp!.id}_${idx}`,
              templateId: tpl.id,
              channel: tpl.channel as z.infer<typeof DispatchNotificationSchema>['channel'],
              recipientUserId: rec.userId,
              recipientContact: rec.contact,
              variables: rec.variables,
              isEmergency: input.isEmergency,
              simulatedHourIst: input.simulatedHourIst,
            },
            camp!.id,
            correlationId,
          );
          if (res.deferredForQuietHours) deferredCount += 1;
          else if (res.message.status === 'dispatched' || res.message.status === 'delivered') sentCount += 1;
          dispatchedMessages.push(res.message);
        }

        const [updatedCamp] = await tx
          .update(communicationCampaigns)
          .set({
            sentCount,
            deferredQuietCount: deferredCount,
            status: deferredCount > 0 && sentCount === 0 ? 'partial_quiet_deferred' : 'dispatched',
          })
          .where(eq(communicationCampaigns.id, camp!.id))
          .returning();

        return { campaign: updatedCamp!, messages: dispatchedMessages };
      },
    );
  }

  async retryMessage(
    actor: AuthenticatedActor,
    messageId: string,
    correlationId: string,
    simulatedHourIst?: number,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: actor.scope.schoolId,
        campusId: actor.scope.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [msg] = await tx
          .select()
          .from(messages)
          .where(eq(messages.id, messageId))
          .for('update')
          .limit(1);
        if (!msg) throw new NotFoundException('Message not found');
        this.assertScope(actor, msg.schoolId, msg.campusId);

        // TST-016 Negative guard: never duplicate already-dispatched/delivered high-impact notifications!
        if (
          msg.status === 'dispatched' ||
          msg.status === 'delivered' ||
          msg.status === 'read' ||
          msg.status === 'acknowledged' ||
          msg.status === 'suppressed'
        ) {
          return {
            duplicatePrevented: true,
            reason: `Message already in terminal/delivered state (${msg.status}); retry suppressed cleanly`,
            message: msg,
          };
        }

        const [policyRow] = await tx
          .select()
          .from(communicationPolicies)
          .where(eq(communicationPolicies.campusId, msg.campusId))
          .limit(1);
        const policy = policyRow ?? {
          quietStartHour: 21,
          quietEndHour: 7,
          allowEmergencyBypass: true,
          fallbackToSms: true,
        };

        if (msg.status === 'deferred_quiet_hours') {
          const hourIst = simulatedHourIst ?? this.currentIstHour();
          const stillQuiet =
            this.isInQuietHours(policy.quietStartHour, policy.quietEndHour, hourIst) &&
            !(msg.isEmergency && policy.allowEmergencyBypass);
          if (stillQuiet) {
            return {
              duplicatePrevented: false,
              deferredForQuietHours: true,
              message: msg,
            };
          }
        }

        const [pref] = await tx
          .select()
          .from(notificationPreferences)
          .where(
            and(
              eq(notificationPreferences.schoolId, msg.schoolId),
              eq(notificationPreferences.recipientContact, msg.recipientContact),
            ),
          )
          .limit(1);

        await tx
          .update(messages)
          .set({ retryCount: msg.retryCount + 1 })
          .where(eq(messages.id, msg.id));

        const res = await this.executeProviderDeliveryInTx(
          tx,
          actor,
          msg,
          msg.resolvedChannel,
          policy,
          pref?.smsOptIn ?? true,
          correlationId,
        );
        return { duplicatePrevented: false, usedFallback: res.usedFallback, message: res.message };
      },
    );
  }

  private getDlrWebhookSecret(): string {
    const envSecret = process.env['DLR_WEBHOOK_SECRET'];
    if (envSecret && envSecret.length >= 16) return envSecret;
    if (process.env['NODE_ENV'] === 'production') {
      throw new UnauthorizedException('DLR webhook secret not configured in production');
    }
    return 'sandbox_dlr_webhook_secret_local_only';
  }

  private verifyDlrSignature(rawBody: string, signatureHex?: string, timestampHeader?: string): void {
    if (!signatureHex || !/^[a-f0-9]{64}$/i.test(signatureHex.trim())) {
      throw new UnauthorizedException('Missing or malformed x-dlr-signature header');
    }
    const secret = this.getDlrWebhookSecret();
    if (timestampHeader) {
      const ts = Number(timestampHeader);
      const nowSec = Math.floor(Date.now() / 1000);
      if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > 300) {
        throw new UnauthorizedException('Stale or invalid x-dlr-timestamp header');
      }
    } else if (process.env['NODE_ENV'] === 'production') {
      throw new UnauthorizedException('Missing x-dlr-timestamp header in production');
    }

    const expectedHex = createHmac('sha256', secret)
      .update(timestampHeader ? `${timestampHeader}.${rawBody}` : rawBody)
      .digest('hex');
    const a = Buffer.from(expectedHex, 'hex');
    const b = Buffer.from(signatureHex.trim(), 'hex');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      // Also allow signature over rawBody directly if timestamp was omitted in local sandbox
      const fallbackHex = createHmac('sha256', secret).update(rawBody).digest('hex');
      const fb = Buffer.from(fallbackHex, 'hex');
      if (timestampHeader || fb.length !== b.length || !timingSafeEqual(fb, b)) {
        throw new UnauthorizedException('Invalid DLR webhook HMAC signature');
      }
    }
  }

  async processDlrWebhook(
    input: z.infer<typeof DlrWebhookSchema>,
    correlationId: string,
    auth?: { rawBody: string; signatureHex?: string; timestampHeader?: string },
  ) {
    this.verifyDlrSignature(
      auth?.rawBody ?? JSON.stringify(input),
      auth?.signatureHex,
      auth?.timestampHeader,
    );
    const scope = await this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const rows = await tx.execute<{
        organization_id: string;
        school_id: string;
        campus_id: string;
        message_id: string;
      }>(sql`SELECT * FROM resolve_dlr_message_scope(${input.providerMessageId})`);
      return rows[0];
    });
    if (!scope) throw new NotFoundException('Unknown providerMessageId');

    return this.dbService.withTenant(
      {
        organizationId: scope.organization_id,
        schoolId: scope.school_id,
        campusId: scope.campus_id,
      },
      async (tx) => {
        const [msg] = await tx
          .select()
          .from(messages)
          .where(eq(messages.id, scope.message_id))
          .for('update')
          .limit(1);
        if (!msg) throw new NotFoundException('Message not found');

        if (input.status === 'delivered') {
          const [updated] = await tx
            .update(messages)
            .set({ status: 'delivered', lastError: null })
            .where(eq(messages.id, msg.id))
            .returning();
          return { message: updated!, triggeredSmsFallback: false };
        }

        // Failed DLR -> attempt automatic SMS failover if not already on SMS!
        const [policyRow] = await tx
          .select()
          .from(communicationPolicies)
          .where(eq(communicationPolicies.campusId, msg.campusId))
          .limit(1);
        const attempts = await tx
          .select()
          .from(deliveryAttempts)
          .where(eq(deliveryAttempts.messageId, msg.id));

        if ((policyRow?.fallbackToSms ?? true) && msg.resolvedChannel !== 'sms') {
          const fbMsgId = `smsfb_${randomBytes(8).toString('hex')}`;
          await tx.insert(deliveryAttempts).values({
            organizationId: msg.organizationId,
            schoolId: msg.schoolId,
            campusId: msg.campusId,
            messageId: msg.id,
            attemptNumber: attempts.length + 1,
            channel: 'sms',
            providerKey: 'msg91_sandbox',
            status: 'accepted',
            isFallback: true,
            providerResponse: { providerMessageId: fbMsgId, triggeredByDlrError: input.errorCode ?? 'DLR_FAIL' },
          });
          await this.debitWalletIfConfigured(
            tx,
            msg.organizationId,
            msg.schoolId,
            'sms',
            25,
            msg.id,
            'SMS fallback after DLR failure webhook',
          );
          const [updated] = await tx
            .update(messages)
            .set({
              resolvedChannel: 'sms',
              status: 'dispatched',
              providerMessageId: fbMsgId,
              lastError: `DLR failed (${input.errorCode ?? 'UNKNOWN'}); escalated to SMS fallback`,
            })
            .where(eq(messages.id, msg.id))
            .returning();
          await this.auditOutbox.enqueueOutboxEvent(tx, {
            eventType: 'communication.dlr.fallback_sms.v1',
            scope: { organizationId: msg.organizationId, schoolId: msg.schoolId, campusId: msg.campusId },
            actor: { actor_type: 'webhook', actor_id: 'dlr_webhook' },
            correlationId,
            payload: { messageId: msg.id, providerMessageId: fbMsgId },
          });
          return { message: updated!, triggeredSmsFallback: true };
        }

        const [failed] = await tx
          .update(messages)
          .set({ status: 'failed', lastError: input.errorCode ?? 'DLR_FAILED' })
          .where(eq(messages.id, msg.id))
          .returning();
        return { message: failed!, triggeredSmsFallback: false };
      },
    );
  }

  async registerPushDevice(actor: AuthenticatedActor, input: z.infer<typeof RegisterPushDeviceSchema>) {
    this.assertScope(actor, input.schoolId);
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, schoolId: input.schoolId, userId: actor.userId },
      async (tx) => {
        const [saved] = await tx
          .insert(pushRegistrations)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            userId: actor.userId,
            platform: input.platform,
            deviceToken: input.deviceToken,
            appVariant: input.appVariant,
            isActive: true,
          })
          .onConflictDoUpdate({
            target: [pushRegistrations.userId, pushRegistrations.deviceToken],
            set: { platform: input.platform, isActive: true, updatedAt: new Date() },
          })
          .returning();
        return saved!;
      },
    );
  }

  async getInbox(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, userId: actor.userId },
      async (tx) => {
        const [inboxMsgs, myThreads] = await Promise.all([
          tx
            .select()
            .from(messages)
            .where(eq(messages.recipientUserId, actor.userId))
            .orderBy(desc(messages.createdAt)),
          tx.select().from(communicationThreads).orderBy(desc(communicationThreads.createdAt)),
        ]);
        return {
          messages: inboxMsgs,
          threads: myThreads.filter(
            (t) =>
              actor.roleId === 'ROLE-002' ||
              actor.roleId === 'ROLE-004' ||
              actor.roleId === 'ROLE-006' ||
              t.teacherUserId === actor.userId ||
              t.parentUserId === actor.userId,
          ),
        };
      },
    );
  }

  async markMessageReadOrAck(actor: AuthenticatedActor, messageId: string, mode: 'read' | 'ack') {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, userId: actor.userId },
      async (tx) => {
        const [msg] = await tx.select().from(messages).where(eq(messages.id, messageId)).limit(1);
        if (!msg) throw new NotFoundException('Message not found');
        if (
          msg.recipientUserId &&
          msg.recipientUserId !== actor.userId &&
          actor.roleId !== 'ROLE-002' &&
          actor.roleId !== 'ROLE-004' &&
          actor.roleId !== 'ROLE-006'
        ) {
          throw new ForbiddenException('Cannot acknowledge another recipient inbox message');
        }
        const now = new Date();
        const [updated] = await tx
          .update(messages)
          .set({
            readAt: msg.readAt ?? now,
            acknowledgedAt: mode === 'ack' ? (msg.acknowledgedAt ?? now) : msg.acknowledgedAt,
            status: mode === 'ack' ? 'acknowledged' : 'read',
          })
          .where(eq(messages.id, messageId))
          .returning();
        return updated!;
      },
    );
  }

  async createThread(actor: AuthenticatedActor, input: z.infer<typeof CreateThreadSchema>) {
    this.assertScope(actor, input.schoolId, input.campusId);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        schoolId: input.schoolId,
        campusId: input.campusId,
        userId: actor.userId,
      },
      async (tx) => {
        const [thread] = await tx
          .insert(communicationThreads)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            studentId: input.studentId,
            teacherUserId: input.teacherUserId,
            parentUserId: input.parentUserId,
            subject: input.subject,
          })
          .returning();

        const [firstMsg] = await tx
          .insert(communicationThreadMessages)
          .values({
            organizationId: actor.scope.organizationId!,
            schoolId: input.schoolId,
            campusId: input.campusId,
            threadId: thread!.id,
            senderUserId: actor.userId,
            senderRole: actor.roleId,
            body: input.initialMessage,
          })
          .returning();
        return { thread: thread!, messages: [firstMsg!] };
      },
    );
  }

  async postThreadMessage(
    actor: AuthenticatedActor,
    threadId: string,
    input: z.infer<typeof PostThreadMessageSchema>,
  ) {
    return this.dbService.withTenant(
      { organizationId: actor.scope.organizationId, userId: actor.userId },
      async (tx) => {
        const [thread] = await tx
          .select()
          .from(communicationThreads)
          .where(eq(communicationThreads.id, threadId))
          .limit(1);
        if (!thread) throw new NotFoundException('Thread not found');
        if (
          thread.parentUserId !== actor.userId &&
          thread.teacherUserId !== actor.userId &&
          actor.roleId !== 'ROLE-002' &&
          actor.roleId !== 'ROLE-004' &&
          actor.roleId !== 'ROLE-006'
        ) {
          throw new ForbiddenException('Not a participant of this parent-teacher thread');
        }
        const [posted] = await tx
          .insert(communicationThreadMessages)
          .values({
            organizationId: thread.organizationId,
            schoolId: thread.schoolId,
            campusId: thread.campusId,
            threadId: thread.id,
            senderUserId: actor.userId,
            senderRole: actor.roleId,
            body: input.body,
          })
          .returning();

        if (input.escalate) {
          await tx
            .update(communicationThreads)
            .set({ status: 'escalated', escalatedAt: new Date() })
            .where(eq(communicationThreads.id, thread.id));
        }
        return posted!;
      },
    );
  }
}
