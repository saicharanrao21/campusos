import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('WCAG 2.2 AA & zero axe violations on /operations', async ({ page }) => {
  await page.goto('/operations');
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
});

test('End-to-end Campus Operations: Library Issue/Return -> Hostel -> Inventory & Visitor -> Canteen UPI -> Lab Booking', async ({
  page,
}) => {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  await page.goto('/login');
  await page.getByRole('button', { name: 'Provision Organization' }).click();
  await page.getByLabel('Organization / Trust Name').fill(`Kaveri Campus ${uid}`);
  await page.getByLabel('Organization Slug (lowercase)').fill(`kaveri-${uid}`);
  await page.getByLabel('School Name').fill('Kaveri Public School');
  await page.getByLabel('Main Campus Name').fill('Main Campus');
  await page.getByLabel('Full Name').fill('Suresh Admin');
  await page.getByLabel('Owner Email').fill(`suresh-${uid}@kaveri.test`);
  await page.getByLabel('Password (minimum 10 characters)').fill('KaveriStrong#2026');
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

  await page.goto('/operations');
  await expect(page.getByRole('heading', { name: 'Campus Operations, Library, Clinic & Facilities' })).toBeVisible();

  await page.getByRole('button', { name: 'Add Catalog Book & Copy' }).click();
  await expect(page.getByText('Concepts of Physics Vol 1').first()).toBeVisible();

  await page.getByRole('button', { name: 'Issue Available Copy' }).click();
  await expect(page.getByText('issued', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Return Active Copy' }).click();
  await expect(page.getByText('available', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Hostel & Assets' }).click();
  await page.getByRole('button', { name: 'Create Hostel Room' }).click();
  await expect(page.getByText(/Nehru Hostel/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Inventory & Visitors' }).click();
  await page.getByRole('button', { name: 'Add Inventory SKU (Qty 12)' }).click();
  await expect(page.getByText(/Whiteboard Markers Box/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Check-In Visitor' }).click();
  await expect(page.getByText(/Arvind Parent/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Canteen (Direct)' }).click();
  await page.getByRole('button', { name: 'Add Menu Item (₹50)' }).click();
  await expect(page.getByRole('button', { name: 'Place Direct UPI Order (Qty 2)' })).toBeEnabled();
  await page.getByRole('button', { name: 'Place Direct UPI Order (Qty 2)' }).click();
  await expect(page.getByText(/UPI_DIRECT/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Labs & Alumni' }).click();
  await page.getByRole('button', { name: 'Book Science Lab (Safety Passed)' }).click();
  await expect(page.getByText(/Physics Optics Lab/).first()).toBeVisible();
});
