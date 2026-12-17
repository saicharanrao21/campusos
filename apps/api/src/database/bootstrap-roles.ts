import postgres from 'postgres';

async function bootstrapRoles() {
  const adminUrl = process.env['DATABASE_ADMIN_URL'] ?? process.env['DATABASE_URL'];
  if (!adminUrl) {
    throw new Error('DATABASE_ADMIN_URL or DATABASE_URL is required to bootstrap database roles');
  }

  const appUrl = process.env['DATABASE_URL'];
  let appPassword = 'change_me_local_app_password';
  if (appUrl) {
    try {
      const parsed = new URL(appUrl);
      if (parsed.password) {
        appPassword = decodeURIComponent(parsed.password);
      }
    } catch {
      // Fallback to default local dev password if URL parsing is skipped
    }
  }

  const sql = postgres(adminUrl, { max: 1 });
  try {
    const escapedPassword = appPassword.replace(/'/g, "''");
    await sql.unsafe(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'campusos_app') THEN
          EXECUTE format(
            'CREATE ROLE campusos_app LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS',
            '${escapedPassword}'
          );
        ELSE
          EXECUTE format(
            'ALTER ROLE campusos_app WITH LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS',
            '${escapedPassword}'
          );
        END IF;
      END
      $$;
    `);
    await sql.unsafe(`GRANT USAGE ON SCHEMA public TO campusos_app;`);
    console.warn('[bootstrap-roles] Verified least-privilege role campusos_app (NOBYPASSRLS).');
  } finally {
    await sql.end();
  }
}

bootstrapRoles().catch((err) => {
  console.error('[bootstrap-roles] Failed:', err);
  process.exit(1);
});
