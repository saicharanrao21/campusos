import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /admissions and /portal', async ({ page }) => {
  await page.goto('/admissions');
  const axeAdm = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axeAdm.violations).toEqual([]);

  await page.goto('/portal');
  const axePortal = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axePortal.violations).toEqual([]);
});

test('End-to-end Admissions CRM & Public Applicant Portal flow -> student conversion', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const orgSlug = `vidya-${uid}`;

  // 1. Provision organization & school via /login
  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Vidya Bhavan Trust ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(orgSlug);
  await page.getByLabel('School Name').fill('Vidya Bhavan School');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Meenakshi Rao');
  await page.getByLabel('Owner Email').fill(`meenakshi-${uid}@vidya.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('VidyaPass#2026');
  await page.getByRole('button', { name: 'Create Organization & Sign In' }).click();
  await expect(page).toHaveURL(/\/security/);

  // 2. Setup AY, Grade 6, Section A via /setup
  await page.goto('/setup');
  await page.getByRole('button', { name: 'Save Academic Year' }).click();
  await expect(page.getByText('2026-27', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Grades & Sections' }).click();
  await page.getByRole('button', { name: 'Create Grade' }).click();
  await expect(page.getByText('Created Grade Grade 6')).toBeVisible();
  await page.getByRole('button', { name: 'Create Section' }).click();
  await expect(page.getByText('Section A · Capacity 40')).toBeVisible();

  // 3. Submit an online public application on /portal (using orgSlug & default school code GVS)
  await page.goto('/portal');
  await page.getByLabel('School Organization Slug').fill(orgSlug);
  await page.getByLabel('School Code').fill('GVS');
  await page.getByRole('button', { name: 'Load School Admissions Form' }).click();
  await expect(page.getByText('Applying to Vidya Bhavan School')).toBeVisible();
  await page.getByRole('button', { name: 'Submit Online Application' }).click();
  await expect(page.getByText(/APP-2026-.*Meera Nair/)).toBeVisible();

  // Check axe while portal is populated
  const axePopulatedPortal = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axePopulatedPortal.violations).toEqual([]);

  // 4. Switch to Admissions CRM (/admissions), issue offer, accept, and convert to Canonical Student
  await page.goto('/admissions');
  await expect(page.getByRole('heading', { name: 'Admissions CRM & Enrolment' })).toBeVisible();

  await page.getByRole('button', { name: 'Offers, Payments & Convert' }).click();
  await page.getByRole('button', { name: /Issue Offer/ }).click();
  await expect(page.getByText(/OFR-2026-/)).toBeVisible();

  await page.getByRole('button', { name: 'Accept Offer on Guardian Confirmation' }).click();
  await page.getByRole('button', { name: 'Record Sandbox Deposit Payment' }).click();
  await page.getByRole('button', { name: 'Convert to Enrolled Student' }).click();

  await expect(page.getByText(/ADM-\d{4}-0001/)).toBeVisible();
});
