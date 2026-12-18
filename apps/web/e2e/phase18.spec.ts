import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /compliance', async ({ page }) => {
  await page.goto('/compliance');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end Phase 18 Hardening & DR flow: Retention -> Legal Hold -> KMS Rotation -> Timed DR Drill', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Nalanda DR ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`nal-${uid}`);
  await page.getByLabel('School Name').fill('Nalanda Public School');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('DPO Security Admin');
  await page.getByLabel('Owner Email').fill(`dpo-${uid}@nalanda.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('NalStrong#2026');
  await page.getByRole('button', { name: 'Create Organization & Sign In' }).click();
  await expect(page).toHaveURL(/\/security/);

  await page.goto('/compliance');
  await expect(
    page.getByRole('heading', { name: 'Security Hardening, DPDP Lifecycle, KMS & Disaster Recovery' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Save Retention Policy' }).click();
  await expect(page.getByText('student_profile').first()).toBeVisible();

  await page.getByRole('button', { name: 'Place Legal Hold' }).click();
  await expect(page.getByText('active', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Release Legal Hold' }).click();
  await expect(page.getByText('released', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'KMS Key Rotation' }).click();
  await page.getByRole('button', { name: 'Rotate KMS Key' }).click();
  await expect(page.getByText(/v1 → v2/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Backup & DR Drills' }).click();
  await page.getByRole('button', { name: 'Run Timed DR Drill' }).click();
  await expect(page.getByText(/pg_dump_isolated_restore/).first()).toBeVisible({ timeout: 30_000 });
});
