import { EventEmitter } from 'node:events';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { and, asc, desc, eq, gte, lt, sql } from 'drizzle-orm';
import { DatabaseService } from '../database/db.module.js';
import { outboxEvents } from '../database/schema/core.js';
import { RedisService } from './redis.service.js';

export type OutboxHandler = (event: {
  id: string;
  organizationId: string;
  schoolId: string | null;
  campusId: string | null;
  eventType: string;
  correlationId: string;
  payload: Record<string, unknown>;
}) => Promise<void>;

export interface OutboxRelayReport {
  scanned: number;
  published: number;
  retried: number;
  deadLettered: number;
}

const MAX_OUTBOX_ATTEMPTS = 5;

/**
 * Reliable transactional outbox relay worker.
 * Uses FOR UPDATE SKIP LOCKED inside platform-scoped transaction so multi-replica API
 * processes never double-dispatch the same domain event.
 */
@Injectable()
export class OutboxRelayService implements OnModuleInit, OnModuleDestroy {
  private readonly handlers = new Map<string, OutboxHandler[]>();
  private readonly bus = new EventEmitter();
  private timer: NodeJS.Timeout | null = null;
  private isRunning = false;
  private lastReport: OutboxRelayReport = { scanned: 0, published: 0, retried: 0, deadLettered: 0 };
  private lastRunAt: string | null = null;
  private totalRelayed = 0;

  constructor(
    private readonly dbService: DatabaseService,
    private readonly redis: RedisService,
  ) {
    this.bus.setMaxListeners(200);
    // Built-in fan-out handler publishing relayed events to tenant-scoped SSE subscribers
    // (bridges across multi-replica APIs via Redis Pub/Sub when Redis is connected).
    this.registerHandler('*', async (evt) => {
      this.totalRelayed += 1;
      const envelope = {
        id: evt.id,
        eventType: evt.eventType,
        correlationId: evt.correlationId,
        schoolId: evt.schoolId,
        campusId: evt.campusId,
        emittedAt: new Date().toISOString(),
      };
      const transport = await this.redis.publish(
        `campusos:sse:org:${evt.organizationId}`,
        JSON.stringify(envelope),
      );
      if (transport === 'memory') {
        this.bus.emit(`org:${evt.organizationId}`, envelope);
      }
    });
  }

  subscribeOrganization(organizationId: string, listener: (evt: Record<string, unknown>) => void): () => void {
    const channel = `org:${organizationId}`;
    this.bus.on(channel, listener);
    let redisUnsub: (() => void) | null = null;
    if (this.redis.getStatus().connected) {
      void this.redis
        .subscribeChannel(`campusos:sse:org:${organizationId}`, (raw) => {
          try {
            listener(JSON.parse(raw) as Record<string, unknown>);
          } catch {
            // Ignore malformed pub/sub message.
          }
        })
        .then((unsub) => {
          redisUnsub = unsub;
        })
        .catch(() => {});
    }
    return () => {
      this.bus.off(channel, listener);
      redisUnsub?.();
    };
  }

  registerHandler(eventTypePattern: string, handler: OutboxHandler): void {
    const existing = this.handlers.get(eventTypePattern) ?? [];
    existing.push(handler);
    this.handlers.set(eventTypePattern, existing);
  }

  onModuleInit(): void {
    const enabled =
      process.env['OUTBOX_RELAY_ENABLED'] === 'true' ||
      (process.env['NODE_ENV'] !== 'test' && process.env['OUTBOX_RELAY_ENABLED'] !== 'false');

    if (!enabled) return;

    const intervalMs = Math.max(5_000, Number(process.env['OUTBOX_RELAY_INTERVAL_MS'] ?? 15_000) || 15_000);
    this.timer = setInterval(() => {
      void this.runOnce(25).catch(() => {
        // Keep relay loop alive if DB restarts transiently.
      });
    }, intervalMs);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  getStatus() {
    return {
      running: Boolean(this.timer),
      fanoutTransport: this.redis.getStatus().connected ? 'redis_pubsub' : 'local_event_emitter',
      registeredPatterns: [...this.handlers.keys()],
      totalRelayedSinceBoot: this.totalRelayed,
      lastRunAt: this.lastRunAt,
      lastReport: this.lastReport,
    };
  }

  async listDeadLetterEvents(limit = 50, organizationId?: string) {
    const cap = Math.min(200, Math.max(1, limit));
    return this.dbService.withTenant(
      organizationId ? { organizationId } : { isPlatformAdmin: true },
      async (tx) => {
        const whereClause = organizationId
          ? and(
              eq(outboxEvents.organizationId, organizationId),
              eq(outboxEvents.published, false),
              gte(outboxEvents.attempts, MAX_OUTBOX_ATTEMPTS),
            )
          : and(
              eq(outboxEvents.published, false),
              gte(outboxEvents.attempts, MAX_OUTBOX_ATTEMPTS),
            );
        return tx
          .select()
          .from(outboxEvents)
          .where(whereClause)
          .orderBy(desc(outboxEvents.createdAt))
          .limit(cap);
      },
    );
  }

  async replayDeadLetterEvent(eventId: string, organizationId?: string) {
    return this.dbService.withTenant(
      organizationId ? { organizationId } : { isPlatformAdmin: true },
      async (tx) => {
        const whereClause = organizationId
          ? and(eq(outboxEvents.id, eventId), eq(outboxEvents.organizationId, organizationId))
          : eq(outboxEvents.id, eventId);
        const [updated] = await tx
          .update(outboxEvents)
          .set({ published: false, attempts: 0, publishedAt: null })
          .where(whereClause)
          .returning();
        return updated ?? null;
      },
    );
  }

  async runOnce(batchSize = 25): Promise<OutboxRelayReport> {
    if (this.isRunning) {
      return this.lastReport;
    }
    this.isRunning = true;
    const report: OutboxRelayReport = { scanned: 0, published: 0, retried: 0, deadLettered: 0 };

    try {
      // Phase 1: short lease-claim transaction so FOR UPDATE locks never stall async consumers
      // (whose FK inserts into event_consumer_receipts take FOR KEY SHARE on outbox_events).
      const claimed = await this.dbService.withTenant({ isPlatformAdmin: true }, async (tx) => {
        const rows = await tx
          .select()
          .from(outboxEvents)
          .where(and(eq(outboxEvents.published, false), lt(outboxEvents.attempts, MAX_OUTBOX_ATTEMPTS)))
          .orderBy(asc(outboxEvents.createdAt))
          .limit(batchSize)
          .for('update', { skipLocked: true });

        for (const row of rows) {
          await tx
            .update(outboxEvents)
            .set({ attempts: row.attempts + 1 })
            .where(eq(outboxEvents.id, row.id));
        }
        return rows;
      });

      report.scanned = claimed.length;

      // Phase 2: execute handlers outside the row-lock transaction, then mark published/retry.
      for (const row of claimed) {
        const matched = [
          ...(this.handlers.get(row.eventType) ?? []),
          ...(this.handlers.get('*') ?? []),
        ];

        try {
          for (const handler of matched) {
            await handler({
              id: row.id,
              organizationId: row.organizationId,
              schoolId: row.schoolId,
              campusId: row.campusId,
              eventType: row.eventType,
              correlationId: row.correlationId,
              payload: row.payload,
            });
          }
          await this.dbService.withTenant({ isPlatformAdmin: true }, async (tx) => {
            await tx
              .update(outboxEvents)
              .set({
                published: true,
                publishedAt: new Date(),
              })
              .where(eq(outboxEvents.id, row.id));
          });
          report.published += 1;
        } catch {
          const nextAttempts = row.attempts + 1;
          if (nextAttempts >= MAX_OUTBOX_ATTEMPTS) {
            report.deadLettered += 1;
          } else {
            report.retried += 1;
          }
        }
      }

      this.lastReport = report;
      this.lastRunAt = new Date().toISOString();
      return report;
    } finally {
      this.isRunning = false;
    }
  }

  async getQueueStats(): Promise<{ pending: number; published: number; deadLettered: number }> {
    return this.dbService.withTenant({ isPlatformAdmin: true }, async (tx) => {
      const rows = await tx.execute<{ pending: number; published: number; dead_lettered: number }>(sql`
        SELECT
          COUNT(*) FILTER (WHERE published = false AND attempts < ${MAX_OUTBOX_ATTEMPTS})::int AS pending,
          COUNT(*) FILTER (WHERE published = true)::int AS published,
          COUNT(*) FILTER (WHERE published = false AND attempts >= ${MAX_OUTBOX_ATTEMPTS})::int AS dead_lettered
        FROM outbox_events
      `);
      return {
        pending: rows[0]?.pending ?? 0,
        published: rows[0]?.published ?? 0,
        deadLettered: rows[0]?.dead_lettered ?? 0,
      };
    });
  }
}
