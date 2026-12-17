import { sql } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type postgres from 'postgres';
import * as schema from './schema/core.js';

export type CampusOsDatabase = PostgresJsDatabase<typeof schema>;
export type CampusOsTransaction = Parameters<Parameters<CampusOsDatabase['transaction']>[0]>[0];
export type CampusOsDbExecutor = CampusOsDatabase | CampusOsTransaction;

export interface RlsTenantContext {
  organizationId?: string;
  schoolId?: string | null;
  campusId?: string | null;
  userId?: string;
  isPlatformAdmin?: boolean;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertValidUuidOrEmpty(val: string | null | undefined, name: string): string {
  if (!val) return '';
  if (!UUID_REGEX.test(val)) {
    throw new Error(`Invalid UUID for RLS context ${name}`);
  }
  return val;
}

/**
 * Executes `fn` inside a Drizzle PostgreSQL transaction with transaction-local (`is_local = true`)
 * RLS settings. Prevents connection pool bleed across tenants and enforces server-side tenant scope.
 */
export async function withTenantContext<T>(
  sqlClient: postgres.Sql,
  ctx: RlsTenantContext,
  fn: (txDb: CampusOsTransaction) => Promise<T>,
): Promise<T> {
  if (!ctx.isPlatformAdmin && !ctx.organizationId) {
    throw new Error('Tenant RLS context requires organizationId unless isPlatformAdmin=true');
  }

  const orgId = assertValidUuidOrEmpty(ctx.organizationId, 'organizationId');
  const schoolId = assertValidUuidOrEmpty(ctx.schoolId, 'schoolId');
  const campusId = assertValidUuidOrEmpty(ctx.campusId, 'campusId');
  const userId = ctx.userId ?? 'anonymous';
  const isAdmin = ctx.isPlatformAdmin ? 'true' : 'false';

  const db = drizzle(sqlClient, { schema });
  return db.transaction(async (txDb) => {
    await txDb.execute(sql`
      SELECT
        set_config('app.org_id', ${orgId}, true),
        set_config('app.school_id', ${schoolId}, true),
        set_config('app.campus_id', ${campusId}, true),
        set_config('app.user_id', ${userId}, true),
        set_config('app.is_platform_admin', ${isAdmin}, true)
    `);
    return fn(txDb);
  });
}
