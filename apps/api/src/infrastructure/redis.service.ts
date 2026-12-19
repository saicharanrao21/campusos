import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  limit: number;
  backend: 'redis' | 'memory';
}

/**
 * Optional Redis/Valkey client using ioredis.
 * Falls back cleanly to a bounded in-memory store when Redis is unavailable locally.
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private client: Redis | null = null;
  private connected = false;
  private readonly fallbackKv = new Map<string, { value: string; expiresAt: number }>();
  private readonly fallbackCounters = new Map<string, { count: number; resetAt: number }>();

  constructor() {
    const url = process.env['REDIS_URL'];
    const autoConnect =
      process.env['REDIS_ENABLED'] === 'true' ||
      (Boolean(url) && process.env['NODE_ENV'] === 'production');

    if (autoConnect && url) {
      try {
        this.client = new Redis(url, {
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
          retryStrategy: (times: number) => (times > 3 ? null : Math.min(times * 250, 1000)),
        });
        this.client.on('ready', () => {
          this.connected = true;
        });
        this.client.on('error', () => {
          this.connected = false;
        });
        this.client.on('end', () => {
          this.connected = false;
        });
        void this.client.connect().catch(() => {
          this.connected = false;
        });
      } catch {
        this.client = null;
        this.connected = false;
      }
    }
  }

  getStatus(): { backend: 'redis' | 'memory'; connected: boolean; urlConfigured: boolean } {
    return {
      backend: this.connected ? 'redis' : 'memory',
      connected: this.connected,
      urlConfigured: Boolean(process.env['REDIS_URL']),
    };
  }

  async checkRateLimit(
    key: string,
    limit: number,
    windowSeconds = 60,
  ): Promise<RateLimitDecision> {
    if (this.connected && this.client) {
      try {
        const count = await this.client.incr(key);
        if (count === 1) {
          await this.client.expire(key, windowSeconds);
        }
        return {
          allowed: count <= limit,
          remaining: Math.max(0, limit - count),
          limit,
          backend: 'redis',
        };
      } catch {
        this.connected = false;
      }
    }

    const now = Date.now();
    if (this.fallbackCounters.size >= 10_000) {
      for (const [k, v] of this.fallbackCounters.entries()) {
        if (now > v.resetAt) this.fallbackCounters.delete(k);
      }
      if (this.fallbackCounters.size >= 10_000) {
        const oldest = this.fallbackCounters.keys().next().value;
        if (oldest !== undefined) this.fallbackCounters.delete(oldest);
      }
    }
    const cur = this.fallbackCounters.get(key);
    if (!cur || now > cur.resetAt) {
      this.fallbackCounters.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
      return { allowed: true, remaining: Math.max(0, limit - 1), limit, backend: 'memory' };
    }
    cur.count += 1;
    return {
      allowed: cur.count <= limit,
      remaining: Math.max(0, limit - cur.count),
      limit,
      backend: 'memory',
    };
  }

  async setEx(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (this.connected && this.client) {
      try {
        await this.client.set(key, value, 'EX', ttlSeconds);
        return;
      } catch {
        this.connected = false;
      }
    }
    this.fallbackKv.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async get(key: string): Promise<string | null> {
    if (this.connected && this.client) {
      try {
        return await this.client.get(key);
      } catch {
        this.connected = false;
      }
    }
    const entry = this.fallbackKv.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.fallbackKv.delete(key);
      return null;
    }
    return entry.value;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      try {
        await this.client.quit();
      } catch {
        this.client.disconnect();
      }
    }
  }
}
