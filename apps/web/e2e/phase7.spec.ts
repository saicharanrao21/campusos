import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /attendance', async ({ page }) => {
  await page.goto('/attendance');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end Attendance & Offline Sync queue survives page reload and protects server-corrected status', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  // 1. Provision org, setup AY / Grade / Section, admit 1 student
  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Vamsi Schools ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`vamsi-${uid}`);
  await page.getByLabel('School Name').fill('Vamsi Public School');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Padma Principal');
  await page.getByLabel('Owner Email').fill(`padma-${uid}@vamsi.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('VamsiStrong#2026');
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

  await page.goto('/admissions');
  await page.getByRole('button', { name: 'Applications & Docs' }).click();
  await page.getByRole('button', { name: 'Submit Direct Application' }).click();
  await page.getByRole('button', { name: 'Offers, Payments & Convert' }).click();
  await page.getByRole('button', { name: 'Convert to Enrolled Student' }).click();
  await expect(page.getByText(/ADM-\d{4}-0001/)).toBeVisible();

  // 2. Open /attendance -> toggle Offline Mode -> mark Absent -> reload page -> queue persists! -> Go online & Sync!
  await page.goto('/attendance');
  await expect(page.getByRole('heading', { name: 'Attendance, Timetable & Offline Sync' })).toBeVisible();
  await page.getByRole('button', { name: 'Switch to Offline Mode' }).click();
  await page.getByRole('button', { name: 'Absent' }).first().click();
  await expect(page.getByText('Queued offline (1)')).toBeVisible();

  await page.reload();
  await expect(page.getByText('Queued offline (1)')).toBeVisible();

  await page.getByRole('button', { name: 'Sync Offline Queue (1)' }).click();
  await expect(page.getByText('Synced with server')).toBeVisible();
  await expect(page.getByText('absent', { exact: true })).toBeVisible();

  const axePop = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axePop.violations).toEqual([]);
});
