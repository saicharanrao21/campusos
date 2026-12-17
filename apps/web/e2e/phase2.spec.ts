import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /billing and /status', async ({ page }) => {
  for (const route of ['/billing', '/status']) {
    await page.goto(route);
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axe.violations).toEqual([]);
  }
});

test('End-to-end org commercial billing, domain verification, white-label branding, and support ticket', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  await page.goto('/login');

  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Godavari Trust ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`godavari-${uid}`);
  await page.getByLabel('School Name').fill('Godavari High School');
  await page.getByLabel('Main Campus Name').fill('Karimnagar Main');
  await page.getByLabel('Full Name').fill('Ramesh Babu');
  await page.getByLabel('Owner Email').fill(`ramesh-${uid}@godavari.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('GodavariPass#2026');
  await page.getByRole('button', { name: 'Create Organization & Sign In' }).click();

  await expect(page).toHaveURL(/\/security/);

  // Navigate to Billing & Commercial console
  await page.goto('/billing');
  await expect(page.getByText('Growth School (GROWTH)')).toBeVisible();

  await page.getByLabel('15-Character GSTIN').fill('36AABCG1234K1Z5');
  await page.getByLabel('Billing Email').fill(`accounts-${uid}@godavari.test`);
  await page.getByRole('button', { name: 'Save Billing Profile' }).click();
  await expect(page.getByText('Updated organization GST/billing profile')).toBeVisible();

  // Domains & White-Label Branding
  await page.getByRole('button', { name: 'Domains & White-Label' }).click();
  await page.getByLabel('Domain / Subdomain').fill(`school-${uid}.campusos.in`);
  await page.getByRole('button', { name: 'Register Domain' }).click();
  await expect(page.getByText(`school-${uid}.campusos.in`)).toBeVisible();
  await page.getByRole('button', { name: 'Verify DNS' }).click();
  await expect(page.getByText('Verified', { exact: true })).toBeVisible();

  // Support ticket submission
  await page.getByRole('button', { name: 'Support Tickets' }).click();
  await page.getByLabel('Subject').fill('Enable Telugu portal templates');
  await page.getByLabel('Description').fill('Please verify Telugu font rendering on fee receipt PDFs.');
  await page.getByRole('button', { name: 'Submit Ticket' }).click();
  await expect(page.getByText('Enable Telugu portal templates')).toBeVisible();
});
