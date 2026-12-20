import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /login and /security', async ({ page }) => {
  for (const route of ['/login', '/security']) {
    await page.goto(route);
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axe.violations).toEqual([]);
  }
});

test('End-to-end DB-backed org onboarding, school creation, MFA setup, and audit view', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  await page.goto('/login');

  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Kakatiya Trust ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`kakatiya-${uid}`);
  await page.getByLabel('School Name').fill('Kakatiya Public School');
  await page.getByLabel('Main Campus Name').fill('Warangal Main Campus');
  await page.getByLabel('Full Name').fill('Suresh Rao');
  await page.getByLabel('Owner Email').fill(`suresh-${uid}@kakatiya.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('KakatiyaPass#2026');
  await page.getByRole('button', { name: 'Create Organization & Sign In' }).click();

  await expect(page).toHaveURL(/\/erp/);
  // Navigate to /security to verify org/school hierarchy, school creation, MFA setup, and audit trail
  await page.goto('/security');
  await expect(page.getByText(`Kakatiya Trust ${uid}`)).toBeVisible();
  await expect(page.getByText('GVS · Kakatiya Public School')).toBeVisible();

  // Create second school persisted in PostgreSQL
  await page.getByLabel('School Code').fill('KPS2');
  await page.getByLabel('School Name').fill('Kakatiya Junior Wing');
  await page.getByRole('button', { name: 'Create School' }).click();
  await expect(page.getByText('KPS2 · Kakatiya Junior Wing')).toBeVisible();

  // Open MFA tab and initiate TOTP enrollment
  await page.getByRole('button', { name: 'MFA & Sessions' }).click();
  await page.getByRole('button', { name: 'Enroll Authenticator App' }).click();
  await expect(page.getByText('Authenticator Secret:')).toBeVisible();

  // Open Immutable Audit Trail and verify school creation audit event
  await page.getByRole('button', { name: 'Immutable Audit Trail' }).click();
  await expect(page.getByText('tenancy.school.created')).toBeVisible();
});
