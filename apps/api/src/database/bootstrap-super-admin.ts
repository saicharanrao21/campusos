import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { hashPassword } from '../modules/identity/security-crypto.js';

/**
 * Safe CLI bootstrap for the initial CampusOS Platform Super Admin (ROLE-001).
 * Reads credentials strictly from environment variables (never hardcoded).
 *
 * Usage:
 *   PLATFORM_ADMIN_EMAIL=ops@example.com \
 *   PLATFORM_ADMIN_PASSWORD='<14+ char strong password>' \
 *   PLATFORM_ADMIN_NAME='CampusOS Platform Admin' \
 *   DATABASE_ADMIN_URL=postgresql://... \
 *   npx tsx src/database/bootstrap-super-admin.ts
 */
async function main() {
  const adminUrl = process.env['DATABASE_ADMIN_URL'] ?? process.env['DATABASE_URL'];
  const email = process.env['PLATFORM_ADMIN_EMAIL']?.trim().toLowerCase();
  const password = process.env['PLATFORM_ADMIN_PASSWORD'] ?? '';
  const displayName = process.env['PLATFORM_ADMIN_NAME']?.trim() || 'Platform Super Admin';

  if (!adminUrl) {
    throw new Error('DATABASE_ADMIN_URL (or DATABASE_URL) is required.');
  }
  if (!email || !email.includes('@')) {
    throw new Error('PLATFORM_ADMIN_EMAIL must be a valid email address.');
  }
  if (password.length < 14) {
    throw new Error('PLATFORM_ADMIN_PASSWORD must be at least 14 characters.');
  }

  const sql = postgres(adminUrl, { max: 1 });
  try {
    const existing = await sql<{ user_id: string }[]>`
      SELECT user_id FROM identities WHERE provider = 'password' AND identifier = ${email} LIMIT 1
    `;
    if (existing.length > 0) {
      console.warn(`[bootstrap-super-admin] Identity already exists for ${email} (userId=${existing[0]!.user_id}).`);
      return;
    }

    const platformOrgSlug = process.env['PLATFORM_ORG_SLUG']?.trim().toLowerCase() || 'campusos-platform';
    const passwordHash = hashPassword(password);

    await sql.begin(async (tx) => {
      const orgRows = await tx<{ id: string }[]>`
        INSERT INTO organizations (id, name, slug, status)
        VALUES (${randomUUID()}, 'CampusOS Platform', ${platformOrgSlug}, 'active')
        ON CONFLICT (slug) DO UPDATE SET name = organizations.name
        RETURNING id
      `;
      const orgId = orgRows[0]!.id;

      const userId = randomUUID();
      await tx`
        INSERT INTO users (id, email, display_name, status, is_platform_user)
        VALUES (${userId}, ${email}, ${displayName}, 'active', true)
      `;
      await tx`
        INSERT INTO identities (id, user_id, provider, identifier, password_hash, mfa_enabled)
        VALUES (${randomUUID()}, ${userId}, 'password', ${email}, ${passwordHash}, false)
      `;
      await tx`
        INSERT INTO memberships (id, user_id, organization_id, school_id, campus_id, role_id, status)
        VALUES (${randomUUID()}, ${userId}, ${orgId}, NULL, NULL, 'ROLE-001', 'active')
      `;
    });

    console.warn(
      `[bootstrap-super-admin] Created ROLE-001 Platform Admin for ${email}. IMPORTANT: Sign in and enroll TOTP MFA immediately at /security.`,
    );
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error('[bootstrap-super-admin] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
