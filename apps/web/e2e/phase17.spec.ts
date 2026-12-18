import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /analytics', async ({ page }) => {
  await page.goto('/analytics');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end Analytics & Safe AI flow: Report Builder -> Safe AI Guardrail -> Draft Approval', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Saraswati Analytics ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`sara-${uid}`);
  await page.getByLabel('School Name').fill('Saraswati Vidya Mandir');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Dr. Meera Principal');
  await page.getByLabel('Owner Email').fill(`meera-${uid}@saraswati.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('SaraStrong#2026');
  await page.getByRole('button', { name: 'Create Organization & Sign In' }).click();
  await expect(page).toHaveURL(/\/security/);

  await page.goto('/analytics');
  await expect(
    page.getByRole('heading', { name: 'School Analytics, Custom Reports & Safe AI Assistant' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Report Builder' }).click();
  await page.getByRole('button', { name: 'Save Attendance Report' }).click();
  await expect(page.getByText('Attendance Weekly Digest 1').first()).toBeVisible();

  await page.getByRole('button', { name: 'Safe AI Query' }).click();
  await page.getByRole('button', { name: 'Run Safe Semantic Query' }).click();
  await expect(page.getByText(/Stripped: guardianPhone, aadhaar/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Test Raw SQL Block' }).click();
  await expect(page.getByText('SQL Rejected').first()).toBeVisible();

  await page.getByRole('button', { name: 'Drafts & Anomalies' }).click();
  await page.getByRole('button', { name: 'Generate Circular Draft' }).click();
  await expect(page.getByText('draft_pending_approval').first()).toBeVisible();
  await page.getByRole('button', { name: 'Approve Draft' }).first().click();
  await expect(page.getByText('approved', { exact: true }).first()).toBeVisible();
});
