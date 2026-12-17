import { Global, Inject, Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { MetricsService } from '../common/metrics.service.js';
import * as schema from './schema/index.js';
import {
  withTenantContext,
  type CampusOsDatabase,
  type CampusOsTransaction,
  type RlsTenantContext,
} from './rls.js';

export const PG_CLIENT = Symbol('PG_CLIENT');

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  public readonly db: CampusOsDatabase;

  constructor(
    @Inject(PG_CLIENT) public readonly sql: postgres.Sql,
    private readonly metrics: MetricsService,
  ) {
    this.db = drizzle(sql, { schema });
  }

  async withTenant<T>(
    ctx: RlsTenantContext,
    fn: (txDb: CampusOsTransaction) => Promise<T>,
  ): Promise<T> {
    this.metrics.incrementDbTransaction();
    this.metrics.incrementRlsContextExecution();
    return withTenantContext(this.sql, ctx, fn);
  }

  async ping(): Promise<boolean> {
    const rows = await this.sql<{ ok: number }[]>`SELECT 1 AS ok`;
    return rows[0]?.ok === 1;
  }

  async onModuleDestroy(): Promise<void> {
    await this.sql.end({ timeout: 5 });
  }
}

@Global()
@Module({
  providers: [
    MetricsService,
    {
      provide: PG_CLIENT,
      useFactory: () => {
        const url = process.env['DATABASE_URL'];
        if (!url) {
          throw new Error('DATABASE_URL environment variable is required');
        }
        return postgres(url, { max: 20, idle_timeout: 20 });
      },
    },
    DatabaseService,
  ],
  exports: [PG_CLIENT, DatabaseService, MetricsService],
})
export class DatabaseModule {}
