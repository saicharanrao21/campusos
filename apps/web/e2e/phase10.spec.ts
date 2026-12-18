import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /communications', async ({ page }) => {
  await page.goto('/communications');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end Communication Hub flow: Credits -> DLT Template -> Outage Simulation -> Quiet Deferral + Daytime Release -> SMS Fallback', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Krishna Comms ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`krishna-${uid}`);
  await page.getByLabel('School Name').fill('Krishna Public School');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Sita Principal');
  await page.getByLabel('Owner Email').fill(`sita-${uid}@krishna.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('KrishnaStrong#2026');
  await page.getByRole('button', { name: 'Create Organization & Sign In' }).click();
  await expect(page).toHaveURL(/\/security/);

  await page.goto('/communications');
  await expect(page.getByRole('heading', { name: 'Communication Hub, DLT & Failover Delivery' })).toBeVisible();

  await page.getByRole('button', { name: 'Top Up Credits (+₹50)' }).click();
  await expect(page.getByText('₹50', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Register DLT SMS Template' }).click();
  await expect(page.getByText(/DLT ID: 1107169000088888/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Simulate WhatsApp Outage + SMS Provider' }).click();
  await expect(page.getByText('Configured Unhealthy WhatsApp + Healthy SMS Failover').first()).toBeVisible();

  await page.getByRole('button', { name: 'Quiet Hours & Opt-In' }).click();
  await page.getByRole('button', { name: 'Save Quiet Hours (21:00–07:00 IST)' }).click();
  await expect(page.getByText(/21:00 – 7:00 IST/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Dispatch & Campaigns' }).click();
  await page.getByRole('button', { name: 'Send Non-Urgent at 22:00 IST (Defers)' }).click();
  await expect(page.getByText('Queued Quiet-Hours Deferred Notice (22:00 IST)').first()).toBeVisible();

  await page.getByRole('button', { name: 'Send WhatsApp (Triggers SMS Failover)' }).click();
  await expect(page.getByText('WhatsApp Outage -> Auto SMS Fallback Executed').first()).toBeVisible();

  await page.getByRole('button', { name: 'Delivery Logs & Failover' }).click();
  await expect(page.getByText('WHATSAPP -> SMS').first()).toBeVisible();
  await expect(page.getByText('deferred_quiet_hours').first()).toBeVisible();
  await page.getByRole('button', { name: 'Release Daytime' }).first().click();
  await expect(page.getByText('Released Quiet-Hours Message in Daytime Window').first()).toBeVisible();
});
