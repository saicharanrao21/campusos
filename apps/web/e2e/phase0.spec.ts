import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const ROUTES = ['/', '/erp', '/super-admin', '/portal', '/design-system'];

for (const route of ROUTES) {
  test(`WCAG 2.2 AA & zero axe violations on ${route} (TST-003)`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('h1')).toBeVisible();

    const axeResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();

    expect(axeResults.violations).toEqual([]);
  });
}

test('Interactive ERP flows, 48px touch targets, and Telugu/Hindi localization', async ({ page }) => {
  await page.goto('/erp');

  // Verify primary buttons meet >= 48px touch target guideline
  const quickBtn = page.getByRole('button', { name: 'Quick attendance' });
  const box = await quickBtn.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(48);

  // Switch to Telugu and verify live heading update
  const langSelect = page.getByLabel('Language / భాష / भाषा');
  await langSelect.selectOption('te');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ప్రిన్సిపాల్');

  // Switch back to English and run attendance marking
  await langSelect.selectOption('en');
  await quickBtn.click();
  await expect(page.getByRole('heading', { name: 'Class 6B · Rapid Attendance' })).toBeVisible();
  await page.getByRole('button', { name: 'Mark all present' }).click();
  await expect(page.getByText('8 of 8 marked')).toBeVisible();

  // Command search jump to Fees
  await page.getByRole('button', { name: 'Open command search' }).click();
  await page
    .getByRole('dialog', { name: 'Command search' })
    .getByRole('button', { name: /Fees & Payments/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Fee Collection · 3-Step Flow' })).toBeVisible();
});
