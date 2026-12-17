import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = join(__dirname, 'migrations');

async function ensureMigrationsTable(sql: postgres.Sql) {
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS schema_migrations_history (
      id text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);
}

export async function runMigrations(
  direction: 'up' | 'down',
  databaseUrl = process.env['DATABASE_ADMIN_URL'] ?? process.env['DATABASE_URL'],
  targetCount = direction === 'down' ? 1 : Number.MAX_SAFE_INTEGER,
): Promise<string[]> {
  if (!databaseUrl) {
    throw new Error('DATABASE_ADMIN_URL or DATABASE_URL is required');
  }

  const sql = postgres(databaseUrl, { max: 1 });
  const executed: string[] = [];

  try {
    await ensureMigrationsTable(sql);
    const files = (await readdir(MIGRATIONS_DIR)).sort();
    const upFiles = files.filter((f) => f.endsWith('.sql') && !f.endsWith('.down.sql'));

    const appliedRows = await sql<{ id: string }[]>`
      SELECT id FROM schema_migrations_history ORDER BY id ASC
    `;
    const appliedSet = new Set(appliedRows.map((r) => r.id));

    if (direction === 'up') {
      for (const file of upFiles) {
        if (appliedSet.has(file)) continue;
        const content = await readFile(join(MIGRATIONS_DIR, file), 'utf8');
        await sql.begin(async (tx) => {
          await tx.unsafe(content);
          await tx.unsafe(`INSERT INTO schema_migrations_history (id) VALUES ($1)`, [file]);
        });
        executed.push(file);
        if (executed.length >= targetCount) break;
      }
    } else {
      const appliedDesc = appliedRows.map((r) => r.id).reverse();
      for (const file of appliedDesc) {
        const downFile = file.replace(/\.sql$/, '.down.sql');
        const downSql = await readFile(join(MIGRATIONS_DIR, downFile), 'utf8');
        await sql.begin(async (tx) => {
          await tx.unsafe(downSql);
          await tx.unsafe(`DELETE FROM schema_migrations_history WHERE id = $1`, [file]);
        });
        executed.push(downFile);
        if (executed.length >= targetCount) break;
      }
    }
    return executed;
  } finally {
    await sql.end();
  }
}

const isCli =
  process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase();

if (isCli) {
  const dir = process.argv[2] === 'down' ? 'down' : 'up';
  runMigrations(dir)
    .then((applied) => {
      console.warn(`[migrate:${dir}] Completed:`, applied.length > 0 ? applied.join(', ') : 'none');
    })
    .catch((err) => {
      console.error(`[migrate:${dir}] Failed:`, err);
      process.exit(1);
    });
}
