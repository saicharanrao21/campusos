import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /lms and /site', async ({ page }) => {
  for (const route of ['/lms', '/site']) {
    await page.goto(route);
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axe.violations, `Route ${route} had a11y violations`).toEqual([]);
  }
});

test('End-to-end Phase 14 LMS, Principal Dashboard & Public Microsite Enquiry + Localization flow', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const orgSlug = `gautama-${uid}`;

  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Gautama Trust ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(orgSlug);
  await page.getByLabel('School Name').fill('Gautama Vidyalaya');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Principal Rao');
  await page.getByLabel('Owner Email').fill(`rao-${uid}@gautama.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('GautamaStrong#2026');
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
  await page.getByRole('button', { name: 'Subjects & Curriculum' }).click();
  await page.getByRole('button', { name: 'Add Subject' }).click();
  await expect(page.getByText('MATH — Mathematics')).toBeVisible();

  await page.goto('/admissions');
  await page.getByRole('button', { name: 'Applications & Docs' }).click();
  await page.getByRole('button', { name: 'Submit Direct Application' }).click();
  await page.getByRole('button', { name: 'Offers, Payments & Convert' }).click();
  await page.getByRole('button', { name: 'Convert to Enrolled Student' }).click();
  await expect(page.getByText(/ADM-\d{4}-0001/)).toBeVisible();

  await page.goto('/lms');
  await expect(page.getByRole('heading', { name: /LMS, Quizzes & Principal Dashboard/ })).toBeVisible();

  await page.getByRole('button', { name: 'Create LMS Course' }).click();
  await expect(page.getByText('NEP Foundation Mathematics').first()).toBeVisible();
  await page.getByRole('button', { name: 'Add Course Unit' }).click();
  await page.getByRole('button', { name: 'Add Learning Resource' }).click();
  await expect(page.getByText(/Visual Algebra Walkthrough Video/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Assignments' }).click();
  await page.getByRole('button', { name: 'Create Assignment' }).click();
  await expect(page.getByText('Algebra Proof Worksheet 1').first()).toBeVisible();
  await page.getByRole('button', { name: 'Submit Assignment' }).click();
  await page.getByRole('button', { name: 'Lock Assignment Window' }).click();
  await expect(page.getByText('Window Locked').first()).toBeVisible();

  await page.getByRole('button', { name: 'Quizzes & Live Classes' }).click();
  await page.getByRole('button', { name: 'Create Online Quiz' }).click();
  await expect(page.getByText('Weekly Checkpoint Quiz').first()).toBeVisible();
  await page.getByRole('button', { name: 'Lock Quiz Window' }).click();
  await expect(page.getByText('Window Locked').first()).toBeVisible();

  await page.getByRole('button', { name: 'Principal Executive Dashboard' }).click();
  await expect(page.getByText(/Enrolled Students:/).first()).toBeVisible();

  // Persist Telugu locale preference in DB
  await page.getByLabel('Language / భాష / भाषा').selectOption('te');
  await expect(page.getByRole('heading', { name: 'LMS, క్విజ్‌లు మరియు ప్రిన్సిపాల్ డ్యాష్‌బోర్డ్' })).toBeVisible();

  // Public School Microsite lookup & live enquiry intake without authentication
  await page.goto('/site');
  await page.getByLabel('Organization Slug').fill(orgSlug);
  await page.getByLabel('School Code').fill('GVS');
  await page.getByRole('button', { name: 'Load School Microsite' }).click();
  await expect(page.getByRole('heading', { name: 'Gautama Vidyalaya' })).toBeVisible();
  await page.getByRole('button', { name: 'Submit Public Enquiry' }).click();
  await expect(page.getByText(/Enquiry Logged:/).first()).toBeVisible();
});
