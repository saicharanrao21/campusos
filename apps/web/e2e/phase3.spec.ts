import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /setup', async ({ page }) => {
  await page.goto('/setup');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end school setup: academic year, grade, section, and subject', async ({ page }) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  await page.goto('/login');

  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Saraswati Trust ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`saraswati-${uid}`);
  await page.getByLabel('School Name').fill('Saraswati Vidyalaya');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Lakshmi Devi');
  await page.getByLabel('Owner Email').fill(`lakshmi-${uid}@saraswati.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('SaraswatiPass#2026');
  await page.getByRole('button', { name: 'Create Organization & Sign In' }).click();
  await expect(page).toHaveURL(/\/security/);

  await page.goto('/setup');
  await expect(page.getByRole('heading', { name: 'School Setup & Academic Structure' })).toBeVisible();

  await page.getByRole('button', { name: 'Save Academic Year' }).click();
  await expect(page.getByText('2026-27', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Grades & Sections' }).click();
  await page.getByRole('button', { name: 'Create Grade' }).click();
  await expect(page.getByText('Created Grade Grade 6')).toBeVisible();
  await page.getByRole('button', { name: 'Create Section' }).click();
  await expect(page.getByText('Section A · Capacity 40')).toBeVisible();

  await page.getByRole('button', { name: 'Subjects & Curriculum' }).click();
  await page.getByRole('button', { name: 'Add Subject' }).click();
  await expect(page.getByText('MATH — Mathematics')).toBeVisible();
});
