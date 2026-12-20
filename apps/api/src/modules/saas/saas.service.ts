import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  type AssignSubscriptionSchema,
  type CreateIncidentSchema,
  type CreatePlanSchema,
  type IssueSaasCreditNoteSchema,
  type IssueSaasInvoiceSchema,
  type RecordUsageSchema,
  type RegisterDomainSchema,
  type SubscriptionTransitionSchema,
  type UpdateBrandingSchema,
  type UpdateIncidentSchema,
  type UpdateOrgProfileSchema,
  type UpsertFeatureFlagSchema,
} from '@campusos/contracts';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { randomBytes, randomUUID } from 'node:crypto';
import { AuditAndOutboxService } from '../../common/audit.service.js';
import { DatabaseService } from '../../database/db.module.js';
import type { CampusOsTransaction } from '../../database/rls.js';
import {
  brandingConfigs,
  campuses,
  featureFlags,
  incidents,
  organizations,
  plans,
  saasCreditNotes,
  saasInvoices,
  schools,
  students,
  subscriptionEvents,
  subscriptions,
  tenantDomains,
  usageLedger,
} from '../../database/schema/index.js';
import type { AuthenticatedActor } from '../../security/permissions.guard.js';

@Injectable()
export class SaasService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditOutbox: AuditAndOutboxService,
  ) {}

  private assertPlatformAdmin(actor: AuthenticatedActor) {
    if (!actor.isPlatformAdmin) {
      throw new ForbiddenException('Platform Administrator privileges required');
    }
  }

  async provisionDefaultTrialInTx(
    tx: CampusOsTransaction,
    organizationId: string,
    actorId: string,
  ): Promise<void> {
    const existing = await tx
      .select({ id: subscriptions.id })
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, organizationId))
      .limit(1);
    if (existing.length > 0) return;

    const now = new Date();
    const trialEnds = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const [sub] = await tx
      .insert(subscriptions)
      .values({
        organizationId,
        planCode: 'GROWTH',
        status: 'trial',
        billingCycle: 'monthly',
        trialEndsAt: trialEnds,
        currentPeriodStart: now,
        currentPeriodEnd: trialEnds,
      })
      .returning();

    await tx.insert(subscriptionEvents).values({
      organizationId,
      subscriptionId: sub!.id,
      eventType: 'subscription.trial_started',
      fromStatus: null,
      toStatus: 'trial',
      reason: 'Default 14-day Growth trial provisioned at onboarding',
      actorId,
    });
  }

  async assertEntitlementForWrite(
    tx: CampusOsTransaction,
    organizationId: string,
    resource: 'school' | 'campus' | 'student',
  ): Promise<void> {
    const [sub] = await tx
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, organizationId))
      .limit(1);

    if (!sub) return;

    if (sub.status === 'suspended') {
      throw new ForbiddenException(
        'Subscription is suspended. Write mutations are locked while read and data export remain enabled.',
      );
    }

    const [plan] = await tx.select().from(plans).where(eq(plans.code, sub.planCode)).limit(1);
    if (!plan) return;

    if (resource === 'school') {
      const rows = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(schools)
        .where(eq(schools.organizationId, organizationId));
      const currentCount = rows[0]?.count ?? 0;
      if (currentCount >= plan.maxSchools) {
        throw new ForbiddenException(
          `Plan ${plan.code} limit reached (${plan.maxSchools} school max). Upgrade plan to add schools.`,
        );
      }
    }

    if (resource === 'campus') {
      const rows = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(campuses)
        .where(eq(campuses.organizationId, organizationId));
      const currentCount = rows[0]?.count ?? 0;
      if (currentCount >= plan.maxCampuses) {
        throw new ForbiddenException(
          `Plan ${plan.code} limit reached (${plan.maxCampuses} campus max). Upgrade plan to add campuses.`,
        );
      }
    }

    if (resource === 'student') {
      const rows = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(students)
        .where(and(eq(students.organizationId, organizationId), eq(students.status, 'active')));
      const currentCount = rows[0]?.count ?? 0;
      if (currentCount >= plan.maxStudents) {
        throw new ForbiddenException(
          `Plan ${plan.code} limit reached (${plan.maxStudents} active students max). Upgrade plan to admit more students.`,
        );
      }
    }
  }

  async getPlatformOverview(actor: AuthenticatedActor) {
    this.assertPlatformAdmin(actor);
    return this.dbService.withTenant({ isPlatformAdmin: true, userId: actor.userId }, async (tx) => {
      const orgs = await tx.select().from(organizations).orderBy(desc(organizations.createdAt));
      const schoolRows = await tx
        .select({
          id: schools.id,
          organizationId: schools.organizationId,
          code: schools.code,
          name: schools.name,
          boardAffiliation: schools.boardAffiliation,
          schoolGroupId: schools.schoolGroupId,
          status: schools.status,
        })
        .from(schools);
      const campusRows = await tx
        .select({
          id: campuses.id,
          organizationId: campuses.organizationId,
          schoolId: campuses.schoolId,
          code: campuses.code,
          name: campuses.name,
          city: campuses.city,
          status: campuses.status,
        })
        .from(campuses);
      const subs = await tx.select().from(subscriptions);
      const openIncidents = await tx.select().from(incidents).orderBy(desc(incidents.startedAt));
      const planRows = await tx.select().from(plans);
      return {
        metrics: {
          totalOrganizations: orgs.length,
          totalSchools: schoolRows.length,
          totalCampuses: campusRows.length,
          activeSubscriptions: subs.filter((s) => s.status === 'active').length,
          trialSubscriptions: subs.filter((s) => s.status === 'trial').length,
          suspendedSubscriptions: subs.filter((s) => s.status === 'suspended').length,
          openIncidents: openIncidents.filter((i) => i.status !== 'resolved').length,
        },
        organizations: orgs,
        schools: schoolRows,
        campuses: campusRows,
        subscriptions: subs,
        plans: planRows,
        incidents: openIncidents,
      };
    });
  }

  async listPlans() {
    return this.dbService.withTenant({ authLookup: true }, async (tx) => {
      return tx.select().from(plans);
    });
  }

  async createPlan(
    actor: AuthenticatedActor,
    input: z.infer<typeof CreatePlanSchema>,
    correlationId: string,
  ) {
    this.assertPlatformAdmin(actor);
    return this.dbService.withTenant({ isPlatformAdmin: true, userId: actor.userId }, async (tx) => {
      const existing = await tx.select().from(plans).where(eq(plans.code, input.code)).limit(1);
      if (existing.length > 0) {
        throw new ConflictException(`Plan ${input.code} already exists`);
      }
      const [created] = await tx.insert(plans).values(input).returning();
      await this.auditOutbox.recordAudit(tx, {
        scope: actor.scope,
        actorType: 'user',
        actorId: actor.userId,
        roleId: actor.roleId,
        action: 'saas.plan.created',
        entityType: 'plan',
        entityId: created!.code,
        correlationId,
        diff: { code: created!.code, monthlyBasePaise: created!.monthlyBasePaise },
      });
      return created!;
    });
  }

  async assignSubscription(
    actor: AuthenticatedActor,
    input: z.infer<typeof AssignSubscriptionSchema>,
    correlationId: string,
  ) {
    this.assertPlatformAdmin(actor);
    return this.dbService.withTenant(
      { isPlatformAdmin: true, organizationId: input.organizationId, userId: actor.userId },
      async (tx) => {
        const [plan] = await tx.select().from(plans).where(eq(plans.code, input.planCode)).limit(1);
        if (!plan) throw new NotFoundException(`Plan ${input.planCode} not found`);

        const now = new Date();
        const periodDays = input.billingCycle === 'annual' ? 365 : 30;
        const periodEnd = new Date(now.getTime() + periodDays * 86_400_000);
        const trialEnds =
          input.trialDays > 0 ? new Date(now.getTime() + input.trialDays * 86_400_000) : null;
        const status = input.trialDays > 0 ? 'trial' : 'active';

        const [existing] = await tx
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.organizationId, input.organizationId))
          .limit(1);

        const [sub] = existing
          ? await tx
              .update(subscriptions)
              .set({
                planCode: input.planCode,
                billingCycle: input.billingCycle,
                status,
                trialEndsAt: trialEnds,
                currentPeriodStart: now,
                currentPeriodEnd: periodEnd,
                suspendedAt: null,
                updatedAt: now,
              })
              .where(eq(subscriptions.id, existing.id))
              .returning()
          : await tx
              .insert(subscriptions)
              .values({
                organizationId: input.organizationId,
                planCode: input.planCode,
                status,
                billingCycle: input.billingCycle,
                trialEndsAt: trialEnds,
                currentPeriodStart: now,
                currentPeriodEnd: periodEnd,
              })
              .returning();

        await tx.insert(subscriptionEvents).values({
          organizationId: input.organizationId,
          subscriptionId: sub!.id,
          eventType: 'subscription.assigned',
          fromStatus: existing?.status ?? null,
          toStatus: status,
          reason: `Assigned plan ${input.planCode} (${input.billingCycle})`,
          actorId: actor.userId,
        });

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: input.organizationId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'saas.subscription.assigned',
          entityType: 'subscription',
          entityId: sub!.id,
          correlationId,
          diff: { planCode: input.planCode, status },
        });

        return sub!;
      },
    );
  }

  async transitionSubscription(
    actor: AuthenticatedActor,
    organizationId: string,
    input: z.infer<typeof SubscriptionTransitionSchema>,
    correlationId: string,
  ) {
    this.assertPlatformAdmin(actor);
    return this.dbService.withTenant(
      { isPlatformAdmin: true, organizationId, userId: actor.userId },
      async (tx) => {
        const [sub] = await tx
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.organizationId, organizationId))
          .limit(1);
        if (!sub) throw new NotFoundException('Subscription not found');

        const now = new Date();
        const nextStatus =
          input.action === 'activate' || input.action === 'reactivate'
            ? 'active'
            : input.action === 'enter_grace'
              ? 'grace'
              : 'suspended';

        const graceEndsAt =
          nextStatus === 'grace'
            ? new Date(now.getTime() + (input.graceDays ?? 7) * 86_400_000)
            : null;
        const suspendedAt = nextStatus === 'suspended' ? now : null;

        const [updated] = await tx
          .update(subscriptions)
          .set({
            status: nextStatus,
            graceEndsAt,
            suspendedAt,
            updatedAt: now,
          })
          .where(eq(subscriptions.id, sub.id))
          .returning();

        await tx.insert(subscriptionEvents).values({
          organizationId,
          subscriptionId: sub.id,
          eventType: `subscription.${input.action}`,
          fromStatus: sub.status,
          toStatus: nextStatus,
          reason: input.reason,
          actorId: actor.userId,
        });

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: `saas.subscription.${input.action}`,
          entityType: 'subscription',
          entityId: sub.id,
          reason: input.reason,
          correlationId,
          diff: { fromStatus: sub.status, toStatus: nextStatus },
        });

        return updated!;
      },
    );
  }

  async getTenantSubscription(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [sub] = await tx
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.organizationId, actor.scope.organizationId))
          .limit(1);
        const plan = sub
          ? (await tx.select().from(plans).where(eq(plans.code, sub.planCode)).limit(1))[0] ?? null
          : null;
        const events = await tx
          .select()
          .from(subscriptionEvents)
          .orderBy(desc(subscriptionEvents.occurredAt));
        return { subscription: sub ?? null, plan, events };
      },
    );
  }

  async issueInvoice(
    actor: AuthenticatedActor,
    input: z.infer<typeof IssueSaasInvoiceSchema>,
    correlationId: string,
  ) {
    this.assertPlatformAdmin(actor);
    const totalTaxPaise = Math.round((input.subtotalPaise * input.gstRateBps) / 10_000);
    const intraState = input.buyerState.toUpperCase() === input.sellerState.toUpperCase();
    const cgstPaise = intraState ? Math.floor(totalTaxPaise / 2) : 0;
    const sgstPaise = intraState ? totalTaxPaise - cgstPaise : 0;
    const igstPaise = intraState ? 0 : totalTaxPaise;
    const totalPaise = input.subtotalPaise + cgstPaise + sgstPaise + igstPaise;
    const invoiceNumber = `INV-COS-${Date.now()}-${randomBytes(2).toString('hex').toUpperCase()}`;

    return this.dbService.withTenant(
      { isPlatformAdmin: true, organizationId: input.organizationId, userId: actor.userId },
      async (tx) => {
        const [inv] = await tx
          .insert(saasInvoices)
          .values({
            organizationId: input.organizationId,
            invoiceNumber,
            sacCode: input.sacCode,
            subtotalPaise: input.subtotalPaise,
            cgstPaise,
            sgstPaise,
            igstPaise,
            totalPaise,
            description: input.description,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: { organizationId: input.organizationId },
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'saas.invoice.issued',
          entityType: 'saas_invoice',
          entityId: inv!.id,
          correlationId,
          diff: { invoiceNumber, totalPaise },
        });
        return inv!;
      },
    );
  }

  async issueCreditNote(
    actor: AuthenticatedActor,
    input: z.infer<typeof IssueSaasCreditNoteSchema>,
    correlationId: string,
  ) {
    this.assertPlatformAdmin(actor);
    return this.dbService.withTenant({ isPlatformAdmin: true, userId: actor.userId }, async (tx) => {
      const [inv] = await tx
        .select()
        .from(saasInvoices)
        .where(eq(saasInvoices.id, input.invoiceId))
        .limit(1);
      if (!inv) throw new NotFoundException('SaaS invoice not found');

      const existingNotes = await tx
        .select()
        .from(saasCreditNotes)
        .where(eq(saasCreditNotes.invoiceId, inv.id));
      const alreadyCredited = existingNotes.reduce((sum, n) => sum + n.amountPaise, 0);
      if (alreadyCredited + input.refundPaise > inv.totalPaise) {
        throw new BadRequestException('Credit note exceeds remaining invoice total');
      }

      const creditNoteNumber = `CN-COS-${Date.now()}-${randomBytes(2).toString('hex').toUpperCase()}`;
      const [cn] = await tx
        .insert(saasCreditNotes)
        .values({
          organizationId: inv.organizationId,
          invoiceId: inv.id,
          creditNoteNumber,
          amountPaise: input.refundPaise,
          reason: input.reason,
        })
        .returning();

      await this.auditOutbox.recordAudit(tx, {
        scope: { organizationId: inv.organizationId },
        actorType: 'user',
        actorId: actor.userId,
        roleId: actor.roleId,
        action: 'saas.credit_note.issued',
        entityType: 'saas_credit_note',
        entityId: cn!.id,
        reason: input.reason,
        correlationId,
        diff: { invoiceId: inv.id, amountPaise: input.refundPaise },
      });

      return cn!;
    });
  }

  async listTenantInvoices(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const invoices = await tx
          .select()
          .from(saasInvoices)
          .orderBy(desc(saasInvoices.issuedAt));
        const creditNotes = await tx
          .select()
          .from(saasCreditNotes)
          .orderBy(desc(saasCreditNotes.issuedAt));
        return { invoices, creditNotes };
      },
    );
  }

  async recordAndReadUsage(
    actor: AuthenticatedActor,
    input?: z.infer<typeof RecordUsageSchema>,
    correlationId?: string,
  ) {
    const periodMonth = new Date().toISOString().slice(0, 7);
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        if (input) {
          await tx.insert(usageLedger).values({
            organizationId: actor.scope.organizationId,
            metricKey: input.metricKey,
            quantity: input.quantity,
            periodMonth,
          });
          await this.auditOutbox.recordAudit(tx, {
            scope: actor.scope,
            actorType: 'user',
            actorId: actor.userId,
            roleId: actor.roleId,
            action: 'saas.usage.recorded',
            entityType: 'usage_ledger',
            entityId: actor.scope.organizationId,
            correlationId: correlationId ?? 'corr-usage',
            diff: { metricKey: input.metricKey, quantity: input.quantity, periodMonth },
          });
        }
        const entries = await tx
          .select()
          .from(usageLedger)
          .orderBy(desc(usageLedger.recordedAt));
        return { periodMonth, entries };
      },
    );
  }

  async updateOrgProfile(
    actor: AuthenticatedActor,
    input: z.infer<typeof UpdateOrgProfileSchema>,
    correlationId: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [updated] = await tx
          .update(organizations)
          .set({
            ...(input.name ? { name: input.name } : {}),
            ...(input.gstin !== undefined ? { gstin: input.gstin } : {}),
            ...(input.billingEmail !== undefined ? { billingEmail: input.billingEmail } : {}),
            ...(input.billingState ? { billingState: input.billingState.toUpperCase() } : {}),
            updatedAt: new Date(),
          })
          .where(eq(organizations.id, actor.scope.organizationId))
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'saas.org_profile.updated',
          entityType: 'organization',
          entityId: actor.scope.organizationId,
          correlationId,
          diff: input as Record<string, unknown>,
        });
        return updated!;
      },
    );
  }

  async registerDomain(
    actor: AuthenticatedActor,
    input: z.infer<typeof RegisterDomainSchema>,
    correlationId: string,
  ) {
    const domainNorm = input.domain.trim().toLowerCase();
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const dup = await tx
          .select({ id: tenantDomains.id })
          .from(tenantDomains)
          .where(eq(tenantDomains.domain, domainNorm))
          .limit(1);
        if (dup.length > 0) throw new ConflictException('Domain is already claimed');

        const [created] = await tx
          .insert(tenantDomains)
          .values({
            organizationId: actor.scope.organizationId,
            domain: domainNorm,
            verificationToken: `campusos-verify=${randomBytes(12).toString('hex')}`,
            isPrimary: input.isPrimary,
          })
          .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'saas.domain.registered',
          entityType: 'tenant_domain',
          entityId: created!.id,
          correlationId,
          diff: { domain: domainNorm },
        });
        return created!;
      },
    );
  }

  async verifyDomain(actor: AuthenticatedActor, domainId: string, correlationId: string) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [updated] = await tx
          .update(tenantDomains)
          .set({ verifiedAt: new Date() })
          .where(
            and(
              eq(tenantDomains.id, domainId),
              eq(tenantDomains.organizationId, actor.scope.organizationId),
            ),
          )
          .returning();
        if (!updated) throw new NotFoundException('Domain not found');

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'saas.domain.verified',
          entityType: 'tenant_domain',
          entityId: updated.id,
          correlationId,
          diff: { domain: updated.domain },
        });
        return updated;
      },
    );
  }

  async listDomains(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => tx.select().from(tenantDomains),
    );
  }

  async getOrUpdateBranding(
    actor: AuthenticatedActor,
    input?: z.infer<typeof UpdateBrandingSchema>,
    correlationId?: string,
  ) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(brandingConfigs)
          .where(eq(brandingConfigs.organizationId, actor.scope.organizationId))
          .limit(1);

        if (!input) {
          return (
            existing ?? {
              organizationId: actor.scope.organizationId,
              portalTitle: 'CampusOS',
              primaryHex: '#1F6F5C',
              accentHex: '#F2A900',
              logoUrl: null,
              supportEmail: null,
            }
          );
        }

        const [saved] = existing
          ? await tx
              .update(brandingConfigs)
              .set({ ...input, updatedAt: new Date() })
              .where(eq(brandingConfigs.id, existing.id))
              .returning()
          : await tx
              .insert(brandingConfigs)
              .values({
                organizationId: actor.scope.organizationId,
                ...input,
              })
              .returning();

        await this.auditOutbox.recordAudit(tx, {
          scope: actor.scope,
          actorType: 'user',
          actorId: actor.userId,
          roleId: actor.roleId,
          action: 'saas.branding.updated',
          entityType: 'branding_config',
          entityId: saved!.id,
          correlationId: correlationId ?? 'corr-brand',
          diff: { portalTitle: saved!.portalTitle, primaryHex: saved!.primaryHex },
        });
        return saved!;
      },
    );
  }

  async upsertFeatureFlag(
    actor: AuthenticatedActor,
    input: z.infer<typeof UpsertFeatureFlagSchema>,
    correlationId: string,
  ) {
    this.assertPlatformAdmin(actor);
    return this.dbService.withTenant({ isPlatformAdmin: true, userId: actor.userId }, async (tx) => {
      const existing = input.organizationId
        ? await tx
            .select()
            .from(featureFlags)
            .where(
              and(
                eq(featureFlags.key, input.key),
                eq(featureFlags.organizationId, input.organizationId),
              ),
            )
            .limit(1)
        : await tx
            .select()
            .from(featureFlags)
            .where(and(eq(featureFlags.key, input.key), isNull(featureFlags.organizationId)))
            .limit(1);

      const [saved] = existing[0]
        ? await tx
            .update(featureFlags)
            .set({
              enabled: input.enabled,
              description: input.description,
              updatedAt: new Date(),
            })
            .where(eq(featureFlags.id, existing[0].id))
            .returning()
        : await tx
            .insert(featureFlags)
            .values({
              key: input.key,
              organizationId: input.organizationId ?? null,
              enabled: input.enabled,
              description: input.description,
            })
            .returning();

      await this.auditOutbox.recordAudit(tx, {
        scope: {
          organizationId: input.organizationId ?? actor.scope.organizationId,
        },
        actorType: 'user',
        actorId: actor.userId,
        roleId: actor.roleId,
        action: 'saas.feature_flag.updated',
        entityType: 'feature_flag',
        entityId: saved!.id,
        correlationId,
        diff: { key: saved!.key, enabled: saved!.enabled },
      });
      return saved!;
    });
  }

  async listFeatureFlags(actor: AuthenticatedActor) {
    return this.dbService.withTenant(
      {
        organizationId: actor.scope.organizationId,
        userId: actor.userId,
        isPlatformAdmin: actor.isPlatformAdmin,
      },
      async (tx) => tx.select().from(featureFlags),
    );
  }

  async createIncident(actor: AuthenticatedActor, input: z.infer<typeof CreateIncidentSchema>) {
    this.assertPlatformAdmin(actor);
    return this.dbService.withTenant({ isPlatformAdmin: true, userId: actor.userId }, async (tx) => {
      const [created] = await tx
        .insert(incidents)
        .values({
          id: randomUUID(),
          title: input.title,
          severity: input.severity,
          affectedComponents: input.affectedComponents,
          summary: input.summary,
          status: 'investigating',
        })
        .returning();
      return created!;
    });
  }

  async updateIncident(
    actor: AuthenticatedActor,
    id: string,
    input: z.infer<typeof UpdateIncidentSchema>,
  ) {
    this.assertPlatformAdmin(actor);
    return this.dbService.withTenant({ isPlatformAdmin: true, userId: actor.userId }, async (tx) => {
      const [updated] = await tx
        .update(incidents)
        .set({
          status: input.status,
          summary: input.summary,
          ...(input.status === 'resolved' ? { resolvedAt: new Date() } : {}),
        })
        .where(eq(incidents.id, id))
        .returning();
      if (!updated) throw new NotFoundException('Incident not found');
      return updated;
    });
  }

  async getPublicStatus() {
    return this.dbService.withTenant({ authLookup: true }, async (tx) => {
      const all = await tx.select().from(incidents).orderBy(desc(incidents.startedAt)).limit(20);
      const active = all.filter((i) => i.status !== 'resolved');
      const overall = active.some((i) => i.severity === 'critical')
        ? 'major_outage'
        : active.length > 0
          ? 'degraded_performance'
          : 'operational';
      return { overall, incidents: all };
    });
  }
}
