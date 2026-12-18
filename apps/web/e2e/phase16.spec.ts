import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /integrations', async ({ page }) => {
  await page.goto('/integrations');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end Integrations flow: Biometric Pair -> Webhook Dispatch -> KMS Ref -> Tally & UDISE+ Export', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Veda Edge ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`veda-${uid}`);
  await page.getByLabel('School Name').fill('Veda Public School');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Arjun CTO');
  await page.getByLabel('Owner Email').fill(`arjun-${uid}@veda.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('VedaStrong#2026');
  await page.getByRole('button', { name: 'Create Organization & Sign In' }).click();
  await expect(page).toHaveURL(/\/security/);

  await page.goto('/integrations');
  await expect(page.getByRole('heading', { name: 'Integrations Hub, Edge Agent & Regulatory Exports' })).toBeVisible();

  await page.getByRole('button', { name: 'Pair ZKTeco Edge Device' }).click();
  await expect(page.getByText(/ZKT-/).first()).toBeVisible();

  await page.getByRole('button', { name: 'API Keys & Webhooks' }).click();
  await page.getByRole('button', { name: 'Create API Client' }).click();
  await page.getByRole('button', { name: 'Register Webhook Endpoint' }).click();
  await expect(page.getByRole('button', { name: 'Dispatch Test Webhook' })).toBeEnabled();
  await page.getByRole('button', { name: 'Dispatch Test Webhook' }).click();
  await expect(page.getByText('delivered', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'KMS Credential Refs' }).click();
  await page.getByRole('button', { name: 'Register KMS Reference' }).click();
  await expect(page.getByText(/kms:\/\/ap-south-1/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Tally & UDISE+ Export' }).click();
  await page.getByRole('button', { name: 'Sync TallyPrime Bridge' }).click();
  await expect(page.getByText('tally_bridge_sync').first()).toBeVisible();
  await page.getByRole('button', { name: 'Export UDISE+ XML' }).click();
  await expect(page.getByText('regulatory_udise_plus').first()).toBeVisible();
});
