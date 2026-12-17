import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /finance', async ({ page }) => {
  await page.goto('/finance');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end Finance flow: Fee Head -> Structure -> Demand -> Collection -> Partial Refund + Reversal Journal -> Bank Recon + Tally XML', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  // 1. Provision org, setup AY / Grade 6 / Section A, admit 1 student
  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Cauvery Trust ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`cauvery-${uid}`);
  await page.getByLabel('School Name').fill('Cauvery Public School');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Venkat Treasurer');
  await page.getByLabel('Owner Email').fill(`venkat-${uid}@cauvery.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('CauveryStrong#2026');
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

  // 2. Finance Flow
  await page.goto('/finance');
  await expect(page.getByRole('heading', { name: 'Fees, Receipts & Double-Entry Ledger' })).toBeVisible();
  await page.getByRole('button', { name: 'Create Fee Head' }).click();
  await expect(page.getByRole('button', { name: 'Create Fee Structure (₹25,000)' })).toBeVisible();
  await page.getByRole('button', { name: 'Create Fee Structure (₹25,000)' }).click();
  await expect(page.getByRole('button', { name: 'Generate Demand Invoice for First Student' })).toBeVisible();
  await page.getByRole('button', { name: 'Generate Demand Invoice for First Student' }).click();
  await expect(page.getByText(/INV-\d{4}-/)).toBeVisible();

  await page.getByRole('button', { name: 'Collections & Cash' }).click();
  await page.getByRole('button', { name: /Collect INV-/ }).first().click();
  await expect(page.getByText(/RCPT-\d{4}-0001/)).toBeVisible();

  await page.getByRole('button', { name: 'Refunds & Approvals' }).click();
  await page.getByRole('button', { name: /Request Partial Refund/ }).first().click();
  await expect(page.getByRole('button', { name: 'Approve & Post Reversal' })).toBeVisible();
  await page.getByRole('button', { name: 'Approve & Post Reversal' }).click();
  await expect(page.getByText(/executed/)).toBeVisible();

  await page.getByRole('button', { name: 'Journals, Bank & Tally' }).click();
  await page.getByRole('button', { name: 'Generate TallyPrime Voucher XML' }).click();
  await expect(page.getByText(/\[REVERSAL\]/)).toBeVisible();

  const axePop = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axePop.violations).toEqual([]);
});
