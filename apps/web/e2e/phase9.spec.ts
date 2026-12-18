import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /exams', async ({ page }) => {
  await page.goto('/exams');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end Exams & Curriculum flow: Outcome -> Term & Exam -> Marks Entry -> Moderation & Approval Gate -> Publish Report Card + NEP HPC -> Re-evaluation', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Godavari Schools ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`godavari-${uid}`);
  await page.getByLabel('School Name').fill('Godavari Public School');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Lakshmi Principal');
  await page.getByLabel('Owner Email').fill(`lakshmi-${uid}@godavari.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('GodavariStrong#2026');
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

  await page.goto('/exams');
  await expect(page.getByRole('heading', { name: 'Curriculum, Exams, CBT & NEP 2020 HPC' })).toBeVisible();

  await page.getByRole('button', { name: 'Add Curriculum Outcome' }).click();
  await expect(page.getByText(/CBSE-\d{4}/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Exams, Banks & CBT' }).click();
  await page.getByRole('button', { name: 'Create Term & Half-Yearly Exam' }).click();
  await expect(page.getByText('Half-Yearly Assessment 2026').first()).toBeVisible();

  await page.getByRole('button', { name: 'Schedule Subject Exam Slot' }).click();
  await expect(page.getByText('Scheduled Subject Exam Slot')).toBeVisible();
  await page.getByRole('button', { name: 'Issue Admit Cards for Section' }).click();
  await expect(page.getByText(/1 admit cards/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Marks & Moderation Gate' }).click();
  await page.getByRole('button', { name: 'Save Marks for First Student' }).click();
  await expect(page.getByText(/Raw: 82 · Moderated: 82/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Apply +3 Grace Moderation' }).click();
  await expect(page.getByText(/Raw: 82 · Moderated: 85/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Approve Moderation Gate' }).click();
  await expect(page.getByRole('button', { name: 'Publish Report Cards & HPC' })).toBeEnabled();
  await page.getByRole('button', { name: 'Publish Report Cards & HPC' }).click();
  await expect(page.getByText('Published Academic Report Card & NEP 2020 HPC')).toBeVisible();

  await page.getByRole('button', { name: 'Report Cards & HPC', exact: true }).click();
  await expect(page.getByText('Overall 85.00%').first()).toBeVisible();
  await expect(page.getByText('NEP 2020 Holistic Progress Card').first()).toBeVisible();

  await page.getByRole('button', { name: 'Request Re-evaluation Appeal' }).click();
  await expect(page.getByRole('button', { name: 'Approve Pending Re-evaluation (+2)' })).toBeVisible();
  await page.getByRole('button', { name: 'Approve Pending Re-evaluation (+2)' }).click();
  await expect(page.getByText('Overall 87.00%').first()).toBeVisible();

  await page.getByRole('button', { name: 'Verify Published Report Card QR' }).click();
  await expect(page.getByText(/QR Credential Verification:/).first()).toBeVisible();
});
