import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /migration', async ({ page }) => {
  await page.goto('/migration');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end Migration Studio: CSV error dry-run block -> clean dry-run pass -> commit -> rollback -> exit export', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  // 1. Provision org & setup AY / Grade 6 / Section A
  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Godavari Migration ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`mig-${uid}`);
  await page.getByLabel('School Name').fill('Migration Test School');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Suresh Admin');
  await page.getByLabel('Owner Email').fill(`suresh-${uid}@mig.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('MigStrongPass#2026');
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

  // 2. Upload invalid CSV first -> verify dry_run_failed & row errors
  await page.goto('/migration');
  await expect(page.getByRole('heading', { name: 'Migration Studio & Tenant Exit Export' })).toBeVisible();
  await page
    .getByLabel('CSV Roster Input (headers + rows)')
    .fill('first_name,last_name,dob,grade_code,section_name,guardian_name,guardian_phone\nBad,Row,bad-dob,6,A,Parent,12');
  await page.getByRole('button', { name: 'Upload & Auto-Map CSV' }).click();
  await expect(page.getByText('students-batch.csv (1 rows)')).toBeVisible();
  await page.getByRole('button', { name: 'Run Dry-Run Validation' }).click();
  await expect(page.getByText('dry_run_failed')).toBeVisible();
  await expect(page.getByText(/Row 1 \(dob\)/)).toBeVisible();

  // 3. Upload valid CSV -> Dry-run passed -> Commit -> Rollback -> Export
  await page
    .getByLabel('CSV Roster Input (headers + rows)')
    .fill('first_name,last_name,dob,grade_code,section_name,guardian_name,guardian_phone\nKarthik,Reddy,2015-03-18,6,A,Mohan Reddy,9848055111\nSneha,Rao,2015-07-22,6,A,Lakshmi Rao,9848055222');
  await page.getByRole('button', { name: 'Upload & Auto-Map CSV' }).click();
  await expect(page.getByText('students-batch.csv (2 rows)')).toBeVisible();
  await page.getByRole('button', { name: 'Run Dry-Run Validation' }).click();
  await expect(page.getByText('dry_run_passed')).toBeVisible();

  await page.getByRole('button', { name: 'Commit Validated Batch' }).click();
  await expect(page.getByText('Rollback Batch')).toBeVisible();
  await page.getByRole('button', { name: 'Rollback Batch' }).click();
  await expect(page.getByText('rolled_back')).toBeVisible();

  await page.getByRole('button', { name: 'Tenant Exit Export' }).click();
  await page.getByRole('button', { name: 'Export Student XLSX' }).click();
  await expect(page.getByText(/student_directory \(xlsx\)/)).toBeVisible();

  const axePop = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axePop.violations).toEqual([]);
});
