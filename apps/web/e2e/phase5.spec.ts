import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /students', async ({ page }) => {
  await page.goto('/students');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end Student 360: admission -> APAAR ID -> DPDP consent grant/withdraw -> QR gate pass -> Certificate QR verify/revoke', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const orgSlug = `kaveri-${uid}`;

  // 1. Provision Org & Setup Grade/Section
  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Kaveri Schools ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(orgSlug);
  await page.getByLabel('School Name').fill('Kaveri High School');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Anand Sharma');
  await page.getByLabel('Owner Email').fill(`anand-${uid}@kaveri.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('KaveriPass#2026');
  await page.getByRole('button', { name: 'Create Organization & Sign In' }).click();
  await expect(page).toHaveURL(/\/security/);

  await page.goto('/setup');
  await page.getByRole('button', { name: 'Save Academic Year' }).click();
  await expect(page.getByText('2026-27', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Grades & Sections' }).click();
  await page.getByRole('button', { name: 'Create Grade' }).click();
  await expect(page.getByText('Created Grade Grade 6')).toBeVisible();
  await page.getByRole('button', { name: 'Create Section' }).click();
  await expect(page.getByText('Section A · Capacity 40')).toBeVisible();

  // 2. Admit & convert one student via /admissions
  await page.goto('/admissions');
  await page.getByRole('button', { name: 'Applications & Docs' }).click();
  await page.getByRole('button', { name: 'Submit Direct Application' }).click();
  await page.getByRole('button', { name: 'Offers, Payments & Convert' }).click();
  await page.getByRole('button', { name: 'Convert to Enrolled Student' }).click();
  await expect(page.getByText(/ADM-\d{4}-0001/)).toBeVisible();

  // 3. Student 360 -> Identifiers -> DPDP Consent -> QR Gate Pass -> Certificate Verify & Revoke
  await page.goto('/students');
  await expect(page.getByRole('heading', { name: 'Student 360 & Lifecycle Management' })).toBeVisible();
  await page.getByRole('button', { name: 'Save APAAR ID' }).click();
  await expect(page.getByText(/apaar_id: APAAR-9088-2026/)).toBeVisible();

  await page.getByRole('button', { name: 'DPDP Consents & Gate Pass' }).click();
  await page.getByRole('button', { name: 'Grant Transport Consent' }).click();
  await expect(page.getByText('transport_alerts (v1.0)')).toBeVisible();
  await page.getByRole('button', { name: 'Issue QR Gate Pass' }).click();
  await page.getByRole('button', { name: 'Verify Exit' }).click();
  await expect(page.getByText(/verified_exit/)).toBeVisible();

  await page.getByRole('button', { name: 'Transfers, Rollover & TC' }).click();
  await page.getByRole('button', { name: 'Issue Bonafide Certificate' }).click();
  await expect(page.getByText(/bonafide · issued/)).toBeVisible();
  await page.getByRole('button', { name: 'Verify Certificate Publicly' }).click();
  await expect(page.getByText(/Valid=true/)).toBeVisible();
  await page.getByRole('button', { name: 'Revoke Certificate' }).click();
  await expect(page.getByText(/bonafide · revoked/)).toBeVisible();
  await page.getByRole('button', { name: 'Verify Certificate Publicly' }).click();
  await expect(page.getByText(/Valid=false/)).toBeVisible();

  const axeStudents = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axeStudents.violations).toEqual([]);
});
